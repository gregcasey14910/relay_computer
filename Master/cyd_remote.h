// cyd_remote.h - CYD build: the remote modules (FPGA A/D register, ALU board) over ESP-NOW
#ifndef CYD_REMOTE_H
#define CYD_REMOTE_H

#include <Arduino.h>

bool fpga_link();                                   // find the bridge's channel and lock to it
bool fpga_request(uint8_t signal, uint8_t value);   // RLA/RLD/RSA/RSD with send/echo/check, 10 tries
bool reg_request(uint8_t signal, uint8_t value); // any remote A/B/C/D select or load: FPGA or relay board
bool alu_op(uint8_t fct, uint8_t b, uint8_t c);     // FCT, B, C to the ALU board; result -> Da_B, flags
const char* fpga_link_text();                       // "ch6" or "LOST", for the status line
void remote_service();                              // call every loop: channel beacon, stats

#endif
