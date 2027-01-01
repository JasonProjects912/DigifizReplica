#include "params.h"
#include "esp_log.h"
#include <string.h>
#include "display_next.h"  // Add this include for ColoringScheme type
#include "cJSON.h"  // Add JSON library


#define TAG "EEPROM module"
const char LOG_TAG[] = "Digifiz Replica Next";

digifiz_pars_t digifiz_parameters = {
    PARAM_LIST(DEFINE_PARAM)
};

digifiz_stats_t digifiz_status;
 
xparam_table_t params_table = {
    .params = (xparam_t*)&digifiz_parameters,
    .n_params = XPARAM_COUNT(digifiz_parameters),
};

/* Save fix (Remote 1.4.1 and 1.5.1)
 * The NVS partition is 16 KB and also holds Wi-Fi and PHY calibration data.
 * Firmware up to 1.4.0 kept two full images of every setting there ("default"
 * and "store", about 2.7 KB each), and rewriting "store" needs room for a third
 * copy while it is written. On a full partition the write failed silently, so
 * settings went back to the old values at the next start.
 * Now the defaults stay in RAM (taken from the compiled-in table at start), the
 * "default" key is erased, and "store" holds only settings that differ from
 * their defaults, in the same xparam image format: older firmware reads it and
 * keeps defaults for anything missing. */
static uint32_t* s_defaults = NULL;
// Result of the last settings save since start, for the Remote's storage readout: 0 none yet, 1 stored, 2 failed
static int s_last_save = 0;

static void capture_defaults(void)
{
    if (s_defaults) return;
    s_defaults = malloc(params_table.n_params * sizeof(uint32_t));
    if (!s_defaults) {
        ESP_LOGE(TAG, "No memory for the default values.");
        return;
    }
    for (int i = 0; i < params_table.n_params; i++) s_defaults[i] = params_table.params[i].value;
}

static int changed_count(void)
{
    int n = 0;
    for (int i = 0; i < params_table.n_params; i++) {
        xparam_t* p = &params_table.params[i];
        if (p->value_type == XPARAM_STRING) continue;
        if (!s_defaults || p->value != s_defaults[i]) n++;
    }
    return n;
}

// Image of the settings that differ from their defaults (all of them if the defaults are unknown).
static uint8_t* sparse_blob(size_t* len)
{
    int n = changed_count();
    *len = XPARAM_IMAGE_SIZE(n);
    xparam_img_t* img = malloc(*len);
    if (!img) return NULL;
    img->header.magic = XPARAM_MAGIC;
    img->header.n_params = n;
    img->header._reserved[0] = 0;
    img->header._reserved[1] = 0;
    int k = 0;
    for (int i = 0; i < params_table.n_params && k < n; i++) {
        xparam_t* p = &params_table.params[i];
        if (p->value_type == XPARAM_STRING) continue;
        if (s_defaults && p->value == s_defaults[i]) continue;
        img->params[k].data = p->value;
        img->params[k].key = xparam_get_key(p);
        img->params[k].crc = xparam_get_value_crc(p->value);
        img->params[k]._reserved = 0;
        k++;
    }
    return (uint8_t*)img;
}

// Writes a blob; if the partition is full, frees the old "default" copy and then the old value, and tries again.
static esp_err_t set_blob_room(nvs_handle_t h, const char* key, const void* data, size_t len)
{
    esp_err_t err = nvs_set_blob(h, key, data, len);
    if (err == ESP_ERR_NVS_NOT_ENOUGH_SPACE) {
        ESP_LOGW(TAG, "NVS full writing %s, freeing space", key);
        if (nvs_erase_key(h, "default") == ESP_OK) nvs_commit(h);
        err = nvs_set_blob(h, key, data, len);
    }
    if (err == ESP_ERR_NVS_NOT_ENOUGH_SPACE) {
        // The new value is still in RAM: drop the old one to make room for it.
        if (nvs_erase_key(h, key) == ESP_OK) nvs_commit(h);
        err = nvs_set_blob(h, key, data, len);
    }
    if (err == ESP_OK) err = nvs_commit(h);
    if (err != ESP_OK) ESP_LOGE(TAG, "Writing %s failed: %s", key, esp_err_to_name(err));
    return err;
}

esp_err_t saveParameters(void)
{
  #ifdef DISABLE_EEPROM
  return ESP_OK;
  #endif
    // Open NVS namespace
    nvs_handle_t my_handle;
    esp_err_t err = nvs_open("digifiz", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        printf("Error (%s) opening NVS handle!\n", esp_err_to_name(err));
        return err;
    }
    // Write parameters data to NVS: only the settings that differ from their defaults
    size_t len = 0;
    uint8_t* blob_data = sparse_blob(&len);
    esp_err_t err_store = ESP_ERR_NO_MEM;
    if (blob_data){
        err_store = set_blob_room(my_handle, "store", blob_data, len);
        free(blob_data);
    }
    else{
        ESP_LOGE(TAG, "Data blob malloc failed during parameters store.");
    }
    // Write status data (odometer, trip memories)
    esp_err_t err_status = set_blob_room(my_handle, "status", (uint8_t*)&digifiz_status, sizeof(digifiz_status));
    nvs_close(my_handle);
    esp_err_t res = err_store != ESP_OK ? err_store : err_status;
    s_last_save = res == ESP_OK ? 1 : 2;
    return res;
}

int params_last_save(void) { return s_last_save; }
int params_changed(void) { return changed_count(); }
size_t params_store_bytes(void) { return XPARAM_IMAGE_SIZE(changed_count()); }

void load_defaults()
{
    ESP_LOGI(TAG, "Restoring default parameter values...");
    if (!s_defaults) {
        ESP_LOGE(TAG, "Default values not captured.");
        return;
    }
    for (int i = 0; i < params_table.n_params; i++) params_table.params[i].value = s_defaults[i];
    ESP_LOGI(TAG, "Default parameter values loaded.");
}

void reinit_load_default_color_scheme()
{
    ESP_LOGI(TAG, "Restoring default parameter values...");
    nvs_handle_t my_handle;
    esp_err_t err = nvs_open("digifiz", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        printf("Error (%s) opening NVS handle!\n", esp_err_to_name(err));
    } 
    else
    {
        load_default_color_scheme(&my_handle);
        nvs_close(my_handle);
    }
}

void load_default_color_scheme(nvs_handle_t* my_handle)
{
    // If custom scheme is enabled but not found in NVS, write the default scheme
    ESP_LOGW(TAG, "Writing default scheme...");
    memcpy((uint8_t*)&digifizCustom,(uint8_t*)&digifizStandard,sizeof(digifizStandard));
    nvs_set_blob(*my_handle, "color_scheme", (uint8_t*)&digifizCustom, sizeof(digifizCustom));
    // Commit changes to NVS
    esp_err_t err = nvs_commit(*my_handle);
    if (err != ESP_OK) {
        printf("Error (%s) committing data to NVS!\n", esp_err_to_name(err));
    }
    ESP_LOGI(TAG, "write ok");
}

void initEEPROM()
{
    nvs_handle_t my_handle;
    ESP_LOGI(TAG, "initEEPROM started");
    // load_defaults(); //from table, not from memory

    esp_err_t err = nvs_flash_init();
    if (err == ESP_ERR_NVS_NO_FREE_PAGES || err == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        // NVS partition was truncated and needs to be erased
        // Retry nvs_flash_init
        ESP_LOGI(TAG, "EEPROM erased");
        ESP_ERROR_CHECK(nvs_flash_erase());
        err = nvs_flash_init();
    }
    ESP_ERROR_CHECK(err);


    #ifdef DISABLE_EEPROM
    return;
    #endif

    err = nvs_open("digifiz", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        printf("Error (%s) opening NVS handle!\n", esp_err_to_name(err));
    } 
    else
    {
        // The defaults now stay in RAM. Firmware up to 1.4.0 kept a full copy in NVS: remove it to free space.
        capture_defaults();
        bool shrink = false;
        if (nvs_erase_key(my_handle, "default") == ESP_OK) {
            nvs_commit(my_handle);
            ESP_LOGW(TAG, "Removed the old defaults copy from NVS.");
            shrink = true;
        }

        // load parameters
        // first get length of stored data
        size_t blob_len = 0;
        err = nvs_get_blob(my_handle, "store", NULL, &blob_len);
        if (err == ESP_OK){
            // found nvs key
            uint8_t* blob = malloc(blob_len);
            if (blob){
                ESP_LOGI(TAG, "Malloc %d bytes.", blob_len);
                nvs_get_blob(my_handle, "store", blob, &blob_len);
                if (xparam_table_from_blob(&params_table, blob)){
                    ESP_LOGI(TAG, "Parameters load done.");
                    // An old full image: store it again with only the changed settings.
                    if (blob_len != XPARAM_IMAGE_SIZE(changed_count())) shrink = true;
                }
                else{
                    ESP_LOGW(TAG, "No parameters image found. Loading default.");
                    shrink = true; // saved after the status is loaded, so the odometer is kept
                }
                free(blob);
            }
            else{
                ESP_LOGE(TAG, "Blob malloc failed when reading parameters.");
            }
        }
        else if (err == ESP_ERR_NVS_NOT_FOUND){
            ESP_LOGW(TAG, "NVS key not found. Loading default.");
            shrink = true; // saved after the status is loaded, so the odometer is kept
        }
        else{
            printf("Error (%s) opening NVS key!\n", esp_err_to_name(err));
        }
        
        
        // load status 
        size_t status_len = 0;
        err = nvs_get_blob(my_handle, "status", NULL, &status_len);
        if (err == ESP_OK){
            if (status_len == sizeof(digifiz_status)){
                nvs_get_blob(my_handle, "status", (uint8_t*)&digifiz_status, &status_len);
                ESP_LOGI(TAG, "Status load done.");
            }
            else{
                ESP_LOGE(TAG, "Digifiz status size changed. Not loaded.");
            }
        }
        else{
            ESP_LOGE(TAG, "Digifiz status load failed.");
        }

        // Check for color scheme
        size_t scheme_len = 0;
        err = nvs_get_blob(my_handle, "color_scheme", NULL, &scheme_len);
        if (err == ESP_ERR_NVS_NOT_FOUND) {
            load_default_color_scheme(&my_handle);
        } else if (err != ESP_OK) {
            ESP_LOGE(TAG, "Error checking color scheme in NVS: %s", esp_err_to_name(err));
        }
        else if (err==ESP_OK)
        {
            nvs_get_blob(my_handle, "color_scheme", (uint8_t*)&digifizCustom, &scheme_len);
            ESP_LOGI(TAG, "Status load done.");
        }

        nvs_close(my_handle);
        if (shrink) {
            esp_err_t s = saveParameters();
            ESP_LOGW(TAG, "Settings stored in the compact form: %s", esp_err_to_name(s));
        }
    }

    ESP_LOGI(TAG, "initEEPROM ended");
}
