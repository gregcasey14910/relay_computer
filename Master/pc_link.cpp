// pc_link.cpp - Serial link to the PC program PC_RC_CTRL (see pc_link.h)
//
//   PC sends    @seq,command,arguments*cs     cs = exclusive or of all characters between @ and *
//   answer      @R,seq,OK,...*cs   or   @R,seq,ERR,reason*cs
//   on its own  @S,...*cs  registers and signals      @C,hh*cs  a printed character
// A repeated seq gets the same answer again and is not carried out twice.

#ifdef TARGET_CYD

#include "pc_link.h"
#include "definitions.h"
#include "cyd_panel.h"
#include "cyd_timetemp.h"

#define LIVE_MS 5000        // no command for so long: the PC is gone
#define SNAP_MS 50

static bool live = false;
static unsigned long last_cmd = 0, last_snap = 0;
static uint32_t instructions = 0;
static int last_seq = -1;
static char answer[112];

// Step one BASIC line: run until an instruction of another line, or this line's first one, comes up
static bool line_step = false, line_skip;
static uint16_t line_lo, line_hi, code_end;

static void send(const char* body) {
  uint8_t cs = 0;
  for (const char* p = body; *p; p++) cs ^= *p;
  Serial.printf("@%s*%02X\n", body, cs);
}

bool pc_link_live() { return live; }

void pc_link_console(uint8_t ch) {
  if (!live) return;
  char b[8];
  snprintf(b, sizeof(b), "C,%02X", ch);
  send(b);
}

void pc_link_after_state() {
  if (state != 0) return;
  instructions++;
  if (!line_step) return;
  if (line_skip) { line_skip = false; return; }   // the first fetch after a reset: nothing has run yet
  uint16_t pc = varValues[PC_R];
  if (pc < code_end && (pc <= line_lo || pc >= line_hi)) {
    line_step = false;
    panel_halt();
  }
}

static uint16_t mem_sum() {            // Fletcher-16 of the whole memory
  uint32_t a = 0, b = 0;
  for (int i = 0; i < RC_MEM_SIZE; i++) {
    a += memArray[i];
    if (a >= 255) a -= 255;
    b += a;
    if (b >= 255) b -= 255;
  }
  return b << 8 | a;
}

void pc_link_service() {
  static char last[160] = "";
  if (!live) { last[0] = 0; return; }
  if (millis() - last_cmd > LIVE_MS) { live = false; return; }
  if (millis() - last_snap < SNAP_MS) return;
  last_snap = millis();
  char b[160];
  int n = snprintf(b, sizeof(b), "S,%c,%d,%d", tt_active() ? 'T' : panel_running() ? 'G' : panel_stepping() ? 'I' : 'H',
                   panel_speed(), state < 24 ? state : -1);
  for (int i = 0; i < VarName_Count; i++) n += snprintf(b + n, sizeof(b) - n, ",%X", varValues[i]);
  n += snprintf(b + n, sizeof(b) - n, ",%X,", front_switches);
  for (int i = 0; i < 68; i += 4) {    // 68 signals, signal 0 first
    int v = 0;
    for (int k = 0; k < 4; k++) v = v << 1 | (is_asserted(i + k) ? 1 : 0);
    b[n++] = "0123456789ABCDEF"[v];
  }
  snprintf(b + n, sizeof(b) - n, ",%04X,%lu", mem_sum(), (unsigned long)instructions);
  if (strcmp(b, last) == 0) return;
  strcpy(last, b);
  send(b);
}

static int hex_digit(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

// Fills reply; returns false with the reason in reply
static bool carry_out(char cmd, const char* arg, char* reply, size_t size) {
  bool changes = strchr("WZRGITL", cmd) != NULL;
  if (changes && tt_active()) { strcpy(reply, "TIME AND TEMP"); return false; }
  if ((cmd == 'W' || cmd == 'Z') && panel_running()) { strcpy(reply, "RUNNING"); return false; }
  if (changes || cmd == 'S') line_step = false;
  char* end;
  unsigned long n = strtoul(arg, &end, 16);
  switch (cmd) {
    case 'H':                                       // hello
      snprintf(reply, size, "PCRC1,%X,%X", RC_MEM_SIZE, CONSOLE_ADDR);
      return true;
    case 'P': return true;                          // still here
    case 'Q': live = false; return true;            // goodbye
    case 'G': if (!panel_running()) panel_button(4); return true;      // go
    case 'S': panel_halt(); return true;                               // stop
    case 'I': if (panel_running()) panel_halt(); panel_button(6); return true;      // one instruction
    case 'L':                                       // first address, end of the line, end of all lines
      line_lo = n;
      line_hi = *end ? strtoul(end + 1, &end, 16) : 0;
      code_end = *end ? strtoul(end + 1, &end, 16) : 0;
      line_skip = state > 23;
      line_step = true;
      if (!panel_running()) panel_button(4);
      return true;
    case 'T': if (panel_running()) panel_halt(); panel_step_state(); return true;   // one clock state
    case 'R': panel_reset(); return true;
    case 'X': front_switches = n; return true;
    case 'F': panel_set_speed(n); return true;
    case 'Z': memset(memArray, 0, RC_MEM_SIZE); return true;
    case 'C': snprintf(reply, size, "%04X", mem_sum()); return true;
    case 'W': {                                     // address,bytes
      if (*end != ',') break;
      uint8_t bytes[32];
      int count = 0;
      for (const char* p = end + 1; *p; p += 2) {
        int hi = hex_digit(p[0]), lo = hi < 0 ? -1 : hex_digit(p[1]);
        if (lo < 0 || count >= 32) { strcpy(reply, "BAD BYTES"); return false; }
        bytes[count++] = hi << 4 | lo;
      }
      if (n + count > RC_MEM_SIZE) { strcpy(reply, "NO MEMORY THERE"); return false; }
      memcpy(memArray + n, bytes, count);
      return true;
    }
    case 'D': {                                     // 32 bytes from an address
      if (n + 32 > RC_MEM_SIZE) { strcpy(reply, "NO MEMORY THERE"); return false; }
      for (int i = 0; i < 32; i++) snprintf(reply + 2 * i, size - 2 * i, "%02X", memArray[n + i]);
      return true;
    }
  }
  strcpy(reply, "UNKNOWN COMMAND");
  return false;
}

void pc_link_command(char* line) {
  char* star = strrchr(line, '*');
  if (!star || strlen(star) != 3) return;           // damaged: no answer, the PC sends it again
  uint8_t cs = 0;
  for (char* p = line + 1; p < star; p++) cs ^= *p;
  if (cs != strtoul(star + 1, NULL, 16)) return;
  *star = 0;
  char* p;
  int seq = strtoul(line + 1, &p, 10);
  if (*p != ',' || !p[1]) return;
  char cmd = p[1];
  const char* arg = p[2] == ',' ? p + 3 : "";
  last_cmd = millis();
  if (cmd == 'H') last_seq = -1;                    // a new session
  if (cmd != 'Q') live = true;
  if (seq != last_seq) {
    char reply[80] = "";
    bool ok = carry_out(cmd, arg, reply, sizeof(reply));
    snprintf(answer, sizeof(answer), "R,%d,%s,%s", seq, ok ? "OK" : "ERR", reply);
    last_seq = seq;
  }
  send(answer);
}

#endif // TARGET_CYD
