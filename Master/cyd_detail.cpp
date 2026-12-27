// cyd_detail.cpp - DETAIL screen (button 2): everything about the current instruction
//
// Followed from its decode (state 4) until the next one is decoded. Running at FAST, a finished
// instruction is shown twice a second; at slow speed or stepping, every state is.
// Timing chart: one row per control signal, one column per clock state. Cyan = select (drives a bus),
// yellow = load (takes from a bus); selects act first in every state, then loads.

#ifdef TARGET_CYD

#include "cyd_detail.h"
#include "cyd_panel.h"
#include "cyd_timetemp.h"
#include "definitions.h"
#include "display.h"
#include "sequencer.h"

struct Snap {
  bool valid, done;
  uint8_t op, hi, lo, state;          // hi, lo = the two bytes after a GOTO
  uint16_t addr;
  uint16_t before[VarName_Count], after[VarName_Count];
  uint8_t bits[68][3];
};
static Snap live, finished;
static bool active = false, repaint = false, dirty = false;

bool HOT dtl_active() { return active; }

void dtl_repaint() { repaint = true; }

void dtl_toggle() {
  active = !active;
  if (active) repaint = true;
  else if (tt_active()) tt_repaint();
  else screen_invalidate();
  Serial.println(active ? "[detail] DETAIL on the screen" : "[detail] DETAIL closed");
}

static uint8_t HOT mem_at(uint16_t a) { return a < RC_MEM_SIZE ? memArray[a] : 0; }

void dtl_forget() { live.valid = finished.valid = false; dirty = true; }

void HOT dtl_after_state() {
  if (state == 4) {
    live.valid = true;
    live.done = false;
    live.op = varValues[INST] & 0xFF;
    live.addr = varValues[PC_R];
    live.hi = mem_at(live.addr + 1);
    live.lo = mem_at(live.addr + 2);
    memcpy(live.before, varValues, sizeof(live.before));
    memcpy(live.bits, tbits, sizeof(live.bits));
  }
  if (live.valid && !live.done && state >= 4 && state < 24) {
    memcpy(live.after, varValues, sizeof(live.after));
    live.state = state;
  }
  if ((state == 0 || state > 23) && live.valid && !live.done) {   // the next fetch has started
    live.done = true;
    finished = live;
  }
  dirty = true;
}

// ---------------------------------------------------------------- the words
static const char* const R8[]   = {"A", "B", "C", "D", "M1", "M2", "X", "Y"};
static const char* const r8[]   = {"a", "b", "c", "d", "m1", "m2", "x", "y"};
static const char* const FCT[]  = {"CLR", "ADD", "INC", "AND", "OR", "XOR", "NOT", "SHL"};
static const char* const fct[]  = {"clr", "add", "inc", "and", "orr", "eor", "not", "shl"};
static const char* const SRC[]  = {"M", "XY", "J", "switches"};
static const char* const src[]  = {"m", "xy", "j", "sw"};

static uint8_t get8(const uint16_t* v, int r) {
  switch (r) {
    case 0: return v[A_Rg];
    case 1: return v[B_Rg];
    case 2: return v[C_Rg];
    case 3: return v[D_Rg];
    case 4: return v[M_Rg] >> 8;
    case 5: return v[M_Rg];
    case 6: return v[XY_R] >> 8;
  }
  return v[XY_R];
}

static void bin(char* out, uint8_t v, int n) {
  for (int i = 0; i < n; i++) out[i] = v & (1 << (n - 1 - i)) ? '1' : '0';
  out[n] = 0;
}

struct Words {
  char code[21], fields[41], text[3][41];
  int states;
};

static void explain(const Snap& s, Words& w) {
  const uint16_t* v = s.before;
  uint8_t op = s.op, rr = op & 3;
  char b1[6], b2[6];
  memset(&w, 0, sizeof(w));
  #define SAY(n, ...) snprintf(w.text[n], sizeof(w.text[n]), __VA_ARGS__)
  #define CODE(...) snprintf(w.code, sizeof(w.code), __VA_ARGS__)
  #define FIELDS(...) snprintf(w.fields, sizeof(w.fields), __VA_ARGS__)

  if ((op & 0xC0) == 0x00) {
    int d = (op >> 3) & 7, r = op & 7;
    w.states = 8;
    CODE("mov %s,%s", r8[d], r8[r]);
    bin(b1, d, 3); bin(b2, r, 3);
    FIELDS("to ddd=%s %s   from sss=%s %s", b1, R8[d], b2, R8[r]);
    if (d == r) SAY(0, "%s onto itself: clears %s to 0.", R8[d], R8[d]);
    else        SAY(0, "Copy %s (%02X) into %s.", R8[r], get8(v, r), R8[d]);

  } else if ((op & 0xC0) == 0x40) {
    int n = op & 0x1F;
    if (n & 0x10) n -= 32;
    const char* to = op & 0x20 ? "B" : "A";
    w.states = 8;
    CODE("ldi %c,%d", op & 0x20 ? 'b' : 'a', n);
    bin(b1, op & 0x1F, 5);
    FIELDS("r=%d %s   vvvvv=%s %d", (op >> 5) & 1, to, b1, n);
    SAY(0, "Put the number %d (%02X) into %s.", n, n & 0xFF, to);
    SAY(1, "The number is inside the instruction:");
    SAY(2, "5 bits, from -16 to 15.");

  } else if ((op & 0xF0) == 0x80) {
    int f = op & 7;
    const char* to = op & 8 ? "D" : "A";
    uint8_t b = v[B_Rg], c = v[C_Rg];
    uint8_t res[] = {0, (uint8_t)(b + c), (uint8_t)(b + 1), (uint8_t)(b & c), (uint8_t)(b | c),
                     (uint8_t)(b ^ c), (uint8_t)~b, (uint8_t)(b << 1)};
    w.states = 8;
    CODE("%s %c", fct[f], op & 8 ? 'd' : 'a');
    bin(b1, f, 3);
    FIELDS("r=%d %s   fff=%s %s", (op >> 3) & 1, to, b1, FCT[f]);
    switch (f) {
      case 0: SAY(0, "Set %s to 0.", to); break;
      case 1: SAY(0, "%s = B + C = %02X + %02X = %02X", to, b, c, res[f]); break;
      case 2: SAY(0, "%s = B + 1 = %02X + 1 = %02X", to, b, res[f]); break;
      case 6: SAY(0, "%s = every bit of B flipped: %02X > %02X", to, b, res[f]); break;
      case 7: SAY(0, "%s = B moved one bit left: %02X > %02X", to, b, res[f]); break;
      default: SAY(0, "%s = B %s C = %02X %s %02X = %02X", to, FCT[f], b, FCT[f], c, res[f]);
    }
    SAY(1, "The ALU always works on B and C.");
    SAY(2, "It also sets the flags Z, C and S.");

  } else if ((op & 0xFC) == 0x90 || (op & 0xFC) == 0x98) {
    bool store = op & 8;
    w.states = 12;
    CODE("%s %s", store ? "str" : "ldr", r8[rr]);
    bin(b1, rr, 2);
    FIELDS("rr=%s %s   address = M", b1, R8[rr]);
    if (store) SAY(0, "Write %s (%02X) to memory at M (%04X).", R8[rr], get8(v, rr), v[M_Rg]);
    else       SAY(0, "Read memory at M (%04X) into %s.", v[M_Rg], R8[rr]);
    if (v[M_Rg] >= RC_MEM_SIZE) SAY(1, "No memory there: only 0000 to %04X.", RC_MEM_SIZE - 1);

  } else if ((op & 0xF8) == 0xA0) {
    bool pc = op & 4;
    const uint16_t val[] = {v[M_Rg], v[XY_R], v[J_Rg], front_switches};
    w.states = 10;
    if (op == 0xA5) CODE("rts");
    else            CODE("mov16 %s,%s", pc ? "pc" : "xy", src[rr]);
    bin(b1, rr, 2);
    FIELDS("d=%d %s   ss=%s %s", pc, pc ? "PC" : "XY", b1, SRC[rr]);
    if (op == 0xA5)      SAY(0, "Return: jump to XY (%04X).", val[1]);
    else if (op == 0xA1) SAY(0, "XY onto itself: clears XY to 0.");
    else if (pc)         SAY(0, "Jump to the address in %s (%04X).", SRC[rr], val[rr]);
    else                 SAY(0, "Copy %s (%04X) into XY.", SRC[rr], val[rr]);
    SAY(1, "All 16 bits go over the address bus.");

  } else if ((op & 0xFE) == 0xAC) {
    const char* to = op & 1 ? "D" : "A";
    w.states = 10;
    CODE("ldsw %c", op & 1 ? 'd' : 'a');
    FIELDS("d=%d %s", op & 1, to);
    SAY(0, "Copy the front switches (%02X) into %s.", front_switches & 0xFF, to);

  } else if ((op & 0xFE) == 0xAE) {
    w.states = 10;
    CODE(op & 1 ? "hlt sw" : "hlt");
    FIELDS("r=%d", op & 1);
    SAY(0, "Stop the computer.");
    if (op & 1) SAY(1, "Go on from the switches (%04X).", front_switches);

  } else if (op == 0xB0) {
    w.states = 14;
    CODE("ixy");
    FIELDS("no fields");
    SAY(0, "Add 1 to XY: %04X > %04X.", v[XY_R], (uint16_t)(v[XY_R] + 1));
    SAY(1, "The incrementer does it, not the ALU.");

  } else if ((op & 0xC0) == 0xC0) {
    bool to_j = op & 0x20, call = op & 1;
    uint16_t a = s.hi << 8 | s.lo, target = to_j ? a : v[J_Rg];
    uint8_t f = v[Flgs], cond = op & 0x1E;
    bool z = f & 4, always = (op & 6) == 6;
    // flags as they were when this instruction was decoded: same test as the hardware
    bool fs, fc;
    { uint16_t keep = varValues[Flgs]; varValues[Flgs] = f; fs = if_s(); fc = if_c(); z = if_z(); varValues[Flgs] = keep; }
    bool taken = ((op & 0x10) && fs) || ((op & 8) && fc) || ((op & 4) && z) || ((op & 2) && !z);
    w.states = 24;
    FIELDS("d=%d %s  s=%d c=%d z=%d n=%d  x=%d", to_j, to_j ? "J" : "M", (op >> 4) & 1, (op >> 3) & 1,
           (op >> 2) & 1, (op >> 1) & 1, call);
    if (!cond || !to_j) CODE("lwi %c,%04X", to_j ? 'j' : 'm', a);
    else                CODE("%s%s %04X", call ? "bl" : "b", always ? "" : "cc", a);
    SAY(0, "Load the next two bytes (%04X) into %s.", a, to_j ? "J" : "M");
    if (always) SAY(1, "Then jump to J (%04X), always.", target);
    else if (cond) {
      char c[24] = "";
      if (op & 0x10) strcat(c, "S ");
      if (op & 0x08) strcat(c, "C ");
      if (op & 0x04) strcat(c, "Z ");
      if (op & 0x02) strcat(c, "not-Z ");
      SAY(1, "Jump to %04X if %s: %s", target, c, taken ? "YES" : "no");
    } else SAY(1, "No condition is chosen: no jump.");
    if (call) SAY(2, "The return address goes into XY.");

  } else {
    w.states = 24;
    CODE("? %02X", op);
    FIELDS("no such pattern");
    SAY(0, "Not an instruction: it does nothing.");
  }
}

static void changes(const Snap& s, char out[2][41]) {
  static const struct { const char* name; uint8_t var; bool wide; } r[] = {
    {"A", A_Rg, false}, {"B", B_Rg, false}, {"C", C_Rg, false}, {"D", D_Rg, false}, {"M", M_Rg, true},
    {"XY", XY_R, true}, {"J", J_Rg, true}, {"PC", PC_R, true}};
  int line = 0;
  out[0][0] = out[1][0] = 0;
  for (auto& x : r) {
    uint16_t a = s.before[x.var], b = s.after[x.var];
    if (!x.wide) { a &= 0xFF; b &= 0xFF; }
    if (a == b) continue;
    char t[20];
    snprintf(t, sizeof(t), x.wide ? "%s %04X>%04X  " : "%s %02X>%02X  ", x.name, a, b);
    if (strlen(out[line]) + strlen(t) > 32 && line == 0) line = 1;
    if (strlen(out[line]) + strlen(t) <= 40) strcat(out[line], t);
  }
  if (!out[0][0]) strcpy(out[0], "nothing yet");
}

// ---------------------------------------------------------------- drawing: fixed-width text over itself
static void put(Adafruit_GFX& g, int y, uint16_t col, const char* s, int size = 1) {
  char b[41];
  int width = size == 1 ? 39 : 19;
  snprintf(b, sizeof(b), "%-*.*s", width, width, s);
  g.setTextSize(size);
  g.setTextColor(col, ILI9341_BLACK);
  g.setCursor(4, y);
  g.print(b);
}

static bool is_select(int sig) {
  return sig == SPC || sig == SIC || sig == I2B || sig == MER || (sig >= SEJ && sig <= SEM) ||
         (sig >= RSD && sig <= RSA) || sig == IALU || sig == CL || sig >= SHL;
}

#define ROWS 11
#define ROW_H 10
#define CH_X 34
#define CH_Y 160
#define CH_W 8

static void draw_chart(Adafruit_GFX& g, const Snap& s, int states) {
  // in the order things happen: by first state, selects before loads
  int sig[ROWS], n = 0;
  for (int st = 0; st < 24; st++)
    for (int pass = 0; pass < 2; pass++)
      for (int i = 0; i < 68 && n < ROWS; i++) {
        if ((i >= AT14 && i <= IGTP && i != IALU) || is_select(i) != (pass == 0)) continue;
        if (!(s.bits[i][st / 8] & (0x80 >> (st % 8)))) continue;
        bool have = false;
        for (int k = 0; k < n; k++) have |= sig[k] == i;
        if (!have) sig[n++] = i;
      }
  for (int r = 0; r < ROWS; r++) {
    char b[6];
    snprintf(b, sizeof(b), "%-4s", r < n ? BitFieldNames[sig[r]] : "");
    g.setTextSize(1);
    g.setTextColor(r < n && !is_select(sig[r]) ? ILI9341_YELLOW : ILI9341_CYAN, ILI9341_BLACK);
    g.setCursor(4, CH_Y + r * ROW_H);
    g.print(b);
    for (int st = 0; st < 24; st++) {
      bool now = !s.done && st == s.state;
      bool on = r < n && (s.bits[sig[r]][st / 8] & (0x80 >> (st % 8)));
      uint16_t col = on ? (is_select(sig[r]) ? ILI9341_CYAN : ILI9341_YELLOW)
                        : now ? 0x4208 : st < states && r < n ? 0x1082 : ILI9341_BLACK;
      g.fillRect(CH_X + st * CH_W, CH_Y + r * ROW_H, CH_W - 1, ROW_H - 2, col);
    }
  }
  g.setTextSize(1);
  for (int st = 0; st < 24; st++) {
    bool now = !s.done && st == s.state;
    g.setTextColor(st >= states ? ILI9341_BLACK : now ? ILI9341_GREEN : ILI9341_DARKGREY, ILI9341_BLACK);
    g.setCursor(CH_X + st * CH_W + 1, CH_Y + ROWS * ROW_H + 1);
    g.print(st % 10);
  }
}

static void draw(Adafruit_GFX& g, const Snap& s) {
  char b[60], c[10], line[42];
  if (!s.valid) {
    put(g, 22, ILI9341_WHITE, "Waiting", 2);
    put(g, 46, ILI9341_LIGHTGREY, "No instruction decoded yet:");
    put(g, 58, ILI9341_LIGHTGREY, "press GO, or RUN/ST and then STEP.");
  } else {
    Words w;
    explain(s, w);
    int idx = decode_opcode_index(s.op);
    g.setTextSize(1);
    g.setTextColor(ILI9341_LIGHTGREY, ILI9341_BLACK);
    g.setCursor(150, 5);
    snprintf(b, sizeof(b), "address %04X", s.addr);
    g.print(b);
    put(g, 22, ILI9341_GREEN, w.code, 2);
    bin(c, s.op, 8);
    snprintf(b, sizeof(b), "Code %02X = %s  form %s", s.op, c, idx >= 0 ? inst_pattern[idx] : "none");
    put(g, 44, ILI9341_WHITE, b);
    put(g, 56, ILI9341_LIGHTGREY, w.fields);
    for (int i = 0; i < 3; i++) put(g, 72 + i * 12, ILI9341_WHITE, w.text[i]);
    char ch[2][41];
    changes(s, ch);
    snprintf(b, sizeof(b), "Change %s", ch[0]);
    put(g, 110, ILI9341_ORANGE, b);
    snprintf(b, sizeof(b), "       %s", ch[1]);
    put(g, 122, ILI9341_ORANGE, b);
    uint16_t keep = varValues[Flgs];
    varValues[Flgs] = s.after[Flgs];
    bool z = if_z(), cy = if_c(), sn = if_s();
    varValues[Flgs] = keep;
    if (s.done) snprintf(b, sizeof(b), "Flags Z=%d C=%d S=%d   done, %d states", z, cy, sn, w.states);
    else        snprintf(b, sizeof(b), "Flags Z=%d C=%d S=%d   state %d (0 to %d)", z, cy, sn, s.state, w.states - 1);
    put(g, 140, ILI9341_WHITE, b);
    draw_chart(g, s, w.states);
  }
  panel_status_text(line, sizeof(line));
  put(g, 292, ILI9341_YELLOW, line);
}

static void frame(Adafruit_GFX& g) {
  g.fillRect(0, 0, 240, 320, ILI9341_BLACK);
  put(g, 2, ILI9341_YELLOW, "DETAIL", 2);
  g.setTextSize(1);
  g.setTextColor(ILI9341_CYAN);
  g.setCursor(4, 281);
  g.print("Blue drives a bus,");
  g.setTextColor(ILI9341_YELLOW);
  g.setCursor(118, 281);
  g.print("yellow loads from it");
  g.setTextColor(ILI9341_LIGHTGREY);
  g.setCursor(4, 306);
  g.print("Press DETAIL again to go back");
}

static const Snap& to_show() { return panel_fast() && finished.valid ? finished : live; }

void dtl_paint(Adafruit_GFX& g) {
  frame(g);
  draw(g, to_show());
}

void dtl_tick() {
  static unsigned long last = 0;
  static bool was_running = false;
  static bool was_valid = false;
  if (!active || (panel_stepping() && !repaint)) return;   // draw once the step is complete
  if (panel_running() != was_running) { was_running = !was_running; dirty = true; }
  if (!repaint && (!dirty || millis() - last < (panel_fast() ? 500 : 60))) return;
  last = millis();
  dirty = false;
  const Snap& s = to_show();
  if (repaint || s.valid != was_valid) dtl_paint(display);
  else draw(display, s);
  was_valid = s.valid;
  repaint = false;
}

#endif // TARGET_CYD
