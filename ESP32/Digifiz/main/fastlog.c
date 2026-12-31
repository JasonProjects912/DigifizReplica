#include <string.h>
#include <math.h>
#include "setup.h"

#ifdef DIGIFIZ_NEXT_DISPLAY
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "millis.h"
#include "params.h"
#include "boost.h"
#include "wideband.h"
#include "cel.h"
#include "fastlog.h"

static const char *TAG = "fastlog";

extern uint32_t rpm;
extern float spd_m_speedometer;
#include "speedometer.h"

// Speed for the log: straight from the sensor's pulse period (median filtered,
// not rounded and without the display's smoothing), in the cluster's own units
// like the speedometer (mph when Miles is on).
static float rawSpeed(void)
{
    if (digifiz_parameters.speed_rpm_mode.value || digifiz_parameters.option_testmode_on.value)
        return spd_m_speedometer; // no sensor reading to use
    float v = readLastSpeedHz() * (float)digifiz_parameters.speedCoefficient.value / 100.0f;
    if (digifiz_parameters.option_miles.value) v *= 0.6214f;
    if (digifiz_parameters.speed_min_threshold_value.value > 0 && v < (float)digifiz_parameters.speed_min_threshold_value.value)
        v = 0.0f;
    return v;
}

#define FASTLOG_KEEP_FREE (48 * 1024) // memory left for Wi-Fi and the web server after allocating
static const uint16_t sizes[] = { 3000, 2000, 1000, 500 }; // 30, 20, 10, 5 seconds at 100 a second

static fastlog_sample_t *buf = NULL;
static uint16_t cap = 0;
static uint32_t head = 0;
static bool failed = false;
static SemaphoreHandle_t mtx = NULL;

static bool allocate(void)
{
    if (!mtx) mtx = xSemaphoreCreateMutex();
    if (!mtx) { failed = true; return false; }
    for (size_t i = 0; i < sizeof(sizes) / sizeof(sizes[0]); i++) {
        size_t bytes = sizes[i] * sizeof(fastlog_sample_t);
        if (heap_caps_get_free_size(MALLOC_CAP_8BIT) < bytes + FASTLOG_KEEP_FREE ||
            heap_caps_get_largest_free_block(MALLOC_CAP_8BIT) < bytes)
            continue;
        fastlog_sample_t *b = heap_caps_malloc(bytes, MALLOC_CAP_8BIT);
        if (!b) continue;
        xSemaphoreTake(mtx, portMAX_DELAY);
        buf = b; cap = sizes[i]; head = 0;
        xSemaphoreGive(mtx);
        ESP_LOGI(TAG, "buffer: %u readings", (unsigned)cap);
        return true;
    }
    failed = true;
    ESP_LOGW(TAG, "not enough memory for the fast log");
    return false;
}

void fastlogSample(void)
{
    if (!digifiz_parameters.fast_log.value) return;
    if (!buf && (failed || !allocate())) return;

    fastlog_sample_t s;
    s.t_ms = millis();
    s.rpm = rpm > 65535 ? 65535 : (uint16_t)rpm;
    float v = rawSpeed() * 10.0f;
    s.spd10 = v < 0.0f ? 0 : v > 65535.0f ? 65535 : (uint16_t)(v + 0.5f);
    if (boostValid()) {
        float b = boostPsi() * 100.0f;
        s.bst100 = b > 32767.0f ? 32767 : b < -32767.0f ? -32767 : (int16_t)lroundf(b); // vacuum is negative
    } else {
        s.bst100 = FASTLOG_NO_BOOST;
    }
    s.afr100 = wbValid() ? (uint16_t)(wbAfr() * 100.0f + 0.5f) : 0;
    uint16_t m = boostMv();
    s.bmv = (m > 4095 ? 4095 : m) | ((uint16_t)(celState() & 3) << 12);
    uint16_t w = wbMv();
    s.wmv = (w > 4095 ? 4095 : w) | ((uint16_t)(wbState() & 3) << 12) |
            (boostOver() ? 1u << 14 : 0) | (wbLean() ? 1u << 15 : 0);

    xSemaphoreTake(mtx, portMAX_DELAY);
    buf[head % cap] = s;
    head++;
    xSemaphoreGive(mtx);
}

size_t fastlogRead(uint32_t from, fastlog_sample_t *out, size_t max, fastlog_header_t *hdr)
{
    memset(hdr, 0, sizeof(*hdr));
    memcpy(hdr->magic, FASTLOG_MAGIC, 4);
    hdr->sample_bytes = sizeof(fastlog_sample_t);
    hdr->flags = (digifiz_parameters.fast_log.value ? 1 : 0) | (failed ? 2 : 0);
    hdr->free_heap = heap_caps_get_free_size(MALLOC_CAP_8BIT);
    if (!buf || !mtx) return 0;

    xSemaphoreTake(mtx, portMAX_DELAY);
    uint32_t h = head, oldest = h > cap ? h - cap : 0;
    if (from < oldest) from = oldest;
    if (from > h) from = h;
    size_t n = h - from;
    if (n > max) n = max;
    for (size_t i = 0; i < n; i++)
        out[i] = buf[(from + i) % cap];
    xSemaphoreGive(mtx);

    hdr->head = h;
    hdr->first = from;
    hdr->count = (uint16_t)n;
    hdr->cap = cap;
    return n;
}

#endif // DIGIFIZ_NEXT_DISPLAY
