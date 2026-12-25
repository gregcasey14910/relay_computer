// cyd_mirror.cpp - The picture on the CYD, sent to the PC in tiles (see cyd_mirror.h)
//
// One message: V, and base64 of one or more tiles. A tile: number (2 bytes, row by row, 15 in a row), then
//   0, count, colour              this many tiles in a row are all one colour
//   n = 2..16, n colours, pixels  1, 2 or 4 bits a pixel, first pixel in the high bits
// Colours are RGB565, high byte first.

#ifdef TARGET_CYD

#include "cyd_mirror.h"
#include "definitions.h"

#define PW 240
#define PH 320
#define TILE_W 16
#define TILE_H 8
#define ACROSS (PW / TILE_W)
#define DOWN (PH / TILE_H)
#define TILES (ACROSS * DOWN)
#define KEEP_FREE 75000                // heap the Wi-Fi and the weather request need
#define MAX_BYTES 114                  // in one message: 152 characters of base64

static uint8_t* rows[DOWN] = {0};      // the copy: colour numbers, 8 lines in each piece
static bool on = false;
static uint16_t colours[256];
static int colour_count = 0;
static uint8_t dirty[TILES];
static bool any_dirty = false;
static uint32_t sent[TILES];           // hash of what the PC has; 0 = nothing yet

static uint8_t colour_number(uint16_t c) {
  static uint8_t last = 0;
  if (last < colour_count && colours[last] == c) return last;
  for (int i = 0; i < colour_count; i++) if (colours[i] == c) return last = i;
  if (colour_count == 256) return 0;
  colours[colour_count] = c;
  return last = colour_count++;
}

static void copy_rect(int x, int y, int w, int h, uint16_t c) {
  if (!on) return;
  if (w < 0) { x += w + 1; w = -w; }   // as Adafruit_SPITFT does
  if (h < 0) { y += h + 1; h = -h; }
  int x2 = min(x + w, PW), y2 = min(y + h, PH);
  x = max(x, 0);
  y = max(y, 0);
  if (x >= x2 || y >= y2) return;
  uint8_t n = colour_number(c);
  any_dirty = true;
  for (int j = y; j < y2; j++) memset(rows[j / TILE_H] + (j % TILE_H) * PW + x, n, x2 - x);
  for (int r = y / TILE_H; r <= (y2 - 1) / TILE_H; r++)
    for (int t = x / TILE_W; t <= (x2 - 1) / TILE_W; t++) dirty[r * ACROSS + t] = 1;
}

typedef Adafruit_ILI9341 Real;
void MirrorDisplay::drawPixel(int16_t x, int16_t y, uint16_t c) { Real::drawPixel(x, y, c); copy_rect(x, y, 1, 1, c); }
void MirrorDisplay::writePixel(int16_t x, int16_t y, uint16_t c) { Real::writePixel(x, y, c); copy_rect(x, y, 1, 1, c); }
void MirrorDisplay::fillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t c) { Real::fillRect(x, y, w, h, c); copy_rect(x, y, w, h, c); }
void MirrorDisplay::writeFillRect(int16_t x, int16_t y, int16_t w, int16_t h, uint16_t c) { Real::writeFillRect(x, y, w, h, c); copy_rect(x, y, w, h, c); }
void MirrorDisplay::drawFastHLine(int16_t x, int16_t y, int16_t w, uint16_t c) { Real::drawFastHLine(x, y, w, c); copy_rect(x, y, w, 1, c); }
void MirrorDisplay::drawFastVLine(int16_t x, int16_t y, int16_t h, uint16_t c) { Real::drawFastVLine(x, y, h, c); copy_rect(x, y, 1, h, c); }
void MirrorDisplay::writeFastHLine(int16_t x, int16_t y, int16_t w, uint16_t c) { Real::writeFastHLine(x, y, w, c); copy_rect(x, y, w, 1, c); }
void MirrorDisplay::writeFastVLine(int16_t x, int16_t y, int16_t h, uint16_t c) { Real::writeFastVLine(x, y, h, c); copy_rect(x, y, 1, h, c); }

void mirror_stop() {
  on = false;
  for (auto& r : rows) { free(r); r = NULL; }
}

bool mirror_start() {
  if (!on) {
    if (ESP.getFreeHeap() < PW * PH + KEEP_FREE) return false;
    for (auto& r : rows) {
      r = (uint8_t*)calloc(PW, TILE_H);
      if (!r) { mirror_stop(); return false; }
    }
    colour_count = 0;
    colour_number(0);                  // black, as the empty copy
    on = true;
  }
  memset(sent, 0, sizeof(sent));
  memset(dirty, 1, sizeof(dirty));
  any_dirty = true;
  return true;
}

// The colours of a tile; 1 = one colour only. More than 16 do not happen on these screens.
static int tile_colours(int t, uint8_t* list, uint32_t* hash) {
  const uint8_t* p = rows[t / ACROSS] + (t % ACROSS) * TILE_W;
  uint32_t h = 2166136261u;
  int n = 0;
  for (int y = 0; y < TILE_H; y++, p += PW)
    for (int x = 0; x < TILE_W; x++) {
      h = (h ^ p[x]) * 16777619u;
      if (n && list[n - 1] == p[x]) continue;
      int i = 0;
      while (i < n && list[i] != p[x]) i++;
      if (i == n && n < 16) list[n++] = p[x];
    }
  *hash = h | 1;
  return n;
}

void mirror_service(void (*send)(const char* body)) {
  static int next = 0;
  if (!on || !any_dirty) return;
  uint8_t out[MAX_BYTES];
  int len = 0, looked = 0, last_solid = -2, solid_at = 0;
  auto put16 = [&](uint16_t v) { out[len++] = v >> 8; out[len++] = v; };
  while (looked < TILES) {
    int t = next;
    if (dirty[t]) {
      uint8_t list[16];
      uint32_t h;
      int n = tile_colours(t, list, &h);
      if (h != sent[t]) {
        int bits = n <= 2 ? 1 : n <= 4 ? 2 : 4;
        int need = n == 1 ? 6 : 3 + 2 * n + TILE_W * TILE_H * bits / 8;
        bool longer = n == 1 && last_solid == t - 1 && len && out[len - 2] == colours[list[0]] >> 8 &&
                      out[len - 1] == (colours[list[0]] & 0xFF) && out[solid_at] < 255;
        if (!longer && len + need > MAX_BYTES) break;     // it comes first next time
        if (longer) {
          out[solid_at]++;
          last_solid = t;
        } else {
          put16(t);
          out[len++] = n == 1 ? 0 : n;
          if (n == 1) { solid_at = len; out[len++] = 1; last_solid = t; }
          for (int i = 0; i < n; i++) put16(colours[list[i]]);
          if (n > 1) {
            last_solid = -2;
            const uint8_t* p = rows[t / ACROSS] + (t % ACROSS) * TILE_W;
            uint8_t acc = 0;
            int have = 0;
            for (int y = 0; y < TILE_H; y++, p += PW)
              for (int x = 0; x < TILE_W; x++) {
                int i = 0;
                while (i < n - 1 && list[i] != p[x]) i++;
                acc = acc << bits | i;
                if ((have += bits) == 8) { out[len++] = acc; have = 0; }
              }
          }
        }
        sent[t] = h;
      }
      dirty[t] = 0;
    }
    next = (next + 1) % TILES;
    looked++;
  }
  if (looked == TILES) any_dirty = false;
  if (!len) return;
  static const char b64[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  char body[4 + MAX_BYTES / 3 * 4 + 5];
  int k = 0;
  body[k++] = 'V';
  body[k++] = ',';
  for (int i = 0; i < len; i += 3) {
    uint32_t v = out[i] << 16 | (i + 1 < len ? out[i + 1] << 8 : 0) | (i + 2 < len ? out[i + 2] : 0);
    body[k++] = b64[v >> 18];
    body[k++] = b64[v >> 12 & 63];
    body[k++] = i + 1 < len ? b64[v >> 6 & 63] : '=';
    body[k++] = i + 2 < len ? b64[v & 63] : '=';
  }
  body[k] = 0;
  send(body);
}

#endif // TARGET_CYD
