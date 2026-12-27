// registers.cpp - Register Operations Implementation

#include "registers.h"
#include "definitions.h"
#include "../common/espnow_comms.h"
#ifdef TARGET_CYD
#include "cyd_remote.h"
#include "j_link.h"
// CYD: RELAY_UNITS on relay boards; in env cyd, A and D in the MiniZed FPGA (send/echo/check, 10 tries)
#define REMOTE_REQ(d, sig, v) reg_request((sig), (v))
#define XY_CARD(sig) if (!is_t(em_XYReg)) slot_request(SLOT_XY, sig)   // X and Y on a relay board
#define M_CARD(sig) if (!is_t(em_MReg)) slot_request(SLOT_M, sig)     // M on a relay board
#else
#define XY_CARD(sig)
#define M_CARD(sig)
#define REMOTE_REQ(d, sig, v) sendRequest((d)->mac_addr, (sig), (v), REQUEST_TIMEOUT_MS)
#endif

// =====================================================================================================
// HELPER: Detect SRC==DST equity
// =====================================================================================================
void HOT dst_src_equity(int dst, int src) {      
  if(is_asserted(dst) & is_asserted(src)) {
    assignVarValue(Da_B, 0x00); 
    if (rest_time) delay(10);   // no pause at MAX speed
  }
}

// =====================================================================================================
// GENERIC REGISTER HANDLER
// Handles SELECT and LOAD operations for any 8-bit register (A, B, C, D)
// =====================================================================================================
void HOT handle_register(uint8_t phase, RegisterDescriptor* desc) {
  if (phase == 0) {
    // ========== PHASE 0: SELECT OPERATION ==========
    uint8_t sel_state = is_asserted(desc->select_signal);
    
    if(sel_state) {
      if(is_t(desc->em_type)) {
        // LOCAL register - put value on bus
        assignVarValue(Da_B, varValues[desc->reg_var_idx] & 0xff);
        broadcastForMonitoring(DBUS, (uint8_t)(varValues[desc->reg_var_idx] & 0xff));
      } else {
        // REMOTE register - use peer-to-peer request/response
        uint16_t before = varValues[desc->reg_var_idx];
        if (REMOTE_REQ(desc, desc->select_signal, 1)) {
          // Got ACK with register value in varValues[Da_B]
          broadcastForMonitoring(desc->select_signal, (uint8_t)1);
          broadcastForMonitoring(DBUS, (uint8_t)(varValues[Da_B] & 0xff));
        } else {
          // Timeout - register not responding (or RELAY switched off meanwhile)
          if (is_t(desc->em_type)) {   // RELAY board lost: this unit is emulated again, finish the select here
            varValues[desc->reg_var_idx] = before;
            assignVarValue(Da_B, before & 0xff);
          } else {
            Serial.print(" âœ— ERROR: ");
            Serial.print(desc->reg_name);
            Serial.println(" timeout!");
          }
        }
      }
    }
    
  } else if (phase == 1) {
    // ========== PHASE 1: LOAD OPERATION ==========
    dst_src_equity(desc->load_signal, desc->select_signal);
    uint8_t load_state = is_asserted(desc->load_signal);
    
    if(load_state && is_t(desc->em_type)) {
      // LOCAL register - load from bus
      assignVarValue(desc->reg_var_idx, varValues[Da_B]);
      
    } else if(load_state) {
      // REMOTE register - use peer-to-peer
      uint8_t v = varValues[Da_B] & 0xff;
      if (REMOTE_REQ(desc, desc->load_signal, v)) {
        broadcastForMonitoring(desc->load_signal, (uint8_t)(varValues[Da_B] & 0xff));
      } else {
        if (is_t(desc->em_type)) varValues[desc->reg_var_idx] = v;   // RELAY board lost: finish the load here
        else {
          Serial.print(" âœ— ERROR: ");
          Serial.print(desc->reg_name);
          Serial.println(" timeout!");
        }
      }
    }
  }
}

// =====================================================================================================
// MAIN REGISTER HANDLER
// =====================================================================================================
void HOT reg_INST(uint8_t phase, uint8_t type) {
  if (phase != 0 && phase != 1) return;

  if (phase == 0) {  // PHASE 0: SELECT operations
    // Type 1: A & D Registers - use generic handler
    if (type == 1) {
      handle_register(phase, &reg8bit[0]);  // A register
      handle_register(phase, &reg8bit[3]);  // D register
    }
    
    // Type 2: B & C Registers - use generic handler
    if (type == 2) {
      handle_register(phase, &reg8bit[1]);  // B register
      handle_register(phase, &reg8bit[2]);  // C register
    }
    
    // Type 3: M Registers - ALL LOCAL, NO broadcasts
    if (type == 3) {
      uint8_t sm1_state = is_asserted(SM1);
      if(sm1_state && (is_t(em_MReg) || SLOT_CARD(SLOT_M))) {   // the CYD always keeps a copy
        assignVarValue(Da_B, (varValues[M_Rg] >> 8) & 0xff);
      }
      
      uint8_t sm2_state = is_asserted(SM2);
      if(sm2_state && (is_t(em_MReg) || SLOT_CARD(SLOT_M))) {
        assignVarValue(Da_B, varValues[M_Rg] & 0xff);
      }
      
      uint8_t sem_state = is_asserted(SEM);
      if(sem_state && (is_t(em_MReg) || SLOT_CARD(SLOT_M))) {
        assignVarValue(Ad_B, varValues[M_Rg]);
      }
#ifdef TARGET_CYD
      static uint8_t selected = 0;        // a select stays up for 2 or 3 clock states: one read of the card
      uint8_t now = sm1_state ? SM1 : sm2_state ? SM2 : sem_state ? SEM : 0;
      if (now && now != selected && !is_t(em_MReg)) slot_request(SLOT_M, now);
      selected = now;
#endif
    }
    
    // Type 4: XY Registers - ALL LOCAL, NO broadcasts
    if (type == 4) {
      uint8_t sex_state = is_asserted(SEX);
      if(sex_state && (is_t(em_XYReg) || SLOT_CARD(SLOT_XY))) {   // the CYD always keeps a copy
        assignVarValue(Da_B, (varValues[XY_R] >> 8) & 0xff);
      }
      
      uint8_t sey_state = is_asserted(SEY);
      if(sey_state && (is_t(em_XYReg) || SLOT_CARD(SLOT_XY))) {
        assignVarValue(Da_B, varValues[XY_R] & 0xff);
      }
      
      uint8_t sxy_state = is_asserted(SXY);
      if(sxy_state && (is_t(em_XYReg) || SLOT_CARD(SLOT_XY))) {
        varValues[Ad_B] = varValues[XY_R];
      }
#ifdef TARGET_CYD
      static uint8_t selected = 0;        // a select stays up for 2 or 3 clock states: one read of the card
      uint8_t now = sex_state ? SEX : sey_state ? SEY : sxy_state ? SXY : 0;
      if (now && now != selected && !is_t(em_XYReg)) slot_request(SLOT_XY, now);
      selected = now;
#endif
    }
    
    // Type 5: J Registers - ALL LOCAL, NO broadcasts
    if (type == 5) {
      uint8_t sej_state = is_asserted(SEJ);
#ifdef WIFI_LINK
      static bool selected = false;       // SEJ stays up for two clock states: one bus cycle on the FPGA
      if (!sej_state) selected = false;
      else if (!is_t(em_JReg)) { assignVarValue(Ad_B, j_select(!selected)); selected = true; }
      else
#endif
      if(sej_state && is_t(em_JReg)) {
        assignVarValue(Ad_B, varValues[J_Rg]);
      }
    }
  }

  if (phase == 1) {  // PHASE 1: LOAD/CLOCK operations
    // Type 1: A & D Registers - use generic handler
    if (type == 1) {
      handle_register(phase, &reg8bit[0]);  // A register
      handle_register(phase, &reg8bit[3]);  // D register
    }
    
    // Type 2: B & C Registers - use generic handler
    if (type == 2) {
      handle_register(phase, &reg8bit[1]);  // B register
      handle_register(phase, &reg8bit[2]);  // C register
    }
    
    // Type 3: M Registers - ALL LOCAL, NO broadcasts
    if (type == 3) {
      uint8_t lm1_state = is_asserted(LM1);
      if(lm1_state) {
        dst_src_equity(LM1, SM1);
        if(is_t(em_MReg) || SLOT_CARD(SLOT_M)) {
          uint16_t mrg = varValues[M_Rg];
          uint16_t bus = varValues[Da_B] & 0xFF;
          assignVarValue(M_Rg, (bus << 8) | (mrg & 0x00FF));
          M_CARD(LM1);
          // Broadcast M register update to monitor
          broadcastForMonitoring(REG_M, varValues[M_Rg]);
        }
      }
      
      uint8_t lm2_state = is_asserted(LM2);
      if(lm2_state) {
        dst_src_equity(LM2, SM2);
        if(is_t(em_MReg) || SLOT_CARD(SLOT_M)) {
          uint16_t mrg = varValues[M_Rg];
          uint16_t bus = varValues[Da_B];
          assignVarValue(M_Rg, (mrg & 0xff00) | (bus & 0x00ff));
          M_CARD(LM2);
          // Broadcast M register update to monitor
          broadcastForMonitoring(REG_M, varValues[M_Rg]);
        }
      }
    }
    
    // Type 4: XY Registers - ALL LOCAL, NO broadcasts
    if (type == 4) {
      uint8_t ldx_state = is_asserted(LDX);
      if(ldx_state) {
        dst_src_equity(LDX, SEX);
        if(is_t(em_XYReg) || SLOT_CARD(SLOT_XY)) {
          uint16_t mrg = varValues[XY_R];
          uint16_t bus = varValues[Da_B] & 0xFF;
          assignVarValue(XY_R, (bus << 8) | (mrg & 0x00FF));
          XY_CARD(LDX);
          // Broadcast XY register update to monitor
          broadcastForMonitoring(REG_XY, varValues[XY_R]);
        }
      }
      
      uint8_t ldy_state = is_asserted(LDY);
      if(ldy_state) {
        dst_src_equity(LDY, SEY);
        if(is_t(em_XYReg) || SLOT_CARD(SLOT_XY)) {
          uint16_t mrg = varValues[XY_R];
          uint16_t bus = varValues[Da_B];
          assignVarValue(XY_R, (mrg & 0xff00) | (bus & 0x00ff));
          XY_CARD(LDY);
          // Broadcast XY register update to monitor
          broadcastForMonitoring(REG_XY, varValues[XY_R]);
        }
      }
      
      uint8_t lxy_state = is_asserted(LXY);
      if(lxy_state && (is_t(em_XYReg) || SLOT_CARD(SLOT_XY))) {
        if (is_asserted(SXY)) varValues[Ad_B] = 0;   // XY onto itself clears it, like the 8-bit registers
        varValues[XY_R] = varValues[Ad_B];
        XY_CARD(LXY);
        // Broadcast XY register update to monitor
        broadcastForMonitoring(REG_XY, varValues[XY_R]);
      }
    }
    
    // Type 5: J Registers - ALL LOCAL, NO broadcasts
    if (type == 5) {
      uint8_t lj1_state = is_asserted(LJ1);
      if(lj1_state && (is_t(em_JReg) || SLOT_CARD(5))) {   // the CYD always keeps a copy
        uint16_t mrg = varValues[J_Rg];
        uint16_t bus = varValues[Da_B] & 0xFF;
        assignVarValue(J_Rg, (bus << 8) | (mrg & 0x00FF));
#ifdef WIFI_LINK
        if (!is_t(em_JReg)) j_load(LJ1, bus);
#endif
        // Broadcast J register update to monitor
        broadcastForMonitoring(REG_J, varValues[J_Rg]);
      }
      
      uint8_t lj2_state = is_asserted(LJ2);
      if(lj2_state && (is_t(em_JReg) || SLOT_CARD(5))) {
        uint16_t mrg = varValues[J_Rg];
        uint16_t bus = varValues[Da_B];
        assignVarValue(J_Rg, (mrg & 0xff00) | (bus & 0x00ff));
#ifdef WIFI_LINK
        if (!is_t(em_JReg)) j_load(LJ2, bus & 0xFF);
#endif
        // Broadcast J register update to monitor
        broadcastForMonitoring(REG_J, varValues[J_Rg]);
      }
    }
  }
}
