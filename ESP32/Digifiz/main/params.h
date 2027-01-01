#ifndef EXT_EEPROM_H
#define EXT_EEPROM_H
#ifdef __cplusplus
extern "C" {
#endif

#include <stdint.h>
#include <stdbool.h>
#include "nvs_flash.h"
#include "nvs.h"
// #include "setup.h"
#include "params_list.h"
#include "xparam.h"

extern const char LOG_TAG[];

typedef struct {
    PARAM_LIST(DECLARE_PARAM)
}digifiz_pars_t;

typedef struct {
    uint32_t mileage;               // 4 bytes
    uint32_t daily_mileage[2];      // 8 bytes
    uint32_t uptime;                // 4 bytes
    float averageSpeed[2];          // 8 bytes
    float averageConsumption[2];    // 8 bytes
    uint16_t duration[2];           // 4 bytes
}digifiz_stats_t;

/**
 * @brief Loads defaults to the memory(internal or external EEPROM)
 * 
 */
void load_defaults();

/**
 * @brief Loads default color scheme from standard one
 * Should be called on boot
 * 
 */
void load_default_color_scheme(nvs_handle_t* my_handle);

/**
 * @brief Loads default color scheme from standard one
 * To be used from protocol
 */
void reinit_load_default_color_scheme();

/**
 * @brief Inits EEPROM (internal or external)
 * 
 */
void initEEPROM();

/**
 * @brief Save parameters e.g. while driving.
 *
 * Only settings that differ from their defaults are stored, so the image stays
 * small enough to rewrite inside the 16 KB NVS partition.
 * @return ESP_OK when both the settings and the status were stored.
 */
esp_err_t saveParameters(void);

/** @brief Last settings save since start: 0 none yet, 1 stored, 2 failed (storage readout). */
int params_last_save(void);
/** @brief Number of settings that differ from their defaults, i.e. what a save stores. */
int params_changed(void);
/** @brief Size in bytes of the settings image a save writes now. */
size_t params_store_bytes(void);

extern digifiz_pars_t digifiz_parameters;
extern digifiz_stats_t digifiz_status;

#ifdef __cplusplus
}
#endif
#endif
