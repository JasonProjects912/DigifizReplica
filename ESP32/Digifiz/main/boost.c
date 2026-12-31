// boost.c
#include "boost.h"
#include "params.h"
#include "millis.h"
#include "nvs.h"
#include "esp_adc/adc_cali.h"
#include <string.h>
#include <math.h>

extern adc_cali_handle_t adc1_cali_chan5_handle; // aux pin 2 (OUT+)
extern adc_cali_handle_t adc1_cali_chan6_handle; // aux pin 4 (OUT-)
extern float averageRPM;
int getIntakePressRawADCVal(void);
int getFuelPressRawADCVal(void);

#define BOOST_NS "boost"
#define BOOST_KEY "stats"
#define BOOST_SAVE_MS 30000      // write changed stats at most every 30 s (and before sleep)
#define BOOST_ERR_MARGIN_MV 60   // outside the calibrated range by more than this = sensor error
#define BOOST_ON_PSI10 10        // time in boost counts above 1.0 psi
#define BOOST_HYST_PSI10 5       // overboost clears 0.5 psi under the threshold

static boost_stats_t st;
static float psi = 0.0f;
static uint16_t mv = 0;
static bool valid = false, over = false, dirty = false;
static uint32_t last_ms = 0, last_save = 0, boost_ms = 0;

void boostInit(void)
{
    memset(&st, 0, sizeof(st));
    nvs_handle_t h;
    if (nvs_open(BOOST_NS, NVS_READONLY, &h) == ESP_OK) {
        size_t n = sizeof(st);
        if (nvs_get_blob(h, BOOST_KEY, &st, &n) != ESP_OK || n != sizeof(st)) memset(&st, 0, sizeof(st));
        nvs_close(h);
    }
    last_ms = last_save = millis();
}

void boostSave(void)
{
    if (!dirty) return;
    nvs_handle_t h;
    if (nvs_open(BOOST_NS, NVS_READWRITE, &h) == ESP_OK) {
        if (nvs_set_blob(h, BOOST_KEY, &st, sizeof(st)) == ESP_OK && nvs_commit(h) == ESP_OK) dirty = false;
        nvs_close(h);
    }
    last_save = millis();
}

void boostReset(bool all)
{
    st.peak10 = st.peak_rpm = 0; st.over_count = 0; st.secs = 0; boost_ms = 0;
    if (all) { st.all10 = st.all_rpm = 0; }
    dirty = true; boostSave();
}

bool boostEnabled(void) { return digifiz_parameters.boost_input.value != 0; }
bool boostValid(void) { return boostEnabled() && valid; }
float boostPsi(void) { return boostValid() ? psi : 0.0f; }
uint16_t boostMv(void) { return boostEnabled() ? mv : 0; }
bool boostOver(void) { return boostValid() && over; }
const boost_stats_t *boostStats(void) { return &st; }

void boostProcess(void)
{
    uint32_t now = millis(), dt = now - last_ms;
    last_ms = now;
    if (dt > 1000) dt = 0;
    uint8_t in = digifiz_parameters.boost_input.value;
    if (!in) { valid = false; over = false; return; }

    int raw = in == 1 ? getIntakePressRawADCVal() : getFuelPressRawADCVal();
    adc_cali_handle_t cal = in == 1 ? adc1_cali_chan5_handle : adc1_cali_chan6_handle;
    int m = 0;
    if (!cal || adc_cali_raw_to_voltage(cal, raw, &m) != ESP_OK) m = raw * 3100 / 4095;
    mv = (uint16_t)(m < 0 ? 0 : m);

    int lo = digifiz_parameters.boost_mv_low.value, hi = digifiz_parameters.boost_mv_high.value;
    if (hi <= lo + 10 || (int)mv + BOOST_ERR_MARGIN_MV < lo || (int)mv > hi + BOOST_ERR_MARGIN_MV) {
        // Unplugged, shorted, or the gauge reports a sensor error: no reading, no stats, no warning
        valid = false; over = false; return;
    }
    // Two calibration points: Boost mV at 0 psi is the low end, at Boost psi at low end (0, or negative for a gauge
    // that reads vacuum), and Boost mV at full scale is at Boost full scale psi.
    float plo = digifiz_parameters.boost_psi_low.value / 10.0f, phi = digifiz_parameters.boost_psi_high.value / 10.0f;
    float p = plo + (float)((int)mv - lo) * (phi - plo) / (float)(hi - lo);
    if (p < plo) p = plo;
    psi = valid ? psi + 0.3f * (p - psi) : p;
    valid = true;

    int p10 = (int)lroundf(psi * 10.0f); // negative under vacuum
    if (p10 >= BOOST_ON_PSI10) {
        boost_ms += dt;
        if (boost_ms >= 1000) { st.secs += boost_ms / 1000; boost_ms %= 1000; dirty = true; }
    }
    if (p10 > (int)st.peak10) { st.peak10 = p10; st.peak_rpm = (uint16_t)averageRPM; dirty = true; }
    if (p10 > (int)st.all10) { st.all10 = p10; st.all_rpm = (uint16_t)averageRPM; dirty = true; }

    uint16_t warn = digifiz_parameters.boost_warn.value;
    if (!warn) over = false;
    else if (!over && p10 > (int)warn) { over = true; st.over_count++; dirty = true; }
    else if (over && p10 + BOOST_HYST_PSI10 < (int)warn) over = false;

    if (dirty && now - last_save > BOOST_SAVE_MS) boostSave();
}
