"""Independent check of route.json (does not use the router): clearances, net connection, copper areas, voltage drop, picture.
Run: python check_route.py [picture.png]"""
import json, math, sys, os
import numpy as np
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(H + '/dist/data.json', encoding='utf8')); R = json.load(open(H + '/route.json'))
RU = R['rule']; PC = D['pcb']; key = {p['ref']: p['key'] for p in D['parts']}
SIZE = dict(IDC10=1.8, SOCK12=1.7, HDR6=1.7, HDR4=1.7, HDR2=2.0, R470=1.4, R100=1.4, C100N=1.6, C470U=1.6, LED_R=1.8, LED_Y=1.6, LED_G=1.6, LED_B=1.6, LED_W=1.6)
net = {(c['ref'], c['pin']): c['net'] for c in D['conn']}
pads = [(r + '-' + n, net.get((r, n), 'open ' + r + '-' + n), x, y, SIZE[key[r]] / .0254 / 2, key[r] in ('IDC10', 'SOCK12', 'HDR6', 'HDR4', 'HDR2', 'LED_G', 'LED_B', 'LED_W') and n in ('1', 'A'))
        for r, t in PC['target'].items() for n, (x, y) in t.items()]
# --- 1. exact distances. Every item = (name, net, layers, segment, radius); square pads as 5 discs plus the bars between them
items = []
for i, n, x, y, r, sq in pads:
    items.append((i, n, 3, (x, y, x, y), r))
    if sq:
        for k in (-1, 1): items.append((i, n, 3, (x - r + 1, y + k * (r - 1), x + r - 1, y + k * (r - 1)), 1))
for n, L, a, b, c, d, w in R['tracks']: items.append(('track', n, L, (a, b, c, d), w / 2))
for n, x, y in R['vias']: items.append(('via', n, 3, (x, y, x, y), RU['via'][1] / 2))
S = np.array([i[3] for i in items], float); rad = np.array([i[4] for i in items]); lay = np.array([i[2] for i in items]); nid = {n: k for k, n in enumerate(sorted({i[1] for i in items}))}; nn = np.array([nid[i[1]] for i in items])
def pt_seg(px, py, s):
    dx, dy = s[..., 2] - s[..., 0], s[..., 3] - s[..., 1]; l = dx * dx + dy * dy; u = np.clip(((px - s[..., 0]) * dx + (py - s[..., 1]) * dy) / np.where(l == 0, 1, l), 0, 1)
    return np.hypot(px - s[..., 0] - u * dx, py - s[..., 1] - u * dy)
def seg_seg(s, t):
    d = np.minimum.reduce([pt_seg(s[0], s[1], t), pt_seg(s[2], s[3], t), pt_seg(t[:, 0], t[:, 1], s[None]), pt_seg(t[:, 2], t[:, 3], s[None])])
    o = lambda ax, ay, bx, by, cx, cy: (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    a, b, c, e = s; x = (o(a, b, c, e, t[:, 0], t[:, 1]) * o(a, b, c, e, t[:, 2], t[:, 3]) < 0) & (o(t[:, 0], t[:, 1], t[:, 2], t[:, 3], a, b) * o(t[:, 0], t[:, 1], t[:, 2], t[:, 3], c, e) < 0)
    return np.where(x, 0, d)
bad = []; low = 1e9; par = list(range(len(items)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for i in range(len(items) - 1):
    j = slice(i + 1, None); d = seg_seg(S[i], S[j]) - rad[i] - rad[j]; same = (lay[i] & lay[j]) != 0
    m = same & (nn[j] != nn[i])
    if m.any():
        low = min(low, d[m].min())
        for k in np.where(m & (d < RU['clr'] - .15))[0]: bad.append('%s %s / %s %s: %.1f mil at %s' % (items[i][0], items[i][1], items[i + 1 + k][0], items[i + 1 + k][1], d[k], S[i][:2]))
    for k in np.where(same & (nn[j] == nn[i]) & (d < -.5))[0]: par[find(i)] = find(i + 1 + k)
edge = min(min(s[0], s[1], s[2], s[3], 4000 - max(s[0], s[2]), 4000 - max(s[1], s[3])) - r for s, r in zip(S, rad)); 
hole = min(pt_seg(h[1], h[2], S).__sub__(rad).min() - h[3] for h in PC['holes'])
print('smallest gap between nets %.1f mil (rule %d); copper to board edge %.1f mil; copper to mounting hole %.1f mil' % (low, RU['clr'], edge, hole))
drill = [(x, y, {'IDC10': 1.1, 'SOCK12': 1.1, 'HDR6': 1.1, 'HDR4': 1.1, 'HDR2': 1.2}.get(key[i.split('-')[0]], 1.0) / .0508) for i, n, x, y, r, sq in pads] + [(x, y, RU['via'][0] / 2) for n, x, y in R['vias']]
q = np.array(drill); dd = np.hypot(q[:, 0][:, None] - q[:, 0], q[:, 1][:, None] - q[:, 1]) - q[:, 2][:, None] - q[:, 2] + np.eye(len(q)) * 1e9; print('smallest wall between two holes %.1f mil' % dd.min())
if dd.min() < 12: bad.append('holes too close')
wide = {}
for n in sorted(nid):
    if n.startswith('open') or n == 'GND': continue
    g = {find(k) for k in range(len(items)) if nn[k] == nid[n]}
    if len(g) != 1: bad.append('net %s is in %d pieces' % (n, len(g)))
print('all nets except GND joined by tracks alone')
# --- 2. copper areas on a 5 mil raster: area = polygon minus 12 mil round everything of another net, then opened by 5 mil (10 mil minimum width)
Q = 5; M = 4000 // Q; yy, xx = np.mgrid[0:M, 0:M] * Q + Q / 2.0
def disc(mask, x0, y0, x1, y1, r):
    i0, i1 = max(0, int((min(x0, x1) - r) / Q)), min(M, int((max(x0, x1) + r) / Q) + 2); j0, j1 = max(0, int((min(y0, y1) - r) / Q)), min(M, int((max(y0, y1) + r) / Q) + 2)
    s = np.array([x0, y0, x1, y1], float); mask[j0:j1, i0:i1] |= pt_seg(xx[j0:j1, i0:i1], yy[j0:j1, i0:i1], s) <= r
def opened(a):
    sh = [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]; e = np.logical_and.reduce([np.roll(a, s, (0, 1)) for s in sh]); return np.logical_or.reduce([np.roll(e, s, (0, 1)) for s in sh])
def poly(P):
    im = Image.new('1', (M, M)); ImageDraw.Draw(im).polygon([(x / Q, y / Q) for x, y in P], fill=1); return np.array(im)
cop = {}
for n, L, P, name in R['pours']:
    f = poly(P); cut = np.zeros((M, M), bool)
    for it in items:
        if it[1] != n and it[2] & L: disc(cut, *it[3], it[4] + RU['pour'])
    for h in PC['holes']: disc(cut, h[1], h[2], h[1], h[2], h[3] + 12)
    cop[(n, L)] = cop.get((n, L), np.zeros((M, M), bool)) | opened(f & ~cut)
for n in ('GND', '+5V'):
    for L in (1, 2):
        a = cop.setdefault((n, L), np.zeros((M, M), bool))
        for it in items:
            if it[1] == n and it[2] & L: disc(a, *it[3], it[4])
def solve(n, src, sinks):
    """Resistance network, 1 oz copper (0.49 mohm / square), hole walls join the layers. Returns drop in mV at each sink pad for its current, or None if cut off."""
    K = 4; A = [cop[(n, L)].reshape(M // K, K, M // K, K).mean((1, 3)) for L in (1, 2)]; m = M // K; A = np.stack(A); on = A > .3
    gx = np.where(on[:, :, 1:] & on[:, :, :-1], np.minimum(A[:, :, 1:], A[:, :, :-1]), 0) / .49e-3; gy = np.where(on[:, 1:] & on[:, :-1], np.minimum(A[:, 1:], A[:, :-1]), 0) / .49e-3
    gv = np.zeros((m, m)); P = {i: (int(y / Q / K), int(x / Q / K)) for i, nn_, x, y, r, s in pads if nn_ == n}
    for i, nn_, x, y, r, s in pads:
        if nn_ == n: gv[P[i]] = 1 / .4e-3
    for v, x, y in R['vias']:
        if v == n: gv[int(y / Q / K), int(x / Q / K)] = 1 / 1.5e-3
    gv *= on[0] & on[1]; tie = np.zeros_like(A)
    for i in src: tie[(slice(None),) + P[i]] = 1e6
    b = np.zeros_like(A)
    for i, amp in sinks.items(): b[(1 if on[1][P[i]] else 0,) + P[i]] -= amp
    dg = tie.copy(); dg[:, :, 1:] += gx; dg[:, :, :-1] += gx; dg[:, 1:] += gy; dg[:, :-1] += gy; dg += gv; dg[dg == 0] = 1
    def mul(v):
        o = dg * v; o[:, :, 1:] -= gx * v[:, :, :-1]; o[:, :, :-1] -= gx * v[:, :, 1:]; o[:, 1:] -= gy * v[:, :-1]; o[:, :-1] -= gy * v[:, 1:]; o[0] -= gv * v[1]; o[1] -= gv * v[0]; return o
    v = np.zeros_like(A); r = b - mul(v); z = r / dg; p = z.copy(); rz = (r * z).sum()
    for k in range(2500):
        q = mul(p); a = rz / (p * q).sum(); v += a * p; r -= a * q
        if abs(r).max() < 1e-4: break
        z = r / dg; n2 = (r * z).sum(); p = z + n2 / rz * p; rz = n2
    jx = np.abs(v[:, :, 1:] - v[:, :, :-1]) * gx; jy = np.abs(v[:, 1:] - v[:, :-1]) * gy
    return {i: round(-1000 * min(v[0][P[i]], v[1][P[i]]), 1) for i in sinks}, max(np.sort(jx.ravel())[-40], np.sort(jy.ravel())[-40]) / (K * Q * .0254)
# GND and +5V in one piece? flood over both layers through the holes
for n in ('GND', '+5V'):
    a = np.stack([cop[(n, 1)], cop[(n, 2)]]); seen = np.zeros_like(a); th = [(int(y / Q), int(x / Q)) for i, w, x, y, r, s in pads if w == n] + [(int(y / Q), int(x / Q)) for w, x, y in R['vias'] if w == n]
    tm = np.zeros((M, M), bool)
    for j, i in th: tm[j, i] = 1
    start = next(p for p in pads if p[1] == n); cur = np.zeros_like(a); cur[:, int(start[3] / Q), int(start[2] / Q)] = True; seen = cur & a
    while True:
        s = seen.copy()
        for _ in range(12):
            s[:, 1:] |= s[:, :-1]; s[:, :-1] |= s[:, 1:]; s[:, :, 1:] |= s[:, :, :-1]; s[:, :, :-1] |= s[:, :, 1:]; s &= a
        both = (s[0] | s[1]) & tm; s[0] |= both & a[0]; s[1] |= both & a[1]
        if (s == seen).all(): break
        seen = s
    miss = [i for i, w, x, y, r, sq in pads if w == n and not seen[:, int(y / Q), int(x / Q)].any()]
    if miss: bad.append('%s does not reach %s' % (n, miss))
    print('%s: all %d pads in one piece, %d %% of the top, %d %% of the bottom; loose islands %.1f %%' % (n, sum(p[1] == n for p in pads), 100 * cop[(n, 1)].mean(), 100 * cop[(n, 2)].mean(), 100 * (a & ~seen).sum() / a.sum()))
src = {'+5V': ['P4-7', 'P4-8', 'P4-9', 'P4-10'], 'GND': ['P4-%d' % k for k in range(1, 7)]}
load = {'+5V': {**{'%s-%d' % (p, k): 1.2 / 4 for p in ('P5', 'P6', 'P7') for k in (7, 8, 9, 10)}, 'H4-3': 1.0}, 'GND': {**{'%s-%d' % (p, k): 1.2 / 6 for p in ('P5', 'P6', 'P7') for k in range(1, 7)}, 'H4-1': .5, 'H4-2': .5}}
for n in ('+5V', 'GND'):
    d, j = solve(n, src[n], load[n]); print('%s drop with 1.2 A on each of P5, P6, P7 and 1 A to the MiniZed: %s mV; densest %.2f A per mm of width' % (n, {k: v for k, v in d.items() if k in ('P5-1', 'P5-9', 'P6-1', 'P6-9', 'P7-1', 'P7-9', 'H4-3', 'H4-1')}, j))
# --- picture
if len(sys.argv) > 1:
    z = 1; ims = []
    for L in (1, 2):
        c = np.full((M, M, 3), 18, np.uint8); c[cop[('GND', L)]] = (40, 95, 60); c[cop[('+5V', L)]] = (170, 40, 40)
        im = Image.fromarray(c).resize((M * 2, M * 2), 0); dr = ImageDraw.Draw(im); s = 2 / Q
        for n, l, a, b, e, f, w in R['tracks']:
            if l == L and n not in ('GND', '+5V'): dr.line((a * s, b * s, e * s, f * s), fill=(250, 210, 70) if n != '3V3' else (90, 200, 255), width=max(2, int(w * s)))
        for i, n, x, y, r, sq in pads: dr.ellipse(((x - r) * s, (y - r) * s, (x + r) * s, (y + r) * s), fill=(200, 200, 200))
        for n, x, y in R['vias']: dr.ellipse(((x - 12) * s, (y - 12) * s, (x + 12) * s, (y + 12) * s), fill=(255, 120, 255) if n != 'GND' else (120, 220, 140))
        for h in PC['holes']: dr.ellipse(((h[1] - h[3]) * s, (h[2] - h[3]) * s, (h[1] + h[3]) * s, (h[2] + h[3]) * s), fill=(255, 255, 255))
        ims.append(im.transpose(Image.FLIP_TOP_BOTTOM))
    o = Image.new('RGB', (M * 4 + 20, M * 2), 'white'); o.paste(ims[0], (0, 0)); o.paste(ims[1], (M * 2 + 20, 0)); o.save(sys.argv[1])
print('\n'.join(bad[:30]) or 'PASS'); sys.exit(bool(bad))
