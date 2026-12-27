// control.cpp - Control Units Implementation

#include "control.h"
#include "definitions.h"
#include "../common/espnow_comms.h"
#include "sequencer.h"
#ifdef TARGET_CYD
#include "cyd_remote.h"
#include "pc_link.h"
#include "net_link.h"
#endif

// =====================================================================================================
// INCREMENTER
// =====================================================================================================
void HOT incr_inc(int phase) {
  if(is_t(em_Incr) && (HALT == 0)) {
    if (phase == 0) {
      uint8_t sic_state = is_asserted(SIC);
      broadcastOnChange(SIC, sic_state, &prevSig.SIC);
      
      if(sic_state) {
        varValues[Ad_B] = varValues[INCR];
        sendBroadcast(ABUS, varValues[INCR]);
      }
    }
    if (phase == 1) {
      if(is_asserted(LIC)) {
        varValues[INCR] = varValues[Ad_B] + 1;
        // Broadcast INCR register update to monitor
        broadcastForMonitoring(REG_INCR, varValues[INCR]);
      }
    }  
  }
}

// =====================================================================================================
// ALU
// =====================================================================================================
void HOT alu(int phase) {
#ifdef TARGET_CYD
  if (!is_t(em_ALU)) {   // ALU board: one checked FCT/B/C exchange at state 5; result -> Da_B, flags
    if (phase == 0 && state == 5 && is_asserted(IALU))
      alu_op(varValues[INST] & 0x07, varValues[B_Rg] & 0xFF, varValues[C_Rg] & 0xFF);
    return;
  }
#endif
  if(is_t(em_ALU)) {  // Local ALU: same results and flags as the ALU board (alu/alu.ino)
    if (phase == 0 && is_asserted(IALU)) {
      uint16_t b = varValues[B_Rg] & 0xFF;
      uint16_t c = varValues[C_Rg] & 0xFF;
      uint16_t r = 0;                                   // CLR (000): result 0
      if (is_asserted(ADD)) r = b + c;
      if (is_asserted(INC)) r = b + 1;
      if (is_asserted(AND)) r = b & c;
      if (is_asserted(ORR)) r = b | c;
      if (is_asserted(XOR)) r = b ^ c;
      if (is_asserted(NOT)) r = ~b & 0xFF;
      if (is_asserted(SHL)) r = b << 1;                 // shift, bit 7 goes to carry
      varValues[Da_B] = r & 0xFF;
      set_c(r > 0xFF);                                  // only ADD, INC, SHL can carry; the rest clear it
      set_z((r & 0xFF) == 0);
      set_s(r & 0x80);
    }
  }
  else {  // Remote ALU
    if(is_asserted(IALU) && state == 5 && phase == 0) {
      Serial.println("=== Sending to remote ALU via P2P ===");
      
      uint8_t fct = varValues[INST] & 0x07;
      uint8_t b_val = varValues[B_Rg] & 0xff;
      uint8_t c_val = varValues[C_Rg] & 0xff;
      
      Serial.printf("FCT=0x%X B=0x%02X C=0x%02X\n", fct, b_val, c_val);
      
      // Send FCT
      Serial.print("TX FCT_ALU...");
      if (sendRequest(alu_MAC, FCT_ALU, fct, ALU_TIMEOUT_MS)) {
        broadcastForMonitoring(FCT_ALU, fct);
        
        // Send B
        Serial.print("TX B_2_ALU...");
        if (sendRequest(alu_MAC, B_2_ALU, b_val, ALU_TIMEOUT_MS)) {
          broadcastForMonitoring(B_2_ALU, b_val);
          
          // Send C
          Serial.print("TX C_2_ALU...");
          if (sendRequest(alu_MAC, C_2_ALU, c_val, ALU_TIMEOUT_MS)) {
            broadcastForMonitoring(C_2_ALU, c_val);
            Serial.println("✓ ALU inputs sent successfully");
            
            // Wait for ALU_OUT broadcast
            Serial.println("⏳ Waiting for ALU_OUT...");
            unsigned long wait_start = millis();
            bool got_result = false;
            
            while (!got_result && (millis() - wait_start < 500)) {
              delay(10);
              yield();
              
              if (varValues[Da_B] != c_val) {
                got_result = true;
                Serial.printf("✓ ALU result received: 0x%02X\n", varValues[Da_B]);
              }
            }
            
            if (!got_result) {
              Serial.println("✗ Timeout waiting for ALU_OUT");
            }
            
          } else {
            Serial.println(" ✗ ALU timeout on C_2_ALU!");
          }
        } else {
          Serial.println(" ✗ ALU timeout on B_2_ALU!");
        }
      } else {
        Serial.println(" ✗ ALU timeout on FCT_ALU!");
      }
      
      Serial.println("=== ALU operation complete ===\n");
    }
  }
}

// =====================================================================================================
// MEMORY
// =====================================================================================================
extern bool decode_quiet;   // below: the self-test is running

// The CYD always keeps a copy (memArray). With the memory board in use (em_Mem bit 0) every bus cycle is also a real
// one on the board, once per cycle: MER and MEW stay up for several clock states. See net_link.cpp.
void HOT MEMORY(int phase) {
#ifndef TARGET_CYD
  if (!is_t(em_Mem)) return;
#endif

  if (phase == 0) {
#ifdef TARGET_CYD
    static bool reading = false;
    static uint16_t read_addr;
    static uint8_t read_value;
    if (!is_asserted(MER)) reading = false;
#endif
    if (is_asserted(MER)) {
      uint16_t addr = varValues[Ad_B];
      varValues[Da_B] = (addr < RC_MEM_SIZE) ? memArray[addr] : 0;   // no memory there: bus stays 0
#ifdef TARGET_CYD
      if (addr < RC_MEM_SIZE && !is_t(em_Mem)) {
        if (!reading || addr != read_addr) {
          read_value = memArray[addr];                               // stays if the board does not answer
          net_mem_read(addr, read_value);
          read_addr = addr;
          reading = true;
        }
        varValues[Da_B] = read_value;
      }
      if (addr >= CARD_ADDR && addr < CARD_ADDR + 8 && !decode_quiet) varValues[Da_B] = card_read(addr - CARD_ADDR);
#endif
    }
    return;
  }

  if (phase == 1) {
#ifdef TARGET_CYD
    static bool writing = false;
    static uint16_t write_addr;
    static uint8_t write_value;
    if (!is_asserted(MEW)) writing = false;
#endif
    if (is_asserted(MEW)) {
      if (varValues[Ad_B] < RC_MEM_SIZE) memArray[varValues[Ad_B]] = varValues[Da_B] & 0xFF;
#ifdef TARGET_CYD
      if (varValues[Ad_B] < RC_MEM_SIZE) {
        uint16_t addr = varValues[Ad_B];
        uint8_t value = varValues[Da_B] & 0xFF;
        if (!decode_quiet && (!writing || addr != write_addr || value != write_value)) {
          if (is_t(em_Mem) || !net_mem_write(addr, value)) net_mem_changed(addr);
          write_addr = addr;
          write_value = value;
          writing = true;
        }
      }
      else if (varValues[Ad_B] == CONSOLE_ADDR && !decode_quiet) pc_link_console(varValues[Da_B] & 0xFF);
      else if (varValues[Ad_B] >= CARD_ADDR && varValues[Ad_B] < CARD_ADDR + 2 && !decode_quiet)
        card_write(varValues[Ad_B] - CARD_ADDR, varValues[Da_B] & 0xFF);
#endif
    }
  }
}

// =====================================================================================================
// INSTRUCTION DECODE (state 4): raise the control signals for the rest of the instruction
// Formats and timing: doc/SOT_Relay_Computer.pptx, slides D2.1 to D2.5
// set_bits(signal, first state, number of states). ATnn = the instruction ends after nn states.
// =====================================================================================================
bool decode_quiet = false;   // set by the self-test, which runs unknown opcodes on purpose

static void HOT decode_instruction(uint8_t inst) {
  static const uint8_t load_abcd[]   = {RLA, RLB, RLC, RLD};
  static const uint8_t select_abcd[] = {RSA, RSB, RSC, RSD};
  static const uint8_t alu_fct[]     = {CL, ADD, INC, AND, ORR, XOR, NOT, SHL};
  uint8_t rr = inst & 0x03;

  if ((inst & 0xC0) == 0x00) {                       // MOV8  00 ddd sss
    set_bits(get_Select_line(inst & 7), 5, 2);       //   same source and destination clears the register
    set_bits(get_Load_line((inst >> 3) & 7), 5, 1);
    set_bits(AT08, 4, 18);

  } else if ((inst & 0xC0) == 0x40) {                // SETAB 01 r vvvvv
    set_bits(I2B, 5, 2);
    set_bits((inst & 0x20) ? RLB : RLA, 5, 1);
    set_bits(AT08, 4, 18);

  } else if ((inst & 0xF0) == 0x80) {                // ALU   1000 r fff
    set_bits(alu_fct[inst & 7], 5, 2);
    set_bits(IALU, 5, 2);
    set_bits((inst & 0x08) ? RLD : RLA, 5, 1);
    set_bits(AT08, 4, 18);

  } else if ((inst & 0xFC) == 0x90) {                // LOAD  1001 00 rr
    set_bits(SEM, 8, 3);
    set_bits(MER, 8, 3);
    set_bits(load_abcd[rr], 9, 1);
    set_bits(AT12, 4, 18);

  } else if ((inst & 0xFC) == 0x98) {                // STORE 1001 10 rr
    set_bits(SEM, 8, 3);
    set_bits(select_abcd[rr], 8, 3);
    set_bits(MEW, 9, 1);
    set_bits(AT12, 4, 18);

  } else if ((inst & 0xF8) == 0xA0) {                // MOV16 1010 0 d ss   (A5 = return)
    if (rr == 0) set_bits(SEM, 8, 2);
    if (rr == 1) set_bits(SXY, 8, 2);
    if (rr == 2) set_bits(SEJ, 8, 2);                //   rr == 3: switches, see ctrl_pc_ir phase 0
    set_bits((inst & 0x04) ? LPC : LXY, 8, 1);
    set_bits(AT10, 4, 18);

  } else if ((inst & 0xFE) == 0xAC) {                // LDSW  1010 110 d
    set_bits((inst & 0x01) ? RLD : RLA, 8, 1);
    set_bits(AT10, 4, 18);

  } else if ((inst & 0xFE) == 0xAE) {                // HALT  1010 111 r    (r = 1: PC from the switches)
    if (inst & 0x01) set_bits(LPC, 8, 1);
    set_bits(AT10, 4, 18);

  } else if (inst == 0xB0) {                         // INCXY
    set_bits(SXY, 8, 2);
    set_bits(LIC, 8, 1);
    set_bits(SIC, 11, 2);
    set_bits(LXY, 11, 1);
    set_bits(AT14, 4, 18);

  } else if ((inst & 0xC0) == 0xC0) {                // GOTO  11 d s c z n x, then two address bytes
    bool to_j = inst & 0x20;                         //   d: 0 = load M, 1 = load J
    set_bits(SPC, 8, 3);   set_bits(SPC, 15, 3);     //   fetch the two bytes
    set_bits(MER, 8, 3);   set_bits(MER, 15, 3);
    set_bits(to_j ? LJ1 : LM1, 9, 1);
    set_bits(to_j ? LJ2 : LM2, 16, 1);
    set_bits(LIC, 9, 1);   set_bits(LIC, 16, 1);     //   and step the PC past them
    set_bits(SIC, 12, 2);  set_bits(SIC, 19, 2);
    set_bits(LPC, 12, 1);  set_bits(LPC, 19, 1);
    if (inst & 0x01) set_bits(LXY, 19, 1);           //   x: return address into XY (call)
    set_bits(SEJ, 22, 2);
    bool jump = ((inst & 0x10) && if_s()) || ((inst & 0x08) && if_c()) ||
                ((inst & 0x04) && if_z()) || ((inst & 0x02) && !if_z());
    if (jump) set_bits(LPC, 22, 1);

  } else if (!decode_quiet) {
    Serial.printf("Unknown opcode %02X at %04X: does nothing\n", inst, (varValues[PC_R]));
  }
}

// =====================================================================================================
// PC AND IR CONTROL
// =====================================================================================================
void HOT ctrl_pc_ir(int phase) {
  if(is_t(em_CPCIR)) {
    if (phase == 0) {
      uint8_t spc_state = is_asserted(SPC);
      broadcastOnChange(SPC, spc_state, &prevSig.SPC);
      
      if(spc_state) {
        varValues[Ad_B] = varValues[PC_R];
        sendBroadcast(ABUS, varValues[PC_R]);
      }
      
      uint8_t i2b_state = is_asserted(I2B);
      broadcastOnChange(I2B, i2b_state, &prevSig.I2B);
      
      if(i2b_state) {
        // SETAB value: 5 bits, signed (-16..15)
        uint8_t v = varValues[INST] & 0x1F;
        if (v & 0x10) v |= 0xE0;
        varValues[Da_B] = v;
        sendBroadcast(DBUS, v);
      }

      // Front panel switches onto a bus (states 8 and 9)
      if (state == 8 || state == 9) {
        uint8_t inst = varValues[INST] & 0xFF;
        if ((inst & 0xFE) == 0xAC) varValues[Da_B] = front_switches & 0xFF;            // LDSW
        if ((inst & 0xFB) == 0xA3 || inst == 0xAF) varValues[Ad_B] = front_switches;   // MOV16 from AS, HALT+reload
      }
    }
    if (phase == 1) {
      if(is_asserted(LPC)) {
        varValues[PC_R] = varValues[Ad_B];
        // Broadcast PC register update to monitor
        broadcastForMonitoring(REG_PC, varValues[PC_R]);
      } 
      if(is_asserted(LIN)) {
        varValues[INST] = varValues[Da_B];
        // Broadcast INST register update to monitor
        broadcastForMonitoring(REG_INST, varValues[INST]);
      } 
      if (state == 4) decode_instruction(varValues[INST] & 0xFF);
      if (state == 9 && (varValues[INST] & 0xFE) == 0xAE) HALT = 1;   // HALT: stop once the PC is updated
    }
  }
}
