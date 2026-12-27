// RC_Reg - relay register board as two 8-bit registers of the relay computer.
//
//   LO = R0..R7 (low byte),  HI = R8..RF (high byte).  Driven over ESP-NOW by the Master (CYD build).
//   Which two is a build flag (one env each in platformio.ini):
//     env rc_reg_ad  -DREG_PAIR_AD   LO = A, HI = D   (slot 2)
//     env rc_reg_bc  -DREG_PAIR_BC   LO = B, HI = C
//     env rc_reg_xy  -DREG_PAIR_XY   LO = Y, HI = X   (slot 4)
//
//   load LO value -> D bus -> R0..R7 (HOLDL release, D_2_RL), then READ BACK R0..R7 over the D bus
//   load HI value -> D bus -> R8..RF (HOLDH release, D_2_RH), then READ BACK R8..RF
//   select LO     -> read R0..R7 onto the D bus (no release, D_2_RL closed, bus driven 00)
//   select HI     -> read R8..RF
//   Reply: value = the byte read back from the relays; data16 = what this board believes R holds
//   (HI<<8 | LO). The Master checks a load reply == the byte it sent, and a read reply == data16's byte;
//   on a bad reply it retries (new seq), on no reply it repeats the same seq.
//   X/Y also moves all 16 bits over the A bus: LXY loads data16 (HOLDL + HOLDH release, A_2_R) and reads it back, SXY
//   reads. In these two replies data16 = the 16 bits read, value = 1 if that is what R should hold; the Master compares
//   data16 with its own copy.
//   Two modes, chosen by the Master's RELAY button; it talks to this card in both:
//     RELAY_ON    -> test the relays: set all 16, read them back (1.2 s). Reply value RELAYS_GOOD = every load and
//                    select works the relays from now on, as above; RELAYS_DEAD = all read 0, so no 5 V;
//                    RELAYS_BAD = some do not hold, data16 = which. Not good: released, this ESP32 emulates
//     RELAY_CLEAR -> no relays (also at power-up): all 16 released (no coil power, no wear), read back as 00;
//                    from then on this ESP32 emulates the two registers and the display shows them at work
//   Replies carry the mode: REPLY_RELAYS in dst_idx. With no Master for 10 s the relays are released too.
//   PING reply: value = radio channel, src_idx = IDX_REG_<LO>, so the Master knows which pair this is.
//
// The relay cycle is rc_simple's, unchanged (that is the one board #1 passed T 50/50 with):
//   10 ms release LOW, 45 ms release HIGH, 50 ms bus = value, 100 ms strobe HIGH, mid-strobe watch,
//   100+S strobe LOW, 150+S bus = 0, 200+S end.   S = 100 ms -> 300 ms a cycle, a load = 2 cycles.
//
// Requests are queued by the ESP-NOW callback and run in loop() (relays are slow). A repeat of the
// request being worked on is dropped; a repeat of the last finished one gets its reply again.
// Radio channel: follows the Master's CHAN_BEACON (value = its channel); hops 1..13 while it has none.
//
// Hardware (rev 6 board, see rc_simple): U2 0x20 D bus, U3 0x21 A low, U7 0x22 control, U4 0x23 A high,
// I2C SDA 0 / SCL 1, SSD1306 at 0x3C.

#include <Wire.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <Adafruit_MCP23X17.h>
#include <Adafruit_SSD1306.h>
#include "../common/P2P_Signals.h"
#include "../common/mac_globals.cpp"
#include <esp_idf_version.h>

#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 1, 0)
void onDataRecv(const esp_now_recv_info *info, const uint8_t *data, int len);
#else
void onDataRecv(const uint8_t *mac_addr, const uint8_t *data, int len);
#endif

#include "reg_pair.h"
#include "card_update.h"
#define MY_DEVICE_IDX LO_IDX

#define SCREEN_WIDTH  128
#define SCREEN_HEIGHT 64
#define OLED_ADDR     0x3C
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1);

Adafruit_MCP23X17 U2;     // 0x20: D bus     (GPB = D0..D7 out, GPA = read)
Adafruit_MCP23X17 U3;     // 0x21: A bus low (GPB = A0..A7 out, GPA = read)
Adafruit_MCP23X17 U7;     // 0x22: control   (GPB = holds and strobes)
Adafruit_MCP23X17 U4;     // 0x23: A bus high(GPB = A8..AF out, GPA = read)

const int HOLDL  = 8;     // GPB0 (net LDL): holds R0..R7, active LOW
const int D_2_RL = 9;     // GPB1
const int HOLDH  = 10;    // GPB2 (net LDH): holds R8..RF, active LOW
const int D_2_RH = 11;    // GPB3
const int SPARE4 = 12;    // GPB4: not used, driven LOW
const int A_2_R  = 13;    // GPB5
const uint8_t REL_L = 1, REL_H = 2, REL_ALL = REL_L | REL_H;
const unsigned long strobeMs = 100;

bool relays_on = false;   // false = the registers live in this ESP32 only
uint16_t model = 0;       // what R should hold: HI<<8 | LO

// ---------------------------------------------------------------- serial monitor
// Prints a line only when all of it fits in the USB buffer. With no PC program reading the port the buffer fills up,
// and Serial.print then waits for room: loop() stood still and the Master got no answers (2026-12-26). Do not use
// Serial.setTxTimeoutMs(0) against it: in this library version (3.20017) it then waits for ever.
void say(const char *fmt, ...) {
  char line[256];
  va_list ap;
  va_start(ap, fmt);
  int n = vsnprintf(line, sizeof line, fmt, ap);
  va_end(ap);
  if (n >= (int)sizeof line) n = sizeof line - 1;
  if (n > 0 && Serial.availableForWrite() >= n) Serial.write((const uint8_t *)line, n);
}

// ---------------------------------------------------------------- relay cycle (from rc_simple)
uint8_t flip8(uint8_t v) {          // GPA is wired in reverse order
  uint8_t r = 0;
  for (int b = 0; b < 8; b++) if (v & (1 << b)) r |= 1 << (7 - b);
  return r;
}

void waitUntil(unsigned long start, unsigned long ms) {
  while (millis() - start < ms) { }
}

uint16_t runCycle(char kind, uint16_t value, uint8_t rel) {
  bool a = kind == 'A';
  int strobe = a ? A_2_R : kind == 'L' ? D_2_RL : D_2_RH;
  if (a) U2.writeGPIOB(0);
  else { U3.writeGPIOB(0); U4.writeGPIOB(0); }

  unsigned long t0 = millis();
  waitUntil(t0, 10);
  if (rel & REL_L) U7.digitalWrite(HOLDL, LOW);
  if (rel & REL_H) U7.digitalWrite(HOLDH, LOW);
  waitUntil(t0, 45);
  U7.digitalWrite(HOLDL, HIGH);
  U7.digitalWrite(HOLDH, HIGH);

  waitUntil(t0, 50);
  if (a) { U3.writeGPIOB(value & 0xFF); U4.writeGPIOB(value >> 8); }
  else U2.writeGPIOB(value & 0xFF);
  unsigned long S = strobeMs;
  waitUntil(t0, 100);
  U7.digitalWrite(strobe, HIGH);
  waitUntil(t0, 100 + S / 2);
  uint16_t w;
  if (a) w = flip8(U3.readGPIOA()) | (uint16_t)flip8(U4.readGPIOA()) << 8;
  else w = flip8(U2.readGPIOA());
  waitUntil(t0, 100 + S);
  U7.digitalWrite(strobe, LOW);
  waitUntil(t0, 150 + S);
  if (a) { U3.writeGPIOB(0); U4.writeGPIOB(0); }
  else U2.writeGPIOB(0);
  waitUntil(t0, 200 + S);
  return w;
}

// ---------------------------------------------------------------- ESP-NOW: queue + reply cache
struct Req { bool pending; uint8_t mac[6]; P2PMessage m; };
volatile bool q_pending = false;
volatile bool busy = false;
volatile uint8_t now_seq = 0, now_signal = 0;   // the request being worked on
Req q;                                     // the one queued request (filled by the callback)
struct Last { bool valid; uint8_t mac[6]; P2PMessage reply; } last = {false};

volatile uint8_t radio_channel = 1;
volatile uint8_t wanted_channel = 0;
uint8_t home_channel = 1;                  // where the Master was last heard (it starts on 1)
volatile unsigned long last_beacon = 0;
volatile bool locked = false;
volatile uint32_t dropped = 0, resent = 0;
volatile bool update_wanted = false;       // the CYD sent CARD_UPDATE
volatile bool heard_master = false;        // a request from the CYD came in

uint32_t ops = 0, readMismatch = 0;

void addPeer(const uint8_t *mac) {
  if (esp_now_is_peer_exist(mac)) return;
  esp_now_peer_info_t p = {};
  memcpy(p.peer_addr, mac, 6);
  p.channel = 0;
  p.encrypt = false;
  esp_now_add_peer(&p);
}

#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 1, 0)
void onDataRecv(const esp_now_recv_info *info, const uint8_t *data, int len) {
  const uint8_t *mac = info->src_addr;
#else
void onDataRecv(const uint8_t *mac, const uint8_t *data, int len) {
#endif
  if (len != sizeof(P2PMessage)) return;
  P2PMessage m;
  memcpy(&m, data, sizeof(m));

  if (m.msg_type == MSG_BROADCAST && m.signal == CHAN_BEACON) {
    last_beacon = millis();
    if (!locked || m.value != radio_channel) wanted_channel = m.value;
    locked = true;
    return;
  }
  if (m.msg_type != MSG_REQUEST) return;
  if (m.dst_idx != LO_IDX && m.dst_idx != HI_IDX && m.dst_idx != 0xFF) return;
  if (m.signal != LOAD_LO && m.signal != LOAD_HI && m.signal != SEL_LO && m.signal != SEL_HI && m.signal != RELAY_CLEAR && m.signal != RELAY_ON &&
#ifdef LOAD_16
      m.signal != LOAD_16 &&
#endif
#ifdef SEL_16
      m.signal != SEL_16 &&
#endif
      m.signal != CARD_UPDATE && m.signal != PING) return;

  addPeer(mac);
  if (m.signal == PING) {                  // answered at once: value = radio channel
    P2PMessage a = {};
    a.msg_type = MSG_RESPONSE; a.seq_num = m.seq_num; a.signal = PING; a.value = radio_channel;
    a.data16 = model; a.src_idx = MY_DEVICE_IDX; a.dst_idx = m.src_idx | (relays_on ? REPLY_RELAYS : 0);
    esp_now_send(mac, (uint8_t*)&a, sizeof(a));
    return;
  }
  if (m.signal == CARD_UPDATE) {           // answered at once; loop() then goes into the update mode
    if (memcmp(mac, device_MACs[IDX_CYD_MON], 6) != 0) return;
    P2PMessage a = {};
    a.msg_type = MSG_RESPONSE; a.seq_num = m.seq_num; a.signal = CARD_UPDATE; a.value = card_update_possible();
    a.data16 = card_update_id(); a.src_idx = MY_DEVICE_IDX; a.dst_idx = m.src_idx | (relays_on ? REPLY_RELAYS : 0);
    esp_now_send(mac, (uint8_t*)&a, sizeof(a));
    if (m.value == 1 && card_update_possible()) update_wanted = true;
    if (m.value == 0) heard_master = true;                          // the CYD reaches us: the next update would work
    return;
  }
  heard_master = true;
  // repeat of the finished request: send its reply again
  if (last.valid && last.reply.seq_num == m.seq_num && last.reply.signal == m.signal &&
      memcmp(last.mac, mac, 6) == 0) {
    esp_now_send(mac, (uint8_t*)&last.reply, sizeof(last.reply));
    resent++;
    return;
  }
  // repeat of the one being worked on, or one is already waiting: drop (the Master repeats)
  if (q_pending || (busy && m.seq_num == now_seq && m.signal == now_signal)) { dropped++; return; }
  memcpy(q.mac, mac, 6);
  q.m = m;
  q_pending = true;
}

// ---------------------------------------------------------------- display
char activity[24] = "";
bool show_dirty = false;

bool oled_ok = false;          // the display answers on I2C; without it a screen update is skipped
uint32_t show_ms = 0;          // how long the last screen update took

bool oledAnswers() {
  Wire.beginTransmission(OLED_ADDR);
  return Wire.endTransmission() == 0;
}

void showRegs(const char *what) {
  if (!oled_ok) return;
  unsigned long show_t0 = millis();
  display.clearDisplay();
  display.setTextSize(2);
  display.setCursor(0, 0);
#ifdef HI_LEFT
  uint8_t left = model >> 8, right = model & 0xFF;
  display.printf("%s %02X", HI_NAME, left);
  display.setCursor(68, 0);
  display.printf("%s %02X", LO_NAME, right);
#else
  uint8_t left = model & 0xFF, right = model >> 8;
  display.printf("%s %02X", LO_NAME, left);
  display.setCursor(68, 0);
  display.printf("%s %02X", HI_NAME, right);
#endif
  for (int b = 0; b < 16; b++) {           // the bits, most significant left, under their register
    int x = (b < 8 ? 0 : 68) + (b % 8) * 7;
    if ((b < 8 ? left : right) & (0x80 >> (b % 8))) display.fillRect(x, 19, 6, 8, SSD1306_WHITE);
    else display.drawRect(x, 19, 6, 8, SSD1306_WHITE);
  }
  display.setTextSize(1);
  display.setCursor(0, 32);
  display.print(what);
  display.setCursor(0, 44);
  display.print(relays_on ? "RELAYS ON" : "no relays (ESP32)");
  display.setCursor(0, 56);
  display.printf("ch%u %s %lu", radio_channel, locked ? "lock" : "scan", (unsigned long)ops);
  if (readMismatch) display.printf(" bad %lu", (unsigned long)readMismatch);
  display.display();
  show_ms = millis() - show_t0;
}

// ---------------------------------------------------------------- setup / loop
void setup() {
  Serial.setTxBufferSize(1024);
  Serial.begin(115200);
  delay(2000);
  say("\n=== RC_Reg: relay board = registers %s (R0..R7) and %s (R8..RF) ===\n", LO_NAME, HI_NAME);

  Wire.begin(0, 1);
  U2.begin_I2C(0x20);
  U3.begin_I2C(0x21);
  U7.begin_I2C(0x22);
  U4.begin_I2C(0x23);
  oled_ok = display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR) && oledAnswers();
  say("display at 0x%02X: %s\n", OLED_ADDR, oled_ok ? "answers" : "NO ANSWER, screen not used");
  display.setTextColor(SSD1306_WHITE);

  for (int b = 0; b < 8; b++) {
    U2.pinMode(8 + b, OUTPUT); U2.pinMode(b, INPUT);
    U3.pinMode(8 + b, OUTPUT); U3.pinMode(b, INPUT);
    U4.pinMode(8 + b, OUTPUT); U4.pinMode(b, INPUT);
  }
  U2.writeGPIOB(0); U3.writeGPIOB(0); U4.writeGPIOB(0);
  U7.digitalWrite(A_2_R, LOW);  U7.pinMode(A_2_R, OUTPUT);
  U7.digitalWrite(D_2_RL, LOW); U7.pinMode(D_2_RL, OUTPUT);
  U7.digitalWrite(D_2_RH, LOW); U7.pinMode(D_2_RH, OUTPUT);
  U7.digitalWrite(HOLDL, HIGH); U7.pinMode(HOLDL, OUTPUT);
  U7.digitalWrite(HOLDH, HIGH); U7.pinMode(HOLDH, OUTPUT);
  U7.digitalWrite(SPARE4, LOW); U7.pinMode(SPARE4, OUTPUT);

  runCycle('A', 0, REL_ALL);              // start clean: both 00 (the Master resets to 0 too)
  model = 0;
  say("register cleared (A bus 0000)\n");

  WiFi.mode(WIFI_STA);
  say("MAC: %s\n", WiFi.macAddress().c_str());
  if (esp_now_init() != ESP_OK) { say("ESP-NOW init FAILED\n"); return; }
  esp_now_register_recv_cb(onDataRecv);
  addPeer(broadcast_MAC);
  say("ESP-NOW ready; waiting for the Master's channel beacon\n");
  showRegs("waiting for Master");
}

void setChannel(uint8_t ch) {
  esp_wifi_set_channel(ch, WIFI_SECOND_CHAN_NONE);
  radio_channel = ch;
}

// All relays off. Returns what the relays still show (LO | HI): 00 = no coil is on.
uint8_t clearRelays() {
  runCycle('A', 0, REL_ALL);
  uint8_t lo = runCycle('L', 0, 0), hi = runCycle('H', 0, 0);
  model = (uint16_t)hi << 8 | lo;
  return lo | hi;
}

// All 16 on through the D bus, read back. Returns the bits that do not hold (FFFF = nothing does).
// They stay on when good: the Master loads both registers next.
uint16_t testRelays() {
  runCycle('L', 0xFF, REL_L);
  runCycle('H', 0xFF, REL_H);
  uint8_t lo = runCycle('L', 0, 0), hi = runCycle('H', 0, 0);
  uint16_t missing = ~((uint16_t)hi << 8 | lo);
  if (missing) runCycle('A', 0, REL_ALL);
  say("[power] relay test: %s, not holding %04X\n",
                !missing ? "good" : missing == 0xFFFF ? "NO POWER" : "BAD RELAYS", missing);
  return missing;
}

void serveRequest() {
  P2PMessage m = q.m;
  uint8_t mac[6];
  memcpy(mac, q.mac, 6);
  now_seq = m.seq_num;
  now_signal = m.signal;
  busy = true;
  q_pending = false;

  uint8_t got = 0;
  uint16_t missing = 0, got16 = 0;
  bool wide = false;                       // a 16-bit move
  const char *name = getSignalName(m.signal);
  unsigned long t0 = millis();
  switch (m.signal) {
    case LOAD_LO:
      if (relays_on) runCycle('L', m.value, REL_L);
      model = (model & 0xFF00) | m.value;
      got = relays_on ? runCycle('L', 0, 0) : model & 0xFF;   // read back from the relays
      break;
    case LOAD_HI:
      if (relays_on) runCycle('H', m.value, REL_H);
      model = (model & 0x00FF) | ((uint16_t)m.value << 8);
      got = relays_on ? runCycle('H', 0, 0) : model >> 8;
      break;
    case SEL_LO:
      got = relays_on ? runCycle('L', 0, 0) : model & 0xFF;
      if (got != (model & 0xFF)) readMismatch++;
      break;
    case SEL_HI:
      got = relays_on ? runCycle('H', 0, 0) : model >> 8;
      if (got != (model >> 8)) readMismatch++;
      break;
#ifdef LOAD_16
    case LOAD_16:
      if (relays_on) runCycle('A', m.data16, REL_ALL);
      model = m.data16;
      // fall through: read back
#endif
#ifdef SEL_16
    case SEL_16:
      wide = true;
      got16 = relays_on ? runCycle('A', 0, 0) : model;
      got = got16 == model;
      if (m.signal == SEL_16 && !got) readMismatch++;
      break;
#endif
    case RELAY_CLEAR:
      got = relays_on ? clearRelays() : 0;
      relays_on = false;
      break;
    case RELAY_ON:
      missing = testRelays();
      relays_on = !missing;
      got = !missing ? RELAYS_GOOD : missing == 0xFFFF ? RELAYS_DEAD : RELAYS_BAD;
      break;
  }
  ops++;

  P2PMessage a = {};
  a.msg_type = MSG_RESPONSE; a.seq_num = m.seq_num; a.signal = m.signal; a.value = got;
  a.data16 = missing ? missing : wide ? got16 : model; a.src_idx = MY_DEVICE_IDX; a.dst_idx = m.src_idx | (relays_on ? REPLY_RELAYS : 0);
  esp_now_send(mac, (uint8_t*)&a, sizeof(a));
  memcpy(last.mac, mac, 6);
  last.reply = a;
  last.valid = true;
  busy = false;

  if (wide) {
    if (relays_on) say("#%u %s %04X -> relays %04X  %s  %lu ms\n", m.seq_num, name, model, got16, got ? "OK" : "MISMATCH", millis() - t0);
    char w[24];
    snprintf(w, sizeof w, "%s %04X %s", name, got16, got ? "ok" : "BAD");
    if (relays_on) showRegs(w); else { strcpy(activity, w); show_dirty = true; }
    return;
  }

  bool load = m.signal == LOAD_LO || m.signal == LOAD_HI;
  uint8_t want = m.signal == RELAY_CLEAR ? 0 : m.signal == RELAY_ON ? 1 : load ? m.value : (m.signal == SEL_LO ? (model & 0xFF) : (model >> 8));
  if (relays_on || m.signal == RELAY_CLEAR) say("#%u %s %s%02X -> relays %02X  %s  (%s %02X %s %02X)  %lu ms\n", m.seq_num, name,
                load ? "load " : m.signal >= RELAY_CLEAR ? "" : "read ", load ? m.value : want, got,
                got == want ? "OK" : "MISMATCH", LO_NAME, model & 0xFF, HI_NAME, model >> 8, millis() - t0);
  char what[24];
  snprintf(what, sizeof what, "%s %02X %s", name, got, got == want ? "ok" : "BAD");
  if (missing) showRegs(got == RELAYS_DEAD ? "RELAYS: NO 5V POWER" : "RELAYS: SOME FAIL");
  else if (relays_on) showRegs(what);
  else { strcpy(activity, what); show_dirty = true; }   // fast: loop() draws it 10 times a second
}

void showUpdate(const char *a, const char *b) {
  say("[update] %s: %s\n", a, b);
  if (!oled_ok) return;
  display.clearDisplay();
  display.setTextSize(1);
  display.setCursor(0, 8);
  display.print(a);
  display.setCursor(0, 32);
  display.print(b);
  display.display();
}

void loop() {
  if (update_wanted) {
    if (relays_on) clearRelays();          // no coil power while loading
    relays_on = false;
    delay(300);                            // repeats of the message are still answered
    card_update_run(showUpdate);           // ends with a restart
  }
  if (heard_master && millis() > 10000) card_update_good();
  static unsigned long last_hop = 0;
  if (wanted_channel) {
    uint8_t ch = wanted_channel;
    wanted_channel = 0;
    if (ch >= 1 && ch <= 13) home_channel = ch;
    if (ch >= 1 && ch <= 13 && ch != radio_channel) {
      setChannel(ch);
      say("[chan] Master beacon says channel %u - locked\n", ch);
      showRegs("locked");
    }
  }
  if (locked && millis() - last_beacon > 5000) {
    locked = false;
    say("[chan] no Master beacon for 5 s - scanning\n");
  }
  if (!locked && !q_pending && millis() - last_hop > 300) {
    last_hop = millis();
    static uint8_t sweep = 0;
    static bool home = false;
    home = !home;                          // every other try: the channel the Master was last on
    if (!home) sweep = sweep % 13 + 1;
    setChannel(home ? home_channel : sweep);
  }

  if (q_pending) serveRequest();
  else if (relays_on && millis() - last_beacon > 10000) {   // the Master is off or on its Time and Temp screen
    say("[power] no Master for 10 s: relays released, read back %02X\n", clearRelays());
    relays_on = false;
    showRegs("no Master");
  }
  static unsigned long last_show = 0;
  if (show_dirty && millis() - last_show > 100) {
    last_show = millis();
    show_dirty = false;
    showRegs(activity);
  }

  static unsigned long last_stat = 0;
  if (millis() - last_stat > 10000) {
    last_stat = millis();
    say("[%s%s] ch %u %s, %lu ops, %lu read mismatches, %lu repeats re-answered, %lu dropped while busy, relays %s, display %s (%lu ms), program %04x in %s\n",
                  LO_NAME, HI_NAME, radio_channel, locked ? "locked" : "scanning", (unsigned long)ops,
                  (unsigned long)readMismatch, (unsigned long)resent, (unsigned long)dropped, relays_on ? "ON" : "off",
                  oled_ok ? "OK" : "NO ANSWER", (unsigned long)show_ms, card_update_id(), card_update_area());
  }
  delay(1);
}
