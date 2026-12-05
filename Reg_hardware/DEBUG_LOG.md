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

## Still untested
- Upper byte R8-RF (E mode, D_2_RH).
