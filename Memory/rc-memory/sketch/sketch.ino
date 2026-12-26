// RC Memory, microcontroller side: shows the frames that python/main.py sends on the LED array (8 rows x 13 columns).
// No frame for 3 s = the Linux side is not running: the four corners blink, so that an old picture is never taken for live.
#include <Arduino_RouterBridge.h>
#include <Arduino_LED_Matrix.h>
#include <vector>

Arduino_LED_Matrix matrix;

const int ROWS = 8, COLS = 13, SIZE = ROWS * COLS;
uint8_t frame[SIZE] = {0};
volatile unsigned long last_frame = 0;

void draw(std::vector<uint8_t> f) {
  if (f.size() != SIZE) return;
  memcpy(frame, f.data(), SIZE);
  last_frame = millis();
}

void setup() {
  matrix.begin();
  matrix.setGrayscaleBits(3);
  matrix.clear();
  Bridge.begin();
  Bridge.provide("draw", draw);
}

void loop() {
  if (millis() - last_frame > 3000) {
    memset(frame, 0, SIZE);
    if (millis() / 500 % 2) frame[0] = frame[COLS - 1] = frame[SIZE - COLS] = frame[SIZE - 1] = 7;
  }
  matrix.draw(frame);
  delay(10);
}
