# DTL: diode-transistor logic for the relay computer

Diode-transistor logic gates, built in EasyEDA Pro as **reuse blocks** by an extension (same method as the UYK-7
boards: data files → template → packaged `.eext` → menu items in EasyEDA that place parts by LCSC number and report back).

Naming theme: every DTL part starts with **DTL_**: `DTL_NAND2` (2-input NAND), `DTL_DLATCH` (gated D latch), and later
`DTL_INV`, `DTL_NAND3`, `DTL_DFF` …

## DTL_NAND2: the gate

`Y = NOT (A AND B)`. D1/D2 form the AND (any LOW input pulls the node to ~0.7 V), D3 shifts the level so Q1 is off then,
Q1 inverts. Drop D2 for an inverter; add diodes like D1 for more inputs. Works at 5 V; at 3.3 V change R1 to 4.7 kΩ.

| Ref | Part | LCSC |
|---|---|---|
| D1, D2, D3 | 1N4148, DO-35 | C402212 |
| R1 | 10 kΩ ¼ W metal film 1 % | C119347 |
| R2 | 1 kΩ ¼ W metal film 1 % | C119324 |
| Q1 | 2N2222A, TO-92 | C118536 |

Block pins: **A, B** in, **Y** out. VCC and GND are global net flags inside the block, so every DTL_NAND2 joins the
design's VCC and GND by name.

## DTL_DLATCH: gated D latch from four DTL_NAND2

```
U1 = NAND(D, E)   -> S_N      U3 = NAND(S_N, QN) -> Q
U2 = NAND(S_N, E) -> R_N      U4 = NAND(R_N, Q)  -> QN
```
E high: Q follows D. E low: Q holds. Block pins: **D, E** in, **Q, QN** out.

## Step by step in EasyEDA Pro

### 0. Clean out the old attempt (once)
1. **Advanced → Extension Manager**: remove **relay-logic** (every version).
2. Library panel → **Personal → Reuse Block**: delete the old **nand2** and any **DLATCH** block, and delete the test
   projects (DTL NAND, DLATCH, DLATCH_TEST …). The old names clashed with an older `nand` / `d_ff` design.
3. Import **`easyeda_ext/release/dtl-logic_v1.3.0.eext`**. Reload the page (F5). A **DTL** menu appears in the schematic editor.

### 1. DTL_NAND2
1. **File → New → Reuse Block**, name **DTL_NAND2**. EasyEDA opens the block's (empty) schematic page.
2. Click the drawing area. **DTL → G1. Probe the LCSC parts**: every part must say `OK`. (Changes nothing.)
3. **DTL → G2. DTL_NAND2**: places D1–D3, R1, R2, Q1 like the hand drawing, wires them, adds ports A, B, Y and the
   VCC / GND flags. Expect `"wires": 10` and no problems.
4. **Design → Generate/Update Block Symbol**: a box with pins **A, B** (left) and **Y** (right). Resize / move pins in the
   symbol editor if you like.
5. **Save.** DTL_NAND2 is now under Personal → Reuse Block.

### 2. DTL_DLATCH
1. **File → New → Reuse Block**, name **DTL_DLATCH**. Open its schematic page.
2. **Place → Block Symbol → Personal → DTL_NAND2**, four times: **2 on the left, 2 on the right**, about 1 inch apart
   (columns and rows), no wires. If EasyEDA asks about a "same name" schematic, choose **Current Project Shall Prevail**.
3. **DTL → G3. DTL_DLATCH**: names the blocks U1–U4 by position (U1 top-left, U2 bottom-left, U3 top-right, U4 bottom-right),
   draws 10 wires and adds ports D, E, Q, QN. If the blocks are too close it draws nothing and says which way to move them.
4. **Generate/Update Block Symbol** → pins D, E (left), Q, QN (right). **Save.**

Why by hand in step 2: EasyEDA 4.1's `createCbbSymbol` returns an object but puts nothing on the canvas, so the
extension cannot place a reuse block itself. It can read a placed block's pins, so it does all the wiring.

Guards: G2 refuses a page that is not empty; G3 refuses a page with anything but the four blocks; a pin is matched by its
name only (never guessed from its number); an LCSC number must match exactly or the part is reported "not found".
Undo with Ctrl+Z, or select all and delete.

### 3. DTL_2MUX_LATCH (one register bit: 2:1 MUX into a D latch)

```
U1 NAND(S, S)   -> S_N        (inverter)
U2 NAND(A, S_N) -> P
U3 NAND(B, S)   -> R
U4 NAND(P, R)   -> D = S ? B : A
U5 DTL_DLATCH(D, E) -> Q, QN  (E = 1: load, E = 0: hold)
```
1. **File → New → Reuse Block**, name **DTL_2MUX_LATCH**, open its schematic page.
2. Place **4 DTL_NAND2 in one column** (top to bottom becomes U1..U4) and **1 DTL_DLATCH** to their right. No wires.
3. **DTL → G4**: names U1..U5, gives every pin a short wire carrying its net name (same name = connected) and ports
   A, B, S, E, Q, QN. Expect 16 wires, 6 ports. (Named stubs for now; tidy wiring comes after review.)
4. **Generate/Update Block Symbol** (pins A, B, S, E, Q, QN). **Save.**

### 4. DTL_REG16: the 16-bit register on one page
Control follows the relay board, one set per byte: **S** = 0 selects **A**, 1 selects **B**; **HOLD** is active LOW
(HIGH = hold, LOW = load), like HOLDL / HOLDH. A DTL_NAND2 per byte inverts HOLD into the latches' enable E.

1. **File → New → Project**, e.g. **DTL_REG16** (a normal project, not a reuse block). Open its schematic page.
2. Place **16 DTL_2MUX_LATCH in two columns of 8**: left column = bits 15..8, right column = bits 7..0, top = highest bit.
   Place **2 DTL_NAND2** as HOLD inverters, one above each column. No wires. (Place one block, copy-paste the rest.)
3. **DTL → G5**: names BIT15..BIT0, INV_H, INV_L; nets A15..A0, B15..B0, Q15..Q0, QN15..QN0; **S_H, HOLD_H** (left byte),
   **S_L, HOLD_L** (right byte). Expect 102 wires and 68 ports.

## Files

| Path | What |
|---|---|
| `dtlnand2/parts.csv` | DTL_NAND2 parts and LCSC numbers |
| `dtlnand2/netlist.csv` | Every pin to its net (diodes by A/K, transistor by B/C/E, resistors by pin number) |
| `tools/relay_template.js` | The builder (G1 probe, G2 DTL_NAND2, G3 DTL_DLATCH, G4 DTL_2MUX_LATCH, G5 16-bit register page) |
| `tools/build_eext.py` | Fills in the data and packages the extension |
| `tools/mock_test.js` | Offline test against a fake EasyEDA |
| `easyeda_ext/release/dtl-logic_v<version>.eext` | The file to import into EasyEDA |

## Change something

```
cd tools
python build_eext.py      # bump VERSION in build_eext.py first
node mock_test.js
```
