// sequencer.cpp - State Machine Implementation

#include "sequencer.h"
#include "definitions.h"
#include "display.h"

// =====================================================================================================
// CLOCK GENERATOR
// =====================================================================================================
void HOT clock_gen() {
  if(is_t(em_CPCIR)) {
    state++;
    if ((is_asserted(AT08)) && (state == 8)) {
      state = 0; 
    } 
    if ((is_asserted(AT10)) && (state == 10)) {
      state = 0; 
    } 
    if ((is_asserted(AT12)) && (state == 12)) {
      state = 0; 
    } 
    if ((is_asserted(AT14)) && (state == 14)) {
      state = 0; 
    } 
    if (clck == 1) {
      clck = 0;
    } else {
      clck = 1;
    }
#ifndef TARGET_CYD
    digitalWrite(clock_pin, clck);   // CYD: clock shows on the panel LEDs (FLAGS view) instead
#endif
    if (state == 0) {
      delay(rest_time);
    } else {
      delay(state_time/2);
    }
  }  
}

// =====================================================================================================
// SEQUENCER
// =====================================================================================================
void HOT sequencer() {
  if(is_t(em_CPCIR)) {
    show_leds(state);
    switch (state) {
      case 0:
        clear_bits(); 
        set_fetch_tbits();
        apply_bits();
        break;
      case 1:
      case 2:
      case 3:
      case 4:
      case 6:
      case 7:
      case 8:
      case 9:
      case 10:
      case 11:
      case 12:
      case 13:
        apply_bits();
        break;
      case 5:
      case 14:
      case 15:
      case 16:
      case 17:
      case 18:
      case 19:
      case 20:
      case 21:
      case 22:
        break;
      case 23:
        state = -1;
        break;
      default:
        break;
    }
  }
}

// =====================================================================================================
// TIMING BIT MANIPULATION
// =====================================================================================================
void HOT clear_bits() {
  for (uint8_t i = 0; i < 68; ++i) {
    tbits[i][0] = 0b00000000;   
    tbits[i][1] = 0b00000000; 
    tbits[i][2] = 0b00000000;    
  }
}

void HOT set_bits(uint8_t name, uint8_t start, uint8_t count) {
  for (uint8_t j = start; j < (uint8_t)(start + count); j++) {
    if (j < 8)        tbits[name][0] |= (1 << (7 - j));
    else if (j < 16)  tbits[name][1] |= (1 << (7 - (j - 8)));
    else if (j < 24)  tbits[name][2] |= (1 << (7 - (j - 16)));
  }
}

void HOT set_fetch_tbits() {
  set_bits(SPC, 1, 3);  
  set_bits(MER, 1, 3); 
  set_bits(LIN, 2, 1);
  set_bits(LIC, 3, 1);
  set_bits(SIC, 5, 2);
  set_bits(LPC, 5, 1);  
}

void HOT apply_bits() {
  for (uint8_t i = 0; i < 67; ++i) {
    const char* name = BitFieldNames[i];
    uint8_t loc = conn_loc[i];
    uint8_t group = loc >> 5;
    uint8_t index = loc & 0b00011111;
    uint8_t bit = (tbits[i][0] >> (7 - state)) & 0x01;
  }
}

// =====================================================================================================
// INSTRUCTION DECODE
// =====================================================================================================
// Index into inst_mnemonic / inst_category / inst_pattern (globals.cpp); -1 = not an instruction
int decode_opcode_index(uint8_t opcode) {
  static const int8_t alu_index[] = {4, 2, 20, 3, 21, 5, 6, 7};   // clr add inc and orr eor not shl
  if ((opcode & 0xC0) == 0x00) return 0;                   // mov
  if ((opcode & 0xC0) == 0x40) return 1;                   // ldi (SETAB)
  if ((opcode & 0xF0) == 0x80) return alu_index[opcode & 7];
  if ((opcode & 0xFC) == 0x90) return 11;                  // ldr
  if ((opcode & 0xFC) == 0x98) return 12;                  // str
  if (opcode == 0xA5)          return 19;                  // rts = MOV16 PC, XY
  if ((opcode & 0xF8) == 0xA0) return 10;                  // mov16
  if ((opcode & 0xFE) == 0xAC) return 22;                  // ldsw
  if ((opcode & 0xFE) == 0xAE) return 8;                   // hlt
  if (opcode == 0xB0)          return 13;                  // ixy
  if ((opcode & 0xE0) == 0xC0) return 14;                  // lwi (16-bit load into M)
  if (opcode == 0xE6)          return 15;                  // b
  if (opcode == 0xE7)          return 16;                  // bl
  if ((opcode & 0xE1) == 0xE0) return 17;                  // bcc
  if ((opcode & 0xE1) == 0xE1) return 18;                  // blcc
  return -1;
}

void print_inst(uint8_t opcode) {
  Serial.println("============== Print INST ============");
  int idx = decode_opcode_index(opcode);
  Serial.print("Opcode: 0x");
  if (opcode < 0x10) Serial.print("0");
  Serial.print(opcode, HEX);

  if (idx >= 0) {
    Serial.print(" | Category: ");
    Serial.print(inst_category[idx]);
    Serial.print(" | Mnemonic: ");
    Serial.print(inst_mnemonic[idx]);
    Serial.print(" | Pattern: ");
    Serial.println(inst_pattern[idx]);
  } else {
    Serial.println(" | UNKNOWN");
  }
}

uint8_t HOT get_Load_line(uint8_t ddd) {
  const uint8_t load_lines[] = {
    RLA, RLB, RLC, RLD, LM1, LM2, LDX, LDY
  };
  if (ddd < sizeof(load_lines)) {
    return load_lines[ddd];
  }
  return 0xFF;
}

uint8_t HOT get_Select_line(uint8_t sss) {
  const uint8_t select_lines[] = {
    RSA, RSB, RSC, RSD, SM1, SM2, SEX, SEY
  };
  if (sss < sizeof(select_lines)) {
    return select_lines[sss];
  }
  return 0xFF;
}
