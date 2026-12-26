#include "buzzer.h"
#include "esp_log.h"
#include "reg_inout.h"
#include "millis.h"

// extern digifiz_pars digifiz_parameters;
uint8_t buzzerIsOn;
 
void initBuzzer()
{
    ESP_LOGI(LOG_TAG, "initBuzzer started");
    //buzzerIsOn  = 1; //only for test
    buzzerIsOn = 0;
    ESP_LOGI(LOG_TAG, "initBuzzer ended");
}

void buzzerConstantOn()
{
    digifiz_reg_out.buzzer = 1;
}

void buzzerConstantOff()
{
    digifiz_reg_out.buzzer = 0;
}

void buzzerToggle()
{
    digifiz_reg_out.buzzer = !digifiz_reg_out.buzzer;
}

void buzzerOn()
{
    buzzerIsOn = 1;
}

void buzzerOff()
{
    buzzerIsOn = 0;
}

// Beeper test from Digifiz Remote: sounds for a few seconds even when the warning beeper is switched off
static uint32_t buzzerTestUntil = 0;

void buzzerTest(uint32_t ms)
{
    buzzerTestUntil = millis() + ms;
    if (!buzzerTestUntil)
        buzzerTestUntil = 1;
}

static uint8_t buzzerTestActive(void)
{
    return buzzerTestUntil && (int32_t)(buzzerTestUntil - millis()) > 0;
}

uint8_t getBuzzerEnabled()
{
    return (buzzerIsOn&&(!digifiz_parameters.buzzerOff.value)) || buzzerTestActive();
}
