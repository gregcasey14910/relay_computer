import sys, openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
src, out = sys.argv[1], sys.argv[2]
bom = [r for r in list(openpyxl.load_workbook(src, data_only=True).active.iter_rows(values_only=True))[1:] if r[0]]

# BOM comment -> group, LCSC #, LCSC est $, pack, DigiKey MPN to search, DigiKey est $, notes
INFO = {
 '0Ω':     ('Power', '', 0.02, 1, 'Yageo ZOR-25-B-52-0R', 0.10, 'R106: joins USB 5V to +5V. Fit or DNP? (VDD now = VCC)'),
 '1kΩ':    ('DTL', '', 0.01, 1, 'Yageo MFR-25FBF52-1K', 0.023, 'R2 per gate'),
 '1N4148': ('DTL', 'C402212', 0.01, 1, 'onsemi 1N4148TR', 0.025, '3 per gate'),
 '1x4x2.54-Pin-Header-M-TH-V': ('Connectors', '', 0.05, 1, 'Sullins PPTC041LFBN-RC (1x4 female)', 0.55, 'CON1 OLED: name says 2.54 male, footprint is P2.50 female - fix footprint; want 2.54 female socket'),
 '2N2222A': ('DTL', 'C118536', 0.04, 1, 'onsemi PN2222ABU', 0.06, 'JLC stock 0. PN2222A is the DigiKey equivalent - CHECK the TO-92 pin order (E-B-C) against the footprint'),
 '2.54-2*8P针': ('Connectors', 'C68234', 0.08, 1, 'Sullins PRPC008DAAN-RC (2x8 male)', 0.40, 'Logic analyser headers LA1-LA8'),
 '10kΩ':   ('DTL', 'C119347', 0.01, 1, 'Yageo MFR-25FBF52-10K', 0.023, '65 R1 per gate + R97-R102 pull-ups'),
 '10uF':   ('Power', '', 0.03, 1, 'Panasonic ECA-1EM100 (10 uF 25 V 5x11)', 0.15, 'C7 +5V, C8 VCC electrolytic'),
 '100nF':  ('Logic', '', 0.03, 1, 'KEMET C320C104K5R5TA (5.08 mm)', 0.20, 'C3-C6 MCP/ESP32, C11-C16 HC chips'),
 '204-10SURD/S530-A3-L': ('LEDs', 'C99771', 0.03, 1, 'Everlight 204-10SURD/S530-A3', 0.12, 'Everlight 3 mm red'),
 '470Ω':   ('LEDs', 'C119317', 0.01, 1, 'Yageo MFR-25FBF52-470R', 0.03, 'LED resistors'),
 'capacitor ceramic radial': ('Power', '', 0.05, 1, 'TDK FG24X5R1E106KRT06 (10 uF radial)', 0.50, 'C1/C2: BOM has no value or part - should be 10 uF TH. Fix in schematic'),
 'CD74HC74E':  ('Logic', '', 0.60, 1, 'TI CD74HC74E', 0.60, 'JLC stock 0'),
 'CD74HC157E': ('Logic', '', 0.60, 1, 'TI CD74HC157E', 0.65, 'JLC stock 0'),
 'ESP32C3-SUPERMINI': ('Module', '', 3.50, 1, 'NOT at DigiKey - Amazon/AliExpress', 4.00, 'Generic module: same source either way'),
 'Header-2.54_1x8': ('Connectors', '', 0.08, 1, 'Sullins PPTC081LFBN-RC (1x8 female)', 0.80, 'H5'),
 'LD1117AV33':    ('Power', '', 0.45, 1, 'ST LD1117AV33', 0.80, 'JLC stock 0. ~0.4 W at 250 mA, no heatsink'),
 'MCP23017-E/SP': ('Logic', 'C647352', 1.50, 1, 'Microchip MCP23017-E/SP', 1.80, 'JLC stock only 85'),
 'Power':         ('Connectors', '', 0.10, 1, 'On Shore 302-S101 (2x5 box header)', 0.40, 'P4 IDC box 2x5'),
}
ALI = {
 '0Ω': ('Y', 100, 1.00), '1kΩ': ('Y', 100, 1.00), '10kΩ': ('Y', 100, 1.00), '470Ω': ('Y', 100, 1.00),
 '1N4148': ('Y', 100, 1.20), '2N2222A': ('Y', 100, 2.00), '100nF': ('Y', 50, 1.50), '10uF': ('Y', 50, 1.50),
 'capacitor ceramic radial': ('Some', 20, 2.00), 'CD74HC74E': ('Y', 10, 3.00), 'CD74HC157E': ('Y', 10, 3.50),
 'MCP23017-E/SP': ('Y', 5, 4.00), 'LD1117AV33': ('Y', 10, 2.50), '204-10SURD/S530-A3-L': ('Y', 100, 1.50),
 '1x4x2.54-Pin-Header-M-TH-V': ('Y', 20, 1.00), '2.54-2*8P针': ('Y', 20, 2.00), 'Header-2.54_1x8': ('Y', 20, 1.50),
 'Power': ('Y', 20, 1.50), 'ESP32C3-SUPERMINI': ('Y', 1, 2.50),
 'OLED 0.96" I2C': ('Y', 1, 2.00), 'DIP-28 socket': ('Y', 10, 1.50), 'DIP-16 socket': ('Y', 20, 1.20), 'DIP-14 socket': ('Y', 20, 1.00), '1x8 female header': ('Y', 20, 1.50),
}
ALINOTE = {'CD74HC74E': 'Ali: often 74HC74 from other makers, some fakes - buy from a store with reviews',
           'CD74HC157E': 'Ali: often 74HC157 from other makers, some fakes', '204-10SURD/S530-A3-L': 'Ali: generic 3 mm red, not Everlight - brightness may differ',
           'capacitor ceramic radial': 'Ali: 10 uF radial ceramic less common - 10 uF electrolytic is easy', '2.54-2*8P针': 'Ali: or cut 2x40 break-away strips',
           '2N2222A': 'Ali: check pin order (E-B-C) - Ali lots vary'}
EXTRAS = [  # group, value, description, qty/board, include, LCSC $, pack, DigiKey MPN, DigiKey $, notes
 ('Extras', 'OLED 0.96" I2C', 'OLED1 module (not in BOM)', 1, 'Y', 3.00, 1, 'Amazon generic (Adafruit 326 at DigiKey ~ $17.50)', 4.00, 'Not in the EasyEDA BOM'),
 ('Extras', 'DIP-28 socket', 'Socket for U2-U4 MCP23017', 3, 'Y', 0.20, 1, 'On Shore ED28DT', 0.50, 'Optional - N to solder direct'),
 ('Extras', 'DIP-16 socket', 'Socket for U11-U12 CD74HC157E', 2, 'Y', 0.12, 1, 'On Shore ED16DT', 0.25, 'Optional'),
 ('Extras', 'DIP-14 socket', 'Socket for U13-U16 CD74HC74E', 4, 'Y', 0.10, 1, 'On Shore ED14DT', 0.22, 'Optional'),
 ('Extras', '1x8 female header', 'Sockets for the ESP32 SuperMini', 2, 'N', 0.08, 1, 'Sullins PPTC081LFBN-RC', 0.80, 'Optional - lets the module unplug'),
]

F = 'Arial'; fnt = lambda **k: Font(name=F, **k)
BLUE = fnt(color='0000FF'); BOLD = fnt(bold=True); NORM = fnt(); HDR = fnt(bold=True, color='FFFFFF'); GREY = fnt(italic=True, color='808080')
YEL = PatternFill('solid', fgColor='FFFF00'); HFILL = PatternFill('solid', fgColor='305496'); GFILL = PatternFill('solid', fgColor='D9E1F2')
thin = Side(style='thin', color='BFBFBF'); BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
MONEY = '$#,##0.00;($#,##0.00);-'

wb = openpyxl.Workbook(); S = wb.active; S.title = 'Summary'; O = wb.create_sheet('Order')

# ---------------- Order ----------------
O['A1'] = 'Order list'; O['A1'].font = fnt(bold=True, size=13)
O['C1'] = '="Boards: "&Summary!B5&"   Overage: "&TEXT(Summary!B6,"0%")&"   Min spares: "&Summary!B7'; O['C1'].font = fnt(color='008000')
O['A2'] = 'Yellow = input. Qty/board for BOM lines is counted from the designators. All prices are estimates until Price source says otherwise.'; O['A2'].font = GREY
H = ['Line', 'Group', 'Value', 'Device / description', 'LCSC #', 'Footprint', 'Designators', 'Qty/board', 'Include', 'Need', 'Min order', 'JLC stock', 'Spare', 'Pack',
     'Order qty', 'LCSC unit ($)', 'LCSC ext. ($)', 'DigiKey part (MPN to search)', 'DigiKey unit ($)', 'DigiKey ext. ($)', 'Price source',
     'On AliExpress?', 'Ali lot size', 'Ali lot ($)', 'Ali ext. ($)', 'Notes']
for j, h in enumerate(H, 1):
    c = O.cell(4, j, h); c.font = HDR; c.fill = HFILL; c.alignment = Alignment(wrap_text=True, vertical='center'); c.border = BOX
O.row_dimensions[4].height = 30
dv = DataValidation(type='list', formula1='"Y,N"', allow_blank=False); O.add_data_validation(dv)
r = 5
def put(vals, inputs):
    global r
    R = r
    for j, v in enumerate(vals, 1):
        c = O.cell(R, j, v); c.border = BOX; c.font = BLUE if j in inputs else NORM
        if j in inputs: c.fill = YEL
    f = {10: f'=IF(I{R}="Y",H{R}*Summary!$B$5,0)',
         11: f'=IF(J{R}=0,0,MAX(ROUNDUP(J{R}*(1+Summary!$B$6),0),J{R}+Summary!$B$7))',
         13: f'=O{R}-J{R}',
         15: f'=IF(K{R}=0,0,CEILING(K{R},MAX(1,N{R})))',
         17: f'=O{R}*P{R}',
         20: f'=O{R}*S{R}',
         25: f'=IF(OR(O{R}=0,V{R}="N",W{R}="",W{R}=0),0,CEILING(O{R}/W{R},1)*X{R})'}
    for j, v in f.items(): c = O.cell(R, j, v); c.font = NORM; c.border = BOX
    for j in (16, 19): O.cell(R, j).number_format = '$#,##0.000'
    for j in (17, 20, 25): O.cell(R, j).number_format = MONEY
    O.cell(R, 24).number_format = '$#,##0.00'
    dv.add(O.cell(R, 9)); r += 1
order = ['DTL', 'Logic', 'Power', 'LEDs', 'Connectors', 'Module']
lines = []
for comment, fp, des, _, jlc, dev in bom:
    g, lcsc, lp, pack, dk, dp, note = INFO.get(comment, ('Other', '', None, 1, '', None, 'Not recognised - check'))
    lines.append((order.index(g) if g in order else 9, g, comment, dev, lcsc, fp, des, jlc, pack, lp, dk, dp, note))
lines.sort(key=lambda x: (x[0], x[2]))
n = 1
for _, g, comment, dev, lcsc, fp, des, jlc, pack, lp, dk, dp, note in lines:
    R = r; av, lot, lotp = ALI.get(comment, ('?', None, None))
    inc = 'N' if comment == 'MCP23017-E/SP' else 'Y'
    if inc == 'N': note = 'ALREADY HAVE - not ordered (set Include to Y to add). ' + note
    if comment in ALINOTE: note += '. ' + ALINOTE[comment]
    put([n, g, comment, dev, lcsc, fp, des, f'=IF(G{R}="",0,LEN(G{R})-LEN(SUBSTITUTE(G{R},",",""))+1)', inc, None, None,
         int(jlc) if str(jlc).strip().isdigit() else '?', None, pack, None, lp, None, dk, dp, None, 'Estimate - verify', av, lot, lotp, None, note], inputs=(5, 9, 14, 16, 18, 19, 21, 22, 23, 24))
    n += 1
for g, val, desc, q, inc, lp, pack, dk, dp, note in EXTRAS:
    av, lot, lotp = ALI.get(val, ('?', None, None))
    put([n, g, val, desc, '', '', '', q, inc, None, None, '', None, pack, None, lp, None, dk, dp, None, 'Estimate - verify', av, lot, lotp, None, note], inputs=(5, 8, 9, 14, 16, 18, 19, 21, 22, 23, 24))
    n += 1
last = r - 1; r += 1
O.cell(r, 15, 'Totals').font = BOLD
for j, col in ((17, 'Q'), (20, 'T'), (25, 'Y')):
    col = 'Y' if False else col
    c = O.cell(r, j, f'=SUM({openpyxl.utils.get_column_letter(j)}5:{openpyxl.utils.get_column_letter(j)}{last})'); c.font = BOLD; c.number_format = MONEY
for col, w in zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', [5, 11, 18, 26, 10, 20, 30, 9, 8, 7, 9, 9, 7, 6, 9, 10, 11, 34, 10, 11, 16, 10, 8, 9, 10, 70]):
    O.column_dimensions[col].width = w
O.freeze_panes = 'D5'
RQ, RT, RA, RI, RU = f'Order!$Q$5:$Q${last}', f'Order!$T$5:$T${last}', f'Order!$A$5:$A${last}', f'Order!$I$5:$I${last}', f'Order!$U$5:$U${last}'
RY = f'Order!$Y$5:$Y${last}'

# ---------------- Summary ----------------
S['A1'] = 'DTL_REG16 - parts costing and ordering (PCB not included)'; S['A1'].font = fnt(bold=True, size=14)
S['A2'] = 'Source BOM: exports/BOM_Board1_PCB1_2026-12-15.xlsx (EasyEDA)'; S['A2'].font = GREY
def row(rr, lab, b=None, c=None, note=None, inp=(), fmt=None, bold=False, d=None):
    S.cell(rr, 1, lab).font = BOLD if bold else NORM
    for col, v in ((2, b), (3, c), (4, d)):
        if v is None: continue
        cell = S.cell(rr, col, v)
        cell.font = BLUE if col in inp else (BOLD if bold else NORM)
        if col in inp: cell.fill = YEL
        if fmt: cell.number_format = fmt
    if note: S.cell(rr, 5, note).font = GREY
def band(rr, lab, b='', c='', d=''):
    for col, v in enumerate((lab, b, c, d, ''), 1): x = S.cell(rr, col, v); x.font = BOLD; x.fill = GFILL
band(4, 'Settings')
row(5, 'Boards to build', 2, note='From you: 2 boards', inp=(2,), fmt='0')
row(6, 'Overage', 0.10, note='From you: at least 10% extra', inp=(2,), fmt='0.0%')
row(7, 'Minimum spares per line', 1, note='Assumption: at least 1 spare even when 10% rounds to 0', inp=(2,), fmt='0')
band(9, 'Cheapest shipping (estimates)', 'LCSC route', 'DigiKey route', 'AliExpress route')
row(10, 'Cheapest method', 'Global Standard (China post-type)', 'Ground (USPS/UPS)', inp=(2, 3, 4), d='AliExpress Choice / standard')
row(11, 'Shipping cost ($)', 10, 6.99, 'LCSC: ~2-3 weeks. DigiKey: Ground (older third-party figure). Ali: Choice is free per store over ~$10; several stores = some small fees - ~2-3 weeks', inp=(2, 3, 4), fmt=MONEY, d=0)
row(12, 'Free shipping at or above ($)', '', 100, 'DigiKey: their help page says $50, guides say $100 - check in the cart. LCSC/Ali: none assumed', inp=(3,), fmt=MONEY)
row(13, 'Import duty / tariff (% of parts)', 0, 0, 'US duties on China-origin parts can apply to LCSC and AliExpress (often added at checkout); DigiKey prices usually include them. Set your own %', inp=(2, 3, 4), fmt='0.0%', d=0)
band(15, 'Totals (MCP23017 excluded - already have)', 'LCSC route', 'DigiKey route', 'AliExpress route')
row(16, 'Parts ($)', f'=SUMIFS({RQ},{RA},">0")', f'=SUMIFS({RT},{RA},">0")', fmt=MONEY, d=f'=SUMIFS({RY},{RA},">0")')
row(17, 'Duty / tariff ($)', '=B16*B13', '=C16*C13', fmt=MONEY, d='=D16*D13')
row(18, 'Shipping ($)', '=IF(AND(ISNUMBER(B12),B12>0,B16>=B12),0,B11)', '=IF(AND(ISNUMBER(C12),C12>0,C16>=C12),0,C11)', 'Free once the parts total reaches the threshold', fmt=MONEY, d='=IF(AND(ISNUMBER(D12),D12>0,D16>=D12),0,D11)')
row(19, 'Order total ($)', '=B16+B17+B18', '=C16+C17+C18', fmt=MONEY, bold=True, d='=D16+D17+D18')
row(20, 'Parts cost per board ($)', '=IF($B$5>0,B19/$B$5,0)', '=IF($B$5>0,C19/$B$5,0)', 'Order total / boards (spares included). Ali buys whole lots, so it carries extra spares', fmt=MONEY, bold=True, d='=IF($B$5>0,D19/$B$5,0)')
row(21, 'Versus LCSC ($)', None, '=C19-B19', 'Positive = costs more than LCSC', fmt=MONEY, d='=D19-B19')
band(23, 'Checks')
row(24, 'BOM parts placed per board', f'=SUMIFS(Order!$H$5:$H${last},Order!$B$5:$B${last},"<>Extras",{RI},"Y")', fmt='0')
row(25, 'Lines priced by estimate', f'=COUNTIFS({RI},"Y",{RU},"Estimate*")', note='Replace with real quotes, then change Price source', fmt='0')
S['A27'] = 'How to use'; S['A27'].font = BOLD
for i, t in enumerate([
  'Yellow cells with blue text are inputs. Everything else is a formula.',
  'Order sheet: LCSC unit (col P) and DigiKey unit (col S) are rough estimates at the order quantity - replace them with quotes.',
  'Include (col I): Y / N. Pack (col N): supplier order multiple (e.g. 10 or 100 for cut tape).',
  'Order qty = Need x (1 + Overage), rounded up, at least Need + Minimum spares, rounded up to the Pack.',
  'DigiKey column gives a manufacturer part number to search on digikey.com; the ESP32 SuperMini and the OLED are not DigiKey parts.',
  'AliExpress: parts come in lots - Ali ext. = whole lots needed x lot price. Logic ICs there can be relabelled/fake: prefer stores with many reviews.',
  'MCP23017 Include = N: you already have them. Set it to Y to price them again.']):
    S.cell(28 + i, 1, t).font = NORM
for col, w in zip('ABCDE', [40, 30, 20, 26, 100]): S.column_dimensions[col].width = w
wb.save(out); print('lines', last - 4)
