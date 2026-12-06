# Register board control sequence: R7..R0 (verified)

Verified 2026-12-06: `rc_simple` T test 100/100 on all four paths (write A/D, read A/D),
after replacing K17, MK6, K20 and MK10. The ESP32 drives every LOAD and ENABLE signal
directly through U7. The board's relay delay chains are not used.

## Signals

| Signal | Chip / pin | Level | Purpose |
|---|---|---|---|
| LDL | U7 GPB0 | idle HIGH, **LOW = release R7..R0** | drop the hold so the old value clears |
| ENL (D_2_RL) | U7 GPB1 | idle LOW, **HIGH = D bus <-> R7..R0** (MK5..MK8) | write or read on the D bus |
| ENHL (A_2_R) | U7 GPB5 | idle LOW, **HIGH = A bus <-> R** (MK9..MK16) | write or read on the A bus |
| D7..D0 out | U2 GPB | data to drive | D bus drivers |
| D7..D0 in | U2 GPA (bit-flipped) | read | D bus readback |
| A7..A0 out | U3 GPB | data to drive | A bus drivers |
| A7..A0 in | U3 GPA (bit-flipped) | read | A bus readback |

Control LEDs, matched by watching the board (2026-12-06):
| Board label | Ref des | Net | U7 pin | Seen in |
|---|---|---|---|---|
| Y1 | ILDL | LDL | GPB0 | A and D writes: H -> L -> H |
| G0 | ISELHL | ENHL | GPB5 | A writes: L -> H -> L |
| G1 | ISELL | ENL | GPB1 | D writes: L -> H -> L |
Y0, Y2, G2 not matched yet (candidates: ILDH / ILDHL / ISELH).

GPA bit flip: GPA0 = bit 7 ... GPA7 = bit 0 on every MCP.
The bus not in use is held at 0x00 throughout.

## Write cycle (S = strobe, 100 ms)

| t (ms) | D-bus write | A-bus write |
|---|---|---|
| 10 | LDL LOW | LDL LOW |
| 45 | LDL HIGH | LDL HIGH |
| 50 | U2 GPB = value | U3 GPB = value |
| 100 | ENL HIGH | ENHL HIGH |
| 150 (100 + S/2) | U2 GPA = WATCHED (driven bus, not latched state) | U3 GPA = WATCHED |
| 200 (100 + S) | ENL LOW | ENHL LOW |
| 250 (150 + S) | U2 GPB = 0x00 | U3 GPB = 0x00 |
| 300 (200 + S) | end, relays hold the value | end, relays hold the value |

## Read cycle (S = 100 ms)

| t (ms) | D-bus read | A-bus read |
|---|---|---|
| 0..50 | no LD pulse (hold stays on) | no LD pulse |
| 50 | U2 GPB = 0x00 | U3 GPB = 0x00 |
| 100 | ENL HIGH | ENHL HIGH |
| 150 | **U2 GPA = register value** | **U3 GPA = register value** |
| 200 | ENL LOW | ENHL LOW |
| 300 | end, register unchanged | end, register unchanged |

During a read the held R relays drive the bus through the MUX contacts; the MCP drives 0x00
and its drivers are off.

## Rules learned

1. **Release before load.** Pulse LD LOW *before* the value goes on the bus. Releasing after
   loading OR's old bits into the new value.
2. **Release 35 ms, then 5 ms gap** before driving the bus, so every relay has dropped out.
3. **WATCHED is not proof of latching.** Check the LEDs (K pin 9) or do a read cycle.
4. **Reads never disturb the register** (no LD pulse).

## Not yet verified
- R8..RF (high byte): LDH (U7 GPB2) and ENH (GPB3) on the D bus; LDHL (GPB4) and A8..AF (U4).
- Design decision (2026-12-06): there is no LDHL. LDL releases the bottom half, LDH the top
  half; a full 16-bit release toggles LDL and LDH together. U7 GPB4 (D_LDHL) is not driven.
  The current sketch pulses LDL + LDH on A writes (the verified runs above pulsed LDL only);
  re-run T to confirm the low byte still passes.
- `0` key clears the register with a full A-bus write of 0x0000 (LDL + LDH).
