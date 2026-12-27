// j_link.h - J in slot 5, the MiniZed FPGA, over Wi-Fi (env cyd_wifi). See j_link.cpp
#pragma once
#include <stdint.h>
#ifdef WIFI_LINK
void j_service();                          // from net_service(): finds the MiniZed, puts J there or takes it back
uint16_t j_select(bool first);             // SEJ: what J puts on the address bus; first = the first clock state of it
void j_load(uint8_t signal, uint8_t v);    // LJ1 or LJ2; the CYD's copy (J_Rg) already has the byte
void j_off();                              // self-test: J in the CYD; j_service() gives it back afterwards
const char* j_text();                      // CONFIG: where J is
bool j_good();                             // the MiniZed answers and is right
void j_print(bool clear);                  // serial command n
#else
inline const char* j_text() { return "no answer"; }
inline bool j_good() { return false; }
#endif
