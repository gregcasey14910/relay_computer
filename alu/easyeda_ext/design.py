"""ALU board Rev 2 - the whole schematic as data (single source of truth).

Used by build_eext.py (draws it in EasyEDA Pro) and check_netlist.py (checks an exported netlist against it).
Block diagram: gold_wiring (1).pptx slide 145. Physical back panel removed; I/O over the ESP-NOW virtual back panel.

Every connection is (ref, pin, net). Pins are pin NUMBERS, except LEDs, which use 'A' / 'K' (matched by pin name,
because LED symbols number their pins either way round).
"""

# ---------------------------------------------------------------- parts
# LCSC numbers: Rev 1 parts where they fit; new ones checked on lcsc.com 2026-12-20.
LIB = {
    'MCP23017':  ('C647352', 'MCP23017-E/SP'),          # DIP-28
    'HCT244':    ('C347587', 'SN74HCT244N'),            # DIP-20 (Rev 1 had SN74HC244N C2912 - wrong family)
    'LS181':     ('C561300', 'XD74LS181'),              # DIP-24 wide
    'HDR9':      ('C492408', 'PZ254V-11-09P'),          # ESP32-S3 module headers (Rev 1 H6-H9)
    'HDR4':      ('C492403', 'PZ254V-11-04P'),          # SSD1306 OLED
    'IDC10':     ('C9140',   'IDC Box 2X5 2.54MM'),     # power, Rev 1 P4
    'R0_1206':   ('C2907406', 'FRC1206P000 TS'),        # R106, ESP 5 V link, Rev 1
    'R10K':      ('C119202', 'MF1/8W-10KΩ±1% T'),
    'R2K2':      ('C119186', 'MF1/8W-2.2KΩ±1% T'),
    'R1K':       ('C119324', 'MF1/4W-1KΩ±1% T'),
    'R330':      ('C119313', 'MF1/4W-330Ω±1% T'),
    'C100N':     ('C254085', 'CC1H104MC1FD3F6C10MF'),
    'C10U':      ('C43798',  'KF106M016B05RR0VH2FP0'),  # polarised, pin 1 = +
    'LED':       ('C87271',  '333-2SURD/S530-A3'),      # 5 mm red, Rev 1 LO31-LO42
}

PARTS = []   # (ref, lib key)
CONN = []    # (ref, pin, net)


def part(ref, key, *conns):
    PARTS.append((ref, key))
    for pin, net in conns:
        CONN.append((ref, str(pin), net))


# ---------------------------------------------------------------- MCP23017 (all at VDD = 3.3 V)
# pins: GPB0-7 = 1-8, VDD 9, VSS 10, SCL 12, SDA 13, A0 15, A1 16, A2 17, /RESET 18, INTB 19, INTA 20, GPA0-7 = 21-28
def mcp(ref, a0, a1, a2, rst, gpa, gpb):
    conns = [(9, 'VDD'), (10, 'GND'), (12, 'SCL'), (13, 'SDA'), (15, a0), (16, a1), (17, a2), (18, rst)]
    conns += [(21 + i, n) for i, n in enumerate(gpa) if n]
    conns += [(1 + i, n) for i, n in enumerate(gpb) if n]
    part(ref, 'MCP23017', *conns)


B = ['B%d' % i for i in range(8)]
C = ['C%d' % i for i in range(8)]
mcp('U2', 'GND', 'GND', 'GND', 'RST_U2', B, [None] * 8)                              # 0x20: B operand out
mcp('U3', 'U3_A0', 'GND', 'GND', 'RST_U3', C, [None] * 8)                            # 0x21: C operand out
mcp('U4', 'GND', 'U4_A1', 'GND', 'RST_U4',                                           # 0x22: control
    ['S0', 'S1', 'S2', 'S3', 'M', 'CN', 'B_2_ALU_N', 'C_2_ALU_N'],
    ['B_2_ALUB_N', None, 'LED_CSR1', 'LED_CSR2', 'LED_CSR3', 'LED_CSR4', 'LED_CSR5', 'LED_CSR6'])
mcp('U5', 'U5_A0', 'U5_A1', 'GND', 'RST_U5',                                         # 0x23: reads the result
    ['FM%d' % i for i in range(8)], ['CN8M', 'AEQB', None, None, None, None, None, None])

# ---------------------------------------------------------------- 74HCT244 (5 V); same bit order as Rev 1 U20
# 1A1-1A4 (2,4,6,8) = bits 7..4 -> 1Y1-1Y4 (18,16,14,12); 2A1-2A4 (11,13,15,17) = bits 0..3 -> 2Y1-2Y4 (9,7,5,3)
def hct244(ref, a, y, oe):
    conns = [(1, oe), (19, oe), (10, 'GND'), (20, '+5V')]
    for ain, yout, bit in ((2, 18, 7), (4, 16, 6), (6, 14, 5), (8, 12, 4), (11, 9, 0), (13, 7, 1), (15, 5, 2), (17, 3, 3)):
        conns += [(ain, a[bit]), (yout, y[bit])]
    part(ref, 'HCT244', *conns)


BT = ['BT%d' % i for i in range(8)]
CT = ['CT%d' % i for i in range(8)]
hct244('U20', B, BT, 'B_2_ALU_N')     # B -> BT ('181 A inputs)
hct244('U21', C, CT, 'C_2_ALU_N')     # C -> CT ('181 B inputs)
hct244('U1', B, CT, 'B_2_ALUB_N')     # B -> CT (B onto the B side)

# ---------------------------------------------------------------- 74LS181 (5 V)
# B0 1, A0 2, S3 3, S2 4, S1 5, S0 6, Cn 7, M 8, F0 9, F1 10, F2 11, GND 12, F3 13, A=B 14, P 15, Cn+4 16, G 17,
# B3 18, A3 19, B2 20, A2 21, B1 22, A1 23, VCC 24.  P and G unused.
def ls181(ref, lo, cin, cout):
    a, b, f = BT[lo:lo + 4], CT[lo:lo + 4], ['F%d' % i for i in range(lo, lo + 4)]
    part(ref, 'LS181',
         (2, a[0]), (23, a[1]), (21, a[2]), (19, a[3]), (1, b[0]), (22, b[1]), (20, b[2]), (18, b[3]),
         (9, f[0]), (10, f[1]), (11, f[2]), (13, f[3]),
         (6, 'S0'), (5, 'S1'), (4, 'S2'), (3, 'S3'), (8, 'M'), (7, cin), (16, cout), (14, 'AEQB'),
         (12, 'GND'), (24, '+5V'))


ls181('U9', 0, 'CN', 'CARRY4')       # low nibble
ls181('U8', 4, 'CARRY4', 'CN8')      # high nibble

# ---------------------------------------------------------------- ESP32-S3 module headers, OLED, power (as Rev 1)
# H6/H7 = module position 1; H8/H9 = alternate position (H9 = H6 reversed). Unused module pins get named nets so
# both positions stay joined.
part('H7', 'HDR9', (1, 'ESP_5V'), (2, 'GND'), (3, 'VDD'), (4, 'ESP_IO4'), (5, 'ESP_IO5'), (6, 'ESP_IO6'),
     (7, 'ESP_IO7'), (8, 'SCL'), (9, 'SDA'))
part('H8', 'HDR9', (1, '+5V'), (2, 'GND'), (3, 'VDD'), (4, 'ESP_IO4'), (5, 'ESP_IO5'), (6, 'ESP_IO6'),
     (7, 'ESP_IO7'), (8, 'SCL'), (9, 'SDA'))
part('H6', 'HDR9', *[(p, 'ESP_H6_%d' % p) for p in range(1, 10)])
part('H9', 'HDR9', *[(p, 'ESP_H6_%d' % (10 - p)) for p in range(1, 10)])
part('CON1', 'HDR4', (1, 'GND'), (2, 'VDD'), (3, 'SCL'), (4, 'SDA'))
part('P4', 'IDC10', *[(p, '+5V') for p in (1, 2, 3, 4)], *[(p, 'GND') for p in (5, 6, 7, 8, 9, 10)])
part('R106', 'R0_1206', (1, 'ESP_5V'), (2, '+5V'))

# ---------------------------------------------------------------- resistors
n = 1
def res(key, a, b):
    global n
    part('R%d' % n, key, (1, a), (2, b))
    n += 1


for i in range(8): res('R1K', 'F%d' % i, 'FM%d' % i)          # R1-R8   1k series, '181 F -> U5 (LS high can exceed 3.3 V)
res('R1K', 'CN8', 'CN8M')                                      # R9      1k series, Cn+4 -> U5
for i in range(8): res('R2K2', 'BT%d' % i, '+5V')             # R10-R17 pull-ups: tri-stated BT reads FF
for i in range(8): res('R2K2', 'CT%d' % i, '+5V')             # R18-R25 pull-ups on CT
for i in range(8): res('R1K', 'LKB%d' % i, 'GND')             # R26-R33 BT LED resistors (~3 mA)
for i in range(8): res('R1K', 'LKC%d' % i, 'GND')             # R34-R41 CT LED resistors
for i in range(1, 7): res('R330', 'LKS%d' % i, 'GND')         # R42-R47 CSR/TBD LED resistors (3.3 V drive)
for oe in ('B_2_ALU_N', 'C_2_ALU_N', 'B_2_ALUB_N'):
    res('R10K', oe, 'VDD')                                     # R48-R50 '244s off until the MCP drives the enables
res('R10K', 'AEQB', 'VDD')                                     # R51     A=B is open collector
for u in ('U2', 'U3', 'U4', 'U5'): res('R10K', 'RST_' + u, 'VDD')   # R52-R55 /RESET pull-ups
for a in ('U3_A0', 'U4_A1', 'U5_A0', 'U5_A1'): res('R10K', a, 'VDD')  # R56-R59 address straps

# ---------------------------------------------------------------- LEDs (front panel, individual 5 mm, as Rev 1)
for i in range(8): part('LED%d' % (i + 1), 'LED', ('A', 'BT%d' % i), ('K', 'LKB%d' % i))
for i in range(8): part('LED%d' % (i + 9), 'LED', ('A', 'CT%d' % i), ('K', 'LKC%d' % i))
for i in range(1, 7): part('LED%d' % (i + 16), 'LED', ('A', 'LED_CSR%d' % i), ('K', 'LKS%d' % i))

# ---------------------------------------------------------------- capacitors
part('C1', 'C10U', (1, '+5V'), (2, 'GND'))
part('C2', 'C10U', (1, 'VDD'), (2, 'GND'))
for k, u in enumerate(('U2', 'U3', 'U4', 'U5')): part('C%d' % (3 + k), 'C100N', (1, 'VDD'), (2, 'GND'))
for k, u in enumerate(('U20', 'U21', 'U1', 'U9', 'U8')): part('C%d' % (7 + k), 'C100N', (1, '+5V'), (2, 'GND'))

POWER = {'+5V', 'VDD'}
GROUND = {'GND'}

# ---------------------------------------------------------------- schematic placement (units of 10 mil, Y up)
def layout():
    pos = {}
    for i, r in enumerate(('U2', 'U3', 'U4', 'U5')): pos[r] = (800 + i * 800, 3600, 0)
    for i, r in enumerate(('U20', 'U21', 'U1', 'U9', 'U8')): pos[r] = (800 + i * 800, 2550, 0)
    for i, r in enumerate(('H6', 'H7', 'H8', 'H9', 'CON1', 'P4', 'R106', 'C1', 'C2')): pos[r] = (800 + i * 450, 1700, 0)
    passives = [p for p, k in PARTS if p not in pos]
    for i, r in enumerate(passives):
        pos[r] = (500 + (i % 20) * 200, 1150 - (i // 20) * 350, 90)
    return pos


POS = layout()

# ---------------------------------------------------------------- PCB placement plan (P1), mil, from the board's top edge
# Board 5.00 in wide; the top edge is the FRONT (LED row). Rows run front to back; a row wider than the board wraps.
# '|' = a wider gap between groups ('sep', default 2 x PCB_GAP).
# 'under': each part is centred on the x of its partner in an earlier row (LED resistor / pull-up under its LED).
# ORIENT per footprint: dip = long axis horizontal, pin 1 lower-left (user rule); vert = pads in a vertical line, pin 1 at the top;
# horiz = pads in a horizontal line, pin 1 at the left.
PCB_WIDTH = 5000
PCB_MARGIN = 100           # board edge to the first part, all sides
PCB_ROW_GAP = 100
PCB_GAP = 40               # between parts in a row
ORIENT = {'MCP23017': 'dip', 'HCT244': 'dip', 'LS181': 'dip', 'IDC10': 'dip', 'HDR9': 'vert', 'HDR4': 'horiz',
          'R0_1206': 'horiz', 'R10K': 'vert', 'R2K2': 'vert', 'R1K': 'vert', 'R330': 'vert',
          'C100N': 'vert', 'C10U': 'vert', 'LED': 'horiz'}
MIN_BOX = {'LED': (200, 200), 'C10U': (210, 210), 'IDC10': (800, 360)}   # body bigger than its pads (mil, w x h)
_bt = ['LED%d' % (8 - i) for i in range(8)]          # BT7 .. BT0 left to right
_ct = ['LED%d' % (16 - i) for i in range(8)]         # CT7 .. CT0
_cs = ['LED%d' % (17 + i) for i in range(6)]         # CSR1 .. CSR6
PCB_ROWS = [
    {'name': 'front LEDs', 'parts': _bt + ['|'] + _ct + ['|'] + _cs, 'gap': 10, 'sep': 40},
    {'name': 'LED resistors', 'under': {**{'R%d' % (26 + i): 'LED%d' % (i + 1) for i in range(8)},
                                        **{'R%d' % (34 + i): 'LED%d' % (i + 9) for i in range(8)},
                                        **{'R%d' % (42 + i): 'LED%d' % (i + 17) for i in range(6)}}},
    {'name': 'BT/CT pull-ups', 'under': {**{'R%d' % (10 + i): 'LED%d' % (i + 1) for i in range(8)},
                                         **{'R%d' % (18 + i): 'LED%d' % (i + 9) for i in range(8)}}},
    {'name': "'244s", 'parts': ['C7', 'U20', '|', 'C8', 'U21', '|', 'C9', 'U1']},
    {'name': "'181s + F series", 'parts': ['C10', 'U9', '|', 'C11', 'U8', '|'] + ['R%d' % i for i in range(1, 10)]},
    {'name': 'MCP B, C + enable pull-ups', 'parts': ['C3', 'U2', '|', 'C4', 'U3', '|', 'R48', 'R49', 'R50', 'R51']},
    {'name': 'MCP control, F + reset/address', 'parts': ['C5', 'U4', '|', 'C6', 'U5', '|'] + ['R%d' % i for i in range(52, 60)]},
    {'name': 'back: ESP32 module, OLED, power', 'parts': ['H6', 'H7', '|', 'H8', 'H9', '|', 'CON1', '|', 'P4', '|', 'R106', 'C1', 'C2']},
]
_placed = [r for row in PCB_ROWS for r in list(row.get('parts', [])) + list(row.get('under', {})) if r != '|']
assert sorted(_placed) == sorted(r for r, k in PARTS), 'PCB_ROWS must hold every part exactly once: ' + \
    str(set(r for r, k in PARTS) ^ set(_placed))

if __name__ == '__main__':
    nets = {}
    for r, p, net in CONN: nets.setdefault(net, []).append(r + '-' + p)
    print(len(PARTS), 'parts,', len(CONN), 'pin connections,', len(nets), 'nets')
    for net, pins in sorted(nets.items()):
        if len(pins) < 2: print('  single-pin net:', net, pins)
