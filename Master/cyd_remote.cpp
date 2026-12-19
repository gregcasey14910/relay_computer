// cyd_remote.cpp - CYD build: the remote modules, over ESP-NOW
//
//   Registers A and D: the MiniZed FPGA, through the ESP32-C3 bridge (IDX_FPGA_AD, COM22)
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
// After 10 failed tries the computer halts (red LED) and says so on serial.

#ifdef TARGET_CYD

#include <WiFi.h>
#include <esp_wifi.h>
#include "definitions.h"
#include "cyd_remote.h"
#include "cyd_panel.h"

#define FPGA_MAC        device_MACs[IDX_FPGA_AD]
#define ALU_MAC         device_MACs[IDX_ALU]
#define RELAY_MAC       device_MACs[IDX_REG_B]   // relay board #1 holds B (R0..R7) and C (R8..RF)
#define TRIES           10
#define TIMEOUT_MS      300
#define RELAY_TIMEOUT_MS 1500                    // a relay load = write + read back, about 600 ms

static uint8_t radio_channel = 1;
static bool fpga_ok = false;
struct Stats { uint32_t ops, retried, failed; };
static Stats st_ad = {0, 0, 0}, st_alu = {0, 0, 0}, st_bc = {0, 0, 0};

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
  while (!response_received && millis() - t0 < timeout_ms) delay(1);
  return response_received;
}

typedef bool (*Checker)(uint8_t signal, uint8_t value);

// Send with echo/check, up to TRIES times. On success pending_response holds the good reply.
static bool request(const char* who, Stats& st, const uint8_t* mac, uint8_t dst,
                    uint8_t signal, uint8_t value, Checker ok, uint16_t timeout_ms = TIMEOUT_MS) {
  st.ops++;
  uint8_t seq = next_seq_num++;
  for (int t = 1; t <= TRIES; t++) {
    if (tx(mac, dst, seq, signal, value, timeout_ms)) {
      if (ok(signal, value)) {
        if (t > 1) {
          st.retried++;
          Serial.printf("[%s] %s ok after %d tries\n", who, getSignalName(signal), t);
        }
        return true;
      }
      Serial.printf("[%s] %s try %d: CHECK failed (value %02X, data16 %04X)\n", who, getSignalName(signal), t,
                    pending_response.value, pending_response.data16);
      seq = next_seq_num++;            // bad reply: start over with a fresh seq
    } else {
      Serial.printf("[%s] %s try %d: no reply\n", who, getSignalName(signal), t);
    }
  }
  st.failed++;
  Serial.printf("[%s] %s FAILED after %d tries - halting\n", who, getSignalName(signal), TRIES);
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

// ---------------------------------------------------------------- relay board: B and C
// reply value = the byte read back from the relays, data16 = the board's R (C<<8 | B)
static bool bc_ok(uint8_t signal, uint8_t value) {
  volatile P2PMessage& r = pending_response;
  if (r.msg_type != MSG_RESPONSE || r.signal != signal) return false;
  uint8_t lo = r.data16 & 0xFF, hi = r.data16 >> 8;
  switch (signal) {
    case RLB: return r.value == value && lo == value;
    case RLC: return r.value == value && hi == value;
    case RSB: return r.value == lo;
    case RSC: return r.value == hi;
  }
  return false;
}

bool reg_request(uint8_t signal, uint8_t value) {
  switch (signal) {
    case RLA: case RSA: case RLD: case RSD:
      return fpga_request(signal, value);
    case RLB: case RSB:
      return request("BC", st_bc, RELAY_MAC, IDX_REG_B, signal, value, bc_ok, RELAY_TIMEOUT_MS);
    case RLC: case RSC:
      return request("BC", st_bc, RELAY_MAC, IDX_REG_C, signal, value, bc_ok, RELAY_TIMEOUT_MS);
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
    broadcastForMonitoring(CHAN_BEACON, (uint8_t)radio_channel);
  }
  if (millis() - last_stats >= 10000) {
    last_stats = millis();
    Serial.printf("[remote stats] A/D: %lu ops, %lu retried, %lu FAILED, link %s | ALU: %lu requests, %lu retried, %lu FAILED | BC relays: %lu ops, %lu retried, %lu FAILED\n",
                  (unsigned long)st_ad.ops, (unsigned long)st_ad.retried, (unsigned long)st_ad.failed, fpga_link_text(),
                  (unsigned long)st_alu.ops, (unsigned long)st_alu.retried, (unsigned long)st_alu.failed,
                  (unsigned long)st_bc.ops, (unsigned long)st_bc.retried, (unsigned long)st_bc.failed);
  }
}

#endif // TARGET_CYD
