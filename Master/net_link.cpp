// net_link.cpp - env cyd_wifi: the CYD on the Wi-Fi and on ESP-NOW at the same time, and the memory board in slot 8.
//
// The ESP32 has one radio, on one channel: the router's. net_channel() tells cyd_remote.cpp which one that is; its
// beacon then takes the ESP-NOW boards there. Modem sleep must be off, or ESP-NOW messages are missed.
// After a lost connection only the last channel is searched, so ESP-NOW goes on; every 4th try searches all of them.
//
// LOAD: whatever the PC writes into the CYD's memory (pc_link.cpp) goes on to the memory board, an Arduino UNO Q
// (Memory/rc-memory, TCP 5017, 8-byte P2PMessage), found by its name NET_MEMORY. The bytes are kept in a copy of their
// own (image), so a program that is already running cannot change them on the way. Sent in blocks of 64, every reply is
// checked; at the end the board's Fletcher-16 must equal ours, else everything is sent again, 3 times at most. Not
// connected: the blocks wait. nl = load the CYD's whole memory as it is now.
//
// USING it: at FAST and slower every read and write on the bus is one on the memory board (net_mem_read, net_mem_write),
// waiting for the answer. The CYD keeps a copy, memArray: a byte that comes back different is asked for again, and after
// 3 times the board is out of use. At MAX the program runs from the copy, unless it asked for the boards (FF10 = 1);
// what it writes is marked and sent on at leisure, and at once when the speed goes down. No answer: the program goes on
// with the copy and the board comes back when it has everything. A board that was restarted is EMPTY and stays so, out
// of use, until the next load.
//
// Radio test: reads of the memory board. They are not used by the relay computer. Serial commands (n + Enter):
//   n   show the counters     n0  no reads (at power-up)     n1  20 a second     n2  as fast as they go     nr  counters to 0
//   nc  also check the bytes against the pattern Memory/test_memory.py leaves there (nc again: off)
// The task prints nothing itself: that could end up in the middle of a line for the PC.
#if defined(TARGET_CYD) && defined(WIFI_LINK)

#include <WiFi.h>
#include <esp_wifi.h>
#include <ESPmDNS.h>
#include "definitions.h"
#include "net_link.h"
#include "j_link.h"
#include "cyd_remote.h"
#include "cyd_panel.h"
#include "cyd_update.h"
#include "secrets.h"

#ifndef NET_MEMORY
#define NET_MEMORY "gunoq"
#endif
#define NET_PORT 5017
#define REPLY_MS 1000

struct NetStats { uint32_t reads, failed, wrong, connects, wifi_lost, us_max, slow10, slow50; uint64_t us_sum; };
static volatile uint8_t channel = 0, mode = 0;
static volatile bool check = false, clear = false;
static NetStats st;
static WiFiClient mem;
static IPAddress mem_ip;

#define BLOCK 64
#define BLOCKS (RC_MEM_SIZE / BLOCK)
static uint8_t* image = nullptr;                 // what the memory board should hold
static volatile bool changed[BLOCKS];            // set after the image is written, cleared before it is read
static volatile bool loading = false;
static volatile unsigned long load_ms = 0;       // last byte from the PC
struct LoadResult { volatile bool news; bool good; uint16_t sum, theirs; uint32_t blocks, ms, tries; };
static LoadResult result;

static volatile bool dirty[BLOCKS];              // written by the program in memArray only
static volatile bool linked = false;             // the connection to the memory board stands
static volatile bool loaded = false;             // it holds the last load
static volatile bool faulty = false;             // it gave wrong bytes, or the load failed
static volatile bool restarted = false;          // news: it was restarted and is empty
static volatile uint16_t board_start = 0, loaded_start = 0;
struct UseStats { uint32_t reads, writes, again, wrong, lost, us_max; uint64_t us_sum; };
static UseStats us;
// One bus cycle, from the computer (core 1) to net_task (core 0). what is set last by the one, cleared last by the other.
static struct { volatile uint8_t what, value; volatile uint16_t addr; volatile bool ok; } box;
static TaskHandle_t task = nullptr;

uint8_t net_channel() { return channel; }

void net_load(uint16_t addr, const uint8_t* bytes, uint16_t count) {
  if (!image || !count) return;
  if (bytes) memcpy(image + addr, bytes, count); else memset(image + addr, 0, count);
  for (int b = addr / BLOCK; b <= (addr + count - 1) / BLOCK; b++) changed[b] = true;
  load_ms = millis();
  loading = true;
}

static bool any_dirty() {
  for (int b = 0; b < BLOCKS; b++) if (dirty[b]) return true;
  return false;
}

static uint8_t seq = 0;

// Send n requests together and check that every reply belongs to its request. false: the connection is of no use any more.
static bool exchange(P2PMessage* q, P2PMessage* r, int n) {
  size_t bytes = n * sizeof(P2PMessage), got = 0;
  for (int i = 0; i < n; i++) {
    q[i].msg_type = MSG_REQUEST;
    q[i].seq_num = ++seq;
    q[i].src_idx = MY_DEVICE_IDX;
    q[i].dst_idx = IDX_MEMORY;
  }
  if (mem.write((uint8_t*)q, bytes) != bytes) return false;
  unsigned long t0 = millis();
  while (got < bytes) {
    int k = mem.available() ? mem.read((uint8_t*)r + got, bytes - got) : 0;
    if (k > 0) { got += k; continue; }
    if (millis() - t0 > REPLY_MS || !mem.connected()) return false;
    vTaskDelay(1);
  }
  for (int i = 0; i < n; i++)
    if (r[i].msg_type != MSG_RESPONSE || r[i].seq_num != q[i].seq_num || r[i].signal != q[i].signal) return false;
  return true;
}

static bool load_message(uint8_t what, uint16_t* answer = nullptr) {
  P2PMessage q = {0, 0, MEM_LOAD, what, RC_MEM_SIZE, 0, 0}, r;
  if (!exchange(&q, &r, 1) || r.value != what) return false;
  if (answer) *answer = r.data16;
  return true;
}

static bool send_block(int b, const uint8_t* from) {
  static P2PMessage q[BLOCK], r[BLOCK];
  for (int i = 0; i < BLOCK; i++) {
    q[i].signal = MEW;
    q[i].data16 = b * BLOCK + i;
    q[i].value = from[b * BLOCK + i];
  }
  if (!exchange(q, r, BLOCK)) return false;
  for (int i = 0; i < BLOCK; i++) if (r[i].value != q[i].value || r[i].data16 != q[i].data16) return false;
  return true;
}

static uint16_t image_sum() {                    // Fletcher-16, as in pc_link.cpp
  uint32_t a = 0, b = 0;
  for (int i = 0; i < RC_MEM_SIZE; i++) { a = (a + image[i]) % 255; b = (b + a) % 255; }
  return b << 8 | a;
}

// Everything that waits, then the check. false: connection lost, what was not confirmed still waits.
static bool do_load() {
  static bool begun = false;
  static uint32_t blocks = 0, tries = 0;
  static unsigned long t0 = 0;
  if (!begun) {
    if (!load_message(LOAD_BEGIN)) return false;
    begun = true;
    blocks = 0;
    if (!tries) t0 = millis();
  }
  for (int b = 0; b < BLOCKS; b++) {
    if (!changed[b]) continue;
    changed[b] = false;
    if (!send_block(b, image)) { changed[b] = true; begun = false; return false; }
    blocks++;
  }
  if (millis() - load_ms < 300) return true;     // the PC may not be finished
  uint16_t sum = image_sum(), theirs = 0;
  for (int b = 0; b < BLOCKS; b++) if (changed[b]) return true;
  begun = false;
  if (!load_message(LOAD_SUM, &theirs)) { changed[0] = true; return false; }
  bool good = sum == theirs;
  if (!load_message(good ? LOAD_GOOD : LOAD_BAD)) { changed[0] = true; return false; }
  tries++;
  if (!good && tries < 3) { for (int b = 0; b < BLOCKS; b++) changed[b] = true; return true; }
  result.good = good; result.sum = sum; result.theirs = theirs;
  result.blocks = blocks; result.ms = millis() - t0; result.tries = tries;
  result.news = true;
  tries = 0;
  loaded = good;
  faulty = !good;
  loaded_start = board_start;
  loading = false;
  for (int b = 0; b < BLOCKS; b++) if (changed[b]) loading = true;     // written in this very moment
  return true;
}

// ---------------------------------------------------------------- the memory board in use
static bool cycle(uint8_t what, uint16_t addr, uint8_t& value) {
  if (box.what || !linked) return false;
  int64_t t0 = esp_timer_get_time();
  box.addr = addr;
  box.value = value;
  __sync_synchronize();
  box.what = what;
  xTaskNotifyGive(task);
  unsigned long ms = millis();
  while (box.what) {
    if (millis() - ms > 4000) return false;      // must not happen: net_task gives up after 1 s
    panel_wait();
    if (box.what) delay(1);
  }
  __sync_synchronize();
  if (!box.ok) return false;
  value = box.value;
  uint32_t t = esp_timer_get_time() - t0;
  us.us_sum += t;
  if (t > us.us_max) us.us_max = t;
  return true;
}

static void out_of_use(const char* why) {
  if (is_t(em_Mem)) return;
  emulate_type |= 1 << (em_Mem - 1);
  if (why) Serial.printf("[mem] %s: the program goes on with the CYD's copy\n", why);
}

static bool checked(uint8_t what, uint16_t addr, uint8_t want) {
  for (int i = 0; i < 3; i++) {
    uint8_t v = want;
    if (!cycle(what, addr, v)) { us.lost++; out_of_use("no answer from the memory board"); return false; }
    if (v == want) { if (i) us.again++; return true; }
    us.wrong++;
    Serial.printf("[mem] %s %04X: %02X, should be %02X\n", what == MER ? "read" : "write", addr, v, want);
  }
  faulty = true;
  loaded = false;
  out_of_use("the memory board gives wrong bytes");
  return false;
}

bool net_mem_read(uint16_t addr, uint8_t& value) { us.reads++; return checked(MER, addr, value); }
bool net_mem_write(uint16_t addr, uint8_t value) { us.writes++; return checked(MEW, addr, value); }
void net_mem_changed(uint16_t addr) { dirty[addr / BLOCK] = true; }
void net_mem_off() { out_of_use(nullptr); }
bool net_mem_good() { return linked && loaded && !loading; }

const char* net_mem_text() {
  if (!linked) return "no answer";
  if (loading) return "loading";
  if (faulty) return "BAD";
  if (!loaded) return "EMPTY";
  if (!is_t(em_Mem)) return "IN USE";
  return boards_rest() ? "in CYD" : "...";
}

void net_service() {
  j_service();
  if (restarted) {
    restarted = false;
    Serial.println("[mem] the memory board was restarted and is EMPTY: load the program again to use it");
  }
  bool ready = net_mem_good() && !box.what;
  if (!is_t(em_Mem)) {
    if (!ready) out_of_use(loading ? "a new load" : "memory board lost");
    else if (boards_rest()) out_of_use(nullptr);
  } else if (SLOT_CARD(8) && ready && !boards_rest() && !any_dirty()) {
    emulate_type &= ~(1 << (em_Mem - 1));
    Serial.println("[mem] the memory board is IN USE");
  }
  if (!result.news) return;
  Serial.printf("[mem] program %s the UNO Q: %u bytes, %u blocks sent, %.1f s, sum %04X, there %04X, tries %u\n",
                result.good ? "LOADED into" : "NOT loaded into", RC_MEM_SIZE, result.blocks, result.ms / 1000.0,
                result.sum, result.theirs, result.tries);
  result.news = false;
}

static bool read_byte(uint16_t addr, uint8_t& value) {
  P2PMessage q, r;
  memset(&q, 0, sizeof(q));
  q.signal = MER;
  q.data16 = addr;
  if (!exchange(&q, &r, 1)) return false;
  value = r.value;
  return r.data16 == addr;
}

// Which start of the board is this? Another one than at the last load: it is empty.
static bool say_hello() {
  uint16_t start = 0;
  if (!load_message(LOAD_WHO, &start)) return false;
  board_start = start;
  if (loaded && start != loaded_start) {
    loaded = false;
    for (int b = 0; b < BLOCKS; b++) dirty[b] = false;
    restarted = true;
  }
  linked = true;
  return true;
}

static bool carry_out_cycle() {
  P2PMessage q, r;
  memset(&q, 0, sizeof(q));
  q.signal = box.what;
  q.data16 = box.addr;
  q.value = box.value;
  bool ok = exchange(&q, &r, 1) && r.data16 == box.addr;
  if (ok) box.value = r.value;
  box.ok = ok;
  __sync_synchronize();
  box.what = 0;
  return ok;
}

static void lose_board() {
  linked = false;
  mem.stop();
}

static void net_task(void*) {
  bool was = false, named = false;
  int attempt = 0;
  unsigned long tried = 0, heard = 0, sent = 0;
  WiFi.persistent(false);
  WiFi.setAutoReconnect(false);
  for (;;) {
    if (clear) { memset(&st, 0, sizeof(st)); clear = false; }
    if (linked && !mem.connected()) lose_board();
    if (WiFi.status() != WL_CONNECTED) linked = false;
    if (box.what && !linked) { box.ok = false; __sync_synchronize(); box.what = 0; }
    if (WiFi.status() != WL_CONNECTED) {
      if (was) { st.wifi_lost++; was = false; attempt = 0; tried = 0; lose_board(); }
      if (tried == 0 || millis() - tried > 10000) {
        tried = millis();
        uint8_t only = (channel && ++attempt % 4) ? channel : 0;
        WiFi.begin(WIFI_SSID, WIFI_PASS, only);
        WiFi.setSleep(false);
      }
      vTaskDelay(pdMS_TO_TICKS(50));
      continue;
    }
    if (!was) { was = true; WiFi.setSleep(false); esp_wifi_set_ps(WIFI_PS_NONE); channel = WiFi.channel(); }
    if (!box.what) update_poll();
    if (!linked) {
      if (!named) named = MDNS.begin("etc9000");
      if (mem_ip == IPAddress()) mem_ip = MDNS.queryHost(NET_MEMORY, 2000);
      if (mem_ip == IPAddress() || !mem.connect(mem_ip, NET_PORT, 2000)) {
        mem_ip = IPAddress();                  // the address may have changed: ask for it again
        st.failed++;
        vTaskDelay(pdMS_TO_TICKS(2000));
        continue;
      }
      mem.setNoDelay(true);
      st.connects++;
      if (!say_hello()) { st.failed++; lose_board(); vTaskDelay(pdMS_TO_TICKS(500)); continue; }
      heard = millis();
    }
    if (box.what) {
      if (carry_out_cycle()) heard = millis(); else { st.failed++; lose_board(); }
      continue;
    }
    if (loading) {
      if (do_load()) heard = millis(); else { st.failed++; lose_board(); }
      vTaskDelay(pdMS_TO_TICKS(5));
      continue;
    }
    if (loaded && millis() - sent >= (boards_rest() ? 100 : 0)) {      // at MAX slowly: the computer must not feel it
      int b = 0;
      while (b < BLOCKS && !dirty[b]) b++;
      if (b < BLOCKS) {
        dirty[b] = false;
        if (send_block(b, memArray)) { heard = sent = millis(); }
        else { dirty[b] = true; st.failed++; lose_board(); }
        continue;
      }
    }
    if (mode == 0) {
      if (millis() - heard > 3000) {                                   // still there?
        if (load_message(LOAD_WHO)) heard = millis(); else { st.failed++; lose_board(); }
      }
      ulTaskNotifyTake(pdTRUE, pdMS_TO_TICKS(10));
      continue;
    }
    uint16_t addr = esp_random() % 0xFF00;
    uint8_t value = 0;
    int64_t t0 = esp_timer_get_time();
    if (read_byte(addr, value)) {
      uint32_t us = esp_timer_get_time() - t0;
      st.reads++;
      st.us_sum += us;
      if (us > st.us_max) st.us_max = us;
      if (us > 10000) st.slow10++;
      if (us > 50000) st.slow50++;
      if (check && value != (uint8_t)~(uint8_t)(addr * 167 + (addr >> 8) * 59 + 13)) st.wrong++;
    } else {
      st.failed++;
      lose_board();                            // out of step: start again with a new connection
    }
    if (mode == 1) vTaskDelay(pdMS_TO_TICKS(50));
  }
}

void net_begin() {
  static bool started = false;
  if (!image) image = (uint8_t*)calloc(RC_MEM_SIZE, 1);
  if (!started) started = xTaskCreatePinnedToCore(net_task, "net", 8192, NULL, 1, &task, 0) == pdPASS;
}

void net_command(const char* args) {
  if (*args >= '0' && *args <= '2') mode = *args - '0';
  if (*args == 'r') { clear = true; memset(&us, 0, sizeof(us)); }
  if (*args == 'c') check = !check;
  if (*args == 'l') net_load(0, memArray, RC_MEM_SIZE);
  NetStats s = st;
  wifi_ps_type_t ps = WIFI_PS_NONE;
  esp_wifi_get_ps(&ps);
  Serial.printf("[net] Wi-Fi %s, channel %u, signal %d dBm, lost %u times, power saving %s; memory %s, reads mode %u, check %s\n",
                WiFi.status() == WL_CONNECTED ? "joined" : "NOT joined", channel, WiFi.RSSI(), s.wifi_lost,
                ps == WIFI_PS_NONE ? "off" : "ON",
                mem_ip.toString().c_str(), mode, check ? "on" : "off");
  Serial.printf("[net] reads %u, failed %u, wrong %u, connects %u; average %.2f ms, worst %.1f ms, over 10 ms %u, over 50 ms %u; "
                "free heap %u, lowest %u\n", s.reads, s.failed, s.wrong, s.connects,
                s.reads ? s.us_sum / 1000.0 / s.reads : 0.0, s.us_max / 1000.0, s.slow10, s.slow50, ESP.getFreeHeap(),
                ESP.getMinFreeHeap());
  uint32_t n = us.reads + us.writes;
  Serial.printf("[mem] board %s; bus cycles: reads %u, writes %u, again %u, wrong %u, lost %u; average %.2f ms, worst %.1f ms\n",
                net_mem_text(), us.reads, us.writes, us.again, us.wrong, us.lost, n ? us.us_sum / 1000.0 / n : 0.0,
                us.us_max / 1000.0);
  j_print(*args == 'r');
}

#endif
