// selftest.cpp - Checks the emulated computer against a separate model of the instruction set
//
// The computer runs state by state, through its control signals, buses and registers (run_state).
// The model below knows nothing about states or signals: it only says what each instruction must do,
// written from the instruction slides (D2.1 to D2.5 and D7.1 in doc/SOT_Relay_Computer.pptx).
//
//   1. Every opcode, 0x00 to 0xFF, with random registers, flags, switches and memory
//   2. Random programs, to catch anything one instruction leaves behind for the next
//   3. One program that uses every kind of instruction and ends in HALT, with known answers
//
// After each instruction all registers, the flags, the whole memory and the number of clock states
// must match.

#ifdef TARGET_CYD

#include "definitions.h"
#include "cyd_panel.h"
#include "cyd_remote.h"
#include "cyd_timetemp.h"
#include "selftest.h"
#include "net_link.h"
#include "pc_link.h"

void run_state();             // Master.ino

struct Model {
  uint8_t r8[4];              // A B C D
  uint16_t m, xy, j, pc;
  bool z, c, s, halted;
  uint8_t mem[RC_MEM_SIZE];
};

static Model model;
static const char* result_text = "";
static uint32_t checks, fails;

const char* selftest_text() { return result_text; }

// ---------------------------------------------------------------- the model
static uint8_t model_read(uint16_t addr) { return addr < RC_MEM_SIZE ? model.mem[addr] : 0; }

static uint8_t get8(uint8_t n) {          // A B C D M1 M2 X Y
  switch (n) {
    case 4: return model.m >> 8;
    case 5: return model.m & 0xFF;
    case 6: return model.xy >> 8;
    case 7: return model.xy & 0xFF;
  }
  return model.r8[n];
}

static void put8(uint8_t n, uint8_t v) {
  switch (n) {
    case 4: model.m  = (model.m  & 0x00FF) | (v << 8); break;
    case 5: model.m  = (model.m  & 0xFF00) | v;        break;
    case 6: model.xy = (model.xy & 0x00FF) | (v << 8); break;
    case 7: model.xy = (model.xy & 0xFF00) | v;        break;
    default: model.r8[n] = v;
  }
}

// Runs one instruction in the model; returns how many clock states it must take
static int model_step() {
  uint8_t op = model_read(model.pc++);

  if (op < 0x40) {                                         // MOV8: onto itself = clear
    uint8_t d = op >> 3, s = op & 7;
    put8(d, d == s ? 0 : get8(s));
    return 8;
  }
  if (op < 0x80) {                                         // SETAB, -16..15
    int v = op & 31;
    if (v > 15) v -= 32;
    model.r8[(op >> 5) & 1] = (uint8_t)v;
    return 8;
  }
  if (op < 0x90) {                                         // ALU on B and C, into A or D
    int b = model.r8[1], c = model.r8[2], r = 0;
    bool cy = false;
    switch (op & 7) {
      case 1: r = b + c; cy = r > 255;  break;
      case 2: r = b + 1; cy = b == 255; break;
      case 3: r = b & c;                break;
      case 4: r = b | c;                break;
      case 5: r = b ^ c;                break;
      case 6: r = 255 - b;              break;
      case 7: r = b * 2; cy = b >= 128; break;
    }
    r %= 256;
    model.r8[op >= 0x88 ? 3 : 0] = r;
    model.z = r == 0;
    model.s = r >= 128;
    model.c = cy;
    return 8;
  }
  if (op >= 0x90 && op <= 0x93) { model.r8[op - 0x90] = model_read(model.m); return 12; }        // LOAD
  if (op >= 0x98 && op <= 0x9B) {                                                                // STORE
    if (model.m < RC_MEM_SIZE) model.mem[model.m] = model.r8[op - 0x98];
    return 12;
  }
  switch (op) {
    case 0xA0: model.xy = model.m;          return 10;     // MOV16 into XY
    case 0xA1: model.xy = 0;                return 10;     //   onto itself = clear
    case 0xA2: model.xy = model.j;          return 10;
    case 0xA3: model.xy = front_switches;   return 10;
    case 0xA4: model.pc = model.m;          return 10;     // MOV16 into PC
    case 0xA5: model.pc = model.xy;         return 10;     //   return
    case 0xA6: model.pc = model.j;          return 10;
    case 0xA7: model.pc = front_switches;   return 10;
    case 0xAC: model.r8[0] = front_switches & 0xFF; return 10;   // LDSW
    case 0xAD: model.r8[3] = front_switches & 0xFF; return 10;
    case 0xAE: model.halted = true;         return 10;     // HALT
    case 0xAF: model.halted = true; model.pc = front_switches; return 10;
    case 0xB0: model.xy++;                  return 14;     // INCXY
  }
  if (op >= 0xC0) {                                        // GOTO: 11 d s c z n x
    uint16_t a = model_read(model.pc++) << 8;
    a |= model_read(model.pc++);
    if (op & 32) model.j = a; else model.m = a;
    if (op & 1) model.xy = model.pc;
    if (((op & 16) && model.s) || ((op & 8) && model.c) || ((op & 4) && model.z) || ((op & 2) && !model.z))
      model.pc = model.j;
    return 24;
  }
  return 24;                                               // not an instruction: nothing happens
}

// ---------------------------------------------------------------- comparing
static void model_from_machine() {
  for (int i = 0; i < 4; i++) model.r8[i] = varValues[A_Rg + i];
  model.m = varValues[M_Rg];  model.xy = varValues[XY_R];
  model.j = varValues[J_Rg];  model.pc = varValues[PC_R];
  model.z = if_z();  model.c = if_c();  model.s = if_s();
  model.halted = false;
  memcpy(model.mem, memArray, RC_MEM_SIZE);
}

// Both run one instruction; false = they disagree
static bool step_and_compare(const char* what) {
  uint16_t at = varValues[PC_R];
  uint8_t op = at < RC_MEM_SIZE ? memArray[at] : 0;
  HALT = 0;
  int states = (state == 0) ? 1 : 0;     // state 0 already ran at the end of the previous instruction
  do {
    run_state();                         // stops when the next instruction's state 0 has run
    states++;
  } while (!(states > 1 && state == 0) && states < 40);
  states--;
  int want = model_step();

  bool ok = states == want && (HALT != 0) == model.halted &&
            varValues[M_Rg] == model.m && varValues[XY_R] == model.xy &&
            varValues[J_Rg] == model.j && varValues[PC_R] == model.pc &&
            if_z() == model.z && if_c() == model.c && if_s() == model.s &&
            memcmp(memArray, model.mem, RC_MEM_SIZE) == 0;
  for (int i = 0; i < 4; i++) ok = ok && varValues[A_Rg + i] == model.r8[i];
  checks++;
  if (!ok) {
    fails++;
    if (fails <= 10) {
      Serial.printf("[test] FAIL %s: opcode %02X at %04X, %d states (want %d)\n", what, op, at, states, want);
      Serial.printf("   got  A=%02X B=%02X C=%02X D=%02X M=%04X XY=%04X J=%04X PC=%04X ZCS=%d%d%d\n",
                    varValues[A_Rg], varValues[B_Rg], varValues[C_Rg], varValues[D_Rg], varValues[M_Rg],
                    varValues[XY_R], varValues[J_Rg], varValues[PC_R], if_z(), if_c(), if_s());
      Serial.printf("   want A=%02X B=%02X C=%02X D=%02X M=%04X XY=%04X J=%04X PC=%04X ZCS=%d%d%d\n",
                    model.r8[0], model.r8[1], model.r8[2], model.r8[3], model.m,
                    model.xy, model.j, model.pc, model.z, model.c, model.s);
    }
  }
  return ok;
}

static uint16_t random_addr() { return random(4) ? random(RC_MEM_SIZE) : random(0x10000); }

static void random_machine() {
  for (int i = 0; i < VarName_Count; i++) varValues[i] = 0;
  for (int i = 0; i < 4; i++) varValues[A_Rg + i] = random(256);
  if (random(4) == 0) varValues[C_Rg] = varValues[B_Rg];        // makes zero results likely
  varValues[M_Rg] = random_addr();
  varValues[XY_R] = random(8) ? random_addr() : 0xFFFF;
  varValues[J_Rg] = random_addr();
  set_z(random(2)); set_c(random(2)); set_s(random(2));
  front_switches = random_addr();
  uint32_t x = random(1, 0x7FFFFFFF);                            // xorshift: random() is slow for 4096 bytes
  for (int i = 0; i < RC_MEM_SIZE; i++) {
    x ^= x << 13; x ^= x >> 17; x ^= x << 5;
    memArray[i] = x >> 24;
  }
  state = -1;
}

// ---------------------------------------------------------------- part 3: one known program
static const uint8_t program[] = {
  0xC0, 0x00, 0x70,   // 00  LDI M, 0070
  0x45, 0x63, 0x10,   // 03  A = 5, B = 3, C = A
  0x89, 0x9B,         // 06  D = B + C = 8, store D at 70
  0x5F, 0x10,         // 08  A = -1, C = A
  0x81, 0x08,         // 0A  loop: A = B + C (B - 1), B = A
  0xE2, 0x00, 0x0A,   // 0C        jump to loop while not zero
  0xE5, 0x00, 0x40,   // 0F  call 0040 if zero
  0xE7, 0x00, 0x48,   // 12  call 0048
  0xC0, 0x00, 0x70,   // 15  LDI M, 0070
  0x91, 0x92,         // 18  B, C = memory at 70 (8)
  0x85,               // 1A  A = B xor C = 0
  0xE4, 0x00, 0x20,   // 1B  jump to 20 if zero
  0xAE, 0xAE,         // 1E  (skipped)
  0x87, 0x86, 0x83, 0x84, 0x82, 0x80,   // 20  SHL, NOT, AND, OR, INC, CLR into A
  0xAD,               // 26  D = switches
  0xAE                // 27  HALT
};
static const uint8_t sub_40[] = {     // stores the switches at 71
  0xC0, 0x00, 0x71, 0xAC, 0x98, 0xA5  // LDI M, 0071; A = switches; store A; return
};
static const uint8_t sub_48[] = {     // stores its own return address + 1 at 72 and 73
  0x16, 0x1F,                         // C = X, D = Y
  0xC0, 0x00, 0x72, 0xB0,             // LDI M, 0072; XY = XY + 1
  0x06, 0x98,                         // A = X, store A
  0xC0, 0x00, 0x73,                   // LDI M, 0073
  0x07, 0x98,                         // A = Y, store A
  0x32, 0x3B, 0xA5                    // X = C, Y = D, return
};

static bool known_program() {
  for (int i = 0; i < VarName_Count; i++) varValues[i] = 0;
  memset(memArray, 0, RC_MEM_SIZE);
  memcpy(memArray, program, sizeof(program));
  memcpy(memArray + 0x40, sub_40, sizeof(sub_40));
  memcpy(memArray + 0x48, sub_48, sizeof(sub_48));
  front_switches = 0x005A;
  state = -1;
  model_from_machine();
  int n = 0;
  bool same = true;
  do { same = step_and_compare("program") && same; n++; } while (!HALT && n < 200);
  bool ok = same && HALT && varValues[PC_R] == 0x28 && memArray[0x70] == 0x08 && memArray[0x71] == 0x5A &&
            memArray[0x72] == 0x00 && memArray[0x73] == 0x16 && (varValues[D_Rg] & 0xFF) == 0x5A &&
            varValues[A_Rg] == 0 && if_z();
  Serial.printf("[test] program: %d instructions, halted at PC=%04X, memory 70..73 = %02X %02X %02X %02X: %s\n", n,
                varValues[PC_R], memArray[0x70], memArray[0x71], memArray[0x72], memArray[0x73], ok ? "PASS" : "FAIL");
  if (!ok) fails++;
  return ok;
}

// ---------------------------------------------------------------- run everything
extern bool decode_quiet;

bool selftest_run() {
  if (tt_active()) { Serial.println("[test] press button 7 (RC) first"); return false; }
  relay_off();                               // test the CYD itself, never the relays; the card is linked again afterwards
  if (!ALL_EMULATED) {
    Serial.println("[test] needs full emulation: build and upload env cyd_full");
    return false;
  }
  static uint8_t saved_mem[RC_MEM_SIZE];
  memcpy(saved_mem, memArray, RC_MEM_SIZE);
  uint16_t saved_sw = front_switches;
  int saved_rest = rest_time;
  rest_time = 0;
  decode_quiet = true;
  checks = fails = 0;
  unsigned long t0 = millis();

  const int TRIALS = 40;
  int bad_opcodes = 0;
  for (int op = 0; op < 256; op++) {
    uint32_t before = fails;
    for (int t = 0; t < TRIALS; t++) {
      random_machine();
      uint16_t pc = random(RC_MEM_SIZE - 2);
      varValues[PC_R] = pc;
      memArray[pc] = op;
      model_from_machine();
      step_and_compare("opcode");
    }
    if (fails != before) bad_opcodes++;
  }
  Serial.printf("[test] opcodes: %d of 256 correct, %d random trials each\n", 256 - bad_opcodes, TRIALS);

  int bad_programs = 0;
  for (int p = 0; p < 40; p++) {
    random_machine();
    varValues[PC_R] = random(RC_MEM_SIZE);
    model_from_machine();
    for (int i = 0; i < 100; i++) {
      if (varValues[PC_R] >= RC_MEM_SIZE) varValues[PC_R] = model.pc = random(RC_MEM_SIZE);   // stay in memory
      model.halted = false;
      if (!step_and_compare("random program")) { bad_programs++; break; }
    }
  }
  Serial.printf("[test] random programs: %d of 40 correct, 100 instructions each\n", 40 - bad_programs);

  known_program();

  bool ok = fails == 0;
  Serial.printf("[test] %s: %lu instructions checked, %lu wrong, %lu ms\n", ok ? "PASS" : "FAIL",
                (unsigned long)checks, (unsigned long)fails, millis() - t0);
  result_text = ok ? "PASS" : "FAIL";
  decode_quiet = false;
  rest_time = saved_rest;
  front_switches = saved_sw;
  memcpy(memArray, saved_mem, RC_MEM_SIZE);
  panel_reset();
  return ok;
}

// ---------------------------------------------------------------- serial commands
void serial_commands(bool waiting) {
  static char line[100];
  static uint8_t len = 0;
  static bool kept = false;            // a complete line that has to wait until the clock state is finished
  if (kept && waiting) {
    if (line[0] == '@') pc_link_heard();   // noise, or a PC at another speed, does not count
    return;
  }
  while (kept || Serial.available()) {
    char ch = kept ? '\n' : Serial.read();
    kept = false;
    if (ch != '\n' && ch != '\r') {
      if (len < sizeof(line) - 1) line[len++] = ch;
      continue;
    }
    if (len == 0) continue;
    line[len] = 0;
    if (waiting && !pc_link_urgent(line)) { kept = true; return; }
    len = 0;
    if (line[0] == '@') {
      pc_link_command(line);
    } else if (line[0] >= '1' && line[0] <= '8') {
      panel_button(line[0] - '0');
    } else if (line[0] == 't') {
      selftest_run();
#ifdef WIFI_LINK
    } else if (line[0] == 'n') {
      net_command(line + 1);
#endif
    } else if (line[0] == 's') {
      panel_step_state();
    } else if (line[0] == 'r' && !tt_active()) {
      panel_reset();
    } else if (line[0] == 'f' && !tt_active()) {
      if (!FPGA_AD) Serial.println("[panel] A and D are not in the FPGA: no bridge to find");
      else fpga_link();
#ifdef TT_SHOT
    } else if (line[0] == 'p') {
      tt_shot();
#endif
    } else if (line[0] == 'w') {
      front_switches = strtoul(line + 1, NULL, 16);
      Serial.printf("[panel] switches = %04X\n", front_switches);
    } else {
      Serial.println("Commands (press Enter after each):");
      Serial.println("  1..8   same as panel buttons: 1 CONFIG, 2 DETAIL, 3 RESET (use r here),");
      Serial.println("         4 GO/STOP, 5 RUN/ST, 6 STEP (running: speed), 7 RC/TT, 8 RELAY");
      Serial.println("  s      step one clock state (panel: hold button 6)");
      Serial.println("  t      self-test");
      Serial.println("  r      reset (panel: hold button 3 for 1 s)");
      Serial.println("  f      find the FPGA A/D bridge again");
      Serial.println("  w1234  set the front panel switches (hex)");
    }
  }
}

#endif // TARGET_CYD
