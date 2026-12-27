// cyd_panel.cpp - Front panel for the CYD build (see cyd_panel.h)
//
//   BTN1 CONFIG: show the nine boards       BTN5 RUN/ST: run mode / step mode
//   BTN2 DETAIL: explain the instruction    BTN6 STEP: one instruction; held = one state every 0.5 s;
//   BTN3 RESET: hold 1 s                              while running: change the speed
//   BTN4 GO/STOP: run / halt                BTN7 RC/TT: relay computer / Time and Temp
//                                           BTN8 RELAY: relay boards selected / emulated
//   RGB LED: green = running, red = halted, blue = stepping (briefly)
//   LEDs, never blinking: LED1 blue = CONFIG on the screen, LED4 green GO = running, LED5 amber = step mode,
//   LED2 blue = DETAIL on the screen, LED7 white = RC (dark = TT), LED8 red = RELAY selected;
//   LED3 and LED6 are off. In TT the computer is paused (GO dark) and only buttons 1, 2 and 7 work.

#ifdef TARGET_CYD

#include <Wire.h>
#include "cyd_panel.h"
#include "definitions.h"
#include "display.h"
#include "cyd_remote.h"
#include "cyd_timetemp.h"
#include "cyd_config.h"
#include "cyd_detail.h"
#include "selftest.h"
#include "pc_link.h"

#define MCP_SDA    27
#define MCP_SCL    22
#define MCP_ADDR   0x20
#define MCP_IODIRA 0x00
#define MCP_IODIRB 0x01
#define MCP_GPPUB  0x0D
#define MCP_GPIOB  0x13
#define MCP_OLATA  0x14

#define RGB_RED    4
#define RGB_GREEN  16
#define RGB_BLUE   17

static bool mcp_found = false;
static volatile bool running = true;
static uint8_t speed = 0;                   // index into speed_ms
static const uint16_t speed_ms[]  = {0, 100, 500, 1000, 0};
static const char*    speed_txt[] = {"FAST", "10 Hz", "2 Hz", "1 Hz", "MAX"};   // MAX: no pause between instructions, set by the PC only
static bool step_mode = false;              // button 5: stopped, button 6 moves it on
static bool step_state = false;             // one state pending
static bool step_instr = false;             // run states until the next instruction starts
static uint16_t instr_states = 0;
static unsigned long last_state_ms = 0;
static uint8_t last_leds = 0xFF;
static bool status_dirty = true;

static SemaphoreHandle_t i2c_lock = NULL;      // the button task and the main loop share the MCP23017

static void mcpWrite(uint8_t reg, uint8_t val) {
  if (!mcp_found) return;
  xSemaphoreTake(i2c_lock, portMAX_DELAY);
  Wire.beginTransmission(MCP_ADDR);
  Wire.write(reg);
  Wire.write(val);
  Wire.endTransmission();
  xSemaphoreGive(i2c_lock);
}

static uint8_t mcpRead(uint8_t reg) {
  if (!mcp_found) return 0xFF;
  xSemaphoreTake(i2c_lock, portMAX_DELAY);
  Wire.beginTransmission(MCP_ADDR);
  Wire.write(reg);
  Wire.endTransmission();
  Wire.requestFrom(MCP_ADDR, 1);
  uint8_t v = Wire.available() ? Wire.read() : 0xFF;
  xSemaphoreGive(i2c_lock);
  return v;
}

static void rgb(bool r, bool g, bool b) {   // active low
  digitalWrite(RGB_RED, !r);
  digitalWrite(RGB_GREEN, !g);
  digitalWrite(RGB_BLUE, !b);
}

static void show_mode_rgb() {
  if (running) rgb(false, true, false);
  else         rgb(true, false, false);
}

uint8_t HOT panel_leds() {
  bool rc = !tt_active();
  return (cfg_active() ? 0x80 : 0) | (rc && running ? 0x10 : 0) | (step_mode ? 0x08 : 0) | (dtl_active() ? 0x40 : 0) | (rc ? 0x02 : 0) | (relay_lamp() ? 0x01 : 0);
}

static void HOT update_leds() {
  uint8_t v = panel_leds();
  if (v != last_leds) {
    last_leds = v;
    mcpWrite(MCP_OLATA, v);
    Serial.printf("[panel] LEDs: CONFIG %s, GO %s, STEP %s, DETAIL %s, RC %s, RELAY %s (latch %02X)\n", v & 0x80 ? "on" : "off", v & 0x10 ? "on" : "off",
                  v & 0x08 ? "on" : "off", v & 0x40 ? "on" : "off", v & 2 ? "on" : "off", v & 1 ? "on" : "off",
                  mcpRead(MCP_OLATA));
  }
}

void panel_reset() {
  for (int i = 0; i < VarName_Count; i++) varValues[i] = 0;
  state = -1;                                // next clock_gen() starts a fetch at state 0
  HALT = 0;
  clck = 1;
  prevSig = SignalState{0};
  step_state = step_instr = false;
  dtl_forget();
  Serial.println("[panel] RESET");
  card_release();
  relay_reload();                            // the card holds its values: clear them too
}

void panel_button(int n) {               // n = 1..8
  if (tt_active() && n != 7 && n != 1 && n != 2) {
    Serial.println("[panel] TT: only buttons 1 (CONFIG), 2 (DETAIL) and 7 (RC/TT) work");
    return;
  }
  switch (n) {
    case 1:
      if (dtl_active()) dtl_toggle();
      cfg_toggle();
      break;
    case 2:
      if (cfg_active()) cfg_toggle();
      dtl_toggle();
      break;
    case 3:
      Serial.println("[panel] RESET: hold the button for 1 s");
      break;
    case 4:
      running = !running;
      step_mode = step_state = step_instr = false;
      Serial.println(running ? "[panel] GO" : "[panel] HALT");
      break;
    case 5:
      step_mode = !step_mode;
      running = !step_mode;
      step_state = step_instr = false;
      Serial.println(step_mode ? "[panel] STEP mode: button 6 = one instruction, held = state by state" : "[panel] back to run");
      break;
    case 6:
      if (running) {
        panel_set_speed((speed + 1) % 4);
        Serial.printf("[panel] speed %s\n", speed_txt[speed]);
      } else {
        step_instr = true;
        instr_states = 0;
        Serial.println("[panel] step instruction");
      }
      break;
    case 7:
      if (cfg_active()) cfg_toggle();        // choosing RC or TT shows it
      if (dtl_active()) dtl_toggle();
      if (tt_active()) tt_exit(); else tt_enter();
      break;
    case 8:
      relay_toggle();
      break;
    default:
      Serial.printf("[panel] BTN%d (spare)\n", n);
      break;
  }
  status_dirty = true;
  show_mode_rgb();
  update_leds();
}

void panel_step_state() {                // one clock state (button 6 held)
  if (tt_active() || running) return;
  step_state = true;
  Serial.println("[panel] step state");
}

// A task of its own reads the buttons every 10 ms, so a press is never missed while the screen is drawn or
// a relay board is waited for. It only notes the press; the main loop acts on it (panel_tick, panel_wait).
// During a wait the buttons that only change a mode act at once, the others when the clock state is
// finished. RELAY is taken by cyd_remote.cpp, which drops the wait.
#define ACT_RESET 9
#define ACT_STATE 10
static bool in_wait = false;
static uint32_t noted = 0;                   // bit n = button n; ACT_RESET, ACT_STATE (atomic)

static void note(int n) { __atomic_fetch_or(&noted, 1u << n, __ATOMIC_SEQ_CST); }

static bool take(int n) {
  return __atomic_fetch_and(&noted, ~(1u << n), __ATOMIC_SEQ_CST) & (1u << n);
}

bool panel_take_relay_press() { return take(8); }

static void act_on_buttons() {
#ifdef TT_SHOT                               // test build: a serial digit during a wait = that button
  if (in_wait && Serial.available() && Serial.peek() >= '1' && Serial.peek() <= '8') {
    int n = Serial.read() - '0';
    Serial.printf("[panel] button %d in a wait\n", n);
    note(n);
  }
#endif
  if (!__atomic_load_n(&noted, __ATOMIC_SEQ_CST)) return;
  for (int n = 1; n <= ACT_STATE; n++) {
    if (in_wait && n != 1 && n != 2 && n != 4 && n != 5) continue;
    if (!take(n)) continue;
    pc_link_cancel_step();
    if (n == ACT_RESET) {
      if (!tt_active()) { panel_reset(); status_dirty = true; }
    } else if (n == ACT_STATE) panel_step_state();
    else panel_button(n);
  }
}

// The PC shows the same panel (PC_RC_CTRL). Its buttons join the real ones in button_task, so they debounce,
// hold and act the same. A tap counts even if press and release arrive together.
#define PC_HOLD_MS 2500                      // no word from the PC for so long: its buttons are up
static uint32_t pc_down = 0, pc_tap = 0, seen_down = 0, now_down = 0;   // atomic
static volatile unsigned long pc_ms = 0;

void panel_pc_buttons(uint8_t down) {
  pc_ms = millis();
  uint32_t before = __atomic_exchange_n(&pc_down, down, __ATOMIC_SEQ_CST);
  __atomic_fetch_or(&pc_tap, down & ~before, __ATOMIC_SEQ_CST);
}

uint8_t panel_buttons() {
  return __atomic_exchange_n(&seen_down, 0, __ATOMIC_SEQ_CST) | __atomic_load_n(&now_down, __ATOMIC_SEQ_CST);
}

static uint8_t pc_buttons() {                // called every 10 ms
  static uint8_t tap_left[8] = {0};
  uint8_t down = __atomic_load_n(&pc_down, __ATOMIC_SEQ_CST);
  if (down && millis() - pc_ms > PC_HOLD_MS) {
    __atomic_store_n(&pc_down, 0, __ATOMIC_SEQ_CST);
    down = 0;
  }
  uint8_t taps = __atomic_exchange_n(&pc_tap, 0, __ATOMIC_SEQ_CST);
  for (int i = 0; i < 8; i++) {
    if ((taps >> i) & 1) tap_left[i] = 3;
    if (tap_left[i]) { tap_left[i]--; down |= 1 << i; }
  }
  return down;
}

static void button_task(void*) {
  uint8_t cnt[8] = {0};                      // reads in a row that a button was down
  bool walked = false;                       // button 6 held: this press stepped states
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(10));
    uint8_t s = mcpRead(MCP_GPIOB) & ~pc_buttons();
    __atomic_store_n(&now_down, (uint8_t)~s, __ATOMIC_SEQ_CST);
    __atomic_fetch_or(&seen_down, (uint8_t)~s, __ATOMIC_SEQ_CST);
    for (int i = 0; i < 8; i++) {
      if (!((s >> i) & 1)) {                 // active low, BTN1 = bit 0
        if (cnt[i] < 255) cnt[i]++;
        if (cnt[i] == 2 && i != 5) note(i + 1);         // once per press (2 reads = debounce)
        if (cnt[i] == 100 && i == 2) note(ACT_RESET);   // button 3 held 1 s
        if (cnt[i] == 80 && i == 5 && !running) {       // button 6 held: 0.8 s, then every 0.5 s
          note(ACT_STATE);
          walked = true;
          cnt[i] = 30;
        }
      } else {
        if (i == 5) {                        // short press, on release
          if (cnt[i] >= 2 && !walked) note(6);
          walked = false;
        }
        cnt[i] = 0;
      }
    }
  }
}

void panel_wait() {
  in_wait = true;
  serial_commands(true);                     // only the buttons on the PC; the rest waits
  pc_link_service();
  act_on_buttons();
  if (cfg_active()) cfg_tick(); else if (dtl_active()) dtl_tick();
  in_wait = false;
}

void panel_init() {
  pinMode(RGB_RED, OUTPUT);
  pinMode(RGB_GREEN, OUTPUT);
  pinMode(RGB_BLUE, OUTPUT);
  i2c_lock = xSemaphoreCreateMutex();
  Wire.begin(MCP_SDA, MCP_SCL);
  Wire.setClock(400000);
  Wire.beginTransmission(MCP_ADDR);
  mcp_found = (Wire.endTransmission() == 0);
  if (mcp_found) {
    mcpWrite(MCP_IODIRA, 0x00);              // port A = LEDs
    mcpWrite(MCP_IODIRB, 0xFF);              // port B = buttons
    mcpWrite(MCP_GPPUB, 0xFF);
    mcpWrite(MCP_OLATA, 0x00);
    Serial.println("[panel] MCP23017 at 0x20: buttons + LEDs OK");
  } else {
    Serial.println("[panel] MCP23017 at 0x20 not found - no buttons/LEDs");
  }
  xTaskCreatePinnedToCore(button_task, "buttons", 3072, NULL, 3, NULL, 0);   // also for the buttons on the PC
  show_mode_rgb();
}

int HOT panel_speed() { return speed; }
void panel_set_speed(int n) {
  if (n < 0 || n > 4) return;
  speed = n;
  rest_time = n == 4 ? 0 : 2;
  status_dirty = true;
}
bool HOT panel_running() { return running; }
bool panel_stepping() { return step_instr; }     // a whole-instruction step is under way

bool panel_tick() {
  static const char* shown = "";
  act_on_buttons();
  if (tt_active()) {                         // Time and Temp: the computer waits
    update_leds();
    if (cfg_active()) cfg_tick(); else if (dtl_active()) dtl_tick(); else tt_tick();
    delay(5);
    return false;
  }
  relay_service();
  if (relay_text() != shown) { shown = relay_text(); status_dirty = true; }
  update_leds();
  panel_draw_status(false);
  if (running) {
    if (speed_ms[speed] == 0) return true;
    if (millis() - last_state_ms < speed_ms[speed]) { delay(1); return false; }
    last_state_ms = millis();
    return true;
  }
  if (step_state || step_instr) {
    rgb(false, false, true);                 // blue while stepping
    return true;
  }
  show_screen();                             // keep the screen current while halted (reset etc.)
  delay(1);
  return false;
}

void HOT panel_after_state() {
  dtl_after_state();
  if (HALT) {                                // HALT instruction: stop the clock; Run continues after it
    HALT = 0;
    Serial.printf("[panel] HALT instruction, PC=%04X\n", varValues[PC_R]);
    panel_halt();
  }
  if (step_state) {
    step_state = false;
    show_mode_rgb();
  }
  if (step_instr) {
    instr_states++;
    if (instr_states > 1 && state == 0) {    // the next instruction's fetch has started
      step_instr = false;
      show_mode_rgb();
    } else if (instr_states > 30) {          // safety: never more than one 24-state cycle
      step_instr = false;
      show_mode_rgb();
    }
  }
  update_leds();
}

bool HOT panel_fast() {
  return running && speed_ms[speed] == 0;
}

void panel_status_text(char* buf, size_t size) {
  snprintf(buf, size, "%-4s %-5s %-5s %s%-4s%s",
           tt_active() ? "TT" : running ? "GO" : step_mode ? "STEP" : "HALT", speed_txt[speed], relay_text(),
           FPGA_AD ? "A/D:" : "", FPGA_AD ? fpga_link_text() : selftest_text(),
           mcp_found ? "" : " noBTN");
}

void panel_draw_status(bool force) {
  if ((!status_dirty && !force) || cfg_active() || dtl_active()) return;
  status_dirty = false;
  char buf[42];
  panel_status_text(buf, sizeof(buf));
  display.setTextSize(1);
  display.setTextColor(running ? ILI9341_GREEN : ILI9341_RED, ILI9341_BLACK);
  display.setCursor(4, 22);
  display.print(buf);
  display.print("      ");                     // wipe a longer previous string
}

void panel_halt() {
  running = false;
  step_state = step_instr = false;
  status_dirty = true;
  show_mode_rgb();
}

#endif // TARGET_CYD