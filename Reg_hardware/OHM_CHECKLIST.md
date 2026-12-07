# Ohm-meter checklist: control nets (rev6 board, after rework)

Every "Expect" below is taken from `Netlist_PCB_2026-10-01.txt` (checked 2026-12-07).
Fill in the **Result** column, then report back.

## Setup
- Power off; unplug the ESP32 USB.
- Meter on the lowest ohms range (or continuity beep).
- **Connected** = under 2 ohms. Write the reading or OK.
- **Not connected** = anything clearly higher (tens of ohms or more). Write the reading or OPEN.
  Different nets are still joined through coils, LEDs and resistors, so they won't read infinite.
- Relay pins: 1 and 16 = coil, 4 and 13 = common, 6 and 11 = NC, 8 and 9 = NO.
- First row of each net: top-side resistor -> back-side relay pin. Every other row: back to back.
- **Resistor pad:** the series resistor has one pad on the net and one on the transistor.
  Use the pad that beeps to the first relay. Write which pad it was if you can tell.

## 1. ENL (D_2_RL, U7 GPB1): D bus -> R7..R0
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 1.1 | R120 (net pad), top | MK5-1 | connected | |
| 1.2 | MK5-1 | MK6-1 | connected | |
| 1.3 | MK6-1 | MK7-1 | connected | |
| 1.4 | MK7-1 | MK8-1 | connected | |
| 1.5 | MK5-1 | J4-2 | connected | |

## 2. ENH (D_2_RH, U7 GPB3): D bus -> R15..R8
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 2.1 | R140 (net pad), top | MK1-1 | connected | |
| 2.2 | MK1-1 | MK2-1 | connected | |
| 2.3 | MK2-1 | MK3-1 | connected | |
| 2.4 | MK3-1 | MK4-1 | connected | |

## 3. ENHL (A_2_R, U7 GPB5): A bus -> R15..R0
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 3.1 | R150 (net pad), top | MK9-1 | connected | |
| 3.2 | MK9-1 | MK10-1 | connected | |
| 3.3 | MK10-1 | MK11-1 | connected | |
| 3.4 | MK11-1 | MK12-1 | connected | |
| 3.5 | MK12-1 | MK13-1 | connected | |
| 3.6 | MK13-1 | MK14-1 | connected | |
| 3.7 | MK14-1 | MK15-1 | connected | |
| 3.8 | MK15-1 | MK16-1 | connected | |
| 3.9 | MK9-1 | J4-3 | connected | |

## 4. LDL (U7 GPB0) -> blue wire -> HOLDH (pin 8 of each register relay)
Netlist K36 = the empty row-3 footprint whose pad 16 is on LDL (silkscreen K37 or K38: write which).
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 4.1 | R115 (net pad), top | empty row-3 footprint pad 16 (K36-16) | connected | |
| 4.2 | K36-16 | CK4-11 (blue wire?) | connected **only through the rework wire** | |
| 4.3 | K36-16 | J4-4 | connected | |
| 4.4 | CK4-11 | J4-5 | connected | |
| 4.5 | CK4-11 | K18-8 (R0) | connected | |
| 4.6 | K18-8 | K17-8 (R1) | connected | |
| 4.7 | K17-8 | K19-8 (R2) | connected | |
| 4.8 | K19-8 | K20-8 (R3) | connected | |
| 4.9 | K20-8 | K22-8 (R4) | connected | |
| 4.10 | K22-8 | K21-8 (R5) | connected | |
| 4.11 | K21-8 | K23-8 (R6) | connected | |
| 4.12 | K23-8 | K24-8 (R7) | connected | |
| 4.13 | K24-8 | K8-8 (R8) | connected | |
| 4.14 | K8-8 | K25-8 (R9) | connected | |
| 4.15 | K25-8 | K9-8 (RA) | connected | |
| 4.16 | K9-8 | K12-8 (RB) | **NOT connected** (PCB bug), unless you added a jumper | |
| 4.17 | K9-8 | K14-8 (RC) | connected | |
| 4.18 | K14-8 | K13-8 (RD) | connected | |
| 4.19 | K13-8 | K15-8 (RE) | connected | |
| 4.20 | K15-8 | K16-8 (RF) | connected | |

## 5. LDH (U7 GPB2)
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 5.1 | R135 (net pad), top | CK4-16 | connected | |
| 5.2 | CK4-16 | CK4-11 (HOLDH) | NOT connected | |

## 6. LDHL (U7 GPB4)
| # | From | To | Expect | Result |
|---|---|---|---|---|
| 6.1 | R145 (net pad), top | CK2-16 | connected | |
| 6.2 | CK2-16 | CK4-11 (HOLDH) | NOT connected | |

## 7. Must NOT be connected (shorts check)
| # | From | To | Nets | Expect | Result |
|---|---|---|---|---|---|
| 7.1 | MK5-1 | MK1-1 | ENL - ENH | NOT connected | |
| 7.2 | MK5-1 | MK9-1 | ENL - ENHL | NOT connected | |
| 7.3 | MK1-1 | MK9-1 | ENH - ENHL | NOT connected | |
| 7.4 | K8-8 | K8-13 | HOLDH - +5V | NOT connected | |
| 7.5 | K8-8 | K8-16 | HOLDH - GND | NOT connected | |
| 7.6 | K25-8 | K25-13 | HOLDH - +5V (R9) | NOT connected | |
| 7.7 | K12-8 | K12-13 | RB hold - +5V | NOT connected | |

7.4-7.7 look for anything that would keep R8, R9 or RB powered when LDL goes LOW.

## Blue wire 1 (unknown)
| End | Ref des and pin where it's soldered | Beeps to J4-2 (ENL)? | Beeps to +5V (K18-13)? | Beeps to GND (K18-16)? |
|---|---|---|---|---|
| A | | | | |
| B | | | | |

## Short yellow wire (unknown)
| End | Ref des and pin |
|---|---|
| A | |
| B | |
