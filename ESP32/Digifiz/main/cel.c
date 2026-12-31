// cel.c: the engine's check engine light (see cel.h)
#include "cel.h"
#include "setup.h"
#include <string.h>
#include <stdio.h>
#include <math.h>
#include <time.h>

#ifdef DIGIFIZ_NEXT_DISPLAY
#include "freertos/FreeRTOS.h"
#include "params.h"
#include "millis.h"
#include "nvs.h"
#include "reg_inout.h"
#include "boost.h"
#include "wideband.h"

extern float averageRPM;
extern float spd_m_speedometer;

#define CEL_NS "cel"
#define CEL_KEY "log"
#define CEL_VER 1
#define CEL_RUN_RPM 300          // the engine counts as running from this rpm (as for the wideband)
#define CEL_DEBOUNCE_MS 90       // the wire must hold a new level this long to count as a change
#define CEL_SETTLE_MS 2500       // a steady change counts once the wire has held it this long (so the start of a flash isn't logged as off and on)
#define CEL_FLASH_EDGES 3        // this many changes...
#define CEL_FLASH_WINDOW_MS 4000 // ...within this long is flashing (the ECU flashes it about once a second)
#define CEL_TIME_MIN 1704067200u // 2024-01-01: an earlier clock wasn't set

typedef struct __attribute__((packed)) {
    uint8_t ver;
    uint8_t steady;   // the last steady state logged, CEL_OFF or CEL_ON (a light on at every start is logged once)
    uint8_t count;
    uint8_t head;     // the next slot
    cel_event_t ev[CEL_LOG_MAX];
} cel_store_t;

static cel_store_t store;
static portMUX_TYPE lock = portMUX_INITIALIZER_UNLOCKED;
static volatile bool dirty = false;
static bool raw_last = false, wire = false, judged = false;
static uint32_t raw_since = 0, last_ms = 0, run_ms = 0, last_edge = 0, flash_start = 0;
static uint32_t edges[CEL_FLASH_EDGES];
static uint8_t nedges = 0, edge_pos = 0;
static int flash_idx = -1;
static volatile uint8_t state = CEL_NOT_RUNNING;
static volatile uint16_t wait10 = 0;

static void storeReset(uint8_t steady)
{
    memset(&store, 0, sizeof(store));
    store.ver = CEL_VER;
    store.steady = steady;
}

void celInit(void)
{
    storeReset(CEL_OFF);
    nvs_handle_t h;
    if (nvs_open(CEL_NS, NVS_READONLY, &h) == ESP_OK) {
        size_t n = sizeof(store);
        if (nvs_get_blob(h, CEL_KEY, &store, &n) != ESP_OK || n != sizeof(store) || store.ver != CEL_VER ||
            store.count > CEL_LOG_MAX || store.head >= CEL_LOG_MAX || (store.steady != CEL_OFF && store.steady != CEL_ON))
            storeReset(CEL_OFF);
        nvs_close(h);
    }
    last_ms = millis();
}

void celSave(void)
{
    if (!dirty) return;
    cel_store_t copy;
    portENTER_CRITICAL(&lock);
    copy = store;
    dirty = false;
    portEXIT_CRITICAL(&lock);
    nvs_handle_t h;
    if (nvs_open(CEL_NS, NVS_READWRITE, &h) == ESP_OK) {
        if (nvs_set_blob(h, CEL_KEY, &copy, sizeof(copy)) != ESP_OK || nvs_commit(h) != ESP_OK) dirty = true;
        nvs_close(h);
    }
    else dirty = true;
}

void celClearLog(void)
{
    portENTER_CRITICAL(&lock);
    // Keep what it is now as already seen, so a light that stays on isn't logged again straight away
    uint8_t s = (state == CEL_ON || state == CEL_OFF) ? state : store.steady;
    storeReset(s);
    flash_idx = -1;
    dirty = true;
    portEXIT_CRITICAL(&lock);
    celSave();
}

// Adds a change; returns its slot
static int logAdd(uint8_t s, uint8_t flags)
{
    cel_event_t e;
    time_t now = time(NULL);
    e.time = (uint32_t)now >= CEL_TIME_MIN ? (uint32_t)now : 0;
    e.odo = digifiz_status.mileage / 3600;
    e.rpm = (uint16_t)(averageRPM < 0 ? 0 : averageRPM > 65535 ? 65535 : averageRPM);
    float v = spd_m_speedometer * 10.0f;
    e.spd10 = (uint16_t)(v < 0 ? 0 : v > 65535 ? 65535 : v);
    e.bst10 = boostValid() ? (int16_t)lroundf(boostPsi() * 10.0f) : CEL_NONE;
    e.afr10 = wbValid() ? (uint16_t)lroundf(wbAfr() * 10.0f) : 0;
    e.secs = 0;
    e.state = s;
    e.flags = flags;
    portENTER_CRITICAL(&lock);
    int i = store.head;
    store.ev[i] = e;
    store.head = (uint8_t)((i + 1) % CEL_LOG_MAX);
    if (store.count < CEL_LOG_MAX) store.count++;
    dirty = true;
    portEXIT_CRITICAL(&lock);
    return i;
}

// How long it flashed: from the first change to the last
static void flashEnd(void)
{
    if (flash_idx < 0) return;
    uint32_t s = (last_edge - flash_start + 500) / 1000;
    portENTER_CRITICAL(&lock);
    store.ev[flash_idx].secs = (uint16_t)(s < 1 ? 1 : s > 65535 ? 65535 : s);
    dirty = true;
    portEXIT_CRITICAL(&lock);
    flash_idx = -1;
}

// The last steady state logged; logs this one if it's different
static void steadyIs(uint8_t s, uint8_t flags)
{
    if (s == store.steady) return;
    portENTER_CRITICAL(&lock);
    store.steady = s;
    portEXIT_CRITICAL(&lock);
    logAdd(s, flags);
}

void celUpdate(void)
{
    uint32_t now = millis(), dt = now - last_ms;
    last_ms = now;
    if (dt > 1000) dt = 0;

    // The ECU grounds the wire to light it; the input reads 0 then
    bool raw = digifiz_reg_in.checkEng == 0;
    if (raw != raw_last) { raw_last = raw; raw_since = now; }
    bool edge = false;
    if (raw != wire && now - raw_since >= CEL_DEBOUNCE_MS) { wire = raw; edge = true; }

    if (averageRPM < CEL_RUN_RPM) {
        // Key on, engine off, or cranking: the ECU's bulb check, so not judged
        if (state == CEL_FLASHING) flashEnd();
        state = CEL_NOT_RUNNING;
        judged = false; run_ms = 0; nedges = 0; wait10 = 0;
        return;
    }
    if (edge) last_edge = now;
    uint32_t settled = now - last_edge;
    if (!judged) {
        uint32_t delay = (uint32_t)digifiz_parameters.cel_delay_s.value * 1000u;
        if (run_ms < delay) run_ms += dt;
        if (run_ms < delay) {
            uint32_t left = delay - run_ms;
            if (settled < CEL_SETTLE_MS && CEL_SETTLE_MS - settled > left) left = CEL_SETTLE_MS - settled;
            state = CEL_NOT_RUNNING; wait10 = (uint16_t)((left + 99) / 100); nedges = 0;
            return;
        }
    }
    // Past the start delay: changes count from here (cranking flicker and the end of the bulb check don't)
    if (edge) { edges[edge_pos] = now; edge_pos = (uint8_t)((edge_pos + 1) % CEL_FLASH_EDGES); if (nedges < CEL_FLASH_EDGES) nedges++; }
    uint8_t n = 0;
    uint32_t oldest = now;
    for (uint8_t i = 0; i < nedges; i++)
        if (now - edges[i] <= CEL_FLASH_WINDOW_MS) { n++; if (now - edges[i] > now - oldest) oldest = edges[i]; }
    if (state != CEL_FLASHING && n >= CEL_FLASH_EDGES) {
        state = CEL_FLASHING;
        flash_start = oldest;
        flash_idx = logAdd(CEL_FLASHING, judged ? 0 : CEL_F_START);
        judged = true; wait10 = 0;
        return;
    }
    if (settled >= CEL_SETTLE_MS) {
        // Steady: what it is now. At the start, a light that was on at the last start too isn't logged again.
        uint8_t s = wire ? CEL_ON : CEL_OFF;
        if (state == CEL_FLASHING) { flashEnd(); nedges = 0; }
        state = s;
        steadyIs(s, judged ? 0 : CEL_F_START);
        judged = true; wait10 = 0;
    }
    else if (!judged) {
        // Changed in the last moments of the start delay: wait for it to settle
        state = CEL_NOT_RUNNING; wait10 = (uint16_t)((CEL_SETTLE_MS - settled + 99) / 100);
    }
}

uint8_t celState(void) { return state; }
bool celWire(void) { return wire; }
uint16_t celWait10(void) { return wait10; }
bool celLampLit(void) { return state == CEL_ON || (state == CEL_FLASHING && wire); }

size_t celLog(cel_event_t *out, size_t max)
{
    portENTER_CRITICAL(&lock);
    size_t n = store.count < max ? store.count : max;
    int first = (store.head - store.count + CEL_LOG_MAX) % CEL_LOG_MAX;
    for (size_t i = 0; i < n; i++) out[i] = store.ev[(first + (store.count - n) + i) % CEL_LOG_MAX];
    portEXIT_CRITICAL(&lock);
    return n;
}

size_t celLogJson(char *buf, size_t n)
{
    cel_event_t ev[CEL_LOG_MAX];
    size_t c = celLog(ev, CEL_LOG_MAX);
    int k = snprintf(buf, n, "{\"v\":1,\"state\":%u,\"wire\":%u,\"wait\":%u,\"delay\":%u,\"log\":[",
        (unsigned)state, (unsigned)wire, (unsigned)wait10, (unsigned)digifiz_parameters.cel_delay_s.value);
    for (size_t i = 0; i < c && k > 0 && (size_t)k < n; i++) {
        const cel_event_t *e = &ev[i];
        k += snprintf(buf + k, n - k, "%s[%lu,%lu,%u,%u,%u,%u,%d,%u,%u]", i ? "," : "",
            (unsigned long)e->time, (unsigned long)e->odo, (unsigned)e->state, (unsigned)e->flags, (unsigned)e->rpm,
            (unsigned)e->spd10, (int)e->bst10, (unsigned)e->afr10, (unsigned)e->secs);
    }
    if (k > 0 && (size_t)k < n) k += snprintf(buf + k, n - k, "]}");
    return (k > 0 && (size_t)k < n) ? (size_t)k : 0;
}

#else
void celInit(void) {}
void celUpdate(void) {}
void celSave(void) {}
void celClearLog(void) {}
uint8_t celState(void) { return CEL_NOT_RUNNING; }
bool celWire(void) { return false; }
uint16_t celWait10(void) { return 0; }
bool celLampLit(void) { return false; }
size_t celLog(cel_event_t *out, size_t max) { (void)out; (void)max; return 0; }
size_t celLogJson(char *buf, size_t n) { (void)buf; (void)n; return 0; }
#endif
