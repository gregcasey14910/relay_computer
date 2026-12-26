# Memory board (Type 8)

Board: **Arduino UNO Q**. Status, Dec 26, 2026: the memory program runs on the board and passes its
test from the PC. Programs are LOADED into it from the CYD over Wi-Fi, and the relay computer runs from it (CYD firmware `cyd_wifi`).

## The job

| | |
| --- | --- |
| Size today | 4096 bytes, `RC_MEM_SIZE` in `Master/definitions.h`. The address bus can reach 64K |
| MER (signal 44) | Read: address bus in, byte out on the data bus |
| MEW (signal 43) | Write: byte on the data bus into the address on the address bus |
| Outside memory | Reads give 00, writes are lost |
| Not memory | FF00 console and FF10-FF17 slot 1 card. These stay in the CYD |

The emulation to match is `MEMORY()` in `Master/control.cpp`. The Master's self-test and `PC_RC_CTRL/programs/exercise.bas`
are the acceptance tests.

## The board

- Linux side: Qualcomm QRB2210, four Cortex-A53 cores, Debian, 2 or 4 GB RAM, 16 or 32 GB eMMC.
- Microcontroller side: STM32U585, Cortex-M33 at up to 160 MHz, 786 KB SRAM, 2 MB flash. Runs the Arduino sketch.
- The two sides talk through Arduino's Bridge library.
- Wi-Fi 5 and Bluetooth 5.1, on the Linux side.

Sources: [Arduino documentation](https://docs.arduino.cc/hardware/uno-q/),
[datasheet](https://docs.arduino.cc/resources/datasheets/ABX00162-ABX00173-datasheet.pdf).

## The memory program

`rc-memory/` is an Arduino App: `python/main.py` holds the memory on the Linux side (65280 bytes: 64K less the page FF00)
and `sketch/` shows the status on the LED array. TCP port 5017; message format and LED picture are described at the top of
`main.py`. The memory is empty (all 00) at every start; nothing is kept on the disk.

    adb push rc-memory /home/arduino/ArduinoApps/      then on the board:  arduino-app-cli app start user:rc-memory
    arduino-app-cli properties set default user:rc-memory      on the board, once: start it at every power up (set Dec 26, 2026)
    python test_memory.py 192.168.4.49                 full test, about 40 s, OVERWRITES the memory
    python test_memory.py 192.168.4.49 --quick         times only, reads only

Test from the PC, Dec 26, 2026 (PC on Ethernet, UNO Q on 5 GHz Wi-Fi): two patterns, 65280 addresses each, 0 wrong. Single
access 2.6 ms on average, 99% under 4.4 ms, worst 19 ms. After a pause of
about a second an answer takes much longer (ping: 37 to 119 ms); probably Wi-Fi power saving. The CYD will be slower
than the PC: it is on Wi-Fi too, so each message goes over the air twice.

Any computer on the network can read and write this memory; there is no key yet.

## Loading over Wi-Fi

PC_RC_CTRL (unchanged, USB) -> CYD memory -> Wi-Fi -> UNO Q. CYD firmware `cyd_wifi`, `Master/net_link.cpp`.
Whatever the PC writes into the CYD's memory is passed on in blocks of 64 bytes, every reply is checked, and at the end the
Fletcher-16 of both sides is compared; if it differs, everything is sent again, 3 times at most. Signal MEM_LOAD (205) marks the
begin and the end. Without a connection the blocks wait. After a restart of the UNO Q the memory stays empty until the
next load (or `nl` on the CYD's serial port: send the CYD's memory as it is now).

    python test_load.py COM28 192.168.4.49             loads three programs through the CYD, compares them on the UNO Q

Dec 26, 2026: all three identical, also while the program was running; 4096 bytes take 1.2 to 1.7 s. Not tested: Wi-Fi or UNO Q
lost during a load.

The LED array is a map of the memory: 104 LEDs, 39 or 40 bytes each. Low addresses are on the left, high addresses on the
right; within a column (315 bytes) from top to bottom. Off = all bytes 00, dim = loaded, full = read or written
just now, a cross for 4 s = the load failed its check.

## Using it

The memory board is configured in slot 8 (`SLOTS_POPULATED=0x0081`, env `cyd_wifi`); CONFIG shows it.

| CONFIG says | |
| --- | --- |
| IN USE | FAST and slower: every read and write on the bus is one on the UNO Q, waited for and checked |
| in CYD | MAX: the program runs from the CYD's copy; its writes go to the UNO Q a little later |
| EMPTY | The UNO Q was started and nothing is loaded; the CYD uses its copy until the next load |
| loading, no answer, BAD | A load is under way; not reachable; wrong bytes 3 times or a failed load |

- The CYD always keeps a copy. If the UNO Q goes away, the program goes on with the copy; when it answers again it first gets
  what it missed. If it was restarted, it is empty and stays EMPTY.
- A program that writes 1 to FF10 (as the exerciser does) gets the real boards at MAX too: slot 1 and the memory.
- `n` on the CYD's serial port shows the counters, `nr` clears them.

Tests, Dec 26, 2026 (`python test_use.py COM28 192.168.4.49`): squares and fibonacci print what the simulator prints; the UNO Q and
the CYD's copy are identical afterwards. Exerciser, first 2.5 minutes: 8501 bus cycles, 0 wrong; with the UNO Q program
stopped in the middle it went on. Not tested: a complete pass of the exerciser, a router restart.

Speed: 14 ms a bus cycle, so FAST goes from 84 to 22 instructions a second. MAX stays at 1489. A pass of the exerciser is
233,000 bus cycles, about 55 minutes.

## The CYD on Wi-Fi and ESP-NOW together (tested Dec 26, 2026)

Test build `cyd_wifi` in `Master/` (`net_link.cpp`): the CYD joins the Wi-Fi and takes the ESP-NOW boards to the router's
channel. It reads the UNO Q's memory in the background; the relay computer does not use those bytes yet.

| | cyd_full | cyd_wifi, no reads | cyd_wifi, reading nonstop |
| --- | --- | --- | --- |
| MAX, instructions a second | 1482 | 1484 | 1381 |
| FAST, instructions a second | 73 | 76 | 67 |
| Relay board #1: messages / retried / failed | 1104 / 0 / 0 | 1151 / 0 / 0 | 1024 / 0 / 0 |

- Both radios work together. Each run lasted about 40 s; a long run and a router restart are not tested.
- A memory read takes the CYD 18 ms on average (worst 60), 23 ms at 20 reads a second (worst 175); about 2900 reads, none
  wrong. Power saving is off in the CYD, so the time is in the 2.4 GHz network. The UNO Q (5 GHz) adds some when it is idle.

## Open decisions

1. **Radio.** ESP-NOW is Espressif's protocol and the UNO Q has no ESP32. No source found shows it working on this board.
   - Proposed: an ESP32-C3 as the radio, wired to a serial port of the STM32. Check the pin voltage in the datasheet first.
   - Other way: ESP32-C3 bridge and Wi-Fi UDP to the Linux side, as in the MiniZed trial
     (`FPGA/minized_wifi_reg16/esp32_ad_bridge`). No wires, about 16 ms a round trip there.
   - Preferred since Dec 26, not decided: the CYD joins the Wi-Fi itself, next to ESP-NOW on the router's channel. The UNO Q
     and the MiniZed then talk to it over UDP and need no ESP32-C3. First test that ESP-NOW and MAX speed do not suffer.
     The bytes would then live on the Linux side. PC_RC_CTRL stays on USB, unchanged, until much later.
2. **Where the bytes live.** Proposed: in the STM32's SRAM, which has room for all 64K and answers without waiting for Linux.
   Linux can save and load memory images.
3. **Speed.** Done, see Using it.
4. **Program download.** Done, see Loading over Wi-Fi. The PC's own check (`C`) still covers only the CYD's copy.
5. **Size.** Stay at 4096 bytes, or go to 64K less the page at FF00.

## Messages

The usual 8-byte `P2PMessage` in `common/P2P_Signals.h` fits: `signal` = MER or MEW, `data16` = address, `value` = byte.
The reply repeats the address, so the Master can check both. The Memory board is device number 8 (`IDX_MEMORY`).

## Idea: see the UNO Q's LED array from the front (Dec 26, 2026, concept only)

The board stands vertically, edge-on to the bezel: USB connector through the bezel, Analog and Power headers on top.
The LEDs then face left, seen from the front. A 45 degree mirror over the array can turn the light toward an aperture
in the bezel.

```
 seen from above

   \  <- mirror, 45 degrees
    \ - - - - - - - - - ->  [aperture]  -> viewer
     ^                          |
     | light from LEDs          | bezel
 ====[LED array]==========[USB]=|
          board, edge-on
```

- The light runs forward between the two header rows. The USB connector and tall parts could block some of it.
- The mirror sticks out about as far as the array is long, front to back. Check this against the 1.5 inch bracket.
- Mounted this way (upside down) and seen in the mirror, the picture is flipped top to bottom. The firmware draws the
  8 rows in reverse order; columns stay as they are. Seen in a mirror test on Dec 26. The array is 8 rows x 13 columns.
- The array seems to sit as far behind the bezel as the light travels; a small aperture cuts it off from the side.
- Use a first-surface mirror; ordinary glass adds a faint second image. A bare 3D-printed surface only gives a glow.
- Holder: 3D-printed, matte black, a closed tunnel, smoked acrylic over the aperture. Keep metal coatings off the board.

Alternatives: 104 plastic optical fibres in a printed block (best look, dots at the bezel, visible from any angle,
no reversal, but slow to build and needs bend room); a right-angle prism (sharp, costly, heavy); a small display behind
the bezel (easiest to read, does not use the array).

Leaning: the mirror. Not decided.

**Put away for now (Dec 26, 2026).** The row flip was tried in the mirror and the letters came out right side up. Until the
mirror is really fitted, everything draws on the LED array the normal way, NOT flipped. When the time comes, make the
flip one setting in the firmware, off by default.

Before designing:
- [x] Hold a small mirror over the lit array at 45 degrees and look from the USB end. Done Dec 26 with HELLO; test app
      with the rows flipped: `~/ArduinoApps/hello-led-mirror` on the UNO Q.
- [ ] Check with a ruler (read off the datasheet drawing, p. 35, about 1 mm accurate): array 27 x 16 mm, its near end 32 mm
      from the USB edge; USB connector 3 mm high, header rows 8.5 mm; the connectors on the back stand 5 mm high.
