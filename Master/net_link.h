// net_link.h - Wi-Fi next to ESP-NOW (env cyd_wifi, -DWIFI_LINK). See net_link.cpp
#pragma once
#include <stdint.h>
#ifdef WIFI_LINK
void net_begin();                      // after ESP-NOW is up: join the Wi-Fi, in a task of its own
uint8_t net_channel();                 // the router's channel; 0 = not joined yet
void net_command(const char* args);    // serial command n
void net_load(uint16_t addr, const uint8_t* bytes, uint16_t count);   // the PC wrote memory (nullptr = zeros): pass it on
void net_service();                    // from loop(): messages; puts the memory board to use or takes it out of use
bool net_mem_read(uint16_t addr, uint8_t& value);    // one bus cycle on the memory board; false = use the CYD's copy
bool net_mem_write(uint16_t addr, uint8_t value);
void net_mem_changed(uint16_t addr);   // the program wrote the CYD's copy only: the board gets it later
void net_mem_off();                    // self-test: memory in the CYD; net_service() takes the board back afterwards
const char* net_mem_text();            // CONFIG: where the memory is
bool net_mem_good();                   // the board answers and holds the program
#else
inline void net_load(uint16_t, const uint8_t*, uint16_t) {}
inline bool net_mem_read(uint16_t, uint8_t&) { return false; }
inline bool net_mem_write(uint16_t, uint8_t) { return false; }
inline void net_mem_changed(uint16_t) {}
inline void net_mem_off() {}
inline const char* net_mem_text() { return "no answer"; }
inline bool net_mem_good() { return false; }
#endif
