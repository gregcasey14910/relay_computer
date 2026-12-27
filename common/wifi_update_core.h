// wifi_update_core.h - loading a new program over Wi-Fi: the conversation with the PC (tools/wifi_load.py), no hardware.
// Used by the CYD and by the relay boards (wifi_update.h) and, on the PC, by tools/test_wifi_load.py.
//
// The PC connects to TCP port 5019. One command per connection. All lines end with \n:
//   board:  RCUPDATE1 <name> <program id> <chip> <max bytes> <nonce>
//   PC:     <HMAC-SHA256(key, nonce + " " + command), hex> <command>
//   board:  OK ... or ERR <why>
// Commands:
//   HELLO                            nothing; shows that the key is right
//   LOAD <chip> <bytes> <sha256>     after "OK" the PC sends the bytes, the board answers DONE and restarts.
//   LOADRUN ...                      the same, also while a program is running
//   CARD <slot>                      CYD only: send the card in this slot into its update mode -> OK <its name>
//   SLOT <slot>                      CYD only: how is that card -> OK <its name> <program id> <state>
// The key signs the size and the sha256, so nothing else can be loaded. The nonce is new for every connection. Nothing is
// secret on the way: the program itself is sent in the clear.
#pragma once
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define UPDATE_PORT 5019

struct UpdateInfo {
  const char* name;       // host name on the network
  const char* id;         // which program runs: first 16 hex digits of its ELF sha256
  int chip;               // as in the header of a program file: 0 = ESP32, 5 = ESP32-C3
  uint32_t max_bytes;     // room for a program
  const char* area;       // the program area it runs from: app0 or app1; a load goes to the other one
};

inline void to_hex(const uint8_t* b, int n, char* out) {
  for (int i = 0; i < n; i++) snprintf(out + 2 * i, 3, "%02x", b[i]);
}

inline bool same_text(const char* a, const char* b, int n) {     // takes the same time wherever they differ
  uint8_t d = 0;
  for (int i = 0; i < n; i++) d |= a[i] ^ b[i];
  return d == 0;
}

// Conn:   int read(uint8_t*, int max, uint32_t ms)   bytes, 0 = nothing came in time, -1 = closed;   void print(const char*)
// Flash:  bool begin(uint32_t bytes);  bool write(uint8_t*, int);  bool end();  void abort()
// Crypto: void random(uint8_t*, int);  void hmac(const char* text, uint8_t out[32]);
//         void sha_begin();  void sha_add(const uint8_t*, int);  void sha_end(uint8_t out[32])
// Host:   bool running();                              a program is running
//         bool card(int slot, bool go, char* out, int size)   CYD; false = out says why not
//         void progress(uint32_t done, uint32_t all)
// Returns true when a new program is in place: restart.
template <class Conn, class Flash, class Crypto, class Host>
bool update_session(Conn& c, Flash& f, Crypto& y, Host& h, const UpdateInfo& me) {
  static uint8_t buf[1024];
  char line[300], nonce[33], mac[65];
  uint8_t raw[32];
  y.random(raw, 16);
  to_hex(raw, 16, nonce);
  snprintf(line, sizeof(line), "RCUPDATE1 %s %s %d %u %s\n", me.name, me.id, me.chip, (unsigned)me.max_bytes, nonce);
  c.print(line);

  int n = 0;
  for (;;) {                                       // one line, byte by byte: the program follows it
    uint8_t b;
    if (c.read(&b, 1, 5000) != 1) return false;
    if (b == '\n') break;
    if (n >= (int)sizeof(line) - 1) { c.print("ERR line too long\n"); return false; }
    line[n++] = b;
  }
  line[n] = 0;
  if (n && line[n - 1] == '\r') line[--n] = 0;
  if (n < 66 || line[64] != ' ') { c.print("ERR not understood\n"); return false; }
  char text[340];
  const char* cmd = line + 65;
  snprintf(text, sizeof(text), "%s %s", nonce, cmd);
  y.hmac(text, raw);
  to_hex(raw, 32, mac);
  if (!same_text(mac, line, 64)) { c.print("ERR wrong key\n"); return false; }

  if (!strcmp(cmd, "HELLO")) { 
    snprintf(line, sizeof(line), "OK %s, runs from %s\n", h.running() ? "running" : "ready", me.area);
    c.print(line);
    return false;
  }

  int slot;
  bool go = sscanf(cmd, "CARD %d", &slot) == 1;
  if (go || sscanf(cmd, "SLOT %d", &slot) == 1) {
    char out[100], reply[120];
    bool ok = h.card(slot, go, out, sizeof(out));
    snprintf(reply, sizeof(reply), "%s %s\n", ok ? "OK" : "ERR", out);
    c.print(reply);
    return false;
  }

  int chip;
  unsigned bytes;
  char want[65] = "";
  bool anyway = sscanf(cmd, "LOADRUN %d %u %64s", &chip, &bytes, want) == 3;
  if (!anyway && sscanf(cmd, "LOAD %d %u %64s", &chip, &bytes, want) != 3) { c.print("ERR unknown command\n"); return false; }
  if (strlen(want) != 64) { c.print("ERR no sha256\n"); return false; }
  if (chip != me.chip) { c.print("ERR program for another chip\n"); return false; }
  if (bytes < 1024 || bytes > me.max_bytes) { c.print("ERR program too big or too small\n"); return false; }
  if (!anyway && h.running()) { c.print("ERR a program is running: stop it first\n"); return false; }
  if (!f.begin(bytes)) { c.print("ERR no room for it\n"); return false; }
  c.print("OK send\n");

  y.sha_begin();
  uint32_t got = 0;
  const char* why = nullptr;
  while (got < bytes && !why) {
    int k = 0;                                     // whole blocks, so that the first one has the complete header
    int block = bytes - got < sizeof(buf) ? bytes - got : sizeof(buf);
    while (k < block) {
      int r = c.read(buf + k, block - k, 10000);
      if (r <= 0) { why = "the connection broke off"; break; }
      k += r;
    }
    if (why) break;
    if (got == 0 && (buf[0] != 0xE9 || (buf[12] | buf[13] << 8) != me.chip)) { why = "not a program for this chip"; break; }
    y.sha_add(buf, k);
    if (!f.write(buf, k)) { why = "writing to the flash failed"; break; }
    got += k;
    h.progress(got, bytes);
  }
  if (!why) {
    y.sha_end(raw);
    to_hex(raw, 32, mac);
    if (!same_text(mac, want, 64)) why = "bytes damaged on the way";
    else if (!f.end()) why = "the flash does not accept it";
  }
  if (why) {
    f.abort();
    snprintf(line, sizeof(line), "ERR %s\n", why);
    c.print(line);
    return false;
  }
  c.print("DONE\n");
  return true;
}
