# Sequencer_2910: an Am2910 as the state generator (future)

Simulated on the PC, 2026-12-26. No hardware yet, not connected to the Master.

- **Parts:** Am2910 (5 V), one 32K x 8 SRAM at 3.3 V (e.g. AS6C62256), two MCP23017, an ESP32.
- **The 2910's outputs Y0-Y4 are the state.** With the opcode (8 lines) and a byte number (2 lines) they address the SRAM.
- **The word is 24 bits, 3 bytes:** see `microcode.py`. The ESP32 reads it, decodes it and sends the ESP-NOW messages. It
  loads the SRAM at power-up. It never decides anything from the opcode.
- **2910 instructions used:** CONT (next state), JZ (end of the instruction), CJP (state 21 of a GOTO: 22-23 = jump,
  24-25 = no jump). Wired: D = 24, CI = 1, /CCEN = 0, /RLD = 1.
- **Each state, in this order:** read the word, do the cards, clock the 2910, then write that word's 2910 instruction and
  the condition to the MCP. The 2910 then shows the next state.

![Block diagram](block_diagram.png)

The pin numbers and I2C addresses in the drawing (`block_diagram.py`) are a first choice; the simulation has signals only.
Before building: the high level of the 5 V 2910's Y outputs into the 3.3 V parts, pull-ups on /WE and both /OE for power-up,
and GPA7 as an input (Microchip's newer data sheet wants GPA7 and GPB7 as outputs only; D7 is read there).

`python microcode.py` writes `out/microcode.bin` and the readable `out/microcode.txt`.
`python test_2910.py` runs three tests, all passed:

| Test | Result |
|---|---|
| All 256 opcodes with all flags against the Master's own C++ decoder | 28528 states, 0 differ |
| Simulated board against the simulator of PC_RC_CTRL, random registers | 8192 instructions, 0 wrong |
| squares, fibonacci and a complete pass of exercise.bas, in lockstep | 3.9 million states, 0 differ; TOTAL 0 |

Not covered by the simulation: voltages, timing and I2C errors. About 6 I2C writes and 3 reads per state.
