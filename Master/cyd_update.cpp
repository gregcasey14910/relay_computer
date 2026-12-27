// cyd_update.cpp - env cyd_wifi: a new program for the CYD over Wi-Fi, and the door to the relay boards: they are on ESP-NOW
// only, so the PC (tools/wifi_load.py) asks the CYD to send one into its update mode. Conversation: common/wifi_update_core.h.
// Runs in net_task (core 0); what concerns a relay board is done by relay_service() (core 1), which owns ESP-NOW.
#if defined(TARGET_CYD) && defined(WIFI_LINK)
#include "definitions.h"
#include "cyd_panel.h"
#include "cyd_remote.h"
#include "cyd_update.h"
#include <WiFi.h>      // named here so that PlatformIO finds these libraries
#include <Update.h>
#include "../common/wifi_update.h"

#if WIFI_UPDATE
static struct { volatile uint8_t slot; volatile bool go, ok; char text[80]; } job;     // slot set last, cleared last

struct CydHost {
  bool running() { return panel_running(); }
  bool card(int slot, bool go, char* out, int size) {
    if (slot < 1 || slot > 9) { snprintf(out, size, "no such slot"); return false; }
    job.go = go;
    __sync_synchronize();
    job.slot = slot;
    for (unsigned long t0 = millis(); job.slot && millis() - t0 < 8000; ) vTaskDelay(pdMS_TO_TICKS(5));
    if (job.slot) { job.slot = 0; snprintf(out, size, "the relay computer is busy, or on its Time and Temp screen"); return false; }
    __sync_synchronize();
    snprintf(out, size, "%s", job.text);
    return job.ok;
  }
  void progress(uint32_t, uint32_t) {}
};

static volatile bool computer_alive = false;

void update_service() {              // core 1
  computer_alive = true;
  uint8_t slot = job.slot;
  if (!slot) return;
  __sync_synchronize();
  job.ok = card_update(slot, job.go, job.text, sizeof(job.text));
  __sync_synchronize();
  job.slot = 0;
}

void update_poll() {                 // core 0, joined to the Wi-Fi
  static WiFiServer server(UPDATE_PORT);
  static bool begun = false;
  static unsigned long looked = 0;
  if (millis() - looked < 200) return;
  looked = millis();
  if (!begun) { server.begin(); begun = true; }
  if (computer_alive && millis() > 20000) update_mark_good();        // the next update would work
  WiFiClient client = server.available();
  if (!client) return;
  CydHost host;
  if (update_serve(client, host, "etc9000")) ESP.restart();
}
#else
void update_service() {}
void update_poll() {}
#endif
#endif
