// rc_simple - register board test (16-bit register R0..RF).
//
// Buses and strobes (all strobes on U7 GPB, HIGH = MUX relays closed):
//   A bus, 16 bits: A0..A7 = U3 GPB (read U3 GPA), A8..AF = U4 GPB (read U4 GPA).
//                   A_2_R (U7 GPB5) closes MK9..MK16: A0..AF -> R0..RF.
//   D bus, 8 bits:  D0..D7 = U2 GPB (read U2 GPA).
//                   D_2_RL (U7 GPB1) closes MK5..MK8: D0..D7 -> R0..R7.
//                   D_2_RH (U7 GPB3) closes MK1..MK4: D0..D7 -> R8..RF.
//   Hold signals on U7, active LOW (idle HIGH = relays hold, LOW pulse = release):
//     HOLDL (GPB0, net "LDL") holds R0..R7
//     HOLDH (GPB2, net "LDH") holds R8..RF  (LDH net jumpered to the upper hold group)
//   U7 GPB4 (net "LDHL") is not used: driven LOW.
//
// One write cycle (S = strobe length, default 100 ms; + / - change it by 50 ms):
//   t =   10 ms  release LOW  (all MUX relays open)
//   t =   45 ms  release HIGH
//   t =   50 ms  bus = VAL
//   t =  100 ms  strobe HIGH
//   t = 100+S/2  WATCH the bus (GPA): shows the driven bus, the LEDs show the register
//   t = 100+S    strobe LOW
//   t = 150+S    bus = 0x00
//   t = 200+S    cycle end
// GPA is bit-flipped on every chip (GPA0 = bit 7 .. GPA7 = bit 0).
//
// Modes:
//   A    write all 16 bits of VAL on the A bus (HOLDL + HOLDH release, A_2_R).
//   D    write the low byte of VAL to R0..R7 via D_2_RL (HOLDL release).
//   E    write the low byte of VAL to R8..RF via D_2_RH (HOLDH release).
// Pressing A, D or E first clears all 16 bits (A-bus write 0000) and sets VAL = 0000.
// Keys: SPACE = VAL+1, / = same again, > / < = VAL +/- 0x100, F = FFFF,
//       0 = clear (A-bus write 0000, HOLDL + HOLDH), + / - = strobe length.
//       W = A-bus write A5A5 (HOLDL + HOLDH release).  (was G)
//       H = A-bus read: no release, bus driven 0000, A_2_R closed; the held R
//           relays drive A0..AF and GPA reads them. Compared with A5A5.
//       T = random test: 50 trials, each writes a random value on A (16 bits),
//           DL or DH (8 bits) and reads back on A, DL or DH (9 combinations,
//           shuffled evenly). A model of the register tracks half-writes, so
//           every read also checks the other half was not disturbed. A FAIL is
//           reread once. Summary: fails per write/read combination and per bit.
//           Any key aborts.
//       L = low-byte random test (board with only R0..R7, MK5..MK8, MK9..MK12 fitted):
//           same as T but only the A and DL paths (4 combinations), A writes are
//           0..FF, and only bits 0..7 are checked.
//       G = full random test (as T: A/DL/DH x A/DL/DH, 16 bits) on a board with
//           MK13 and MK1..MK4 NOT fitted (relay shortage):
//           - MK13 is the A-bus MUX for R8 (pin 4) and R9 (pin 13): on the A path
//             bits 8 and 9 can never be written (an A write releases HOLDH, so
//             R8/R9 drop to 0) or read (they read 0).
//           - MK1..MK4 are the whole D-high MUX (R8..RF): a DH write releases
//             HOLDH and nothing re-latches, so R8..RF all drop to 0; a DH read
//             always reads 00.
//           A second model of the register tracks what the board does without
//           those relays: a read that is wrong ONLY in the way the missing relays
//           predict is reported EXPLAINED, not FAIL.
// Serial and the SSD1306 OLED show SENT-WATCHED.

#include <Wire.h>
#include <Adafruit_MCP23X17.h>
#include <Adafruit_SSD1306.h>

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C

Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

Adafruit_MCP23X17 U2;     // 0x20: D bus     (GPB = D0..D7 out, GPA = read)
Adafruit_MCP23X17 U3;     // 0x21: A bus low (GPB = A0..A7 out, GPA = read)
Adafruit_MCP23X17 U7;     // 0x22: control   (GPB = holds and strobes)
Adafruit_MCP23X17 U4;     // 0x23: A bus high(GPB = A8..AF out, GPA = read)

const int HOLDL  = 8;     // GPB0 (net LDL): holds R0..R7, active LOW
const int D_2_RL = 9;     // GPB1 (was ENL)
const int HOLDH  = 10;    // GPB2 (net LDH): holds R8..RF, active LOW
const int D_2_RH = 11;    // GPB3 (was ENH)
const int SPARE4 = 12;    // GPB4 (net LDHL): not used, driven LOW
const int A_2_R  = 13;    // GPB5 (was ENHL)
const uint8_t REL_L = 1, REL_H = 2, REL_ALL = REL_L | REL_H;

char mode = 'A';          // 'A' (boot), 'D' or 'E'
uint16_t val = 0;         // value to write
uint16_t seen = 0;        // bus watched mid-strobe
unsigned long strobeMs = 100;  // 50..2000 ms

const char *PROMPT =
  "SPACE next, / again, 0 = clear, F = FFFF, > / < +-0x100, A D E mode, + / - strobe, "
  "W write A5A5, H read (A bus), T random test, L low-byte random test, G random test (MK13 + MK1-4 missing)";

// GPA is wired in reverse order (GPA0 = bit 7 .. GPA7 = bit 0)
uint8_t flip8(uint8_t v) {
  uint8_t r = 0;
  for (int b = 0; b < 8; b++) {
    if (v & (1 << b)) r |= 1 << (7 - b);
  }
  return r;
}

void waitUntil(unsigned long start, unsigned long ms) {
  while (millis() - start < ms) { }
}

// OLED: 'top' large and centered, 'bottom' in 12 px text
void showScreen(const char *top, const char *bottom) {
  display.clearDisplay();
  if (strlen(top) <= 5) {
    display.setTextSize(4);
    display.setCursor((SCREEN_WIDTH - 24 * strlen(top)) / 2, 8);
  } else {
    display.setTextSize(2);
    display.setCursor((SCREEN_WIDTH - 12 * strlen(top)) / 2, 16);
  }
  display.print(top);
  display.setTextSize(2);
  display.setCursor((SCREEN_WIDTH - 12 * strlen(bottom)) / 2, SCREEN_HEIGHT - 16);
  display.print(bottom);
  display.display();
}

void showResult() {
  char buf[12], label[12];
  if (mode == 'A') sprintf(buf, "%04X-%04X", val, seen);
  else sprintf(buf, "%02X-%02X", val & 0xFF, seen & 0xFF);
  snprintf(label, sizeof label, "%s %lums",
           mode == 'A' ? "A" : mode == 'D' ? "DL" : "DH", strobeMs);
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

  U7.digitalWrite(A_2_R, LOW);  U7.pinMode(A_2_R, OUTPUT);
  U7.digitalWrite(D_2_RL, LOW); U7.pinMode(D_2_RL, OUTPUT);
  U7.digitalWrite(D_2_RH, LOW); U7.pinMode(D_2_RH, OUTPUT);
  U7.digitalWrite(HOLDL, HIGH); U7.pinMode(HOLDL, OUTPUT);   // HIGH first: no glitch LOW
  U7.digitalWrite(HOLDH, HIGH); U7.pinMode(HOLDH, OUTPUT);
  U7.digitalWrite(SPARE4, LOW); U7.pinMode(SPARE4, OUTPUT);
}

// One write cycle; returns the bus watched at the strobe midpoint.
//   kind 'A' = A bus, 16 bits (A_2_R)
//   kind 'L' = D bus -> R0..R7 (D_2_RL)
//   kind 'H' = D bus -> R8..RF (D_2_RH)
//   rel = which holds to release first (REL_L / REL_H mask)
uint16_t runCycle(char kind, uint16_t value, uint8_t rel) {
  bool a = kind == 'A';
  int strobe = a ? A_2_R : kind == 'L' ? D_2_RL : D_2_RH;
  if (a) U2.writeGPIOB(0);            // the bus not in use stays at 0x00
  else { U3.writeGPIOB(0); U4.writeGPIOB(0); }

  unsigned long t0 = millis();
  waitUntil(t0, 10);                  // t = 10 ms: release (all MUX relays open)
  if (rel & REL_L) U7.digitalWrite(HOLDL, LOW);
  if (rel & REL_H) U7.digitalWrite(HOLDH, LOW);
  waitUntil(t0, 45);                  // t = 45 ms: holds back on, before VAL
  U7.digitalWrite(HOLDL, HIGH);
  U7.digitalWrite(HOLDH, HIGH);

  waitUntil(t0, 50);                  // t = 50 ms: apply VAL
  if (a) { U3.writeGPIOB(value & 0xFF); U4.writeGPIOB(value >> 8); }
  else U2.writeGPIOB(value & 0xFF);
  unsigned long S = strobeMs;
  waitUntil(t0, 100);
  U7.digitalWrite(strobe, HIGH);      // t = 100 ms: strobe HIGH
  waitUntil(t0, 100 + S / 2);
  uint16_t w;                         // strobe midpoint: watch the bus
  if (a) w = flip8(U3.readGPIOA()) | (uint16_t)flip8(U4.readGPIOA()) << 8;
  else w = flip8(U2.readGPIOA());
  waitUntil(t0, 100 + S);
  U7.digitalWrite(strobe, LOW);       // t = 100 + S: strobe LOW
  waitUntil(t0, 150 + S);
  if (a) { U3.writeGPIOB(0); U4.writeGPIOB(0); }
  else U2.writeGPIOB(0);              // t = 150 + S: bus = 0x00
  waitUntil(t0, 200 + S);
  return w;
}

// ---- T: random test, 50 trials, all write paths x all read paths ----
// Paths: 0 = A (16 bits, A bus), 1 = DL (8 bits, D bus <-> R0..R7),
//        2 = DH (8 bits, D bus <-> R8..RF).
// 'model' is what the register should hold: a DL/DH write changes only its
// half, so every read also checks that the other half was not disturbed.
const char *PATH_NAME[3] = {"A ", "DL", "DH"};
const uint16_t MK13_BITS = 0x0300;      // R8, R9: A-bus MUX relay MK13 (key G: not fitted)
const uint16_t MK1_4_BITS = 0xFF00;     // R8..RF: D-high MUX relays MK1..MK4 (key G: not fitted)

void writePath(int p, uint16_t v, uint16_t &model, uint16_t &echo) {
  if (p == 0) { echo = runCycle('A', v, REL_ALL); model = v; }
  else if (p == 1) { echo = runCycle('L', v, REL_L); model = (model & 0xFF00) | v; }
  else { echo = runCycle('H', v, REL_H); model = (model & 0x00FF) | (v << 8); }
}

// Read on path p; returns the value and sets 'mask' to the register bits it covers
// (read is returned already shifted into register bit positions)
uint16_t readPath(int p, uint16_t &mask) {
  if (p == 0) { mask = 0xFFFF; return runCycle('A', 0, 0); }
  if (p == 1) { mask = 0x00FF; return runCycle('L', 0, 0); }
  mask = 0xFF00;
  return runCycle('H', 0, 0) << 8;
}

// lowOnly (key L): only paths A and DL, A values 0..FF, only bits 0..7 checked
// noA  (key G): register bits whose A-bus MUX relay is missing (MK13 = R8, R9).
// noDH (key G): register bits whose D-high MUX relay is missing (MK1..MK4 = R8..RF).
//   'phys' models the board without those relays: a write releases the hold,
//   so a bit whose path relay is missing ends at 0; a read sees it as 0.
//   A read that matches 'phys' but not 'model' is EXPLAINED, not FAIL.
void randomTest(bool lowOnly, uint16_t noA = 0, uint16_t noDH = 0) {
  const int N = 50;
  const int nP = lowOnly ? 2 : 3, nC = nP * nP;  // paths used, combinations
  const bool sim = noA || noDH;                 // missing relays modelled
  const char tag = lowOnly ? 'L' : sim ? 'G' : 'T';
  int order[9];
  for (int k = 0; k < nC; k++) order[k] = k;
  int runs[9] = {0}, fails[9] = {0}, expl[9] = {0};   // indexed by write * 3 + read
  int nExpl = 0;
  int missing[16] = {0}, extra[16] = {0};
  int pass = 0, done = 0, echoBad = 0, reOk = 0;
  char top[12], bottom[12];

  while (Serial.available()) Serial.read();
  if (lowOnly) Serial.println("\nL: 50 random trials, LOW BYTE ONLY: write A/DL x read A/DL, bits 0..7 (any key aborts)");
  else if (sim) Serial.printf("\nG: 50 random trials, write A/DL/DH x read A/DL/DH, MISSING: MK13 (A path, bits %04X) + MK1-MK4 (DH path, bits %04X) (any key aborts)\n", noA, noDH);
  else Serial.println("\nT: 50 random trials, write A/DL/DH x read A/DL/DH (any key aborts)");
  runCycle('A', 0, REL_ALL);                    // start from a clean register
  uint16_t model = 0, phys = 0;

  for (int i = 0; i < N; i++) {
    if (Serial.available()) { Serial.printf("%c: aborted\n", tag); break; }
    if (i % nC == 0) {                          // reshuffle the combinations
      for (int k = nC - 1; k > 0; k--) {
        int j = random(k + 1);
        int t = order[k]; order[k] = order[j]; order[j] = t;
      }
    }
    int c = order[i % nC];
    int wp = c / nP, rp = c % nP;
    int combo = wp * 3 + rp;
    uint16_t v = (wp == 0 && !lowOnly) ? random(65536) : random(256);

    uint16_t echo, mask;
    writePath(wp, v, model, echo);
    if (wp == 0) phys = v & ~noA;               // missing A relays: those bits end at 0
    else if (wp == 1) phys = (phys & 0xFF00) | (v & 0xFF);
    else phys = (phys & 0x00FF) | (((v & 0xFF) << 8) & ~noDH);   // HOLDH released; only reachable bits re-latch
    uint16_t want = wp == 0 ? v : (v & 0xFF);
    if (echo != want) echoBad++;
    uint16_t r = readPath(rp, mask);
    if (lowOnly) { mask &= 0x00FF; r &= 0x00FF; }   // upper relays not fitted: ignore bits 8..F
    uint16_t exp = model & mask;
    uint16_t pexp = phys & mask & (rp == 0 ? (uint16_t)~noA : rp == 2 ? (uint16_t)~noDH : 0xFFFF);   // what the board without the missing relays gives
    done++;
    runs[combo]++;

    Serial.printf("%c %2d  W=%s %0*X", tag, i + 1, PATH_NAME[wp], (wp == 0 && !lowOnly) ? 4 : 2, v);
    if (echo != want) Serial.printf(" (bus %0*X!)", wp == 0 ? 4 : 2, echo);
    Serial.printf("  reg %04X  R=%s %04X", model, PATH_NAME[rp], r);
    if (r == exp) { pass++; Serial.println("  OK"); }
    else if (sim && r == pexp) {
      nExpl++; expl[combo]++;
      Serial.printf("  EXPLAINED  want %04X, missing relays give %04X (bits %04X)\n", exp, pexp, exp ^ pexp);
    }
    else {
      fails[combo]++;
      // G: missing/extra are measured against the missing-relay model, so bits the
      // missing relays explain (e.g. R8/R9 without MK13) are not counted as faults
      uint16_t cmp = sim ? pexp : exp;
      uint16_t miss = cmp & ~r, ext = r & ~cmp & mask;
      for (int b = 0; b < 16; b++) {
        if (miss & (1 << b)) missing[b]++;
        if (ext & (1 << b)) extra[b]++;
      }
      uint16_t m2, r2 = readPath(rp, m2);       // reread: register or read-path problem?
      if (lowOnly) r2 &= 0x00FF;
      bool r2ok = r2 == exp || (sim && r2 == pexp);
      if (r2ok) reOk++;
      Serial.printf("  FAIL  want %04X", exp);
      if (sim && pexp != exp) Serial.printf(" (or %04X with the missing relays)", pexp);
      Serial.printf("  missing %04X  extra %04X  reread %04X %s\n", miss, ext, r2, r2ok ? "PASS" : "FAIL");
    }
    sprintf(top, "%04X-%04X", exp, r);
    snprintf(bottom, sizeof bottom, "%c%d F%d", tag, i + 1, done - pass - nExpl);
    showScreen(top, bottom);
  }

  int nFail = done - pass - nExpl;
  Serial.printf("\n%c done: %d/%d passed%s", tag, pass, done, lowOnly ? " (low byte, bits 0..7)" : "");
  if (sim) Serial.printf(", %d EXPLAINED (missing MK13 + MK1-MK4), %d FAIL", nExpl, nFail);
  if (echoBad) Serial.printf(", %d write echoes wrong", echoBad);
  if (nFail) Serial.printf(", %d of %d fails PASS on reread", reOk, nFail);
  Serial.println();
  Serial.println("  fails (write \\ read)     A      DL     DH");
  for (int w = 0; w < nP; w++) {
    Serial.printf("                     %s", PATH_NAME[w]);
    for (int rr = 0; rr < nP; rr++) Serial.printf("   %d/%d", fails[w * 3 + rr], runs[w * 3 + rr]);
    Serial.println();
  }
  if (sim) {
    Serial.println("  explained (write \\ read) A      DL     DH");
    for (int w = 0; w < nP; w++) {
      Serial.printf("                     %s", PATH_NAME[w]);
      for (int rr = 0; rr < nP; rr++) Serial.printf("   %d/%d", expl[w * 3 + rr], runs[w * 3 + rr]);
      Serial.println();
    }
  }
  const int topBit = lowOnly ? 7 : 15;
  Serial.print("  bit    ");
  for (int b = topBit; b >= 0; b--) Serial.printf("  %X", b);
  Serial.print(sim ? "\n  missing (FAILs only)" : "\n  missing");
  for (int b = topBit; b >= 0; b--) Serial.printf(" %2d", missing[b]);
  Serial.print("\n  extra  ");
  for (int b = topBit; b >= 0; b--) Serial.printf(" %2d", extra[b]);
  Serial.println();

  if (sim && !nFail) {
    snprintf(bottom, sizeof bottom, "%d EXPL", nExpl);
    showScreen("PASS", bottom);
  } else {
    snprintf(bottom, sizeof bottom, "%d/%d", pass + nExpl, done);
    showScreen(nFail ? "FAIL" : "PASS", bottom);
  }
  val = 0;
}

void loop() {
  if (mode == 'A') {                  // A bus, 16 bits: HOLDL + HOLDH release
    seen = runCycle('A', val, REL_ALL);
    Serial.printf("A: SENT-WATCHED = %04X-%04X  (R0..RF)  strobe %lu ms%s\n",
                  val, seen, strobeMs, val == seen ? "" : "  <-- MISMATCH");
  } else {                            // D -> R0..R7 (HOLDL), E -> R8..RF (HOLDH)
    uint8_t v8 = val & 0xFF;
    seen = runCycle(mode == 'D' ? 'L' : 'H', v8, mode == 'D' ? REL_L : REL_H);
    Serial.printf("%c: SENT-WATCHED = %02X-%02X  (R%s)  strobe %lu ms%s\n", mode,
                  v8, seen, mode == 'D' ? "0..R7" : "8..RF", strobeMs,
                  v8 == seen ? "" : "  <-- MISMATCH");
  }
  showResult();

  Serial.println(PROMPT);
  while (true) {
    int c = Serial.read();
    if (c == ' ') { val++; break; }               // +1, wraps FFFF -> 0000
    if (c == '>') { val += 0x100; break; }
    if (c == '<') { val -= 0x100; break; }
    if (c == '/') break;                          // same VAL again
    if (c == 'f' || c == 'F') { val = 0xFFFF; break; }
    if (c == '0') {                               // clear all 16 bits
      runCycle('A', 0, REL_ALL);
      Serial.println("0: register cleared (A bus write 0000, HOLDL + HOLDH)");
      val = 0;
      break;
    }
    if (c == 'w' || c == 'W') {                   // A-bus write of A5A5 (was G)
      uint16_t w = runCycle('A', 0xA5A5, REL_ALL);
      val = 0xA5A5; seen = w;
      Serial.printf("W: A-bus WRITE A5A5  bus %04X%s\n", w, w == 0xA5A5 ? "" : "  <-- bus mismatch");
      showResult();
    }
    if (c == 'h' || c == 'H') {                   // A-bus READ: bus at 0000, no release
      uint16_t r = runCycle('A', 0x0000, 0);
      Serial.printf("H: A-bus READ  %04X  (expect A5A5 after W)  %s", r, r == 0xA5A5 ? "OK" : "FAIL");
      if (r != 0xA5A5)
        Serial.printf("  missing %04X  extra %04X", 0xA5A5 & ~r, r & ~0xA5A5);
      Serial.println();
      char top[12];
      sprintf(top, "%04X", r);
      showScreen(top, r == 0xA5A5 ? "READ OK" : "READ FAIL");
    }
    if (c == 't' || c == 'T') {                   // 50-trial random test
      randomTest(false);
      Serial.println(PROMPT);
    }
    if (c == 'l' || c == 'L') {                   // 50-trial random test, low byte only
      randomTest(true);
      Serial.println(PROMPT);
    }
    if (c == 'g' || c == 'G') {                   // 50-trial random test, MK13 + MK1..MK4 not fitted
      randomTest(false, MK13_BITS, MK1_4_BITS);
      Serial.println(PROMPT);
    }
    if ((c == '+' || c == '=') && strobeMs < 2000) {
      strobeMs += 50;
      showResult();
      Serial.printf("strobe %lu ms\n", strobeMs);
    }
    if ((c == '-' || c == '_') && strobeMs > 50) {
      strobeMs -= 50;
      showResult();
      Serial.printf("strobe %lu ms\n", strobeMs);
    }
    if (c > 0 && strchr("aAdDeE", c)) {           // switch mode: start clean
      mode = toupper(c);
      runCycle('A', 0, REL_ALL);                  // clear all 16 bits first
      val = 0;                                    // and start counting from 0
      Serial.printf("%c: mode switch, register cleared (A bus 0000), VAL = 0000\n", mode);
      break;
    }
    delay(10);
  }
}
