# Loading programs over Wi-Fi

`tools/wifi_load.py` loads a new program into the CYD, the relay register boards and the UNO Q without a USB cable.
Normal running does not change: the relay boards use ESP-NOW only and join the Wi-Fi only for a load.

| Command (from `tools/`) | What it does |
|---|---|
| `python wifi_load.py status` | asks every board how it is, loads nothing |
| `python wifi_load.py slot3 --check` | checks key, program and board, loads nothing (also `cyd`, `slot2`, `memory`) |
| `python wifi_load.py slot2` | relay board in slot 2 (`rc_reg_ad`) |
| `python wifi_load.py slot3` | relay board in slot 3 (`rc_reg_bc`) |
| `python wifi_load.py cyd` | the CYD (`cyd_wifi`); refused while a program runs, unless `--running` |
| `python wifi_load.py memory` | UNO Q: `Memory/rc-memory`, Linux side and microcontroller |

`--build` builds first, `--env NAME` takes another program than the usual one, `--host ADDRESS` when a `.local` name is not found.

Slots since Dec 27, 2026: 1 = M (emulated in the CYD), 2 = A/D = relay board #2, 3 = B/C = relay board #1.

## State on Dec 27, 2026

Loaded over Wi-Fi on real hardware: relay boards #1 and #2, the CYD, the UNO Q. The way back is tested on board #2 with a program that
restarts at once.

## Once, before the first time

1. CYD and both relay boards: load the current program by USB once (`cyd_wifi`, `rc_reg_ad`, `rc_reg_bc`). The programs before
   Dec 27, 2026 do not know Wi-Fi loading. Load the relay boards first, then the CYD.
2. UNO Q: `python wifi_load.py memory --setup` with its USB cable in. This makes an SSH key on the PC and adds it to the UNO Q.
3. `common/update_key.h` (`#define UPDATE_KEY "..."`, at most 64 characters) is the key that boards and PC share. Git ignores it.
   Keep a copy: with another key the boards must be loaded by USB again. Without the file the programs build, but without Wi-Fi loading.

## How it goes

- **Relay board:** the PC asks the CYD, the CYD tells the board over ESP-NOW. The board opens its relays, joins the Wi-Fi as
  `rc-xxxxxx`, takes the program and restarts. Its registers are in the CYD meanwhile. If nobody comes for 2 minutes it restarts as it was.
- **Check:** each load is signed with the key, and the board checks size, chip and SHA-256 before it uses the program.
- **Way back:** a new program is on trial. If it restarts before the CYD can reach it (relay board) or before 20 s on the Wi-Fi (CYD),
  the old program comes back, and the tool says so. A program that hangs without restarting needs a RESET, then the old one is back.
- **UNO Q:** the files go over SSH. If the new app does not start, the old files are put back. Its memory is EMPTY afterwards:
  the relay computer's program has to be loaded into it again.

## Loading by USB afterwards

A board that was loaded over Wi-Fi may run from its second program area. `pio run -t upload` handles that. With esptool by hand,
write `boot_app0.bin` to `0xe000` as well as the program to `0x10000`; otherwise the old Wi-Fi program keeps running.

## Test on the PC, without boards

`python test_wifi_load.py <c++ compiler>` compiles the boards' real conversation code (`common/wifi_update_core.h`) for the PC and
runs the real tool against it: good loads, wrong key, damaged and broken-off loads, wrong chip, a program that does not start.
It does not cover the Wi-Fi, the flash memory, ESP-NOW and the restart of a real board.

The MiniZed is loaded over Wi-Fi already (SSH, `FPGA/`). The ALU board is not included.
