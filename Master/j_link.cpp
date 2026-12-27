// j_link.cpp - env cyd_wifi: the J register in slot 5 is the MiniZed's FPGA.
//
// FPGA/minized_wifi_reg16 as it is: reg16_core behind `mzreg serve`, UDP 5016, found by broadcast. J needs three of its
// six selects:  LJ1 = D_2_RH (high byte from the data bus)  LJ2 = D_2_RL (low byte)  SEJ = R_2_A (J onto the address bus)
//
// In use at FAST and slower, and at MAX when the program asked for the boards (FF10 = 1), as the memory board. The CYD
// keeps a copy, J_Rg; every answer must agree with it. A message that is lost or answered wrong is sent again: loading the
// same byte twice does no harm. No answer, or 3 wrong ones: the program goes on with the copy, and J goes back to the
// MiniZed when it answers and has taken the copy over.
#if defined(TARGET_CYD) && defined(WIFI_LINK)

#include <WiFi.h>
#include <WiFiUdp.h>
#include "definitions.h"
#include "j_link.h"
#include "cyd_remote.h"
#include "cyd_panel.h"

#define J_PORT 5016
#define J_ID   0xA5
#define TRIES  6
#define WAIT_MS 50
enum { SEL_LJ2 = 0x02, SEL_LJ1 = 0x04, SEL_SEJ = 0x08, SEL_LOOK = 0xFF };

static WiFiUDP udp;
static IPAddress zed;
static bool found = false, faulty = false;
static uint8_t seq = 0;
static uint8_t q[5];                       // the request: seq, select, address bus lo, hi, data bus
static uint16_t j_there, abus;             // from the last answer
static uint16_t holds;                     // what the FPGA is known to hold
struct JStats { uint32_t selects, loads, again, wrong, lost, us_max; uint64_t us_sum; };
static JStats st;

static void send(IPAddress to, uint8_t select, uint8_t data) {
  uint16_t decoy = ~varValues[J_Rg];       // the address bus is not J's business when it loads
  q[0] = ++seq; q[1] = select; q[2] = decoy & 0xFF; q[3] = decoy >> 8; q[4] = data;
  udp.beginPacket(to, J_PORT);
  udp.write(q, sizeof(q));
  udp.endPacket();
}

static bool answered() {                   // the answer to the last request is here
  uint8_t r[13];
  int len;
  while ((len = udp.parsePacket()) > 0) {
    bool ok = len == sizeof(r) && udp.read(r, sizeof(r)) == sizeof(r) && r[0] == q[0] && !memcmp(r + 10, q + 2, 3) &&
              r[3] == J_ID && r[5] == 0;
    udp.flush();
    if (!ok) continue;                     // late, or not ours
    zed = udp.remoteIP();
    j_there = r[1] | r[2] << 8;
    abus = r[6] | r[7] << 8;
    return true;
  }
  return false;
}

static bool exchange(uint8_t select, uint8_t data) {
  int64_t t0 = esp_timer_get_time();
  for (int i = 0; i < TRIES; i++) {
    if (i) st.again++;
    send(zed, select, data);
    unsigned long ms = millis();
    while (millis() - ms < WAIT_MS) {
      if (answered()) {
        uint32_t t = esp_timer_get_time() - t0;
        st.us_sum += t;
        if (t > st.us_max) st.us_max = t;
        return true;
      }
      panel_wait();
      delay(1);
    }
  }
  return false;
}

static void out_of_use(const char* why) {
  if (is_t(em_JReg)) return;
  emulate_type |= 1 << (em_JReg - 1);
  if (why) Serial.printf("[J] %s: the program goes on with the CYD's copy\n", why);
}

// One bus cycle. Afterwards the FPGA must hold the CYD's copy, and at SEJ show it on the address bus.
static bool cycle(uint8_t select, uint8_t data) {
  uint16_t want = varValues[J_Rg];
  for (int i = 0; i < 3; i++) {
    if (!exchange(select, data)) { st.lost++; found = false; out_of_use("no answer from the MiniZed"); return false; }
    if (j_there == want && abus == (select == SEL_SEJ ? want : 0)) { holds = want; return true; }
    st.wrong++;
    Serial.printf("[J] select %02X: J is %04X, address bus %04X, should be %04X\n", select, j_there, abus, want);
  }
  faulty = true;
  out_of_use("the MiniZed gives wrong answers");
  return false;
}

uint16_t j_select(bool first) {
  if (first) { st.selects++; if (cycle(SEL_SEJ, 0)) return abus; }
  return varValues[J_Rg];                  // the same: cycle() has compared it
}

void j_load(uint8_t signal, uint8_t v) {
  st.loads++;
  cycle(signal == LJ1 ? SEL_LJ1 : SEL_LJ2, v);
}

static bool take_over() {                  // the copy goes to the FPGA and is read back
  uint16_t j = varValues[J_Rg];
  return exchange(SEL_LJ1, j >> 8) && exchange(SEL_LJ2, j & 0xFF) && exchange(SEL_SEJ, 0) && j_there == j && abus == j;
}

// Is it there? One question every 2 s, never waiting for the answer: at MAX the computer must not feel it.
static void look() {
  static unsigned long asked = 0, polled = 0;
  static bool waiting = false, open = false;
  static uint8_t missed = 0;
  unsigned long now = millis();
  if (waiting) {
    if (now - polled < 5) return;
    polled = now;
    if (answered()) { waiting = false; missed = 0; found = true; }
    else if (now - asked > 300) {
      waiting = false;
      if (found && ++missed >= 3) found = false;
    }
    return;
  }
  if (now - asked < (found ? 2000 : 1000)) return;
  asked = polled = now;
  if (WiFi.status() != WL_CONNECTED) { found = false; return; }
  if (!open) open = udp.begin(J_PORT);
  if (!open) return;
  while (udp.parsePacket() > 0) udp.flush();
  send(found ? zed : WiFi.broadcastIP(), SEL_LOOK, 0);
  waiting = true;
}

void j_service() {
  static unsigned long failed = 0;
  if (!SLOT_CARD(5)) return;
  if (!is_t(em_JReg)) {
    // J_Rg was changed by something else than a bus cycle (RESET): the FPGA must take it over again
    if (boards_rest() || holds != varValues[J_Rg]) out_of_use(nullptr);
    if (!is_t(em_JReg)) return;            // the bus cycles notice a loss themselves
  }
  look();
  if (!found || boards_rest() || (panel_running() && state != 0)) return;    // let the current instruction finish
  if (failed && millis() - failed < 5000) return;
  if (take_over()) {
    failed = 0;
    holds = varValues[J_Rg];
    faulty = false;
    emulate_type &= ~(1 << (em_JReg - 1));
    Serial.printf("[J] J=%04X is in the MiniZed at %s: IN USE\n", varValues[J_Rg] & 0xFFFF, zed.toString().c_str());
  } else {
    failed = millis() | 1;
    Serial.println("[J] the MiniZed did not take J over");
  }
}

void j_off() { out_of_use(nullptr); }
bool j_good() { return found && !faulty; }

const char* j_text() {
  if (!found) return "no answer";
  if (faulty) return "BAD";
  if (!is_t(em_JReg)) return "IN USE";
  return boards_rest() ? "in CYD" : "...";
}

void j_print(bool clear) {
  if (clear) memset(&st, 0, sizeof(st));
  uint32_t n = st.selects + st.loads;
  Serial.printf("[J] MiniZed %s, %s; bus cycles: selects %u, loads %u, again %u, wrong %u, lost %u; average %.2f ms, worst %.1f ms\n",
                zed.toString().c_str(), j_text(), st.selects, st.loads, st.again, st.wrong, st.lost,
                n ? st.us_sum / 1000.0 / n : 0.0, st.us_max / 1000.0);
}

#endif
