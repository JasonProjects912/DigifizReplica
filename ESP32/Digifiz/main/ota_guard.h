#ifndef OTA_GUARD_H
#define OTA_GUARD_H

#include <stdbool.h>
#include "esp_partition.h"

/*
 * App-level fallback for firmware updates (see ota_guard.c).
 *  - ota_guard_boot() runs first thing on every start. A build that hasn't
 *    proved itself yet is on trial: its starts are counted, and after
 *    OTA_GUARD_MAX_STARTS starts without proving itself the cluster goes back
 *    to the previous firmware.
 *  - A build proves itself by running OTA_GUARD_GOOD_SECONDS with the web
 *    server up (ota_guard_server_up + ota_guard_mark_good).
 *  - ota_guard_arm() lets the update handler record the firmware to go back to.
 *
 * This cannot help a firmware that crashes before app_main() runs.
 */
#define OTA_GUARD_MAX_STARTS 5
#define OTA_GUARD_GOOD_SECONDS 20

void ota_guard_boot(void);
void ota_guard_arm(const esp_partition_t *running);
void ota_guard_mark_good(void);      // no effect until ota_guard_server_up() has been called
void ota_guard_server_up(void);      // the web server started, so the cluster can still be updated
bool ota_guard_on_trial(void);

#endif
