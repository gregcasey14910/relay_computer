# MiniZed_Adapter: EasyEDA Pro builder

Slot 5 (J register) card as a PCB: 101.6 x 101.6 mm, 2 layers, 56 parts, 49 nets. Layout idea: SOT deck slide D5.10.
`design.py` is the only file to edit; then `python build_eext.py` and `node mock_test.js`.

## Use
1. EasyEDA Pro: new project `MiniZed_Adapter`, one empty schematic page, sheet size **A3**.
2. **Advanced > Extension Manager > Import** `release/minized-adapter_v0.2.8.eext`, then F5.
3. Schematic: **MiniZed > M1**. All parts must say OK. Then **M2** draws the page.
4. Save, **Export > Netlist (Protel)**, `python -I check_netlist.py <file.net>` must print PASS.
5. PCB: **Design > Update PCB from schematic**, **MiniZed > M3** (check), then **M4** (outline, holes, parts, text; one Ctrl+Z).

## Before ordering
- **P4 to P7:** +5 V must be on the right two columns, seen from above with the shroud pointing away from the board (relay board
  CAD). The C9140 footprint has pin 1 on the left, so +5 V is on its pins 7-10 and GND on 1-6. The ALU board Rev 2 uses the same
  footprint with +5 V on pins 1-4: the opposite side.
- **Holes D, E, F (MiniZed standoffs)** and PMOD pin 1 come from Figure 18 of Avnet's MiniZed Hardware User Guide v1.0 (since v0.1.1).
  The guide does not give the hole diameter: try an M3 screw in the MiniZed.
- **PMOD sockets are open:** pin 1 at the west end is confirmed by Figure 18; the distance to the MiniZed edge and top row = north row still depend on the right-angle headers.
- H5 has the order of CON1 on the ALU board (GND, 3.3 V, SCL, SDA): compare with the display module.
- LINUX and ERROR LEDs go in from the bottom; the bracket needs its strip cut out, as for the vector board.

## Routing (since v0.2.0), 2 layers
- **M5** makes net classes (POWER_5V, POWER_GND, POWER_3V3, SIGNAL) and reports the rule set. **M6** draws tracks, vias and copper areas (one Ctrl+Z);
  it refuses if a part is not where M4 put it, or if there is copper already. **M7** runs the DRC.
- `route.js` makes `route.json` (about 1 min), `check_route.py` checks it on its own: gaps, every net joined, areas in one piece, voltage drop.
  After any change of placement or nets: `build_eext.py`, `node route.js`, `check_route.py`, `build_eext.py`, `mock_test.js`.
- Widths: signals 0.3 mm, 3.3 V 0.76 mm, +5 V 1.3 to 4 mm inside a copper area on top, GND whole bottom and the rest of the top; gap 0.2 mm, areas 0.3 mm; vias 0.3 / 0.6 mm.
- **M8** repairs missing or loose tracks and vias. If the DRC then still shows Connection errors: save, close the PCB, F5, open it again, Shift+B.
  21 "Device to Device" errors are the LED bodies, which overlap on purpose.
- **M9 / M10 / M11** look at, take off, and put back the LED outlines. In EasyEDA V4.1.140 M10 only hides the LED names and prints where + is;
  it cannot change the footprints, so the outlines are taken off by hand (edit the footprint of LED1, LED2, LED3 and LED6).
