// cyd_config.h - CONFIG screen (button 1): the nine boards side by side, to scale, with live bits
#ifndef CYD_CONFIG_H
#define CYD_CONFIG_H

#include <Adafruit_GFX.h>

bool cfg_active();     // true = CONFIG is on the screen; whatever was going on continues behind it
void cfg_toggle();
void cfg_repaint();     // draw the whole screen again next time
void cfg_tick();       // call often while active; redraws at most every 100 ms, only what changed
void cfg_paint(Adafruit_GFX& g);   // the whole screen

#endif
