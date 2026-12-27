// definitions.h - Constants, Enums, Structs, and Global Variables
// ESP32 Relay Computer Emulator - Master Module

#ifndef DEFINITIONS_H
#define DEFINITIONS_H

#include <Arduino.h>
#include <Adafruit_MCP23X17.h>
#ifdef TARGET_CYD
// CYD build (env:cyd): everything emulated, ILI9341 TFT instead of the SSD1306 OLED
#include <SPI.h>
#include <Adafruit_ILI9341.h>
#include "cyd_mirror.h"
#define SSD1306_WHITE ILI9341_WHITE
#else
#include <Adafruit_SSD1306.h>
#endif

// =====================================================================================================
// PEER-TO-PEER ESP-NOW COMMON DEFINITIONS
// =====================================================================================================
#include "../common/P2P_Signals.h"  // Provides BitField enum and MAC addresses for all modules

// Which device am I?
#define MY_DEVICE_IDX  IDX_MASTER

// =====================================================================================================
// CONFIGURATION
// =====================================================================================================
#define IS_STARTER true
#define LED_PIN 8
#define REMOTE_SELECT_DELAY 10

// =====================================================================================================
// DISPLAY CONFIGURATION
// =====================================================================================================
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1

// =====================================================================================================
// PIN DEFINITIONS
// =====================================================================================================
extern uint8_t sel_pc_pin;
extern uint8_t ld_instr_pin;
extern uint8_t state;
extern uint8_t clock_pin;
extern int clck;
extern int rest_time;
extern int state_time;

// =====================================================================================================
// MODULE TYPE EMULATION FLAGS
// =====================================================================================================
extern uint16_t emulate_type;
extern uint16_t remote_type;
extern uint8_t HALT;
extern uint16_t front_switches;
#ifndef RELAY_UNITS
#define RELAY_UNITS 0x0009   // units on relay boards, same bits as emulate_type: 0x0009 = A and D, 0x0006 = B and C, 0x000F = both
#endif
// Which registers are in which slot. Change it here (and boards[] in cyd_config.cpp, SLOTS in tools/wifi_load.py).
#define SLOT_M  1
#define SLOT_AD 2
#define SLOT_BC 3
#define SLOT_XY 4
#ifndef SLOTS_POPULATED
#define SLOTS_POPULATED 0x0002   // cards known to be in their slot, bit = slot - 1: slot 2 (A and D)
#endif
#define SLOT_CARD(slot) ((SLOTS_POPULATED >> ((slot) - 1)) & 1)
#define FPGA_AD (!is_t(em_AReg) && !(RELAY_UNITS & 0x0009))   // A and D live in the FPGA
#define ALL_EMULATED ((emulate_type & 0x07FF) == 0x07FF)   // no remote board in use

// Helper function for emulation type checking
bool is_t(int x);

// =====================================================================================================
// ENUMS
// =====================================================================================================
enum EmulateType {
  em_AReg   = 0x1,   // A Reg   - Module_type 1 (AD Reg)
  em_BReg   = 0x2,   // B Reg   - Module_type 2 (BC Reg)
  em_CReg   = 0x3,   // C Reg   - Module_type 2 (BC Reg)
  em_DReg   = 0x4,   // D Reg   - Module_type 1 (AD Reg)
  em_MReg   = 0x5,   // M Reg   - Module_type 3 (M Reg)
  em_XYReg  = 0x6,   // XY Reg  - Module_type 4 (XY Reg)
  em_JReg   = 0x7,   // J Reg   - Module_type 5 (J Reg)
  em_CPCIR  = 0x8,   // CPCIR   - Module_type 6 (CPCIR Reg)
  em_Incr   = 0x9,   // Incr    - Module_type 7 (Incr)
  em_Mem    = 0xA,   // Mem     - Module_type 8 (Mem)
  em_ALU    = 0xB    // ALU     - Module_type 9 (ALU)
};

// BitField enum is defined in P2P_Signals.h and shared by all modules

enum VarName {
  A_Rg,   // 0
  B_Rg,   // 1
  C_Rg,   // 2
  D_Rg,   // 3
  M_Rg,   // 4
  XY_R,   // 5
  J_Rg,   // 6
  PC_R,   // 7
  INST,   // 8 
  Ad_B,   // 9
  Da_B,   // 10
  Flgs,   // 11
  INCR,   // 12
  VarName_Count
};

// =====================================================================================================
// STRUCTS
// =====================================================================================================
// Generic register descriptor
typedef struct {
  uint8_t select_signal;
  uint8_t load_signal;
  uint8_t reg_var_idx;
  uint8_t em_type;
  uint8_t* mac_addr;
  const char* reg_name;
} RegisterDescriptor;

// Signal state tracking
struct SignalState {
  uint8_t RSA, RLA, RSD, RLD;
  uint8_t RSB, RLB, RSC, RLC;
  uint8_t SM1, SM2, SEM, LM1, LM2;
  uint8_t SEX, SEY, SXY, LDX, LDY, LXY;
  uint8_t SEJ, LJ1, LJ2;
  uint8_t SPC, SIC, I2B, LPC;
  uint8_t IALU_prev, FCT, B2A, C2A;
};

// =====================================================================================================
// GLOBAL VARIABLE DECLARATIONS (defined in globals.cpp)
// =====================================================================================================
extern Adafruit_MCP23X17 mcp;
extern Adafruit_MCP23X17 mcp0;
#ifdef TARGET_CYD
extern SPIClass tftSPI;
extern MirrorDisplay display;
#else
extern Adafruit_SSD1306 display;
#endif
extern unsigned long loopCount;

extern int counter;
extern unsigned long waitStartTime;
extern bool receivedFromStarter;
extern char rem_name[4];

extern SignalState prevSig;

extern uint16_t varValues[13];
extern const char* varNames[VarName_Count];
#define RC_MEM_SIZE 4096
#define CONSOLE_ADDR 0xFF00   // no memory here: a STORE prints a character on the PC (pc_link.cpp)
// The first relay card (A and D), for programs (cyd_remote.cpp):
//   FF10  write 1: the card holds its registers at MAX speed too, 0: as usual (also after RESET)
//         read bit 0: the card holds them now, bit 1: in its relays
//   FF11  write: copy the three counters below, so that they belong together
//   FF12, FF14, FF16  read: requests, retried, failed (16 bits, high byte first)
#define CARD_ADDR 0xFF10
extern uint8_t memArray[RC_MEM_SIZE];

extern RegisterDescriptor reg8bit[4];

// BitFieldNames array is defined in P2P_Signals.h

extern const char* inst_category[];
extern const char* inst_mnemonic[];
extern const char* inst_pattern[];
extern const uint8_t inst_count;

extern uint8_t tbits[68][3];
extern uint8_t conn_loc[68];

// =====================================================================================================
// UTILITY FUNCTIONS
// =====================================================================================================
int sigNameToIndex(const char* name);
int get_Tbits(uint8_t op_code_index, uint8_t state);
void assignVarValue(uint8_t name, uint16_t value);
bool is_asserted(uint8_t signal_name);
void broadcastOnChange(uint8_t signal, uint8_t currentState, uint8_t* prevState);

// Flag manipulation functions
void set_z(bool z);
bool if_z(void);
void set_c(bool c);
bool if_c(void);
void set_s(bool s);
bool if_s(void);

// ESP-NOW communication variables (needed by common/espnow_comms.cpp)
extern volatile P2PMessage pending_response;
extern volatile bool response_received;
extern volatile uint8_t expected_seq;
extern uint8_t next_seq_num;

// Include common espnow functions
#include "../common/espnow_comms.h"

#endif // DEFINITIONS_H
