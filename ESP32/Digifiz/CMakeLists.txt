# The following five lines of boilerplate have to be in your project's
# CMakeLists in this exact order for cmake to work correctly
cmake_minimum_required(VERSION 3.16)

list(APPEND EXTRA_COMPONENT_DIRS components/nvs_wifi_connect/)
list(APPEND EXTRA_COMPONENT_DIRS components/xparam/)

if(NOT DEFINED PROJECT_VER)
    set(PROJECT_VER "v1.0.24-remote-1.4.0")
endif()
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(Digifiz)
