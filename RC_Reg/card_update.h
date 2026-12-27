// card_update.h - this relay board gets a new program over Wi-Fi. Only for that it joins the Wi-Fi; otherwise ESP-NOW only.
#pragma once
#include <stdint.h>
bool card_update_possible();                 // built with the Wi-Fi login and the key
uint16_t card_update_id();
const char* card_update_area();          // app0 or app1: where this program is in the flash                   // first 2 bytes of the program id
void card_update_good();                     // this program works: no way back to the one before
typedef void (*UpdateShow)(const char* line1, const char* line2);
void card_update_run(UpdateShow show);       // does not come back: the board restarts, with the new program or the old one
