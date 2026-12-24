// cyd_timetemp.h - TT screen: clock face, thermometer, calendar and text, all from the internet
#ifndef CYD_TIMETEMP_H
#define CYD_TIMETEMP_H

bool tt_active();      // true = the CYD shows Time and Temp, the relay computer is paused
void tt_enter();
void tt_exit();
void tt_repaint();     // draw the whole screen again next time
void tt_tick();        // call every loop while active
#ifdef TT_SHOT
void tt_shot();        // test build only: send the TT or CONFIG screen over serial as run-length text
#endif

#endif
