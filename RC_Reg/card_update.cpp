// card_update.cpp - see card_update.h. The CYD starts it with CARD_UPDATE; the PC side is tools/wifi_load.py.
#include <Arduino.h>
#include <esp_now.h>
#include <ESPmDNS.h>
#include "card_update.h"
#include <WiFi.h>      // named here so that PlatformIO finds these libraries
#include <Update.h>
#include "../common/wifi_update.h"

#if WIFI_UPDATE
#define JOIN_MS 30000                        // no Wi-Fi so long: back to work
#define WAIT_MS 120000                       // nobody comes so long: back to work

static UpdateShow show_lines;

struct CardHost {
  int shown = -1;
  bool running() { return false; }           // the registers are in the CYD now
  bool card(int, bool, char* out, int size) { snprintf(out, size, "this is not the CYD"); return false; }
  void progress(uint32_t done, uint32_t all) {
    int p = (uint64_t)done * 100 / all;
    if (p / 10 == shown) return;
    shown = p / 10;
    char t[24];
    snprintf(t, sizeof t, "loading %d %%", p);
    show_lines("NEW PROGRAM", t);
  }
};

bool card_update_possible() { return true; }
uint16_t card_update_id() { unsigned v = 0; sscanf(update_id(), "%4x", &v); return v; }
const char* card_update_area() { return update_area(); }
void card_update_good() { update_mark_good(); }

void card_update_run(UpdateShow show) {
  show_lines = show;
  uint8_t m[6];
  char name[16];
  WiFi.macAddress(m);
  snprintf(name, sizeof name, "rc-%02x%02x%02x", m[3], m[4], m[5]);
  esp_now_deinit();
  WiFi.persistent(false);
  WiFi.setHostname(name);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  WiFi.setSleep(false);
  show("WI-FI UPDATE", "joining the Wi-Fi");
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < JOIN_MS) delay(50);
  if (WiFi.status() != WL_CONNECTED) { show("WI-FI UPDATE", "no Wi-Fi: restart"); delay(1500); ESP.restart(); }
  MDNS.begin(name);
  WiFiServer server(UPDATE_PORT);
  server.begin();
  show("WI-FI UPDATE", WiFi.localIP().toString().c_str());
  CardHost host;
  for (t0 = millis(); millis() - t0 < WAIT_MS; delay(10)) {
    WiFiClient client = server.available();
    if (!client) continue;
    if (update_serve(client, host, name)) { show("NEW PROGRAM", "loaded: restart"); break; }
    show("WI-FI UPDATE", WiFi.localIP().toString().c_str());
    host.shown = -1;
    t0 = millis();
  }
  delay(300);
  WiFi.disconnect(true);
  ESP.restart();
  for (;;) delay(1000);
}
#else
bool card_update_possible() { return false; }
uint16_t card_update_id() { return 0; }
const char* card_update_area() { return "?"; }
void card_update_good() {}
void card_update_run(UpdateShow) { ESP.restart(); }
#endif
