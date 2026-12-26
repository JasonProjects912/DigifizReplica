/*
 * Start-up fallback for firmware updates.
 *
 * The bootloader's own rollback is off in this project, and an over-the-air
 * update can't change the bootloader, so the app does it itself:
 *
 *  - NVS remembers the build that last proved itself ("good" = its ELF SHA).
 *  - Any other build starts "on trial". This covers installs made by the
 *    original firmware too, which knows nothing about this guard.
 *  - A build that runs for OTA_GUARD_GOOD_SECONDS with its web server up
 *    becomes the good one (so a build that can't serve pages falls back too,
 *    and the cluster can always be updated again).
 *  - A build that starts more than OTA_GUARD_MAX_STARTS times without getting
 *    there is abandoned: the cluster switches back to the previous firmware.
 *
 * The previous firmware is the slot the update handler recorded ("prev"), or,
 * when the original firmware did the install, the other OTA slot if it holds
 * Digifiz firmware, else the factory slot.
 *
 * Limit: this runs inside the new firmware, so it can't help a build that
 * crashes before app_main. That needs a wired flash.
 */
#include <string.h>
#include "esp_log.h"
#include "esp_ota_ops.h"
#include "esp_app_desc.h"
#include "esp_system.h"
#include "nvs_flash.h"
#include "nvs.h"
#include "ota_guard.h"

static const char *TAG = "ota_guard";
#define GUARD_NS "ota_guard"
#define SHA_LEN 17 // 16 hex characters + terminator

static bool s_on_trial = false;
static bool s_server_up = false;

void ota_guard_server_up(void)
{
    s_server_up = true;
}

static bool holds_digifiz(const esp_partition_t *p)
{
    esp_app_desc_t d;
    return p && esp_ota_get_partition_description(p, &d) == ESP_OK &&
           strncmp(d.project_name, esp_app_get_description()->project_name, sizeof(d.project_name)) == 0;
}

// The firmware to go back to when the guard didn't record one
static const esp_partition_t *guess_previous(const esp_partition_t *run)
{
    if (!run || run->subtype == ESP_PARTITION_SUBTYPE_APP_FACTORY)
        return NULL;
    const esp_partition_t *other = esp_partition_find_first(ESP_PARTITION_TYPE_APP,
        run->subtype == ESP_PARTITION_SUBTYPE_APP_OTA_0 ? ESP_PARTITION_SUBTYPE_APP_OTA_1 : ESP_PARTITION_SUBTYPE_APP_OTA_0, NULL);
    if (holds_digifiz(other))
        return other;
    const esp_partition_t *factory = esp_partition_find_first(ESP_PARTITION_TYPE_APP, ESP_PARTITION_SUBTYPE_APP_FACTORY, NULL);
    return holds_digifiz(factory) ? factory : NULL;
}

void ota_guard_boot(void)
{
    esp_err_t err = nvs_flash_init();
    if (err != ESP_OK) {
        // Leave NVS recovery to the normal start-up code
        ESP_LOGW(TAG, "NVS not ready (%s), skipping update check", esp_err_to_name(err));
        return;
    }
    nvs_handle_t h;
    if (nvs_open(GUARD_NS, NVS_READWRITE, &h) != ESP_OK) {
        return;
    }
    char me[SHA_LEN] = {0}, good[SHA_LEN] = {0};
    size_t len = sizeof(good);
    esp_app_get_elf_sha256(me, sizeof(me));
    if (nvs_get_str(h, "good", good, &len) == ESP_OK && strcmp(good, me) == 0) {
        nvs_close(h); // this build has already proved itself
        return;
    }

    uint8_t starts = 0;
    nvs_get_u8(h, "starts", &starts);
    starts++;
    nvs_set_u8(h, "starts", starts);
    nvs_commit(h);
    ESP_LOGW(TAG, "Firmware on trial, start %u of %u", starts, OTA_GUARD_MAX_STARTS);

    if (starts > OTA_GUARD_MAX_STARTS) {
        const esp_partition_t *run = esp_ota_get_running_partition();
        const esp_partition_t *back = NULL;
        char prev[17] = {0};
        len = sizeof(prev);
        if (nvs_get_str(h, "prev", prev, &len) == ESP_OK)
            back = esp_partition_find_first(ESP_PARTITION_TYPE_APP, ESP_PARTITION_SUBTYPE_ANY, prev);
        if (!holds_digifiz(back))
            back = guess_previous(run);
        nvs_erase_key(h, "starts");
        nvs_erase_key(h, "prev");
        if (!back || back == run) {
            // Nothing to go back to: stop counting so the cluster keeps running
            nvs_set_str(h, "good", me);
        }
        nvs_commit(h);
        nvs_close(h);
        if (back && back != run && esp_ota_set_boot_partition(back) == ESP_OK) {
            ESP_LOGE(TAG, "Firmware kept restarting, going back to '%s'", back->label);
            esp_restart();
        }
        ESP_LOGE(TAG, "Firmware kept restarting, and there's no previous firmware to return to");
        return;
    }
    s_on_trial = true;
    nvs_close(h);
}

void ota_guard_arm(const esp_partition_t *running)
{
    nvs_handle_t h;
    if (!running || nvs_open(GUARD_NS, NVS_READWRITE, &h) != ESP_OK) {
        return;
    }
    // "good" still names the running build, so the new one starts on trial
    nvs_set_str(h, "prev", running->label);
    nvs_set_u8(h, "starts", 0);
    nvs_commit(h);
    nvs_close(h);
    ESP_LOGI(TAG, "Update armed, previous firmware is '%s'", running->label);
}

void ota_guard_mark_good(void)
{
    if (!s_on_trial || !s_server_up) {
        return;
    }
    nvs_handle_t h;
    if (nvs_open(GUARD_NS, NVS_READWRITE, &h) == ESP_OK) {
        char me[SHA_LEN] = {0};
        esp_app_get_elf_sha256(me, sizeof(me));
        nvs_set_str(h, "good", me);
        nvs_erase_key(h, "starts");
        nvs_erase_key(h, "prev");
        nvs_commit(h);
        nvs_close(h);
    }
    s_on_trial = false;
    ESP_LOGI(TAG, "Firmware confirmed");
}

bool ota_guard_on_trial(void)
{
    return s_on_trial;
}
