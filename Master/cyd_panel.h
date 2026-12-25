// cyd_panel.h - Front panel for the CYD build: 8 buttons + 8 LEDs on the MCP23017 at 0x20 (CN1),
// RGB LED for the run mode. Only compiled with -DTARGET_CYD.
#ifndef CYD_PANEL_H
#define CYD_PANEL_H

#include <Arduino.h>

void panel_init();
bool panel_tick();          // call first in loop(); false = do not clock a state this pass
void panel_after_state();   // call at the end of loop() after a state has run
bool panel_fast();          // true while free-running at FAST (display throttles its redraw)
void panel_draw_status(bool force);
void panel_status_text(char* buf, size_t size);   // run mode, speed, RELAY, self-test result
uint8_t panel_leds();       // the eight LEDs, LED1 = bit 7
bool panel_running();       // false = halted or stepping
bool panel_stepping();
void panel_halt();          // stop the clock (HALT instruction, or a remote board failed)
void panel_reset();         // PC = 0, registers cleared
int  panel_speed();         // 0 FAST, 1 10 Hz, 2 2 Hz, 3 1 Hz (clock states), 4 MAX (only from the PC)
void panel_set_speed(int n);
void panel_step_state();
void panel_wait();              // call while waiting for a remote board: keeps the buttons quick
bool panel_take_relay_press();  // RELAY pressed during such a wait
uint8_t panel_buttons();    // buttons down now, or since the last call; button 1 = bit 0
void panel_pc_buttons(uint8_t down);   // the buttons held down on the PC; repeat it while one is held
void panel_button(int n);   // act as if button n (1..8) was pressed

#endif
