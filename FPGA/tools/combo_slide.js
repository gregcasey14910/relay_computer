const pptxgen = require('pptxgenjs');
const out = process.argv[2];

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5
pres.theme = { headFontFace: 'Calibri', bodyFontFace: 'Calibri' };
let s = pres.addSlide();
s.background = { color: 'FFFFFF' };

const PCB = '2C5F2D', ZED = '36454F', PWR = 'C0392B', I2C = '1F6FB2', USB = '7F8C8D', ESP = '2F3C7E';
const RELAY = 'E9E4D4', CHIP = '1C1C1C';

const box = (x, y, w, h, fill, text, o = {}) => s.addText(text, Object.assign({
  shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.06, x, y, w, h,
  fill: { color: fill }, line: { color: o.lineColor || fill, width: 1 },
  color: o.color || 'FFFFFF', fontSize: o.fontSize || 11, bold: !!o.bold,
  align: o.align || 'center', valign: o.valign || 'middle', margin: o.margin ?? 2,
  isTextBox: true,
}, o.extra || {}));
const hline = (x1, x2, y, color, o = {}) => s.addShape(pres.shapes.LINE,
  { x: Math.min(x1, x2), y, w: Math.abs(x2 - x1), h: 0, line: { color, width: o.width || 2.5, dashType: o.dash || 'solid' } });
const vline = (x, y1, y2, color, o = {}) => s.addShape(pres.shapes.LINE,
  { x, y: Math.min(y1, y2), w: 0, h: Math.abs(y2 - y1), line: { color, width: o.width || 2.5, dashType: o.dash || 'solid' } });
const label = (text, x, y, w, h, o = {}) => s.addText(text, Object.assign({
  x, y, w, h, fontSize: o.fontSize || 11, color: o.color || '333333', bold: !!o.bold, italic: !!o.italic,
  align: o.align || 'left', valign: o.valign || 'middle', margin: 0, isTextBox: true,
}, o.extra || {}));

// ---- title ----
label('Rev 5 board + MiniZed: one 16-bit register in the FPGA', 0.4, 0.3, 12.5, 0.6,
  { fontSize: 30, bold: true, color: '1C1C1C', extra: { fontFace: 'Calibri' } });
label('ESP32 = dumb ESP-NOW ↔ I2C bridge; the MiniZed holds R[15:0] and its muxes; the MCP23017s show R on the relays',
  0.4, 0.85, 12.5, 0.3, { fontSize: 14, color: '555555' });

// ---- the board ----
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.4, y: 1.3, w: 8.4, h: 5.65, rectRadius: 0.1,
  fill: { color: PCB }, line: { color: '1E421F', width: 1.5 } });

// relay rows
for (let i = 0; i < 16; i++) {
  box(0.9 + i * 0.47, 1.45, 0.4, 0.3, RELAY, '', { lineColor: 'B9B39F' });
  box(0.9 + i * 0.47, 6.5, 0.4, 0.3, RELAY, '', { lineColor: 'B9B39F' });
}
label('Relays: high byte R8–RF', 0.9, 1.8, 4, 0.25, { color: 'FFFFFF', fontSize: 11 });
label('Relays: low byte R0–R7', 0.9, 6.2, 4, 0.25, { color: 'FFFFFF', fontSize: 11 });

// MCP23017s
const mcps = [['U2', '0x20'], ['U3', '0x21'], ['U7', '0x22'], ['U4', '0x23']];
mcps.forEach(([u, a], i) => {
  const y = 2.4 + i * 0.68;
  box(0.7, y, 1.3, 0.45, CHIP, `MCP23017 ${u}  ${a}`, { fontSize: 10 });
  hline(2.0, 2.2, y + 0.225, I2C);
});

// MiniZed
box(2.6, 2.3, 3.9, 2.9, ZED, '', { lineColor: '1F282E' });
label('Avnet MiniZed  (Zynq XC7Z007S)', 2.75, 2.38, 3.6, 0.35, { color: 'FFFFFF', bold: true, fontSize: 13 });
box(2.8, 2.85, 2.35, 1.4, '4F6D7A', 'FPGA (PL)\nR[15:0] + muxes\nI2C slave 0x40', { fontSize: 12, bold: true, lineColor: '8FB3C2' });
label('hot glue + rubber band,\ninsulated underneath', 2.8, 4.4, 2.4, 0.6, { color: 'D5DDE2', italic: true, fontSize: 10 });
box(5.35, 2.85, 1.05, 0.45, PWR, 'PWR µUSB', { fontSize: 10 });
box(5.35, 3.45, 1.05, 0.55, USB, 'JTAG / UART\nµUSB', { fontSize: 10 });
box(5.35, 4.2, 1.05, 0.6, I2C, 'SDA F15\nSCL G15', { fontSize: 10 });

// P4, front USB, ESP32
box(7.7, 2.8, 0.95, 0.55, PWR, 'P4\n+5 V', { fontSize: 10, bold: true });
box(7.7, 3.45, 0.6, 0.55, USB, 'Front\nUSB-C', { fontSize: 9 });
box(6.9, 4.55, 1.3, 0.5, ESP, 'ESP32-C3\n(as soldered)', { fontSize: 10 });
label('ESP-NOW )))', 6.75, 4.18, 1.4, 0.3, { color: 'FFFFFF', bold: true, fontSize: 11 });

// +5 V wiring
hline(6.4, 7.7, 3.075, PWR);                     // P4 -> MiniZed PWR
vline(8.5, 3.35, 4.8, PWR);                      // P4 down to ESP32
hline(8.2, 8.5, 4.8, PWR);
// USB data only
hline(6.4, 7.7, 3.725, USB, { dash: 'dash' });

// I2C bus
const busY = 5.55;
vline(2.2, 2.625, busY, I2C);
hline(2.2, 7.55, busY, I2C);
vline(5.875, 4.8, busY, I2C);
vline(7.55, 5.05, busY, I2C);
label('I2C SDA/SCL, 3.3 V, ESP32 is the only master', 2.45, 5.62, 5.2, 0.3, { color: 'FFFFFF', fontSize: 11, bold: true });

// legend
s.addText([
  { text: '━ +5 V from P4   ', options: { color: PWR, bold: true } },
  { text: '━ I2C bus   ', options: { color: I2C, bold: true } },
  { text: '┅ USB data only (VBUS cut)', options: { color: USB, bold: true } },
], { x: 0.4, y: 7.0, w: 8.4, h: 0.3, fontSize: 11, margin: 0, isTextBox: true });

// ---- right panel: data path ----
label('Data path', 9.1, 1.3, 3.8, 0.4, { fontSize: 20, bold: true, color: '1C1C1C' });
const steps = [
  'ESP-NOW message arrives at the ESP32 (D-bus / A-bus value + A_2_R, D_2_RL, D_2_RH)',
  'ESP32 writes 3 bytes {op, lo, hi} to the MiniZed at 0x40',
  'The FPGA runs one of 6 bus ops: load R from ABUS / DBUS, or drive R onto ABUS / DBUS',
  'ESP32 reads R back (2 bytes) and writes it to the MCP23017s: the relays show R',
];
steps.forEach((t, i) => {
  const y = 1.8 + i * 0.72;
  s.addText(String(i + 1), { shape: pres.shapes.OVAL, x: 9.1, y: y + 0.05, w: 0.38, h: 0.38,
    fill: { color: I2C }, color: 'FFFFFF', bold: true, fontSize: 13, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  label(t, 9.6, y, 3.3, 0.62, { fontSize: 12, color: '333333', valign: 'top' });
});

label('Before power-up', 9.1, 4.75, 3.8, 0.4, { fontSize: 20, bold: true, color: PWR });
s.addText([
  { text: 'SDA/SCL idle must read 3.3 V (MiniZed pins are not 5 V tolerant)', options: { bullet: true, breakLine: true } },
  { text: '470–1000 µF + 100 nF at the MiniZed 5 V input', options: { bullet: true, breakLine: true } },
  { text: 'Front USB cable: data only, VBUS cut', options: { bullet: true, breakLine: true } },
  { text: 'P4 supply ≥ 2.5 A; all grounds common', options: { bullet: true, breakLine: true } },
  { text: 'Insulate under the MiniZed', options: { bullet: true } },
], { x: 9.1, y: 5.2, w: 3.85, h: 1.95, fontSize: 12, color: '333333', valign: 'top', margin: 0, paraSpaceAfter: 3, isTextBox: true });

s.addNotes('Combo board concept, 2026-12-18. MiniZed pins from Avnet minized_pins.xdc: shield SDA F15 / SCL G15 (also the on-board motion sensor, 0x1D/0x1E). MCP23017 addresses as on the register boards: U2 0x20, U3 0x21, U7 0x22, U4 0x23.');


// =================== slide 2: how blink works ===================
s = pres.addSlide();
s.background = { color: 'FFFFFF' };
const PL_BG = 'E8EEF1', PL_LN = '4F6D7A', GRN = '1E8449', CODE_BG = '1E1E1E';
const arrow = (x1, y1, x2, y2, color, o = {}) => s.addShape(pres.shapes.LINE, {
  x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
  flipH: x2 < x1, flipV: y2 < y1,
  line: { color, width: o.width || 2.5, endArrowType: o.noArrow ? undefined : 'triangle' } });

label('How blink works: the PS supplies the clock, the PL counts', 0.4, 0.3, 12.5, 0.6,
  { fontSize: 30, bold: true, color: '1C1C1C' });
label('First MiniZed PL design, tested on the board 2026-12-19',
  0.4, 0.85, 8.0, 0.3, { fontSize: 14, color: '555555' });

// PS block
box(0.4, 1.4, 2.3, 3.4, ZED, '', { lineColor: '1F282E' });
label('Zynq PS (ARM side)', 0.55, 1.5, 2.0, 0.35, { color: 'FFFFFF', bold: true, fontSize: 13 });
box(0.6, 2.0, 1.9, 0.6, '4F6D7A', 'IO PLL\n1400 MHz', { fontSize: 11, lineColor: '8FB3C2' });
arrow(1.55, 2.6, 1.55, 3.0, 'FFFFFF', { width: 2 });
box(0.6, 3.0, 1.9, 0.6, '4F6D7A', '÷ 7 ÷ 4\n= 50 MHz', { fontSize: 11, lineColor: '8FB3C2' });
label('starts only after ps7_init', 0.55, 3.8, 2.0, 0.6, { color: 'D5DDE2', italic: true, fontSize: 10, align: 'center' });

// PL block
box(3.3, 1.4, 5.1, 3.4, PL_BG, '', { lineColor: PL_LN });
label('FPGA fabric (PL): blink.v', 3.45, 1.5, 4.5, 0.35, { color: '1C1C1C', bold: true, fontSize: 13 });

// clock arrow PS -> counter
arrow(2.5, 3.3, 3.6, 3.3, GRN);
label('FCLK0\n50 MHz', 2.72, 2.75, 0.56, 0.5, { fontSize: 9, color: GRN, bold: true, align: 'center' });

box(3.6, 2.3, 1.55, 1.2, PL_LN, '25-bit counter\n+1 every clock', { fontSize: 11, bold: true });
// bit taps -> mux
arrow(5.15, 2.55, 5.9, 2.55, GRN);
arrow(5.15, 3.2, 5.9, 3.2, GRN);
label('bit 24', 5.2, 2.28, 0.65, 0.25, { fontSize: 9, color: '333333' });
label('bit 22', 5.2, 2.93, 0.65, 0.25, { fontSize: 9, color: '333333' });
box(5.9, 2.3, 0.6, 1.2, '2F3C7E', 'MUX', { fontSize: 10, bold: true });

// mux -> green LED
arrow(6.5, 2.9, 7.0, 2.9, GRN);
box(7.0, 2.6, 1.25, 0.6, GRN, 'led_g\nE13 green', { fontSize: 10, bold: true });

// switch -> mux select
box(3.6, 3.85, 1.55, 0.6, '7F8C8D', 'PL SW\nE11', { fontSize: 10, bold: true });
arrow(5.15, 4.15, 6.2, 4.15, '7F8C8D', { noArrow: true });
arrow(6.2, 4.15, 6.2, 3.5, '7F8C8D');
label('select', 6.27, 3.6, 0.6, 0.25, { fontSize: 9, color: '333333' });

// red LED tied off
box(7.0, 3.85, 1.25, 0.6, PWR, 'led_r = 0\nE12 red (off)', { fontSize: 10, bold: true });

// load sequence
label('Loading it over JTAG (program.tcl, xsct)', 0.4, 5.05, 8.0, 0.4, { fontSize: 18, bold: true, color: '1C1C1C' });
const load = [
  'Boot switch on J, power-cycle',
  'Halt the ARM, run ps7_init: PLL and FCLK start',
  'fpga -file minized_blink.bit',
  'Green LED blinks',
];
load.forEach((t, i) => {
  const x = 0.4 + i * 2.05;
  s.addText(String(i + 1), { shape: pres.shapes.OVAL, x, y: 5.6, w: 0.38, h: 0.38,
    fill: { color: I2C }, color: 'FFFFFF', bold: true, fontSize: 13, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  label(t, x + 0.45, 5.55, 1.45, 0.95, { fontSize: 12, color: '333333', valign: 'top' });
});
label('Nothing goes to flash: boot switch back on F + power-cycle = Linux again.',
  0.4, 6.65, 8.0, 0.35, { fontSize: 11, italic: true, color: '555555' });

// code panel
label('blink.v (simplified)', 8.8, 1.0, 4.15, 0.35, { fontSize: 14, bold: true, color: '1C1C1C' });
s.addText([
  'module blink (',
  '  input  clk,    // FCLK_CLK0, 50 MHz',
  '  input  sw,     // PL SW, E11',
  '  output led_g,  // E13',
  '  output led_r   // E12',
  ');',
  '  reg [24:0] count = 0;',
  '  always @(posedge clk)',
  '    count <= count + 1;',
  '',
  '  assign led_g = sw ? count[22]',
  '                    : count[24];',
  "  assign led_r = 1'b0;",
  'endmodule',
].join('\n'), { shape: pres.shapes.RECTANGLE, x: 8.8, y: 1.4, w: 4.15, h: 3.4,
  fill: { color: CODE_BG }, color: 'D4D4D4', fontFace: 'Courier New', fontSize: 12,
  valign: 'top', align: 'left', margin: 8, isTextBox: true });

label('Why those bits?', 8.8, 5.05, 4.15, 0.4, { fontSize: 18, bold: true, color: '1C1C1C' });
s.addText([
  { text: 'Bit N toggles every 2^N clocks, so it blinks at 50 MHz ÷ 2^(N+1)', options: { bullet: true, breakLine: true } },
  { text: 'bit 24: 50 MHz ÷ 33.5 M = 1.5 Hz (slow)', options: { bullet: true, breakLine: true } },
  { text: 'bit 22: 50 MHz ÷ 8.4 M = 6 Hz (fast)', options: { bullet: true, breakLine: true } },
  { text: 'Size: 1 LUT + 25 flip-flops', options: { bullet: true } },
], { x: 8.8, y: 5.5, w: 4.15, h: 1.5, fontSize: 12, color: '333333', valign: 'top', margin: 0, paraSpaceAfter: 3, isTextBox: true });

s.addNotes('Blink design, FPGA/minized_blink. Clock: IO PLL 1400 MHz, FPGA0 divisors 7 and 4 (FPGA0_CLK_CTRL 0x00400700) = 50 MHz. Pins from the Avnet minized 1.4 board file. Build: vivado -mode batch -source build.tcl; load: xsct program.tcl.');


// =================== Wi-Fi test slides ===================
const OK = '1E8449', NEXT = 'B9770E', LATER = '7F8C8D';
const title = (t, sub) => {
  label(t, 0.4, 0.3, 12.5, 0.6, { fontSize: 30, bold: true, color: '1C1C1C' });
  if (sub) label(sub, 0.4, 0.85, 12.5, 0.3, { fontSize: 14, color: '555555' });
};
const codeBox = (lines, x, y, w, h, fs) => s.addText(lines.join('\n'), { shape: pres.shapes.RECTANGLE, x, y, w, h,
  fill: { color: CODE_BG }, color: 'D4D4D4', fontFace: 'Courier New', fontSize: fs || 11,
  valign: 'top', align: 'left', margin: 6, isTextBox: true });
const bytes = (x, y, cells, fill, pitch = 0.95) => cells.forEach((c, i) =>
  box(x + i * pitch, y, pitch - 0.05, 0.45, fill, c, { fontSize: pitch < 0.9 ? 9 : 10, bold: true }));

// ---- slide 3: the Wi-Fi test, end to end ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('Wi-Fi test: the ESP32 drives the FPGA register over UDP',
  'First test before the I2C version: same 16-bit register, reached through Wi-Fi and the MiniZed\'s Linux');

box(0.4, 1.6, 2.0, 1.5, ESP, 'ESP32-C3\nCOM22\n60:55:F9:9F:C5:DC', { fontSize: 11, bold: true });
arrow(2.4, 2.35, 2.9, 2.35, I2C);
box(2.9, 1.85, 1.6, 1.0, USB, 'Wi-Fi router\n2.4 GHz', { fontSize: 11, bold: true });
arrow(4.5, 2.35, 4.98, 2.35, I2C);

box(5.0, 1.3, 7.95, 2.3, ZED, '', { lineColor: '1F282E' });
label('MiniZed  (192.168.4.55)', 5.15, 1.35, 5, 0.3, { color: 'FFFFFF', bold: true, fontSize: 12 });
const zb = [['Wi-Fi chip\nCYW4343W', '4F6D7A'], ['FPGA pins\nSDIO pass-\nthrough', '4F6D7A'],
            ['ARM Linux\nmzreg serve\nUDP 5016', '2F3C7E'], ['FPGA reg16\nmux → R →\nselect', GRN]];
zb.forEach(([t, c], i) => {
  const x = 5.2 + i * 2.0;
  box(x, 1.8, 1.6, 1.5, c, t, { fontSize: 11, bold: true, lineColor: '8FB3C2' });
  if (i < 3) arrow(x + 1.6, 2.55, x + 2.0, 2.55, 'FFFFFF', { width: 2 });
});
label('AXI 0x41230000', 9.25, 3.3, 1.6, 0.25, { fontSize: 9, color: 'D5DDE2', align: 'center' });

label('Request  (ESP32 → MiniZed, 5 bytes)', 0.4, 3.95, 4, 0.3, { fontSize: 14, bold: true, color: '1C1C1C' });
bytes(0.4, 4.3, ['seq', 'selects', 'A in lo', 'A in hi', 'D in'], I2C, 0.83);
label('selects = one bit per control line (A_2_R ... RH_2_D); A in / D in = what the ESP32 puts on each bus. 0xFF = read only.',
  0.4, 4.8, 3.85, 0.65, { fontSize: 11, color: '333333', valign: 'top' });
label('Reply  (MiniZed → ESP32, 10 bytes)', 4.9, 3.95, 6, 0.3, { fontSize: 14, bold: true, color: '1C1C1C' });
bytes(4.9, 4.3, ['seq', 'R lo', 'R hi', 'ID A5', 'count', 'status', 'A out lo', 'A out hi', 'D out', 'selects'], GRN, 0.8);
label('R and the bus outputs are read back from the FPGA after the op. status 0 ok, 1 bad selects, 2 FPGA did not answer.',
  4.9, 4.8, 8.0, 0.5, { fontSize: 11, color: '333333', valign: 'top' });

label('The test traffic', 0.4, 5.45, 6, 0.35, { fontSize: 18, bold: true, color: '1C1C1C' });
s.addText([
  { text: 'ESP32 cycles through all 6 bus ops with 0xA5A5 / 0x5A5A, one op every 100 ms', options: { bullet: true, breakLine: true } },
  { text: 'Every reply is checked against the ESP32\'s own model of the datapath; unused inputs carry random decoys', options: { bullet: true, breakLine: true } },
  { text: 'Why the SDIO detour: the MiniZed Wi-Fi chip is wired to FPGA pins, so our bitstream must pass SDIO through or Linux loses Wi-Fi', options: { bullet: true } },
], { x: 0.4, y: 5.85, w: 12.5, h: 1.3, fontSize: 13, color: '333333', valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true });
s.addNotes('Wi-Fi test plan, 2026-12-19. UDP port 5016. The register block is an AXI GPIO at 0x41230000 plus reg16_core; mzreg (FPGA/minized_wifi_reg16/sw) is the Linux side.');

// ---- slide 4: what is inside the new bitstream ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('Inside the Wi-Fi bitstream (minized_wifi_reg16)',
  'Linux was booted with the factory FPGA image: every block it knows about must stay at the same address');
const hdr = (t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: ZED } } });
const rows = [
  [hdr('Block'), hdr('Address'), hdr('Why it is there')],
  ['Wi-Fi SDIO pass-through (explicit IOBUFs) + WL_REG_ON (EMIO GPIO 2, K11)', '–', 'keeps Linux Wi-Fi alive'],
  ['AXI GPIO: PL LED green / red', '0x41200000', 'factory; now green = packet, red = error'],
  ['AXI GPIO: PL switch', '0x41210000', 'factory (Linux expects it)'],
  ['AXI GPIO: 8 bits', '0x41220000', 'now reads the Wi-Fi pins (debug)'],
  ['AXI I2C (shield SDA F15 / SCL G15)', '0x41600000', 'factory, interrupt 1'],
  ['UART 16550 (Bluetooth)', '0x43C00000', 'factory, interrupt 0, 48 MHz'],
  [{ text: 'NEW: AXI GPIO + reg16_core', options: { bold: true, color: GRN } },
   { text: '0x41230000', options: { bold: true, color: GRN } },
   { text: 'register R: in muxes, out selectors', options: { bold: true, color: GRN } }],
];
s.addTable(rows, { x: 0.4, y: 1.4, w: 8.2, colW: [4.0, 1.3, 2.9], fontSize: 12, color: '333333',
  border: { type: 'solid', pt: 0.75, color: 'BFC9CE' }, rowH: 0.42, valign: 'middle' });
label('If a block Linux knows about went missing, the ARM would hang the first time a driver touched its address.',
  0.4, 5.0, 8.2, 0.5, { fontSize: 12, italic: true, color: '555555', valign: 'top' });
label('Clocks come from Linux, not from us: FCLK0 = 100 MHz (AXI + register), FCLK1 = 48 MHz (UART).',
  0.4, 5.5, 8.2, 0.5, { fontSize: 12, color: '333333', valign: 'top' });

label('Register map at 0x41230000', 8.9, 1.4, 4.1, 0.35, { fontSize: 14, bold: true, color: '1C1C1C' });
codeBox([
  '+0x0  write (channel 1)',
  '  [15:0]  ABUS in',
  '  [23:16] DBUS in',
  '  [29:24] 6 selects',
  '  [30]    status page',
  '  [31]    strobe = load clock',
  '+0x8  read (channel 2)',
  ' page 0:',
  '  [15:0] R  [23:16] A5',
  '  [31:24] strobes done',
  ' page 1:',
  '  [15:0] ABUS out',
  '  [21:16] selects',
  '  [31:24] DBUS out',
], 8.9, 1.8, 4.05, 3.55, 12);
label('selects: bit 0 A_2_R, 1 D_2_RL, 2 D_2_RH,\n3 R_2_A, 4 RL_2_D, 5 RH_2_D. Page bit: no strobe.',
  8.9, 5.45, 4.05, 0.6, { fontSize: 11, color: '333333', valign: 'top' });
s.addNotes('Addresses and widths read from the running factory Linux device tree (/proc/device-tree/amba_pl) on 2026-12-19. FCLK registers: FPGA0_CLK_CTRL 0x00400400 from IO PLL 1600 MHz (/4/4 = 100 MHz); FPGA1 0x00102100.');

// ---- slide: block diagram of the Wi-Fi bitstream ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('How it connects: ARM, FPGA, radio, LED and switch', 'minized_wifi_reg16 as built; everything inside the dashed box is one Zynq XC7Z007S chip');
const AX = '6C3483';               // AXI bus colour
const ln = (x1, y1, x2, y2, c, o = {}) => arrow(x1, y1, x2, y2, c, Object.assign({ width: 1.75 }, o));
const tag = (t, x, y, w, o = {}) => label(t, x, y, w, 0.22, Object.assign({ fontSize: 9, color: '444444' }, o));

// chip outline
s.addShape(pres.shapes.RECTANGLE, { x: 0.35, y: 1.25, w: 10.0, h: 5.9, fill: { color: 'FFFFFF' }, line: { color: '7F8C8D', width: 1.25, dashType: 'dash' } });
tag('Zynq XC7Z007S', 0.45, 1.28, 2.0, { bold: true, color: '7F8C8D' });

// ---- PS ----
box(0.5, 1.6, 2.3, 5.4, ZED, '', { lineColor: '1F282E' });
label('PS: ARM side', 0.6, 1.65, 2.1, 0.3, { color: 'FFFFFF', bold: true, fontSize: 12 });
box(0.65, 2.0, 2.0, 0.8, '2F3C7E', 'ARM Cortex-A9\nLinux + mzreg', { fontSize: 11, bold: true, lineColor: '8FB3C2' });
const psRow = (t, y) => box(0.65, y, 2.0, 0.42, '4F6D7A', t, { fontSize: 9, lineColor: '8FB3C2' });
psRow('SDIO0  (EMIO)', 2.95);
psRow('GPIO EMIO [3:0]', 3.45);
psRow('M_AXI_GP0  (master)', 3.95);
psRow('FCLK0 100 MHz / FCLK1 48', 4.45);
psRow('IRQ_F2P [1:0]', 4.95);
label('On MIO pins (not via FPGA):\nUART1 = COM23 console\nSDIO1 = eMMC   QSPI = boot flash\nUSB', 0.65, 5.7, 2.05, 1.2, { fontSize: 9, color: 'D5DDE2', valign: 'top' });

// ---- PL ----
box(3.0, 1.6, 7.2, 5.4, PL_BG, '', { lineColor: PL_LN });
label('PL: FPGA fabric', 3.1, 1.65, 3, 0.3, { bold: true, fontSize: 12, color: '1C1C1C' });

// wifi_io pass-through
box(4.0, 1.95, 2.5, 0.95, '4F6D7A', 'wifi_io: pass-through\n5 IOBUFs (CMD, DAT0-3)\nREG_ON = EMIO GPIO 2', { fontSize: 9, bold: true });
ln(2.65, 3.16, 3.6, 3.16, '4F6D7A', { noArrow: true }); ln(3.6, 3.16, 3.6, 2.2, '4F6D7A', { noArrow: true }); ln(3.6, 2.2, 4.0, 2.2, '4F6D7A');
ln(2.65, 3.66, 3.75, 3.66, '4F6D7A', { noArrow: true }); ln(3.75, 3.66, 3.75, 2.6, '4F6D7A', { noArrow: true }); ln(3.75, 2.6, 4.0, 2.6, '4F6D7A');
tag('SDIO', 3.05, 2.0, 0.5); tag('GPIO', 3.05, 2.4, 0.5);

// AXI bus
s.addShape(pres.shapes.RECTANGLE, { x: 3.35, y: 3.05, w: 0.22, h: 3.75, fill: { color: AX }, line: { color: AX } });
ln(2.65, 4.16, 3.35, 4.16, AX, { width: 2.5 });
tag('AXI', 3.25, 6.8, 0.5, { color: AX, bold: true });
const per = (t, y, h) => {
  box(4.0, y, 2.5, h || 0.45, AX, t, { fontSize: 9, bold: true });
  ln(3.57, y + (h || 0.45) / 2, 4.0, y + (h || 0.45) / 2, AX, { noArrow: true, width: 2 });
};
per('UART 16550   0x43C00000', 3.05);
per('AXI GPIO LED   0x41200000', 3.6);
per('AXI GPIO switch   0x41210000', 4.15);
per('AXI I2C   0x41600000', 4.7);
per('AXI GPIO 8 (debug)  0x41220000', 5.25);
per('AXI GPIO reg   0x41230000', 5.8, 0.75);
// UART up into wifi_io (Bluetooth UART passes through it)
ln(5.25, 3.05, 5.25, 2.9, AX);
tag('BT UART', 5.3, 2.88, 0.9);
// interrupts back to PS (label only)
tag('irq: UART -> F2P[0], I2C -> F2P[1]', 0.65, 5.4, 2.1, { color: 'FFFFFF', fontSize: 8 });
// debug readback note
tag('reads the Wi-Fi pins', 6.55, 5.36, 1.6, { italic: true });

// ---- reg16_core, drawn as logic ----
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.75, y: 5.72, w: 3.35, h: 1.23, rectRadius: 0.06, fill: { color: 'FFFFFF' }, line: { color: GRN, width: 1.25 } });
tag('reg16_core (datapath)', 6.85, 5.73, 1.6, { bold: true, color: GRN });
tag('status: page 0 R, page 1 bus outs', 8.2, 5.73, 1.82, { fontSize: 8, color: GRN, align: 'right' });
box(6.84, 6.0, 0.62, 0.8, '555555', 'ABUS in\nDBUS in\nselects', { fontSize: 7, bold: true });
s.addShape(pres.shapes.TRAPEZOID, { x: 7.56 + 0.18 - 0.4, y: 6.4 - 0.18, w: 0.8, h: 0.36, rotate: 90, fill: { color: '2F3C7E' }, line: { color: '2F3C7E' } });
label('in\nmux', 7.56, 6.15, 0.36, 0.5, { fontSize: 7, color: 'FFFFFF', bold: true, align: 'center' });
box(8.02, 6.0, 0.55, 0.8, GRN, 'R\n[15:0]', { fontSize: 8, bold: true });
box(8.67, 6.0, 0.72, 0.8, '6C3483', 'out sel\nA out\nD out', { fontSize: 7, bold: true });
box(9.49, 6.0, 0.52, 0.8, '555555', 'page\nmux', { fontSize: 7, bold: true });
ln(7.46, 6.4, 7.56, 6.4, GRN, { width: 1.25 });
ln(7.92, 6.4, 8.02, 6.4, GRN, { width: 1.25 });
ln(8.57, 6.4, 8.67, 6.4, GRN, { width: 1.25 });
ln(9.39, 6.4, 9.49, 6.4, GRN, { width: 1.25 });
ln(6.5, 6.17, 6.84, 6.17, GRN); tag('cmd', 6.5, 5.97, 0.4);
ln(9.75, 6.8, 9.75, 6.89, GRN, { noArrow: true }); ln(9.75, 6.89, 6.65, 6.89, GRN, { noArrow: true }); ln(6.65, 6.89, 6.65, 6.45, GRN, { noArrow: true }); ln(6.65, 6.45, 6.5, 6.45, GRN);

// ---- outside the chip ----
box(10.65, 1.6, 2.3, 1.5, '1F6FB2', 'Murata 1DX radio\nWi-Fi + Bluetooth\n(CYW4343W)', { fontSize: 11, bold: true });
label('((( 2.4 GHz', 11.35, 1.3, 1.6, 0.28, { fontSize: 10, color: '1F6FB2', bold: true });
ln(6.5, 2.2, 10.65, 2.2, '1F6FB2', { width: 2.25 }); tag('SDIO: CLK J15, CMD J11, DAT J13 H11 K15 J14', 6.6, 1.98, 4.0);
ln(6.5, 2.65, 10.65, 2.65, '1F6FB2', { width: 1.5 }); tag('WL_REG_ON K11 (power), BT UART G11 G14 H12 G12', 6.6, 2.43, 4.0);

s.addShape(pres.shapes.OVAL, { x: 10.75, y: 3.45, w: 0.45, h: 0.45, fill: { color: '2ECC71' }, line: { color: PWR, width: 3 } });
label('PL LED, bi-colour\ngreen E13, red E12', 11.3, 3.4, 1.7, 0.55, { fontSize: 10, color: '333333' });
ln(6.5, 3.83, 10.75, 3.68, '2ECC71', { width: 1.75 });

box(10.75, 4.15, 0.55, 0.32, '7F8C8D', '1 ▮ 0', { fontSize: 8, bold: true });
label('PL SW switch, E11', 11.4, 4.15, 1.6, 0.32, { fontSize: 10, color: '333333' });
ln(10.75, 4.31, 6.5, 4.38, '7F8C8D', { width: 1.75 });

box(10.75, 4.75, 2.2, 0.4, 'F39C12', 'Arduino shield I2C', { fontSize: 10, bold: true });
ln(6.5, 4.93, 10.75, 4.95, 'F39C12', { width: 1.75 });
tag('SDA F15, SCL G15 (+ motion sensor)', 10.75, 5.18, 2.3);

label('Data path of the test: Wi-Fi radio -> SDIO -> ARM (mzreg) -> AXI -> GPIO reg -> reg16_core -> back the same way.',
  0.4, 7.15, 12.5, 0.3, { fontSize: 11, italic: true, color: '555555' });
s.addNotes('Drawn from FPGA/minized_wifi_reg16/build.tcl and src/*.v. Interrupt wiring: irq_concat In0 = UART, In1 = I2C -> IRQ_F2P. The 8-bit GPIO at 0x41220000 reads {WL_HOST_WAKE, REG_ON tristate, REG_ON, CMD, DAT3..0}.');

// ---- slide: the register datapath ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('The register datapath: bus inputs, muxes, R, output selectors',
  'The ESP32 supplies ABUS in and DBUS in. Muxes choose what R loads; selectors put R back onto a bus.');
{
  const AB = '1F6FB2', DB = 'F39C12', LD = GRN, DR = '6C3483', W = 2;
  const L = (x1, y1, x2, y2, c) => arrow(x1, y1, x2, y2, c, { noArrow: true, width: W });
  const A = (x1, y1, x2, y2, c) => arrow(x1, y1, x2, y2, c, { width: W });
  const mux = (cx, cy, vw, vh, c) => s.addShape(pres.shapes.TRAPEZOID,
    { x: cx - vh / 2, y: cy - vw / 2, w: vh, h: vw, rotate: 90, fill: { color: c }, line: { color: c } });
  const t = (txt, x, y, w, o = {}) => label(txt, x, y, w, 0.24, Object.assign({ fontSize: 10, color: '444444' }, o));

  label('from the ESP32 (radio)', 0.4, 1.4, 1.6, 0.3, { fontSize: 10, italic: true, color: '555555' });
  label('back to the ESP32 (reply)', 7.2, 1.4, 1.6, 0.3, { fontSize: 10, italic: true, color: '555555' });
  box(0.4, 2.0, 1.3, 0.55, AB, 'ABUS in\n[15:0]', { fontSize: 12, bold: true });
  box(0.4, 4.9, 1.3, 0.55, DB, 'DBUS in\n[7:0]', { fontSize: 12, bold: true });

  // ABUS in: bus line at x 2.0, [15:8] to MUX hi, [7:0] to MUX lo
  L(1.7, 2.27, 2.0, 2.27, AB); L(2.0, 2.15, 2.0, 4.35, AB);
  A(2.0, 2.15, 2.72, 2.15, AB); t('[15:8]', 2.05, 1.9, 0.6, { color: AB });
  A(2.0, 4.35, 2.72, 4.35, AB); t('[7:0]', 2.36, 4.1, 0.4, { color: AB });
  // DBUS in: line at x 2.3 to both muxes
  L(1.7, 5.17, 2.3, 5.17, DB); L(2.3, 2.55, 2.3, 5.17, DB);
  A(2.3, 2.55, 2.72, 2.55, DB); A(2.3, 4.75, 2.72, 4.75, DB);

  // input muxes
  mux(3.0, 2.55, 0.6, 1.3, '2F3C7E'); label('MUX\nhi', 2.72, 2.25, 0.56, 0.6, { fontSize: 10, bold: true, color: 'FFFFFF', align: 'center' });
  mux(3.0, 4.75, 0.6, 1.3, '2F3C7E'); label('MUX\nlo', 2.72, 4.45, 0.56, 0.6, { fontSize: 10, bold: true, color: 'FFFFFF', align: 'center' });
  t('sel: A_2_R / D_2_RH', 2.35, 1.6, 1.8, { color: LD, bold: true });
  t('sel: A_2_R / D_2_RL', 2.35, 3.8, 1.8, { color: LD, bold: true });
  A(3.3, 2.55, 4.0, 2.55, LD); A(3.3, 4.75, 4.0, 4.75, LD);

  // R
  box(4.0, 2.2, 1.3, 0.7, LD, 'R[15:8]', { fontSize: 13, bold: true });
  box(4.0, 4.4, 1.3, 0.7, LD, 'R[7:0]', { fontSize: 13, bold: true });
  t('loads on the strobe', 4.0, 2.92, 1.4, { fontSize: 9, italic: true });
  t('loads on the strobe', 4.0, 5.12, 1.4, { fontSize: 9, italic: true });

  // hold feedback: R byte back into its mux
  L(5.3, 2.45, 5.5, 2.45, LD); L(5.5, 2.45, 5.5, 3.45, LD); L(5.5, 3.45, 2.55, 3.45, LD); L(2.55, 3.45, 2.55, 2.95, LD); A(2.55, 2.95, 2.72, 2.95, LD);
  L(5.3, 4.65, 5.5, 4.65, LD); L(5.5, 4.65, 5.5, 5.65, LD); L(5.5, 5.65, 2.55, 5.65, LD); L(2.55, 5.65, 2.55, 5.15, LD); A(2.55, 5.15, 2.72, 5.15, LD);
  t('hold (no load select)', 3.3, 3.2, 1.9, { fontSize: 9, italic: true, color: LD });
  t('hold (no load select)', 3.3, 5.4, 1.9, { fontSize: 9, italic: true, color: LD });

  // outputs: R hi along y 2.45 to the ABUS gate, R lo up x 5.75 to the gate
  L(5.5, 2.45, 6.2, 2.45, DR);
  L(5.5, 4.65, 5.75, 4.65, DR); L(5.75, 2.75, 5.75, 4.65, DR); A(5.75, 2.75, 6.2, 2.75, DR);
  box(6.2, 2.2, 0.85, 0.7, DR, 'gate\nR_2_A', { fontSize: 10, bold: true });
  A(7.05, 2.55, 7.45, 2.55, AB);
  box(7.45, 2.27, 1.1, 0.55, AB, 'ABUS out\n[15:0]', { fontSize: 12, bold: true });
  // DBUS out mux: R hi down x 6.0, R lo along y 5.0
  L(6.0, 2.45, 6.0, 4.5, DR); A(6.0, 4.5, 6.37, 4.5, DR);
  L(5.75, 4.65, 5.75, 5.0, DR); A(5.75, 5.0, 6.37, 5.0, DR);
  t('hi', 6.05, 4.25, 0.3, { color: DR, fontSize: 9 }); t('lo', 6.05, 5.0, 0.3, { color: DR, fontSize: 9 });
  mux(6.65, 4.75, 0.55, 1.0, DR); label('sel', 6.38, 4.55, 0.55, 0.4, { fontSize: 10, bold: true, color: 'FFFFFF', align: 'center' });
  t('RL_2_D / RH_2_D', 5.95, 5.3, 1.5, { color: DR, bold: true });
  A(6.93, 4.75, 7.45, 4.75, DB);
  box(7.45, 4.47, 1.1, 0.55, DB, 'DBUS out\n[7:0]', { fontSize: 12, bold: true });

  label('A bus nobody drives reads 0. If both RL_2_D and RH_2_D are on, the bytes OR together (like two sets of relay contacts). A_2_R wins over D_2_RL / D_2_RH.',
    0.4, 6.05, 8.1, 0.7, { fontSize: 11, italic: true, color: '555555', valign: 'top' });

  // right: selects table
  const H = (x) => ({ text: x, options: { bold: true, color: 'FFFFFF', fill: { color: ZED } } });
  const g = (x) => ({ text: x, options: { color: LD, bold: true } }), p = (x) => ({ text: x, options: { color: DR, bold: true } });
  s.addTable([
    [H('bit'), H('Select'), H('Effect')],
    ['0', g('A_2_R'),  'R = ABUS in'],
    ['1', g('D_2_RL'), 'R[7:0] = DBUS in'],
    ['2', g('D_2_RH'), 'R[15:8] = DBUS in'],
    ['3', p('R_2_A'),  'ABUS out = R'],
    ['4', p('RL_2_D'), 'DBUS out = R[7:0]'],
    ['5', p('RH_2_D'), 'DBUS out = R[15:8]'],
  ], { x: 8.85, y: 1.45, w: 4.1, colW: [0.5, 1.2, 2.4], fontSize: 12, color: '333333',
       border: { type: 'solid', pt: 0.75, color: 'BFC9CE' }, rowH: 0.32, valign: 'middle' });

  label('One ESP32 test round', 8.85, 3.95, 4.1, 0.3, { fontSize: 14, bold: true, color: '1C1C1C' });
  codeBox([
    'select  A in D in  expect',
    'A_2_R   A5A5  ~~   R=A5A5',
    'D_2_RL   ~~   5A   R=A55A',
    'RH_2_D   ~~   ~~   Dout=A5',
    'RL_2_D   ~~   ~~   Dout=5A',
    'D_2_RH   ~~   5A   R=5A5A',
    'R_2_A    ~~   ~~   Aout=5A5A',
    '~~ = random decoy, must be',
    '     ignored by the muxes',
  ], 8.85, 4.3, 4.1, 2.15, 11);
}
s.addNotes('Implemented 2026-12-19 in FPGA/minized_wifi_reg16/src/reg16_core.v (testbench sim/tb_reg16_core.v). Write-direction names come from the relay board (A_2_R, D_2_RL, D_2_RH); the read-direction names R_2_A, RL_2_D, RH_2_D are placeholders. Next round starts from 5A5A.');

// ---- slide 5: where to see it ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('Where to watch it working', 'Real output, 2026-12-19, datapath with random decoys: 425 of 427 OK, 0 mismatches, 2 replies late; average 12 ms');
const card = (x, y, w, h, head, color) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.08, fill: { color: 'F4F6F7' }, line: { color: 'D5DDE2', width: 1 } });
  s.addText(head, { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: 0.35, fontSize: 15, bold: true, color, margin: 0, isTextBox: true });
};
card(0.4, 1.35, 6.2, 2.9, 'ESP32 serial monitor  (COM22, 115200)', ESP);
codeBox([
  '#0025 A_2_R  Ain=A5A5 Din=DA -> R=A5A5 Aout=0000 Dout=00',
  '#0026 D_2_RL Ain=8012 Din=5A -> R=A55A Aout=0000 Dout=00',
  '#0027 RH_2_D Ain=8D01 Din=B8 -> R=A55A Aout=0000 Dout=A5',
  '#0028 RL_2_D Ain=5E91 Din=60 -> R=A55A Aout=0000 Dout=5A',
  '#0029 D_2_RH Ain=FD51 Din=5A -> R=5A5A Aout=0000 Dout=00',
  '#0030 R_2_A  Ain=4C8A Din=7C -> R=5A5A Aout=5A5A Dout=00',
  '      R: ○●○● ●○●○ ○●○● ●○●○   (each line: ok, ~10 ms)',
  '[stats total] 427 sent 425 ok 0 bad 2 late',
], 0.55, 1.8, 5.9, 1.9, 9);
label('One round; unselected inputs are random decoys. ● = bit on, R15 left. Keys: v, s, p.', 0.55, 3.75, 5.9, 0.4, { fontSize: 11, italic: true, color: '555555' });

card(6.75, 1.35, 6.2, 2.9, 'MiniZed Linux  (ssh minized)', '2F3C7E');
codeBox([
  '# cat /tmp/mzreg.log',
  '#100 D_2_RL Ain=37C7 Din=5A -> R=A55A Aout=0000',
  '     Dout=00  R ●○●○ ○●○● ○●○● ●○●○  ok (0.004 ms)',
  '#300 RH_2_D Ain=4274 Din=64 -> R=A55A Aout=0000',
  '     Dout=A5  ok (0.004 ms)',
  '[stats] 100 pkts in 10 s (10.0/s), errors 0,',
  '   worst FPGA op 0.005 ms',
], 6.9, 1.8, 5.9, 1.9, 10);
label('-v logs every packet (else first 5, every 100th, errors, seq gaps). Stats every 10 s.',
  6.9, 3.75, 5.9, 0.4, { fontSize: 11, italic: true, color: '555555' });

card(0.4, 4.45, 6.2, 2.6, 'Rev 5 board LEDs  (G5 to G10)', ESP);
s.addText([
  { text: 'G5 Wi-Fi joined   G6 flips per packet sent   G7 flips per good reply', options: { bullet: true, breakLine: true } },
  { text: 'G8 1 Hz heartbeat (also the Super Mini blue LED, inverted)', options: { bullet: true, breakLine: true } },
  { text: 'G9 on = A-bus op, off = D-bus op   G10 error, 0.5 s (also the buzzer if fitted)', options: { bullet: true } },
], { x: 0.55, y: 4.95, w: 5.9, h: 1.9, fontSize: 13, color: '333333', valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true });

card(6.75, 4.45, 6.2, 2.6, 'MiniZed PL LED  (bi-colour, near PL SW)', GRN);
s.addText([
  { text: 'Green toggles on every packet: about 5 Hz at 10 packets/s', options: { bullet: true, breakLine: true } },
  { text: 'Red comes on after an error and stays on', options: { bullet: true, breakLine: true } },
  { text: 'Both driven by mzreg through the factory LED block (0x41200000)', options: { bullet: true } },
], { x: 6.9, y: 4.95, w: 5.9, h: 1.9, fontSize: 13, color: '333333', valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true });
s.addNotes('Captured 2026-12-19 from COM22 and from /tmp/mzreg.log on the MiniZed. Rev 5 board LEDs are active high; G8 is also the Super Mini blue LED (active low).');

// ---- slide 6: steps and status ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('Bring-up steps and status', 'Status 2026-12-19: the Wi-Fi path works end to end; register datapath with all 6 selects');
const steps2 = [
  ['Read the factory FPGA map from the running Linux', OK, 'done'],
  ['SSH key on the board; wifi.sh re-installs it at boot', OK, 'done'],
  ['mzreg cross-compiled (Vitis ARM gcc), runs on the board', OK, 'done'],
  ['Build the minized_wifi_reg16 bitstream in Vivado', OK, 'done'],
  ['Load from Linux over COM23: sh /mnt/emmc/load_reg16.sh', OK, 'done'],
  ['mzreg serve running; mzreg peek reads R', OK, 'done'],
  ['ESP32-C3: A5A5 / 5A5A at 10/s, 475 of 475 OK', OK, 'done'],
  ['Datapath (bus in -> muxes -> R -> selectors): 425 of 427 OK', OK, 'done'],
  ['Same register over I2C at 0x40; ESP32 bridges ESP-NOW', LATER, 'later'],
];
steps2.forEach(([t, c, st], i) => {
  const y = 1.35 + i * 0.6;
  s.addText(String(i + 1), { shape: pres.shapes.OVAL, x: 0.4, y, w: 0.42, h: 0.42,
    fill: { color: c }, color: 'FFFFFF', bold: true, fontSize: 13, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  label(t, 1.0, y - 0.04, 7.2, 0.5, { fontSize: 14, color: '333333' });
  box(8.3, y + 0.03, 0.85, 0.36, c, st, { fontSize: 11, bold: true });
});
box(9.6, 1.35, 3.35, 3.0, 'F4F6F7', '', { lineColor: 'D5DDE2' });
label('Lesson learned', 9.8, 1.45, 3.0, 0.4, { fontSize: 16, bold: true, color: '1C1C1C' });
label('First build: no Wi-Fi. Vivado had turned the SDIO tristates into plain logic (Synth 8-5799). Fix: explicit IOBUFs, and the build now stops on that warning. Nothing is flashed: reboot = factory image.',
  9.8, 1.9, 3.0, 2.3, { fontSize: 13, color: '333333', valign: 'top' });
s.addNotes('Step 5 runs over the serial console because loading the bitstream drops Wi-Fi (and so SSH) for a moment.');

// ---- slide 9: the whole relay computer on the CYD, with its front panel ----
s = pres.addSlide(); s.background = { color: 'FFFFFF' };
title('The whole relay computer on the CYD, with a front panel',
  'Master firmware, env cyd: every module emulated in the CYD; 8 buttons + 8 LEDs on the MCP23017 at 0x20 (CN1)');

// CYD screen mock-up (portrait 240 x 320)
const SX = 0.5, SY = 1.4, SW = 2.85, SH = 4.75;
box(SX - 0.12, SY - 0.12, SW + 0.24, SH + 0.24, '2B2B2B', '', { lineColor: '2B2B2B' });
s.addShape(pres.shapes.RECTANGLE, { x: SX, y: SY, w: SW, h: SH, fill: { color: '000000' }, line: { color: '000000' } });
label('RELAY COMPUTER', SX + 0.08, SY + 0.05, SW, 0.3, { fontSize: 14, bold: true, color: 'F4D03F', extra: { fontFace: 'Courier New' } });
label('RUN   FAST   LEDs: DBUS', SX + 0.08, SY + 0.35, SW, 0.2, { fontSize: 9, color: '2ECC71', extra: { fontFace: 'Courier New' } });
const regs = ['A Rg    0B', 'B Rg    0A', 'C Rg    0B', 'D Rg    00', 'M Rg  0F0A', 'XY R  0B15', 'J Rg  0000',
  'PC_R  0011', 'INST    89', 'Ad B  0011', 'Da B    0B', 'Flgs  0004', 'INCR  0011'];
const regRuns = [];
regs.forEach((r, i) => {
  if (r.startsWith('INST')) {
    regRuns.push({ text: r, options: { color: 'FFFFFF' } });
    regRuns.push({ text: ' add', options: { color: '2ECC71', breakLine: true } });
  } else {
    regRuns.push({ text: r, options: { color: 'FFFFFF', breakLine: i < regs.length - 1 } });
  }
});
label(regRuns, SX + 0.08, SY + 0.6, SW - 0.1, 3.6,
  { fontSize: 12, color: 'FFFFFF', valign: 'top', extra: { fontFace: 'Courier New', lineSpacingMultiple: 0.95 } });
for (let k = 0; k < 24; k++)
  s.addShape(pres.shapes.RECTANGLE, { x: SX + 0.06 + k * 0.114, y: SY + SH - 0.28, w: 0.09, h: 0.16,
    fill: { color: k === 5 ? '2ECC71' : '666666' }, line: { color: k === 5 ? '2ECC71' : '666666' } });
label('ILI9341 240 x 320, turned 180° (USB at top).\nOnly changed values are redrawn;\nstate bar = 24 clock states.',
  0.4, 6.4, 3.3, 0.8, { fontSize: 11, color: '555555', valign: 'top' });

// Buttons
label('Buttons (port B)', 4.0, 1.3, 4.3, 0.35, { fontSize: 16, bold: true, color: '1C1C1C' });
const btns = [
  ['Run / Halt', ''], ['Step one state', 'while halted'], ['Step one instruction', 'while halted'],
  ['Speed', 'FAST, 10 Hz, 2 Hz, 1 Hz (states/s)'], ['Reset', 'PC = 0, registers cleared'],
  ['LED view', 'next view, see right'], ['spare', ''], ['spare', '']];
btns.forEach(([t, sub], i) => {
  const y = 1.8 + i * 0.56;
  const spare = t === 'spare';
  s.addText('BTN' + (i + 1), { shape: pres.shapes.OVAL, x: 4.0, y, w: 0.75, h: 0.42,
    fill: { color: spare ? 'BDC3C7' : ESP }, color: 'FFFFFF', bold: true, fontSize: 10,
    align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  label([{ text: t, options: { bold: true, color: spare ? '999999' : '1C1C1C' } },
         { text: sub ? '   ' + sub : '', options: { color: '666666', fontSize: 11 } }],
    4.9, y - 0.02, 4.0, 0.46, { fontSize: 13 });
});

// LEDs
label('LEDs (port A): BTN6 picks what they show', 9.0, 1.3, 4.0, 0.35, { fontSize: 16, bold: true, color: '1C1C1C' });
const ex = 0x0B;  // DBUS example
for (let k = 0; k < 8; k++) {
  const on = (ex >> (7 - k)) & 1;
  label('LED' + (k + 1), 9.0 + k * 0.48, 1.72, 0.46, 0.2, { fontSize: 8, color: '666666', align: 'center' });
  s.addShape(pres.shapes.OVAL, { x: 9.08 + k * 0.48, y: 1.95, w: 0.3, h: 0.3,
    fill: { color: on ? 'E74C3C' : 'F2D7D5' }, line: { color: 'C0392B', width: 1 } });
}
label('Example: DBUS = 0x0B = 0000 1011  (LED1 = bit 7)', 9.0, 2.32, 4.0, 0.25, { fontSize: 10, color: '555555', italic: true });
const vrow = (a, b) => [{ text: a, options: { bold: true, color: '1C1C1C' } }, { text: b, options: { color: '333333' } }];
s.addTable([
  vrow('DBUS', 'data bus value, in binary'),
  vrow('A, B, C, D', 'that register, in binary'),
  vrow('INST', 'opcode in the instruction register'),
  vrow('ACTIVITY', '1 reg load  2 reg select  3 LIN  4 MER\n5 MEW  6 LPC  7 SPC  8 ALU'),
  vrow('FLAGS', '1 Z  2 C  3 S  5 run  6 halt  8 clock'),
], { x: 9.0, y: 2.7, w: 4.0, colW: [1.05, 2.95], fontSize: 11, valign: 'middle',
     border: { type: 'solid', color: 'D5DDE2', pt: 0.75 }, fill: { color: 'F8F9F9' } });
label('RGB LED', 9.0, 5.05, 4.0, 0.3, { fontSize: 14, bold: true, color: '1C1C1C' });
[['2ECC71', 'running'], ['E74C3C', 'halted'], ['3498DB', 'stepping']].forEach(([c, t], i) => {
  s.addShape(pres.shapes.OVAL, { x: 9.05 + i * 1.3, y: 5.45, w: 0.26, h: 0.26, fill: { color: c }, line: { color: c } });
  label(t, 9.38 + i * 1.3, 5.43, 0.95, 0.3, { fontSize: 12, color: '333333' });
});

codeBox(['cd Master', 'pio run -e cyd -t upload      # -DTARGET_CYD, COM15'], 4.0, 6.35, 8.95, 0.62, 11);
s.addNotes('Single-step with the LEDs on DBUS or ACTIVITY is the mode for checking the emulator against the real relay boards. The serial port prints one trace line per instruction (PC, INST, mnemonic, A-D, M, XY, J, flags) and every button press. Flashing this replaces CYD_MONITOR on the CYD.');

pres.writeFile({ fileName: out }).then(f => console.log('wrote ' + f));
