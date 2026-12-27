// cyd_remote.h - CYD build: the remote modules (FPGA A/D register, ALU board) over ESP-NOW
#ifndef CYD_REMOTE_H
#define CYD_REMOTE_H

#include <Arduino.h>

bool fpga_link();                                   // find the bridge's channel and lock to it
bool fpga_request(uint8_t signal, uint8_t value);   // RLA/RLD/RSA/RSD with send/echo/check, 10 tries
bool reg_request(uint8_t signal, uint8_t value); // any remote A/B/C/D select or load: FPGA or relay board
void slot_request(int slot, uint8_t signal);        // SLOT_M or SLOT_XY. One load or select on the card; M_Rg or XY_R = what it must hold
bool alu_op(uint8_t fct, uint8_t b, uint8_t c);     // FCT, B, C to the ALU board; result -> Da_B, flags
const char* fpga_link_text();                       // "ch6" or "LOST", for the status line
// The relay card (RELAY_UNITS, slot known to be populated) holds its registers whenever it answers. The RELAY
// button chooses: in its relays, or emulated in its ESP32 with the relays released. Always off at power-up.
void relay_toggle();                                // the RELAY button
void relay_off();                                   // self-test: registers in the CYD now, relays released
void relay_reload();                                // after a reset: load the registers into the card again
void relay_suspend();                               // TT screen: Wi-Fi takes the radio; the switch stays as it is
void relay_resume();                                // back: radio channel again, then look for the card
void relay_service();                               // call every loop, between states
bool relay_lamp();                                  // red LED = the switch
bool boards_rest();                                 // MAX speed and no program asked for the boards: all in the CYD
bool card_update(int slot, bool go, char* text, int size);  // CARD_UPDATE to the card in this slot; text = its name and state, or why not
const char* slot_text(int slot);                    // CONFIG: where the registers of the card in this slot are
bool slot_good(int slot);
const char* relay_text();                           // status: CARD, RELAY, NoBrd, EMUL (no card), ... or NoPwr, RlyEr
const char* card_text();                            // the same without the relay faults: where the registers are
enum RelayFault { RELAY_OK, RELAY_NO_POWER, RELAY_FAULTY };
RelayFault relay_fault();                           // why RELAY went off by itself; until RELAY or RESET is pressed
const char* relay_message();                        // the same for people, "" = none
uint8_t card_read(uint8_t reg);                     // a program reads or writes CARD_ADDR + reg (definitions.h)
void card_write(uint8_t reg, uint8_t value);
void card_release();                                // RESET: at MAX speed the registers are here again
void remote_service();                              // call every loop: channel beacon, stats

#endif
