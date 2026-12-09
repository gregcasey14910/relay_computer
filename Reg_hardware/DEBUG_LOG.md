# Register board (Reg_B, COM3) debug log

Test sketch: `rc_simple/` (ESP32-C3 on COM3, monitor 115200).

## Signal path per bit (from Netlist_PCB_2026-10-01.txt)

| Bit | A-bus MUX (ENHL / A_2_R) | D-bus MUX (ENL / D_2_RL) | Register relay | LED |
|-----|--------------------------|--------------------------|----------------|-----|
| R0 | MK9 pin 8 -> 4   | MK5 pin 8 -> 4   | K18 | K18-9 |
| R1 | MK9 pin 9 -> 13  | MK5 pin 9 -> 13  | K17 | K17-9 |
| R2 | MK10 pin 8 -> 4  | MK6 pin 8 -> 4   | K19 | K19-9 |
| R3 | MK10 pin 9 -> 13 | MK6 pin 9 -> 13  | K20 | K20-9 |
| R4 | MK11 pin 8 -> 4  | MK7 pin 8 -> 4   | K22 | K22-9 |
| R5 | MK11 pin 9 -> 13 | MK7 pin 9 -> 13  | K21 | K21-9 |
| R6 | MK12             | MK8              | K23 | K23-9 |
| R7 | MK12             | MK8              | K24 | K24-9 |

- Register relay K latches itself: pin 4 (R net) closes to pin 8 (HOLDH), feeding its own coil (pin 1, pin 16 = GND).
- The LED is driven by K's second pole (pin 13 = +5 V, pin 9 = LED), so LEDs show the latched register state.
- **PCB bug:** K20-9 and LED3-2 have no trace (each alone on its net). Fixed on this board with a jumper K20-9 -> LED3-2.
- The MUX relays are bidirectional. Read = close the MUX with the MCP driving 0x00 and no HOLDL pulse; the held R relays drive the bus and GPA reads it (A1 -> R5 -> W_ABUS1 -> U3 GPA).
- WATCHED during a write cycle shows the driven bus, not the latched state.

## History (2026-12-05)

1. **HOLDL timing.** Old bits OR'd into new values. Fixed in software: HOLDL (U7 GPB0, active LOW, cuts the hold) is now pulsed 10-45 ms, *before* the value is loaded.
2. **A0 and A3 LEDs** (dark in September) now light.
3. **K17 (R1) replaced.** It pulled in but did not hold on either bus; a 500 ms strobe did not help.
4. **R4 (K22)** flickered but did not hold on either bus. It passes in the T test now.
5. **T random test** (100 values, write A/D, read A/D) with retries on FAIL. Last run: 45/100, bits 0, 1, 4-7 perfect; no bit was ever extra; reads never disturb the register.

## Open faults

### Bit 2: D path open — FIXED by replacing MK6 (T test 85/100, bit 2 never missing)

### Bit 3 update after MK6 swap (T test 85/100)
- All 15 fails are bit 3 read on the A bus; the D read of the same value always passes.
- Rereads on A mostly give the same wrong result (13/15), but a rewrite sometimes fixes it (5/15).
  The state follows the *write*, not the read: each read re-closes MK10, so a dirty MK10 contact
  would vary per read. This points at **K20's hold contact (pin 4 <-> 8)** landing with high
  resistance on some writes, leaving R3 below the A-side input threshold but still holding the coil.
- **Next:** write 0F on A, then at rest meter K18-1, K17-1, K19-1, K20-1 to GND. A low K20-1
  (vs ~5 V on the others) confirms K20. Repeat a few writes until one fails (mode Y, value 08).

### Bit 3 after replacing K20 (2026-12-06, T test 74/100)
- K20 was NOT the cause. Bit 3 read on the A bus now fails **26/26** (was ~60%); rereads and
  rewrites never pass. D reads always see bit 3; A writes of bit 3 latch (AD path 0/25 fails).
- Went from intermittent to solid after soldering near K20: suspect a joint/trace in the
  R3 -> MK10-13 -> contact -> MK10-9 -> A3 -> R15 -> U3-25 read path, or the A3 driver loading A3.
- **Next:** mode Y, value 08, strobe 2000 ms, `/` to repeat. During the read, meter to GND:
  MK10-13 (R3), MK10-9 (A3), U3-25 (W_ABUS3). Compare with bit 2: MK10-4, MK10-8, U3-26.
  The first point that is low (where bit 2's matching point is high) is the break.

### Bit 3 FIXED by replacing MK10 (2026-12-06): T test 100/100. Lower byte R0-R7 done.

## Upper byte status (2026-12-06, paused to rethink)
- R8, R9, RB latch but never release (LDL, LDH, and even LDL+LDH+LDHL pulses); RA only
  flashes; RC releases. Power-off is the only sure clear.
- Control LED mapping is uncertain: the "LDH" yellow LED stays dark with GPB2 HIGH. Being
  checked whether it follows GPB4 instead (board vs netlist mismatch?).
- Board has rework and the netlist may not match it (e.g. LDL releases R0-R7 although the
  netlist shows no LDL path to HOLDH; K12-8 and K20-9 PCB bugs).
- Sketch state is experimental (Q/R/S modes, GPB4 driven HIGH idle). Not committed.
- Plan: build a ground-truth table from the board itself (each U7 GPB pin alone -> which
  LED, which relays, which net) before more firmware changes.

## Ohm check results (2026-12-07, OHM_CHECKLIST / relay_BP slides 13-15)
- ENL, ENH, ENHL: all coil links and resistor-to-first-coil checks pass (1.1-3.9).
- Hold is ALREADY SPLIT on the board (netlist shows one HOLDH):
  - HOLD_L group: CK4-11, J4-5, K18/K17/K19/K20/K22/K21/K23/K24 pin 8 all connected.
  - HOLD_H group "A": K8/K25/K9/K12/K14/K13/K15/K16 pin 8 connected to each other, NOT to HOLD_L.
    K12-8 is in the group (PCB bug already worked around).
- 4.2/4.3 (K36-16 -> CK4-11, K36-16 -> J4-4): "X, don't care, removed" (not measured).
- Sheet 3 (LDH/LDHL/shorts 7.x, unknown wires) not measured yet.
- User plan: jumper the LDH driven net (R135 net pad / CK4-16 pad, U7 GPB2) to the HOLD_H group,
  so LDL = hold/release R7..R0 and LDH = hold/release R15..R8. LDH driver = AO3401A + 1 ohm,
  same as LDL.

## Both blue wires cut (2026-12-07)
- User cut both blue rework wires (they went to pads of the removed control-logic relays).
- Firmware now: HOLDL = GPB0, HOLDH = GPB2, GPB4 held LOW; U7 GPA net readback printed.
- Result: **DL (D mode, R7..R0) works great**, so LDL reaches the lower hold group without
  those wires. **E (R15..R8) no longer sticks the old value** (additive fault gone): the data
  shows on the LEDs during the strobe (mux works; one bit shaky, later) but **does not latch**.
- Conclusion: one blue wire was the always-on feed for the upper hold group; now the group has
  no feed at all. Next: jumper LDH net (R135 net pad / CK4-16 pad, U7 GPB2) to the upper group
  (any K8/K25/K9/K12/K14/K13/K15/K16 pin 8, e.g. K8-8). Firmware already drives HOLDH = GPB2.

## Upper byte working — full 16-bit register PASSES (2026-12-08)
- LDH driver verified: CK4-16 (LDH net) = 5.0 V idle, 0 V on release (K36-16 = LDL net, same).
  An earlier 0.4 V / 0.14 V reading was a probing error (wrong pins); U7 GPIOB readback showed
  GPB0/GPB2 really HIGH.
- Jumper added: CK4-16 (LDH net, U7 GPB2) -> K8-8 (upper hold group). R8..RF now latch.
- Firmware model: HOLDL (GPB0) holds R0..R7, HOLDH (GPB2) holds R8..RF. A-bus write releases
  both; D low byte releases HOLDL only; D high byte releases HOLDH only. Release happens with
  all MUX relays open, before the select.
- First 50-trial T test: 30/50, every fail = bit A (RA, K9) missing, from both buses, reread
  never passes -> K9 does not hold. After fixing RA (K9): **T 50/50**, all 9 write/read
  combinations (A, DL, DH x A, DL, DH), no missing/extra bits, half-writes never disturb
  the other half.
- rc_simple cleaned up to A/D/E modes, 0 clear (mode switch also clears and sets VAL=0),
  G = A-bus write A5A5, H = A-bus read, T = 50-trial random test.

## Upper byte R8-RF (reference)
| Bit | D-bus MUX (ENH / D_2_RH) | A-bus MUX (ENHL / A_2_R) | Register relay |
|-----|--------------------------|--------------------------|----------------|
| R8 | MK2 8->4 (D0)   | MK13 8->4 (A8)  | K8  |
| R9 | MK2 9->13 (D1)  | MK13 9->13 (A9) | K25 |
| RA | MK1 8->4 (D2)   | MK14 8->4 (AA)  | K9  |
| RB | MK1 9->13 (D3)  | MK14 9->13 (AB) | K12 (pin 8 NOT on HOLDH: PCB bug) |
| RC | MK3 8->4 (D4)   | MK15 8->4 (AC)  | K14 |
| RD | MK3 9->13 (D5)  | MK15 9->13 (AD) | K13 |
| RE | MK4 8->4 (D6)   | MK16 8->4 (AE)  | K15 |
| RF | MK4 9->13 (D7)  | MK16 9->13 (AF) | K16 |
- The A bus is 16 bits: A_2_R closes MK9-12 and MK13-16 together. A8-AF are driven by U4 GPB and
  read on U4 GPA (I2C 0x23, same layout and bit flip as U3).
- (Netlist shows one HOLDH for all 16 relays; on this board the hold is split: HOLDL group
  R0..R7, HOLDH group R8..RF fed by the LDH jumper.)

### Bit 2: D path open (hard fault) — original notes
- D writes never latch bit 2; D reads never see it. A path is perfect.
- Manual check: `D` + `F` -> LED2 dark; `A` + `F` -> LED2 lit.
- K19, the MK6 coil (bit 3 works through MK6) and the D2 driver/readback are good.
- Suspect: MK6 pin 8 -> contact -> pin 4 -> R2 net -> K19-1.
- **Next:** strobe 2000 ms (`D`, `+` x38, `F`, `/` to repeat), meter to GND during the strobe:
  MK6-8 (expect 5 V), MK6-4 (5 V), K19-1 (5 V). The first 0 V point locates the break.
  Pin 8 at 5 V and pin 4 at 0 V -> replace MK6.

### Bit 3: A-bus read fails (intermittent, mostly sticky)
- Register always holds bit 3 (D reads see it); writes through MK10 work.
- Only reading on the A bus fails; rereads mostly fail, rewrite rarely helps.
- Suspect: dirty MK10 contact A3 <-> R3 (pin 9 <-> 13) that conducts at write current (~40 mA) but not at read current. Alternative: A3 driver (R11 / P1-8) not fully off, loading the line.
- **Next:** reflow MK10 pins 9 and 13; meter MK10-13 to MK10-9 during a long A read (needs an `R` single-read key, not yet written); replace MK10 if needed.

## Status
- Reg_B register board: all 16 bits pass (T 50/50, 2026-12-08).
