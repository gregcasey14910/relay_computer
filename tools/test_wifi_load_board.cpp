// A make-believe board for test_wifi_load.py: the real common/wifi_update_core.h with a file as flash memory.
// test_board <name> <port> <chip> <id file> <flash file> <running 0/1> <starts 0/1> [<id file of the card>]
#define _CRT_RAND_S
#include <winsock2.h>
#include <ws2tcpip.h>
#include <stdlib.h>
#include <string>
#include <vector>
#include "../common/wifi_update_core.h"
#include "../common/update_key.h"

struct Sha {                                        // FIPS 180-4, only for this test
  uint32_t h[8]; std::vector<uint8_t> d;
  void begin() { d.clear(); }
  void add(const uint8_t* b, size_t n) { d.insert(d.end(), b, b + n); }
  void end(uint8_t* out) {
    static uint32_t k[64]; static bool ready = false;
    static uint32_t h0[8];
    if (!ready) {                                   // the constants: fractions of the roots of the first primes
      int n = 0;
      for (int p = 2; n < 64; p++) {
        bool prime = true;
        for (int q = 2; q * q <= p; q++) if (p % q == 0) prime = false;
        if (!prime) continue;
        auto root = [&](int e) {                    // floor(2^32 * p^(1/e)) by bisection in 128 bits
          unsigned __int128 lo = 0, hi = (unsigned __int128)1 << 36;
          while (hi - lo > 1) {
            unsigned __int128 m = (lo + hi) / 2;
            bool small = e == 2 ? m * m <= ((unsigned __int128)p << 64) : m * m * m <= ((unsigned __int128)p << 96);
            (small ? lo : hi) = m;
          }
          return (uint32_t)lo;
        };
        k[n] = root(3);
        if (n < 8) h0[n] = root(2);
        n++;
      }
      ready = true;
    }
    memcpy(h, h0, 32);
    uint64_t bits = d.size() * 8ull;
    d.push_back(0x80);
    while (d.size() % 64 != 56) d.push_back(0);
    for (int i = 7; i >= 0; i--) d.push_back(bits >> (8 * i));
    auto r = [](uint32_t x, int n) { return x >> n | x << (32 - n); };
    for (size_t o = 0; o < d.size(); o += 64) {
      uint32_t w[64], v[8];
      for (int i = 0; i < 16; i++) w[i] = d[o + 4 * i] << 24 | d[o + 4 * i + 1] << 16 | d[o + 4 * i + 2] << 8 | d[o + 4 * i + 3];
      for (int i = 16; i < 64; i++)
        w[i] = w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >> 3) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >> 10);
      memcpy(v, h, 32);
      for (int i = 0; i < 64; i++) {
        uint32_t a = v[7] + (r(v[4], 6) ^ r(v[4], 11) ^ r(v[4], 25)) + ((v[4] & v[5]) ^ (~v[4] & v[6])) + k[i] + w[i];
        uint32_t b = (r(v[0], 2) ^ r(v[0], 13) ^ r(v[0], 22)) + ((v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]));
        memmove(v + 1, v, 28);
        v[4] += a; v[0] = a + b;
      }
      for (int i = 0; i < 8; i++) h[i] += v[i];
    }
    for (int i = 0; i < 32; i++) out[i] = h[i / 4] >> (24 - 8 * (i % 4));
  }
};

struct PcConn {
  SOCKET s;
  int read(uint8_t* b, int max, uint32_t ms) {
    DWORD t = ms;
    setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, (char*)&t, sizeof t);
    int n = recv(s, (char*)b, max, 0);
    return n > 0 ? n : n < 0 && WSAGetLastError() == WSAETIMEDOUT ? 0 : -1;
  }
  void print(const char* t) { send(s, t, (int)strlen(t), 0); }
};
struct PcFlash {
  std::vector<uint8_t> d; uint32_t size = 0; int aborted = 0; bool good = false;
  bool begin(uint32_t n) { size = n; d.clear(); return true; }
  bool write(uint8_t* b, int n) { d.insert(d.end(), b, b + n); return true; }
  bool end() { return good = d.size() == size; }
  void abort() { aborted++; }
};
struct PcCrypto {
  Sha sha;
  void random(uint8_t* b, int n) { for (int i = 0; i < n; i++) { unsigned r; rand_s(&r); b[i] = r; } }
  void hmac(const char* t, uint8_t* out) {
    uint8_t k[64] = {}, p[64], in[32];
    memcpy(k, UPDATE_KEY, strlen(UPDATE_KEY));      // up to 64 characters
    Sha s;
    for (int i = 0; i < 64; i++) p[i] = k[i] ^ 0x36;
    s.begin(); s.add(p, 64); s.add((const uint8_t*)t, strlen(t)); s.end(in);
    for (int i = 0; i < 64; i++) p[i] = k[i] ^ 0x5c;
    s.begin(); s.add(p, 64); s.add(in, 32); s.end(out);
  }
  void sha_begin() { sha.begin(); }
  void sha_add(const uint8_t* b, int n) { sha.add(b, n); }
  void sha_end(uint8_t* out) { sha.end(out); }
};

static std::string text_of(const char* file) {
  char b[64] = ""; FILE* f = fopen(file, "rb");
  if (f) { size_t n = fread(b, 1, 63, f); b[n] = 0; fclose(f); }
  return b;
}
struct PcHost {
  bool run; const char* card_id;
  bool running() { return run; }
  bool card(int slot, bool, char* out, int size) {
    if (!card_id) { snprintf(out, size, "this is not the CYD"); return false; }
    if (slot != 3) { snprintf(out, size, "no relay board in slot %d", slot); return false; }
    snprintf(out, size, "rc-bd46d4 %.4s relays off", text_of(card_id).c_str());
    return true;
  }
  void progress(uint32_t, uint32_t) {}
};

int main(int n, char** a) {
  static_assert(sizeof(UPDATE_KEY) - 1 <= 64, "key too long for this test");
  WSADATA w; WSAStartup(0x202, &w);
  SOCKET l = socket(AF_INET, SOCK_STREAM, 0);
  sockaddr_in at = {}; at.sin_family = AF_INET; at.sin_port = htons(atoi(a[2])); at.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
  if (bind(l, (sockaddr*)&at, sizeof at) || listen(l, 4)) return 1;
  PcHost host = {atoi(a[6]) != 0, n > 8 ? a[8] : nullptr};
  for (;;) {
    PcConn c = {accept(l, nullptr, nullptr)};
    std::string id = text_of(a[4]);
    PcFlash flash; PcCrypto crypto;
    UpdateInfo me = {a[1], id.c_str(), atoi(a[3]), 1310720, "app0"};
    if (update_session(c, flash, crypto, host, me) && flash.good) {
      FILE* f = fopen(a[5], "wb"); fwrite(flash.d.data(), 1, flash.d.size(), f); fclose(f);
      if (atoi(a[7])) { char h[17]; to_hex(flash.d.data() + 0xB0, 8, h); f = fopen(a[4], "wb"); fputs(h, f); fclose(f); }
    }
    shutdown(c.s, SD_SEND);
    closesocket(c.s);
  }
}
