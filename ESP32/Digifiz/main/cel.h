// cel.h
#ifndef DIGIFIZ_CEL_H
#define DIGIFIZ_CEL_H

/**
 * @file cel.h
 * @brief The engine's check engine light, as the ECU drives it (Digifiz Next only).
 *
 * The ECU lights its check engine light (MIL) by grounding a wire: pin 20 of the Mk3 cluster plug, the check-engine
 * input on the service connector of Mk1/Mk2 boards. The cluster reads that input (checkEng, low = lit) every display
 * update, 32 times a second, and only judges it once the engine has run for the start delay ("Check engine start
 * delay s"), so the ECU's key-on bulb check and cranking don't count. It then reports off, on, or flashing (the ECU
 * flashes it for a misfire bad enough to damage a catalyst).
 *
 * Changes are kept in a short log in NVS: when it came on, went off or flashed, with the clock, odometer, rpm, speed,
 * boost and AFR at that moment. A light that is on at every start (a known code) is logged once, not every start.
 *
 * This is separate from the upstream "Check engine action" setting, which keeps working as before.
 */

#include <stdint.h>
#include <stdbool.h>
#include <stddef.h>

enum { CEL_NOT_RUNNING = 0, CEL_OFF = 1, CEL_ON = 2, CEL_FLASHING = 3 };

#define CEL_LOG_MAX 16

// One change, 20 bytes
typedef struct __attribute__((packed)) {
    uint32_t time;   // the cluster's clock, seconds since 1970 (the clock's own time, read as UTC); 0 if it wasn't set
    uint32_t odo;    // odometer, whole units as the cluster shows it (miles when Miles is on)
    uint16_t rpm;
    uint16_t spd10;  // speed x10, the cluster's units
    int16_t bst10;   // boost psi x10; CEL_NONE when the boost input is off or not reading
    uint16_t afr10;  // AFR x10; 0 when the wideband is off or not reading
    uint16_t secs;   // for flashing: how long it flashed, s (0 while it still is)
    uint8_t state;   // CEL_OFF, CEL_ON or CEL_FLASHING
    uint8_t flags;   // CEL_F_START: found that way when the start delay ended
} cel_event_t;

#define CEL_NONE (-32768)
#define CEL_F_START 1

void celInit(void);
void celUpdate(void);        // every display update (32 Hz), after the inputs are read
void celSave(void);          // write the log now if it changed (the 1 Hz loop calls this, and so does sleep)
void celClearLog(void);
uint8_t celState(void);      // CEL_NOT_RUNNING, CEL_OFF, CEL_ON or CEL_FLASHING
bool celWire(void);          // the ECU is grounding the wire right now (debounced), whatever the engine is doing
uint16_t celWait10(void);    // engine running but inside the start delay: tenths of a second left; else 0
bool celLampLit(void);       // for a light that stands in for it: lit while on, following the ECU while flashing
size_t celLog(cel_event_t *out, size_t max); // oldest first; returns how many
size_t celLogJson(char *buf, size_t n);      // {"v":1,"state":..,"wire":..,"wait":..,"log":[[time,odo,state,flags,rpm,spd10,bst10,afr10,secs],...]}

#endif
