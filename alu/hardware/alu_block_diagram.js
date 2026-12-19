// ALU board functional block diagram, traced from the EasyEDA netlist
// Netlist_RC_-_UV_RegisterRC_2026-12-19 (1).net
const pptxgen = require("pptxgenjs");
const OUT = process.argv[2] || "alu_block_diagram.pptx";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: "Calibri", bodyFontFace: "Calibri" };
pres.title = "ALU board block diagram";

const INK = "1F2A30", MUTED = "5B6770", BG = "FFFFFF";
const DATA = "0E6E6E", DATA_T = "E3F2F1";   // data path
const CTRL = "B86E00", CTRL_T = "FDF0DC";   // ESP32 / control
const CONN = "44505A", CONN_T = "E9ECEF";   // connectors
const BUG = "C62828";

function box(s, x, y, w, h, title, sub, kind, name) {
  const col = { data: [DATA, DATA_T], ctrl: [CTRL, CTRL_T], conn: [CONN, CONN_T] }[kind];
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.08, fill: { color: col[1] }, line: { color: col[0], width: 1.25 },
    objectName: name,
  });
  const runs = [{ text: title, options: { bold: true, color: INK, fontSize: 12, breakLine: !!sub } }];
  if (sub) runs.push({ text: sub, options: { color: MUTED, fontSize: 10 } });
  s.addText(runs, { x: x + 0.05, y, w: w - 0.1, h, isTextBox: true, margin: 2, align: "center", valign: "middle" });
}
function arrow(s, x1, y1, x2, y2, opt = {}) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1,
    line: { color: opt.color || INK, width: opt.width || 1.5, dashType: opt.dash || "solid",
            endArrowType: opt.noHead ? undefined : "triangle" },
  });
}
function label(s, x, y, w, text, opt = {}) {
  s.addText(text, { x, y, w, h: 0.25, isTextBox: true, margin: 0, fontSize: opt.size || 10,
    color: opt.color || MUTED, align: opt.align || "center", italic: !!opt.italic });
}
function bug(s, x, y, n) {
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.26, h: 0.26, fill: { color: BUG }, line: { color: BUG } });
  s.addText(String(n), { x, y, w: 0.26, h: 0.26, isTextBox: true, margin: 0, fontSize: 10, bold: true,
    color: "FFFFFF", align: "center", valign: "middle" });
}

// ---------------- Slide 1: block diagram ----------------
const s1 = pres.addSlide();
s1.background = { color: BG };
s1.addText("ALU board: functional block diagram", { x: 0.4, y: 0.2, w: 10, h: 0.6, isTextBox: true,
  margin: 0, fontSize: 30, bold: true, color: INK });
s1.addText("Traced from the EasyEDA netlist (2026-12-19). Red numbers = suspected netlist faults, see next slide.",
  { x: 0.4, y: 0.78, w: 12.5, h: 0.3, isTextBox: true, margin: 0, fontSize: 12, color: MUTED });

// connectors
box(s1, 0.4, 1.3, 1.3, 2.35, "P1", "B and C\nregister\nbuses in\n(5 V)\n\nB7..B0\nC7..C0", "conn", "P1");
box(s1, 11.6, 1.3, 1.35, 1.0, "P3", "Data bus out\nD7..D0", "conn", "P3");
box(s1, 11.6, 2.65, 1.35, 1.35, "P2", "Flags SN CY EZ NZ\nCL\nF0..F2", "conn", "P2");
box(s1, 11.6, 4.75, 1.35, 0.8, "P4", "+5 V / GND", "conn", "P4");

// operand buffers
box(s1, 2.2, 1.3, 1.7, 0.66, "U20  '244", "B → A input  (/B_2_ALU)", "data", "U20");
box(s1, 2.2, 2.15, 1.7, 0.66, "U1  '244", "B → B input, shift  (/B_2_ALUB)", "data", "U1");
box(s1, 2.2, 3.0, 1.7, 0.66, "U21  '244", "C → B input  (/C_2_ALU)", "data", "U21");
arrow(s1, 1.7, 1.63, 2.2, 1.63); arrow(s1, 1.7, 2.48, 2.2, 2.48); arrow(s1, 1.7, 3.33, 2.2, 3.33);
bug(s1, 3.75, 2.05, 3);

// ALU core
s1.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.45, y: 1.2, w: 2.3, h: 2.55, rectRadius: 0.1,
  fill: { color: "FFFFFF" }, line: { color: DATA, width: 1.25, dashType: "dash" }, objectName: "ALU core" });
label(s1, 4.45, 1.23, 2.3, "8-bit ALU (2 × 74LS181)", { color: DATA, size: 11 });
box(s1, 4.65, 1.5, 1.9, 0.85, "U8  74LS181", "high nibble  F7..F4", "data", "U8");
box(s1, 4.65, 2.75, 1.9, 0.85, "U9  74LS181", "low nibble  F3..F0", "data", "U9");
arrow(s1, 5.6, 2.75, 5.6, 2.35, { dash: "dash", color: BUG, width: 1.25 });
label(s1, 5.7, 2.43, 1.0, "carry", { color: BUG, align: "left", size: 9 });
bug(s1, 6.35, 2.43, 2);
bug(s1, 4.5, 2.43, 1);
arrow(s1, 3.9, 1.63, 4.45, 1.63); label(s1, 3.88, 1.38, 0.6, "BT", { size: 9 });
arrow(s1, 3.9, 2.48, 4.45, 2.48); label(s1, 3.88, 2.23, 0.6, "CT", { size: 9 });
arrow(s1, 3.9, 3.33, 4.45, 3.33); label(s1, 3.88, 3.08, 0.6, "CT", { size: 9 });

// F bus fan-out
box(s1, 7.3, 1.3, 1.7, 0.66, "U22  '244", "F → data bus  (/ALU_2_DB)", "data", "U22");
box(s1, 7.3, 2.15, 1.7, 0.66, "8 red LEDs", "LO31..LO38 show F7..F0", "data", "LEDs");
box(s1, 7.3, 3.0, 1.7, 0.66, "U10, U11  '02", "zero detect → ALU_EQ_0", "data", "Zero detect");
bug(s1, 8.85, 2.9, 4);
arrow(s1, 6.75, 1.63, 7.3, 1.63); arrow(s1, 6.75, 2.48, 7.3, 2.48); arrow(s1, 6.75, 3.33, 7.3, 3.33);
label(s1, 6.73, 1.38, 0.6, "F7..F0", { size: 9 });

// 5 V drivers
box(s1, 9.5, 1.3, 1.6, 1.0, "8 × 5 V drivers", "NPN + PNP per bit\nTO_DB → D", "data", "Data drivers");
arrow(s1, 9.0, 1.63, 9.5, 1.63); label(s1, 8.95, 1.38, 0.6, "TO_DB", { size: 9 });
arrow(s1, 11.1, 1.8, 11.6, 1.8);
box(s1, 9.5, 2.65, 1.6, 1.0, "4 × 5 V drivers", "same cell\nSN CY EZ NZ", "ctrl", "Flag drivers");
arrow(s1, 11.1, 3.15, 11.6, 3.15);
bug(s1, 12.8, 2.52, 5);

// ESP32 + GPIO lane
box(s1, 0.4, 4.75, 1.9, 1.95, "ESP32-S3 module", "sits on H6 + H7\n(H8 + H9 = alternate)\n\nOLED + I2C\nGPIO to flags", "ctrl", "ESP32");
arrow(s1, 1.35, 4.75, 1.35, 4.3, { noHead: true, color: CTRL });
arrow(s1, 1.35, 4.3, 10.3, 4.3, { noHead: true, color: CTRL });
arrow(s1, 10.3, 4.3, 10.3, 3.65, { color: CTRL });
label(s1, 1.6, 4.05, 4.9, "GPIO out: TO_SN, TO_CY, TO_EZ, TO_NZ, CL, TO_F0..2", { color: CTRL, size: 10, align: "left" });
label(s1, 7.0, 4.05, 3.2, "GPIO in: WA_F0..2 (10k/10k dividers)", { color: CTRL, size: 10, align: "left" });
bug(s1, 10.42, 3.8, 6);

// MCP23017s on I2C
const mcp = [
  ["U2  0x20", "reads A input (BT7..0)\nGPB: B-bus readback", "U2", 7],
  ["U3  0x21", "reads B input (CT7..0)\nGPB: C-bus readback", "U3", 0],
  ["U4  0x22", "S3..S0, M, buffer enables\nreads A=B, CY EZ NZ", "U4", 0],
  ["U5  0x23", "reads D bus (W_DB)\nreads TO_DB0..5", "U5", 8],
];
mcp.forEach(([t, sub, nm, b], i) => {
  const x = 2.85 + i * 1.95;
  box(s1, x, 4.75, 1.8, 1.15, "MCP23017 " + t, sub, "ctrl", nm);
  arrow(s1, x + 0.9, 6.35, x + 0.9, 5.9, { noHead: true, color: CTRL });
  if (b) bug(s1, x + 1.6, 4.65, b);
});
box(s1, 10.65, 4.75, 0.8, 1.15, "OLED", "0x3C", "ctrl", "OLED");
arrow(s1, 11.05, 6.35, 11.05, 5.9, { noHead: true, color: CTRL });
arrow(s1, 2.3, 6.35, 11.05, 6.35, { noHead: true, color: CTRL, width: 2 });
label(s1, 2.85, 6.42, 4, "I2C  SDA / SCL", { color: CTRL, align: "left", size: 10 });
// U4 controls the ALU
arrow(s1, 6.65, 4.75, 6.65, 3.75, { color: CTRL });
label(s1, 6.75, 3.82, 2.2, "S3..S0, M, enables", { color: CTRL, align: "left", size: 9 });

s1.addNotes(
  "Data path: B and C come in on P1 at 5 V. U20 puts B on the '181 A inputs (BT), U21 puts C on the B inputs (CT), " +
  "and U1 can put B on the B inputs instead (B+B = shift left). U9 is the low nibble, U8 the high nibble. " +
  "S3..S0 and M come from MCP23017 U4. The F bus goes three ways: U22 onto TO_DB, then NPN/PNP 5 V driver cells onto D7..D0 at P3; " +
  "8 LEDs; and a 74HC02 zero detector. The ESP32 drives the flags SN/CY/EZ/NZ directly from GPIO through the same driver cell; " +
  "the MCP23017s read everything back through 10k/10k dividers.");

// ---------------- Slide 2: findings ----------------
const s2 = pres.addSlide();
s2.background = { color: BG };
s2.addText("Netlist faults to check before driving the real 74181s", { x: 0.4, y: 0.2, w: 12.5, h: 0.6,
  isTextBox: true, margin: 0, fontSize: 30, bold: true, color: INK });
s2.addText("Each is what the netlist shows; confirm on the schematic or the board.", { x: 0.4, y: 0.78, w: 12.5,
  h: 0.3, isTextBox: true, margin: 0, fontSize: 12, color: MUTED });

const hdr = { bold: true, color: "FFFFFF", fill: { color: INK }, fontSize: 12 };
const rows = [
  ["1", "'181 B inputs", "U8 pins 22 and 20 both on CT6; U9 pins 20 and 18 both on CT3", "CT5 and CT2 never reach the ALU; those operand bits are wrong"],
  ["2", "Carry", "U9 Cn (pin 7) and U8 Cn+4 (pin 16), P, G not connected", "No carry in or out; ADC/INC/carry flag can't come from the chips"],
  ["3", "U1 '244", "1OE (pin 1, net $5N13429) not connected", "Upper half of the shift buffer floats and may fight U21"],
  ["4", "Zero detect", "U11 pin 9 on FFT_0 (typo for FTT_0); ALU_EQ_0 goes nowhere; NOR of NORs", "No zero output; logic needs an AND of the NORs"],
  ["5", "P2 F0..F2", "Net names F0..F2 are both the '181 outputs and the P2 pins", "Backplane F0..F2 is tied to ALU result bits 0..2"],
  ["6", "F0..F2 drivers", "TO_F0..2 (ESP header) and DR_F0..2 (driver inputs) never meet", "The three F drivers have no input"],
  ["7", "B readback", "U2 GPB nets BW3V0..7 not joined to the B dividers; GPB4 open", "ESP can't read the B bus"],
  ["8", "TO_DB readback", "U5 reads TO_DB0..5 only; WA_F1 divider ends on FROM_SBUS", "Bits 6, 7 of the result and F1 sense not readable"],
];
const tbl = [[{ text: "#", options: hdr }, { text: "Where", options: hdr }, { text: "Netlist shows", options: hdr },
  { text: "Effect", options: hdr }]];
rows.forEach((r) => tbl.push(r.map((c, i) => ({ text: c, options: {
  fontSize: 11, color: i === 0 ? "FFFFFF" : INK, bold: i === 0, align: i === 0 ? "center" : "left",
  fill: { color: i === 0 ? BUG : "FFFFFF" } } }))));
s2.addTable(tbl, { x: 0.4, y: 1.25, w: 8.6, colW: [0.4, 1.4, 3.6, 3.2], border: { type: "solid", color: "C9CED3", pt: 0.75 },
  rowH: 0.6, valign: "middle", margin: 0.05 });

s2.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 9.35, y: 1.25, w: 3.6, h: 5.4, rectRadius: 0.1,
  fill: { color: CTRL_T }, line: { color: CTRL, width: 1.25 }, objectName: "Firmware today" });
s2.addText([
  { text: "What the firmware uses today", options: { bold: true, fontSize: 16, color: INK, breakLine: true } },
  { text: " ", options: { fontSize: 8, breakLine: true } },
  { text: "alu.ino computes every result in software (emulate181).", options: { bullet: true, fontSize: 13, color: INK, breakLine: true } },
  { text: "It drives only the OLED and the NeoPixel.", options: { bullet: true, fontSize: 13, color: INK, breakLine: true } },
  { text: "None of the '244s, '181s or MCP23017s are touched, so none of these faults show up.", options: { bullet: true, fontSize: 13, color: INK, breakLine: true } },
  { text: " ", options: { fontSize: 8, breakLine: true } },
  { text: "Next step: drive B and C through the buffers, read F, and use the software model as the check.", options: { fontSize: 13, color: CTRL, italic: true } },
], { x: 9.5, y: 1.35, w: 3.3, h: 4.1, isTextBox: true, valign: "top", margin: 4, paraSpaceAfter: 4 });

pres.writeFile({ fileName: OUT }).then(() => console.log("wrote " + OUT));
