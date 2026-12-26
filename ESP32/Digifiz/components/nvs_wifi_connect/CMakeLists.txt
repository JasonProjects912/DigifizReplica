idf_build_get_property(python PYTHON)
# The Wi-Fi settings page is stored gzipped, like the cluster's other pages
set(WIFI_PAGE_SRC ${COMPONENT_DIR}/source/nvs_wifi_connect.html)
set(WIFI_PAGE_GZ ${CMAKE_CURRENT_BINARY_DIR}/nvs_wifi_connect.html.gz)
idf_component_register(
    SRCS 
        source/nvs_wifi_connect.c
        source/nvs_wifi_connect_http_server.c
    INCLUDE_DIRS 
        include
    PRIV_INCLUDE_DIRS 
        private_include
    REQUIRES 
       esp_http_server
       #mdns
    PRIV_REQUIRES 
        nvs_flash 
        esp_wifi
    EMBED_FILES 
        ${WIFI_PAGE_GZ}
)
add_custom_command(OUTPUT ${WIFI_PAGE_GZ}
    COMMAND ${python} ${COMPONENT_DIR}/tools/gzip_file.py ${WIFI_PAGE_SRC} ${WIFI_PAGE_GZ}
    DEPENDS ${WIFI_PAGE_SRC} ${COMPONENT_DIR}/tools/gzip_file.py
    VERBATIM)
add_custom_target(nvs_wifi_connect_page ALL DEPENDS ${WIFI_PAGE_GZ})
add_dependencies(${COMPONENT_LIB} nvs_wifi_connect_page)