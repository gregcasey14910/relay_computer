// esp32_ad_bridge - the relay computer's A and D registers, held in the MiniZed FPGA.
//
// The ESP32-C3 on the rev 5 board answers ESP-NOW requests exactly like Reg_AD did, but the
// registers are not in the ESP32: each request becomes one bus operation on the FPGA register
// datapath (UDP 5016 -> mzreg serve -> AXI GPIO 0x41230000 -> reg16_core).
//
//   A = R[7:0], D = R[15:8]
//   RLA  load A from DBUS   -> D_2_RL with DBUS in = value      reply value = R[7:0]
//   RSA  A onto DBUS        -> RL_2_D                           reply value = DBUS out
//   RLD  load D from DBUS   -> D_2_RH with DBUS in = value      reply value = R[15:8]
//   RSD  D onto DBUS        -> RH_2_D                           reply value = DBUS out
// Every reply also carries the whole R in data16.
//
// SEND / ECHO / CHECK, up to 10 tries on each leg (performance does not matter here):
//   bridge -> MiniZed: mzreg echoes the request (seq, selects, ABUS in, DBUS in) with the result;
//     the bridge checks the echo and that the result makes sense (a load shows up in R, a read
//     puts the right byte of R on DBUS out). Any failure or silence (100 ms): send it again.
//   sender -> bridge: the sender repeats a request with the SAME seq if it gets no good reply. If the
//     bridge already answered that seq, it sends the saved reply again instead of redoing the op.
//   Loads and reads are both safe to repeat, so a retry can never do harm.
//
// Radio: the ESP32 is joined to the Wi-Fi router (to reach the MiniZed), so ESP-NOW runs on the
// router's channel. Every ESP-NOW node that talks to it must be on that channel too.
//
// LEDs on the rev 5 board (active high):
//   G5 Wi-Fi joined    G6 flips per ESP-NOW request   G7 flips per good FPGA reply
//   G8 heartbeat 1 Hz  G9 on = A register, off = D    G10 error (0.5 s)
// PING (201) is answered at once with value = the radio channel.
// Serial 115200: one line per request; keys: v verbose, s stats, d rediscover the MiniZed.
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include "secrets.h"
#include "P2P_Signals.h"

uint8_t device_MACs[MAX_DEVICES][6];   // P2P_Signals.h declares it; the bridge does not use it

static const uint16_t PORT = 5016;
static const int LED_WIFI = 5, LED_REQ = 6, LED_OK = 7, LED_HB = 8, LED_REG = 9, LED_ERR = 10;
static const int LEDS[] = {LED_WIFI, LED_REQ, LED_OK, LED_HB, LED_REG, LED_ERR};

// FPGA select bits (src/reg16_core.v)
enum { A_2_R = 1, D_2_RL = 2, D_2_RH = 4, R_2_A = 8, RL_2_D = 16, RH_2_D = 32 };

static WiFiUDP udp;
static IPAddress zed;
static bool have_zed = false, verbose = true;
static uint8_t useq = 0;
static uint32_t last_err = 0;

// one pending ESP-NOW request, handed from the callback to loop()
static volatile bool req_ready = false;
static P2PMessage req;
static uint8_t req_mac[6];
static uint32_t req_t;

struct { uint32_t req, ok, fpga_lost, ignored, dup, check_fail, rtt_sum, rtt_max; uint32_t tries[11]; } st;
static const int MAX_TRIES = 10;

// the last reply sent, for repeated requests (same sender, same seq)
static struct { bool valid; uint8_t mac[6]; uint8_t seq, signal; P2PMessage reply; } last;

static void led(int pin, bool on) { digitalWrite(pin, on ? HIGH : LOW); }

#if ESP_IDF_VERSION >= ESP_IDF_VERSION_VAL(5, 0, 0)
static void on_recv(const esp_now_recv_info *info, const uint8_t *data, int len)
{
    const uint8_t *mac = info->src_addr;
#else
static void on_recv(const uint8_t *mac, const uint8_t *data, int len)
{
#endif
    if (len != sizeof(P2PMessage)) return;
    const P2PMessage *m = (const P2PMessage *)data;
    if (m->msg_type != MSG_REQUEST) return;
    if (m->signal == PING && (m->dst_idx == IDX_FPGA_AD || m->dst_idx == 0xFF)) {
        // answer at once with our radio channel, so a sender can tune to it exactly
        if (!esp_now_is_peer_exist(mac)) {
            esp_now_peer_info_t p = {};
            memcpy(p.peer_addr, mac, 6);
            esp_now_add_peer(&p);
        }
        P2PMessage a = {};
        a.msg_type = MSG_RESPONSE; a.seq_num = m->seq_num; a.signal = PING; a.value = WiFi.channel();
        a.src_idx = IDX_FPGA_AD; a.dst_idx = m->src_idx;
        esp_now_send(mac, (uint8_t *)&a, sizeof a);
        return;
    }
    if (m->signal != RLA && m->signal != RSA && m->signal != RLD && m->signal != RSD) return;
    if (m->dst_idx != 0xFF && m->dst_idx != IDX_REG_A && m->dst_idx != IDX_REG_D && m->dst_idx != IDX_FPGA_AD) return;
    if (req_ready) {                                  // previous one not taken yet
        if (!(req.seq_num == m->seq_num && memcmp(req_mac, mac, 6) == 0)) st.ignored++;   // else a repeat: drop
        return;
    }
    memcpy(&req, m, sizeof req);
    memcpy(req_mac, mac, 6);
    req_t = micros();
    req_ready = true;
}

static void on_wifi(WiFiEvent_t e, WiFiEventInfo_t info)
{
    if (e == ARDUINO_EVENT_WIFI_STA_GOT_IP) {
        Serial.printf("[wifi] got IP %s, channel %d, RSSI %d dBm  <- ESP-NOW nodes must use channel %d\n",
                      WiFi.localIP().toString().c_str(), WiFi.channel(), WiFi.RSSI(), WiFi.channel());
        led(LED_WIFI, true);
    } else if (e == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
        Serial.printf("[wifi] disconnected, reason %d\n", info.wifi_sta_disconnected.reason);
        led(LED_WIFI, false);
    }
}

// one UDP exchange with mzreg; r[] gets the 13-byte reply:
//   seq, R lo, R hi, ID, count, status, A out lo, A out hi, D out, selects, echo A in lo, A in hi, D in
static bool fpga(uint8_t sel, uint16_t a_in, uint8_t d_in, uint8_t r[13], IPAddress to, uint32_t timeout_ms)
{
    uint8_t q[5] = {++useq, sel, (uint8_t)(a_in & 0xFF), (uint8_t)(a_in >> 8), d_in};
    while (udp.parsePacket() > 0) udp.flush();     // drop stale replies
    udp.beginPacket(to, PORT); udp.write(q, 5); udp.endPacket();
    uint32_t t0 = millis();
    while (millis() - t0 < timeout_ms) {
        int len = udp.parsePacket();
        if (len >= 13) {
            udp.read(r, 13);
            if (r[0] == q[0]) { if (!have_zed) zed = udp.remoteIP(); return true; }
        } else if (len > 0) udp.flush();
        delay(1);
    }
    return false;
}

// the CHECK: echo matches the request, and the result is what this op must produce
static const char *check(const uint8_t r[13], uint8_t sel, uint16_t a_in, uint8_t d_in)
{
    if (r[3] != 0xA5) return "bad ID";
    if (r[5] != 0) return "mzreg error status";
    if (r[9] != sel) return "echo: selects";
    if (r[10] != (a_in & 0xFF) || r[11] != (a_in >> 8)) return "echo: ABUS in";
    if (r[12] != d_in) return "echo: DBUS in";
    uint16_t R = r[1] | (r[2] << 8), aout = r[6] | (r[7] << 8);
    uint8_t dout = r[8];
    if (aout != ((sel & R_2_A) ? R : 0)) return "ABUS out wrong";
    if ((sel & D_2_RL) && (R & 0xFF) != d_in) return "R low not loaded";
    if ((sel & D_2_RH) && (R >> 8) != d_in) return "R high not loaded";
    if ((sel & RL_2_D) && dout != (R & 0xFF)) return "DBUS out != R low";
    if ((sel & RH_2_D) && dout != (R >> 8)) return "DBUS out != R high";
    if (!(sel & (RL_2_D | RH_2_D)) && dout != 0) return "DBUS out not 0";
    return nullptr;
}

// SEND / ECHO / CHECK, up to MAX_TRIES; returns the number of tries used, 0 = gave up
static int fpga_checked(uint8_t sel, uint16_t a_in, uint8_t d_in, uint8_t r[13], uint32_t reqno)
{
    for (int t = 1; t <= MAX_TRIES; t++) {
        if (!fpga(sel, a_in, d_in, r, zed, 100)) {
            Serial.printf("      #%lu try %d: no answer from the MiniZed\n", (unsigned long)reqno, t);
            continue;
        }
        const char *bad = check(r, sel, a_in, d_in);
        if (!bad) return t;
        st.check_fail++;
        Serial.printf("      #%lu try %d: CHECK failed (%s)\n", (unsigned long)reqno, t, bad);
    }
    return 0;
}

static void discover()
{
    IPAddress ip = WiFi.localIP(), mask = WiFi.subnetMask();
    IPAddress bc(ip[0] | ~mask[0], ip[1] | ~mask[1], ip[2] | ~mask[2], ip[3] | ~mask[3]);
    uint8_t r[13];
    if (fpga(0xFF, 0, 0, r, bc, 500) && r[3] == 0xA5) {
        have_zed = true;
        Serial.printf("[find] MiniZed at %s: R=%02X%02X  ->  A=%02X D=%02X\n",
                      zed.toString().c_str(), r[2], r[1], r[1], r[2]);
    } else {
        Serial.println("[find] no MiniZed - is 'mzreg serve' running? retrying in 2 s");
    }
}

static void serve()
{
    P2PMessage q; uint8_t mac[6]; uint32_t t_in;
    memcpy(&q, &req, sizeof q); memcpy(mac, req_mac, 6); t_in = req_t;
    req_ready = false;

    // a repeat of the request we just answered: send the same reply again, do not redo the op
    if (last.valid && last.seq == q.seq_num && last.signal == q.signal && memcmp(last.mac, mac, 6) == 0) {
        st.dup++;
        esp_now_send(mac, (uint8_t *)&last.reply, sizeof last.reply);
        Serial.printf("      repeat of seq %u (%s): reply sent again\n", q.seq_num, getSignalName(q.signal));
        return;
    }
    st.req++;
    led(LED_REQ, st.req & 1);

    bool isA = (q.signal == RLA || q.signal == RSA), load = (q.signal == RLA || q.signal == RLD);
    uint8_t sel = q.signal == RLA ? D_2_RL : q.signal == RSA ? RL_2_D : q.signal == RLD ? D_2_RH : RH_2_D;
    led(LED_REG, isA);

    uint8_t r[13];
    int tries = have_zed ? fpga_checked(sel, 0, load ? q.value : 0, r, st.req) : 0;
    st.tries[tries]++;
    if (!tries) {
        st.fpga_lost++; last_err = millis(); led(LED_ERR, true);
        Serial.printf("#%lu %s %s 0x%02X -> FPGA FAILED %d tries, no reply sent\n", (unsigned long)st.req,
                      getSignalName(q.signal), load ? "load" : "read", q.value, MAX_TRIES);
        return;
    }
    uint16_t R = r[1] | (r[2] << 8);
    uint8_t dout = r[8];
    uint8_t val = load ? (isA ? R & 0xFF : R >> 8) : dout;

    if (!esp_now_is_peer_exist(mac)) {
        esp_now_peer_info_t p = {};
        memcpy(p.peer_addr, mac, 6);
        p.channel = 0; p.encrypt = false;
        esp_now_add_peer(&p);
    }
    P2PMessage a = {};
    a.msg_type = MSG_RESPONSE; a.seq_num = q.seq_num; a.signal = q.signal; a.value = val;
    a.data16 = R; a.src_idx = IDX_FPGA_AD; a.dst_idx = q.src_idx;
    esp_err_t e = esp_now_send(mac, (uint8_t *)&a, sizeof a);
    last.valid = true; memcpy(last.mac, mac, 6); last.seq = q.seq_num; last.signal = q.signal; last.reply = a;

    uint32_t rtt = (micros() - t_in) / 1000;
    st.ok++; st.rtt_sum += rtt; if (rtt > st.rtt_max) st.rtt_max = rtt;
    led(LED_OK, st.ok & 1);
    if (e != ESP_OK) { last_err = millis(); led(LED_ERR, true); }
    char in[8] = "    ";
    if (load) snprintf(in, sizeof in, "0x%02X", q.value);
    if (verbose || e != ESP_OK)
        Serial.printf("#%lu %s %-4s %s -> R=%04X (A=%02X D=%02X) reply 0x%02X  %lu ms%s%s\n",
                      (unsigned long)st.req, getSignalName(q.signal), load ? "load" : "read", in,
                      R, R & 0xFF, R >> 8, val, (unsigned long)rtt, tries > 1 ? (String("  (try ") + tries + ")").c_str() : "",
                      e == ESP_OK ? "" : "  ESP-NOW SEND FAILED");
}

void setup()
{
    for (int p : LEDS) { pinMode(p, OUTPUT); led(p, false); }
    Serial.begin(115200);
    uint32_t t0 = millis();
    while (!Serial && millis() - t0 < 2000) delay(10);
    for (int p : LEDS) { led(p, true); delay(100); led(p, false); }
    Serial.println("\n=== esp32_ad_bridge: relay computer A/D registers in the MiniZed FPGA ===");
    Serial.printf("MAC %s   A = R[7:0], D = R[15:8]   keys: v verbose, s stats, d rediscover\n",
                  WiFi.macAddress().c_str());

    WiFi.onEvent(on_wifi);
    WiFi.mode(WIFI_STA);
    WiFi.setSleep(false);                 // keep the radio listening for ESP-NOW
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    WiFi.setTxPower(WIFI_POWER_8_5dBm);   // C3 Super Mini: full power fails to join (reason 2)
    udp.begin(PORT);
    if (esp_now_init() != ESP_OK) Serial.println("ESP-NOW init FAILED");
    esp_now_register_recv_cb(on_recv);
    memset(&st, 0, sizeof st);
}

void loop()
{
    static uint32_t last_find = 0, last_stats = 0;
    uint32_t now = millis();
    led(LED_HB, (now / 500) & 1);
    if (last_err && now - last_err > 500) { led(LED_ERR, false); last_err = 0; }

    while (Serial.available()) {
        switch (Serial.read()) {
        case 'v': verbose = !verbose; Serial.printf("verbose %s\n", verbose ? "on" : "off"); break;
        case 's': last_stats = 0; break;
        case 'd': have_zed = false; break;
        }
    }
    if (WiFi.status() == WL_CONNECTED && !have_zed && now - last_find > 2000) { last_find = now; discover(); }
    if (req_ready) serve();

    if (now - last_stats >= 10000 || last_stats == 0) {
        if (last_stats) {
            Serial.printf("[stats] %lu requests, %lu answered, %lu FAILED (10 tries), %lu repeats re-answered, %lu checks failed, %lu ignored; avg %lu ms, max %lu ms; ch %d\n",
                          (unsigned long)st.req, (unsigned long)st.ok, (unsigned long)st.fpga_lost, (unsigned long)st.dup,
                          (unsigned long)st.check_fail, (unsigned long)st.ignored,
                          st.ok ? (unsigned long)(st.rtt_sum / st.ok) : 0UL, (unsigned long)st.rtt_max, WiFi.channel());
            Serial.print("        tries needed:");
            for (int t = 1; t <= MAX_TRIES; t++) if (st.tries[t]) Serial.printf("  %dx%lu", t, (unsigned long)st.tries[t]);
            Serial.println();
        }
        last_stats = now;
    }
}
