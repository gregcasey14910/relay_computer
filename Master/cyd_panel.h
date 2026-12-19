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
void panel_halt();          // stop the clock (A/D link failure)

#endif
