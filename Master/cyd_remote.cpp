// cyd_remote.cpp - CYD build: the remote modules, over ESP-NOW
//
//   Relay board #1:    registers A and D (slot 1; RELAY_UNITS 0x0009) or B and C (0x0006). LO = R0..R7,
//                      HI = R8..RF. RELAY switch (button 8): in its relays, or emulated in its ESP32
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

#define FPGA_MAC        device_MACs[IDX_FPGA_AD]
#define ALU_MAC         device_MACs[IDX_ALU]
#if RELAY_UNITS == 0x0009          // slot 1, Type 1: A and D
#define LO_NAME 'A'
#define HI_NAME 'D'
#define LO_VAR  A_Rg
#define HI_VAR  D_Rg
#define LOAD_LO RLA
#define LOAD_HI RLD
#define SEL_LO  RSA
#define SEL_HI  RSD
#define LO_IDX  IDX_REG_A
#define HI_IDX  IDX_REG_D
#elif RELAY_UNITS == 0x0006
#define LO_NAME 'B'
#define HI_NAME 'C'
#define LO_VAR  B_Rg
#define HI_VAR  C_Rg
#define LOAD_LO RLB
#define LOAD_HI RLC
#define SEL_LO  RSB
#define SEL_HI  RSC
#define LO_IDX  IDX_REG_B
#define HI_IDX  IDX_REG_C
#else
#error "RELAY_UNITS: 0x0009 (A and D) or 0x0006 (B and C)"
#endif
#define RELAY_MAC       device_MACs[LO_IDX]      // relay board #1: LO = R0..R7, HI = R8..RF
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
static Stats st_ad = {0, 0, 0}, st_alu = {0, 0, 0}, st_rly = {0, 0, 0};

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
  req.data16 = 0;
  req.src_idx = MY_DEVICE_IDX;
  req.dst_idx = dst;
  response_received = false;
  expected_seq = seq;
  if (esp_now_send(mac, (uint8_t*)&req, sizeof(req)) != ESP_OK) return false;
  unsigned long t0 = millis();
  while (!response_received && millis() - t0 < timeout_ms) {
    panel_wait();
    if (dst == LO_IDX || dst == HI_IDX) {        // RELAY pressed: do not wait for the relays any longer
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
  add_peer(RELAY_MAC);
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

// ---------------------------------------------------------------- relay board
// reply value = the byte read back from the relays, data16 = the board's R (HI<<8 | LO)
static bool selected = false;         // the RELAY switch = the red LED
static bool use_relays() { return selected; }

static bool relay_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  if (r.msg_type != MSG_RESPONSE || r.signal != signal) return false;
  bool in_relays = r.dst_idx & REPLY_RELAYS;
  if (signal == RELAY_ON) return in_relays == (r.value == RELAYS_GOOD);     // any result of the test is an answer
  if (in_relays != use_relays()) return false;                             // the card is in the other mode
  uint8_t lo = r.data16 & 0xFF, hi = r.data16 >> 8;
  switch (signal) {
    case LOAD_LO: return r.value == value && lo == value;
    case LOAD_HI: return r.value == value && hi == value;
    case SEL_LO: return r.value == lo && r.value == value;   // value = what this register should hold
    case SEL_HI: return r.value == hi && r.value == value;
  }
  return false;
}

static bool relay_request(uint8_t signal, uint8_t value) {
  if (signal == SEL_LO) value = varValues[LO_VAR] & 0xFF;
  if (signal == SEL_HI) value = varValues[HI_VAR] & 0xFF;
  uint8_t dst = (signal == LOAD_LO || signal == SEL_LO) ? LO_IDX : HI_IDX;
  bool relays = use_relays();
  tries = signal == RELAY_ON ? TEST_TRIES : relays ? RELAY_TRIES : 4;                // without relays a card answers in a few ms: do not wait long
  bad_tries = relays ? RELAY_BAD_TRIES : 4;
  halt_on_fail = false;                            // card_fail() finds another place for the registers
  bool ok = request("card 1", st_rly, RELAY_MAC, dst, signal, value, relay_ok,
                    signal == RELAY_ON ? TEST_TIMEOUT_MS : relays ? RELAY_TIMEOUT_MS : 100);
  tries = bad_tries = TRIES;
  halt_on_fail = true;
  return ok;
}

// ---------------------------------------------------------------- the relay card and the RELAY switch (button 8)
// A card known to be in its slot (SLOTS_POPULATED) is always used for its registers, whatever RELAY says:
//   RELAY on:   the card keeps them in its relays (300 ms a cycle, every load read back)
//   RELAY off:  the card's ESP32 emulates them, relays released: no coil power, no wear, its display is live
// The CYD emulates them itself only while the card is not (yet) there. Steps, all from relay_service():
//   CARD_FINDING   beacon our channel and PING; after CARD_FIND_MS only now and then
//   CARD_CLEARING  RELAY_CLEAR sent; the card needs about 0.9 s to release the relays and read back 00
//   CARD_JOINING   at the start of an instruction (or halted): set the mode, load both registers, checked
//   CARD_LINKED    the card holds the registers
// At MAX speed with RELAY off the registers stay here (CARD_JOINING, not carried out): a radio exchange for
// every use of them is too slow. The beacon goes on, so the card takes them back at once afterwards.
// Going from one to the other the registers are here, so the program never waits and nothing is lost.
// Switched to its relays the card first tests them. No power, or relays that do not hold: RELAY goes off by
// itself with a message (relay_message) and the card emulates. The same when they fail later on.
#define CARD_FIND_MS 12000

enum CardStep { CARD_FINDING, CARD_CLEARING, CARD_JOINING, CARD_LINKED };
static CardStep card = CARD_FINDING;
static unsigned long find_t0 = 0;
static uint8_t clear_seq = 0, clear_bad = 0;
static unsigned long clear_t0 = 0;

static bool tested = false;          // the relays have just passed the test
static bool card_wanted = false;     // a program asked for the card at MAX speed too
static bool max_here() { return panel_speed() == 4 && !selected && !card_wanted; }

bool relay_lamp() { return selected; }
bool boards_rest() { return max_here(); }
bool card_linked() { return card == CARD_LINKED; }

static RelayFault fault = RELAY_OK;
static uint16_t fault_bits = 0;      // which relays do not hold; 0 = the test found them good
static unsigned long fault_ms = 0;
static bool fault_seen = true;       // a program has not read it yet: false

RelayFault relay_fault() { return fault; }

const char* relay_message() {        // no commas: it is a field of the snapshot for the PC
  static char buf[110];
  if (fault == RELAY_OK) return "";
  if (fault == RELAY_NO_POWER) return "THE RELAYS HAVE NO POWER. Turn on their 5 V supply and press RELAY again.";
  if (!fault_bits) return "RELAY FAULT: the relays fail now and then. Press RELAY to try again.";
  int n = snprintf(buf, sizeof(buf), "RELAY FAULT: not holding:");
  for (int i = 0; i < 16; i++) if (fault_bits & (1 << i)) n += snprintf(buf + n, sizeof(buf) - n, " R%X", i);
  snprintf(buf + n, sizeof(buf) - n, ". Press RELAY to try again.");
  return buf;
}

const char* relay_text() {
  return fault == RELAY_NO_POWER ? "NoPwr" : fault == RELAY_FAULTY ? "RlyEr" : card_text();
}

const char* card_text() {
  if (!RELAY_CARD) return selected ? "NoBrd" : "EMUL";
  if (card == CARD_LINKED) return selected ? "RELAY" : "CARD";
  if (card == CARD_JOINING && max_here()) return "CYD";
  return card == CARD_FINDING ? "NoBrd" : "...";
}

// ---------------------------------------------------------------- the card seen from a program (CARD_ADDR)
static uint16_t counters[3];         // requests, retried, failed: copied by a write to register 1

uint8_t card_read(uint8_t reg) {
  if (reg == 0) return (card == CARD_LINKED ? (use_relays() ? 3 : 1) : 0) | (fault_seen ? 0 : fault == RELAY_NO_POWER ? 4 : 8);
  if (reg == 1) return 0;
  uint16_t v = counters[(reg - 2) / 2];
  return reg & 1 ? v & 0xFF : v >> 8;
}

void card_write(uint8_t reg, uint8_t value) {
  if (reg == 0) { card_wanted = value & 1; fault_seen = true; }
  if (reg == 1) { counters[0] = st_rly.ops; counters[1] = st_rly.retried; counters[2] = st_rly.failed; }
}

void card_release() {
  card_wanted = false;
  if (millis() - fault_ms > 3000) { fault = RELAY_OK; fault_seen = true; }   // not one that nobody can have read yet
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
static void hold_here() {
  emulate_type |= RELAY_UNITS;
  expected_seq = next_seq_num++;       // a late reply must not touch them
}

static void start_find() {
  hold_here();
  tested = false;
  card = CARD_FINDING;
  find_t0 = millis();
}

static void start_clear() {
  hold_here();
  card = CARD_CLEARING;
  clear_seq = next_seq_num++;
  clear_bad = 0;
  clear_t0 = millis();
}

void relay_toggle() {
  bool had_relays = use_relays();
  selected = !selected;
  fault = RELAY_OK;
  fault_seen = true;
  tested = false;
  Serial.printf("[relay] RELAY %s\n", selected ? "ON: the card is to use its relays"
                                               : "OFF: no relays, the card emulates them");
  if (!RELAY_CARD) { Serial.println("[relay] no card in that slot: emulated in the CYD"); return; }
  if (card == CARD_FINDING) return;
  if (selected) { hold_here(); card = CARD_JOINING; }
  else if (had_relays) start_clear();
  else { hold_here(); card = CARD_JOINING; }
}

// For the self-test: registers here at once, relays released. relay_service() links the card again.
void relay_off() {
  net_mem_off();
  if (selected) relay_toggle();
  if (card == CARD_LINKED) { hold_here(); card = CARD_JOINING; }
}

// RELAY pressed during a request: switch over, the unit goes on emulated here with nothing lost.
static bool relay_was_dropped() {
  if (!relay_dropped) return false;
  relay_dropped = false;
  panel_button(8);
  return true;
}

// RELAY goes off by itself; the card emulates the registers and the program goes on.
static void relays_failed(RelayFault why, uint16_t bits) {
  selected = false;
  fault = why;
  fault_bits = bits;
  fault_ms = millis();
  fault_seen = false;
  Serial.printf("[relay] %s\n", relay_message());
}

enum TestResult { TEST_GOOD, TEST_FAILED, TEST_NO_ANSWER };

static TestResult relay_test() {
  uint16_t bus = varValues[Da_B];
  bool ok = relay_request(RELAY_ON, 1);
  uint8_t result = pending_response.value;
  uint16_t bits = pending_response.data16;
  varValues[Da_B] = bus;
  if (!ok) return TEST_NO_ANSWER;
  if (result == RELAYS_GOOD) return TEST_GOOD;
  relays_failed(result == RELAYS_DEAD ? RELAY_NO_POWER : RELAY_FAULTY, bits);
  return TEST_FAILED;
}

// A request failed for good. The registers are here again; where to next?
static void card_fail() {
  hold_here();
  if (use_relays()) {
    static unsigned long last = 0;
    static int count = 0;
    switch (relay_test()) {
      case TEST_FAILED:                            // the card has released them already
        card = CARD_JOINING;
        return;
      case TEST_GOOD:                              // once is an accident: load the registers again
        count = millis() - last < 60000 ? count + 1 : 1;
        last = millis();
        if (count < 3) { tested = true; card = CARD_JOINING; return; }
        count = 0;
        relays_failed(RELAY_FAULTY, 0);
        start_clear();
        return;
      case TEST_NO_ANSWER:
        if (relay_was_dropped()) return;
    }
  }
  Serial.printf("[relay] card lost: %c and %c emulated in the CYD, looking for it\n", LO_NAME, HI_NAME);
  start_find();
}

// Load both registers into the card, checked by request().
static bool relay_write_all() {
  uint16_t lo = varValues[LO_VAR], hi = varValues[HI_VAR], bus = varValues[Da_B];
  bool ok = relay_request(LOAD_LO, lo & 0xFF) && relay_request(LOAD_HI, hi & 0xFF);
  varValues[LO_VAR] = lo;
  varValues[HI_VAR] = hi;
  varValues[Da_B] = bus;
  return ok;
}

void relay_reload() {
  if (card != CARD_LINKED || relay_write_all() || relay_was_dropped()) return;
  card_fail();
}

void relay_suspend() {
  if (!RELAY_CARD) return;
  if (card != CARD_FINDING && (use_relays() || card == CARD_CLEARING)) {   // TT can last all day: no coil power
    uint8_t seq = next_seq_num++;
    for (int i = 0; i < 2; i++) tx(RELAY_MAC, LO_IDX, seq, RELAY_CLEAR, 0, 30);
    relay_dropped = false;
  }
  start_find();
}

void relay_resume() {
  if (espnowReady()) set_channel(radio_channel);
  find_t0 = millis();
}

static void find_card() {
  static unsigned long last_beacon = 0, last_ping = 0;
  static bool said = false;
  bool slow = millis() - find_t0 > CARD_FIND_MS;
  if (slow != said) {
    said = slow;
    if (slow) Serial.printf("[relay] the card does not answer: %c and %c emulated in the CYD\n", LO_NAME, HI_NAME);
  }
  if (millis() - last_beacon >= (slow ? 500 : 100)) { last_beacon = millis(); send_beacon(); }
  if (millis() - last_ping < (slow ? 2000 : 100)) return;
  last_ping = millis();
  if (!tx(RELAY_MAC, LO_IDX, next_seq_num++, PING, 0, 40) || pending_response.signal != PING ||
      pending_response.src_idx != LO_IDX || pending_response.value != radio_channel) {
    relay_was_dropped();
    return;
  }
  Serial.printf("[relay] card found on ch %u\n", radio_channel);
  if ((pending_response.dst_idx & REPLY_RELAYS) && !use_relays()) start_clear();
  else card = CARD_JOINING;
}

// Ask every 200 ms with the same seq: when done the card repeats its answer.
static void clear_card() {
  static unsigned long last = 0;
  if (millis() - last < 200) return;
  last = millis();
  if (tx(RELAY_MAC, LO_IDX, clear_seq, RELAY_CLEAR, 0, 40) && pending_response.signal == RELAY_CLEAR) {
    if (pending_response.value == 0) {
      Serial.printf("[relay] all relays released, read back 00, no coil power (%lu ms)\n", millis() - clear_t0);
      card = CARD_JOINING;
      return;
    }
    Serial.printf("[relay] clear: relays still read %02X\n", pending_response.value);
    clear_seq = next_seq_num++;
    if (++clear_bad >= 3) { Serial.println("[relay] a relay does not release: stuck?"); card = CARD_JOINING; }
  } else if (relay_was_dropped()) {                // RELAY pressed again meanwhile
    return;
  } else if (millis() - clear_t0 > 10000) {
    Serial.println("[relay] no answer to the clear; the card releases its relays after 10 s without us");
    start_find();
  }
}

void relay_service() {
  if (!RELAY_CARD) return;
  if (!espnowReady()) {
    static bool tried = false;
    if (tried) return;
    tried = true;
    espnow_monitoring = false;         // full emulation: talk to the card only
    initESPNow();
    if (!espnowReady()) return;
    set_channel(1);
    find_t0 = millis();
#ifdef WIFI_LINK
    net_begin();
#endif
  }
#ifdef WIFI_LINK
  if (net_channel() && net_channel() != radio_channel) {   // the radio is on the router's channel: take the card there
    radio_channel = net_channel();
    Serial.printf("[relay] Wi-Fi joined: ESP-NOW goes to channel %u\n", radio_channel);
    start_find();
  }
  net_service();
#endif
  add_peer(RELAY_MAC);
  if (card == CARD_FINDING) find_card();
  else if (card == CARD_CLEARING) clear_card();
  if (max_here()) {
    if (card == CARD_LINKED) { hold_here(); card = CARD_JOINING; }
    static unsigned long last_beacon = 0;
    if (card == CARD_JOINING && millis() - last_beacon >= 250) { last_beacon = millis(); send_beacon(); }
    return;
  }
  if (card != CARD_JOINING || (panel_running() && state != 0)) return;   // let the current instruction finish
  if (use_relays() && !tested) {
    TestResult t = relay_test();
    if (t == TEST_FAILED) return;                  // joins without relays the next time round
    if (t == TEST_NO_ANSWER) {
      if (!relay_was_dropped()) start_find();
      return;
    }
  }
  tested = false;
  if (relay_write_all()) {
    emulate_type &= ~RELAY_UNITS;
    card = CARD_LINKED;
    Serial.printf("[relay] card holds %c=%02X %c=%02X, relays %s\n", LO_NAME, varValues[LO_VAR] & 0xFF,
                  HI_NAME, varValues[HI_VAR] & 0xFF, use_relays() ? "ON" : "off (its ESP32 emulates)");
  } else if (!relay_was_dropped()) card_fail();
}

bool reg_request(uint8_t signal, uint8_t value) {
  switch (signal) {
    case LOAD_LO: case LOAD_HI: case SEL_LO: case SEL_HI:
    {
      bool ok = relay_request(signal, value);
      if (!ok && !relay_was_dropped()) card_fail();
      return ok;                       // false: the registers are emulated here again, nothing is lost
    }
#if RELAY_UNITS != 0x0009
    case RLA: case RSA: case RLD: case RSD:
      return fpga_request(signal, value);
#endif
  }
  return false;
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
      Serial.printf("[card 1] %lu ops, %lu retried, %lu FAILED, relays %s\n", (unsigned long)st_rly.ops,
                    (unsigned long)st_rly.retried, (unsigned long)st_rly.failed, use_relays() ? "ON" : "off");
      return;
    }
    Serial.printf("[remote stats] FPGA A/D: %lu ops, %lu retried, %lu FAILED, link %s | ALU: %lu requests, %lu retried, %lu FAILED | relay board: %lu ops, %lu retried, %lu FAILED\n",
                  (unsigned long)st_ad.ops, (unsigned long)st_ad.retried, (unsigned long)st_ad.failed, fpga_link_text(),
                  (unsigned long)st_alu.ops, (unsigned long)st_alu.retried, (unsigned long)st_alu.failed,
                  (unsigned long)st_rly.ops, (unsigned long)st_rly.retried, (unsigned long)st_rly.failed);
  }
}

#endif // TARGET_CYD
