# PC_RC_CTRL

Write BASIC on the PC, compile it to relay computer code, download it to the CYD, run it and
watch the registers and control signals. Built the same way as the UDT and UYK-7 compilers.

Start: double-click `pc_rc_ctrl.bat` (or `python pc_rc_ctrl.py programs/squares.bas`).
Needs Python 3.11 or later with `pyserial` and `pillow`. The CYD needs the `Master/` firmware, env `cyd_full`.

1. Choose the port (the CYD is on COM28) and press **Connect**. *Simulator* works without hardware.
2. Write or open a program and press **Run** (F5): build, download, read back and compare, reset, GO.
   The yellow bar follows the program in both panes. The BASIC pane stops scrolling for 5 seconds after you
   type, click or scroll in it. Below MAX speed every instruction is shown; at MAX a sample, 20 times a second.
3. `INPUT` stops the computer: type the number under the console and press Enter.

The CYD at the right shows the picture on the real display, whichever screen it is on, and the same
lights; its buttons work in both places. Hold RESET for 1 second; hold STEP to go state by state.

RELAY first tests the 16 relays (about 2.5 s). Without their 5 V supply it goes off again by itself, a red bar here and
a red box on the CYD say why, and the program goes on with the card's ESP32. Turn on the supply and press RELAY again.
Power lost later on, or relays that do not hold, end the same way.

If the CYD does not answer, the window keeps trying and connects again by itself.

**Disconnect** before uploading firmware or opening a serial monitor.

## BASIC

`LET PRINT INPUT IF..THEN GOTO GOSUB RETURN FOR..TO..STEP NEXT PAUSE STOP END REM`, colons between
statements. Variables `A`-`Z`, `A0`-`Z9`; whole numbers -32768 to 32767, which wrap round on
overflow; `/` truncates. `SW` is the value of the 16 front panel switches. `GOSUB` nests 8 deep.
`$FF10` is hexadecimal; `PEEK(address)` reads and `POKE address, value` writes one byte. `ASM "lwi m,V_A+1", "ldr a"`
puts relay computer instructions in the program: all registers are free to use, and variable `A` is at `V_A` (high
byte) and `V_A+1`.
A `.asm` file is relay computer assembly, with the instruction names of the CYD's DETAIL screen
(described at the top of `rcctrl/asm.py`).

## Speed

MAX runs about 800 instructions a second: the CYD keeps A and D itself. At FAST and slower the card in
slot 1 holds them (each use is a radio exchange), about 70 to 135 a second. You can change speed while a
program runs. With RELAY on, the relays hold A and D at every speed: every load takes about 0.3 s.
`A = B * C` is about 230 instructions, `PRINT 7` about 130, `A = A + 1` 9.

## The exerciser

`programs/exercise.bas` runs for ever: every instruction with its result checked, all 4096 bytes of memory, the card in
slot 1 over ESP-NOW, pictures on the LEDs of the CONFIG screen, a Sierpinski triangle, and a report of each step.
It starts with the two HALTs, which need you: type 64, then press GO. Use speed MAX. A card in slot 1 holds A and D
in every step, at MAX too, and each step reports its radio messages; the CYD holds them only if the slot is empty.
The card uses its ESP32, not its relays, unless RELAY is on.
`tests/make_exercise.py` writes the program; change it there.

## Changes in the Master firmware

- Memory is 4096 bytes (was 128).
- A STORE to address FF00 prints a character on the PC. No memory is there.
- FF10: write 1 = the card in slot 1 holds A and D at MAX speed too, until 0 or RESET; read bit 0 = it holds them now,
  bit 1 = in its relays, bit 2 = the relays gave up for want of power, bit 3 = some do not hold (2 and 3 until FF10 is written). FF11: a write copies the counters to FF12 (requests), FF14 (retried), FF16 (failed), 16 bits each.
- `pc_link.cpp`: the serial link below. While a PC is connected, the trace lines are off.

## Serial protocol

115200 baud at first; the PC then asks for 460800 (`U`). The CYD goes back to 115200 when the PC is gone.

    PC    @seq,command,arguments*cs      cs = exclusive or of the characters between @ and *
    CYD   @R,seq,OK,...*cs   or   @R,seq,ERR,reason*cs

No answer: the PC sends the same line again; a repeated `seq` is not carried out twice.
After 5 s without a command the CYD takes the PC as gone.

| | | | |
|---|---|---|---|
| H | hello, memory size | R | reset registers |
| P / Q | still here / goodbye | X,hhhh | set the switches |
| G / S | GO / STOP | F,n | speed: 0 FAST, 1 10 Hz, 2 2 Hz, 3 1 Hz, 4 MAX |
| I / T | step instruction / state | W,addr,bytes | write up to 32 bytes (hex) |
| L,lo,hi,end | run to the next BASIC line | D,addr | read 32 bytes |
| Z | clear the memory | C | Fletcher-16 of the memory |
| B,hh | panel buttons held down on the PC (button 1 = bit 0), repeated while held; released after 2.5 s of silence | M | send the picture on the display, then every change |
| U,n | line speed (hexadecimal) from the next command on | | |

The picture comes as `@V,base64*cs`: tiles of 16 x 8 pixels, format in `Master/cyd_mirror.cpp`.

On its own the CYD sends `@C,hh` (a printed character) and, 20 times a second when something changed, and below MAX
speed also at the start of every instruction, `@S,mode,speed,state,A,B,C,D,M,XY,J,PC,INST,Ad_B,Da_B,Flgs,INCR,switches,signals,memory sum,instructions,LEDs,buttons,screen,status,relay fault`
(LED1 = bit 7, button 1 = bit 0).

## Files and tests

`rcctrl/`: `basic.py` compiler, `asm.py` assembler, `sim.py` simulator, `link.py` serial link,
`fakecyd.py` simulated CYD, `gui.py` window, `panel.py` the drawn CYD, `screen.py` its picture.

    python -m pytest tests                   compiler, link and window, no hardware
    python tests/hardware_check.py COM28     runs programs on the CYD and compares with the simulator
