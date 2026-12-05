// rc_simple - each SPACE runs one 300 ms cycle with the next value (0..255).
// Three modes; A mode is the boot-up mode:
//
// A mode (A/a):                          D mode (D/d):
//   t =   0 ms  cycle start                t =   0 ms  cycle start
//   t =  10 ms  HOLDL  (U7 GPB0) LOW       t =  10 ms  HOLDL  (U7 GPB0) LOW
//   t =  45 ms  HOLDL  HIGH                t =  45 ms  HOLDL  HIGH
//   t =  50 ms  A7..A0 (U3 GPB) = VAL      t =  50 ms  D7..D0 (U2 GPB) = VAL
//   t = 100 ms  A_2_R  (U7 GPB5) HIGH      t = 100 ms  D_2_RL (U7 GPB1) HIGH
//   t = 100+S/2 OBSERVE U3 GPA (ABUS)      t = 100+S/2 OBSERVE U2 GPA (DBUS)
//   t = 100+S   A_2_R  LOW                 t = 100+S   D_2_RL LOW
//   t = 150+S   A7..A0 = 0x00              t = 150+S   D7..D0 = 0x00
//   t = 200+S   cycle end                  t = 200+S   cycle end
// S = strobe length, default 100 ms; + / - change it by 50 ms (50..2000 ms)
// without running a cycle. The OLED bottom line shows the mode and S.
// E mode (E/e): same as D mode (VAL on D7..D0, OBSERVE U2 GPA), but pulses
//   D_2_RH (U7 GPB3) instead of D_2_RL, and does not pulse HOLDL.
// HOLDL is active LOW: idle HIGH; LOW cuts the hold supply so the relays
// release. It is pulsed LOW 10..45 ms, before VAL is loaded (clear, then load).
// GPA is bit-flipped on both chips (GPA0 = bit 7 .. GPA7 = bit 0).
// The bus not in use is held at 0x00; only the active mode's strobe pulses.
// VAL is on the lines only from 50 to 150+S ms; the variable keeps it for SPACE / '/'.
// SPACE = next value (+0x10: 00,10,20,...,F0), / = same value again, 0 = restart at 0, F/f = 0xFF,
// A/a, D/d, E/e = switch to that mode (reruns the same value).
// X/x = write on ABUS, read back on DBUS; Y/y = write on DBUS, read back on ABUS.
//   Each step is a write cycle (HOLDL release, load VAL) then a read cycle (no
//   HOLDL, bus 0x00, MUX on, GPA reads the register). OLED XX-YY = written-read;
//   serial shows OK/FAIL with missing/extra bits.
// Serial and the SSD1306 OLED show XX-YY: XX = VAL sent, YY = bus watched.
//
// T/t = random test: 100 random values 00..FF. Each is written on a random bus
// (A or D, normal cycle with HOLDL release), then read back on a random bus
// (A or D) with a read cycle: no HOLDL pulse, MCP drives 0x00, strobe on, so
// the held R relays drive the bus through the MUX and GPA reads the register.
// The four paths AA, AD, DA, DD get 25 runs each, in shuffled order.
// Every run is checked (read == written); a summary lists fails per path and
// per bit (missing = should be 1, read 0; extra = should be 0, read 1).
// On a FAIL it retries: read again on the same bus, read on the other bus,
// then write the same value again and read on the same read bus; each step
// prints PASS/FAIL and the summary counts how many fails each step fixed.
// Pass/fail and the bit counts use the first read only.
// OLED shows VV-RR and "T<n> F<fails>", then PASS/FAIL. Any key aborts.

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

char mode = 'A';          // 'A' (boot), 'D', 'E', 'X' (A->D) or 'Y' (D->A)
uint8_t val = 0;          // first pass 0, then +0x10 each pass (00,10,...,F0)
uint8_t seen = 0;         // bus value watched on GPA at the strobe midpoint
unsigned long strobeMs = 100;  // strobe length; + / - adjust in 50 ms steps (50..2000)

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

// OLED: 'top' in large text (24 px per char, up to 5 chars), 'bottom' in
// smaller text (12 px per char, up to 10 chars), both centered
void showScreen(const char *top, const char *bottom) {
  display.clearDisplay();
  display.setTextSize(4);             // 24 x 32 pixels per character
  display.setCursor((SCREEN_WIDTH - 24 * strlen(top)) / 2, 8);   // rows 8..39
  display.print(top);
  display.setTextSize(2);             // 12 x 16 pixels per character
  display.setCursor((SCREEN_WIDTH - 12 * strlen(bottom)) / 2, SCREEN_HEIGHT - 16);  // rows 48..63
  display.print(bottom);
  display.display();
}

// Show "XX-YY" (sent-watched), with the mode and strobe length below
void showResult() {
  char buf[6];
  sprintf(buf, "%02X-%02X", val, seen);
  char label[12];             // e.g. "DL 500ms": mode and strobe length
  snprintf(label, sizeof label, "%s %lums",
           mode == 'A' ? "A" : mode == 'D' ? "DL" : mode == 'E' ? "DU" :
           mode == 'X' ? "A>D" : "D>A", strobeMs);
  showScreen(buf, label);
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

// One cycle on bus m ('A', 'D' or 'E'); returns the bus value watched at the
// strobe midpoint.
//   Write: release = true,  value = VAL -> cut hold, then load VAL.
//   Read:  release = false, value = 0   -> hold kept, MCP drives 0x00, the MUX
//          connects the held R relays to the bus, so GPA sees the register.
uint8_t runCycle(char m, uint8_t value, bool release) {
  Adafruit_MCP23X17 &bus = m == 'A' ? U3 : U2;
  Adafruit_MCP23X17 &other = m == 'A' ? U2 : U3;
  int strobe = m == 'A' ? A_2_R : m == 'D' ? D_2_RL : D_2_RH;
  other.writeGPIOB(0);                // the bus not in use stays at 0x00

  unsigned long t0 = millis();
  if (release) {
    waitUntil(t0, 10);
    U7.digitalWrite(HOLDL, LOW);      // t = 10 ms: cut hold, release relays
    waitUntil(t0, 45);
    U7.digitalWrite(HOLDL, HIGH);     // t = 45 ms: hold back on, before VAL
  }
  waitUntil(t0, 50);
  bus.writeGPIOB(value);              // t = 50 ms: apply VAL
  unsigned long S = strobeMs;
  waitUntil(t0, 100);
  U7.digitalWrite(strobe, HIGH);      // t = 100 ms: strobe HIGH
  waitUntil(t0, 100 + S / 2);
  uint8_t w = flip8(bus.readGPIOA()); // strobe midpoint: OBSERVE the bus
  waitUntil(t0, 100 + S);
  U7.digitalWrite(strobe, LOW);       // t = 100 + S: strobe LOW
  waitUntil(t0, 150 + S);
  bus.writeGPIOB(0);                  // t = 150 + S: drive 0x00
  waitUntil(t0, 200 + S);             // t = 200 + S: end of cycle
  return w;
}

// T: 100 random values. Each one is written on a random bus (A or D), then
// read back on a random bus (A or D) and checked. The four write/read paths
// (AA, AD, DA, DD) are shuffled in every group of 4, so each gets 25 runs.
// Any key aborts.
void randomTest() {
  const int N = 100;
  const char *pathName[4] = {"AA", "AD", "DA", "DD"};   // write bus, read bus
  int order[4] = {0, 1, 2, 3};
  int runs[4] = {0}, fails[4] = {0};
  int missing[8] = {0}, extra[8] = {0};
  int pass = 0, echoBad = 0, done = 0;
  int reSame = 0, reOther = 0, reWrite = 0;   // fails that PASS on each retry step
  char top[8], bottom[12];

  while (Serial.available()) Serial.read();   // drop the 'T' and anything after it
  Serial.println("\nT: 100 random values, write on A/D, read back on A/D (any key aborts)");
  for (int i = 0; i < N; i++) {
    if (Serial.available()) { Serial.println("T: aborted"); break; }
    if (i % 4 == 0) {                 // reshuffle the 4 paths
      for (int k = 3; k > 0; k--) {
        int j = random(k + 1);
        int t = order[k]; order[k] = order[j]; order[j] = t;
      }
    }
    int p = order[i % 4];
    char wb = p < 2 ? 'A' : 'D';
    char rb = (p & 1) ? 'D' : 'A';
    uint8_t v = random(256);

    uint8_t echo = runCycle(wb, v, true);   // write: bus should show v
    uint8_t r = runCycle(rb, 0, false);     // read: register onto the bus
    done++;
    runs[p]++;
    if (echo != v) echoBad++;
    uint8_t miss = v & ~r, ext = r & ~v;
    for (int b = 0; b < 8; b++) {
      if (miss & (1 << b)) missing[b]++;
      if (ext & (1 << b)) extra[b]++;
    }
    if (r == v) pass++; else fails[p]++;

    Serial.printf("T %3d  W=%c %02X", i + 1, wb, v);
    if (echo != v) Serial.printf(" (bus %02X!)", echo);
    Serial.printf("  R=%c %02X  ", rb, r);
    if (r == v) Serial.println("OK");
    else {
      Serial.printf("FAIL  missing %02X  extra %02X\n", miss, ext);
      // Retry steps, in order, each checked against v:
      //   1. read again on the same bus   (register unchanged?)
      //   2. read on the other bus        (bus-side read problem?)
      //   3. write v again on the same write bus, then read on the read bus
      char ob = rb == 'A' ? 'D' : 'A';
      uint8_t r2 = runCycle(rb, 0, false);
      uint8_t r3 = runCycle(ob, 0, false);
      runCycle(wb, v, true);
      uint8_t r4 = runCycle(rb, 0, false);
      if (r2 == v) reSame++;
      if (r3 == v) reOther++;
      if (r4 == v) reWrite++;
      Serial.printf("        reread %c %02X %s   other %c %02X %s   rewrite %c->%c %02X %s\n",
                    rb, r2, r2 == v ? "PASS" : "FAIL",
                    ob, r3, r3 == v ? "PASS" : "FAIL",
                    wb, rb, r4, r4 == v ? "PASS" : "FAIL");
    }

    sprintf(top, "%02X-%02X", v, r);
    snprintf(bottom, sizeof bottom, "T%d F%d", i + 1, done - pass);
    showScreen(top, bottom);
  }

  Serial.printf("\nT done: %d/%d passed", pass, done);
  if (echoBad) Serial.printf(", %d write echoes wrong", echoBad);
  Serial.println();
  if (done > pass) {
    int f = done - pass;
    Serial.printf("  of %d fails, PASS on: reread same bus %d, other bus %d, rewrite %d\n",
                  f, reSame, reOther, reWrite);
  }
  Serial.print("  path fails:");
  for (int p = 0; p < 4; p++) Serial.printf("  %s %d/%d", pathName[p], fails[p], runs[p]);
  Serial.println();
  Serial.println("  bit      7  6  5  4  3  2  1  0");
  Serial.print("  missing");
  for (int b = 7; b >= 0; b--) Serial.printf(" %2d", missing[b]);
  Serial.print("\n  extra  ");
  for (int b = 7; b >= 0; b--) Serial.printf(" %2d", extra[b]);
  Serial.println();

  snprintf(bottom, sizeof bottom, "%d/%d", pass, done);
  showScreen(pass == done ? "PASS" : "FAIL", bottom);
}

void loop() {
  if (mode == 'X' || mode == 'Y') {   // write on one bus, read back on the other
    char wb = mode == 'X' ? 'A' : 'D';
    char rb = mode == 'X' ? 'D' : 'A';
    uint8_t echo = runCycle(wb, val, true);  // write cycle (HOLDL release, load VAL)
    seen = runCycle(rb, 0, false);           // read cycle (register onto the bus)
    Serial.printf("%c: W=%c %02X", mode, wb, val);
    if (echo != val) Serial.printf(" (bus %02X!)", echo);
    Serial.printf("  R=%c %02X  strobe %lu ms  %s", rb, seen, strobeMs,
                  val == seen ? "OK" : "FAIL");
    if (val != seen)
      Serial.printf("  missing %02X  extra %02X", val & ~seen, seen & ~val);
    Serial.println();
  } else {
    seen = runCycle(mode, val, mode != 'E');   // HOLDL release in A and D modes only
    Serial.printf("%c: SENT-WATCHED = %02X-%02X  strobe %lu ms%s\n", mode,
                  val, seen, strobeMs, val == seen ? "" : "  <-- MISMATCH");
  }
  showResult();                       // OLED: XX-YY

  // Wait here until SPACE (next value), '0' (restart at 0), '/' (repeat), F (0xFF),
  // or A/D/E (switch mode and repeat the same value)
  Serial.println("Press SPACE for next, / to repeat, 0 to reset, F for 0xFF, A D E X Y for mode, + / - strobe, T test");
  while (true) {
    int c = Serial.read();
    if (c == ' ') { val += 0x10; break; }  // upper nibble: 00,10,...,F0 then wraps to 00
    if (c == '0') { val = 0; break; }
    if (c == '/') break;              // same VAL again
    if ((c == '+' || c == '=') && strobeMs < 2000) {  // longer strobe (no cycle run)
      strobeMs += 50;
      showResult();
      Serial.printf("strobe %lu ms\n", strobeMs);
    }
    if ((c == '-' || c == '_') && strobeMs > 50) {    // shorter strobe (no cycle run)
      strobeMs -= 50;
      showResult();
      Serial.printf("strobe %lu ms\n", strobeMs);
    }
    if (c == 't' || c == 'T') {       // random write/read test, then wait again
      randomTest();
      U2.writeGPIOB(0);
      U3.writeGPIOB(0);
      Serial.println("Press SPACE for next, / to repeat, 0 to reset, F for 0xFF, A D E X Y for mode, + / - strobe, T test");
    }
    if (c == 'f' || c == 'F') { val = 0xFF; break; }  // all 8 lines HIGH
    if (c == 'd' || c == 'D' || c == 'e' || c == 'E') {  // D/E mode: release ABUS
      mode = toupper(c);
      U3.writeGPIOB(0);
      break;
    }
    if (c == 'x' || c == 'X' || c == 'y' || c == 'Y') {  // X: A->D, Y: D->A
      mode = toupper(c);
      break;                          // runCycle zeroes the bus not in use
    }
    if (c == 'a' || c == 'A') {       // A mode: release DBUS
      mode = 'A';
      U2.writeGPIOB(0);
      break;
    }
    delay(10);
  }
}
