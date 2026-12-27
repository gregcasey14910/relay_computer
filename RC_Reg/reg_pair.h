// reg_pair.h - which two registers this relay board is: LO = R0..R7, HI = R8..RF
#pragma once

#if defined(REG_PAIR_AD)
#define LO_NAME 'A'
#define HI_NAME 'D'
#define LOAD_LO RLA
#define LOAD_HI RLD
#define SEL_LO  RSA
#define SEL_HI  RSD
#define LO_IDX  IDX_REG_A
#define HI_IDX  IDX_REG_D
#elif defined(REG_PAIR_BC)
#define LO_NAME 'B'
#define HI_NAME 'C'
#define LOAD_LO RLB
#define LOAD_HI RLC
#define SEL_LO  RSB
#define SEL_HI  RSC
#define LO_IDX  IDX_REG_B
#define HI_IDX  IDX_REG_C
#elif defined(REG_PAIR_XY)
#define LO_NAME 'Y'
#define HI_NAME 'X'
#define LOAD_LO LDY
#define LOAD_HI LDX
#define SEL_LO  SEY
#define SEL_HI  SEX
#define LO_IDX  IDX_REG_XY
#define HI_IDX  IDX_REG_XY
#define LOAD_16 LXY        // all 16 bits, from and to the address bus
#define SEL_16  SXY
#else
#error "Choose the register pair: -DREG_PAIR_AD, -DREG_PAIR_BC or -DREG_PAIR_XY (see platformio.ini)"
#endif
