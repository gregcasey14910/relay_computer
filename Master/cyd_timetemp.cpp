// cyd_timetemp.cpp - RC/TT selector (button 7): the Time and Temp screen
//
//   top left: clock face      right: thermometer      bottom left: this month, today highlighted
//   bottom:   the same in text
//
// Time and date: NTP. Temperature: api.open-meteo.com (no account), every 10 minutes.
// The network runs in its own task, so the buttons stay quick. Wi-Fi is only on while TT is showing.
// Wi-Fi login: secrets.h (the FPGA bridge's); place and time zone: tt_config.h. Neither is in git.

#ifdef TARGET_CYD

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <time.h>
#include "cyd_timetemp.h"
#include "definitions.h"
#include "display.h"
#include "cyd_remote.h"
#include "cyd_config.h"
#include "cyd_detail.h"
#if __has_include("secrets.h") && __has_include("tt_config.h")
#include "secrets.h"
#include "tt_config.h"
#else
#warning "secrets.h or tt_config.h missing: the TT screen will have no internet"
#define WIFI_SSID ""
#define WIFI_PASS ""
#define TT_LAT "0"
#define TT_LON "0"
#define TT_TZ  "UTC0"
#endif

#define WEATHER_EVERY_MS 600000UL
#define WEATHER_RETRY_MS 30000UL
#define WEATHER_OLD_MS   1800000UL

#define BG    ILI9341_BLACK
#define FACE  0x0129                // dark blue
#define DIM   ILI9341_DARKGREY

static volatile bool active = false, net_busy = false;
static bool full_redraw = false;

struct Weather { bool valid; float temp, hi, lo; int code; unsigned long at; };
static Weather wx = {false, 0, 0, 0, 0, 0};
static portMUX_TYPE wx_mux = portMUX_INITIALIZER_UNLOCKED;

bool HOT tt_active() { return active; }

// ---------------------------------------------------------------- network task (core 0)
static bool json_number(const String& s, int from, const char* key, float& out) {
  int i = s.indexOf(key, from);
  if (i < 0) return false;
  i += strlen(key);
  while (i < (int)s.length() && (s[i] == ':' || s[i] == '[' || s[i] == ' ')) i++;
  if (i >= (int)s.length() || !(isdigit(s[i]) || s[i] == '-')) return false;
  out = s.substring(i, i + 12).toFloat();
  return true;
}

static bool fetch_weather() {
  WiFiClientSecure client;
  client.setInsecure();                 // public weather data, nothing secret is sent
  HTTPClient http;
  http.setConnectTimeout(6000);
  http.setTimeout(6000);
  if (!http.begin(client, "https://api.open-meteo.com/v1/forecast?latitude=" TT_LAT "&longitude=" TT_LON
                          "&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min"
                          "&temperature_unit=fahrenheit&timezone=auto&forecast_days=1")) return false;
  int rc = http.GET();
  String body = rc == 200 ? http.getString() : String();
  http.end();
  Weather w = {true, 0, 0, 0, 0, millis()};
  float code = 0;
  int cur = body.indexOf("\"current\":{"), day = body.indexOf("\"daily\":{");
  if (cur < 0 || day < 0 || !json_number(body, cur, "\"temperature_2m\"", w.temp) ||
      !json_number(body, cur, "\"weather_code\"", code) ||
      !json_number(body, day, "\"temperature_2m_max\"", w.hi) ||
      !json_number(body, day, "\"temperature_2m_min\"", w.lo)) {
    if (active) Serial.printf("[tt] weather request failed (%d)\n", rc);
    return false;
  }
  w.code = (int)code;
  portENTER_CRITICAL(&wx_mux);
  wx = w;
  portEXIT_CRITICAL(&wx_mux);
  Serial.printf("[tt] weather: %.1f F, high %.0f, low %.0f, code %d\n", w.temp, w.hi, w.lo, w.code);
  return true;
}

static void net_task(void*) {
  unsigned long next = 0, joined_try = 0;
  bool joined = false;
  for (;;) {
    if (!active) { net_busy = false; joined = false; joined_try = 0; next = 0; vTaskDelay(pdMS_TO_TICKS(50)); continue; }
    net_busy = true;
    if (active && WiFi.status() != WL_CONNECTED) {
      joined = false;
#ifndef WIFI_LINK                      // there net_link.cpp joins the Wi-Fi, for good
      if (joined_try == 0 || millis() - joined_try > 15000) {
        joined_try = millis();
        WiFi.persistent(false);
        WiFi.mode(WIFI_STA);
        WiFi.begin(WIFI_SSID, WIFI_PASS);
      }
#endif
    } else if (active) {
      if (!joined) {
        joined = true;
        next = millis();
        Serial.printf("[tt] Wi-Fi joined, channel %d\n", WiFi.channel());
        configTzTime(TT_TZ, "pool.ntp.org", "time.nist.gov");
      }
      unsigned long age;
      portENTER_CRITICAL(&wx_mux);
      age = wx.valid ? millis() - wx.at : WEATHER_EVERY_MS;
      portEXIT_CRITICAL(&wx_mux);
      if (age >= WEATHER_EVERY_MS && (long)(millis() - next) >= 0) {
        if (!fetch_weather()) next = millis() + WEATHER_RETRY_MS;
      }
    }
    vTaskDelay(pdMS_TO_TICKS(100));
  }
}

void tt_enter() {
  static bool started = false;
  if (active) return;
  relay_suspend();                      // Wi-Fi moves the radio to the router's channel
  full_redraw = true;
  active = true;
  if (!started) started = xTaskCreatePinnedToCore(net_task, "tt_net", 10240, NULL, 1, NULL, 0) == pdPASS;
  Serial.println("[tt] TT: Time and Temp, relay computer paused");
}

void tt_exit() {
  if (!active) return;
  active = false;
#ifndef WIFI_LINK
  WiFi.disconnect(!espnowReady());      // radio off, unless the boards need it
#endif
  unsigned long t0 = millis();
  while (net_busy && millis() - t0 < 7000) delay(5);
  relay_resume();
  screen_invalidate();
  Serial.println("[tt] RC: relay computer");
}

// ---------------------------------------------------------------- drawing
static const char* weather_text(int c) {
  if (c == 0) return "Clear";
  if (c == 1) return "Mostly clear";
  if (c == 2) return "Partly cloudy";
  if (c == 3) return "Cloudy";
  if (c == 45 || c == 48) return "Fog";
  if (c >= 51 && c <= 57) return "Drizzle";
  if (c >= 61 && c <= 67) return "Rain";
  if (c >= 71 && c <= 77) return "Snow";
  if (c >= 80 && c <= 82) return "Showers";
  if (c == 85 || c == 86) return "Snow showers";
  if (c >= 95) return "Thunderstorm";
  return "";
}

static void centered(Adafruit_GFX& g, const char* s, int cx, int y, int size) {
  g.setTextSize(size);
  g.setCursor(cx - (int)strlen(s) * 3 * size, y);
  g.print(s);
}

#define CX 78
#define CY 78
static void polar(float turn, float r, int& x, int& y) {   // turn: 0..1 clockwise from 12
  float a = turn * 2 * PI;
  x = CX + lroundf(sinf(a) * r);
  y = CY - lroundf(cosf(a) * r);
}

static void hand(Adafruit_GFX& g, float turn, int len, int w, uint16_t col) {
  int x, y, x1, y1, x2, y2;
  polar(turn, len, x, y);
  polar(turn + 0.25f, w, x1, y1);
  polar(turn - 0.25f, w, x2, y2);
  g.fillTriangle(x, y, x1, y1, x2, y2, col);
}

static void draw_face(Adafruit_GFX& g) {
  g.fillCircle(CX, CY, 74, ILI9341_WHITE);
  g.fillCircle(CX, CY, 71, FACE);
  for (int m = 0; m < 60; m++) {
    int x1, y1, x2, y2;
    polar(m / 60.0f, 69, x1, y1);
    polar(m / 60.0f, m % 5 ? 67 : 64, x2, y2);
    g.drawLine(x1, y1, x2, y2, m % 5 ? DIM : ILI9341_WHITE);
  }
  g.setTextColor(ILI9341_WHITE);
  for (int h = 1; h <= 12; h++) {
    int x, y;
    char b[4];
    polar(h / 12.0f, 55, x, y);
    snprintf(b, sizeof(b), "%d", h);
    centered(g, b, x + 1, y - 7, 2);
  }
}

// The hands stay inside the numerals (radius 44), so only they are erased and redrawn.
static void draw_hands(Adafruit_GFX& g, const struct tm& t, bool erase) {
  static float oh = 0, om = 0, os = 0;
  if (erase) {
    int x, y;
    polar(os, 43, x, y);
    g.drawLine(CX, CY, x, y, FACE);
  }
  float h = (t.tm_hour % 12 + t.tm_min / 60.0f) / 12, m = t.tm_min / 60.0f, s = t.tm_sec / 60.0f;
  if (erase && (h != oh || m != om)) {
    hand(g, oh, 28, 4, FACE);
    hand(g, om, 42, 3, FACE);
  }
  hand(g, h, 28, 4, ILI9341_WHITE);
  hand(g, m, 42, 3, ILI9341_CYAN);
  int x, y;
  polar(s, 43, x, y);
  g.drawLine(CX, CY, x, y, ILI9341_RED);
  g.fillCircle(CX, CY, 4, ILI9341_RED);
  oh = h; om = m; os = s;
}

#define TX 212            // thermometer tube centre
#define T_TOP 24          // y of 110 F
#define T_BOT 204         // y of 0 F
static int temp_y(float f) { return T_BOT - lroundf(constrain(f, 0.0f, 110.0f) * (T_BOT - T_TOP) / 110.0f); }

// Colour of the reading and the liquid, from the whole degrees shown
static uint16_t temp_colour(float t) {
  int f = lroundf(t);
  return f <= 32 ? ILI9341_WHITE : f < 50 ? 0x2C7F /* blue */ : f < 70 ? 0xFD80 /* amber */
       : f < 90 ? ILI9341_GREEN : ILI9341_RED;
}

static void draw_thermometer(Adafruit_GFX& g, const Weather& w) {
  g.fillRect(162, 0, 78, 280, BG);
  g.fillRoundRect(TX - 9, T_TOP - 14, 19, T_BOT - T_TOP + 32, 9, ILI9341_WHITE);
  g.fillCircle(TX, 222, 19, ILI9341_WHITE);
  g.fillRoundRect(TX - 7, T_TOP - 12, 15, T_BOT - T_TOP + 30, 7, BG);
  uint16_t col = w.valid ? temp_colour(w.temp) : DIM;
  g.fillCircle(TX, 222, 17, BG);            // dark ring: white liquid stays apart from the outline
  g.fillCircle(TX, 222, 15, col);
  int y = w.valid ? temp_y(w.temp) : T_BOT;
  g.fillRect(TX - 5, y, 11, 214 - y, col);
  g.setTextSize(1);
  for (int f = 0; f <= 110; f += 10) {
    int ty = temp_y(f);
    bool major = f % 20 == 0;
    g.drawFastHLine(TX - (major ? 19 : 15), ty, major ? 9 : 5, major ? ILI9341_WHITE : DIM);
    if (major) {
      char b[5];
      snprintf(b, sizeof(b), "%3d", f);
      g.setTextColor(ILI9341_WHITE);
      g.setCursor(TX - 40, ty - 3);
      g.print(b);
    }
  }
  char b[8];
  if (w.valid) snprintf(b, sizeof(b), "%d%cF", (int)lroundf(w.temp), 247);   // 247 = degree sign
  else strcpy(b, "--");
  g.setTextColor(w.valid ? col : ILI9341_WHITE);
  centered(g, b, 200, 251, strlen(b) > 4 ? 2 : 3);
}

static void draw_calendar(Adafruit_GFX& g, const struct tm& t) {
  g.fillRect(0, 158, 162, 124, BG);
  char b[20];
  strftime(b, sizeof(b), "%b %Y", &t);
  g.setTextColor(ILI9341_YELLOW);
  centered(g, b, 79, 160, 2);
  g.setTextSize(1);
  for (int d = 0; d < 7; d++) {
    g.setTextColor(d == 0 || d == 6 ? ILI9341_CYAN : DIM);
    g.setCursor(3 + d * 22 + 5, 181);
    g.print("SMTWTFS"[d]);
  }
  static const uint8_t len[] = {31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
  int year = t.tm_year + 1900;
  int days = len[t.tm_mon] + (t.tm_mon == 1 && ((year % 4 == 0 && year % 100 != 0) || year % 400 == 0));
  int first = ((t.tm_wday - (t.tm_mday - 1)) % 7 + 7) % 7;      // weekday of the 1st
  for (int d = 1; d <= days; d++) {
    int c = (first + d - 1) % 7, r = (first + d - 1) / 7;
    int x = 3 + c * 22, y = 194 + r * 14;
    bool today = d == t.tm_mday;
    if (today) g.fillRoundRect(x - 1, y - 3, 20, 14, 4, ILI9341_YELLOW);
    g.setTextColor(today ? ILI9341_BLACK : c == 0 || c == 6 ? ILI9341_CYAN : ILI9341_WHITE);
    snprintf(b, sizeof(b), "%2d", d);
    g.setCursor(x + 3, y);
    g.print(b);
    if (today) { g.setCursor(x + 4, y); g.print(b); }            // bold
  }
}

static void draw_text(Adafruit_GFX& g, bool have_time, const struct tm& t, const Weather& w) {
  char a[24], b[44];
  if (have_time) {
    char d[12];
    strftime(d, sizeof(d), "%a %b", &t);
    int h = t.tm_hour % 12 ? t.tm_hour % 12 : 12;
    snprintf(a, sizeof(a), "%s %d %d:%02d %s", d, t.tm_mday, h, t.tm_min, t.tm_hour < 12 ? "AM" : "PM");
  } else {
    strcpy(a, WiFi.status() == WL_CONNECTED ? "Getting the time" : "Joining Wi-Fi");
  }
  if (!w.valid) strcpy(b, "Waiting for the weather");
  else if (millis() - w.at > WEATHER_OLD_MS)
    snprintf(b, sizeof(b), "%d%cF, but %lu minutes old", (int)lroundf(w.temp), 247, (millis() - w.at) / 60000);
  else
    snprintf(b, sizeof(b), "%d%cF %s, high %d low %d", (int)lroundf(w.temp), 247, weather_text(w.code),
             (int)lroundf(w.hi), (int)lroundf(w.lo));
  g.fillRect(0, 284, 240, 36, BG);
  g.setTextColor(ILI9341_WHITE);
  centered(g, a, 120, 286, 2);
  g.setTextColor(ILI9341_GREEN);
  centered(g, b, 120, 307, 1);
}

static bool get_time(struct tm& t) {
  time_t now = time(nullptr);
  localtime_r(&now, &t);
  return now > 1700000000;
}

static Weather get_weather() {
  portENTER_CRITICAL(&wx_mux);
  Weather w = wx;
  portEXIT_CRITICAL(&wx_mux);
  return w;
}

void tt_repaint() { full_redraw = true; }

void tt_tick() {
  static int last_sec = -1, last_min = -1, last_day = -1;
  static bool had_time = false, was_joined = false;
  static unsigned long last_wx = 0;
  struct tm t;
  bool have = get_time(t);
  Weather w = get_weather();
  bool joined = WiFi.status() == WL_CONNECTED;

  if (full_redraw) {
    full_redraw = false;
    display.fillScreen(BG);
    draw_face(display);
    last_sec = last_min = last_day = -1;
    had_time = false;
    last_wx = w.at + 1;
  }
  bool text = false;
  if (have && t.tm_sec != last_sec) {
    draw_hands(display, t, had_time);
    last_sec = t.tm_sec;
  }
  if (have && t.tm_yday != last_day) { draw_calendar(display, t); last_day = t.tm_yday; }
  if (last_wx != w.at) { draw_thermometer(display, w); last_wx = w.at; text = true; }
  if (t.tm_min != last_min || have != had_time || joined != was_joined) { last_min = t.tm_min; text = true; }
  if (text) draw_text(display, have, t, w);
  had_time = have;
  was_joined = joined;
}

#ifdef TT_SHOT
// Draws the screen again, one band of rows at a time, and prints it as "rows color:count ..."
class Band : public Adafruit_GFX {
 public:
  Band(uint16_t* b, int h) : Adafruit_GFX(240, 320), buf(b), rows(h) {}
  void drawPixel(int16_t x, int16_t y, uint16_t c) override {
    if (x >= 0 && x < 240 && y >= top && y < top + rows) buf[(y - top) * 240 + x] = c;
  }
  uint16_t* buf;
  int rows, top = 0;
};

void tt_shot() {
  const int H = 20;
  uint16_t* buf = (uint16_t*)malloc(240 * H * 2);
  if (!buf) { Serial.println("SHOT no memory"); return; }
  Band g(buf, H);
  struct tm t;
  bool have = get_time(t);
  Weather w = get_weather();
  for (g.top = 0; g.top < 320; g.top += H) {
    memset(buf, 0, 240 * H * 2);
    if (cfg_active()) cfg_paint(g); else if (dtl_active()) dtl_paint(g); else {
    draw_face(g);
    if (have) { draw_hands(g, t, false); draw_calendar(g, t); }
    if (front_switches) { w.valid = true; w.temp = front_switches; }   // test: w0020 = 32 F
    draw_thermometer(g, w);
    draw_text(g, have, t, w); }
    Serial.print("SHOT ");
    for (int i = 0; i < 240 * H;) {
      int n = 1;
      while (i + n < 240 * H && buf[i + n] == buf[i]) n++;
      Serial.printf("%x:%x ", buf[i], n);
      i += n;
    }
    Serial.println();
  }
  free(buf);
  Serial.printf("SHOT end, heap %u, largest %u\n", ESP.getFreeHeap(), ESP.getMaxAllocHeap());
}
#endif

#endif // TARGET_CYD
