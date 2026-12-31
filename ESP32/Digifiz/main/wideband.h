// wideband.h
#ifndef DIGIFIZ_WIDEBAND_H
#define DIGIFIZ_WIDEBAND_H

/**
 * @file wideband.h
 * @brief Optional wideband input: a wideband controller's 0-5 V output (through a divider) on one of the ADC Exp. pins.
 *
 * Off by default ("Wideband input" = 0). When on, the cluster reads the pin in millivolts, turns it into an air-fuel
 * ratio from two calibration points, and with the boost input on it warns when the mixture runs lean under boost.
 * The leanest reading under boost and the number of lean warnings are kept in NVS.
 */

#include <stdint.h>
#include <stdbool.h>

enum { WB_OFF = 0, WB_NOT_READY = 1, WB_READING = 2, WB_ERROR = 3 };

typedef struct {
    uint16_t lean100;    // leanest AFR under boost since reset, x100
    uint16_t lean_psi10; // boost at that moment, psi x10
    uint16_t lean_rpm;   // rpm at that moment
    uint16_t reserved;
    uint32_t lean_count; // lean warnings since reset
} wb_stats_t;

void wbInit(void);
void wbProcess(void);              // called from processADC(), after boostProcess()
void wbSave(void);                 // write the stats now, if they changed
void wbReset(void);
bool wbEnabled(void);
uint8_t wbState(void);             // WB_OFF, WB_NOT_READY (engine not running, or warming up: the first minute under
                                   // the low end after engine start),
                                   // WB_READING or WB_ERROR (no signal after that minute, or over the high end: wbMv() tells which)
bool wbValid(void);                // reading
float wbAfr(void);                 // gasoline AFR (lambda = AFR / 14.7)
uint16_t wbMv(void);               // pin voltage, mV (0 when off)
bool wbLean(void);                 // lean-under-boost warning active
const wb_stats_t *wbStats(void);

#endif
