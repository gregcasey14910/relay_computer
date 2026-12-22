// Relay_Tester - HK19F-DC5V relay tester on an ESP32-C3 Super Mini.
// Wiring: Relay_Tester/hardware/relay_tester_wiring.html
//
//   GPIO5  COIL_DRV  -> R1 1k -> Q1 base; Q1 switches K1 pin 1 to GND, K1 pin 16 = +5 V
//   GPIO3  COM_A     <- K1 pin 4  (pole A: NC pin 6 tied to 3V3, NO pin 8 -> 1k -> GND)
//   GPIO4  COM_B     <- K1 pin 13 (pole B: NC pin 11 tied to 3V3, NO pin 9 -> 1k -> GND)
//   GPIO8  onboard blue LED (active LOW): status
//
// Each COM pin has the ESP's internal pull-up AND pull-down enabled, so it
// reads about half supply when COM touches neither contact. The ADC reading
// is classified as:
//   N = on NC (> 2200 mV)   O = on NO (< 500 mV)   - = between (moving / open)
//
// Keys (serial monitor, 115200):
//   SPACE / s  one test cycle with full detail
//   r          run 100 cycles, summary + PASS/FAIL
//   m          live monitor of both COM pins (any key stops)
//   e          toggle the coil on / off by hand
//   p          hold profile: COM mV at 5..1000 ms after coil on, 5 runs
//   h / ?      help

#include <Arduino.h>
#include "driver/gpio.h"

const int DRV = 5, COMA = 3, COMB = 4, LED = 8;
const int NC_MV = 2200;        // above: COM on NC (3V3)
const int NO_MV = 500;         // below: COM on NO (1k to GND)
const int DIRTY_MV = 150;      // NO closed but reading above this: dirty / high-resistance contact (info only)
const bool CONTINUITY_ONLY = true; // true: pass/fail on make/break only, a high NO reading is not a failure
const float MAX_OP_MS = 15.0;  // operate (NO make) must finish within this
const float MAX_REL_MS = 15.0; // release (NC make) must finish within this
const int WINDOW_MS = 30;      // sampling window per transition
const int HOLD_MS = 50;        // coil on time before the hold reading
const int REST_MS = 60;        // coil off time between cycles

const int PIN[2] = {COMA, COMB};
const char *POLE[2] = {"A", "B"};
bool coilOn = false;

void setBias() {
  for (int p = 0; p < 2; p++) gpio_set_pull_mode((gpio_num_t)PIN[p], GPIO_PULLUP_PULLDOWN);
}

int readMv(int pin) { return analogReadMilliVolts(pin); }

char cls(int mv) { return mv > NC_MV ? 'N' : (mv < NO_MV ? 'O' : '-'); }

int avgMv(int pin, int n = 32) {
  long s = 0;
  for (int i = 0; i < n; i++) s += readMv(pin);
  return s / n;
}

void coil(bool on) {
  digitalWrite(DRV, on ? HIGH : LOW);
  coilOn = on;
}

// One transition (operate or release) for both poles, sampled for WINDOW_MS.
struct Trans {
  char start, end;
  long tLeave, tArrive, tSettle;  // microseconds from the drive edge, -1 = never
  int arrivals;                   // entries into the target state (1 = clean, >1 = bounce)
  int changes;
  int midMin, midMax;             // readings seen while between contacts
};

void sampleTransition(bool energize, Trans t[2]) {
  char target = energize ? 'O' : 'N';
  char last[2];
  for (int p = 0; p < 2; p++) {
    t[p].start = last[p] = cls(readMv(PIN[p]));
    t[p].tLeave = t[p].tArrive = t[p].tSettle = -1;
    t[p].arrivals = 0;
    t[p].changes = 0;
    t[p].midMin = 9999;
    t[p].midMax = -1;
  }
  unsigned long t0 = micros();
  coil(energize);
  while (micros() - t0 < (unsigned long)WINDOW_MS * 1000UL) {
    for (int p = 0; p < 2; p++) {
      int mv = readMv(PIN[p]);
      long now = micros() - t0;
      char c = cls(mv);
      if (c == '-') {
        if (mv < t[p].midMin) t[p].midMin = mv;
        if (mv > t[p].midMax) t[p].midMax = mv;
      }
      if (c != last[p]) {
        t[p].changes++;
        t[p].tSettle = now;
        if (t[p].tLeave < 0) t[p].tLeave = now;
        if (c == target) {
          t[p].arrivals++;
          if (t[p].tArrive < 0) t[p].tArrive = now;
        }
        last[p] = c;
      }
    }
  }
  for (int p = 0; p < 2; p++) t[p].end = last[p];
}

float ms(long us) { return us < 0 ? -1.0f : us / 1000.0f; }

struct Cycle {
  bool ok;
  char restState[2];
  Trans op[2], rel[2];
  int holdMv[2], restMv[2];
  String why;
};

Cycle runCycle() {
  Cycle c;
  c.ok = true;
  c.why = "";
  for (int p = 0; p < 2; p++) {
    c.restMv[p] = avgMv(PIN[p], 16);
    c.restState[p] = cls(c.restMv[p]);
    if (c.restState[p] != 'N') { c.ok = false; c.why += String(" rest") + POLE[p] + "-not-on-NC"; }
  }
  sampleTransition(true, c.op);
  delay(HOLD_MS - WINDOW_MS > 0 ? HOLD_MS - WINDOW_MS : 0);
  for (int p = 0; p < 2; p++) c.holdMv[p] = avgMv(PIN[p]);
  sampleTransition(false, c.rel);
  for (int p = 0; p < 2; p++) {
    const char *n = POLE[p];
    if (c.op[p].end != 'O') { c.ok = false; c.why += String(" ") + n + "-NO-never-made"; }
    else if (ms(c.op[p].tArrive) > MAX_OP_MS) { c.ok = false; c.why += String(" ") + n + "-slow-operate"; }
    if (!CONTINUITY_ONLY && c.holdMv[p] > DIRTY_MV) { c.ok = false; c.why += String(" ") + n + "-dirty-NO(" + c.holdMv[p] + "mV)"; }
    if (c.rel[p].end != 'N') { c.ok = false; c.why += String(" ") + n + "-NC-never-remade"; }
    else if (ms(c.rel[p].tArrive) > MAX_REL_MS) { c.ok = false; c.why += String(" ") + n + "-slow-release"; }
  }
  return c;
}

void printTrans(const char *name, Trans t[2]) {
  for (int p = 0; p < 2; p++) {
    Serial.printf("  %-8s pole %s: %c -> %c  leave %6.2f ms  arrive %6.2f ms  settle %6.2f ms  bounces %d",
                  name, POLE[p], t[p].start, t[p].end, ms(t[p].tLeave), ms(t[p].tArrive), ms(t[p].tSettle),
                  t[p].arrivals > 0 ? t[p].arrivals - 1 : 0);
    if (t[p].midMax >= 0) Serial.printf("  between %d..%d mV", t[p].midMin, t[p].midMax);
    Serial.println();
  }
}

void blink(int n, int onMs, int offMs) {
  for (int i = 0; i < n; i++) {
    digitalWrite(LED, LOW); delay(onMs);
    digitalWrite(LED, HIGH); delay(offMs);
  }
}

void singleTest() {
  Serial.println("\n--- single cycle ---");
  Cycle c = runCycle();
  Serial.printf("  rest     A %4d mV (%c)   B %4d mV (%c)\n", c.restMv[0], c.restState[0], c.restMv[1], c.restState[1]);
  printTrans("operate", c.op);
  Serial.printf("  hold     A %4d mV (%c)   B %4d mV (%c)   [NO closed should read < %d mV]\n",
                c.holdMv[0], cls(c.holdMv[0]), c.holdMv[1], cls(c.holdMv[1]), DIRTY_MV);
  printTrans("release", c.rel);
  Serial.printf("  result: %s%s\n", c.ok ? "PASS" : "FAIL:", c.why.c_str());
  blink(c.ok ? 1 : 4, c.ok ? 400 : 80, 120);
}

void runMany(int n) {
  Serial.printf("\n--- %d cycles (any key aborts) ---\n", n);
  while (Serial.available()) Serial.read();
  int fails = 0, done = 0;
  float opMin[2] = {99, 99}, opMax[2] = {0, 0}, relMin[2] = {99, 99}, relMax[2] = {0, 0};
  int bounceOp[2] = {0, 0}, bounceRel[2] = {0, 0}, holdMax[2] = {0, 0};
  double opSum[2] = {0, 0}, relSum[2] = {0, 0}, holdSum[2] = {0, 0};
  int opN[2] = {0, 0}, relN[2] = {0, 0};
  for (int i = 0; i < n; i++) {
    if (Serial.available()) { Serial.println("  aborted"); break; }
    Cycle c = runCycle();
    done++;
    for (int p = 0; p < 2; p++) {
      float o = ms(c.op[p].tArrive), r = ms(c.rel[p].tArrive);
      if (o >= 0) { opMin[p] = min(opMin[p], o); opMax[p] = max(opMax[p], o); opSum[p] += o; opN[p]++; }
      if (r >= 0) { relMin[p] = min(relMin[p], r); relMax[p] = max(relMax[p], r); relSum[p] += r; relN[p]++; }
      holdSum[p] += c.holdMv[p];
      bounceOp[p] = max(bounceOp[p], c.op[p].arrivals - 1);
      bounceRel[p] = max(bounceRel[p], c.rel[p].arrivals - 1);
      holdMax[p] = max(holdMax[p], c.holdMv[p]);
    }
    if (!c.ok) {
      fails++;
      Serial.printf("  cycle %3d FAIL:%s\n", i + 1, c.why.c_str());
    }
    digitalWrite(LED, (i & 1) ? HIGH : LOW);
    delay(REST_MS);
  }
  digitalWrite(LED, HIGH);
  Serial.printf("  %d/%d cycles passed\n", done - fails, done);
  for (int p = 0; p < 2; p++) {
    Serial.printf("  pole %s: operate %5.2f..%5.2f ms  release %5.2f..%5.2f ms  max bounces op %d rel %d  worst hold %d mV\n",
                  POLE[p], opMin[p], opMax[p], relMin[p], relMax[p], bounceOp[p], bounceRel[p], holdMax[p]);
  }
  bool pass = fails == 0 && done == n;
  // Machine-readable summary for the PC logger (Relay_Tester/pc/relay_log.py):
  // DATA,1,result,cycles,passed, then per pole A then B:
  //   opMin,opAvg,opMax,relMin,relAvg,relMax (ms, -1 = never), bounceOp,bounceRel, holdAvg,holdMax (mV)
  Serial.printf("DATA,1,%s,%d,%d", pass ? "PASS" : "FAIL", done, done - fails);
  for (int p = 0; p < 2; p++) {
    Serial.printf(",%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%d,%d,%.0f,%d",
                  opN[p] ? opMin[p] : -1.0f, opN[p] ? opSum[p] / opN[p] : -1.0, opN[p] ? opMax[p] : -1.0f,
                  relN[p] ? relMin[p] : -1.0f, relN[p] ? relSum[p] / relN[p] : -1.0, relN[p] ? relMax[p] : -1.0f,
                  bounceOp[p], bounceRel[p], done ? holdSum[p] / done : -1.0, holdMax[p]);
  }
  Serial.println();
  Serial.printf("  RELAY %s\n", pass ? "PASS" : "FAIL");
  blink(pass ? 2 : 6, pass ? 400 : 80, 150);
}

void liveMonitor() {
  Serial.println("\n--- live monitor (any key stops) ---");
  while (Serial.available()) Serial.read();
  while (!Serial.available()) {
    int a = avgMv(COMA, 8), b = avgMv(COMB, 8);
    Serial.printf("  coil %s   COM A %4d mV (%c)   COM B %4d mV (%c)\n", coilOn ? "ON " : "off", a, cls(a), b, cls(b));
    delay(250);
  }
  while (Serial.available()) Serial.read();
}

// Hold the coil on and read both COM pins at fixed times after the coil edge.
// Shows whether the closed-NO reading drifts with time (settling, heating) or is steady.
void holdProfile(int runs) {
  const int T[] = {5, 10, 25, 50, 75, 100, 200, 500, 1000};
  const int NT = sizeof(T) / sizeof(T[0]);
  Serial.printf("\n--- hold profile: COM mV vs time after coil on (%d runs) ---\n", runs);
  Serial.print("  run  pole");
  for (int i = 0; i < NT; i++) Serial.printf(" %6dms", T[i]);
  Serial.println();
  for (int r = 1; r <= runs; r++) {
    int v[2][NT];
    unsigned long t0 = millis();
    coil(true);
    for (int i = 0; i < NT; i++) {
      while (millis() - t0 < (unsigned long)T[i]) {}
      for (int p = 0; p < 2; p++) v[p][i] = avgMv(PIN[p], 16);
    }
    coil(false);
    for (int p = 0; p < 2; p++) {
      Serial.printf("  %3d   %s  ", r, POLE[p]);
      for (int i = 0; i < NT; i++) Serial.printf(" %6d  ", v[p][i]);
      Serial.println();
    }
    delay(300);
    if (Serial.available()) { Serial.println("  aborted"); break; }
  }
  while (Serial.available()) Serial.read();
}

void help() {
  Serial.println("\nRelay_Tester (HK19F-DC5V)  -  COM A = GPIO3, COM B = GPIO4, coil = GPIO5");
  Serial.println("  N = on NC, O = on NO, - = between");
  Serial.printf("  mode: %s\n", CONTINUITY_ONLY ? "CONTINUITY (make/break only, NO mV is info)" : "FULL (NO must read < 150 mV)");
  Serial.println("  SPACE/s single cycle   r 100 cycles   m live monitor   e coil on/off   p hold profile   h help");
}

void setup() {
  Serial.begin(115200);
  pinMode(DRV, OUTPUT);
  coil(false);
  pinMode(LED, OUTPUT);
  digitalWrite(LED, HIGH);
  analogReadResolution(12);
  analogSetAttenuation(ADC_11db);
  readMv(COMA);                 // attach the ADC first, then turn on the bias
  readMv(COMB);
  setBias();
  delay(2000);                  // give the serial monitor time to connect
  help();
  int a = avgMv(COMA), b = avgMv(COMB);
  Serial.printf("  at rest: COM A %d mV (%c)   COM B %d mV (%c)   [expect N on both]\n", a, cls(a), b, cls(b));
}

void loop() {
  if (!Serial.available()) { delay(5); return; }
  int c = Serial.read();
  if (c == ' ' || c == 's' || c == 'S') singleTest();
  else if (c == 'r' || c == 'R') runMany(100);
  else if (c == 'm' || c == 'M') liveMonitor();
  else if (c == 'e' || c == 'E') { coil(!coilOn); Serial.printf("coil %s\n", coilOn ? "ON" : "off"); }
  else if (c == 'p' || c == 'P') holdProfile(10);
  else if (c == 'h' || c == 'H' || c == '?') help();
}
