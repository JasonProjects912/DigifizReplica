// boost.h
#ifndef DIGIFIZ_BOOST_H
#define DIGIFIZ_BOOST_H

/**
 * @file boost.h
 * @brief Optional boost input: a 0-5 V boost gauge output (through a divider) on one of the ADC Exp. pins.
 *
 * Off by default ("Boost input" = 0). When on, the cluster reads the pin in millivolts with the chip's ADC
 * calibration, turns it into psi from two calibration points, and keeps peaks, an overboost count and the
 * time spent in boost in NVS.
 */

#include <stdint.h>
#include <stdbool.h>

typedef struct {
    uint16_t peak10;     // peak since reset, psi x10
    uint16_t peak_rpm;   // rpm at that peak
    uint16_t all10;      // all-time peak, psi x10
    uint16_t all_rpm;    // rpm at the all-time peak
    uint32_t over_count; // overboost events since reset
    uint32_t secs;       // seconds above 1 psi since reset
} boost_stats_t;

void boostInit(void);
void boostProcess(void);            // called from processADC()
void boostSave(void);               // write the stats now, if they changed
void boostReset(bool all);          // since-reset stats; all = the all-time peak too
bool boostEnabled(void);
bool boostValid(void);              // on, and the pin reads inside the calibrated range
float boostPsi(void);
uint16_t boostMv(void);             // pin voltage, mV (0 when off)
bool boostOver(void);               // overboost warning active
const boost_stats_t *boostStats(void);

#endif
