// wideband.c
#include "wideband.h"
#include "boost.h"
#include "params.h"
#include "millis.h"
#include "nvs.h"
#include "esp_adc/adc_cali.h"
#include <string.h>

extern adc_cali_handle_t adc1_cali_chan5_handle; // aux pin 2 (OUT+)
extern adc_cali_handle_t adc1_cali_chan6_handle; // aux pin 4 (OUT-)
extern float averageRPM;
int getIntakePressRawADCVal(void);
int getFuelPressRawADCVal(void);

#define WB_NS "wideband"
#define WB_KEY "stats"
#define WB_SAVE_MS 30000       // write changed stats at most every 30 s (and before sleep)
#define WB_MARGIN_MV 60        // below the low end by more = sensor warming up; above the high end by more = sensor error
#define WB_LEAN_MS 500         // lean for this long under boost before the warning
#define WB_HYST_AFR100 20      // the warning clears 0.20 AFR richer than the limit
#define WB_BOOST_MIN10 10      // "under boost" is never less than 1.0 psi
#define WB_WARMUP_MS 60000     // under the low end for longer than this = no signal (AEM: warm-up is usually within 30 s)
#define WB_RUN_RPM 300         // the wideband is only read while the tach shows the engine running

static wb_stats_t st;
static float afr = 0.0f;
static uint16_t mv = 0;
static uint8_t state = WB_OFF;
static bool lean = false, dirty = false;
static uint32_t last_ms = 0, last_save = 0, lean_ms = 0;
static uint32_t low_ms = 0;   // how long the pin has been under the low end, with the engine running

void wbInit(void)
{
    memset(&st, 0, sizeof(st));
    nvs_handle_t h;
    if (nvs_open(WB_NS, NVS_READONLY, &h) == ESP_OK) {
        size_t n = sizeof(st);
        if (nvs_get_blob(h, WB_KEY, &st, &n) != ESP_OK || n != sizeof(st)) memset(&st, 0, sizeof(st));
        nvs_close(h);
    }
    last_ms = last_save = millis();
}

void wbSave(void)
{
    if (!dirty) return;
    nvs_handle_t h;
    if (nvs_open(WB_NS, NVS_READWRITE, &h) == ESP_OK) {
        if (nvs_set_blob(h, WB_KEY, &st, sizeof(st)) == ESP_OK && nvs_commit(h) == ESP_OK) dirty = false;
        nvs_close(h);
    }
    last_save = millis();
}

void wbReset(void) { memset(&st, 0, sizeof(st)); dirty = true; wbSave(); }
bool wbEnabled(void) { return digifiz_parameters.wb_input.value != 0; }
uint8_t wbState(void) { return wbEnabled() ? state : WB_OFF; }
bool wbValid(void) { return wbState() == WB_READING; }
float wbAfr(void) { return wbValid() ? afr : 0.0f; }
uint16_t wbMv(void) { return wbEnabled() ? mv : 0; }
bool wbLean(void) { return wbValid() && lean; }
const wb_stats_t *wbStats(void) { return &st; }

static void notReading(uint8_t s) { state = s; lean = false; lean_ms = 0; }

void wbProcess(void)
{
    uint32_t now = millis(), dt = now - last_ms;
    last_ms = now;
    if (dt > 1000) dt = 0;
    uint8_t in = digifiz_parameters.wb_input.value;
    if (!in) { notReading(WB_OFF); low_ms = 0; return; }

    int raw = in == 1 ? getIntakePressRawADCVal() : getFuelPressRawADCVal();
    adc_cali_handle_t cal = in == 1 ? adc1_cali_chan5_handle : adc1_cali_chan6_handle;
    int m = 0;
    if (!cal || adc_cali_raw_to_voltage(cal, raw, &m) != ESP_OK) m = raw * 3100 / 4095;
    mv = (uint16_t)(m < 0 ? 0 : m);

    int lo = digifiz_parameters.wb_mv_low.value, hi = digifiz_parameters.wb_mv_high.value;
    float alo = digifiz_parameters.wb_afr_low.value / 100.0f, ahi = digifiz_parameters.wb_afr_high.value / 100.0f;
    if (hi <= lo + 10 || ahi <= alo) { notReading(WB_ERROR); return; }
    // No tach signal: the engine isn't running, so don't read the wideband (with the key on and the engine off a hot
    // sensor reads open air). The pin voltage is still kept for checking the wiring. Warm-up is counted from engine start.
    if (averageRPM < WB_RUN_RPM) { notReading(WB_NOT_READY); low_ms = 0; return; }
    // The AEM puts out under 0.5 V while it isn't ready (its sensor warming up) and over 4.5 V for a sensor error.
    // Nothing connected, or a controller with no power, also reads under the low end, so after a minute of that with
    // the engine running it's an error: no signal. The pin voltage tells the two errors apart.
    if ((int)mv + WB_MARGIN_MV < lo) {
        if (low_ms < WB_WARMUP_MS) low_ms += dt;
        notReading(low_ms < WB_WARMUP_MS ? WB_NOT_READY : WB_ERROR);
        return;
    }
    low_ms = 0;
    if ((int)mv > hi + WB_MARGIN_MV) { notReading(WB_ERROR); return; }
    float a = alo + (float)((int)mv - lo) * (ahi - alo) / (float)(hi - lo);
    if (a < alo) a = alo;
    if (a > ahi) a = ahi;
    afr = state == WB_READING ? afr + 0.3f * (a - afr) : a;
    state = WB_READING;

    uint16_t a100 = (uint16_t)(afr * 100.0f + 0.5f);
    uint16_t lb = digifiz_parameters.wb_lean_boost.value;
    if (lb < WB_BOOST_MIN10) lb = WB_BOOST_MIN10;
    bool boosted = boostValid() && boostPsi() * 10.0f >= (float)lb;
    if (boosted && a100 > st.lean100) {
        st.lean100 = a100; st.lean_psi10 = (uint16_t)(boostPsi() * 10.0f + 0.5f); st.lean_rpm = (uint16_t)averageRPM; dirty = true;
    }
    uint16_t lim = digifiz_parameters.wb_lean.value;
    if (!lim || !boosted) { lean = false; lean_ms = 0; }
    else if (!lean) {
        if (a100 > lim) { lean_ms += dt; if (lean_ms >= WB_LEAN_MS) { lean = true; st.lean_count++; dirty = true; } }
        else lean_ms = 0;
    }
    else if (a100 + WB_HYST_AFR100 < lim) { lean = false; lean_ms = 0; }

    if (dirty && now - last_save > WB_SAVE_MS) wbSave();
}
