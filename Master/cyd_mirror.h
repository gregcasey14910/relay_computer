// cyd_mirror.h - The CYD's display, with a copy of its picture for the PC (PC_RC_CTRL shows the whole CYD)
//
// Everything drawn on `display` also goes into the copy, which exists only while a PC wants it. The copy is
// cut into tiles of 16 x 8 pixels; mirror_service() sends the tiles that changed; pc_link.cpp calls it when the line is nearly idle.
#ifndef CYD_MIRROR_H
#define CYD_MIRROR_H

#include <Adafruit_ILI9341.h>

class MirrorDisplay : public Adafruit_ILI9341 {
public:
  using Adafruit_ILI9341::Adafruit_ILI9341;
  void drawPixel(int16_t x, int16_t y, uint16_t c) override;
  void writePixel(int16_t x, int16_t y, uint16_t c) override;
  void fillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t c) override;
  void writeFillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t c) override;
  void drawFastHLine(int16_t x, int16_t y, int16_t w, uint16_t c) override;
  void drawFastVLine(int16_t x, int16_t y, int16_t h, uint16_t c) override;
  void writeFastHLine(int16_t x, int16_t y, int16_t w, uint16_t c) override;
  void writeFastVLine(int16_t x, int16_t y, int16_t h, uint16_t c) override;
};

bool mirror_start();        // from now on, and the whole picture first; false = not enough memory
void mirror_stop();
void mirror_service(void (*send)(const char* body));   // sends one message at most

#endif
