// common/mac_globals.cpp - MAC Address Definitions
// All modules include this to get MAC address arrays

#include "P2P_Signals.h"

// =====================================================================================================
// MAC ADDRESS ARRAYS (All modules need to know each other's addresses)
// =====================================================================================================
uint8_t device_MACs[MAX_DEVICES][6] = {
  {0xAC, 0xA7, 0x04, 0xBC, 0x06, 0x60},  // IDX_MASTER   - confirmed
  {0x10, 0x00, 0x3B, 0xAF, 0x2D, 0x74},  // IDX_REG_A    - relay board #2 (rc_reg_ad), slot 2: A = R0..R7 (COM18)
  {0x20, 0x6E, 0xF1, 0xB0, 0xDC, 0x18},  // IDX_ALU      - confirmed
  {0x30, 0xC9, 0x22, 0x32, 0x34, 0x38},  // IDX_CYD_MON  - confirmed
  {0xAC, 0xA7, 0x04, 0xBD, 0x46, 0xD4},  // IDX_REG_B    - relay board #1 (rc_reg_bc), slot 3: B = R0..R7, C = R8..RF (COM3)
  {0xAC, 0xA7, 0x04, 0xBE, 0x81, 0x98},  // IDX_REG_C    - confirmed (COM29)
  {0x10, 0x00, 0x3B, 0xAF, 0x2D, 0x74},  // IDX_REG_D    - relay board #2 (rc_reg_ad), slot 2: D = R8..RF (COM18)
  {0x60, 0x55, 0xF9, 0x9F, 0xC5, 0xDC},  // IDX_FPGA_AD  - ESP32-C3 bridge to the MiniZed FPGA (COM22)
  {0x00, 0x00, 0x00, 0x00, 0x00, 0x00},  // IDX_MEMORY   - on Wi-Fi, no ESP-NOW
  {0x10, 0x00, 0x3B, 0xAF, 0x2D, 0x74},  // IDX_REG_XY   - relay board #2, slot 4: Y = R0..R7, X = R8..RF (COM18)
  {0xAC, 0xA7, 0x04, 0xBD, 0x46, 0xD4},  // IDX_REG_M    - relay board #1 when built as rc_reg_m; M is emulated in the CYD now
  {0x00, 0x00, 0x00, 0x00, 0x00, 0x00}
};

uint8_t broadcast_MAC[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
