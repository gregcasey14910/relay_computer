// rc_simple - register board test (16-bit register R0..RF).
//
// Buses and strobes (all strobes on U7 GPB, HIGH = MUX relays closed):
//   A bus, 16 bits: A0..A7 = U3 GPB (read U3 GPA), A8..AF = U4 GPB (read U4 GPA).
//                   A_2_R (U7 GPB5) closes MK9..MK16: A0..AF <-> R0..RF.
//   D bus, 8 bits:  D0..D7 = U2 GPB (read U2 GPA).
//                   D_2_RL (U7 GPB1) closes MK5..MK8: D0..D7 <-> R0..R7.
//                   D_2_RH (U7 GPB3) closes MK1..MK4: D0..D7 <-> R8..RF.
//   Release (LOAD) signals on U7, active LOW (idle HIGH, LOW = cut hold, relays drop):
//     LDL (GPB0, D_LDL) releases R0..R7 (bottom half)
//     LDH (GPB2, D_LDH) releases R8..RF (top half)
//   There is no LDHL: a full 16-bit release toggles LDL and LDH together.
//   U7 GPB4 (D_LDHL) is left as an input (not driven).
//   A writes and 16-bit D writes pulse LDL + LDH; D mode pulses LDL only;
//   E mode pulses LDH only.
//
// One cycle (S = strobe length, default 100 ms; + / - change it by 50 ms):
//   t =   10 ms  release LOW  (write cycles that clear the register only)
//   t =   45 ms  release HIGH
//   t =   50 ms  bus = VAL    (0x00 for a read cycle)
//   t =  100 ms  strobe HIGH
//   t = 100+S/2  OBSERVE the bus (GPA)
//   t = 100+S    strobe LOW
//   t = 150+S    bus = 0x00
//   t = 200+S    cycle end
// A read cycle has no release pulse and drives 0x00: the MUX connects the held
// R relays to the bus, so GPA reads the register. During a write cycle GPA
// shows the driven bus (WATCHED), not the latched state; the LEDs show that.
// Buses not in use are held at 0x00. GPA is bit-flipped on every chip
// (GPA0 = bit 7 .. GPA7 = bit 0).
//
// Register write / read on a bus (used by X, Y and T):
//   A: one cycle, all 16 bits.
//   D: two cycles, D_2_RL for the low byte (after LDL + LDH release), then D_2_RH
//      for the high byte (no release, so the low byte stays).
//
// Modes (VAL is 16 bits; SPACE = +1, > / < = +/- 0x100, 0 = 0000 and release
// all 16 bits in any mode, F = FFFF,
// / = same again):
//   A    write the low byte of VAL to R0..R7 on the A bus (LDL release, ENHL,
//        A8..AF = 0x00), show SENT-WATCHED.
//   D    write the low byte of VAL to R0..R7 via D_2_RL, show SENT-WATCHED.
//   E    write the low byte of VAL to R8..RF via D_2_RH, show SENT-WATCHED.
//        (D releases R0..R7 only, E releases R8..RF only.)
//   X    write VAL on the A bus, read the register back on the D bus.
//   Y    write VAL on the D bus, read the register back on the A bus.
// Serial and the SSD1306 OLED show SENT-WATCHED (A, D, E) or WRITTEN-READ (X, Y).
//
// Q / R / S = A-bus release tests, 16 bits: start at A5A5, SPACE alternates
//   A5A5 <-> 5A5A. Each write: one release pulse, then ENHL with the value.
//   Q releases with LDH (GPB2), R with LDHL (GPB4, driven only in R mode),
//   S with LDL (GPB0).
// H/h = hold LDL and LDH LOW until any key (meter the hold supply).
// 0 = clear: write 0x0000 on the A bus (LDL + LDH release), then VAL = 0000.
//
// T/t = random test: 100 random values 0000..FFFF. Each is written on a random
// bus (A or D) and read back on a random bus (A or D); the four paths AA, AD,
// DA, DD get 25 runs each, in shuffled order. Every run is checked (read ==
// written). On a FAIL it retries: read again on the same bus, read on the
// other bus, then write again and read on the same read bus. The summary lists
// fails per path and per bit (missing = should be 1, read 0; extra = should be
// 0, read 1). Pass/fail and the bit counts use the first read only.
// OLED shows VVVV-RRRR and "T<n> F<fails>", then PASS/FAIL. Any key aborts.

#include <Wire.h>
#include <Adafruit_MCP23X17.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

Adafruit_MCP23X17 U2;     // 0x20: D bus     (GPB = D0..D7 out, GPA = read)
Adafruit_MCP23X17 U3;     // 0x21: A bus low (GPB = A0..A7 out, GPA = read)
Adafruit_MCP23X17 U7;     // 0x22: control   (GPB = release signals and strobes)
Adafruit_MCP23X17 U4;     // 0x23: A bus high(GPB = A8..AF out, GPA = read)

const int D_2_RL = 9;     // pin 9  = GPB1 on U7 (was ENL)
const int D_2_RH = 11;    // pin 11 = GPB3 on U7 (was ENH)
const int A_2_R  = 13;    // pin 13 = GPB5 on U7 (was ENHL)
const int LDL    = 8;     // pin 8  = GPB0 on U7 (D_LDL):  release R0..R7  (was "HOLDL")
const int LDH    = 10;    // pin 10 = GPB2 on U7 (D_LDH):  release R8..RF  (CK4)
// Both are active LOW: idle HIGH, pulsed LOW 10..45 ms to release.
// U7 GPB4 (D_LDHL) is not used: left as an input.
const int LDHL   = 12;    // pin 12 = GPB4 on U7 (D_LDHL): driven only in R mode
const uint8_t REL_L = 1, REL_H = 2, REL_HL = 4;   // release masks for runCycle()
const uint8_t REL_ALL = REL_L | REL_H;            // full release: LDL + LDH together

// Set LDHL (GPB4) driven HIGH (R mode) or back to an undriven input (other modes)
void driveLDHL(bool on) {
  if (on) { U7.digitalWrite(LDHL, HIGH); U7.pinMode(LDHL, OUTPUT); }
  else U7.pinMode(LDHL, INPUT);
}

char mode = 'A';          // 'A' (boot), 'D', 'E', 'X' (A->D) or 'Y' (D->A)
uint16_t val = 0;         // value under test
uint16_t seen = 0;        // WATCHED (A, D, E) or READ (X, Y)
unsigned long strobeMs = 100;  // strobe length; + / - adjust in 50 ms steps (50..2000)

const char *PROMPT =
  "SPACE next, / again, 0 = 0000, F = FFFF, > / < +-0x100, "
  "A D E X Y Q R S mode, + / - strobe, T test, H hold release";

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

// OLED: 'top' centered in large text (24 px per char if it fits in 5 chars,
// else 12 px per char), 'bottom' centered in 12 px text (up to 10 chars)
void showScreen(const char *top, const char *bottom) {
  display.clearDisplay();
  if (strlen(top) <= 5) {
    display.setTextSize(4);           // 24 x 32 pixels per character
    display.setCursor((SCREEN_WIDTH - 24 * strlen(top)) / 2, 8);   // rows 8..39
  } else {
    display.setTextSize(2);           // 12 x 16 pixels per character
    display.setCursor((SCREEN_WIDTH - 12 * strlen(top)) / 2, 16);  // rows 16..31
  }
  display.print(top);
  display.setTextSize(2);
  display.setCursor((SCREEN_WIDTH - 12 * strlen(bottom)) / 2, SCREEN_HEIGHT - 16);  // rows 48..63
  display.print(bottom);
  display.display();
}

bool is16(char m) { return strchr("XYQRS", m) != nullptr; }
bool isQRS(char m) { return m == 'Q' || m == 'R' || m == 'S'; }

// Show SENT-WATCHED / WRITTEN-READ, with the mode and strobe length below
void showResult() {
  char buf[12];
  if (is16(mode)) sprintf(buf, "%04X-%04X", val, seen);
  else sprintf(buf, "%02X-%02X", val & 0xFF, seen & 0xFF);
  char label[12];             // e.g. "DL 500ms": mode and strobe length
  snprintf(label, sizeof label, "%s %lums",
           mode == 'A' ? "A" : mode == 'D' ? "DL" : mode == 'E' ? "DH" :
           mode == 'X' ? "A>D" : mode == 'Y' ? "D>A" :
           mode == 'Q' ? "Q:H" : mode == 'R' ? "R:HL" : "S:L", strobeMs);  // fits 10 chars
  showScreen(buf, label);
}

void setup() {
  Serial.begin(115200);
  delay(3000);            // give the serial monitor time to connect

  Wire.begin(0, 1);       // I2C: SDA = GPIO0, SCL = GPIO1
  U2.begin_I2C(0x20);
  U3.begin_I2C(0x21);
  U7.begin_I2C(0x22);
  U4.begin_I2C(0x23);

  display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
  display.setTextColor(SSD1306_WHITE);

  for (int b = 0; b < 8; b++) {
    U2.pinMode(8 + b, OUTPUT);        // GPB: D0..D7
    U2.pinMode(b, INPUT);             // GPA: read D bus
    U3.pinMode(8 + b, OUTPUT);        // GPB: A0..A7
    U3.pinMode(b, INPUT);             // GPA: read A0..A7
    U4.pinMode(8 + b, OUTPUT);        // GPB: A8..AF
    U4.pinMode(b, INPUT);             // GPA: read A8..AF
  }
  U2.writeGPIOB(0);
  U3.writeGPIOB(0);
  U4.writeGPIOB(0);
  U7.pinMode(A_2_R, OUTPUT);
  U7.digitalWrite(A_2_R, LOW);
  U7.pinMode(D_2_RL, OUTPUT);
  U7.digitalWrite(D_2_RL, LOW);
  U7.pinMode(D_2_RH, OUTPUT);
  U7.digitalWrite(D_2_RH, LOW);
  U7.digitalWrite(LDL, HIGH);         // set HIGH before enabling so they never glitch LOW
  U7.pinMode(LDL, OUTPUT);
  U7.digitalWrite(LDH, HIGH);
  U7.pinMode(LDH, OUTPUT);
  driveLDHL(true);                    // GPB4 (D_LDHL): driven HIGH idle (test: does its LED light?)
}

// One cycle; returns the bus watched at the strobe midpoint.
//   kind 'A' = A bus, 16 bits (U3 + U4, A_2_R)
//   kind 'L' = D bus <-> R0..R7 (U2, D_2_RL), 8 bits
//   kind 'H' = D bus <-> R8..RF (U2, D_2_RH), 8 bits
//   Write: rel = which release signals to pulse first (REL_L / REL_H
//          mask, 0 = keep), value = VAL.
//   Read:  rel = 0, value = 0.
uint16_t runCycle(char kind, uint16_t value, uint8_t rel) {
  bool a = kind == 'A';
  int strobe = a ? A_2_R : kind == 'L' ? D_2_RL : D_2_RH;
  if (a) U2.writeGPIOB(0);            // the bus not in use stays at 0x00
  else { U3.writeGPIOB(0); U4.writeGPIOB(0); }

  unsigned long t0 = millis();
  if (rel) {
    waitUntil(t0, 10);                // t = 10 ms: cut hold, release relays
    if (rel & REL_L)  U7.digitalWrite(LDL, LOW);
    if (rel & REL_H)  U7.digitalWrite(LDH, LOW);
    if (rel & REL_HL) U7.digitalWrite(LDHL, LOW);
    waitUntil(t0, 45);                // t = 45 ms: hold back on, before VAL
    U7.digitalWrite(LDL, HIGH);
    U7.digitalWrite(LDH, HIGH);
    if (rel & REL_HL) U7.digitalWrite(LDHL, HIGH);
  }
  waitUntil(t0, 50);
  if (a) { U3.writeGPIOB(value & 0xFF); U4.writeGPIOB(value >> 8); }
  else U2.writeGPIOB(value & 0xFF);   // t = 50 ms: apply VAL
  unsigned long S = strobeMs;
  waitUntil(t0, 100);
  U7.digitalWrite(strobe, HIGH);      // t = 100 ms: strobe HIGH
  waitUntil(t0, 100 + S / 2);
  uint16_t w;                         // strobe midpoint: OBSERVE the bus
  if (a) w = flip8(U3.readGPIOA()) | (uint16_t)flip8(U4.readGPIOA()) << 8;
  else w = flip8(U2.readGPIOA());
  waitUntil(t0, 100 + S);
  U7.digitalWrite(strobe, LOW);       // t = 100 + S: strobe LOW
  waitUntil(t0, 150 + S);
  if (a) { U3.writeGPIOB(0); U4.writeGPIOB(0); }
  else U2.writeGPIOB(0);              // t = 150 + S: drive 0x00
  waitUntil(t0, 200 + S);             // t = 200 + S: end of cycle
  return w;
}

// Write all 16 bits on bus 'A' or 'D'; returns what the bus showed (echo)
uint16_t writeReg(char bus, uint16_t v) {
  if (bus == 'A') return runCycle('A', v, REL_ALL);
  uint16_t lo = runCycle('L', v & 0xFF, REL_L | REL_H);  // clears both bytes, loads R0..R7
  uint16_t hi = runCycle('H', v >> 8, 0);                // loads R8..RF, keeps R0..R7
  return lo | hi << 8;
}

// Read all 16 bits of the register on bus 'A' or 'D'
uint16_t readReg(char bus) {
  if (bus == 'A') return runCycle('A', 0, 0);
  uint16_t lo = runCycle('L', 0, 0);
  uint16_t hi = runCycle('H', 0, 0);
  return lo | hi << 8;
}

// T: 100 random 16-bit values, write on A/D, read back on A/D, check.
void randomTest() {
  const int N = 100;
  const char *pathName[4] = {"AA", "AD", "DA", "DD"};   // write bus, read bus
  int order[4] = {0, 1, 2, 3};
  int runs[4] = {0}, fails[4] = {0};
  int missing[16] = {0}, extra[16] = {0};
  int pass = 0, echoBad = 0, done = 0;
  int reSame = 0, reOther = 0, reWrite = 0;   // fails that PASS on each retry step
  char top[12], bottom[12];

  while (Serial.available()) Serial.read();   // drop the 'T' and anything after it
  Serial.println("\nT: 100 random 16-bit values, write on A/D, read back on A/D (any key aborts)");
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
    uint16_t v = random(65536);

    uint16_t echo = writeReg(wb, v);  // write: bus should show v
    uint16_t r = readReg(rb);         // read: register onto the bus
    done++;
    runs[p]++;
    if (echo != v) echoBad++;
    uint16_t miss = v & ~r, ext = r & ~v;
    for (int b = 0; b < 16; b++) {
      if (miss & (1 << b)) missing[b]++;
      if (ext & (1 << b)) extra[b]++;
    }
    if (r == v) pass++; else fails[p]++;

    Serial.printf("T %3d  W=%c %04X", i + 1, wb, v);
    if (echo != v) Serial.printf(" (bus %04X!)", echo);
    Serial.printf("  R=%c %04X  ", rb, r);
    if (r == v) Serial.println("OK");
    else {
      Serial.printf("FAIL  missing %04X  extra %04X\n", miss, ext);
      // Retry steps, in order, each checked against v:
      //   1. read again on the same bus   (register unchanged?)
      //   2. read on the other bus        (bus-side read problem?)
      //   3. write v again on the same write bus, then read on the read bus
      char ob = rb == 'A' ? 'D' : 'A';
      uint16_t r2 = readReg(rb);
      uint16_t r3 = readReg(ob);
      writeReg(wb, v);
      uint16_t r4 = readReg(rb);
      if (r2 == v) reSame++;
      if (r3 == v) reOther++;
      if (r4 == v) reWrite++;
      Serial.printf("        reread %c %04X %s   other %c %04X %s   rewrite %c->%c %04X %s\n",
                    rb, r2, r2 == v ? "PASS" : "FAIL",
                    ob, r3, r3 == v ? "PASS" : "FAIL",
                    wb, rb, r4, r4 == v ? "PASS" : "FAIL");
    }

    sprintf(top, "%04X-%04X", v, r);
    snprintf(bottom, sizeof bottom, "T%d F%d", i + 1, done - pass);
    showScreen(top, bottom);
  }

  Serial.printf("\nT done: %d/%d passed", pass, done);
  if (echoBad) Serial.printf(", %d write echoes wrong", echoBad);
  Serial.println();
  if (done > pass) {
    Serial.printf("  of %d fails, PASS on: reread same bus %d, other bus %d, rewrite %d\n",
                  done - pass, reSame, reOther, reWrite);
  }
  Serial.print("  path fails:");
  for (int p = 0; p < 4; p++) Serial.printf("  %s %d/%d", pathName[p], fails[p], runs[p]);
  Serial.println();
  Serial.print("  bit    ");
  for (int b = 15; b >= 0; b--) Serial.printf("  %X", b);
  Serial.print("\n  missing");
  for (int b = 15; b >= 0; b--) Serial.printf(" %2d", missing[b]);
  Serial.print("\n  extra  ");
  for (int b = 15; b >= 0; b--) Serial.printf(" %2d", extra[b]);
  Serial.println();

  snprintf(bottom, sizeof bottom, "%d/%d", pass, done);
  showScreen(pass == done ? "PASS" : "FAIL", bottom);
}

void loop() {
  if (mode == 'X' || mode == 'Y') {   // write on one bus, read back on the other
    char wb = mode == 'X' ? 'A' : 'D';
    char rb = mode == 'X' ? 'D' : 'A';
    uint16_t echo = writeReg(wb, val);
    seen = readReg(rb);
    Serial.printf("%c: W=%c %04X", mode, wb, val);
    if (echo != val) Serial.printf(" (bus %04X!)", echo);
    Serial.printf("  R=%c %04X  strobe %lu ms  %s", rb, seen, strobeMs,
                  val == seen ? "OK" : "FAIL");
    if (val != seen)
      Serial.printf("  missing %04X  extra %04X", val & ~seen, seen & ~val);
    Serial.println();
  } else if (isQRS(mode)) {           // A bus, 16 bits, one release signal per mode
    uint8_t rel = mode == 'Q' ? REL_H : mode == 'R' ? REL_HL : REL_L;
    const char *name = mode == 'Q' ? "LDH" : mode == 'R' ? "LDHL" : "LDL";
    seen = runCycle('A', val, rel);
    Serial.printf("%c: A bus %04X, release %s, SENT-WATCHED = %04X-%04X  strobe %lu ms%s\n",
                  mode, val, name, val, seen, strobeMs, val == seen ? "" : "  <-- MISMATCH");
  } else if (mode == 'A') {           // A -> R0..R7: LDL release, ENHL, A7..A0 = low byte
    uint8_t v8 = val & 0xFF;          // A8..AF stay 0x00
    seen = runCycle('A', v8, REL_L) & 0xFF;
    Serial.printf("A: SENT-WATCHED = %02X-%02X  (R0..R7)  strobe %lu ms%s\n",
                  v8, seen, strobeMs, v8 == seen ? "" : "  <-- MISMATCH");
  } else {                            // D -> R0..R7, E -> R8..RF (low byte of VAL)
    uint8_t v8 = val & 0xFF;
    uint8_t rel = mode == 'D' ? REL_L : REL_H;       // D: R0..R7 (LDL), E: R8..RF (LDH)
    seen = runCycle(mode == 'D' ? 'L' : 'H', v8, rel);
    Serial.printf("%c: SENT-WATCHED = %02X-%02X  (R%s)  strobe %lu ms%s\n", mode,
                  v8, seen, mode == 'D' ? "0..R7" : "8..RF", strobeMs,
                  v8 == seen ? "" : "  <-- MISMATCH");
  }
  showResult();

  Serial.println(PROMPT);
  while (true) {
    int c = Serial.read();
    if (c == ' ') {                               // +1, wraps FFFF -> 0000
      if (isQRS(mode)) val = val == 0xA5A5 ? 0x5A5A : 0xA5A5;   // Q/R/S: alternate
      else val++;
      break;
    }
    if (c == '>') { val += 0x100; break; }        // next high byte
    if (c == '<') { val -= 0x100; break; }        // previous high byte
    if (c == '0') {                   // clear: full 0x0000 write on the A bus
      runCycle('A', 0, REL_ALL);
      Serial.println("0: register cleared (A bus write 0000, LDL + LDH)");
      val = 0;
      break;
    }
    if (c == '/') break;                          // same VAL again
    if (c == 'f' || c == 'F') { val = 0xFFFF; break; }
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
    if (c == 'h' || c == 'H') {       // hold LDL + LDH LOW until a key is pressed
      U7.digitalWrite(LDL, LOW);
      U7.digitalWrite(LDH, LOW);
      Serial.println("H: LDL and LDH held LOW (all holds should be cut). Any key ends.");
      showScreen("REL", "any key");
      while (Serial.available()) Serial.read();
      while (!Serial.available()) delay(10);
      while (Serial.available()) Serial.read();
      U7.digitalWrite(LDL, HIGH);
      U7.digitalWrite(LDH, HIGH);
      Serial.println("H: released lines back HIGH");
      showResult();
      Serial.println(PROMPT);
    }
    if (c == 't' || c == 'T') {       // random write/read test, then wait again
      randomTest();
      Serial.println(PROMPT);
    }
    if (c > 0 && strchr("aAdDeExXyYqQrRsS", c)) { // switch mode
      mode = toupper(c);
      // GPB4 stays driven HIGH in every mode (test); pulsed LOW only in R mode
      if (isQRS(mode)) val = 0xA5A5;  // Q/R/S start at A5A5
      break;                          // runCycle zeroes the buses not in use
    }
    delay(10);
  }
}
