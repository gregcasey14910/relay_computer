// Router for the MiniZed_Adapter: 2 layers, units mil, Y up. Input dist/data.json (build_eext.py), output route.json.
// Signals: negotiated A* on a 10 mil grid. Power: fixed wide tracks + copper areas. Then an independent check of every clearance,
// of the connection of every net, and of the copper areas (raster, two layers). Run: node route.js
const fs = require('fs'), D = require('./dist/data.json'), PC = D.pcb, mm = v => v / 0.0254;
const RULE = { sig: 12, v33: 30, clr: 8, pour: 12, edge: 20, via: [12, 24], stand: 126 };
const SIZE = { IDC10: 1.8, SOCK12: 1.7, HDR6: 1.7, HDR4: 1.7, HDR2: 2.0, R470: 1.4, R100: 1.4, C100N: 1.6, C470U: 1.6, LED_R: 1.8, LED_Y: 1.6, LED_G: 1.6, LED_B: 1.6, LED_W: 1.6 };
const RECT1 = new Set(['IDC10', 'SOCK12', 'HDR6', 'HDR4', 'HDR2', 'LED_G', 'LED_B', 'LED_W']);
const netAt = {}; for (const c of D.conn) netAt[c.ref + '-' + c.pin] = c.net;
const pads = []; for (const p of D.parts) for (const [n, [x, y]] of Object.entries(PC.target[p.ref])) {
  const sq = RECT1.has(p.key) && (n === '1' || n === 'A'); pads.push({ id: p.ref + '-' + n, net: netAt[p.ref + '-' + n] || '', x, y, r: mm(SIZE[p.key]) / 2, sq }); }
const pad = id => pads.find(p => p.id === id);
const dPad = (p, x, y) => p.sq ? Math.hypot(Math.max(0, Math.abs(x - p.x) - p.r), Math.max(0, Math.abs(y - p.y) - p.r)) : Math.max(0, Math.hypot(x - p.x, y - p.y) - p.r);
const T = [], V = [];   // T: [net, layer, x1, y1, x2, y2, width]; V: [net, x, y]
const t = (net, L, w, ...pts) => { for (let i = 0; i + 3 < pts.length; i += 2) T.push([net, L, pts[i], pts[i + 1], pts[i + 2], pts[i + 3], w]); };

// ---- power: fixed wide tracks (they work even if the copper areas use thin spokes at the pads)
for (const r of ['P4', 'P5', 'P6', 'P7']) {
  const a = n => { const p = pad(r + '-' + n); return [p.x, p.y]; }, w = mm(1.6), yb = mm(95.75);
  for (const [net, L, cols] of [['GND', 2, [[1, 2], [3, 4], [5, 6]]], ['+5V', 1, [[7, 8], [9, 10]]]]) {
    for (const [s, n] of cols) { const [x] = a(s), ys = [a(s)[1], a(n)[1]]; t(net, L, w, x, Math.max(...ys), x, yb); }
    for (const k of [0, 1]) t(net, L, w, ...a(cols[0][k]), ...a(cols[cols.length - 1][k])); } }
const x4 = pad('P4-9').x, x5 = pad('P5-9').x, x6 = pad('P6-9').x, x7 = pad('P7-9').x, cx = mm(83.5), h43 = pad('H4-3'), c1 = pad('C1-1'), c2 = pad('C2-1');
t('+5V', 1, mm(1.3), x7, mm(95.65), x6, mm(95.65)); t('+5V', 1, mm(1.3), x6, mm(95.65), mm(57.5), mm(95.65));
t('+5V', 1, mm(4), mm(59), mm(92.5), x5, mm(92.5), x4, mm(92.5)); t('+5V', 1, mm(3), x5, mm(95.75), x5, mm(92.5)); t('+5V', 1, mm(3), x4, mm(95.75), x4, mm(92.5));
t('+5V', 1, mm(1.3), mm(57.5), mm(95.65), mm(59), mm(92.5));
t('+5V', 1, mm(4), cx, mm(92.5), cx, mm(35.5)); t('+5V', 1, mm(2), cx, c2.y, c2.x, c2.y); t('+5V', 1, mm(3), c1.x, mm(92.5), c1.x, c1.y + 60); t('+5V', 1, mm(1.4), c1.x, c1.y + 60, c1.x, c1.y);
t('+5V', 1, mm(1.8), h43.x, h43.y, mm(77.2), h43.y); t('+5V', 1, mm(1.8), mm(77.2), h43.y, mm(77.2), c2.y, c2.x, c2.y);
const E0 = RULE.edge, E1 = 4000 - RULE.edge, G5 = 12;
const A5 = [[mm(18), E1], [E1, E1], [E1, mm(77)], [mm(90), mm(77)], [mm(90), mm(30.2)], [mm(75.6), mm(30.2)], [mm(75.6), mm(86)], [mm(56.6), mm(86)], [mm(56.6), mm(95)], [mm(18), mm(95)]].map(p => p.map(Math.round));
const g = 14, AG = [[E0, E0], [E1, E0], [E1, mm(77) - g], [mm(90) + g, mm(77) - g], [mm(90) + g, mm(30.2) - g], [mm(75.6) - g, mm(30.2) - g], [mm(75.6) - g, mm(86) - g], [mm(56.6) - g, mm(86) - g], [mm(56.6) - g, mm(95) - g], [mm(18) - g, mm(95) - g], [mm(18) - g, E1], [E0, E1]].map(p => p.map(Math.round));
const POURS = [['+5V', 1, A5, '+5V top'], ['GND', 1, AG, 'GND top'], ['GND', 2, [[E0, E0], [E1, E0], [E1, E1], [E0, E1]], 'GND bottom']];
const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const segD = (x, y, [, , a, b, c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, u = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - u * (c - a), y - b - u * (d - b)); };

// ---- signals
const G = 5, N = 801, NN = N * N, pairs = [], by = {}; for (const p of pads) if (p.net && p.net !== 'GND' && p.net !== '+5V') (by[p.net] = by[p.net] || []).push(p);
for (const [n, q] of Object.entries(by)) { if (q.length !== 2) throw Error(n + ' has ' + q.length + ' pads'); pairs.push({ net: n, a: q[0], b: q[1], w: n === '3V3' ? RULE.v33 : RULE.sig, path: null }); }
const classes = [RULE.sig, RULE.v33], hard = {}, extra = [new Float32Array(NN), new Float32Array(NN)];
// owner maps: which net may use a cell (0 free, -1 nobody, k = pair index + 1)
for (const w of [...classes, 'via']) { const hw = w === 'via' ? RULE.via[1] / 2 : w / 2; hard[w] = [new Int16Array(NN), new Int16Array(NN)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * G, y = j * G, c = j * N + i;
    for (const L of [0, 1]) { let o = 0; const put = k => { o = o === 0 || o === k ? k : -1; };
      if (Math.min(x, y, 4000 - x, 4000 - y) < RULE.edge + hw) o = -1;
      for (const h of PC.holes) if (Math.hypot(x - h[1], y - h[2]) < RULE.stand + RULE.clr + hw) o = -1;
      if (o !== -1) for (const p of pads) { if (Math.abs(p.x - x) > 120 || Math.abs(p.y - y) > 120) continue; const d = dPad(p, x, y); if (d < hw + RULE.clr) put(w === 'via' ? -1 : 1 + pairs.findIndex(q => q.net === p.net) || -1); }
      if (o !== -1) for (const s of T) if (s[1] === L + 1 && segD(x, y, s) < s[6] / 2 + hw + RULE.clr) { o = -1; break; }
      hard[w][L][c] = o; } } }
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * G, y = j * G, c = j * N + i;
  extra[0][c] = inPoly(A5, x, y) ? 6 : 0; extra[1][c] = .7 + (x > mm(66) ? 1.5 : 0) + (y > mm(95) ? 8 : 0); }
const occ = {}, hist = [new Float32Array(NN), new Float32Array(NN)]; for (const w of [...classes, 'via']) occ[w] = [new Int16Array(NN), new Int16Array(NN)];
const disc = {}; const cells = r => disc[r] || (disc[r] = (() => { const o = [], m = Math.ceil(r / G); for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) if (Math.hypot(a, b) * G < r - .01) o.push([a, b]); return o; })());
function stamp(q, s) { // every cell once per net
  for (const w of [...classes, 'via']) { const hw = w === 'via' ? RULE.via[1] / 2 : w / 2, seen = [new Set(), new Set()];
    const mark = (L, c, r) => { const i0 = c % N, j0 = c / N | 0; for (const [a, b] of cells(r)) { const i = i0 + a, j = j0 + b; if (i >= 0 && j >= 0 && i < N && j < N) seen[L].add(j * N + i); } };
    q.path.forEach((n, k) => { const L = n / NN | 0, c = n % NN; mark(L, c, q.w / 2 + RULE.clr + hw); if (k && (q.path[k - 1] / NN | 0) !== L) for (const l of [0, 1]) mark(l, c, RULE.via[1] / 2 + RULE.clr + hw); });
    for (const L of [0, 1]) for (const c of seen[L]) occ[w][L][c] += s; } }
const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], VIA = 28, best = new Float64Array(NN * 2), prev = new Int32Array(NN * 2), dirOf = new Int8Array(NN * 2);
function route(q, k, pf) {
  best.fill(Infinity); prev.fill(-1); dirOf.fill(-1); const H = hard[q.w], O = occ[q.w], heap = [];
  const push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (a + 1 < heap.length && heap[a + 1][0] < heap[m][0]) m = a + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
  const h = (i, j) => { const a = Math.abs(i - q.b.x / G), b = Math.abs(j - q.b.y / G); return Math.max(0, Math.max(a, b) + .414 * Math.min(a, b) - 3); };
  const near = p => { const o = []; for (let j = Math.floor((p.y - p.r) / G); j <= (p.y + p.r) / G + 1; j++) for (let i = Math.floor((p.x - p.r) / G); i <= (p.x + p.r) / G + 1; i++) if (Math.hypot(i * G - p.x, j * G - p.y) <= 4) o.push(j * N + i); return o; };
  const goal = new Set(near(q.b)); for (const c of near(q.a)) for (const L of [0, 1]) { const n = L * NN + c; best[n] = 0; push(h(c % N, c / N | 0), n); }
  const can = (M, L, c) => M[L][c] === 0 || M[L][c] === k + 1;
  while (heap.length) { const [f, n] = pop(), L = n / NN | 0, c = n % NN, i = c % N, j = c / N | 0, b0 = best[n]; if (f > b0 + h(i, j) + 1e-6) continue;
    if (goal.has(c)) { const o = []; for (let m = n; m >= 0; m = prev[m]) o.push(m); return o.reverse(); }
    const go = (m, cost, d) => { if (cost < best[m] - 1e-9) { best[m] = cost; prev[m] = n; dirOf[m] = d; const cc = m % NN; push(cost + h(cc % N, cc / N | 0), m); } };
    for (let d = 0; d < 8; d++) { const a = i + DIR[d][0], b = j + DIR[d][1]; if (a < 0 || b < 0 || a >= N || b >= N) continue; const cc = b * N + a; if (!can(H, L, cc)) continue;
      let turn = 0; if (dirOf[n] >= 0) { const e = Math.abs(dirOf[n] - d), z = Math.min(e, 8 - e); if (z > 2) continue; turn = z * .8; }
      go(L * NN + cc, b0 + (d & 1 ? 1.414 : 1) * (1 + extra[L][cc] + hist[L][cc]) * (1 + O[L][cc] * pf) + turn + O[L][cc] * pf, d); }
    if (can(hard.via, 0, c) && can(hard.via, 1, c)) { const ov = occ.via[0][c] + occ.via[1][c]; go((1 - L) * NN + c, b0 + VIA + ov * pf * 4, -1); } }
  throw Error('no way for ' + q.net);
}
pairs.sort((a, b) => Math.hypot(a.a.x - a.b.x, a.a.y - a.b.y) - Math.hypot(b.a.x - b.b.x, b.a.y - b.b.y));
// hard maps used the old order: remap by net
{ const old = Object.entries(by).map(e => e[0]), mapTo = [0, ...old.map(n => 1 + pairs.findIndex(q => q.net === n))]; for (const w in hard) for (const M of hard[w]) for (let c = 0; c < NN; c++) if (M[c] > 0) M[c] = mapTo[M[c]]; }
const over = q => { let s = 0; q.path.forEach((n, k) => { const L = n / NN | 0, c = n % NN; if (occ[q.w][L][c] > 1) s++; if (k && (q.path[k - 1] / NN | 0) !== L && (occ.via[0][c] > 1 || occ.via[1][c] > 1)) s++; }); return s; };
let bad = 1, pf = .5, it = 0; for (; it < 80 && bad; it++) {
  pairs.forEach((q, k) => { if (q.path) { if (it > 3 && !over(q)) return; stamp(q, -1); } q.path = route(q, k, pf); stamp(q, 1); });
  bad = 0; for (const q of pairs) { const o = over(q); if (o) bad++; q.path.forEach(n => { const L = n / NN | 0, c = n % NN; if (occ[q.w][L][c] > 1) hist[L][c] += .4; }); }
  pf = Math.min(pf * 1.35, 60); if (it % 5 === 0 || !bad) console.log('pass', it, 'nets in conflict', bad); }
if (bad) throw Error('not routed cleanly');
// tidy: with everything legal, reroute each net twice at full price
for (let z = 0; z < 3; z++) pairs.forEach((q, k) => { stamp(q, -1); const old = q.path; q.path = route(q, k, 1e4); stamp(q, 1); if (over(q)) { stamp(q, -1); q.path = old; stamp(q, 1); } });
for (const q of pairs) { let pts = q.path.map(n => [n / NN | 0, (n % NN % N) * G, (n % NN / N | 0) * G]); const f = pts[0], l = pts[pts.length - 1];
  pts.unshift([f[0], q.a.x, q.a.y]); pts.push([l[0], q.b.x, q.b.y]); let s = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1]; if (a[0] !== b[0]) { V.push([q.net, b[1], b[2]]); s = i; continue; }
    if (c && c[0] === b[0] && Math.abs((b[1] - a[1]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[1] - b[1])) < 1e-6) continue; T.push([q.net, a[0] + 1, pts[s][1], pts[s][2], b[1], b[2], q.w]); s = i; } }
for (let i = T.length - 1; i >= 0; i--) if (Math.hypot(T[i][2] - T[i][4], T[i][3] - T[i][5]) < .01) T.splice(i, 1);

// ---- GND stitching vias: about every 9 mm where GND copper is on both layers
const free = (x, y) => { if (!inPoly(AG, x, y) || Math.min(x, y, 4000 - x, 4000 - y) < 70) return false; const R = RULE.via[1] / 2 + RULE.pour + 14;
  return !pads.some(p => dPad(p, x, y) < R) && !T.some(s => segD(x, y, s) < s[6] / 2 + R) && !V.some(v => Math.hypot(v[1] - x, v[2] - y) < 12 + R) && !PC.holes.some(h => Math.hypot(h[1] - x, h[2] - y) < RULE.stand + 20)
    && [[60, 0], [-60, 0], [0, 60], [0, -60]].every(([a, b]) => inPoly(AG, x + a, y + b)); };
const st = []; for (let y = 180; y < 4000; y += 350) for (let x = 180; x < 4000; x += 350) { let b = null; for (let a = -140; a <= 140; a += 20) for (let c = -140; c <= 140; c += 20) if (free(x + a, y + c) && (!b || Math.hypot(a, c) < b[2])) b = [x + a, y + c, Math.hypot(a, c)]; if (b) st.push(['GND', b[0], b[1]]); }
V.push(...st); module.exports = { RULE, T, V, POURS, pads, segD, dPad, inPoly, PC, stitch: st.length, pairs };
if (require.main === module) { const L = {}; for (const s of T) if (!['GND', '+5V'].includes(s[0])) L[s[1]] = (L[s[1]] || 0) + Math.hypot(s[2] - s[4], s[3] - s[5]) * .0254;
  const f1 = v => Math.round(v * 10) / 10; fs.writeFileSync('route.json', JSON.stringify({ sig: D.sig, rule: RULE, tracks: T.map(s => [s[0], s[1], ...s.slice(2, 6).map(f1), Math.min(98.4, f1(s[6]))]), vias: V, pours: POURS }));
  console.log('tracks', T.length, 'signal vias', V.length - st.length, 'stitching vias', st.length, 'signal mm top', Math.round(L[1]), 'bottom', Math.round(L[2] || 0)); }
