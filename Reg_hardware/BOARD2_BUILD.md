# Register board #2: assembly and bring-up plan

Source: `Netlist_PCB_2026-10-01.txt` plus what board #1 (Reg_B) taught us (`DEBUG_LOG.md`).
Control model: the ESP32 drives every select and load through U7. Bus data comes from the
ESP32 (ESP-NOW -> MCP23017 GPIO -> SMT drivers), not from the backplane.

Starting point: **all SMT parts are fitted** (ESP32-C3 U1, MCPs U2/U3/U4/U7, drivers, resistors,
diodes). Through-hole parts are not. Rule: **fit a little, test it, record it, then go on.**
Each phase ends with a checkpoint. Do not start the next phase until it passes.

## Status 2026-12-11: parked, waiting for relays and the LED bracket

- **Fitted:** all 16 register relays (K8 K9 K12-K25), A-bus MUX MK9-MK12 + MK14-MK16, D-low MUX MK5-MK8.
  Rework F5 (cut), F3 (J4-4 -> K17-8), F4 (J3-4 / LDH -> K8-8) done; F4 made the high byte hold.
- **Not fitted (relay shortage):** **MK13** (A-bus MUX for R8, R9) and **MK1-MK4** (the whole D-high MUX, R8..RF).
- **rc_simple G** (random test that models the missing relays): 20 OK, 25 EXPLAINED, **5 FAIL - all RA and/or RC**
  on the A path (RA 3/3, RC 5/5). Low byte perfect; RB RD RE RF good.
- **Open faults:** RA = K9 + MK14 pin 4; RC = K14 + MK15 pin 4. First check: A then F - do the RA / RC LEDs hold?
  (yes -> read path MK14-4 / MK15-4; no -> K9 / K14 or the write contacts). Ohms: K9-4 to MK14-4, K14-4 to MK15-4,
  K9-8 and K14-8 to K8-8. (Board #1 also needed K9 replaced.)
- **When the relays come:** fit MK13 and MK1-MK4 (ENH drive: U7-4 -> R142 -> Q53 -> Q54 -> R140 -> ENH, test point
  MK1-1 pad, ISELH LED), fix RA / RC, then run **T** (nothing modelled): expect 50/50.
- **When the bracket comes:** fit LED0-LEDF and the control LEDs (phase 5, 7.1, 7.3); F1 (K20-9 -> LED3-2) goes in with LED3.
- Board #1 (COM3) re-checked the same day with rc_simple T: **good**.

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

| Step | Probe A | Probe B | What it checks | Expect | Board #2 (2026-12-09) |
|---|---|---|---|---|---|
| 1.1 | P4-1 (+5V) | P4-5 (GND) | 5 V rail shorted to ground | no short: above 100 ohm, climbing as C1 charges | good |
| 1.2 | CON1-3 (VDD) | CON1-4 (GND) | 3.3 V rail shorted to ground (same nets: U2-9 / U2-10) | no short: above 100 ohm | good |
| 1.3 | P4-1 (+5V) | CON1-3 (VDD) | 5 V rail shorted to the 3.3 V rail | no short: above 100 ohm | good |
| 1.4 | K18-8 | K8-8 | lower hold group (K17-K24, R0-R7) joined to upper (K8 K9 K12-K16 K25, R8-RF)? | record: open = split, good; ~0 ohm = joined, do F5 | short at first; **open after the F5 cut** |
| 1.5a | J4-5 | K18-8 | which hold group test pin J4-5 is on | record | short: **J4-5 is on the lower group** (as board #1) |
| 1.5b | J4-5 | K8-8 | (same, other group) | record; if split, only one of 1.5a / 1.5b reads ~0 ohm | open |
| 1.6 | K12-8 | K8-8 | PCB bug F2: K12 hold pin has no trace | open (fix: jumper K12-8 to K25-8) | open: F2 confirmed |
| 1.7 | K20-9 | LED3-2 | PCB bug F1: LED3 has no drive | open (fix: jumper K20-9 to LED3-2) | open: F1 confirmed |

Also done: ESP32-C3 (U1) soldered and tested on USB (COM18): chip answers, I2C scan finds U2 0x20, U3 0x21,
U7 0x22, U4 0x23.

## Phase 2: power entry

Fit: **P4, LED_5V, LED_VDD, J5, J4**.

| Step | Action | Pass |
|---|---|---|
| 2.1 | Bench supply 5.0 V, **current limit 200 mA**, into P4. No USB. | LED_5V on, **LED_VDD off** (VDD comes from the ESP32, see power note); current small (tens of mA) |
| 2.2 | Meter +5V at J5 / P4 (P4 only), then VDD at CON1-3 once USB is in (step 2.4) | 5.0 V; 3.3 V with USB |
| 2.3 | Touch the MCPs and the ESP32 module | none warm |
| 2.4 | Plug in USB | LED_VDD on; VDD 3.3 V; ESP32 enumerates as a COM port |

**Board #2 (2026-12-09): VDD floating, open.** LED_VDD flickers only while the I2C test
runs and is dark otherwise. With P4 +5V on, VDD reads about 2 V; with P4 off, about 0 V. The
2 V is back-feed, not supply: +5V through the driver pull-ups into the MCP outputs and through
their ESD diodes onto VDD. Suspect the U1-14 (3V3) joint is open. **Keep P4 off until fixed.**

1. Power off, USB out: beep U1-14 to CON1-3 (should be ~0 Ω).
2. USB in, P4 off: U1-14 pad on the module to GND should read 3.3 V (module is good).
3. Reflow U1-14 with flux; check for no bridge to U1-15 (GND) or U1-16 (5V).
4. Pass: CON1-3 = 3.3 V steady on USB alone, LED_VDD steady on, still 3.3 V with P4 added.
   Then rerun the I2C scan on COM18 (expect 0x20-0x23).

**Fixed (2026-12-10):** the cause was the ESP32 module's **GND pin to the main PCB** (open joint), not U1-14.
After the repair both power LEDs (LED_5V, LED_VDD) are on steadily, and the RC_Diag I2C scan on COM18
finds U2 0x20, U3 0x21, U7 0x22, U4 0x23. Lesson: a floating VDD that reads ~2 V from back-feed can be
an open ground just as well as an open supply pin - check both module power joints.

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

**Board #2 (2026-12-10):** 3.1 pass (0x20-0x23). 3.4 pass with RC_Diag tests 2/3/4 on COM18 (full 0-255 count, not only a
walking bit): U3 ABUS[7:0] 256/256, U4 ABUS[15:8] 256/256, U2 DBUS[7:0] 256/256, no FAIL. 3.2 (U7 lines) not yet run.
Builder also ran RC_Diag 0 (LED count, GPIO5-10 + U7 bits 6-9), 1 (I2C scan) and 6 (SSD1306 OLED): all work.

Control-line test points (driven side):

| Line | U7 pin | Measure at |
|---|---|---|
| LDL | GPB0 | J4-4 or J3-6 pad (idle 5 V, LOW = release) |
| ENL (D_2_RL) | GPB1 | J4-2 |
| LDH | GPB2 | J3-4 pad or CK4-16 pad |
| ENH (D_2_RH) | GPB3 | MK1-1 pad |
| ENHL (A_2_R) | GPB5 | J4-3 |

## Phase 4: rework

**F5 (cut) is done before any relay. The jumpers F1-F4 go in with the relays they connect to**
(decided 2026-12-09: easier to solder to fitted relay pins on the bottom side). Each one must be in
before that byte's test in phase 7.

| # | Jumper / cut | Why | When |
|---|---|---|---|
| F5 | cut HOLDH between CK4 and K24, top side (deck slide 22) | the two hold groups must hold separately | **done** (1.4 now open). Still run the rest of the slide 22 checks: K24-8 to K18-8 ~0 ohm; K8-8 to K25-8, K9-8, K13-8..K16-8, CK4-11 ~0 ohm |
| F3 | **J4-4 (LDL) -> K17-8** (changed 2026-12-10, was J3-6 pad -> K18-8; same nets) | feed for the R0..R7 hold | with K17-K24, before 7.1. First, power off: K17-8 to K18-8 and to K24-8 ~0 ohm, K17-8 to K8-8 open. Solder to the underside of J4-4 so the pin stays free for a probe |
| F1 | **K20-9 -> LED3-2** | PCB bug: LED3 never lights | with K20 and LED3 (LED3 may wait for the bracket); R3 itself works without it |
| F4 | **J3-4 pad (LDH, or CK4-16) -> K8-8** | feed for the R8..RF hold (as on board #1) | with K8 K9 K12-K16 K25, before 7.3 |
| F2 | **K12-8 -> K25-8** | PCB bug: RB never holds | with K12 and K25, before 7.3 |

The phase 6 MUX relays need no jumper.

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
| 7.0 | K17 K18 K19 K20 K21 K22 K23 K24 + **jumper F3** (+ F1 if LED3 is fitted) | ohms, power off: J4-4 to each of K17..K24 pin 8 | ~0 ohm; J4-4 to K8-8 open |
| 7.1 | LED0-LED7 (or leave for the bracket and use readback) | powered: toggle LDL; rc_simple A mode, then D mode, low byte; `F`, `0`, SPACE | K18-8 follows LDL only; each bit follows, holds after the strobe, clears on 0 |
| 7.2 | (same) | T test | no fails on bits 0-7 (upper bits are not fitted yet: expect fails there only) |
| 7.3a | K8 K9 K12 K13 K14 K15 K16 K25 + **jumpers F4 and F2** | ohms, power off: J3-4 to each of K8 K9 K12 K13 K14 K15 K16 K25 pin 8 | ~0 ohm; J3-4 to K18-8 open |
| 7.3 | LED8-LEDF (or later) | powered: toggle LDH; E mode (high byte), G / H (A5A5) | K8-8 follows LDH only; A5A5 shown and read back |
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

## 2026-12-26: X and Y, slot 4

- rc_simple T test, relays on 5 V: 50/50, all 16 bits, all 9 write/read paths.
- Machine firmware: `RC_Reg` env `rc_reg_xy` (Y = R0..R7, X = R8..RF, 16-bit moves over the A bus). In the machine with the
  relays off: steps 1 to 5 of the exerciser passed, 0 messages lost. Not yet run in the machine with the relays on.
