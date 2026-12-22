"""Check an EasyEDA Protel 2.0 netlist export against the ALU Rev 2 design (design.py).
Usage:  python -I check_netlist.py <netlist.net>

Reports: missing / extra parts, wrong LCSC part, every expected net that is split or joined to another net,
pins that should be open but are connected, and single-pin nets (a label that is not touching its wire).
LED pins are mapped A / K -> pin number per LED symbol (see led_pin below).
"""
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import design


def load(path):
    lines = [l.rstrip('\r') for l in open(path, 'rb').read().decode('utf-8', 'ignore').split('\n')]
    comps, nets, i = {}, {}, 0
    while i < len(lines):
        if lines[i] == '[':
            j = lines.index(']', i); body = lines[i + 1:j]; kv = {}
            for k in range(0, len(body) - 1, 2): kv.setdefault(body[k].strip(), body[k + 1].strip())
            comps[kv.get('DESIGNATOR', '?')] = kv; i = j + 1
        elif lines[i] == '(':
            j = lines.index(')', i); body = [l.strip() for l in lines[i + 1:j] if l.strip()]
            nets[body[0]] = [b.split()[0] for b in body[1:]]; i = j + 1
        else:
            i += 1
    return comps, nets


def main(path):
    comps, nets = load(path)
    pin2net = {p: n for n, ps in nets.items() for p in ps}
    bad = []
    want_refs = {r: k for r, k in design.PARTS}
    for r, k in want_refs.items():
        if r not in comps: bad.append('MISSING part ' + r); continue
        lcsc = design.LIB[k][0]
        vals = ' '.join(comps[r].values())
        if lcsc not in vals and design.LIB[k][1] not in vals: bad.append('%s: expected %s %s, netlist has %s' % (r, lcsc, design.LIB[k][1], comps[r].get('PARTTYPE')))
    for r in comps:
        if r not in want_refs: bad.append('EXTRA part ' + r + ' (' + comps[r].get('PARTTYPE', '') + ')')

    # LED A/K -> pin numbers, per symbol (from real netlist exports):
    #   C87271 red (LED):              1 = K, 2 = A
    #   C124645 / C88163 (LED_Y/_G):   1 = A, 2 = K   (the opposite way round)
    led_pin = {'LED': {'A': '2', 'K': '1'}, 'LED_Y': {'A': '1', 'K': '2'}, 'LED_G': {'A': '1', 'K': '2'}}
    want = {}
    for r, p, n in design.CONN:
        pn = led_pin.get(want_refs[r], {}).get(p, p)
        want.setdefault(n, []).append(r + '-' + pn)
    seen_net = {}
    for n, pins in sorted(want.items()):
        got = {p: pin2net.get(p) for p in pins}
        groups = set(got.values())
        if None in groups: bad.append('%s: open pin(s) %s' % (n, ', '.join(p for p, g in got.items() if g is None)))
        groups.discard(None)
        if len(groups) > 1: bad.append('%s: SPLIT over netlist nets %s' % (n, sorted(groups)))
        for g in groups:
            extra = [p for p in nets[g] if p not in pins]
            if extra: bad.append('%s: netlist net %s also has %s' % (n, g, ', '.join(extra)))
            if g in seen_net and seen_net[g] != n: bad.append('SHORT: %s and %s are one net (%s)' % (n, seen_net[g], g))
            seen_net[g] = n
    for n, ps in nets.items():
        if len(ps) == 1: bad.append('single-pin net %s: %s (label not touching its wire?)' % (n, ps[0]))
    print('%d parts, %d nets in %s' % (len(comps), len(nets), os.path.basename(path)))
    print('\n'.join(bad) if bad else 'PASS: every part and every one of the %d nets matches design.py' % len(want))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
