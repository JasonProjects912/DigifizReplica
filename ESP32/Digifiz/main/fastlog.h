#ifndef DIGIFIZ_FASTLOG_H
#define DIGIFIZ_FASTLOG_H

/*
 * Fast log: the last few seconds of rpm, speed, boost and AFR at the ADC loop
 * rate (about 100 readings a second), kept in RAM for the Remote to download
 * through GET /api/flog. Nothing is written to flash.
 *
 * Off by default ("Fast log" setting). The buffer is allocated the first time
 * the setting is on, sized to leave enough free memory, and kept until restart.
 */

#include <stdint.h>
#include <stddef.h>

#define FASTLOG_MAGIC "DFL1"
#define FASTLOG_NO_BOOST INT16_MIN  // bst100 when there's no boost reading

// One reading, 16 bytes, little-endian, as sent by /api/flog
typedef struct __attribute__((packed)) {
    uint32_t t_ms;   // milliseconds since start-up
    uint16_t rpm;
    uint16_t spd10;  // speed x10 from the sensor, unsmoothed, in the cluster's units (mph when Miles is on)
    int16_t bst100;  // boost, psi x100; FASTLOG_NO_BOOST when off or out of range
    uint16_t afr100; // gasoline AFR x100; 0 when off, warming up or in error
    uint16_t bmv;    // bits 0-11 boost pin mV (0 when off); 12-13 check engine light (CEL_*: 0 engine not running or inside the start delay, 1 off, 2 on, 3 flashing)
    uint16_t wmv;    // bits 0-11 wideband pin mV; 12-13 wideband state (WB_*); 14 overboost; 15 lean warning
} fastlog_sample_t;

// The reply header of /api/flog, 24 bytes, followed by count samples
typedef struct __attribute__((packed)) {
    char magic[4];       // "DFL1"
    uint32_t head;       // readings taken so far (sequence number of the next one)
    uint32_t first;      // sequence number of the first reading in this reply
    uint16_t count;      // readings in this reply
    uint16_t cap;        // readings the buffer holds (0: off or not allocated)
    uint16_t sample_bytes;
    uint16_t flags;      // bit 0: fast log on; bit 1: buffer couldn't be allocated
    uint32_t free_heap;  // free memory, bytes
} fastlog_header_t;

void fastlogSample(void); // from adcLoop, once per pass
// Copies up to max readings starting at sequence number from (moved forward to the oldest
// one still held) into out, and fills in the header. Returns the number copied.
size_t fastlogRead(uint32_t from, fastlog_sample_t *out, size_t max, fastlog_header_t *hdr);

#endif
