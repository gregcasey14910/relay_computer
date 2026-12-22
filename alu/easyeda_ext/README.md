# ALU board Rev 2: EasyEDA Pro schematic builder

Draws the whole ALU Rev 2 schematic on an empty EasyEDA Pro page. Block diagram: `gold_wiring (1).pptx` slide 145.

| File | What it is |
|---|---|
| `design.py` | The design as data: every part (LCSC number), every pin connection, placement. **Edit this, nothing else.** |
| `alu_template.js` | The EasyEDA code (A1 probe, A2 draw). |
| `build_eext.py` | Builds `release/alu-rev2_v<version>.eext` from the two above. |
| `mock_test.js` | Offline test against a fake EasyEDA: rebuilds connectivity from the drawn wires, checks every net and that nothing is shorted. |
| `check_netlist.py` | Checks a netlist exported from EasyEDA against `design.py`. |

## Use

1. EasyEDA Pro: **Advanced → Extension Manager → Import** `release/alu-rev2_v0.8.1.eext`, reload (F5). An **ALU** menu appears in the schematic editor.
2. Open the empty schematic page. **ALU → A1 Probe** (changes nothing). It must say every part is `OK`; if not, send the report to Claude.
3. Set the sheet size to A2 or larger (A1 is roomy), then **ALU → A2 Draw**. It measures the symbols and packs the drawing inside the sheet frame (refuses, placing nothing, if the sheet is too small). Places 108 parts; every used pin gets a short stub carrying its net name (same name = connected), +5V / VDD / GND get flags.
3b. **ALU → A3** updates a page A2 drew from an older design to the current `design.py`: removes parts that left the
   design (with their stubs and power flags), redraws stubs whose net changed from the real pins, reports parts it would
   have to add. Used for Rev 2b (2026-12-21: the three '244s, R10-R25, R48-R50, C7-C9 removed; designators kept).
4. Save, **Export → Netlist (Protel)**, then `python -I check_netlist.py <file.net>` must print `PASS`.
5. PCB editor: **Design → Update PCB from schematic**, then **ALU → P1**. Every footprint goes into the rows of `PCB_ROWS` in
   `design.py` on a 5.00 in wide board (top edge = front: LED row, LED resistors and pull-ups under their LEDs, then the
   '244s, '181s, MCPs, and the ESP32 module / OLED / power along the back). DIPs horizontal, pin 1 lower-left. The report gives
   the board depth needed. One Ctrl+Z undoes it. Parts not in the design are listed and left alone; locked or grouped parts
   cannot be moved (Unlock / Ungroup first). The ESP32 module headers H6-H9 are placed as plain columns: set their spacing to
   the module by hand.
6. PCB editor, hand-placed board: **ALU → P2** (check, changes nothing), then **ALU → P3**: the 5 x 7 in outline becomes
   5 x 4 in with the same top edge. P4 and every non-design object (tooling / mounting hole, free pad, text, graphic) in the
   top 3 in stay; every other part, hole, text, track and shape moves north 3 in. Refused, nothing changed, if a design part
   or a track in the top 3 in would end above the top edge. One Ctrl+Z undoes it. Dimensions are not moved.
7. **ALU → P4** (check) then **P5**: Inner1 (layer 15) becomes a signal layer with two solid pours, +5V and VDD. The split
   (one straight cut, or a rectangle in one corner) is chosen from the +5V / VDD pin positions: fewest pins on the wrong side,
   then the widest clearance; 30 mil gap, 20 mil from the board edge, board corners chamfered. Pours already on Inner1 are
   replaced (new pours made first, old ones deleted after); Inner2 (layer 16) gets a full-board GND pour if it has none. Wrong-side and one-sided (SMD) power pins are listed. One Ctrl+Z.
   When the pins are mixed, a nearest-pin split on a 25 mil grid is used instead (each spot goes to the nearest power pin;
   cut-off pieces joined by corridors; 50 mil between the nets; no holes): whichever needs fewer extra traces wins. A net
   may then have more than one pour (an island): the report says which pins each holds, join them with one trace.
8. **ALU → P6** (changes nothing): saves `alu_layout.csv` (Downloads) listing every part, free hole, via, text, image, fill,
   pour and the outline with position, rotation and extent; items outside a 4 x 4 in square that keeps the NW corner are
   marked OUT. Used to plan board changes with Claude.
9. **ALU → P7** (check) then **P8**: the 5 x 4 in board becomes 4 x 4 in (101.6 mm, JLCPCB's single-board price limit is
   102 x 102 mm), NW corner kept. The move list in `alu_template.js` (`MOVES`, `HOLES`, `LOGO`) was made from the
   2026-12-21 CSV: R1-R9 horizontal along the top, the Echo Way logo to the NW corner at 72 %, the '181 row and U2 west,
   U4/C5/U5 200 mil west so the right-angle P4 sits flush in the NE corner, NE / SE tooling holes in. Refused if any part
   is not where the CSV had it. Checks pin-to-pin, pin-to-hole and edge clearance at the new positions and lists vias that
   land on new pins or fall off the board. Tracks do not follow: reroute the moved parts, then rebuild the pours (P4 / P5).

## Build / test

```
python build_eext.py
node mock_test.js && node mock_pcb.js && node mock_shrink.js && node mock_pours.js && node mock_regions.js && node mock_fit.js
```

## Design summary (Rev 2)

- MCP23017 at 3.3 V (VDD from the ESP32-S3 module, as Rev 1): U2 0x20 GPA = B[7:0]; U3 0x21 GPA = C[7:0];
  U4 0x22 GPA = S0-S3, M, CN, /B_2_ALU, /C_2_ALU, GPB0 = /B_2_ALUB, GPB2-7 = 6 CSR/TBD LEDs; U5 0x23 GPA = F[7:0] (via 1k), GPB0 = Cn+4 (via 1k), GPB1 = A=B.
- 74HCT244: U20 B→BT, U21 C→CT, U1 B→CT. Enables pulled up (10k to VDD) so all three are off until the MCP drives them.
- 74LS181: U9 low nibble, U8 high nibble, carry U9 Cn+4 → U8 Cn. A=B (open collector) 10k to VDD. ZERO is computed in the ESP32.
- BT / CT: 2.2k pull-ups to +5 V (tri-stated bus reads FF), 16 front-panel LEDs with 1k to GND.
- Removed vs Rev 1: back-panel connectors P1-P3, all dividers, transistor drivers, U22, 74HC02 zero detect.
