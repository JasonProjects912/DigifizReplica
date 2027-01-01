/* 
   This example code is in the Public Domain (or CC0 licensed, at your option.)

   Unless required by applicable law or agreed to in writing, this
   software is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR
   CONDITIONS OF ANY KIND, either express or implied.
*/
#include "digifiz_ws_server.h"

#include <esp_wifi.h>
#include <esp_event.h>
#include <esp_log.h>
#include <esp_ota_ops.h>
#include "esp_app_desc.h"
#include "esp_app_format.h"
#include "esp_partition.h"
#include "ota_guard.h"
#include "esp_netif.h"
#include <esp_http_server.h>
#include <cJSON.h>
#include "nvs_wifi_connect.h"
#include "protocol.h"
#include "params.h"
#ifdef DIGIFIZ_PARTITION_LAYOUT_8MB
#include "oscilloscope.h"
#endif
#include <sys/param.h>
#include <string.h>
#include "display_next.h"
#include "adc.h"
#include "fastlog.h"
#include "cel.h"
#include <stdlib.h>


/* A simple example that demonstrates using websocket echo server
 */
static const char *WS_TAG = "ws_echo_server";

esp_err_t digifiz_register_uri_handler(httpd_handle_t server);
esp_err_t update_post_handler(httpd_req_t *req);
static esp_err_t echo_handler(httpd_req_t *req);
static esp_err_t params_get_handler(httpd_req_t *req);

#ifdef DIGIFIZ_REFIZ_DISPLAY
#include "refiz_payload.h"

static esp_err_t refiz_diagnostic_send_state(httpd_req_t *req)
{
    bool enabled;
    uint8_t payload[REFIZ_PAYLOAD_BYTES];
    refiz_diagnostic_get_state(&enabled, payload);
    cJSON *json = cJSON_CreateObject();
    if (!json) return ESP_ERR_NO_MEM;
    cJSON_AddBoolToObject(json, "enabled", enabled);
    cJSON_AddNumberToObject(json, "bit_count", REFIZ_PAYLOAD_BITS);
    cJSON *current = cJSON_AddArrayToObject(json, "payload");
    cJSON *defaults = cJSON_AddArrayToObject(json, "default_payload");
    if (!current || !defaults) { cJSON_Delete(json); return ESP_ERR_NO_MEM; }
    for (size_t i = 0; i < REFIZ_PAYLOAD_BYTES; ++i) {
        cJSON_AddItemToArray(current, cJSON_CreateNumber(payload[i]));
        cJSON_AddItemToArray(defaults, cJSON_CreateNumber(refiz_default_payload[i]));
    }
    char *body = cJSON_PrintUnformatted(json);
    cJSON_Delete(json);
    if (!body) return ESP_ERR_NO_MEM;
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-store");
    esp_err_t result = httpd_resp_sendstr(req, body);
    free(body);
    return result;
}

static esp_err_t refiz_diagnostic_handler(httpd_req_t *req)
{
    if (req->method == HTTP_GET) return refiz_diagnostic_send_state(req);
    char buf[1536];
    if (req->content_len <= 0 || req->content_len >= sizeof(buf)) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid request size");
        return ESP_FAIL;
    }

    int received = 0;
    while (received < req->content_len) {
        int chunk = httpd_req_recv(req, buf + received, req->content_len - received);
        if (chunk <= 0) {
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Failed to receive data");
            return ESP_FAIL;
        }
        received += chunk;
    }
    buf[received] = '\0';

    cJSON *json = cJSON_Parse(buf);
    cJSON *enabled = json ? cJSON_GetObjectItemCaseSensitive(json, "enabled") : NULL;
    cJSON *segments = json ? cJSON_GetObjectItemCaseSensitive(json, "segments") : NULL;
    cJSON *payload = json ? cJSON_GetObjectItemCaseSensitive(json, "payload") : NULL;
    cJSON *reset = json ? cJSON_GetObjectItemCaseSensitive(json, "reset") : NULL;
    if (!cJSON_IsBool(enabled) || (reset && !cJSON_IsBool(reset)) ||
        (payload && segments) || (cJSON_IsTrue(reset) && (payload || segments))) {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Expected enabled and optional payload or reset");
        return ESP_FAIL;
    }

    uint8_t selected[REFIZ_PAYLOAD_BYTES];
    memcpy(selected, refiz_default_payload, sizeof(selected));
    cJSON *item = NULL;
    if (payload) {
        if (!cJSON_IsArray(payload) || cJSON_GetArraySize(payload) != REFIZ_PAYLOAD_BYTES) {
            cJSON_Delete(json);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Expected exactly 65 payload bytes");
            return ESP_FAIL;
        }
        size_t byte = 0;
        cJSON_ArrayForEach(item, payload) {
            if (!cJSON_IsNumber(item) || item->valuedouble < 0 || item->valuedouble > 255 ||
                item->valuedouble != item->valueint) {
                cJSON_Delete(json);
                httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Payload bytes must be integers 0..255");
                return ESP_FAIL;
            }
            selected[byte++] = (uint8_t)item->valueint;
        }
    } else if (segments) {
        // Compatibility for a browser page cached before the raw-payload editor.
        if (!cJSON_IsArray(segments) || cJSON_GetArraySize(segments) > REFIZ_LOGICAL_SEGMENTS) {
            cJSON_Delete(json);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid legacy segments");
            return ESP_FAIL;
        }
        cJSON_ArrayForEach(item, segments) {
            if (!cJSON_IsNumber(item) || item->valuedouble < 0 ||
                item->valuedouble >= REFIZ_LOGICAL_SEGMENTS || item->valuedouble != item->valueint) {
                cJSON_Delete(json);
                httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid segment number");
                return ESP_FAIL;
            }
            unsigned bit = (unsigned)item->valueint + 3;
            selected[bit >> 3] |= 1u << (bit & 7);
        }
    }

    refiz_diagnostic_apply(cJSON_IsTrue(enabled), payload || segments ? selected : NULL, cJSON_IsTrue(reset));
    cJSON_Delete(json);
    return refiz_diagnostic_send_state(req);
}

static const httpd_uri_t refiz_diagnostic_get = {
    .uri = "/refiz_diagnostic", .method = HTTP_GET, .handler = refiz_diagnostic_handler
};
static const httpd_uri_t refiz_diagnostic_post = {
    .uri = "/refiz_diagnostic",
    .method = HTTP_POST,
    .handler = refiz_diagnostic_handler,
    .user_ctx = NULL
};
#endif
/*
 * This handler echos back the received ws data
 * and triggers an async send if certain message received
 */
static esp_err_t echo_handler(httpd_req_t *req)
{
    if (req->method == HTTP_GET) {
        ESP_LOGI(WS_TAG, "Handshake done, the new connection was opened");
        return ESP_OK;
    }
    httpd_ws_frame_t ws_pkt;
    uint8_t *buf = NULL;
    memset(&ws_pkt, 0, sizeof(httpd_ws_frame_t));
    ws_pkt.type = HTTPD_WS_TYPE_TEXT;
    /* Set max_len = 0 to get the frame len */
    esp_err_t ret = httpd_ws_recv_frame(req, &ws_pkt, 0);
    if (ret != ESP_OK) {
        ESP_LOGE(WS_TAG, "httpd_ws_recv_frame failed to get frame len with %d", ret);
        return ret;
    }
    //ESP_LOGI(TAG, "frame len is %d", ws_pkt.len);
    cJSON *json_send = cJSON_CreateObject(); 
    char *json_str = 0;
    if (ws_pkt.len) {
        /* ws_pkt.len + 1 is for NULL termination as we are expecting a string */
        buf = calloc(1, ws_pkt.len + 1);
        if (buf == NULL) {
            ESP_LOGE(WS_TAG, "Failed to calloc memory for buf");
            return ESP_ERR_NO_MEM;
        }
        ws_pkt.payload = buf;
        /* Set max_len = ws_pkt.len to get the frame payload */
        ret = httpd_ws_recv_frame(req, &ws_pkt, ws_pkt.len);
        if (ret != ESP_OK) {
            ESP_LOGE(WS_TAG, "httpd_ws_recv_frame failed with %d", ret);
            free(buf);
            return ret;
        }
        ESP_LOGI(WS_TAG, "Got packet with message: %s", ws_pkt.payload);
        cJSON *json = cJSON_Parse((char*)ws_pkt.payload); 
        if (json == NULL) { 
            const char *error_ptr = cJSON_GetErrorPtr(); 
            if (error_ptr != NULL) { 
                printf("Error: %s\n", error_ptr); 
            } 
        } 
        else
        {
            // access the JSON data 
            cJSON *name = cJSON_GetObjectItemCaseSensitive(json, "name"); 
            if (cJSON_IsString(name) && (name->valuestring != NULL)) { 
                //printf("Name: %s\n", name->valuestring); 
            } 
            cJSON *msg = cJSON_GetObjectItemCaseSensitive(json, "msg"); 
            if (cJSON_IsString(msg) && (msg->valuestring != NULL)) { 
                //printf("Msg: %s\n", msg->valuestring); 
                protocolParse(msg->valuestring,strlen(msg->valuestring)); 
            } 
            
            cJSON_AddStringToObject(json_send, "name", "digifizReply"); 
            cJSON_AddStringToObject(json_send, "msg", ws_data_send); 

            json_str = cJSON_Print(json_send); 
            //printf("json_str:%s\n",json_str);
            ws_pkt.payload = (uint8_t*)json_str;
            ws_pkt.len = strlen(json_str);
        }
        cJSON_Delete(json); 
    }
    //ESP_LOGI(TAG, "Packet type: %d", ws_pkt.type);
    ret = httpd_ws_send_frame(req, &ws_pkt);
    if (ret != ESP_OK) {
        ESP_LOGE(WS_TAG, "httpd_ws_send_frame failed with %d", ret);
    }
    free(buf);
    clearProtocolBuffer();
    if (json_str)
        cJSON_free(json_str); 
    cJSON_Delete(json_send); 
    return ret;
}

static esp_err_t set_param_post_handler(httpd_req_t *req)
{
    char buf[256];
    int ret, remaining = req->content_len;

    if (remaining >= sizeof(buf)) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Request body too large");
        return ESP_FAIL;
    }

    ret = httpd_req_recv(req, buf, remaining);
    if (ret <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Failed to receive data");
        return ESP_FAIL;
    }
    buf[ret] = '\0'; // Null-terminate

    cJSON *json = cJSON_Parse(buf);
    if (!json) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid JSON");
        return ESP_FAIL;
    }

    cJSON *name_item = cJSON_GetObjectItemCaseSensitive(json, "name");
    cJSON *value_item = cJSON_GetObjectItemCaseSensitive(json, "value");

    if (!cJSON_IsString(name_item) || name_item->valuestring == NULL || value_item == NULL) {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing or invalid 'name' or 'value'");
        return ESP_FAIL;
    }

    extern xparam_table_t params_table;
    xparam_t* param = xparam_find_by_name(&params_table, name_item->valuestring);
    if (!param) {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_404_NOT_FOUND, "Parameter not found");
        return ESP_FAIL;
    }

    // Ignore string parameters
    if (param->value_type == XPARAM_STRING) {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Setting string parameters is not supported");
        return ESP_FAIL;
    }

    // Convert value -> uint32_t for passing into xparam_set_value
    uint32_t uval = 0;

    if (cJSON_IsNumber(value_item)) {
        // float value must be bit-cast if type is float
        if (param->value_type == XPARAM_FLOAT) {
            union {
                float f;
                uint32_t u32;
            } u;
            u.f = (float)value_item->valuedouble;
            uval = u.u32;
        } else {
            // A negative value (a signed setting) goes through int32_t: converting a negative double straight to
            // uint32_t is undefined. xparam_set_value() casts back to the setting's own type.
            double dv = value_item->valuedouble;
            uval = dv < 0 ? (uint32_t)(int32_t)dv : (uint32_t)dv;
        }
    } else if (cJSON_IsString(value_item)) {
        // Try to parse string as a number
        char *endptr;
        double f = strtod(value_item->valuestring, &endptr);
        if (*endptr != '\0') {
            cJSON_Delete(json);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid number string");
            return ESP_FAIL;
        }

        if (param->value_type == XPARAM_FLOAT) {
            union {
                float f;
                uint32_t u32;
            } u;
            u.f = (float)f;
            uval = u.u32;
        } else {
            uval = (uint32_t)f;
        }
    } else {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Unsupported value type");
        return ESP_FAIL;
    }

    uint8_t result = xparam_set_value(param, uval);

    if (result == 1) {
        // Sensor settings take effect now, not at the next key-on
        updateADCSettings();
        if ((void *)param == (void *)&digifiz_parameters.airThermistorB ||
            (void *)param == (void *)&digifiz_parameters.ambThermistorDefRes ||
            (void *)param == (void *)&digifiz_parameters.ambThermistorPullUpRes)
            adcResetAmbient();
    }
    cJSON_Delete(json);

    if (result == 1) {
        httpd_resp_sendstr(req, "{\"status\":\"ok\"}");
        return ESP_OK;
    } else {
        //result = 0
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to set parameter");
        return ESP_FAIL;
    }
}

httpd_uri_t set_param_post = {
    .uri      = "/set_param",
    .method   = HTTP_POST,
    .handler  = set_param_post_handler,
    .user_ctx = NULL
};

static const httpd_uri_t example_ws = {
        .uri        = "/ws",
        .method     = HTTP_GET,
        .handler    = echo_handler,
        .user_ctx   = NULL,
        .is_websocket = true
};

static esp_err_t params_get_handler(httpd_req_t *req)
{
    char query[100];
    if (httpd_req_get_url_query_str(req, query, sizeof(query)) == ESP_OK) {
        char type[16];
        if (httpd_query_key_value(query, "type", type, sizeof(type)) == ESP_OK) {
            if (strcmp(type, "params") == 0) {
                extern xparam_table_t params_table;
                char *json_str = xparam_table_to_json(&params_table);
                if (!json_str) {
                    httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to create JSON");
                    return ESP_FAIL;
                }
                httpd_resp_set_type(req, "application/json");
                httpd_resp_sendstr(req, json_str);
                free(json_str);
                return ESP_OK;
            } else if (strcmp(type, "color") == 0) {
                cJSON *root = cJSON_CreateObject();
                cJSON *scheme = cJSON_CreateArray();
                cJSON_AddItemToObject(root, "scheme", scheme);
                for (int i = 0; i < COLORING_SCHEME_MAX_ELEMENTS; i++) {
                    cJSON *item = cJSON_CreateObject();
                    cJSON_AddNumberToObject(item, "end_segment", digifizCustom.scheme[i].end_segment);
                    cJSON_AddNumberToObject(item, "type", digifizCustom.scheme[i].type);
                    cJSON_AddNumberToObject(item, "basecolor_enabled", digifizCustom.scheme[i].basecolor_enabled);
                    cJSON_AddNumberToObject(item, "r", digifizCustom.scheme[i].r);
                    cJSON_AddNumberToObject(item, "g", digifizCustom.scheme[i].g);
                    cJSON_AddNumberToObject(item, "b", digifizCustom.scheme[i].b);
                    cJSON_AddItemToArray(scheme, item);
                }
                char *json_str = cJSON_Print(root);
                httpd_resp_set_type(req, "application/json");
                httpd_resp_sendstr(req, json_str);
                cJSON_Delete(root);
                cJSON_free(json_str);
                return ESP_OK;
            }
        }
    }

    httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing or invalid 'type' parameter");
    return ESP_FAIL;
}

static const httpd_uri_t params_get = {
    .uri      = "/params",
    .method   = HTTP_GET,
    .handler  = params_get_handler,
    .user_ctx = NULL
};

#ifdef DIGIFIZ_PARTITION_LAYOUT_8MB
static esp_err_t oscilloscope_dump_handler(httpd_req_t *req)
{
    uint8_t *payload = NULL;
    size_t payload_size = 0;
    esp_err_t ret = oscilloscope_build_dump(&payload, &payload_size);
    if (ret != ESP_OK) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR,
                            "Failed to build oscilloscope dump");
        return ret;
    }

    httpd_resp_set_type(req, "application/octet-stream");
    httpd_resp_set_hdr(req, "Content-Disposition",
                       "attachment; filename=oscilloscope_dump.bin");
    ret = httpd_resp_send(req, (const char *)payload, payload_size);
    free(payload);
    return ret;
}

static const httpd_uri_t oscilloscope_dump = {
    .uri = "/oscilloscope_dump",
    .method = HTTP_GET,
    .handler = oscilloscope_dump_handler,
    .user_ctx = NULL
};
#endif


static esp_err_t get_handler(httpd_req_t *req)
{
    extern const unsigned char digifiz_ws_connect_html_gz_start[] asm("_binary_digifiz_ws_connect_html_gz_start");
    extern const unsigned char digifiz_ws_connect_html_gz_end[] asm("_binary_digifiz_ws_connect_html_gz_end");
    const size_t digifiz_ws_connect_html_gz_size = (digifiz_ws_connect_html_gz_end - digifiz_ws_connect_html_gz_start);

    httpd_resp_set_type(req, "text/html");
    httpd_resp_set_hdr(req, "Content-Encoding", "gzip");
    httpd_resp_send(req, (const char *)digifiz_ws_connect_html_gz_start, digifiz_ws_connect_html_gz_size);
    return ESP_OK;
}
#ifdef DIGIFIZ_NEXT_DISPLAY
// Digifiz Remote, built into the firmware
static esp_err_t remote_page_handler(httpd_req_t *req)
{
    extern const unsigned char remote_html_gz_start[] asm("_binary_remote_html_gz_start");
    extern const unsigned char remote_html_gz_end[] asm("_binary_remote_html_gz_end");
    httpd_resp_set_type(req, "text/html");
    httpd_resp_set_hdr(req, "Content-Encoding", "gzip");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
    return httpd_resp_send(req, (const char *)remote_html_gz_start, remote_html_gz_end - remote_html_gz_start);
}
// "/" opens the Remote or the original page, by the "Remote as home page" setting
static esp_err_t home_page_handler(httpd_req_t *req)
{
    if (digifiz_parameters.option_remote_home.value)
        return remote_page_handler(req);
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache"); // the setting can change what "/" is
    return get_handler(req);
}
static const httpd_uri_t example_gh = {
    .uri = "/",
    .method = HTTP_GET,
    .handler = home_page_handler,
    .user_ctx = NULL};
// Both pages also have their own address, whatever the setting
static const httpd_uri_t remote_gh = {
    .uri = "/remote",
    .method = HTTP_GET,
    .handler = remote_page_handler,
    .user_ctx = NULL};
static const httpd_uri_t classic_gh = {
    .uri = "/classic",
    .method = HTTP_GET,
    .handler = get_handler,
    .user_ctx = NULL};
#else
static const httpd_uri_t example_gh = {
    .uri = "/",
    .method = HTTP_GET,
    .handler = get_handler,
    .user_ctx = NULL};
#endif

// Layout tag, so a firmware file says which partition layout it was built for
#define DFZ_STR2(x) #x
#define DFZ_STR(x) DFZ_STR2(x)
// (reported by /api/version, which also keeps the linker from dropping it)
static const char dfz_layout_tag[] = "DFZ-LAYOUT-" DFZ_STR(DIGIFIZ_PARTITION_LAYOUT_MB) "MB";

// Cluster tag, so a firmware file says which cluster type it was built for. Every type
// shares this source, and another type's display driver doesn't work on this hardware.
#if defined(DIGIFIZ_NEXT_DISPLAY)
#define DFZ_DISPLAY_NAME "NEXT"
#elif defined(DIGIFIZ_REFIZ_DISPLAY)
#define DFZ_DISPLAY_NAME "REFIZ"
#elif defined(DIGIFIZ_NCA_DISPLAY)
#define DFZ_DISPLAY_NAME "NCA"
#else
#define DFZ_DISPLAY_NAME "OTHER"
#endif
static const char dfz_display_tag[] = "DFZ-DISPLAY-" DFZ_DISPLAY_NAME;

// The layout this cluster really has, read from its partition table:
// the 4 MB layout has 1 MB app slots, the 8 MB layout has 3.9 MB slots.
static int table_layout_mb(void)
{
    const esp_partition_t *next = esp_ota_get_next_update_partition(NULL);
    if (!next) return DIGIFIZ_PARTITION_LAYOUT_MB;
    return next->size >= 0x300000 ? 8 : 4;
}

static int flash_mb_from_code(int code)
{
    static const int mb[] = {1, 2, 4, 8, 16, 32, 64, 128};
    return (code >= 0 && code < 8) ? mb[code] : 0;
}

static int running_flash_code(void)
{
    esp_image_header_t hdr;
    const esp_partition_t *run = esp_ota_get_running_partition();
    if (run && esp_partition_read(run, 0, &hdr, sizeof(hdr)) == ESP_OK && hdr.magic == ESP_IMAGE_HEADER_MAGIC)
        return hdr.spi_size;
    return -1;
}

// Firmware version and layout, for Digifiz Remote's firmware card. Since 1.5.1 also the settings
// storage (NVS) use: entries of 32 bytes, used, free, available for data (free less the page NVS
// keeps for itself) and total, the size a settings save writes,
// how many settings differ from their defaults, and the last save's result since start.
static esp_err_t api_version_handler(httpd_req_t *req)
{
    const esp_app_desc_t *d = esp_app_get_description();
    const esp_partition_t *run = esp_ota_get_running_partition();
    nvs_stats_t ns = {0};
    bool have_ns = nvs_get_stats(NULL, &ns) == ESP_OK;
    int ls = params_last_save();
    char out[640];
    snprintf(out, sizeof(out),
             "{\"project\":\"%s\",\"version\":\"%s\",\"date\":\"%s\",\"time\":\"%s\",\"idf\":\"%s\","
             "\"layout_mb\":%d,\"flash_mb\":%d,\"slot\":\"%s\",\"edition\":\"remote\",\"build\":\"%s\",\"display\":\"%s\",\"trial\":%s,"
             "\"nvs\":{\"ok\":%s,\"used\":%u,\"free\":%u,\"avail\":%u,\"total\":%u,\"store_bytes\":%u,\"changed\":%d,\"save\":\"%s\"}}",
             d->project_name, d->version, d->date, d->time, d->idf_ver,
             table_layout_mb(), flash_mb_from_code(running_flash_code()),
             run ? run->label : "", dfz_layout_tag, dfz_display_tag + sizeof("DFZ-DISPLAY-") - 1,
             ota_guard_on_trial() ? "true" : "false",
             have_ns ? "true" : "false", (unsigned)ns.used_entries, (unsigned)ns.free_entries, (unsigned)ns.available_entries, (unsigned)ns.total_entries,
             (unsigned)params_store_bytes(), params_changed(),
             ls == 1 ? "stored" : ls == 2 ? "failed" : "none");
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
    return httpd_resp_sendstr(req, out);
}
static const httpd_uri_t api_version = {
    .uri = "/api/version",
    .method = HTTP_GET,
    .handler = api_version_handler,
    .user_ctx = NULL};

#ifdef DIGIFIZ_NEXT_DISPLAY
// Fast log readings for the Remote: GET /api/flog?from=<sequence number>&max=<count>.
// Binary reply: fastlog_header_t, then count fastlog_sample_t (see fastlog.h).
#define FLOG_MAX_PER_REPLY 400
static esp_err_t api_flog_handler(httpd_req_t *req)
{
    char q[64], v[16];
    uint32_t from = 0;
    size_t max = 250;
    if (httpd_req_get_url_query_str(req, q, sizeof(q)) == ESP_OK) {
        if (httpd_query_key_value(q, "from", v, sizeof(v)) == ESP_OK) from = strtoul(v, NULL, 10);
        if (httpd_query_key_value(q, "max", v, sizeof(v)) == ESP_OK) max = strtoul(v, NULL, 10);
    }
    if (max > FLOG_MAX_PER_REPLY) max = FLOG_MAX_PER_REPLY;
    uint8_t *out = malloc(sizeof(fastlog_header_t) + max * sizeof(fastlog_sample_t));
    if (!out) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Not enough memory");
        return ESP_FAIL;
    }
    fastlog_header_t *h = (fastlog_header_t *)out;
    size_t n = fastlogRead(from, (fastlog_sample_t *)(out + sizeof(fastlog_header_t)), max, h);
    httpd_resp_set_type(req, "application/octet-stream");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
    esp_err_t r = httpd_resp_send(req, (const char *)out, sizeof(fastlog_header_t) + n * sizeof(fastlog_sample_t));
    free(out);
    return r;
}
static const httpd_uri_t api_flog = {
    .uri = "/api/flog",
    .method = HTTP_GET,
    .handler = api_flog_handler,
    .user_ctx = NULL};

// The check engine light and its log of changes, as JSON (see cel.h)
static esp_err_t api_cel_handler(httpd_req_t *req)
{
    size_t n = 192 + CEL_LOG_MAX * 72;
    char *out = malloc(n);
    if (!out) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Not enough memory");
        return ESP_FAIL;
    }
    size_t len = celLogJson(out, n);
    httpd_resp_set_type(req, "application/json");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
    esp_err_t r = len ? httpd_resp_send(req, out, len) : httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Log too long");
    free(out);
    return r;
}
static const httpd_uri_t api_cel = {
    .uri = "/api/cel",
    .method = HTTP_GET,
    .handler = api_cel_handler,
    .user_ctx = NULL};
#endif

httpd_uri_t update_post = {
	.uri	  = "/update",
	.method   = HTTP_POST,
	.handler  = update_post_handler,
	.user_ctx = NULL
};

uint8_t flag_update_active = 0;

uint8_t get_update_in_progress(void)
{
    return flag_update_active;
}

/*
 * Handle OTA file upload.
 * Checks the file before writing anything, cancels cleanly on any failure,
 * gives up on a stalled upload, and arms the start-up fallback (ota_guard).
 */
#define OTA_HEAD_LEN (sizeof(esp_image_header_t) + sizeof(esp_image_segment_header_t) + sizeof(esp_app_desc_t))

static const char *ota_check_head(const uint8_t *head)
{
    static char msg[112];
    const esp_image_header_t *img = (const esp_image_header_t *)head;
    const esp_app_desc_t *nd = (const esp_app_desc_t *)(head + sizeof(esp_image_header_t) + sizeof(esp_image_segment_header_t));
    const esp_app_desc_t *cur = esp_app_get_description();
    if (img->magic != ESP_IMAGE_HEADER_MAGIC)
        return "This isn't a firmware file.";
    if (img->chip_id != CONFIG_IDF_FIRMWARE_CHIP_ID)
        return "This firmware is for a different chip.";
    if (nd->magic_word != ESP_APP_DESC_MAGIC_WORD)
        return "This firmware file is damaged or incomplete.";
    if (strncmp(nd->project_name, cur->project_name, sizeof(nd->project_name)) != 0)
        return "This isn't Digifiz firmware.";
    (void)msg;
    return NULL;
}

/*
 * Finds the layout a firmware file was built for while it streams in:
 * Remote builds carry "DFZ-LAYOUT-4MB"/"DFZ-LAYOUT-8MB"; original builds are
 * recognised by the 8 MB-only "/oscilloscope_dump" page. Neither pattern
 * repeats its first character, so a simple reset-on-mismatch match is exact.
 */
typedef struct { uint8_t tag_i, osc_i, tag_digit, osc_seen; } layout_scan_t;
static const char LS_TAG[] = "DFZ-LAYOUT-";
static const char LS_OSC[] = "/oscilloscope_dump";

static void layout_scan(layout_scan_t *s, const uint8_t *p, int n)
{
    for (int i = 0; i < n; i++) {
        char c = (char)p[i];
        if (s->tag_i == sizeof(LS_TAG) - 1) {           // prefix matched: this is the digit
            if (!s->tag_digit && (c == '4' || c == '8')) s->tag_digit = (uint8_t)c;
            s->tag_i = 0;
        } else if (c == LS_TAG[s->tag_i]) s->tag_i++;
        else s->tag_i = (c == LS_TAG[0]);
        if (c == LS_OSC[s->osc_i]) { if (++s->osc_i == sizeof(LS_OSC) - 1) { s->osc_seen = 1; s->osc_i = 0; } }
        else s->osc_i = (c == LS_OSC[0]);
    }
}

static int layout_scan_result(const layout_scan_t *s)
{
    if (s->tag_digit) return s->tag_digit - '0';
    return s->osc_seen ? 8 : 4;
}

/*
 * Finds which cluster type a firmware file is for while it streams in. Remote
 * builds carry "DFZ-DISPLAY-" and the type's name. Original builds give
 * themselves away: only the Next has the alert-colour settings, only the ReFIZ
 * has the payload diagnostics page. KMP matching, so no match is missed.
 */
typedef struct { const char *pat; uint8_t len, i; uint8_t fail[24]; } kmp_t;

static void kmp_init(kmp_t *k, const char *p)
{
    k->pat = p;
    k->len = (uint8_t)strlen(p);
    k->i = 0;
    k->fail[0] = 0;
    for (uint8_t q = 1, j = 0; q < k->len; q++) {
        while (j && p[q] != p[j]) j = k->fail[j - 1];
        if (p[q] == p[j]) j++;
        k->fail[q] = j;
    }
}

static bool kmp_step(kmp_t *k, char c)
{
    while (k->i && c != k->pat[k->i]) k->i = k->fail[k->i - 1];
    if (c == k->pat[k->i]) k->i++;
    if (k->i < k->len) return false;
    k->i = k->fail[k->len - 1];
    return true;
}

typedef struct {
    kmp_t tag, next, refiz;
    char name[8];
    uint8_t name_len;
    bool in_name, tagged, next_seen, refiz_seen;
} display_scan_t;

static void display_scan_init(display_scan_t *s)
{
    memset(s, 0, sizeof(*s));
    kmp_init(&s->tag, "DFZ-DISPLAY-");
    kmp_init(&s->next, "rpmAlertColor_rU8");
    kmp_init(&s->refiz, "/refiz_diagnostic");
}

static void display_scan(display_scan_t *s, const uint8_t *p, int n)
{
    for (int i = 0; i < n; i++) {
        char c = (char)p[i];
        if (s->in_name) {
            if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')) {
                if (s->name_len < sizeof(s->name) - 1) s->name[s->name_len++] = c;
                continue;
            }
            s->in_name = false;
            if (s->name_len) s->tagged = true; // a bare "DFZ-DISPLAY-" (this scanner's own pattern) isn't a tag
        }
        if (kmp_step(&s->tag, c) && !s->tagged) {
            s->in_name = true;
            s->name_len = 0;
            memset(s->name, 0, sizeof(s->name));
        }
        if (kmp_step(&s->next, c)) s->next_seen = true;
        if (kmp_step(&s->refiz, c)) s->refiz_seen = true;
    }
}

// The file's cluster type ("NEXT", "REFIZ", ...), or NULL when it can't be told
static const char *display_scan_result(const display_scan_t *s)
{
    if (s->tagged) return s->name;
    if (s->next_seen != s->refiz_seen) return s->next_seen ? "NEXT" : "REFIZ";
    return NULL;
}

static const char *display_label(const char *t)
{
    if (!strcmp(t, "NEXT")) return "Digifiz Next";
    if (!strcmp(t, "REFIZ")) return "ReFIZ";
    return "different";
}

esp_err_t update_post_handler(httpd_req_t *req)
{
    char buf[1024];
    uint8_t head[OTA_HEAD_LEN];
    size_t head_len = 0;
    int remaining = req->content_len;
    int timeouts = 0;
    bool begun = false;
    esp_ota_handle_t ota_handle = 0;
    const char *fail = NULL;
    static char fail_msg[160];
    layout_scan_t scan = {0};
    static display_scan_t dscan; // static: keeps the scanner off the httpd task's stack
    display_scan_init(&dscan);
    const esp_partition_t *running = esp_ota_get_running_partition();
    const esp_partition_t *ota_partition = esp_ota_get_next_update_partition(NULL);

    if (!ota_partition) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "No slot for an update.");
        return ESP_FAIL;
    }
    if (remaining < (int)OTA_HEAD_LEN || remaining > (int)ota_partition->size) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "The file size doesn't fit this cluster's firmware slot.");
        return ESP_FAIL;
    }
    flag_update_active = 1;
    while (remaining > 0) {
        int recv_len = httpd_req_recv(req, buf, MIN(remaining, (int)sizeof(buf)));
        if (recv_len == HTTPD_SOCK_ERR_TIMEOUT) {
            if (++timeouts > 6) {
                fail = "The upload stalled. Try again.";
                break;
            }
            continue;
        }
        if (recv_len <= 0) {
            fail = "The upload was interrupted. Try again.";
            break;
        }
        timeouts = 0;
        remaining -= recv_len;
        layout_scan(&scan, (const uint8_t *)buf, recv_len);
        display_scan(&dscan, (const uint8_t *)buf, recv_len);
        const char *data = buf;
        int len = recv_len;
        if (!begun) {
            size_t take = MIN((size_t)len, sizeof(head) - head_len);
            memcpy(head + head_len, data, take);
            head_len += take;
            data += take;
            len -= (int)take;
            if (head_len < sizeof(head))
                continue;
            fail = ota_check_head(head);
            if (fail)
                break;
            if (esp_ota_begin(ota_partition, OTA_SIZE_UNKNOWN, &ota_handle) != ESP_OK) {
                fail = "Couldn't start the update.";
                break;
            }
            begun = true;
            if (esp_ota_write(ota_handle, head, head_len) != ESP_OK) {
                fail = "Couldn't write the update.";
                break;
            }
        }
        if (len > 0 && esp_ota_write(ota_handle, data, len) != ESP_OK) {
            fail = "Couldn't write the update.";
            break;
        }
    }
    if (!fail && !begun)
        fail = "The file is too short.";
    if (!fail) {
        const char *ft = display_scan_result(&dscan);
        if (ft && strcmp(ft, DFZ_DISPLAY_NAME) != 0) {
            snprintf(fail_msg, sizeof(fail_msg), "This firmware is for a %s cluster, not this %s. Its display wouldn't work here, so nothing was installed.",
                     display_label(ft), display_label(DFZ_DISPLAY_NAME));
            fail = fail_msg;
        }
    }
    if (!fail && layout_scan_result(&scan) != table_layout_mb()) {
        snprintf(fail_msg, sizeof(fail_msg), "This file is for the %d MB layout, but this cluster has the %d MB layout. Use the %d MB file.",
                 layout_scan_result(&scan), table_layout_mb(), table_layout_mb());
        fail = fail_msg;
    }
    if (!fail) {
        begun = false; // esp_ota_end frees the handle whatever the result
        if (esp_ota_end(ota_handle) != ESP_OK)
            fail = "The file didn't pass the integrity check.";
    }
    if (fail) {
        if (begun)
            esp_ota_abort(ota_handle);
        flag_update_active = 0;
        ESP_LOGE(WS_TAG, "Update failed: %s", fail);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, fail);
        return ESP_FAIL;
    }
    ota_guard_arm(running);
    if (esp_ota_set_boot_partition(ota_partition) != ESP_OK) {
        flag_update_active = 0;
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Couldn't switch to the new firmware.");
        return ESP_FAIL;
    }

    httpd_resp_sendstr(req, "Firmware update complete, rebooting now!\n");

    vTaskDelay(500 / portTICK_PERIOD_MS);
    esp_restart();

    return ESP_OK;
}


static httpd_handle_t start_webserver(void)
{
    httpd_handle_t server = NULL;
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.stack_size = NVS_WIFI_CONNECT_HTTP_STACK_SIZE;
    config.max_uri_handlers = NVS_WIFI_CONNECT_HTTP_MAX_URI_HANDLERS;
    // Start the httpd server
    ESP_LOGI(WS_TAG, "Starting server on port: '%d'", config.server_port);
    if (httpd_start(&server, &config) == ESP_OK) {
        // Registering the ws handler
        ESP_LOGI(WS_TAG, "Registering URI handlers");
        esp_err_t err = digifiz_register_uri_handler(server);
        if (err == ESP_OK) err = nvs_wifi_connect_register_uri_handler(server);
        if (err != ESP_OK) {
            ESP_LOGE(WS_TAG, "Registering URI handlers failed: %s", esp_err_to_name(err));
            httpd_stop(server);
            return NULL;
        }
        return server;
    }

    ESP_LOGI(WS_TAG, "Error starting server!");
    return NULL;
}

static esp_err_t stop_webserver(httpd_handle_t server)
{
    // Stop the httpd server
    return httpd_stop(server);
}

static void disconnect_handler(void* arg, esp_event_base_t event_base,
                               int32_t event_id, void* event_data)
{
    httpd_handle_t* server = (httpd_handle_t*) arg;
    if (*server) {
        ESP_LOGI(WS_TAG, "Stopping webserver");
        if (stop_webserver(*server) == ESP_OK) {
            *server = NULL;
        } else {
            ESP_LOGE(WS_TAG, "Failed to stop http server");
        }
    }
}

static void connect_handler(void* arg, esp_event_base_t event_base,
                            int32_t event_id, void* event_data)
{
    httpd_handle_t* server = (httpd_handle_t*) arg;
    if (*server == NULL) {
        ESP_LOGI(WS_TAG, "Starting webserver");
        *server = start_webserver();
    }
}


void digifiz_ws_connect(void)
{
    static httpd_handle_t server = NULL;
    initComProtocol();

    ESP_ERROR_CHECK(esp_event_handler_register(IP_EVENT, IP_EVENT_STA_GOT_IP, &connect_handler, &server));
    ESP_ERROR_CHECK(esp_event_handler_register(WIFI_EVENT, WIFI_EVENT_STA_DISCONNECTED, &disconnect_handler, &server));
    ESP_ERROR_CHECK(esp_event_handler_register(WIFI_EVENT, WIFI_EVENT_AP_STACONNECTED, &connect_handler, &server));
    ESP_ERROR_CHECK(esp_event_handler_register(WIFI_EVENT, WIFI_EVENT_AP_STADISCONNECTED, &disconnect_handler, &server));

    /* Start the server for the first time */
    server = start_webserver();
}

static esp_err_t set_color_scheme_handler(httpd_req_t *req)
{
    char buf[512];
    int ret, remaining = req->content_len;

    if (remaining >= sizeof(buf)) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Request body too large");
        return ESP_FAIL;
    }

    ret = httpd_req_recv(req, buf, remaining);
    if (ret <= 0) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Failed to receive data");
        return ESP_FAIL;
    }
    buf[ret] = '\0';

    cJSON *json = cJSON_Parse(buf);
    if (!json) {
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid JSON");
        return ESP_FAIL;
    }

    cJSON *scheme = cJSON_GetObjectItemCaseSensitive(json, "scheme");
    if (!cJSON_IsArray(scheme)) {
        cJSON_Delete(json);
        httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing or invalid 'scheme' array");
        return ESP_FAIL;
    }

    int i = 0;
    cJSON *item = NULL;
    cJSON_ArrayForEach(item, scheme) {
        cJSON *end_segment = cJSON_GetObjectItemCaseSensitive(item, "end_segment");
        cJSON *type = cJSON_GetObjectItemCaseSensitive(item, "type");
        cJSON *basecolor_enabled = cJSON_GetObjectItemCaseSensitive(item, "basecolor_enabled");
        cJSON *r = cJSON_GetObjectItemCaseSensitive(item, "r");
        cJSON *g = cJSON_GetObjectItemCaseSensitive(item, "g");
        cJSON *b = cJSON_GetObjectItemCaseSensitive(item, "b");
        cJSON *i_data = cJSON_GetObjectItemCaseSensitive(item, "i");

        if (!i_data || !cJSON_IsNumber(i_data)) {
            ESP_LOGE(WS_TAG, "Missing or invalid index 'i'");
            cJSON_Delete(json);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing or invalid 'i'");
            return ESP_FAIL;
        }

        i = i_data->valueint;
        ESP_LOGI(WS_TAG, "Processing scheme index: %d", i);

        if (i < 0) i = 0;
        if (i >= COLORING_SCHEME_MAX_ELEMENTS) i = COLORING_SCHEME_MAX_ELEMENTS - 1;

        if (!cJSON_IsNumber(end_segment) || !cJSON_IsNumber(type) ||
            !cJSON_IsNumber(basecolor_enabled) || !cJSON_IsNumber(r) ||
            !cJSON_IsNumber(g) || !cJSON_IsNumber(b)) {

            ESP_LOGE(WS_TAG, "Invalid scheme entry at index %d", i);
            ESP_LOGE(WS_TAG, "end_segment: %s, type: %s, basecolor_enabled: %s, r: %s, g: %s, b: %s",
                     cJSON_Print(end_segment), cJSON_Print(type),
                     cJSON_Print(basecolor_enabled), cJSON_Print(r),
                     cJSON_Print(g), cJSON_Print(b));

            cJSON_Delete(json);
            httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid scheme entry");
            return ESP_FAIL;
        }
        ESP_LOGI(WS_TAG, "end_segment: %d", end_segment->valueint);
        ESP_LOGI(WS_TAG, "type: %d", end_segment->valueint);
        ESP_LOGI(WS_TAG, "basecolor_enabled: %d", end_segment->valueint);
        ESP_LOGI(WS_TAG, "r: %d", end_segment->valueint);
        ESP_LOGI(WS_TAG, "g: %d", end_segment->valueint);
        ESP_LOGI(WS_TAG, "b: %d", end_segment->valueint);

        digifizCustom.scheme[i].end_segment = end_segment->valueint;
        digifizCustom.scheme[i].type = type->valueint;
        digifizCustom.scheme[i].basecolor_enabled = basecolor_enabled->valueint;
        digifizCustom.scheme[i].r = r->valueint;
        digifizCustom.scheme[i].g = g->valueint;
        digifizCustom.scheme[i].b = b->valueint;
        //Executed only once!
        break;
    }

    cJSON_Delete(json);

    // Store the updated scheme as a blob
    nvs_handle_t nvs_handle;
    esp_err_t err = nvs_open("digifiz", NVS_READWRITE, &nvs_handle);
    if (err != ESP_OK) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to open NVS");
        return ESP_FAIL;
    }

    err = nvs_set_blob(nvs_handle, "color_scheme", digifizCustom.scheme, sizeof(digifizCustom.scheme));
    if (err != ESP_OK) {
        nvs_close(nvs_handle);
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to save blob");
        return ESP_FAIL;
    }

    err = nvs_commit(nvs_handle);
    nvs_close(nvs_handle);

    if (err != ESP_OK) {
        httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Failed to commit NVS");
        return ESP_FAIL;
    }

    // Optional: persist to RAM again or recompile if needed
    compileColorScheme();

    httpd_resp_sendstr(req, "{\"status\":\"ok\"}");
    return ESP_OK;
}

static const httpd_uri_t set_color_scheme = {
    .uri      = "/set_color_scheme",
    .method   = HTTP_POST,
    .handler  = set_color_scheme_handler,
    .user_ctx = NULL
};

esp_err_t digifiz_register_uri_handler(httpd_handle_t server)
{
    esp_err_t ret = ESP_OK;
    ret = httpd_register_uri_handler(server, &example_gh);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &example_ws);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &update_post);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &params_get);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &set_param_post);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &set_color_scheme);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &api_version);
    if (ret)
        goto _ret;
#ifdef DIGIFIZ_NEXT_DISPLAY
    ret = httpd_register_uri_handler(server, &classic_gh);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &remote_gh);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &api_flog);
    if (ret)
        goto _ret;
    ret = httpd_register_uri_handler(server, &api_cel);
    if (ret)
        goto _ret;
#endif
#ifdef DIGIFIZ_PARTITION_LAYOUT_8MB
    ret = httpd_register_uri_handler(server, &oscilloscope_dump);
    if (ret)
        goto _ret;
#endif
#ifdef DIGIFIZ_REFIZ_DISPLAY
    ret = httpd_register_uri_handler(server, &refiz_diagnostic_get);
    if (ret) goto _ret;
    ret = httpd_register_uri_handler(server, &refiz_diagnostic_post);
#endif
    if (ret)
        goto _ret;
    ota_guard_server_up(); // every page is reachable, so this build can still be updated
_ret:
    return ret;
}
