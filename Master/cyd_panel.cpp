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
static bool running = true;
static uint8_t speed = 0;                   // index into speed_ms
static const uint16_t speed_ms[]  = {0, 100, 500, 1000};
static const char*    speed_txt[] = {"FAST", "10 Hz", "2 Hz", "1 Hz"};
static bool step_mode = false;              // button 5: stopped, button 6 moves it on
static bool step_state = false;             // one state pending
static bool step_instr = false;             // run states until the next instruction starts
static uint16_t instr_states = 0;
static unsigned long last_state_ms = 0;
static uint8_t last_leds = 0xFF;
static bool status_dirty = true;

static void mcpWrite(uint8_t reg, uint8_t val) {
  if (!mcp_found) return;
  Wire.beginTransmission(MCP_ADDR);
  Wire.write(reg);
  Wire.write(val);
  Wire.endTransmission();
}

static uint8_t mcpRead(uint8_t reg) {
  if (!mcp_found) return 0xFF;
  Wire.beginTransmission(MCP_ADDR);
  Wire.write(reg);
  Wire.endTransmission();
  Wire.requestFrom(MCP_ADDR, 1);
  return Wire.available() ? Wire.read() : 0xFF;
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

uint8_t panel_leds() {
  bool rc = !tt_active();
  return (cfg_active() ? 0x80 : 0) | (rc && running ? 0x10 : 0) | (step_mode ? 0x08 : 0) | (dtl_active() ? 0x40 : 0) | (rc ? 0x02 : 0) | (relay_lamp() ? 0x01 : 0);
}

static void update_leds() {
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
  relay_reload();                            // the relays hold their value: clear them too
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
        speed = (speed + 1) % 4;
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

static void poll_buttons() {
  static unsigned long last = 0;
  static uint8_t cnt[8] = {0};
  static bool walked = false;                // button 6 held: this press stepped states
  if (!mcp_found || millis() - last < 20) return;
  last = millis();
  uint8_t s = mcpRead(MCP_GPIOB);
  for (int i = 0; i < 8; i++) {
    bool pressed = !((s >> i) & 1);          // active low, BTN1 = bit 0
    if (pressed) {
      if (cnt[i] < 255) cnt[i]++;
      if (cnt[i] == 2 && i != 5) panel_button(i + 1);   // fires once per press (40 ms debounce)
      if (cnt[i] == 50 && i == 2 && !tt_active()) {     // button 3 held 1 s
        panel_reset();
        status_dirty = true;
      }
      if (cnt[i] == 40 && i == 5 && !running) {         // button 6 held: 0.8 s, then every 0.5 s
        panel_step_state();
        walked = true;
        cnt[i] = 15;
      }
    } else {
      if (i == 5) {                                     // short press, on release
        if (cnt[i] >= 2 && !walked) panel_button(6);
        walked = false;
      }
      cnt[i] = 0;
    }
  }
}

void panel_init() {
  pinMode(RGB_RED, OUTPUT);
  pinMode(RGB_GREEN, OUTPUT);
  pinMode(RGB_BLUE, OUTPUT);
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
  show_mode_rgb();
}

bool panel_running() { return running; }
bool panel_stepping() { return step_instr; }     // a whole-instruction step is under way

bool panel_tick() {
  static RelayState shown = RELAY_OFF;
  poll_buttons();
  if (tt_active()) {                         // Time and Temp: the computer waits
    update_leds();
    if (cfg_active()) cfg_tick(); else if (dtl_active()) dtl_tick(); else tt_tick();
    delay(5);
    return false;
  }
  relay_service();
  if (relay_state() != shown) { shown = relay_state(); status_dirty = true; }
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

void panel_after_state() {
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

bool panel_fast() {
  return running && speed_ms[speed] == 0;
}

void panel_status_text(char* buf, size_t size) {
  snprintf(buf, size, "%-4s %-5s %-5s %s%-4s%s",
           tt_active() ? "TT" : running ? "GO" : step_mode ? "STEP" : "HALT", speed_txt[speed], relay_text(),
           is_t(em_AReg) ? "" : "A/D:", is_t(em_AReg) ? selftest_text() : fpga_link_text(),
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