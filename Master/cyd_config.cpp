// cyd_config.cpp - CONFIG screen (button 1)
//
// The machine as it stands, left to right in PHYSICAL order (see place[]); the number is the slot. A bracket is 1.5 x 7 in, the CYD panel
// (board 6) is 3 x 7 in: 8 x 1.5 + 3 = 15 in = 240 pixels, so 16 pixels = 1 inch, both ways.
// Header band solid = a card is in the slot (SLOTS_POPULATED), outlined = empty, emulated here. The dots are the live bits,
// MSB at the top. Colors = the board type colors of the SOT deck.

#ifdef TARGET_CYD

#include "cyd_config.h"
#include "cyd_panel.h"
#include "cyd_remote.h"
#include "cyd_timetemp.h"
#include "net_link.h"
#include "j_link.h"
#include "definitions.h"
#include "display.h"
#include "sequencer.h"

#define IN 16                                   // pixels per inch
#define RGB565(r, g, b) ((((r) & 0xF8) << 8) | (((g) & 0xFC) << 3) | ((b) >> 3))
#define C_RELAY RGB565(0x2F, 0x5F, 0xE0)
#define C_TRANS RGB565(0x9A, 0x4E, 0xC8)
#define C_FPGA  RGB565(0x00, 0x99, 0x88)
#define C_CYD   RGB565(0xF2, 0xC2, 0x30)
#define C_ALU   RGB565(0xA9, 0xD1, 0x8E)
#define C_ESP   RGB565(0xC9, 0xC9, 0xC9)
#define OFF_DOT RGB565(0x30, 0x30, 0x30)
#define ON_DOT  RGB565(0xFF, 0x50, 0x30)

struct Board { const char* label; const char* name;   // label: two letters = one per column, else centered
               const char* plan; uint16_t color; uint8_t em; };
static const Board boards[9] = {
  {"M",   "M",         "Transistor/LS", C_TRANS, em_MReg},          // slot 1, see SLOT_M ... in definitions.h
  {"A D", "A, D",      "Relay",         C_RELAY, em_AReg},
  {"B C", "B, C",      "Transistor",    C_TRANS, em_BReg},
  {"X Y", "X, Y",      "Relay",         C_RELAY, em_XYReg},
  {"J",   "J",         "FPGA",          C_FPGA,  em_JReg},
  {"",    "PC, INST",  "CYD",           C_CYD,   em_CPCIR},
  {"+1",  "+1",        "ALU board",     C_ALU,   em_Incr},
  {"Mem", "Mem",       "UNO Q",         C_ESP,   em_Mem},
  {"ALU", "ALU",       "ALU board",     C_ALU,   em_ALU},
};
#define CPU 5                                   // index of the CYD
#define Y0  20
#define BH  (7 * IN)
#define BW  (3 * IN / 2)

static bool active = false, repaint = false;
static uint16_t shown_bits[9];
static uint16_t shown_pc, shown_inst;
static uint16_t shown_real;
static uint8_t shown_leds;
static const char* shown_card;
static const char* shown_slot[5];              // [1..4], the register boards
static const char* shown_mem;
static const char* shown_j;
static char shown_status[42];

bool HOT cfg_active() { return active; }

void cfg_repaint() { repaint = true; }

void cfg_toggle() {
  active = !active;
  if (active) repaint = true;
  else if (tt_active()) tt_repaint();
  else screen_invalidate();
  Serial.println(active ? "[cfg] CONFIG on the screen" : "[cfg] CONFIG closed");
}

// Physical order, left to right, by slot. Change it here when boards move.
static const uint8_t place[9] = {1, 2, 3, 4, 5, 7, 8, 9, 6};

static int board_x(int i) {                     // i = slot - 1
  int x = 0;
  for (int p = 0; p < 9 && place[p] != i + 1; p++) x += place[p] == CPU + 1 ? 2 * BW : BW;
  return x;
}

static bool is_real(int i) {
  return i == CPU || SLOT_CARD(i + 1);          // the CYD itself is always there
}

static uint16_t board_bits(int i) {
  switch (i) {
    case SLOT_M - 1:  return varValues[M_Rg];
    case SLOT_AD - 1: return (varValues[A_Rg] << 8) | (varValues[D_Rg] & 0xFF);
    case SLOT_BC - 1: return (varValues[B_Rg] << 8) | (varValues[C_Rg] & 0xFF);
    case 3: return varValues[XY_R];
    case 4: return varValues[J_Rg];
    case 6: return varValues[INCR];
    case 7: return ((varValues[Ad_B] & 0xFF) << 8) |                   // a: low address byte, d: the byte there
                   (varValues[Ad_B] < RC_MEM_SIZE ? memArray[varValues[Ad_B]] : 0);
    case 8: {                                                          // f: Z C S, r: result of the last ALU state
      static uint8_t result = 0;
      if (is_asserted(IALU)) result = varValues[Da_B] & 0xFF;
      return ((if_z() ? 0x80 : 0) | (if_c() ? 0x40 : 0) | (if_s() ? 0x20 : 0)) << 8 | result;
    }
  }
  return 0;
}

static void draw_bits(Adafruit_GFX& g, int i, uint16_t v, uint16_t changed) {
  int x = board_x(i);
  for (int b = 0; b < 16; b++) {
    if (!(changed & (0x8000 >> b))) continue;
    if (i == 8 && b >= 3 && b < 8) continue;                           // only three flags
    g.fillRect(x + (b < 8 ? 4 : 14), Y0 + 35 + (b % 8) * 9, 6, 6, v & (0x8000 >> b) ? ON_DOT : OFF_DOT);
  }
}

static void draw_board(Adafruit_GFX& g, int i) {
  const Board& b = boards[i];
  int x = board_x(i), w = i == CPU ? 2 * BW : BW;
  bool real = is_real(i);
  g.fillRect(x, Y0, w, BH, ILI9341_BLACK);
  if (real) g.fillRect(x + 1, Y0, w - 2, 20, b.color);
  g.drawRect(x + 1, Y0, w - 2, BH, b.color);
  g.drawFastHLine(x + 1, Y0 + 20, w - 2, b.color);
  g.setTextSize(2);
  g.setTextColor(real ? ILI9341_BLACK : ILI9341_WHITE);
  g.setCursor(x + w / 2 - 5, Y0 + 3);
  g.print(i + 1);
  if (i == CPU) {                                                      // the panel: display and buttons
    g.drawRect(x + 4, Y0 + 24, 40, 56, C_CYD);
    return;
  }
  g.setTextSize(1);
  g.setTextColor(ILI9341_WHITE);
  if (b.label[1] == ' ') {                                             // "A D": a letter over each column
    g.setCursor(x + 5, Y0 + 24);
    g.print(b.label[0]);
    g.setCursor(x + 15, Y0 + 24);
    g.print(b.label[2]);
  } else {
    g.setCursor(x + (w - 6 * (int)strlen(b.label) + 1) / 2, Y0 + 24);
    g.print(b.label);
  }
}

static void draw_cpu(Adafruit_GFX& g, uint8_t leds) {
  int x = board_x(CPU);
  char b[8];
  g.setTextSize(1);
  g.setTextColor(ILI9341_WHITE, ILI9341_BLACK);
  g.setCursor(x + 18, Y0 + 28);
  g.print("PC");
  snprintf(b, sizeof(b), "%04X", varValues[PC_R]);
  g.setCursor(x + 12, Y0 + 38);
  g.print(b);
  g.setTextColor(ILI9341_GREEN, ILI9341_BLACK);
  int idx = decode_opcode_index(varValues[INST] & 0xFF);
  snprintf(b, sizeof(b), "%02X", varValues[INST] & 0xFF);
  g.setCursor(x + 18, Y0 + 54);
  g.print(b);
  snprintf(b, sizeof(b), "%-5.5s", idx >= 0 ? inst_mnemonic[idx] : "?");
  g.setCursor(x + 9, Y0 + 66);
  g.print(b);
  static const uint16_t on[8] = {0x3BFF, 0x3BFF, 0xFFFF, 0x07E0, 0xFD20, 0xFD20, 0xFFFF, 0xF800};
  static const uint16_t dark[8] = {0x0008, 0x0008, 0x39E7, 0x0180, 0x4160, 0x4160, 0x39E7, 0x5000};
  for (int i = 0; i < 8; i++)
    g.fillCircle(x + 9 + (i % 4) * 10, Y0 + 90 + (i / 4) * 11, 3, leds & (0x80 >> i) ? on[i] : dark[i]);
}

static uint16_t real_mask() {
  uint16_t m = 0;
  for (int i = 0; i < 9; i++) if (is_real(i)) m |= 1 << i;
  return m;
}

static void draw_list(Adafruit_GFX& g) {
  g.fillRect(0, 140, 240, 128, ILI9341_BLACK);
  g.setTextSize(1);
  for (int p = 0; p < 9; p++) {
    int i = place[p] - 1, y = 142 + p * 14;
    bool real = is_real(i);
    if (real) g.fillRect(2, y - 1, 9, 9, boards[i].color);
    else      g.drawRect(2, y - 1, 9, 9, boards[i].color);
    g.setTextColor(ILI9341_WHITE);
    g.setCursor(18, y);
    g.print(i + 1);
    g.setCursor(32, y);
    g.print(boards[i].name);
    g.setTextColor(ILI9341_LIGHTGREY);
    g.setCursor(94, y);
    g.print(boards[i].plan);
    // a card in its slot: working with its relays, emulating in its ESP32, or not answering
    bool ok = i == CPU || slot_good(i + 1);
    g.setTextColor(!real ? ILI9341_LIGHTGREY : ok ? ILI9341_GREEN : ILI9341_RED);
    g.setCursor(180, y);
    if (real && i == 7) {                                              // the memory board has its own link
      g.setTextColor(net_mem_good() ? ILI9341_GREEN : ILI9341_RED);
      g.print(net_mem_text());
      continue;
    }
    if (real && i == 4) {                                              // and so has the FPGA
      g.setTextColor(j_good() ? ILI9341_GREEN : ILI9341_RED);
      g.print(j_text());
      continue;
    }
    g.print(!real ? "empty" : i == CPU ? "this CYD" : slot_text(i + 1));
  }
}

static void draw_status(Adafruit_GFX& g) {
  char b[42];
  panel_status_text(b, sizeof(b));
  g.fillRect(0, 274, 240, 10, ILI9341_BLACK);
  g.setTextSize(1);
  g.setTextColor(ILI9341_YELLOW);
  g.setCursor(4, 275);
  g.print(b);
}

static void draw_frame(Adafruit_GFX& g) {
  g.setTextSize(2);
  g.setTextColor(ILI9341_YELLOW);
  g.setCursor(4, 1);
  g.print("CONFIGURATION");
  g.setTextSize(1);
  g.setTextColor(ILI9341_LIGHTGREY);
  g.setCursor(180, 5);
  g.print("15 x 7 in");
  g.setCursor(4, 292);
  g.print("Solid = card in slot, outline = empty");
  g.setCursor(4, 306);
  g.print("Press CONFIG again to go back");
}

void cfg_paint(Adafruit_GFX& g) {
  g.fillRect(0, 0, 240, 320, ILI9341_BLACK);
  draw_frame(g);
  for (int i = 0; i < 9; i++) {
    draw_board(g, i);
    if (i != CPU) draw_bits(g, i, board_bits(i), 0xFFFF);
  }
  draw_cpu(g, panel_leds());
  draw_list(g);
  draw_status(g);
}

void cfg_tick() {
  static unsigned long last = 0;
  board_bits(8);                                                       // keeps the last ALU result
  if (!active || (!repaint && millis() - last < 100)) return;
  last = millis();
  uint16_t real = real_mask();
  uint8_t leds = panel_leds();
  char status[42];
  panel_status_text(status, sizeof(status));
  bool slots_changed = false;
  for (int s = 1; s <= 4; s++) slots_changed |= slot_text(s) != shown_slot[s];
  if (repaint) {
    cfg_paint(display);
    for (int i = 0; i < 9; i++) shown_bits[i] = board_bits(i);
  } else {
    if (real != shown_real) {                                          // a board joined or left
      for (int i = 0; i < 9; i++) {
        if (!((real ^ shown_real) & (1 << i))) continue;
        draw_board(display, i);
        draw_bits(display, i, shown_bits[i], 0xFFFF);
      }
      draw_list(display);
    } else if (relay_text() != shown_card || slots_changed || net_mem_text() != shown_mem || j_text() != shown_j) draw_list(display);
    for (int i = 0; i < 9; i++) {
      uint16_t v = board_bits(i);
      if (i != CPU && v != shown_bits[i]) draw_bits(display, i, v, v ^ shown_bits[i]);
      shown_bits[i] = v;
    }
    if (varValues[PC_R] != shown_pc || varValues[INST] != shown_inst || leds != shown_leds) draw_cpu(display, leds);
    if (strcmp(status, shown_status)) draw_status(display);
  }
  repaint = false;
  shown_real = real;
  shown_leds = leds;
  shown_card = relay_text();
  for (int s = 1; s <= 4; s++) shown_slot[s] = slot_text(s);
  shown_mem = net_mem_text();
  shown_j = j_text();
  shown_pc = varValues[PC_R];
  shown_inst = varValues[INST];
  strcpy(shown_status, status);
}

#endif // TARGET_CYD
