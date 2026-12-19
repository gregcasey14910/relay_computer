// cyd_panel.cpp - Front panel for the CYD build (see cyd_panel.h)
//
//   BTN1 Run / Halt          BTN4 Speed: FAST, 10 Hz, 2 Hz, 1 Hz (clock states per second)
//   BTN2 Step one state      BTN5 Reset (PC = 0, registers cleared)
//   BTN3 Step one instr.     BTN6 LED view: DBUS, A, B, C, D, INST, ACTIVITY, FLAGS
//   BTN7 Re-find the FPGA A/D bridge   BTN8 spare
//
//   RGB LED: green = running, red = halted, blue = stepping (briefly)
//   LEDs: LED1 = MSB (bit 7) ... LED8 = LSB (bit 0)

#ifdef TARGET_CYD

#include <Wire.h>
#include "cyd_panel.h"
#include "definitions.h"
#include "display.h"
#include "cyd_remote.h"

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
static uint8_t view = 0;
static const char* view_txt[] = {"DBUS", "A Reg", "B Reg", "C Reg", "D Reg", "INST", "ACTIVITY", "FLAGS"};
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

static uint8_t activity_bits() {
  uint8_t b = 0;
  if (is_asserted(RLA) || is_asserted(RLB) || is_asserted(RLC) || is_asserted(RLD)) b |= 0x80;  // LED1 reg load
  if (is_asserted(RSA) || is_asserted(RSB) || is_asserted(RSC) || is_asserted(RSD)) b |= 0x40;  // LED2 reg select
  if (is_asserted(LIN))  b |= 0x20;   // LED3 load instruction
  if (is_asserted(MER))  b |= 0x10;   // LED4 memory read
  if (is_asserted(MEW))  b |= 0x08;   // LED5 memory write
  if (is_asserted(LPC))  b |= 0x04;   // LED6 load PC
  if (is_asserted(SPC))  b |= 0x02;   // LED7 select PC
  if (is_asserted(IALU)) b |= 0x01;   // LED8 ALU
  return b;
}

static void update_leds() {
  uint8_t v = 0;
  switch (view) {
    case 0: v = varValues[Da_B] & 0xFF; break;
    case 1: v = varValues[A_Rg] & 0xFF; break;
    case 2: v = varValues[B_Rg] & 0xFF; break;
    case 3: v = varValues[C_Rg] & 0xFF; break;
    case 4: v = varValues[D_Rg] & 0xFF; break;
    case 5: v = varValues[INST] & 0xFF; break;
    case 6: v = activity_bits(); break;
    case 7:                                  // LED1 Z, LED2 C, LED3 S, LED5 run, LED6 halt, LED8 clock
      v = (if_z() ? 0x80 : 0) | (if_c() ? 0x40 : 0) | (if_s() ? 0x20 : 0) |
          (running ? 0x08 : 0x04) | (clck ? 0x01 : 0);
      break;
  }
  if (v != last_leds) {
    last_leds = v;
    mcpWrite(MCP_OLATA, v);
  }
}

static void do_reset() {
  for (int i = 0; i < VarName_Count; i++) varValues[i] = 0;
  state = -1;                                // next clock_gen() starts a fetch at state 0
  HALT = 0;
  clck = 1;
  prevSig = SignalState{0};
  step_state = step_instr = false;
  Serial.println("[panel] RESET");
}

static void on_button(int n) {               // n = 1..8
  switch (n) {
    case 1:
      running = !running;
      step_state = step_instr = false;
      Serial.println(running ? "[panel] RUN" : "[panel] HALT");
      break;
    case 2:
      if (!running) { step_state = true; Serial.println("[panel] step state"); }
      break;
    case 3:
      if (!running) { step_instr = true; instr_states = 0; Serial.println("[panel] step instruction"); }
      break;
    case 4:
      speed = (speed + 1) % 4;
      Serial.printf("[panel] speed %s\n", speed_txt[speed]);
      break;
    case 5:
      do_reset();
      break;
    case 6:
      view = (view + 1) % 8;
      Serial.printf("[panel] LEDs show %s\n", view_txt[view]);
      break;
    case 7:
      Serial.println("[panel] re-finding the FPGA A/D bridge");
      fpga_link();
      break;
    default:
      Serial.printf("[panel] BTN%d (spare)\n", n);
      break;
  }
  status_dirty = true;
  show_mode_rgb();
  update_leds();
}

static void poll_buttons() {
  static unsigned long last = 0;
  static uint8_t cnt[8] = {0};
  if (!mcp_found || millis() - last < 20) return;
  last = millis();
  uint8_t s = mcpRead(MCP_GPIOB);
  for (int i = 0; i < 8; i++) {
    bool pressed = !((s >> i) & 1);          // active low, BTN1 = bit 0
    if (pressed) {
      if (cnt[i] < 255) cnt[i]++;
      if (cnt[i] == 2) on_button(i + 1);     // fires once per press (40 ms debounce)
    } else {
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

bool panel_tick() {
  poll_buttons();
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

void panel_draw_status(bool force) {
  if (!status_dirty && !force) return;
  status_dirty = false;
  char buf[48];
  snprintf(buf, sizeof(buf), "%-4s %-5s LEDs:%-8s A/D:%-4s%s",
           running ? "RUN" : "HALT", speed_txt[speed], view_txt[view], fpga_link_text(),
           mcp_found ? "" : " noBTN");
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