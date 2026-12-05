// rc_simple - each SPACE runs one 300 ms cycle with the next value (0..255).
// Three modes; A mode is the boot-up mode:
//
// A mode (A/a):                          D mode (D/d):
//   t =   0 ms  cycle start                t =   0 ms  cycle start
//   t =  10 ms  HOLDL  (U7 GPB0) LOW       t =  10 ms  HOLDL  (U7 GPB0) LOW
//   t =  45 ms  HOLDL  HIGH                t =  45 ms  HOLDL  HIGH
//   t =  50 ms  A7..A0 (U3 GPB) = VAL      t =  50 ms  D7..D0 (U2 GPB) = VAL
//   t = 100 ms  A_2_R  (U7 GPB5) HIGH      t = 100 ms  D_2_RL (U7 GPB1) HIGH
//   t = 150 ms  OBSERVE U3 GPA (ABUS)      t = 150 ms  OBSERVE U2 GPA (DBUS)
//   t = 200 ms  A_2_R  LOW                 t = 200 ms  D_2_RL LOW
//   t = 250 ms  A7..A0 = 0x00              t = 250 ms  D7..D0 = 0x00
//   t = 300 ms  cycle end                  t = 300 ms  cycle end
// E mode (E/e): same as D mode (VAL on D7..D0, OBSERVE U2 GPA), but pulses
//   D_2_RH (U7 GPB3) instead of D_2_RL, and does not pulse HOLDL.
// HOLDL is active LOW: idle HIGH; LOW cuts the hold supply so the relays
// release. It is pulsed LOW 10..45 ms, before VAL is loaded (clear, then load).
// GPA is bit-flipped on both chips (GPA0 = bit 7 .. GPA7 = bit 0).
// The bus not in use is held at 0x00; only the active mode's strobe pulses.
// VAL is on the lines only from 50 to 250 ms; the variable keeps it for SPACE / '/'.
// SPACE = next value, / = same value again, 0 = restart at 0, F/f = 0xFF,
// A/a, D/d, E/e = switch to that mode (reruns the same value).
// Serial and the SSD1306 OLED show XX-YY: XX = VAL sent, YY = bus watched.

#include <Wire.h>
#include <Adafruit_MCP23X17.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

Adafruit_MCP23X17 U2;     // the MCP23017 chip at I2C address 0x20 (A2..A0 = 000)
Adafruit_MCP23X17 U3;     // the MCP23017 chip at I2C address 0x21 (A2..A0 = 001)
Adafruit_MCP23X17 U7;     // the MCP23017 chip at I2C address 0x22 (A2..A0 = 010)

const int A0_PIN = 8;     // pins 8..15 = GPB0..GPB7 on U3 (A0..A7)
const int D0_PIN = 8;     // pins 8..15 = GPB0..GPB7 on U2 (D0..D7)
const int D_2_RL = 9;     // pin 9  = GPB1 on U7 (was ENL)
const int D_2_RH = 11;    // pin 11 = GPB3 on U7 (was ENH)
const int A_2_R  = 13;    // pin 13 = GPB5 on U7 (was ENHL)
const int HOLDL  = 8;     // pin 8  = GPB0 on U7 (was D_LDL), active LOW: idle HIGH

char mode = 'A';          // 'A' (boot), 'D' or 'E'
uint8_t val = 0;          // first pass 0, then +1 each pass up to 255
uint8_t seen = 0;         // bus value watched on GPA at t = 150 ms

// GPA is wired in reverse order (GPA0 = bit 7 .. GPA7 = bit 0): flip the 8 bits
uint8_t flip8(uint8_t v) {
  uint8_t r = 0;
  for (int b = 0; b < 8; b++) {
    if (v & (1 << b)) r |= 1 << (7 - b);
  }
  return r;
}

// Wait until 'ms' milliseconds after 'start'
void waitUntil(unsigned long start, unsigned long ms) {
  while (millis() - start < ms) { }
}

// Show "XX-YY" (sent-watched) on the OLED, 5 x 24 = 120 wide, centered
void showResult() {
  char buf[6];
  sprintf(buf, "%02X-%02X", val, seen);
  display.clearDisplay();
  display.setCursor((SCREEN_WIDTH - 120) / 2, 8);   // rows 8..39
  display.print(buf);

  // Mode at the bottom in smaller text: 12 px per char, centered
  const char *label = mode == 'A' ? "ABus Mode" : mode == 'D' ? "DL Mode" : "DU Mode";
  display.setTextSize(2);             // 12 x 16 pixels per character
  display.setCursor((SCREEN_WIDTH - 12 * strlen(label)) / 2, SCREEN_HEIGHT - 16);  // rows 48..63
  display.print(label);
  display.setTextSize(4);
  display.display();
}

void setup() {
  Serial.begin(115200);
  delay(3000);            // give the serial monitor time to connect

  Wire.begin(0, 1);       // I2C: SDA = GPIO0, SCL = GPIO1
  U2.begin_I2C(0x20);     // connect to U2
  U3.begin_I2C(0x21);     // connect to U3
  U7.begin_I2C(0x22);     // connect to U7

  display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(4);             // 24 x 32 pixels per character

  for (int b = 0; b < 8; b++) {
    U3.pinMode(A0_PIN + b, OUTPUT);   // A0..A7 as outputs
    U3.pinMode(b, INPUT);             // GPA0..GPA7 as inputs (OBSERVE ABUS)
    U2.pinMode(D0_PIN + b, OUTPUT);   // D0..D7 as outputs
    U2.pinMode(b, INPUT);             // GPA0..GPA7 as inputs (OBSERVE DBUS)
  }
  U3.writeGPIOB(0);
  U2.writeGPIOB(0);
  U7.pinMode(A_2_R, OUTPUT);
  U7.digitalWrite(A_2_R, LOW);
  U7.pinMode(D_2_RL, OUTPUT);
  U7.digitalWrite(D_2_RL, LOW);
  U7.pinMode(D_2_RH, OUTPUT);
  U7.digitalWrite(D_2_RH, LOW);
  U7.digitalWrite(HOLDL, HIGH);       // set HIGH before enabling so it never glitches LOW
  U7.pinMode(HOLDL, OUTPUT);
}

void loop() {
  // Pick the chip and strobe for this mode; the other bus stays at 0x00
  Adafruit_MCP23X17 &bus = mode == 'A' ? U3 : U2;
  int strobe = mode == 'A' ? A_2_R : mode == 'D' ? D_2_RL : D_2_RH;

  unsigned long t0 = millis();
  if (mode != 'E') {                  // HOLDL pulse in A and D modes only
    waitUntil(t0, 10);
    U7.digitalWrite(HOLDL, LOW);      // t = 10 ms: cut hold, release relays
    waitUntil(t0, 45);
    U7.digitalWrite(HOLDL, HIGH);     // t = 45 ms: hold back on, before VAL
  }
  waitUntil(t0, 50);
  bus.writeGPIOB(val);                // t = 50 ms: apply VAL
  waitUntil(t0, 100);
  U7.digitalWrite(strobe, HIGH);      // t = 100 ms: strobe HIGH
  waitUntil(t0, 150);
  seen = flip8(bus.readGPIOA());      // t = 150 ms: OBSERVE the bus
  waitUntil(t0, 200);
  U7.digitalWrite(strobe, LOW);       // t = 200 ms: strobe LOW
  waitUntil(t0, 250);
  bus.writeGPIOB(0);                  // t = 250 ms: drive 0x00 (val kept for next step)
  waitUntil(t0, 300);               // t = 300 ms: end of cycle

  Serial.printf("%c: SENT-WATCHED = %02X-%02X%s\n", mode,
                val, seen, val == seen ? "" : "  <-- MISMATCH");
  showResult();                       // OLED: XX-YY

  // Wait here until SPACE (next value), '0' (restart at 0), '/' (repeat), F (0xFF),
  // or A/D/E (switch mode and repeat the same value)
  Serial.println("Press SPACE for next, / to repeat, 0 to reset, F for 0xFF, A, D or E for mode");
  while (true) {
    int c = Serial.read();
    if (c == ' ') { val++; break; }   // 0,1,...,255 then wraps back to 0
    if (c == '0') { val = 0; break; }
    if (c == '/') break;              // same VAL again
    if (c == 'f' || c == 'F') { val = 0xFF; break; }  // all 8 lines HIGH
    if (c == 'd' || c == 'D' || c == 'e' || c == 'E') {  // D/E mode: release ABUS
      mode = toupper(c);
      U3.writeGPIOB(0);
      break;
    }
    if (c == 'a' || c == 'A') {       // A mode: release DBUS
      mode = 'A';
      U2.writeGPIOB(0);
      break;
    }
    delay(10);
  }
}
