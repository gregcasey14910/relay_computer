# Register board #2: assembly and bring-up plan

Source: `Netlist_PCB_2026-10-01.txt` plus what board #1 (Reg_B) taught us (`DEBUG_LOG.md`).
Control model: the ESP32 drives every select and load through U7. Bus data comes from the
ESP32 (ESP-NOW -> MCP23017 GPIO -> SMT drivers), not from the backplane.

Starting point: **all SMT parts are fitted** (ESP32-C3 U1, MCPs U2/U3/U4/U7, drivers, resistors,
diodes). Through-hole parts are not. Rule: **fit a little, test it, record it, then go on.**
Each phase ends with a checkpoint. Do not start the next phase until it passes.

## Through-hole parts

| Group | Ref des | Fit? |
|---|---|---|
| Power in | P4 (2x5, +5V pins 1-4, GND pins 5-10) | yes |
| Power LEDs | LED_5V, LED_VDD (3V3) | yes |
| Test headers | J4 "Proof of Life", J5 "Grounds" (8x GND) | yes |
| I2C / spare | CON1 (SDA, SCL, VDD, GND), H5 (5V, GND, VDD, GPIO4, GPIO3, SEL2BP, SCL, SDA) | optional (CON1 handy for a logic analyser) |
| Buzzer | BUZ1 (GPIO10) | optional |
| Control LEDs, 3 mm | ILDL, ILDH, ILDHL, ISELL, ISELH, ISELHL | yes |
| Register LEDs | LED0-LED9, LEDA-LEDF (driven by K pin 9) | yes (front bracket: see the note in phase 7) |
| Register relays | K8 K9 K12 K13 K14 K15 K16 K17 K18 K19 K20 K21 K22 K23 K24 K25 | yes |
| MUX relays | MK1-MK16 | yes |
| Delay-chain / backplane relays | CK1-CK4, K36, K37, MK17, MK18 | **no** |
| Backplane | P1 (A-Bus), P2 (Ctrl-Y), P3 (DC-Bus), J1, J2, J3 | **no** (J3 pads used as jumper points, below) |

Already-fitted SMT parts that served the omitted relays (CD1, CD2, CD3, CD5, MD17, MD18) sit on
nets that no longer have a source or a coil. Leave them.

---

## Phase 0: preparation (no soldering)

| Step | Action | Pass |
|---|---|---|
| 0.1 | Run all 32 relays through the tester. Sharpie the SN. | 32 GOOD on the Latest tab |
| 0.2 | Look over the SMT work under a magnifier: bridges on U2/U3/U4/U7 (SOIC-28) and on U1 | no bridges or lifted pins |
| 0.3 | **R106 must NOT be fitted** (split power, decided 2026-12-09). It is the 0 ohm 1206 that would tie board +5V to the ESP32 5V pin. If it is there, remove it. | R106 pads open; ESP_5V to +5V reads open |

## Phase 1: bare board, unpowered (meter in ohms)

Setup: power off, ESP32 USB unplugged, no through-hole parts fitted (probe the bare pads).
Part-pin = ref des and pin number, as in `Netlist_PCB_2026-10-01.txt`. Relay pads: 1/16 coil,
4/13 COM, 6/11 NC, 8/9 NO. MCP23017 (SOIC-28): pin 9 VDD, pin 10 VSS.

| Step | Probe A | Probe B | What it checks | Expect |
|---|---|---|---|---|
| 1.1 | P4-1 (+5V) | P4-5 (GND) | 5 V rail shorted to ground | no short: above 100 ohm, climbing as C1 charges |
| 1.2 | CON1-3 (VDD) | CON1-4 (GND) | 3.3 V rail shorted to ground (same nets: U2-9 / U2-10) | no short: above 100 ohm |
| 1.3 | P4-1 (+5V) | CON1-3 (VDD) | 5 V rail shorted to the 3.3 V rail | no short: above 100 ohm |
| 1.4 | K18-8 | K8-8 | lower hold group (K17-K24, R0-R7) joined to upper (K8 K9 K12-K16 K25, R8-RF)? | record: open = split, good; ~0 ohm = joined, do F5 |
| 1.5a | J4-5 | K18-8 | which hold group test pin J4-5 is on | record |
| 1.5b | J4-5 | K8-8 | (same, other group) | record; if split, only one of 1.5a / 1.5b reads ~0 ohm |
| 1.6 | K12-8 | K8-8 | PCB bug F2: K12 hold pin has no trace | open (fix: jumper K12-8 to K25-8) |
| 1.7 | K20-9 | LED3-2 | PCB bug F1: LED3 has no drive | open (fix: jumper K20-9 to LED3-2) |

## Phase 2: power entry

Fit: **P4, LED_5V, LED_VDD, J5, J4**.

| Step | Action | Pass |
|---|---|---|
| 2.1 | Bench supply 5.0 V, **current limit 200 mA**, into P4. No USB. | LED_5V on, **LED_VDD off** (VDD comes from the ESP32, see power note); current small (tens of mA) |
| 2.2 | Meter +5V at J5 / P4 (P4 only), then VDD at CON1-3 once USB is in (step 2.4) | 5.0 V; 3.3 V with USB |
| 2.3 | Touch the MCPs and the ESP32 module | none warm |
| 2.4 | Plug in USB | LED_VDD on; VDD 3.3 V; ESP32 enumerates as a COM port |

## Phase 3: logic and drivers, no relays

Firmware: a bring-up sketch (to write, based on rc_simple) with an I2C scan, a key per U7 line,
and a walking-bit test on every data driver with readback.

| Step | Action | Pass |
|---|---|---|
| 3.1 | I2C scan | 4 devices: U2 (D bus), U3 (A0-A7), U4 (A8-AF, 0x23), U7 (control) |
| 3.2 | Each U7 output alone: D_LDL, D_ENL, D_LDH, D_ENH, D_ENHL (GPB0-3, GPB5) | driven net swings 0 V / 5 V at its test point (below); U7 GPA readback (W_LDL ... W_ENHL) follows |
| 3.3 | D_LDHL (GPB4) | leave LOW; it has no job now |
| 3.4 | Walking 1 and walking 0 on U2 GPB, U3 GPB, U4 GPB | each bit's readback on GPA follows (bit-flipped); A0 also visible at J4-8 |
| 3.5 | BUZ1 beep (if fitted) | beeps |

Control-line test points (driven side):

| Line | U7 pin | Measure at |
|---|---|---|
| LDL | GPB0 | J4-4 or J3-6 pad (idle 5 V, LOW = release) |
| ENL (D_2_RL) | GPB1 | J4-2 |
| LDH | GPB2 | J3-4 pad or CK4-16 pad |
| ENH (D_2_RH) | GPB3 | MK1-1 pad |
| ENHL (A_2_R) | GPB5 | J4-3 |

## Phase 4: rework (before any relay)

| # | Jumper | Why |
|---|---|---|
| F1 | **K20-9 -> LED3-2** | PCB bug: LED3 never lights |
| F2 | **K12-8 -> K25-8** (upper hold group) | PCB bug: RB never holds |
| F3 | **LDL -> lower hold group**: J3-6 pad -> K18-8 | feed for R0..R7 hold |
| F4 | **LDH -> upper hold group**: J3-4 pad (or CK4-16) -> K8-8 | feed for R8..RF hold (as on board #1) |
| F5 | **Needed: 1.4 read a short on board #2 (2026-12-09).** Cut the HOLDH trace between the upper block (K8/K25 column, x ~41 mm) and CK4 (x ~64 mm), in the unfitted K37/CK3 column (deck slide 22). Find the exact spot on board #1, which is already split with CK4-11 and J4-5 on the lower group. Two knife cuts ~1 mm apart, lift the copper. | K18-8 to K8-8 open; K18-8 to CK4-11 and J4-5 ~0 ohm; K8-8 to K25-8, K9-8, K13-8..K16-8 ~0 ohm |

| Step | Check | Pass |
|---|---|---|
| 4.1 | Ohms: J3-6 to each of K17..K24 pin 8 | ~0 ohm |
| 4.2 | Ohms: J3-4 to each of K8 K9 K12 K13 K14 K15 K16 K25 pin 8 | ~0 ohm |
| 4.3 | Ohms: K18-8 to K8-8 | open |
| 4.4 | Powered: toggle LDL / LDH | K18-8 follows LDL only, K8-8 follows LDH only |

## Phase 5: control LEDs

Fit ILDL, ILDH, ISELL, ISELH, ISELHL (ILDHL optional; it shows the unused LDHL).

| Step | Pass |
|---|---|
| 5.1 | Each U7 line lights only its own LED. Record which board label (Y0/Y1/Y2/G0/G1/G2) is which line; board #1 never matched Y0, Y2, G2. |

## Phase 6: MUX relays, one group at a time

Coil current is about 36 mA per relay (HK19F 5 V). Set the supply limit to about 1.5 A from here on.

| Step | Fit | Test | Pass |
|---|---|---|---|
| 6.1 | MK9-MK16 (A bus, ENHL) | toggle ENHL | 8 clicks; supply current rises about 0.3 A, then falls back |
| 6.2 | MK5-MK8 (D low, ENL) | toggle ENL | 4 clicks; about 0.15 A |
| 6.3 | MK1-MK4 (D high, ENH) | toggle ENH | 4 clicks; about 0.15 A |

## Phase 7: register relays and LEDs, one byte at a time

Front bracket note: the register LEDs go into the front bracket. If the new bracket is not
ready, fit them on short leads or leave them for later, and use readback for the tests.

| Step | Fit | Test | Pass |
|---|---|---|---|
| 7.1 | K17 K18 K19 K20 K21 K22 K23 K24 + LED0-LED7 | rc_simple A mode, then D mode, low byte; `F`, `0`, SPACE | each LED follows its bit, holds after the strobe, clears on 0 |
| 7.2 | (same) | T test | no fails on bits 0-7 (upper bits are not fitted yet: expect fails there only) |
| 7.3 | K8 K9 K12 K13 K14 K15 K16 K25 + LED8-LEDF | E mode (high byte), G / H (A5A5) | LEDs show A5A5, H reads A5A5 |
| 7.4 | (same) | T test | **T 50/50** on all 9 paths |

## Phase 8: finish

| Step | Action |
|---|---|
| 8.1 | Fill in the SN table below, commit it with the T result |
| 8.2 | Fit the board in the new front bracket, then rerun T |
| 8.3 | Load the register firmware (ESP-NOW node) and add the node to Master / CYD_MONITOR |

## Power note: split power (R106 not fitted)

Decided 2026-12-09: board #2 runs on split power, the same as board #1.

- **USB** powers the ESP32. The board has no 3.3 V regulator of its own: VDD (MCPs, pull-ups,
  LED_VDD) comes from the ESP32 module's 3V3 pin (U1-14), so VDD is there only with USB in.
- **P4** (bench supply, 5 V) powers board +5V: relay coils, drivers, LED_5V.
- **R106 is left off.** It would join USB 5V and P4 5V: then the relays could draw from the PC
  port (16 held relays are about 0.6 A, over USB 2.0's 0.5 A), and the bench supply could push
  current back into the PC.
- Expect LED_5V alone on P4 without USB. Both on = both supplies present.
- Watch on first power-up: with P4 on and no USB, the MCPs are unpowered, so the drivers see no
  defined input. Check no relay drivers turn on in that state (phase 6 onward, before USB).

## Relay SN record (fill in from the tester)

| Ref | SN | Ref | SN | Ref | SN | Ref | SN |
|---|---|---|---|---|---|---|---|
| K8 | | K16 | | K24 | | MK8 | |
| K9 | | K17 | | K25 | | MK9 | |
| K12 | | K18 | | MK1 | | MK10 | |
| K13 | | K19 | | MK2 | | MK11 | |
| K14 | | K20 | | MK3 | | MK12 | |
| K15 | | K21 | | MK4 | | MK13 | |
| | | K22 | | MK5 | | MK14 | |
| | | K23 | | MK6 | | MK15 | |
| | | | | MK7 | | MK16 | |
