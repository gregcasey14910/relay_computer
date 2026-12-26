// pc_link.h - Serial link to the PC program PC_RC_CTRL (protocol: PC_RC_CTRL/README.md)
#ifndef PC_LINK_H
#define PC_LINK_H

#include <Arduino.h>

void pc_link_command(char* line);     // a serial line that starts with '@'
void pc_link_service();               // call every loop: sends the registers and signals when they changed
void pc_link_console(uint8_t ch);     // the computer stored a character at CONSOLE_ADDR
void pc_link_after_state();           // counts instructions; below MAX speed the PC sees each one
void pc_link_heard();                 // the PC sent something that has to wait: it is still there
bool pc_link_urgent(const char* line); // may be carried out while a remote board is waited for
void pc_link_cancel_step();           // a panel button was pressed: do not stop at the next BASIC line
bool pc_link_live();                  // a PC is listening: no trace lines

#endif
