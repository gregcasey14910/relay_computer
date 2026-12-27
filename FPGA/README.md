# FPGA: programmable logic for the relay computer

Started 2026-12-18 (as CPLD_22v10, renamed). The 22V10 route was dropped: hard to program
(needs about 12 V Vpp) and the parts are fading. Development board: **Avnet MiniZed** (already owned).

## MiniZed

- Zynq-7000 **XC7Z007S**: 1 x Cortex-A9 (PS) + Artix-7 fabric (PL), about 14.4k LUTs
- 512 MB DDR3L, 8 GB eMMC, QSPI, Wi-Fi/BT, Arduino-shield headers + 2 Pmods (3.3 V I/O)
- One USB cable: JTAG + UART
- **The PL has no oscillator.** Clocks come from the PS (FCLK_CLK0, 50 MHz by default), and they
  only run after the PS has been initialised (ps7_init / FSBL). A clocked design therefore needs
  the Zynq PS in a block design, plus Vitis/xsct to initialise it.

## Tools

- **Vivado + Vitis 2021.1** (Unified Installer, archive). Reports say MiniZed designs fail in 2022.2.
- Install to `D:\Xilinx`, Zynq-7000 devices only, with the cable drivers.
- MiniZed board files: copy `minized_sbc` from the Avnet `bdf` GitHub repo into
  `D:\Xilinx\Vivado\2021.1\data\boards\board_files\`, then restart Vivado.

## Folders

- `exports/`  - netlists, BOMs, bitstreams
- `ordering/` - parts and costing
- `tools/`    - build and program scripts (Tcl / xsct)

## MiniZed pins (board file minized 1.4)

Part `xc7z007sclg225-1`. PL: green LED **E13**, red LED **E12**, PL SW switch **E11** (LVCMOS33).
Linux console: COM23, 115200, root/root. Wi-Fi: `sh /mnt/emmc/wifi.sh`, then `ssh minized`.

## minized_blink

`minized_blink/`: the green LED blinks from FCLK_CLK0; PL SW picks slow (about 1.5 Hz) or fast (about 6 Hz). Red is held off: E12/E13 are one bi-colour LED, and red drowns green. Tested on the board 2026-12-19.
- Build: `D:\Xilinx\Vivado\2021.1\bin\vivado.bat -mode batch -source build.tcl` -> `out/`
- Program: boot switch on **J**, reset, then `D:\Xilinx\Vitis\2021.1\bin\xsct.bat program.tcl`
  (initialises the PS so the clock runs, then loads the bitstream; flash is not touched)

## minized_reg16 (I2C)

`minized_reg16/`: one 16-bit register R as an I2C slave at **0x40** (shield SDA F15, SCL G15).
Write `op, lo, hi` (0 clear, 1 A-bus, 2 D low byte, 3 D high byte); read R lo, R hi, ID 0xA5.
Testbench `src/tb_reg16.v` passes in xsim. Not yet tried on the board (waits for the ESP32 wiring).
Load over JTAG like blink (`program.tcl`).

## minized_wifi_reg16 (Wi-Fi test) - works, 2026-12-19

The same register, reached from the ESP32 over Wi-Fi through the MiniZed's Linux:
ESP32-C3 (rev 5 board, COM22) -> UDP 5016 -> `mzreg serve` on the MiniZed -> AXI GPIO 0x41230000 -> `reg16_core`.
First run: 475 of 475 writes OK at 10/s, round trip 5-66 ms (average 11 ms), FPGA op 3-12 us.

**Register datapath (2026-12-19):** `reg16_core` is built like the relay register:

    ABUS in [15:0] -> MUX hi / MUX lo -> R[15:8] / R[7:0] -> R_2_A gate        -> ABUS out [15:0]
    DBUS in [7:0]  -> MUX hi / MUX lo        (each MUX's 3rd input = hold)  -> RL/RH select -> DBUS out [7:0]

The ESP32 supplies ABUS in and DBUS in. One select bit per control line:

| bit | select | effect |
|---|---|---|
| 0 | A_2_R  | R = ABUS in (on the strobe) |
| 1 | D_2_RL | R[7:0] = DBUS in (on the strobe) |
| 2 | D_2_RH | R[15:8] = DBUS in (on the strobe) |
| 3 | R_2_A  | ABUS out = R (while set) |
| 4 | RL_2_D | DBUS out = R[7:0] (while set) |
| 5 | RH_2_D | DBUS out = R[15:8] (while set) |

cmd: [15:0] ABUS in, [23:16] DBUS in, [29:24] selects, [30] status page, [31] strobe (load clock).
Status page 0 = {count, A5, R}, page 1 = {DBUS out, selects, ABUS out}. An undriven bus reads 0;
RL_2_D + RH_2_D OR together; A_2_R wins over D_2_RL/D_2_RH. UDP request 5 bytes (seq, selects,
A in lo/hi, D in), reply 10 bytes (adds A out, D out, selects). Read-direction names are placeholders.
Testbench `sim/tb_reg16_core.v` (13 checks). The ESP32 runs all 6 selects per round with random decoys on
the unused inputs and checks against its own model: 425 of 427 OK, 0 mismatches, 2 replies late.

- `build.tcl`: keeps every block the factory Linux knows (LED GPIO 0x41200000, switch 0x41210000,
  8-bit GPIO 0x41220000 (now reads the Wi-Fi pins), I2C 0x41600000, UART 0x43C00000) and passes the
  Wi-Fi SDIO through (`src/wifi_io.v`), then adds the register at 0x41230000. Output `out/*.bin`.
- `sw/mzreg.c`: Linux tool, `peek`, `poke`, `serve [-v]`. Cross-compile with Vitis
  `gnu/aarch32/nt/gcc-arm-linux-gnueabi/bin/arm-linux-gnueabihf-gcc -O2 -static`.
- `sw/load_reg16.sh` (copy on the eMMC): run it **on the serial console** after each boot (and after
  `wifi.sh`): it loads the bitstream through /dev/xdevcfg, power-cycles the Wi-Fi chip, rebinds the SD
  controller and restarts Wi-Fi and `mzreg serve` (log /tmp/mzreg.log). `reboot` = factory image again.
- `esp32_udp_test/`: PlatformIO sketch, the 6 selects with A5A5/5A5A at 10/s, finds the MiniZed by broadcast, serial log
  with simulated relay LEDs, LEDs G5-G10 on the rev 5 board. Wi-Fi login in `include/secrets.h`
  (not committed). The C3 Super Mini needs `WiFi.setTxPower(WIFI_POWER_8_5dBm)` or it fails to join (reason 2).

**In the relay computer: registers A and D (2026-12-19).** A = R[7:0], D = R[15:8].
`esp32_ad_bridge/` (ESP32-C3, rev 5 board, COM22) answers the same ESP-NOW requests as Reg_AD:
RLA -> D_2_RL, RSA -> RL_2_D, RLD -> D_2_RH, RSD -> RH_2_D, one UDP call to the FPGA each (one retry).
Replies carry the byte in `value` and the whole R in `data16`; PING returns the bridge's radio channel.
Node index `IDX_FPGA_AD` = 7 (common/P2P_Signals.h, mac_globals.cpp). Because the bridge is joined to the
router, every ESP-NOW node talking to it must be on the router's channel. The CYD Monitor (COM15) boots
into screen 5, a random read/write test: 331 of 333 OK, 0 wrong, 2 timeouts, about 16 ms average.

**In the relay computer: register J, slot 5 (2026-12-26).** The same bitstream and `mzreg serve`, no new logic:

| J signal | select | effect |
|---|---|---|
| LJ1 | D_2_RH | J high byte from the data bus |
| LJ2 | D_2_RL | J low byte from the data bus |
| SEJ | R_2_A  | J onto the address bus |

The CYD (env `cyd_wifi`, `Master/j_link.cpp`) talks to it directly over Wi-Fi, without the ESP32 bridge.
- Simulation: `sim/tb_j_reg.v`, 9089 checks passed.
- From the PC: `python test_j.py`: 1000 GOTOs, 3001 bus cycles, 0 wrong, 1 sent again, 2.7 ms average.
- In the relay computer: squares and fibonacci print as the simulator; 315 bus cycles, 0 wrong, 0 sent again, 12.8 ms average.
  MAX speed unchanged. `mzreg` stopped in the middle of a program: it went on with the CYD's copy, and J went back by itself.
- **The MiniZed's Wi-Fi power saving must be off** (`wl PM 0`, now in `wifi.sh` on the eMMC): asleep it answered up to 300 ms
  late, and about 1 message in 3 had to be sent again.
- After every power-up, on the serial console: `sh /mnt/emmc/load_reg16.sh` (it also starts the Wi-Fi).

**Lesson:** never infer tristates (`? 1'bz :`) in a block-design module. Vivado synthesizes it out of
context and converts them to logic (Synth 8-5799), so the pin is silently not bidirectional. Use explicit
`IOBUF`. Both build scripts now stop on that warning.

## Plan

1. Install Vivado/Vitis 2021.1 and the board files.
2. Blink: PS7 + FCLK0, a Verilog counter driving the PL LED; build from Tcl, program over JTAG.
3. ~~16-bit register~~ done: over Wi-Fi (minized_wifi_reg16); I2C version built, to test on the board.
4. ESP32 bridge: ESP-NOW -> I2C 0x40, read R back, show it on the MCP23017s.
