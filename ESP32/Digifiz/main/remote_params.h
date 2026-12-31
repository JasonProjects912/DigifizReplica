/*
 * Settings added by Digifiz Remote.
 *
 * Every cluster type includes this block, because the shared code that reads
 * these settings (adc.c, boost.c, wideband.c, emegrency.c, main.c) is built
 * for all of them. Every setting is off or neutral by default. Settings are
 * saved by name, so adding them doesn't move or reset any existing setting.
 *
 * Only the Digifiz Next has been tested with these settings. The logo light
 * and boost "b" options only change the Next display, and the boost and
 * wideband MFA pages are drawn by the Next display only.
 */
#ifndef INC_REMOTE_PARAMS_H_
#define INC_REMOTE_PARAMS_H_

#define DIGIFIZ_REMOTE_PARAMS(PARAM) \
    PARAM(  \
        U8, \
        option_clock_12h, \
        .p_name = "12-hour clock", \
        .p_info = "Show the clock as 1:00-12:59 instead of 0:00-23:59",\
        .value = 0, \
        .max = 1, \
    ) \
    PARAM(  \
        U8, \
        option_logo_light, \
        .p_name = "Logo light", \
        .p_info = "Light the logo (PHL/VDO) on the faceplate",\
        .value = 1, \
        .max = 1, \
    ) \
    PARAM(  \
        U8, \
        option_logo_cel, \
        .p_name = "Logo light shows check engine", \
        .p_info = "Use the logo as a check engine light: dark until the engine's check engine light is on with the engine running, then amber; it flashes when the ECU flashes it",\
        .value = 0, \
        .max = 1, \
    ) \
    PARAM(  \
        U8, \
        cel_delay_s, \
        .p_name = "Check engine start delay s", \
        .p_info = "Seconds the engine must run before the check engine light counts, so the key-on bulb check and cranking don't",\
        .value = 5, \
        .min = 1, \
        .max = 30, \
    ) \
    PARAM(  \
        U8, \
        option_coolant_beeper, \
        .p_name = "Overheat beeper", \
        .p_info = "Also beep while the coolant warning is on (needs the beeper on)",\
        .value = 0, \
        .max = 1, \
    ) \
    PARAM(  \
        U16, \
        engine_cc, \
        .p_name = "Engine size cc", \
        .p_info = "Engine displacement used by the economy estimate",\
        .value = 1600, \
        .min = 500, \
        .max = 8000, \
    ) \
    PARAM(  \
        U16, \
        economy_cal, \
        .p_name = "Economy calibration %", \
        .p_info = "Scales the economy estimate; set it from real fill-ups",\
        .value = 100, \
        .min = 50, \
        .max = 200, \
    ) \
    PARAM(  \
        U8, \
        boost_input, \
        .p_name = "Boost input", \
        .p_info = "0=off, 1=ADC Exp. pin 2 (OUT+), 2=ADC Exp. pin 4 (OUT-). Needs a divider so the pin stays under 3.3 V",\
        .value = 0, \
        .max = 2, \
    ) \
    PARAM(  \
        U16, \
        boost_mv_low, \
        .p_name = "Boost mV at 0 psi", \
        .p_info = "Pin voltage at 0 psi, mV (an AEM 0.5 V through a 10k/15k divider is 300)",\
        .value = 300, \
        .max = 3300, \
    ) \
    PARAM(  \
        U16, \
        boost_mv_high, \
        .p_name = "Boost mV at full scale", \
        .p_info = "Pin voltage at the full-scale pressure, mV (an AEM 4.5 V through a 10k/15k divider is 2700)",\
        .value = 2700, \
        .max = 3300, \
    ) \
    PARAM(  \
        U16, \
        boost_psi_high, \
        .p_name = "Boost full scale psi x10", \
        .p_info = "Pressure at the full-scale voltage, psi x10 (150 = 15.0 psi)",\
        .value = 150, \
        .min = 10, \
        .max = 1000, \
    ) \
    PARAM(  \
        I16, \
        boost_psi_low, \
        .p_name = "Boost psi at low end x10", \
        .p_info = "Pressure at the Boost mV at 0 psi voltage, psi x10: 0 for a gauge that starts at 0 psi (AEM 30-0309), negative for one that reads vacuum (-147 = -14.7 psi, about -30 inHg)",\
        .value = 0, \
        .min = -150, \
        .max = 0, \
    ) \
    PARAM(  \
        U16, \
        boost_warn, \
        .p_name = "Overboost psi x10", \
        .p_info = "Above this the MFA shows boost and flashes in the MFA warning colour, psi x10 (0 = off)",\
        .value = 100, \
        .max = 1000, \
    ) \
    PARAM(  \
        U8, \
        boost_letter, \
        .p_name = "Boost page b", \
        .p_info = "1 = the MFA boost page starts with a b (b7.45), 0 = no letter (7.45)",\
        .value = 1, \
        .max = 1, \
    ) \
    PARAM(  \
        U8, \
        wb_input, \
        .p_name = "Wideband input", \
        .p_info = "0=off, 1=ADC Exp. pin 2 (OUT+), 2=ADC Exp. pin 4 (OUT-). Needs a divider so the pin stays under 3.3 V",\
        .value = 0, \
        .max = 2, \
    ) \
    PARAM(  \
        U16, \
        wb_mv_low, \
        .p_name = "Wideband mV at low end", \
        .p_info = "Pin voltage at the low-end AFR, mV (an AEM 0.5 V through a 10k/15k divider is 300)",\
        .value = 300, \
        .max = 3300, \
    ) \
    PARAM(  \
        U16, \
        wb_mv_high, \
        .p_name = "Wideband mV at high end", \
        .p_info = "Pin voltage at the high-end AFR, mV (an AEM 4.5 V through a 10k/15k divider is 2700)",\
        .value = 2700, \
        .max = 3300, \
    ) \
    PARAM(  \
        U16, \
        wb_afr_low, \
        .p_name = "Wideband AFR at low end x100", \
        .p_info = "Gasoline AFR at the low-end voltage, x100 (AEM: 850 = 8.50)",\
        .value = 850, \
        .min = 500, \
        .max = 3000, \
    ) \
    PARAM(  \
        U16, \
        wb_afr_high, \
        .p_name = "Wideband AFR at high end x100", \
        .p_info = "Gasoline AFR at the high-end voltage, x100 (AEM: 1800 = 18.00)",\
        .value = 1800, \
        .min = 500, \
        .max = 3000, \
    ) \
    PARAM(  \
        U16, \
        wb_lean, \
        .p_name = "Lean warning AFR x100", \
        .p_info = "Warn when leaner than this AFR x100 under boost for half a second (0 = off)",\
        .value = 0, \
        .max = 3000, \
    ) \
    PARAM(  \
        U16, \
        wb_lean_boost, \
        .p_name = "Lean warning above boost psi x10", \
        .p_info = "The lean warning and the leanest reading count above this boost, psi x10 (1.0 psi at least)",\
        .value = 30, \
        .max = 1000, \
    )

#endif /* INC_REMOTE_PARAMS_H_ */
