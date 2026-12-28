"""MiniZed_Adapter (slot 5, J register card) - the whole board as data (single source of truth).

Used by build_eext.py (EasyEDA Pro extension: draws the schematic, places the PCB) and check_netlist.py.
Circuit: FPGA/j_card/j_card.py (the vector board version, checked there). Layout: SOT deck slide D5.10.
Every connection is (ref, pin NUMBER, net); LEDs use 'A' / 'K', matched by pin name.
"""
LIB = {   # key: (LCSC, maker's part number)
    'IDC10':  ('C9140',   'IDC Box 2X5 2.54MM'),        # P4-P7, right-angle, shrouded (same LCSC part as the relay and ALU boards)
    'SOCK12': ('C541855', 'PM254V-12-12-H85'),          # PMOD1/2: 2x6 socket for the right-angle headers (OPEN, user will decide later)
    'HDR6':   ('C492405', 'PZ254V-11-06P'),
    'HDR4':   ('C492403', 'PZ254V-11-04P'),
    'HDR2':   ('C492401', 'PZ254V-11-02P'),
    'R470':   ('C119317', 'MF1/4W-470Ω±1% T'),
    'R100':   ('C119304', 'MF1/4W-100Ω±1% T'),
    'C100N':  ('C254085', 'CC1H104MC1FD3F6C10MF'),
    'C470U':  ('C43326',  'KM477M010E11RR0VH2FP0'),     # 470 uF 10 V, 6.3 x 11 mm, pin 1 = +
    'LED_R':  ('C87271',  '333-2SURD/S530-A3'),         # 5 mm red, as the ALU board
    'LED_Y':  ('C124645', '333-2UYD/S530-A3'),          # amber: 589 nm, 2.0 V
    'LED_G':  ('C88163',  '333-2SYGD/S530-E2'),         # green 573 nm, 2.0 V, so 470 ohm is right
    'LED_B':  ('C282146', '333-2SUBC/S400-A4'),         # blue, about 3 V, so 100 ohm
    'LED_W':  ('C99695',  '333-2UTC/S400-A6'),          # white, about 3 V, so 100 ohm
}
PARTS, CONN = [], []


def part(ref, key, *conns):
    PARTS.append((ref, key))
    for pin, net in conns: CONN.append((ref, str(pin), net))


# ---------------------------------------------------------------- power
# READ THIS BEFORE CHANGING P4-P7. On the relay board (user's CAD, 2026-12-27), shroud pointing away from the board, seen from
# above, +5 V is on the RIGHT two columns. The C9140 library footprint numbers its pins the other way round: pin 1 is on the
# LEFT. The cable only cares about the place in the shroud, so here +5 V sits on footprint pins 7-10 and GND on 1-6.
# (Relay board symbol: pins 1-4 = +5 V. Same places, different numbers.)
for r in ('P4', 'P5', 'P6', 'P7'): part(r, 'IDC10', *[(p, 'GND') for p in range(1, 7)], *[(p, '+5V') for p in range(7, 11)])
part('C1', 'C470U', (1, '+5V'), (2, 'GND'))
part('C2', 'C100N', (1, '+5V'), (2, 'GND'))

# ---------------------------------------------------------------- MiniZed
# PMOD pins 1-4, 7-10 are signals; 5, 11 GND and 6, 12 3.3 V stay open, as on the vector board version.
# A right-angle header in the PMOD socket: its top row (PMOD 1-6) comes down in the row further from the MiniZed (north = even
# socket pins), the bottom row (7-12) in the nearer one (odd). PMOD pin 1 is at the west end. TO CONFIRM on the real parts.
def pmod(n): return 2 * n if n <= 6 else 2 * (n - 6) - 1


SIG = (1, 2, 3, 4, 7, 8, 9, 10)
part('PMOD1', 'SOCK12', *[(pmod(p), 'J%d' % (15 - i)) for i, p in enumerate(SIG)])
part('PMOD2', 'SOCK12', *[(pmod(p), 'J%d' % (7 - i)) for i, p in enumerate(SIG)])
part('H3', 'HDR6', *[(i + 1, n) for i, n in enumerate(('LJ1', 'LJ2', 'SEJ', 'RADIO', 'LINUX', 'ERROR'))])   # to JX3 pins 1-6
part('H4', 'HDR4', (1, 'GND'), (2, 'GND'), (3, '+5V'), (4, '3V3'))                                          # to JX1 pins 2-5
part('H5', 'HDR4', (1, 'GND'), (2, '3V3'), (3, 'SCL'), (4, 'SDA'))                                          # SSD1306, order as CON1 on the ALU board
part('H6', 'HDR2', (1, 'SDA'), (2, 'SCL'))                                                                  # to JX3 pins 9, 10

# ---------------------------------------------------------------- LEDs: pin - resistor - LED - GND
# (name, LED key, LED centre X in mm as in j_card.py, row). Row 1 is nearest the front edge; row 3 LEDs go in from the BOTTOM.
CX = [39.15 + 6.35 * i for i in range(8)]
LEDS = [('LJ1', 'LED_Y', 26.5, 2), ('SEJ', 'LED_G', 26.5, 1), ('LINUX', 'LED_W', 26.5, 3),
        ('LJ2', 'LED_Y', 32.9, 2), ('RADIO', 'LED_B', 32.9, 1), ('ERROR', 'LED_R', 32.9, 3)]
for i in range(8): LEDS += [('J%d' % (15 - i), 'LED_R', CX[i], 2), ('J%d' % (7 - i), 'LED_R', CX[i], 1)]
for n, (net, key, cx, row) in enumerate(LEDS, 1):
    part('R%d' % n, 'R100' if key in ('LED_B', 'LED_W') else 'R470', (1, net), (2, net + '_A'))
    part('LED%d' % n, key, ('A', net + '_A'), ('K', 'GND'))

POWER, GROUND = {'+5V', '3V3'}, {'GND'}

# ---------------------------------------------------------------- schematic: rows top to bottom, order left to right
def layout():
    pos = {}
    for y, row in enumerate((['P4', 'P5', 'P6', 'P7', 'C1', 'C2'], ['PMOD1', 'PMOD2', 'H3', 'H4', 'H5', 'H6'],
                             [r for n in range(1, 23) for r in ('R%d' % n, 'LED%d' % n)])):
        for x, r in enumerate(row): pos[r] = (x * 300, -y * 600, 0)
    return pos


POS = layout()

# ---------------------------------------------------------------- PCB: mm, X from the west edge, Y from the front (south) edge
# j_card.py coordinates: X0 = -5.3 is the west edge, D0 = 0.6 the front edge.
W = H = 101.6
XY = lambda x, d: (round(x + 5.3, 3), round(d - 0.6, 3))
P = 2.54
TARGET = {}      # ref -> {pad number or 'A' / 'K' or net: (x, y)}
SILK = []        # (text, x, y, size mil, rotation) on the top silkscreen, centred


def pads(ref, d): TARGET[ref] = {str(k): v for k, v in d.items()}


for i, r in enumerate(('P4', 'P5', 'P6', 'P7')):              # shroud north; outer pin row 1.5 mm from the north edge
    cx, yo = W - 11.0 - 21.0 * i, H - 1.5
    pads(r, {2 * j + 1 + q: (cx - 2 * P + j * P, yo - P + q * P) for j in range(5) for q in (0, 1)})
    SILK.append(('GND   %s %s   +5V' % (r, 'OUT' if i else 'IN'), cx, yo - 11.9, 40, 0))    # clear of the PMOD sockets and the MiniZed
# MiniZed from Figure 18 of Avnet's Hardware User Guide v1.0 (mils), turned so that the PMOD edge is north: 2800 x 3000, PMOD edge at D 87,
# west edge at -9. MZ(x, down) = mils from the west edge and down from the PMOD edge.
MZ = lambda x, down: XY(-9 + x * .0254, 87 - down * .0254)
for r, x in (('PMOD1', -9 + (2800 - 1890 + 250) * .0254), ('PMOD2', -9 + (2800 - 990 + 250) * .0254)):   # pin 1 is the west pin; rows 5.0 and 7.5 mm behind the MiniZed edge; OPEN
    x0, y0 = XY(x, 92.0)
    pads(r, {2 * j + 1 + q: (x0 - 2.5 * P + j * P, y0 + q * P) for j in range(6) for q in (0, 1)})
def col(ref, n, x, dc):                                        # vertical header, pin 1 at the north end
    x0, y0 = XY(x, dc); pads(ref, {i + 1: (x0, y0 + ((n - 1) / 2 - i) * P) for i in range(n)})
col('H3', 6, 67, 66); col('H6', 2, 67, 80); col('H4', 4, 67, 33); col('H5', 4, 91, 34)
TARGET['H5'] = {str(5 - int(k)): v for k, v in TARGET['H5'].items()}     # turned 180: pin 1 (GND) at the south end, as on the other boards
for r, names, x, dc in (('H3', 'JX3 1-6', 67, 66), ('H6', 'JX3 9-10', 67, 80), ('H4', 'JX1 2-5', 67, 33), ('H5', 'OLED', 91, 34)):
    x0, y0 = XY(x, dc); SILK.append((names, x0 + 3.2, y0, 40, 90))
x0, y0 = XY(88.5, 82); pads('C1', {1: (x0 + 1.25, y0), 2: (x0 - 1.25, y0)}); SILK.append(('+', x0 + 4.6, y0, 60, 0))
x0, y0 = XY(74, 33); pads('C2', {1: (x0, y0 + 2.5), 2: (x0, y0 - 2.5)})
RX0, RP = 39.15 - 1.5875 - 6 * 3.175, 3.175                     # 22 resistors in one row behind the LEDs, 3.175 mm apart
ry = lambda s: XY(0, 17.9 + s * 5.25)[1]        # 17.9: clear of MiniZed hole D
for n, (net, key, cx, row) in enumerate(LEDS, 1):
    x, y = XY(cx, 5 + P * (row - 1)); pads('LED%d' % n, {'K': (x - P / 2, y), 'A': (x + P / 2, y)})
    rx = XY(RX0 + RP * (n - 1), 0)[0]; pads('R%d' % n, {1: (rx, ry(1)), 2: (rx, ry(-1))})
    SILK.append((net, rx + {'J12': -.9, 'J4': .9}.get(net, 0), ry(1) + (2.3 if len(net) < 4 else 3.4), 36, 90))
HOLES = [('bracket A', *XY(0, 5), 1.7), ('bracket B', *XY(89.92, 18.2), 1.7),   # radius mm
         ('MiniZed D', *MZ(2650, 2350), 1.7), ('MiniZed E', *MZ(2650, 1250), 1.7), ('MiniZed F', *MZ(650, 650), 1.7)]
SILK += [('MiniZed_Adapter  slot 5 (J)', 82, 49, 60, 90), ('LINUX and ERROR LEDs go in from the bottom', 34, 33.5, 40, 0)]
SILK.append(('ALL LEDs: + (long lead) = RIGHT hole', 62, 1.9, 40, 0))      # the LED outlines are taken off by M10
# body boxes that are bigger than the pads, relative to the pad centre (mm: west, east, south, north)
BODY = {'IDC10': (-10.25, 10.25, -2.3, 12.4), 'SOCK12': (-7.9, 7.9, -2.6, 2.6), 'C470U': (-3.2, 3.2, -3.2, 3.2),
        'C100N': (-1.3, 1.3, -3.4, 3.4), 'HDR6': (-1.3, 1.3, -7.7, 7.7), 'HDR4': (-1.3, 1.3, -5.1, 5.1), 'HDR2': (-1.3, 1.3, -2.6, 2.6),
        'R470': (-1.2, 1.2, -6.0, 6.0), 'R100': (-1.2, 1.2, -6.0, 6.0)}


def check():
    bad = []
    keyof = dict(PARTS); nets = {}
    for r, p, n in CONN: nets.setdefault(n, []).append(r + '-' + p)
    for n, ps in nets.items():
        if len(ps) < 2: bad.append('single-pin net %s %s' % (n, ps))
    if set(TARGET) != set(keyof) or set(POS) != set(keyof): bad.append('position missing')
    pts = [(r, x, y) for r, t in TARGET.items() for x, y in t.values()]
    for i, (r, x, y) in enumerate(pts):
        if not (1.4 <= x <= W - 1.4 and 1.4 <= y <= H - 1.4): bad.append('%s pad near the edge %.1f %.1f' % (r, x, y))
        for s, u, v in pts[i + 1:]:
            if r != s and ((x - u) ** 2 + (y - v) ** 2) ** .5 < 2.2: bad.append('pads %s / %s %.2f mm' % (r, s, ((x - u) ** 2 + (y - v) ** 2) ** .5))
        for h, u, v, rad in HOLES:
            if ((x - u) ** 2 + (y - v) ** 2) ** .5 < rad + 2.2: bad.append('pad %s near hole %s' % (r, h))
    box = {}
    for r, t in TARGET.items():
        b = BODY.get(keyof[r]);
        if not b: continue            # LEDs overlap on purpose: they are bent into the front panel
        cx = (min(q[0] for q in t.values()) + max(q[0] for q in t.values())) / 2; cy = (min(q[1] for q in t.values()) + max(q[1] for q in t.values())) / 2
        box[r] = (cx + b[0], cx + b[1], cy + b[2], cy + b[3])
    bs = list(box.items())
    for i, (r, a) in enumerate(bs):
        for s, c in bs[i + 1:]:
            if a[0] < c[1] and c[0] < a[1] and a[2] < c[3] and c[2] < a[3]: bad.append('bodies %s / %s' % (r, s))
        for h, u, v, rad in HOLES:                       # 3 mm: screw head / standoff
            if a[0] - 3 < u < a[1] + 3 and a[2] - 3 < v < a[3] + 3: bad.append('body %s near %s' % (r, h))
        if a[0] < 0 or a[1] > W or a[2] < 0 or (a[3] > H and keyof[r] != 'IDC10'): bad.append('body %s off the board' % r)
    return bad + silk_check(), nets


def silk_check():
    out = []
    for t, x, y, size, rot in SILK:
        w, h = len(t) * size * .0254 * .8 / 2, size * .0254 / 2; w, h = (h, w) if rot == 90 else (w, h)
        for r, tg in TARGET.items():
            for u, v in tg.values():
                if abs(u - x) < w + .9 and abs(v - y) < h + .9: out.append('text %s on pad of %s' % (t, r))
        for n, u, v, rad in HOLES:
            if abs(u - x) < w + rad and abs(v - y) < h + rad: out.append('text %s on hole %s' % (t, n))
        if x - w < 0 or x + w > W: out.append('text %s off the board' % t)
    return out


if __name__ == '__main__':
    bad, nets = check(); print(len(PARTS), 'parts,', len(CONN), 'pin connections,', len(nets), 'nets'); print('\n'.join(bad) or 'design check: PASS')
