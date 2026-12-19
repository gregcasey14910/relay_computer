// esp32_udp_test - ESP32-C3 on the rev 5 register board writes the MiniZed FPGA register over Wi-Fi.
//
// Every 100 ms it sends one bus operation to the MiniZed (mzreg serve, UDP 5016), waits for the
// reply and checks R and the bus outputs against its own model. First Wi-Fi test before the same
// register is reached over I2C.
//
// The FPGA register is a datapath (FPGA src/reg16_core.v): the ESP32 supplies ABUS in and DBUS in,
// input muxes choose what R loads, and output selectors put R onto ABUS out / DBUS out.
// One select bit per relay-board control line:
//   bit 0 A_2_R   ABUS in -> R          bit 3 R_2_A   R -> ABUS out
//   bit 1 D_2_RL  DBUS in -> R low      bit 4 RL_2_D  R low  -> DBUS out
//   bit 2 D_2_RH  DBUS in -> R high     bit 5 RH_2_D  R high -> DBUS out
// One round, v = A5A5 or 5A5A, w = the other:
//   A_2_R v, D_2_RL w.lo, RH_2_D, RL_2_D, D_2_RH w.hi, R_2_A   -> R = w; next round v = w.
// Every input that is not selected carries a random decoy, so a mux that lets the wrong input
// through is caught.
//
// Request (5 bytes):  seq, selects, ABUS in lo, ABUS in hi, DBUS in        selects 0xFF = read only
// Reply   (10 bytes): seq, R lo, R hi, ID 0xA5, count, status (0 ok, 1 bad selects, 2 FPGA timeout),
//                     ABUS out lo, ABUS out hi, DBUS out, selects
//
// The MiniZed is found by a broadcast read at start-up (and again after 20 misses in a row),
// so its DHCP address does not need to be typed in.
//
// LEDs on the rev 5 board (active high):
//   G5  Wi-Fi connected          G6  flips on every packet sent     G7  flips on every good reply
//   G8  heartbeat, 1 Hz          G9  on = A-bus op, off = D-bus op  G10 error (0.5 s after a miss)
// G8 is also the Super Mini's own blue LED (lit when LOW), so that one shows the opposite.
// G10 also drives the buzzer BUZ1 if it is fitted: set ERROR_ON_G10 to 0 to keep it quiet.
//
// Serial monitor 115200, keys:  v verbose on/off   a ASCII bits   p pause   s stats now
//                               + / - rate         d rediscover   h help
#include <Arduino.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include "secrets.h"

#define ERROR_ON_G10 1

static const uint16_t PORT = 5016;
static const int LED_WIFI = 5, LED_TX = 6, LED_RX = 7, LED_HB = 8, LED_VAL = 9, LED_ERR = 10;
static const int LEDS[] = {LED_WIFI, LED_TX, LED_RX, LED_HB, LED_VAL, LED_ERR};

static WiFiUDP udp;
static IPAddress zed;               // MiniZed, found by discovery
static bool have_zed = false;
static bool verbose = true, ascii = false, paused = false;
static uint32_t period_ms = 100;
static uint8_t seq = 0;
static uint32_t n = 0;              // packet number
static bool flip = false;           // which pattern the round starts from

static uint16_t mr;                 // what R should hold (model)
static int step = 0;                // 0..5 within a round
static bool resync = false;         // after a lost reply the model is unknown: trust the next reply
static uint16_t round_v, round_w;

enum { A_2_R = 1, D_2_RL = 2, D_2_RH = 4, R_2_A = 8, RL_2_D = 16, RH_2_D = 32 };
static const char *SELN[6] = {"A_2_R", "D_2_RL", "D_2_RH", "R_2_A", "RL_2_D", "RH_2_D"};
static const char *SELDESC[6] = {"ABUS in -> R", "DBUS in -> R low", "DBUS in -> R high",
                                 "R -> ABUS out", "R low -> DBUS out", "R high -> DBUS out"};

static const char *selname(uint8_t sel)
{
    static char b[48];
    b[0] = 0;
    for (int i = 0; i < 6; i++)
        if (sel >> i & 1) { if (b[0]) strcat(b, "+"); strcat(b, SELN[i]); }
    return b[0] ? b : "none";
}

// the FPGA datapath, in C: input muxes into R (on the strobe), then output selectors
static uint16_t load(uint16_t r, uint8_t sel, uint16_t a_in, uint8_t d_in)
{
    uint8_t hi = (sel & A_2_R) ? a_in >> 8 : (sel & D_2_RH) ? d_in : r >> 8;
    uint8_t lo = (sel & A_2_R) ? a_in & 0xFF : (sel & D_2_RL) ? d_in : r & 0xFF;
    return (hi << 8) | lo;
}
static uint16_t abus_out(uint16_t r, uint8_t sel) { return (sel & R_2_A) ? r : 0; }
static uint8_t dbus_out(uint16_t r, uint8_t sel)
{
    return ((sel & RL_2_D) ? (r & 0xFF) : 0) | ((sel & RH_2_D) ? (r >> 8) : 0);
}

// statistics, per 10 s window and in total
struct Stats { uint32_t sent, ok, lost, bad, late; uint32_t rtt_min, rtt_max; uint64_t rtt_sum; };
static Stats win, tot;
static uint32_t win_start = 0, last_err = 0, miss_run = 0;

static void stats_clear(Stats &s) { memset(&s, 0, sizeof s); s.rtt_min = UINT32_MAX; }

static const char *bits(uint16_t r)
{
    static char b[80];
    char *p = b;
    for (int i = 15; i >= 0; i--) {
        const char *c = ascii ? (((r >> i) & 1) ? "#" : ".") : (((r >> i) & 1) ? "\u25CF" : "\u25CB");
        while (*c) *p++ = *c++;
        if (i % 4 == 0 && i) *p++ = ' ';
    }
    *p = 0;
    return b;
}

static void led(int pin, bool on)
{
#if !ERROR_ON_G10
    if (pin == LED_ERR) return;
#endif
    digitalWrite(pin, on ? HIGH : LOW);
}

static void help()
{
    Serial.println("keys: v verbose on/off, a ASCII bits, p pause, s stats now, + faster, - slower, d rediscover, h help");
}

static void on_wifi(WiFiEvent_t e, WiFiEventInfo_t info)
{
    switch (e) {
    case ARDUINO_EVENT_WIFI_STA_CONNECTED:
        Serial.printf("[wifi] joined \"%s\", channel %d\n", WIFI_SSID, WiFi.channel());
        break;
    case ARDUINO_EVENT_WIFI_STA_GOT_IP:
        Serial.printf("[wifi] got IP %s  RSSI %d dBm\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
        led(LED_WIFI, true);
        break;
    case ARDUINO_EVENT_WIFI_STA_DISCONNECTED:
        Serial.printf("[wifi] disconnected, reason %d - retrying\n", info.wifi_sta_disconnected.reason);
        led(LED_WIFI, false);
        break;
    default: break;
    }
}

// wait for a reply with the given seq; returns true and fills r[] if it came in time
static bool wait_reply(uint8_t want, uint8_t r[10], uint32_t timeout_ms, IPAddress *from)
{
    uint32_t t0 = millis();
    while (millis() - t0 < timeout_ms) {
        int len = udp.parsePacket();
        if (len >= 10) {
            udp.read(r, 10);
            if (from) *from = udp.remoteIP();
            if (r[0] == want) return true;
            win.late++; tot.late++;
            Serial.printf("      late reply seq=%u (wanted %u) - dropped\n", r[0], want);
        } else if (len > 0) {
            udp.flush();
        }
        delay(1);
    }
    return false;
}

static void discover()
{
    IPAddress ip = WiFi.localIP(), mask = WiFi.subnetMask();
    IPAddress bc(ip[0] | ~mask[0], ip[1] | ~mask[1], ip[2] | ~mask[2], ip[3] | ~mask[3]);
    Serial.printf("[find] broadcasting a read to %s:%u ...\n", bc.toString().c_str(), PORT);
    uint8_t q[5] = {++seq, 0xFF, 0, 0, 0}, r[10];
    udp.beginPacket(bc, PORT); udp.write(q, 5); udp.endPacket();
    IPAddress from;
    if (wait_reply(q[0], r, 500, &from) && r[3] == 0xA5) {
        zed = from; have_zed = true; miss_run = 0; resync = false;
        mr = r[1] | (r[2] << 8);   // start the model from the FPGA
        step = 0;
        Serial.printf("[find] MiniZed answered from %s: R=%04X ID=%02X ops=%u\n",
                      zed.toString().c_str(), mr, r[3], r[4]);
    } else {
        Serial.println("[find] no answer - is 'mzreg serve' running on the MiniZed? retrying in 2 s");
    }
}

static void print_stats(const char *what, const Stats &s)
{
    Serial.printf("[stats %s] %lu sent  %lu ok  %lu lost  %lu bad  %lu late", what,
                  (unsigned long)s.sent, (unsigned long)s.ok, (unsigned long)s.lost,
                  (unsigned long)s.bad, (unsigned long)s.late);
    if (s.ok)
        Serial.printf("  rtt min/avg/max %.1f/%.1f/%.1f ms", s.rtt_min / 1000.0,
                      (double)s.rtt_sum / s.ok / 1000.0, s.rtt_max / 1000.0);
    Serial.printf("  RSSI %d dBm\n", WiFi.RSSI());
}

// the next op of the round: the selects and the inputs it really uses
static uint8_t next_op(uint16_t &a_in, uint8_t &d_in)
{
    if (step == 0) { round_v = flip ? 0x5A5A : 0xA5A5; round_w = ~round_v; flip = !flip; }
    uint8_t sel;
    switch (step) {
    case 0: sel = A_2_R;  a_in = round_v;          break;   // R = v
    case 1: sel = D_2_RL; d_in = round_w & 0xFF;   break;   // R low = w low   -> R mixed
    case 2: sel = RH_2_D;                          break;   // DBUS out = v high
    case 3: sel = RL_2_D;                          break;   // DBUS out = w low
    case 4: sel = D_2_RH; d_in = round_w >> 8;     break;   // R high = w high -> R = w
    default: sel = R_2_A;                          break;   // ABUS out = w
    }
    step = (step + 1) % 6;
    return sel;
}

static void one_op()
{
    // decoys on both inputs; next_op overwrites the one the selects use
    uint16_t a_in = esp_random() & 0xFFFF;
    uint8_t d_in = esp_random() & 0xFF;
    uint8_t sel = next_op(a_in, d_in);
    uint8_t q[5] = {++seq, sel, (uint8_t)(a_in & 0xFF), (uint8_t)(a_in >> 8), d_in}, r[10];
    n++;
    uint16_t want_r = load(mr, sel, a_in, d_in);
    uint16_t want_a = abus_out(want_r, sel);
    uint8_t want_d = dbus_out(want_r, sel);

    uint32_t t0 = micros();
    udp.beginPacket(zed, PORT); udp.write(q, 5); udp.endPacket();
    win.sent++; tot.sent++;
    led(LED_TX, n & 1);
    led(LED_VAL, sel & (A_2_R | R_2_A));

    if (!wait_reply(q[0], r, 80, nullptr)) {
        win.lost++; tot.lost++; miss_run++; last_err = millis(); led(LED_ERR, true);
        Serial.printf("#%04lu %-6s -> no reply (timeout 80 ms)  [%lu in a row]\n",
                      (unsigned long)n, selname(sel), (unsigned long)miss_run);
        if (miss_run >= 20) { Serial.println("[find] 20 misses in a row - looking for the MiniZed again"); have_zed = false; }
        step = 0; resync = true;   // the op may or may not have run: take the next reply as the truth
        return;
    }
    uint32_t rtt = micros() - t0;
    miss_run = 0;
    uint16_t got_r = r[1] | (r[2] << 8), got_a = r[6] | (r[7] << 8);
    uint8_t got_d = r[8];
    bool match = resync || (got_r == want_r && got_a == want_a && got_d == want_d);
    resync = false;
    bool good = (r[5] == 0) && match && (r[3] == 0xA5) && r[9] == sel;
    mr = got_r;      // follow the FPGA, so one bad reply gives one error, not a run of them
    if (good) {
        win.ok++; tot.ok++;
        win.rtt_sum += rtt; tot.rtt_sum += rtt;
        if (rtt < win.rtt_min) win.rtt_min = rtt;
        if (rtt > win.rtt_max) win.rtt_max = rtt;
        if (rtt < tot.rtt_min) tot.rtt_min = rtt;
        if (rtt > tot.rtt_max) tot.rtt_max = rtt;
        led(LED_RX, tot.ok & 1);
    } else {
        win.bad++; tot.bad++; last_err = millis(); led(LED_ERR, true);
    }
    if (verbose || !good) {
        const char *st = r[5] == 1 ? "BAD SEL" : r[5] == 2 ? "FPGA TIMEOUT" : !match ? "MISMATCH" : r[9] != sel ? "WRONG SEL" : "ok";
        int b = 0; while (b < 5 && !(sel >> b & 1)) b++;
        Serial.printf("#%04lu %-6s Ain=%04X Din=%02X -> R=%04X Aout=%04X Dout=%02X  %-8s %5.1f ms  (%s)\n",
                      (unsigned long)n, selname(sel), a_in, d_in, got_r, got_a, got_d, st, rtt / 1000.0, SELDESC[b]);
        if (!match)
            Serial.printf("      expected R=%04X Aout=%04X Dout=%02X\n", want_r, want_a, want_d);
        Serial.printf("      R: %s\n", bits(got_r));
    }
}

void setup()
{
    for (int p : LEDS) { pinMode(p, OUTPUT); digitalWrite(p, LOW); }
    Serial.begin(115200);
    uint32_t t0 = millis();
    while (!Serial && millis() - t0 < 2000) delay(10);
    // LED walk at start-up, so each LED can be seen to work
    for (int p : LEDS) { led(p, true); delay(120); led(p, false); }

    Serial.println();
    Serial.println("=== esp32_udp_test: rev 5 board ESP32-C3 -> MiniZed FPGA register over Wi-Fi ===");
    Serial.printf("MAC %s   6 bus ops (A5A5 / 5A5A) one every %lu ms   UDP port %u\n",
                  WiFi.macAddress().c_str(), (unsigned long)period_ms, PORT);
    Serial.println("LEDs: G5 Wi-Fi, G6 sent, G7 good reply, G8 heartbeat, G9 A-bus select, G10 error");
    help();

    stats_clear(win); stats_clear(tot);
    WiFi.onEvent(on_wifi);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    // C3 Super Mini: at full TX power the authentication often fails (reason 2, AUTH_EXPIRE);
    // 8.5 dBm is the usual cure and is plenty indoors.
    WiFi.setTxPower(WIFI_POWER_8_5dBm);
    Serial.printf("[wifi] joining \"%s\" ...\n", WIFI_SSID);
    udp.begin(PORT);
    win_start = millis();
}

void loop()
{
    static uint32_t next = 0, last_find = 0;
    uint32_t now = millis();

    led(LED_HB, (now / 500) & 1);
    if (last_err && now - last_err > 500) { led(LED_ERR, false); last_err = 0; }

    while (Serial.available()) {
        switch (Serial.read()) {
        case 'v': verbose = !verbose; Serial.printf("verbose %s\n", verbose ? "on" : "off (errors + stats only)"); break;
        case 'a': ascii = !ascii; Serial.printf("bits shown as %s\n", ascii ? "# and ." : "filled / open circles"); break;
        case 'p': paused = !paused; Serial.println(paused ? "paused" : "running"); break;
        case 's': print_stats("now", win); print_stats("total", tot); break;
        case '+': if (period_ms > 10) period_ms /= 2; Serial.printf("every %lu ms\n", (unsigned long)period_ms); break;
        case '-': if (period_ms < 2000) period_ms *= 2; Serial.printf("every %lu ms\n", (unsigned long)period_ms); break;
        case 'd': have_zed = false; break;
        case 'h': case '?': help(); break;
        }
    }

    if (now - win_start >= 10000) {
        print_stats("10 s", win);
        stats_clear(win);
        win_start = now;
    }

    if (WiFi.status() != WL_CONNECTED || paused) return;
    if (!have_zed) {
        if (now - last_find >= 2000) { last_find = now; discover(); }
        return;
    }
    if ((int32_t)(now - next) >= 0) {
        next = now + period_ms;
        one_op();
    }
}
