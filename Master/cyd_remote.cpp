// cyd_remote.cpp - CYD build: the remote modules, over ESP-NOW
//
//   Relay boards:      two registers each, LO = R0..R7, HI = R8..RF; which boards and slots: cards[], definitions.h.
//                      RELAY switch (button 8): in their relays, or emulated in their ESP32.
//                      M and X/Y also move all 16 bits over the address bus
//   env cyd, A and D:  the MiniZed FPGA, through the ESP32-C3 bridge (IDX_FPGA_AD, COM22)
//                      A = R[7:0], D = R[15:8].  RLA/RLD load a byte, RSA/RSD read one onto the data bus.
//   ALU:               the ALU board (ESP32-S3, IDX_ALU, COM24), 74HCT181 emulation
//
// Radio channel: the bridge is joined to the router, so its radio is on the router's channel. At boot
// we PING it on every channel; its answer carries the channel it is really on, and we lock there.
// Every 250 ms we broadcast CHAN_BEACON (value = our channel); the ALU follows it.
//
// SEND / ECHO / CHECK: every request is checked against its reply and tried up to 10 times:
//   - no reply in 300 ms  -> resend with the SAME seq
//   - reply fails a check -> resend with a new seq
//   A/D checks: load -> reply value == byte sent and the right byte of R (data16) == byte sent
//               read -> reply value == the right byte of R (data16)
//   ALU checks: FCT, B -> reply value == value sent
//               C      -> data16 = C echo | FCT<<8 | S<<11 | C<<12 | Z<<13 | valid<<15,
//                         C and FCT must match, valid set, S and Z consistent with the result
// After 10 failed tries the computer halts (red LED) and says so on serial. Not so for the relay board: the
// registers are then held somewhere else and the program goes on (card_fail).

#ifdef TARGET_CYD

#include <WiFi.h>
#include <esp_wifi.h>
#include "definitions.h"
#include "cyd_remote.h"
#include "cyd_panel.h"
#include "net_link.h"
#include "cyd_update.h"
#include "j_link.h"

#define FPGA_MAC        device_MACs[IDX_FPGA_AD]
#define ALU_MAC         device_MACs[IDX_ALU]
#define TRIES           10
#define TIMEOUT_MS      300
#define RELAY_TIMEOUT_MS 1500                    // a relay load = write + read back, about 600 ms
#define TEST_TIMEOUT_MS  250                     // the relay test takes up to 1.6 s; asked for so often, the card
#define TEST_TRIES       12                      // drops the repeats while it is busy with it
#define RELAY_TRIES      3                       // no answer so often: the card is gone
#define RELAY_BAD_TRIES  2                       // wrong bits so often in a row: let the card test its relays

static uint8_t radio_channel = 1;
static bool halt_on_fail = true;
static int tries = TRIES;
static int bad_tries = TRIES;        // wrong replies in one request before it has failed
static bool fpga_ok = false;
struct Stats { uint32_t ops, retried, failed; };
static Stats st_ad = {0, 0, 0}, st_alu = {0, 0, 0};
static uint16_t out16 = 0;           // data16 of the requests: only LXY needs it

const char* fpga_link_text() {
  static char buf[8];
  if (!fpga_ok) return "LOST";
  snprintf(buf, sizeof(buf), "ch%u", radio_channel);
  return buf;
}

static void set_channel(uint8_t ch) {
  esp_wifi_set_channel(ch, WIFI_SECOND_CHAN_NONE);
  radio_channel = ch;
}

static void add_peer(const uint8_t* mac) {
  if (esp_now_is_peer_exist(mac)) return;
  esp_now_peer_info_t p;
  memset(&p, 0, sizeof(p));
  memcpy(p.peer_addr, mac, 6);
  p.channel = 0;                     // follow whatever channel the radio is on
  p.encrypt = false;
  esp_now_add_peer(&p);
}

static bool relay_dropped = false;   // RELAY was pressed during a relay request

// One transmission with an explicit seq; true if a response with that seq arrived in time.
static bool tx(const uint8_t* mac, uint8_t dst, uint8_t seq, uint8_t signal, uint8_t value, uint16_t timeout_ms) {
  P2PMessage req;
  req.msg_type = MSG_REQUEST;
  req.seq_num = seq;
  req.signal = signal;
  req.value = value;
  req.data16 = out16;
  req.src_idx = MY_DEVICE_IDX;
  req.dst_idx = dst;
  response_received = false;
  expected_seq = seq;
  if (esp_now_send(mac, (uint8_t*)&req, sizeof(req)) != ESP_OK) return false;
  unsigned long t0 = millis();
  while (!response_received && millis() - t0 < timeout_ms) {
    panel_wait();
    if (dst != IDX_ALU && dst != IDX_FPGA_AD) {        // RELAY pressed: do not wait for the relays any longer
      if (panel_take_relay_press()) { relay_dropped = true; return false; }
    }
    delay(1);
  }
  return response_received;
}

typedef bool (*Checker)(uint8_t signal, uint8_t value);

// Send with echo/check, up to TRIES times. On success pending_response holds the good reply.
static bool request(const char* who, Stats& st, const uint8_t* mac, uint8_t dst,
                    uint8_t signal, uint8_t value, Checker ok, uint16_t timeout_ms = TIMEOUT_MS) {
  st.ops++;
  uint8_t seq = next_seq_num++;
  int bad = 0;
  for (int t = 1; t <= tries; t++) {
    if (tx(mac, dst, seq, signal, value, timeout_ms)) {
      if (ok(signal, value)) {
        if (t > 1 && signal != RELAY_ON) {
          st.retried++;
          Serial.printf("[%s] %s ok after %d tries\n", who, getSignalName(signal), t);
        }
        return true;
      }
      Serial.printf("[%s] %s try %d: CHECK failed (value %02X, data16 %04X)\n", who, getSignalName(signal), t,
                    pending_response.value, pending_response.data16);
      seq = next_seq_num++;            // bad reply: start over with a fresh seq
      if (++bad >= bad_tries) break;
    } else if (relay_dropped) {
      return false;
    } else if (signal != RELAY_ON) {
      Serial.printf("[%s] %s try %d: no reply\n", who, getSignalName(signal), t);
    }
  }
  st.failed++;
  if (!halt_on_fail) {
    Serial.printf("[%s] %s FAILED\n", who, getSignalName(signal));
    return false;
  }
  Serial.printf("[%s] %s FAILED after %d tries - halting\n", who, getSignalName(signal), tries);
  panel_halt();
  return false;
}

// ---------------------------------------------------------------- FPGA A/D register
bool fpga_link() {
  add_peer(FPGA_MAC);
  add_peer(ALU_MAC);
  fpga_ok = false;
  for (int round = 0; round < 3; round++) {
    for (uint8_t ch = 1; ch <= 13; ch++) {
      set_channel(ch);
      delay(5);
      if (tx(FPGA_MAC, IDX_FPGA_AD, next_seq_num++, PING, 0, 120) && pending_response.signal == PING) {
        uint8_t real = pending_response.value;      // a neighbour channel can leak; trust the bridge
        set_channel(real);
        delay(5);
        if (tx(FPGA_MAC, IDX_FPGA_AD, next_seq_num++, PING, 0, 300)) {
          fpga_ok = true;
          Serial.printf("[A/D] FPGA bridge found: heard on ch %u, it is on ch %u - locked\n", ch, real);
          return true;
        }
      }
    }
  }
  set_channel(1);
  Serial.println("[A/D] FPGA bridge NOT found (is it powered and on Wi-Fi?) - A and D will fail");
  return false;
}

static bool ad_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  if (r.msg_type != MSG_RESPONSE || r.signal != signal) return false;
  uint8_t lo = r.data16 & 0xFF, hi = r.data16 >> 8;
  switch (signal) {
    case RLA: return r.value == value && lo == value;
    case RLD: return r.value == value && hi == value;
    case RSA: return r.value == lo;
    case RSD: return r.value == hi;
  }
  return false;
}

bool fpga_request(uint8_t signal, uint8_t value) {
  bool ok = request("A/D", st_ad, FPGA_MAC, IDX_FPGA_AD, signal, value, ad_ok);
  if (!ok) fpga_ok = false;
  return ok;
}

// ---------------------------------------------------------------- relay boards; which slot: definitions.h
// reply value = the byte read back from the relays, data16 = the board's R (HI<<8 | LO)
// X/Y and M: also all 16 bits over the address bus (LXY, SXY, SEM); then data16 = what was read, value = 1 if the board agrees
//
// A card known to be in its slot (SLOTS_POPULATED) is always used for its registers, whatever RELAY (button 8) says:
//   RELAY on:   the card keeps them in its relays (300 ms a cycle, every load read back)
//   RELAY off:  the card's ESP32 emulates them, relays released: no coil power, no wear, its display is live
// The CYD emulates them itself only while the card is not (yet) there. Steps, all from relay_service():
//   CARD_FINDING   beacon our channel and PING; after CARD_FIND_MS only now and then
//   CARD_CLEARING  RELAY_CLEAR sent; the card needs about 0.9 s to release the relays and read back 00
//   CARD_JOINING   at the start of an instruction (or halted): set the mode, load its registers, checked
//   CARD_LINKED    the card holds the registers
// At MAX speed with RELAY off the registers stay here (CARD_JOINING, not carried out): a radio exchange for
// every use of them is too slow. The beacon goes on, so the cards take them back at once afterwards.
// Going from one to the other the registers are here, so the program never waits and nothing is lost.
// Switched to its relays a card first tests them. No power, or relays that do not hold: that card goes on emulating,
// with a message (relay_message); the other one keeps its relays. RELAY goes off when no card has relays left.
#define CARD_FIND_MS 12000

enum CardStep { CARD_FINDING, CARD_CLEARING, CARD_JOINING, CARD_LINKED };

#define NONE 0xFF

struct Card {
  uint8_t slot;
  const char* who;                   // on the serial monitor
  uint16_t units;                    // its bits in emulate_type
  const char *lo_name, *hi_name;
  uint8_t lo_idx, hi_idx;
  uint8_t load_lo, load_hi, sel_lo, sel_hi;
  int8_t lo_var, hi_var;             // where the CYD keeps them; hi_var -1: both in lo_var, 16 bits
  uint8_t load_16, sel_16;           // over the address bus; NONE: it has none
  Stats st;
  CardStep step;
  unsigned long find_t0, last_ping, clear_t0, last_clear;
  uint8_t clear_seq, clear_bad;
  bool said;                         // "does not answer" is on the serial monitor
  bool tested;                       // the relays have just passed the test
  bool relays_off;                   // RELAY is on, but these relays failed
  RelayFault fault;
  uint16_t fault_bits;               // which relays do not hold; 0 = the test found them good
  unsigned long accident_ms;
  int accidents;
};

static Card cards[] = {
  {SLOT_AD, "A/D card", 0x0009, "A", "D", IDX_REG_A, IDX_REG_D, RLA, RLD, RSA, RSD, A_Rg, D_Rg, NONE, NONE},
  {SLOT_BC, "B/C card", 0x0006, "B", "C", IDX_REG_B, IDX_REG_C, RLB, RLC, RSB, RSC, B_Rg, C_Rg, NONE, NONE},
  {SLOT_M, "M card", 1 << (em_MReg - 1), "M2", "M1", IDX_REG_M, IDX_REG_M, LM2, LM1, SM2, SM1, M_Rg, -1, NONE, SEM},
  {SLOT_XY, "X/Y card", 1 << (em_XYReg - 1), "Y", "X", IDX_REG_XY, IDX_REG_XY, LDY, LDX, SEY, SEX, XY_R, -1, LXY, SXY},
};
#define EACH_CARD(c) for (Card& c : cards) if (SLOT_CARD(c.slot))

static bool selected = false;         // the RELAY switch = the red LED
static bool card_wanted = false;      // a program asked for the cards at MAX speed too
static unsigned long fault_ms = 0;
static bool fault_seen = true;        // a program has not read it yet: false
static const Card* asked = cards;     // the card the current request goes to

static bool use_relays(const Card& c) { return selected && !c.relays_off; }
static bool max_here() { return panel_speed() == 4 && !selected && !card_wanted; }

static uint16_t held(const Card& c) { // what the card must hold: HI<<8 | LO
  return c.hi_var < 0 ? varValues[c.lo_var] : (varValues[c.hi_var] & 0xFF) << 8 | (varValues[c.lo_var] & 0xFF);
}

static bool relay_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  if (r.msg_type != MSG_RESPONSE || r.signal != signal) return false;
  bool in_relays = r.dst_idx & REPLY_RELAYS;
  if (signal == RELAY_ON) return in_relays == (r.value == RELAYS_GOOD);     // any result of the test is an answer
  if (in_relays != use_relays(*asked)) return false;                       // the card is in the other mode
  if (signal == asked->load_16 || signal == asked->sel_16) return r.value == 1 && r.data16 == held(*asked);
  uint8_t lo = r.data16 & 0xFF, hi = r.data16 >> 8;
  if (signal == asked->load_lo || signal == asked->sel_lo) return r.value == value && lo == value;
  if (signal == asked->load_hi || signal == asked->sel_hi) return r.value == value && hi == value;
  return false;
}

static bool relay_request(Card& c, uint8_t signal, uint8_t value) {
  if (signal == c.sel_lo) value = held(c) & 0xFF;          // what this register should hold
  if (signal == c.sel_hi) value = held(c) >> 8;
  uint8_t dst = (signal == c.load_hi || signal == c.sel_hi) ? c.hi_idx : c.lo_idx;
  bool relays = use_relays(c);
  tries = signal == RELAY_ON ? TEST_TRIES : relays ? RELAY_TRIES : 4;                // without relays a card answers in a few ms: do not wait long
  bad_tries = relays ? RELAY_BAD_TRIES : 4;
  halt_on_fail = false;                            // card_fail() finds another place for the registers
  asked = &c;
  out16 = signal == c.load_16 ? held(c) : 0;
  bool ok = request(c.who, c.st, device_MACs[c.lo_idx], dst, signal, value, relay_ok,
                    signal == RELAY_ON ? TEST_TIMEOUT_MS : relays ? RELAY_TIMEOUT_MS : 100);
  out16 = 0;
  tries = bad_tries = TRIES;
  halt_on_fail = true;
  return ok;
}

static Card& first_card() {          // the one the status line and the programs are told about
  EACH_CARD(c) return c;
  return cards[0];
}

static Card* card_in(int slot) {
  EACH_CARD(c) if (c.slot == slot) return &c;
  return nullptr;
}

bool relay_lamp() { return selected; }
bool boards_rest() { return max_here(); }

RelayFault relay_fault() {
  EACH_CARD(c) if (c.fault != RELAY_OK) return c.fault;
  return RELAY_OK;
}

const char* relay_message() {        // no commas: it is a field of the snapshot for the PC
  static char buf[130];
  EACH_CARD(c) {
    if (c.fault == RELAY_OK) continue;
    int n = snprintf(buf, sizeof(buf), "SLOT %d: ", c.slot);
    if (c.fault == RELAY_NO_POWER) snprintf(buf + n, sizeof(buf) - n, "THE RELAYS HAVE NO POWER. Turn on their 5 V supply and press RELAY again.");
    else if (!c.fault_bits) snprintf(buf + n, sizeof(buf) - n, "RELAY FAULT: the relays fail now and then. Press RELAY to try again.");
    else {
      n += snprintf(buf + n, sizeof(buf) - n, "RELAY FAULT: not holding:");
      for (int i = 0; i < 16; i++) if (c.fault_bits & (1 << i)) n += snprintf(buf + n, sizeof(buf) - n, " R%X", i);
      snprintf(buf + n, sizeof(buf) - n, ". Press RELAY to try again.");
    }
    return buf;
  }
  return "";
}

const char* card_text() {            // the first card there is, in the order of cards[]
  Card& c = first_card();
  if (!SLOT_CARD(c.slot)) return selected ? "NoBrd" : "EMUL";
  if (c.step == CARD_LINKED) return use_relays(c) ? "RELAY" : "CARD";
  if (c.step == CARD_JOINING && max_here()) return "CYD";
  return c.step == CARD_FINDING ? "NoBrd" : "...";
}

const char* relay_text() {
  RelayFault f = relay_fault();
  return f == RELAY_NO_POWER ? "NoPwr" : f == RELAY_FAULTY ? "RlyEr" : card_text();
}

const char* slot_text(int slot) {    // CONFIG: where the registers of this slot are
  Card* c = card_in(slot);
  if (!c) return "no answer";
  if (c->fault == RELAY_NO_POWER) return "NO POWER";
  if (c->fault) return "BAD RELAY";
  if (c->step == CARD_LINKED) return use_relays(*c) ? "RELAYS" : "ESP32";
  return c->step == CARD_JOINING && max_here() ? "in CYD" : "no answer";
}

bool slot_good(int slot) {
  Card* c = card_in(slot);
  return c && c->fault == RELAY_OK && (c->step == CARD_LINKED || (c->step == CARD_JOINING && max_here()));
}

// ---------------------------------------------------------------- the cards seen from a program (CARD_ADDR)
static uint16_t counters[3];         // requests, retried, failed of all cards: copied by a write to register 1

uint8_t card_read(uint8_t reg) {     // register 0: the first card, and a relay fault of any card
  RelayFault f = relay_fault();
  if (reg == 0) return (first_card().step == CARD_LINKED ? (use_relays(first_card()) ? 3 : 1) : 0) | (fault_seen ? 0 : f == RELAY_NO_POWER ? 4 : 8);
  if (reg == 1) return 0;
  uint16_t v = counters[(reg - 2) / 2];
  return reg & 1 ? v & 0xFF : v >> 8;
}

void card_write(uint8_t reg, uint8_t value) {
  if (reg == 0) { card_wanted = value & 1; fault_seen = true; }
  if (reg == 1) {
    memset(counters, 0, sizeof(counters));
    EACH_CARD(c) { counters[0] += c.st.ops; counters[1] += c.st.retried; counters[2] += c.st.failed; }
  }
}

void card_release() {
  card_wanted = false;
  if (millis() - fault_ms > 3000) {                // not one that nobody can have read yet
    EACH_CARD(c) c.fault = RELAY_OK;
    fault_seen = true;
  }
}

static void send_beacon() {
  P2PMessage m;
  memset(&m, 0, sizeof(m));
  m.msg_type = MSG_BROADCAST;
  m.signal = CHAN_BEACON;
  m.value = radio_channel;
  m.src_idx = MY_DEVICE_IDX;
  m.dst_idx = 0xFF;
  esp_now_send(broadcast_MAC, (uint8_t*)&m, sizeof(m));
}

// The registers are emulated here from now on; their values stay.
static void hold_here(Card& c) {
  emulate_type |= c.units;
  expected_seq = next_seq_num++;       // a late reply must not touch them
}

static void start_find(Card& c) {
  hold_here(c);
  c.tested = false;
  c.step = CARD_FINDING;
  c.find_t0 = millis();
}

static void start_clear(Card& c) {
  hold_here(c);
  c.step = CARD_CLEARING;
  c.clear_seq = next_seq_num++;
  c.clear_bad = 0;
  c.clear_t0 = millis();
}

void relay_toggle() {
  bool any = false;
  bool had_relays[sizeof(cards) / sizeof(cards[0])];
  for (Card& c : cards) had_relays[&c - cards] = use_relays(c);
  selected = !selected;
  fault_seen = true;
  Serial.printf("[relay] RELAY %s\n", selected ? "ON: the cards are to use their relays"
                                               : "OFF: no relays, the cards emulate them");
  EACH_CARD(c) {
    any = true;
    c.fault = RELAY_OK;
    c.relays_off = c.tested = false;
    if (c.step == CARD_FINDING) continue;
    if (!selected && had_relays[&c - cards]) start_clear(c);
    else { hold_here(c); c.step = CARD_JOINING; }
  }
  if (!any) Serial.println("[relay] no card in a slot: emulated in the CYD");
}

// For the self-test: registers here at once, relays released. relay_service() links the cards again.
void relay_off() {
  net_mem_off();
#ifdef WIFI_LINK
  j_off();
#endif
  if (selected) relay_toggle();
  EACH_CARD(c) if (c.step == CARD_LINKED) { hold_here(c); c.step = CARD_JOINING; }
}

// RELAY pressed during a request: switch over, the unit goes on emulated here with nothing lost.
static bool relay_was_dropped() {
  if (!relay_dropped) return false;
  relay_dropped = false;
  panel_button(8);
  return true;
}

// These relays are out of use; the card emulates the registers and the program goes on.
static void relays_failed(Card& c, RelayFault why, uint16_t bits) {
  c.relays_off = true;
  c.fault = why;
  c.fault_bits = bits;
  fault_ms = millis();
  fault_seen = false;
  bool left = false;
  EACH_CARD(other) if (!other.relays_off) left = true;
  if (!left) {
    selected = false;
    EACH_CARD(other) other.relays_off = false;
  }
  Serial.printf("[relay] %s\n", relay_message());
}

enum TestResult { TEST_GOOD, TEST_FAILED, TEST_NO_ANSWER };

static TestResult relay_test(Card& c) {
  uint16_t bus = varValues[Da_B];
  bool ok = relay_request(c, RELAY_ON, 1);
  uint8_t result = pending_response.value;
  uint16_t bits = pending_response.data16;
  varValues[Da_B] = bus;
  if (!ok) return TEST_NO_ANSWER;
  if (result == RELAYS_GOOD) return TEST_GOOD;
  relays_failed(c, result == RELAYS_DEAD ? RELAY_NO_POWER : RELAY_FAULTY, bits);
  return TEST_FAILED;
}

// A request failed for good. The registers are here again; where to next?
static void card_fail(Card& c) {
  hold_here(c);
  if (use_relays(c)) {
    switch (relay_test(c)) {
      case TEST_FAILED:                            // the card has released them already
        c.step = CARD_JOINING;
        return;
      case TEST_GOOD:                              // once is an accident: load the registers again
        c.accidents = millis() - c.accident_ms < 60000 ? c.accidents + 1 : 1;
        c.accident_ms = millis();
        if (c.accidents < 3) { c.tested = true; c.step = CARD_JOINING; return; }
        c.accidents = 0;
        relays_failed(c, RELAY_FAULTY, 0);
        start_clear(c);
        return;
      case TEST_NO_ANSWER:
        if (relay_was_dropped()) return;
    }
  }
  Serial.printf("[relay] %s lost: %s and %s emulated in the CYD, looking for it\n", c.who, c.lo_name, c.hi_name);
  start_find(c);
}

// Load its registers into the card, checked by request().
static bool relay_write_all(Card& c) {
  if (c.load_16 != NONE) return relay_request(c, c.load_16, 0);
  uint16_t all = held(c), bus = varValues[Da_B];
  bool ok = relay_request(c, c.load_lo, all & 0xFF) && relay_request(c, c.load_hi, all >> 8);
  if (c.hi_var >= 0) {
    varValues[c.lo_var] = all & 0xFF;
    varValues[c.hi_var] = all >> 8;
  }
  varValues[Da_B] = bus;
  return ok;
}

void relay_reload() {
  EACH_CARD(c) {
    if (c.step != CARD_LINKED || relay_write_all(c)) continue;
    if (relay_was_dropped()) return;               // all of them are loaded again anyway
    card_fail(c);
  }
}

void relay_suspend() {
  EACH_CARD(c) {
    if (c.step != CARD_FINDING && (use_relays(c) || c.step == CARD_CLEARING)) {   // TT can last all day: no coil power
      uint8_t seq = next_seq_num++;
      for (int i = 0; i < 2; i++) tx(device_MACs[c.lo_idx], c.lo_idx, seq, RELAY_CLEAR, 0, 30);
      relay_dropped = false;
    }
    start_find(c);
  }
}

void relay_resume() {
  if (espnowReady()) set_channel(radio_channel);
  EACH_CARD(c) c.find_t0 = millis();
}

static void find_card(Card& c) {
  static unsigned long last_beacon = 0;
  bool slow = millis() - c.find_t0 > CARD_FIND_MS;
  if (slow != c.said) {
    c.said = slow;
    if (slow) Serial.printf("[relay] %s does not answer: %s and %s emulated in the CYD\n", c.who, c.lo_name, c.hi_name);
  }
  if (millis() - last_beacon >= (slow ? 500 : 100)) { last_beacon = millis(); send_beacon(); }
  if (millis() - c.last_ping < (slow ? max_here() ? 8000 : 2000 : 100)) return;    // a PING without answer takes 40 ms
  c.last_ping = millis();
  if (!tx(device_MACs[c.lo_idx], c.lo_idx, next_seq_num++, PING, 0, 40) || pending_response.signal != PING ||
      pending_response.src_idx != c.lo_idx || pending_response.value != radio_channel) {
    relay_was_dropped();
    return;
  }
  Serial.printf("[relay] %s found on ch %u\n", c.who, radio_channel);
  if ((pending_response.dst_idx & REPLY_RELAYS) && !use_relays(c)) start_clear(c);
  else c.step = CARD_JOINING;
}

// Ask every 200 ms with the same seq: when done the card repeats its answer.
static void clear_card(Card& c) {
  if (millis() - c.last_clear < 200) return;
  c.last_clear = millis();
  if (tx(device_MACs[c.lo_idx], c.lo_idx, c.clear_seq, RELAY_CLEAR, 0, 40) && pending_response.signal == RELAY_CLEAR) {
    if (pending_response.value == 0) {
      Serial.printf("[relay] %s: all relays released, read back 00, no coil power (%lu ms)\n", c.who, millis() - c.clear_t0);
      c.step = CARD_JOINING;
      return;
    }
    Serial.printf("[relay] %s clear: relays still read %02X\n", c.who, pending_response.value);
    c.clear_seq = next_seq_num++;
    if (++c.clear_bad >= 3) { Serial.println("[relay] a relay does not release: stuck?"); c.step = CARD_JOINING; }
  } else if (relay_was_dropped()) {                // RELAY pressed again meanwhile
    return;
  } else if (millis() - c.clear_t0 > 10000) {
    Serial.println("[relay] no answer to the clear; the card releases its relays after 10 s without us");
    start_find(c);
  }
}

static void service_card(Card& c) {
  add_peer(device_MACs[c.lo_idx]);
  if (c.step == CARD_FINDING) find_card(c);
  else if (c.step == CARD_CLEARING) clear_card(c);
  if (max_here()) {
    if (c.step == CARD_LINKED) { hold_here(c); c.step = CARD_JOINING; }
    static unsigned long last_beacon = 0;
    if (c.step == CARD_JOINING && millis() - last_beacon >= 250) { last_beacon = millis(); send_beacon(); }
    return;
  }
  if (c.step != CARD_JOINING || (panel_running() && state != 0)) return;   // let the current instruction finish
  if (use_relays(c) && !c.tested) {
    TestResult t = relay_test(c);
    if (t == TEST_FAILED) return;                  // joins without relays the next time round
    if (t == TEST_NO_ANSWER) {
      if (!relay_was_dropped()) start_find(c);
      return;
    }
  }
  c.tested = false;
  if (relay_write_all(c)) {
    emulate_type &= ~c.units;
    c.step = CARD_LINKED;
    Serial.printf("[relay] %s holds %s=%02X %s=%02X, relays %s\n", c.who, c.lo_name, held(c) & 0xFF,
                  c.hi_name, held(c) >> 8, use_relays(c) ? "ON" : "off (its ESP32 emulates)");
  } else if (!relay_was_dropped()) card_fail(c);
}

void relay_service() {
  if (!SLOT_CARD(first_card().slot)) return;
  if (!espnowReady()) {
    static bool tried = false;
    if (tried) return;
    tried = true;
    espnow_monitoring = false;         // full emulation: talk to the cards only
    initESPNow();
    if (!espnowReady()) return;
    set_channel(1);
    EACH_CARD(c) c.find_t0 = millis();
#ifdef WIFI_LINK
    net_begin();
#endif
  }
#ifdef WIFI_LINK
  if (net_channel() && net_channel() != radio_channel) {   // the radio is on the router's channel: take the cards there
    radio_channel = net_channel();
    Serial.printf("[relay] Wi-Fi joined: ESP-NOW goes to channel %u\n", radio_channel);
    EACH_CARD(c) start_find(c);
  }
  net_service();
  update_service();
#endif
  EACH_CARD(c) service_card(c);
}

bool reg_request(uint8_t signal, uint8_t value) {
  EACH_CARD(c) {
    if (!(c.units & RELAY_UNITS) || (signal != c.load_lo && signal != c.load_hi && signal != c.sel_lo && signal != c.sel_hi)) continue;
    bool ok = relay_request(c, signal, value);
    if (!ok && !relay_was_dropped()) card_fail(c);
    return ok;                         // false: the registers are emulated here again, nothing is lost
  }
#if !(RELAY_UNITS & 0x0009)
  if (signal == RLA || signal == RSA || signal == RLD || signal == RSD) return fpga_request(signal, value);
#endif
  return false;
}

// One use of M or XY on its card (slot = SLOT_M or SLOT_XY). M_Rg or XY_R already is what it must hold; the reply must agree.
void slot_request(int slot, uint8_t signal) {
  Card& c = *card_in(slot);
  uint8_t value = signal == c.load_hi ? held(c) >> 8 : held(c) & 0xFF;
  if (!relay_request(c, signal, value) && !relay_was_dropped()) card_fail(c);
}

// go: the card lets go of its registers and joins the Wi-Fi for a new program. The registers come here first, so that no
// request is lost; find_card() takes the card back after its restart.
bool card_update(int slot, bool go, char* text, int size) {
  Card* c = card_in(slot);
  if (!c) { snprintf(text, size, "no relay board in slot %d", slot); return false; }
  const uint8_t* mac = device_MACs[c->lo_idx];
  add_peer(mac);
  if (go) start_find(*c);
  uint8_t seq = next_seq_num++;
  bool heard = false;
  for (int i = 0; i < 8 && !heard; i++)
    heard = tx(mac, c->lo_idx, seq, CARD_UPDATE, go, 150) && pending_response.signal == CARD_UPDATE;
  relay_was_dropped();
  if (!heard) { snprintf(text, size, "slot %d does not answer; its program may be too old for Wi-Fi updates", slot); return false; }
  if (!pending_response.value) { snprintf(text, size, "slot %d: its program was built without Wi-Fi updates", slot); return false; }
  snprintf(text, size, "rc-%02x%02x%02x %04x %s", mac[3], mac[4], mac[5], pending_response.data16, slot_text(slot));
  if (go) Serial.printf("[relay] %s goes away for a new program\n", c->who);
  return true;
}

// ---------------------------------------------------------------- ALU board
static uint8_t alu_fct = 0;

static bool alu_echo_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  return r.msg_type == MSG_RESPONSE && r.signal == signal && r.value == value;
}

static bool alu_result_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  if (r.msg_type != MSG_RESPONSE || r.signal != signal) return false;
  uint16_t d = r.data16;
  uint8_t res = r.value;
  bool s = d & (1 << 11), z = d & (1 << 13);
  return (d & 0xFF) == value && ((d >> 8) & 7) == alu_fct && (d & 0x8000) &&
         s == ((res & 0x80) != 0) && z == (res == 0);
}

bool alu_op(uint8_t fct, uint8_t b, uint8_t c) {
  alu_fct = fct & 7;
  if (!request("ALU", st_alu, ALU_MAC, IDX_ALU, FCT_ALU, alu_fct, alu_echo_ok)) return false;
  if (!request("ALU", st_alu, ALU_MAC, IDX_ALU, B_2_ALU, b, alu_echo_ok)) return false;
  if (!request("ALU", st_alu, ALU_MAC, IDX_ALU, C_2_ALU, c, alu_result_ok)) return false;
  uint16_t d = pending_response.data16;
  varValues[Da_B] = pending_response.value;
  set_s(d & (1 << 11));
  set_c(d & (1 << 12));
  set_z(d & (1 << 13));
  return true;
}

// ---------------------------------------------------------------- every loop
void remote_service() {
  static unsigned long last_beacon = 0, last_stats = 0;
  if (millis() - last_beacon >= 250) {
    last_beacon = millis();
    send_beacon();
  }
  if (millis() - last_stats >= 10000) {
    last_stats = millis();
    if (!FPGA_AD) {
      EACH_CARD(c) Serial.printf("[%s] %lu ops, %lu retried, %lu FAILED, relays %s\n", c.who, (unsigned long)c.st.ops,
                                 (unsigned long)c.st.retried, (unsigned long)c.st.failed, use_relays(c) ? "ON" : "off");
      return;
    }
    Serial.printf("[remote stats] FPGA A/D: %lu ops, %lu retried, %lu FAILED, link %s | ALU: %lu requests, %lu retried, %lu FAILED | relay board: %lu ops, %lu retried, %lu FAILED\n",
                  (unsigned long)st_ad.ops, (unsigned long)st_ad.retried, (unsigned long)st_ad.failed, fpga_link_text(),
                  (unsigned long)st_alu.ops, (unsigned long)st_alu.retried, (unsigned long)st_alu.failed,
                  (unsigned long)cards[0].st.ops, (unsigned long)cards[0].st.retried, (unsigned long)cards[0].st.failed);
  }
}

#endif // TARGET_CYD
