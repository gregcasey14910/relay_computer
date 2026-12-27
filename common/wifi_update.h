// wifi_update.h - loading a new program over Wi-Fi, the ESP32 side of wifi_update_core.h. Include it in ONE .cpp file only.
// Needs update_key.h (this folder) and secrets.h (Wi-Fi login), both git-ignored. Without them WIFI_UPDATE is 0.
//
// Way back: the bootloader starts a program that came over Wi-Fi "on trial". If it restarts before update_mark_good() was
// called, the old program is started again. So call that only when the next update would work.
#pragma once
#if __has_include("update_key.h") && __has_include("secrets.h")
#define WIFI_UPDATE 1
#include <WiFi.h>
#include <Update.h>
#include <esp_ota_ops.h>
#include <mbedtls/md.h>
#include <mbedtls/sha256.h>
#include "update_key.h"
#include "secrets.h"
#include "wifi_update_core.h"

extern "C" bool verifyRollbackLater() { return true; }      // the Arduino start-up would call every program good

inline void update_mark_good() {
  static bool done = false;
  if (done) return;
  done = true;
  esp_ota_img_states_t state;
  if (esp_ota_get_state_partition(esp_ota_get_running_partition(), &state) == ESP_OK && state == ESP_OTA_IMG_PENDING_VERIFY)
    esp_ota_mark_app_valid_cancel_rollback();
}

struct EspConn {
  WiFiClient& c;
  int read(uint8_t* b, int max, uint32_t ms) {
    unsigned long t0 = millis();
    for (;;) {
      int n = c.available();
      if (n > 0) return c.read(b, n < max ? n : max);
      if (!c.connected()) return -1;
      if (millis() - t0 > ms) return 0;
      vTaskDelay(1);
    }
  }
  void print(const char* s) { c.write((const uint8_t*)s, strlen(s)); }
};

struct EspFlash {
  bool begin(uint32_t n) { return Update.begin(n, U_FLASH); }
  bool write(uint8_t* b, int n) { return Update.write(b, n) == (size_t)n; }
  bool end() { return Update.end(); }
  void abort() { Update.abort(); }
};

struct EspCrypto {
  mbedtls_sha256_context sha;
  void random(uint8_t* b, int n) { esp_fill_random(b, n); }
  void hmac(const char* text, uint8_t* out) {
    mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), (const uint8_t*)UPDATE_KEY, strlen(UPDATE_KEY),
                    (const uint8_t*)text, strlen(text), out);
  }
  void sha_begin() { mbedtls_sha256_init(&sha); mbedtls_sha256_starts_ret(&sha, 0); }
  void sha_add(const uint8_t* b, int n) { mbedtls_sha256_update_ret(&sha, b, n); }
  void sha_end(uint8_t* out) { mbedtls_sha256_finish_ret(&sha, out); mbedtls_sha256_free(&sha); }
};

inline const char* update_id() {
  static char id[17] = "";
  if (!id[0]) to_hex(esp_ota_get_app_description()->app_elf_sha256, 8, id);
  return id;
}

inline const char* update_area() { return esp_ota_get_running_partition()->label; }

inline uint32_t update_room() {
  const esp_partition_t* p = esp_ota_get_next_update_partition(nullptr);
  return p ? p->size : 0;
}

template <class Host>
bool update_serve(WiFiClient& client, Host& host, const char* name) {
  client.setNoDelay(true);
  EspConn conn = {client};
  EspFlash flash;
  EspCrypto crypto;
  UpdateInfo me = {name, update_id(), CONFIG_IDF_FIRMWARE_CHIP_ID, update_room(), update_area()};
  bool loaded = update_session(conn, flash, crypto, host, me);
  delay(200);                                       // the last answer must get out
  client.stop();
  return loaded;
}
#else
#define WIFI_UPDATE 0
#warning "update_key.h or secrets.h missing: this program cannot be replaced over Wi-Fi"
#endif
