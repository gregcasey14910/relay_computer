// RC_Reg_BC - relay register board as registers B and C of the relay computer.
//
//   B = R0..R7 (low byte),  C = R8..RF (high byte).  Driven over ESP-NOW by the Master (CYD build).
//
//   RLB value -> D bus -> R0..R7 (HOLDL release, D_2_RL), then READ BACK R0..R7 over the D bus
//   RLC value -> D bus -> R8..RF (HOLDH release, D_2_RH), then READ BACK R8..RF
//   RSB       -> read R0..R7 onto the D bus (no release, D_2_RL closed, bus driven 00)
//   RSC       -> read R8..RF
//   Reply: value = the byte read back from the relays; data16 = what this board believes R holds
//   (C<<8 | B). The Master checks a load reply == the byte it sent, and a read reply == data16's byte;
//   on a bad reply it retries (new seq), on no reply it repeats the same seq.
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

#define MY_DEVICE_IDX IDX_REG_B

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

uint16_t model = 0;       // what R should hold: C<<8 | B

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
Req q;                                     // the one queued request (filled by the callback)
struct Last { bool valid; uint8_t mac[6]; P2PMessage reply; } last = {false};

volatile uint8_t radio_channel = 1;
volatile uint8_t wanted_channel = 0;
volatile unsigned long last_beacon = 0;
volatile bool locked = false;
volatile uint32_t dropped = 0, resent = 0;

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
  if (m.dst_idx != IDX_REG_B && m.dst_idx != IDX_REG_C && m.dst_idx != 0xFF) return;
  if (m.signal != RLB && m.signal != RLC && m.signal != RSB && m.signal != RSC && m.signal != PING) return;

  addPeer(mac);
  if (m.signal == PING) {                  // answered at once: value = radio channel
    P2PMessage a = {};
    a.msg_type = MSG_RESPONSE; a.seq_num = m.seq_num; a.signal = PING; a.value = radio_channel;
    a.data16 = model; a.src_idx = MY_DEVICE_IDX; a.dst_idx = m.src_idx;
    esp_now_send(mac, (uint8_t*)&a, sizeof(a));
    return;
  }
  // repeat of the finished request: send its reply again
  if (last.valid && last.reply.seq_num == m.seq_num && last.reply.signal == m.signal &&
      memcmp(last.mac, mac, 6) == 0) {
    esp_now_send(mac, (uint8_t*)&last.reply, sizeof(last.reply));
    resent++;
    return;
  }
  // repeat of the one being worked on, or busy with another: drop (the Master repeats)
  if (q_pending || busy) { dropped++; return; }
  memcpy(q.mac, mac, 6);
  q.m = m;
  q_pending = true;
}

// ---------------------------------------------------------------- display
void showRegs(const char *what) {
  display.clearDisplay();
  display.setTextSize(2);
  display.setCursor(0, 0);
  display.printf("B %02X", model & 0xFF);
  display.setCursor(68, 0);
  display.printf("C %02X", model >> 8);
  display.setTextSize(1);
  display.setCursor(0, 24);
  display.print(what);
  display.setCursor(0, 40);
  display.printf("ch %u %s  ops %lu", radio_channel, locked ? "lock" : "scan", (unsigned long)ops);
  display.setCursor(0, 52);
  display.printf("rd mism %lu", (unsigned long)readMismatch);
  display.display();
}

// ---------------------------------------------------------------- setup / loop
void setup() {
  Serial.begin(115200);
  delay(2000);
  Serial.println("\n=== RC_Reg_BC: relay board = registers B (R0..R7) and C (R8..RF) ===");

  Wire.begin(0, 1);
  U2.begin_I2C(0x20);
  U3.begin_I2C(0x21);
  U7.begin_I2C(0x22);
  U4.begin_I2C(0x23);
  display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR);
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

  runCycle('A', 0, REL_ALL);              // start clean: B = C = 00 (the Master resets to 0 too)
  model = 0;
  Serial.println("register cleared (A bus 0000)");

  WiFi.mode(WIFI_STA);
  Serial.print("MAC: "); Serial.println(WiFi.macAddress());
  if (esp_now_init() != ESP_OK) { Serial.println("ESP-NOW init FAILED"); return; }
  esp_now_register_recv_cb(onDataRecv);
  addPeer(broadcast_MAC);
  Serial.println("ESP-NOW ready; waiting for the Master's channel beacon");
  showRegs("waiting for Master");
}

void setChannel(uint8_t ch) {
  esp_wifi_set_channel(ch, WIFI_SECOND_CHAN_NONE);
  radio_channel = ch;
}

void serveRequest() {
  P2PMessage m = q.m;
  uint8_t mac[6];
  memcpy(mac, q.mac, 6);
  busy = true;
  q_pending = false;

  uint8_t got = 0;
  const char *name = getSignalName(m.signal);
  unsigned long t0 = millis();
  switch (m.signal) {
    case RLB:
      runCycle('L', m.value, REL_L);
      model = (model & 0xFF00) | m.value;
      got = runCycle('L', 0, 0);          // read back from the relays
      break;
    case RLC:
      runCycle('H', m.value, REL_H);
      model = (model & 0x00FF) | ((uint16_t)m.value << 8);
      got = runCycle('H', 0, 0);
      break;
    case RSB:
      got = runCycle('L', 0, 0);
      if (got != (model & 0xFF)) readMismatch++;
      break;
    case RSC:
      got = runCycle('H', 0, 0);
      if (got != (model >> 8)) readMismatch++;
      break;
  }
  ops++;

  P2PMessage a = {};
  a.msg_type = MSG_RESPONSE; a.seq_num = m.seq_num; a.signal = m.signal; a.value = got;
  a.data16 = model; a.src_idx = MY_DEVICE_IDX; a.dst_idx = m.src_idx;
  esp_now_send(mac, (uint8_t*)&a, sizeof(a));
  memcpy(last.mac, mac, 6);
  last.reply = a;
  last.valid = true;
  busy = false;

  bool load = m.signal == RLB || m.signal == RLC;
  uint8_t want = load ? m.value : (m.signal == RSB ? (model & 0xFF) : (model >> 8));
  Serial.printf("#%u %s %s%02X -> relays %02X  %s  (B %02X C %02X)  %lu ms\n", m.seq_num, name,
                load ? "load " : "read ", load ? m.value : want, got,
                got == want ? "OK" : "MISMATCH", model & 0xFF, model >> 8, millis() - t0);
  char what[24];
  snprintf(what, sizeof what, "%s %02X %s", name, got, got == want ? "ok" : "BAD");
  showRegs(what);
}

void loop() {
  static unsigned long last_hop = 0;
  if (wanted_channel) {
    uint8_t ch = wanted_channel;
    wanted_channel = 0;
    if (ch >= 1 && ch <= 13 && ch != radio_channel) {
      setChannel(ch);
      Serial.printf("[chan] Master beacon says channel %u - locked\n", ch);
      showRegs("locked");
    }
  }
  if (locked && millis() - last_beacon > 5000) {
    locked = false;
    Serial.println("[chan] no Master beacon for 5 s - scanning");
  }
  if (!locked && !q_pending && millis() - last_hop > 300) {
    last_hop = millis();
    setChannel(radio_channel % 13 + 1);
  }

  if (q_pending) serveRequest();

  static unsigned long last_stat = 0;
  if (millis() - last_stat > 10000) {
    last_stat = millis();
    Serial.printf("[BC] ch %u %s, %lu ops, %lu read mismatches, %lu repeats re-answered, %lu dropped while busy\n",
                  radio_channel, locked ? "locked" : "scanning", (unsigned long)ops,
                  (unsigned long)readMismatch, (unsigned long)resent, (unsigned long)dropped);
  }
  delay(1);
}
