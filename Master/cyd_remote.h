// cyd_remote.h - CYD build: the remote modules (FPGA A/D register, ALU board) over ESP-NOW
#ifndef CYD_REMOTE_H
#define CYD_REMOTE_H

#include <Arduino.h>

bool fpga_link();                                   // find the bridge's channel and lock to it
bool fpga_request(uint8_t signal, uint8_t value);   // RLA/RLD/RSA/RSD with send/echo/check, 10 tries
bool reg_request(uint8_t signal, uint8_t value); // any remote A/B/C/D select or load: FPGA or relay board
bool alu_op(uint8_t fct, uint8_t b, uint8_t c);     // FCT, B, C to the ALU board; result -> Da_B, flags
const char* fpga_link_text();                       // "ch6" or "LOST", for the status line
// RELAY button: B and C on the relay board, or emulated here (quiet, no wear). Always off at power-up.
enum RelayState { RELAY_OFF, RELAY_FINDING, RELAY_ON, RELAY_FAULT };
void relay_toggle();                                // select RELAY / back to emulation
void relay_off();                                   // back to emulation now; the values stay
void relay_reload();                                // after a reset: write B and C to the relays again
void relay_suspend();                               // TT screen: Wi-Fi takes the radio; the switch stays as it is
void relay_resume();                                // back: radio channel again, then look for the board
void relay_service();                               // call every loop, between states
RelayState relay_state();
bool relay_lamp();                                  // red LED = the switch: lit when RELAY is selected, board or not
const char* relay_text();                           // status line: EMUL, NoBrd, RELAY, RlyEr
void remote_service();                              // call every loop: channel beacon, stats

#endif
