// cyd_detail.h - DETAIL screen (button 2): everything about the current instruction
#ifndef CYD_DETAIL_H
#define CYD_DETAIL_H

#include <Adafruit_GFX.h>

bool dtl_active();
void dtl_toggle();
void dtl_repaint();     // draw the whole screen again next time
void dtl_after_state();            // call after every clock state: follows the instruction
void dtl_forget();                 // after a reset
void dtl_tick();                   // call often while active
void dtl_paint(Adafruit_GFX& g);   // the whole screen

#endif
