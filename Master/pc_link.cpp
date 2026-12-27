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
#include "cyd_config.h"
#include "cyd_detail.h"
#include "cyd_mirror.h"
#include "cyd_remote.h"
#include "display.h"
#include "net_link.h"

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

#define BAUD_IDLE 115200     // serial monitor, and every PC at first
static uint32_t baud = BAUD_IDLE, next_baud = 0;

// When the line will have sent everything. The driver's own count of free space is too high, and
// writing more than fits makes the computer wait.
static uint32_t line_free_at = 0;
static uint32_t backlog_us() {
  int32_t d = line_free_at - micros();
  return d > 0 ? d : 0;
}

static void send_snapshot();

static void set_baud(uint32_t b) {
  Serial.flush();
  Serial.updateBaudRate(b);
  baud = b;
}

static void send(const char* body) {
  uint8_t cs = 0;
  const char* q = body;
  for (; *q; q++) cs ^= *q;
  line_free_at = micros() + backlog_us() + (uint32_t)((q - body + 5) * 10000000ULL / baud);
  Serial.printf("@%s*%02X\n", body, cs);
}

bool HOT pc_link_live() { return live; }
void pc_link_heard() { if (live) last_cmd = millis(); }

void pc_link_console(uint8_t ch) {
  if (!live) return;
  char b[8];
  snprintf(b, sizeof(b), "C,%02X", ch);
  send(b);
}

void pc_link_cancel_step() { line_step = false; }

bool pc_link_urgent(const char* line) {               // B = buttons, P = still here
  const char* comma = line[0] == '@' ? strchr(line, ',') : NULL;
  return comma && (comma[1] == 'B' || comma[1] == 'P');
}

void HOT pc_link_after_state() {
  if (state != 0) return;
  instructions++;
  if (live && panel_speed() != 4 && backlog_us() < 15000) send_snapshot();   // not at MAX: that would slow it
  if (!line_step) return;
  if (line_skip) { line_skip = false; return; }   // the first fetch after a reset: nothing has run yet
  uint16_t pc = varValues[PC_R];
  if (pc < code_end && (pc <= line_lo || pc >= line_hi)) {
    line_step = false;
    panel_halt();
  }
}

static char last_sent[330] = "";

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
  if (live && millis() - last_cmd > LIVE_MS) live = false;
  if (!live) {
    if (last_sent[0]) mirror_stop();
    last_sent[0] = 0;
    if (baud != BAUD_IDLE) set_baud(BAUD_IDLE);
    return;
  }
  if (backlog_us() < 8000) mirror_service(send);
  if (millis() - last_snap >= SNAP_MS) send_snapshot();
}

// The registers and signals, if they changed.
static void send_snapshot() {
  last_snap = millis();
  char b[330];
  int n = snprintf(b, sizeof(b), "S,%c,%d,%d", tt_active() ? 'T' : panel_running() ? 'G' : panel_stepping() ? 'I' : 'H',
                   panel_speed(), state < 24 ? state : -1);
  for (int i = 0; i < VarName_Count; i++) n += snprintf(b + n, sizeof(b) - n, ",%X", varValues[i]);
  n += snprintf(b + n, sizeof(b) - n, ",%X,", front_switches);
  for (int i = 0; i < 68; i += 4) {    // 68 signals, signal 0 first
    int v = 0;
    for (int k = 0; k < 4; k++) v = v << 1 | (is_asserted(i + k) ? 1 : 0);
    b[n++] = "0123456789ABCDEF"[v];
  }
  char status[42];
  panel_status_text(status, sizeof(status));
  const char* screen = cfg_active() ? "CONFIG" : dtl_active() ? "DETAIL" : tt_active() ? "TIME AND TEMP" : "RELAY COMPUTER";
  snprintf(b + n, sizeof(b) - n, ",%04X,%lu,%02X,%02X,%s,%s,%s", mem_sum(), (unsigned long)instructions,
           panel_leds(), panel_buttons(), screen, status, relay_message());
  if (strcmp(b, last_sent) == 0) return;
  strcpy(last_sent, b);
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
    case 'U':                                       // line speed, from the next command on
      if (n != 115200 && n != 460800) break;
      next_baud = n;
      return true;
    case 'M':                                       // the picture on the display, all of it, then every change
      if (!mirror_start()) { strcpy(reply, "NO MEMORY FOR THE PICTURE"); return false; }
      if (cfg_active()) cfg_repaint(); else if (dtl_active()) dtl_repaint();
      else if (tt_active()) tt_repaint(); else screen_invalidate();
      return true;
    case 'B': panel_pc_buttons(n); return true;     // panel buttons held down on the PC, button 1 = bit 0
    case 'X': front_switches = n; return true;
    case 'F': panel_set_speed(n); return true;
    case 'Z':
      memset(memArray, 0, RC_MEM_SIZE);
      net_load(0, nullptr, RC_MEM_SIZE);
      return true;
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
      net_load(n, bytes, count);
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
  if (next_baud) { set_baud(next_baud); next_baud = 0; }
}

#endif // TARGET_CYD
