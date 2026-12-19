"""Check the DTL_REG16 project's connections in an exported EasyEDA netlist (Protel 2.0 format). Read-only.
Usage:  python check_netlist.py [netlist.net]      (default: the newest .net in ../exports)

Every connection agreed for the register page (Reg) and the relay-board page (Conns) is listed in EXPECT below.
Each line: the net name, then the pins that must be on it. A pin is REF-PIN as in the netlist.
Reports: OK / MISSING (pin on another net) / net absent, plus single-pin named nets (labels that join nothing).
"""
import glob, os, re, sys

HEX = '0123456789ABCDEF'
HERE = os.path.dirname(os.path.abspath(__file__))

def parse(path):
    txt = open(path, encoding='utf-8', errors='replace').read()
    nets = {}
    for body in re.findall(r'\(\r?\n(.*?)\r?\n\)', txt, re.S):
        lines = [l.strip() for l in body.splitlines() if l.strip()]
        if not lines: continue
        nets[lines[0]] = [l.split()[0] for l in lines[1:]]
        for l in lines[1:]:                      # 'LEDR14-1 KT-0603R-A Passive' -> LEDR14:A = LEDR14-1
            t = l.split()
            if len(t) > 1: BYNAME[t[0].rsplit('-', 1)[0] + ':' + t[1].rsplit('-', 1)[-1]] = t[0]
    pin2net = {p: n for n, ps in nets.items() for p in ps}
    return nets, pin2net

BYNAME = {}                                      # REF:PINNAME -> REF-PIN; symbols differ (LEDR15 anode = pin 2, LEDR0-14 = pin 1)
def res(p): return BYNAME.get(p, p) if ':' in p else p

# Inside each DTL_2MUX_LATCH block BITn: U1 = S inverter, U2 = A gate, U3 = B gate, U5/U3 = latch Q gate.
# The block's input pins are diode cathodes (pin 1); Q is the collector (pin 3) of the latch's Q gate.
def bit(n): return {'A': f'D1$BIT{n}/U2-1', 'B': f'D1$BIT{n}/U3-1', 'S': f'D1$BIT{n}/U1-1', 'Q': f'Q1$BIT{n}/U5/U3-3'}

EXPECT = {}
def need(net, *pins): EXPECT.setdefault(net, []).extend(pins)
# G19 (v1.16.0): bits 15-8 are CD74HC parts. U11/U12 CD74HC157E (sections A,B,Y = 2,3,4 / 5,6,7 / 11,10,9 / 14,13,12),
# U13-U16 CD74HC74E (halves D,CLK,Q = 2,3,5 / 12,11,9); bit n = 8 + k: mux U11 + k//4, flip-flop U13 + k//2.
SEC = [(2, 3, 4), (5, 6, 7), (11, 10, 9), (14, 13, 12)]
HALF = [(2, 3, 5), (12, 11, 9)]
def hc(n):
    k = n - 8; m = 'U%d' % (11 + k // 4); f = 'U%d' % (13 + k // 2); a, b, y = SEC[k % 4]; d, clk, q = HALF[k % 2]
    return {'A': f'{m}-{a}', 'B': f'{m}-{b}', 'Y': f'{m}-{y}', 'D': f'{f}-{d}', 'CLK': f'{f}-{clk}', 'Q': f'{f}-{q}'}
for n in range(16):                                  # MCP23017: GPB0-7 = pins 1-8, GPA0-7 = pins 21-28
    chip, k = ('U3', n) if n < 8 else ('U4', n - 8)
    g = bit(n) if n < 8 else hc(n)
    need('D_ABUS' + HEX[n], f'{chip}-{1 + k}', g['A'])                         # address bus -> mux A
    need('D_DBUS' + str(n & 7), g['B'])                                       # data bus -> mux B, both bytes
    need('REG' + str(n), f'{chip}-{28 - k}', g['Q'], f'LEDR{n}:A')            # read-back: GPA7 = bit 0 of the byte
    if n >= 8: need('MD' + str(n), g['Y'], g['D'])                            # '157 output -> '74 D
for k in range(8): need('D_DBUS' + str(k), f'U2-{1 + k}')
need('D_ENL', 'U2-27', *[bit(n)['S'] for n in range(8)])                      # U2 GPA6 (G11; was U7 GPB1) selects the low byte
need('D_ENH', 'U2-25', 'U11-1', 'U12-1')                                      # U2 GPA4 (was U7 GPB3): '157 select, high byte
need('HOLD_L', 'U2-28', 'D1$INV_L-1', 'D2$INV_L-1')                           # U2 GPA7 (was U7 GPB0)
# G20: logic analyser headers, odd pins = signals (pin 1 = lowest bit), even pins = GND
LA = {'LA1': ['D_ABUS' + HEX[8 + i] for i in range(8)], 'LA2': ['D_ABUS' + HEX[i] for i in range(8)], 'LA3': ['D_DBUS%d' % i for i in range(8)],
      'LA4': ['REG%d' % (8 + i) for i in range(8)], 'LA5': ['REG%d' % i for i in range(8)], 'LA6': ['D_ENL', 'HOLD_L', 'D_ENH', 'HOLD_H']}
for ref, sigs in LA.items():
    for i, net in enumerate(sigs): need(net, f'{ref}-{2 * i + 1}')
    need('GND', *[f'{ref}-{2 * i + 2}' for i in range(8)])
for k, f in enumerate([4, 3, 2, 1]):
    need('LED_F%d' % f, 'U2-%d' % (24 - k), 'LEDF%d:A' % f)             # U2 GPA3..0 -> LEDF4..1 anodes
need('HOLD_H', 'U2-26', *[f'U{u}-{c}' for u in range(13, 17) for c in (3, 11)])   # U2 GPA5 (was U7 GPB2): '74 CLK, rising edge loads
# G21/G22: eight through-hole LEDs Gn on ESP32-C3 GPIOn (C99771) with RGn 470R (C119317) to GND. GPIO9 (BOOT strap) unused, BUZ1 gone.
U1PIN = {4: 13, 5: 1, 6: 2, 7: 3, 8: 4, 10: 6, 20: 7, 21: 8}      # SuperMini U1 pin per GPIO
for g, up in U1PIN.items():
    need('GPIO%d' % g, 'U1-%d' % up, 'G%d:A' % g)
    need('GND', 'RG%d-1' % g)                                      # resistor pin names hold spaces: use numbers
need('GPIO2', 'U1-11', 'H5-6')                                     # was SEL2BP
# G23: 100 nF C11-C16 at U11-U16
CAPS = ['C%d' % u for u in range(11, 17)]                         # one pin VCC, the other GND (either way round)
GONE = ['W_DBUS' + str(k) for k in range(8)] + ['W_ABUS' + HEX[n] for n in range(16)] + ['S_L', 'S_H', 'D_LDL', 'D_LDH'] \
     + ['SEL2BP', 'W_BK_EN', 'D_BK_EN'] + ['A' + str(n) for n in range(16)] + ['B' + str(n) for n in range(16)] + ['Q' + str(n) for n in range(16)]

def main():
    path = sys.argv[1] if len(sys.argv) > 1 else max(glob.glob(os.path.join(HERE, '..', 'exports', '*.net')), key=os.path.getmtime)
    nets, pin2net = parse(path)
    print('netlist:', os.path.abspath(path), '-', len(nets), 'nets')
    bad = 0
    for net, pins in EXPECT.items():
        if net not in nets:
            where = sorted({pin2net.get(res(p), '(unconnected)') for p in pins})
            print(f'  ABSENT  {net:9}  its pins are on: {", ".join(where)}'); bad += 1; continue
        pins = [res(p) for p in pins]
        miss = [f'{p} (on {pin2net.get(p, "nothing")})' for p in pins if p not in nets[net]]
        if miss: print(f'  MISSING {net:9}  {"; ".join(miss)}'); bad += 1
        else: print(f'  OK      {net:9}  {len(nets[net])} pins')
    for c in CAPS:
        got = sorted(pin2net.get(c + '-' + k, 'nothing') for k in '12')
        if got != ['GND', 'VCC']: print(f'  CAP     {c:9}  pins on {got}, want one VCC one GND'); bad += 1
        else: print(f'  OK      {c:9}  VCC/GND')
    for g in U1PIN:                                                  # Gn cathode must share a net with RGn pin 2
        k, r = res('G%d:K' % g), 'RG%d-2' % g
        if pin2net.get(k) is None or pin2net.get(k) != pin2net.get(r):
            print(f'  LINK    G{g:<8}  cathode {k} on {pin2net.get(k, "nothing")}, RG{g}-2 on {pin2net.get(r, "nothing")}'); bad += 1
    left = [n for n in GONE if n in nets]
    if left: print('  OLD NAMES still present:', ', '.join(left)); bad += 1
    vcc = nets.get('VCC', [])
    print(f'  VCC: {len(vcc)} pins, ' + ('joined to a supply' if any(re.match(r'U\d+-', p) or p.startswith(('P4', 'H5')) for p in vcc) else 'NOT joined to any supply (open question: +5V or VDD)'))
    lonely = sorted(n for n, ps in nets.items() if len(ps) == 1 and not n.startswith('$'))
    if lonely: print('  single-pin named nets (label joins nothing):', ', '.join(lonely))
    print('RESULT:', 'all agreed connections OK' if not bad else f'{bad} problems')
    return 1 if bad else 0

if __name__ == '__main__':
    sys.exit(main())
