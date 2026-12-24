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
#else
#error "Choose the register pair: -DREG_PAIR_AD or -DREG_PAIR_BC (see platformio.ini)"
#endif
