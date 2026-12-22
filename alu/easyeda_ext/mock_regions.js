// Stress test of planRegions (nearest-pin split of Inner1 between +5V and VDD). Run: node mock_regions.js
// Random interleaved pin layouts on a 5 x 4 in board. Checks every result: polygons simple, inside the copper area, different-net
// pours >= 49 mil apart and never overlapping, same-net pours never overlapping, every covered pin inside its own net's pour.
// Then one interleaved board through P4 / P5 end to end.
const { aluBuild, planRegions } = require('./dist/alu_build.js');
let fail = 0; const bad = m => { fail++; if (fail < 30) console.log('FAIL', m); };

let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const B = { bx0: -200, bx1: 4800, by0: -3500, by1: 500, rad: 100, edge: 20 };
Object.assign(B, { X0: B.bx0 + 20, X1: B.bx1 - 20, Y0: B.by0 + 20, Y1: B.by1 - 20 });

const segs = P => P.map((a, i) => [a, P[(i + 1) % P.length]]);
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
  const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const segDist = ([a, b], [c, d]) => {   // axis-aligned segments
  const ix = Math.max(0, Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])) - Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])));
  const iy = Math.max(0, Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) - Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])));
  return Math.hypot(ix, iy); };
const minDist = (P, Q) => { let m = Infinity; for (const s of segs(P)) for (const t of segs(Q)) m = Math.min(m, segDist(s, t)); return m; };
const simple = P => { const S = segs(P); if (S.some(([a, b]) => a[0] !== b[0] && a[1] !== b[1])) return 'not rectilinear';
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { if (j === i + 1 || (i === 0 && j === S.length - 1)) continue;
    if (segDist(S[i], S[j]) === 0) return 'edges ' + i + ' and ' + j + ' touch'; } return null; };

function check(name, pads, res) {
  const polys = res.pieces;
  for (const [n, p] of polys.entries()) {
    const s = simple(p.pts); if (s) bad(name + ' piece ' + n + ': ' + s);
    for (const [x, y] of p.pts) if (x < B.X0 - 0.01 || x > B.X1 + 0.01 || y < B.Y0 - 0.01 || y > B.Y1 + 0.01) { bad(name + ' piece ' + n + ' outside the copper area'); break; } }
  for (let i = 0; i < polys.length; i++) for (let j = i + 1; j < polys.length; j++) {
    const a = polys[i], b = polys[j], d = minDist(a.pts, b.pts);
    if (a.k !== b.k && d < 49) bad(name + ' different nets only ' + d + ' mil apart');
    if (d === 0 || inPoly(...a.pts[0], b.pts) || inPoly(...b.pts[0], a.pts)) bad(name + ' pieces ' + i + ' and ' + j + ' overlap'); }
  for (const p of polys) for (const i of p.pins) if (!inPoly(pads[i].x, pads[i].y, p.pts)) bad(name + ' pin ' + i + ' not inside its pour');
  for (const p of polys) for (const q of polys) if (p.k !== q.k) for (const i of p.pins) if (inPoly(pads[i].x, pads[i].y, q.pts)) bad(name + ' pin ' + i + ' inside the other net');
}

const stats = [];
for (let t = 0; t < 25; t++) {
  const pads = [], far = (x, y) => pads.every(p => Math.hypot(p.x - x, p.y - y) > 120);
  // clusters: a few groups per net plus stragglers, the way real boards look
  for (const [k, n] of [[1, 19], [2, 17]]) { const centres = Array.from({ length: 2 + (t % 3) }, () => [B.X0 + 300 + rnd() * (B.X1 - B.X0 - 600), B.Y0 + 300 + rnd() * (B.Y1 - B.Y0 - 600)]);
    for (let i = 0, g = 0; i < n && g < 5000; g++) { const c = centres[i % centres.length], st = rnd() < 0.2;
      const x = st ? B.X0 + 100 + rnd() * (B.X1 - B.X0 - 200) : c[0] + (rnd() - 0.5) * 700, y = st ? B.Y0 + 100 + rnd() * (B.Y1 - B.Y0 - 200) : c[1] + (rnd() - 0.5) * 500;
      if (x > B.X0 + 80 && x < B.X1 - 80 && y > B.Y0 + 80 && y < B.Y1 - 80 && far(x, y)) { pads.push({ x: Math.round(x), y: Math.round(y), k }); i++; } } }
  const res = planRegions(pads, B, { G: 25, GAPC: 2, KR: 60, CORR: 2 });
  if (res.problems.length) bad('layout ' + t + ': ' + res.problems.join('; '));
  check('layout ' + t, pads, res);
  const pre = planRegions(pads, B, { G: 25, GAPC: 2, KR: 60, CORR: 2, prefer: 1 });   // +5V (net 1) kept whole first
  check('layout ' + t + ' prefer', pads, pre);
  if (pre.split && !res.pieces.every(p => p.k !== 1 || res.pieces.filter(q => q.k === 1).length === 1) === false) {}
  stats.push(res.traces + '/' + (pre.split ? 'x' : pre.traces));
}
console.log('random layouts: extra traces fewest / with +5V whole (x = not possible):', stats.join(' '));

// end to end: an interleaved board where the straight / corner split is poor
(async () => {
  const comps = [], add = (ref, x, y, net) => comps.push({ id: 'c' + comps.length, ref, pins: [['1', x, y, net]] });
  for (let i = 0; i < 6; i++) add('UA' + i, 300 + i * 250, -300, 'VDD');          // VDD row near the top-left
  for (let i = 0; i < 6; i++) add('UB' + i, 300 + i * 250, -800, '+5V');          // +5V row under it
  for (let i = 0; i < 5; i++) add('UC' + i, 3200 + i * 250, -2600, 'VDD');        // VDD group bottom-right
  for (let i = 0; i < 7; i++) add('UD' + i, 2800 + i * 250, -1200, '+5V');        // +5V row mid-right
  add('UE', 1200, -2800, 'VDD'); add('UF', 1500, -2800, '+5V');
  const made = [];
  const S = o => Object.assign({ toAsync: () => { throw new Error('no'); } }, o);
  const eda = {
    pcb_PrimitiveComponent: { getAll: async () => comps.map(c => S({ getState_PrimitiveId: () => c.id, getState_Designator: () => c.ref })),
      getAllPinsByPrimitiveId: async id => comps.find(c => c.id === id).pins.map(([n, x, y, net]) => S({ getState_PadNumber: () => n, getState_X: () => x, getState_Y: () => y, getState_Net: () => net, getState_Layer: () => 12 })) },
    pcb_PrimitivePolyline: { getAll: async () => [S({ getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', -200, 500, 5000, 4000, 0, 100] }) })] },
    pcb_PrimitivePour: { getAll: async () => made.map((m, i) => S({ getState_PrimitiveId: () => 'n' + i, getState_Layer: () => m.layer, getState_Net: () => m.net })),
      delete: async () => true, create: async (net, layer, pg, fill, silos, name) => { made.push({ net, layer, src: pg.src, name }); return {}; } },
    pcb_MathPolygon: { createPolygon: src => ({ src }) },
    pcb_Document: { beginCommandGroup: async () => ({ groupId: 'g' }), commitCommandGroup: async () => true },
  };
  const r = await aluBuild(eda, 'pours');
  if (r.problems.length) bad('P5 problems ' + JSON.stringify(r.problems));
  if (!/nearest-pin/.test(r.split)) bad('P5 did not choose the nearest-pin split: ' + JSON.stringify(r.options));
  const pads = comps.map(c => ({ x: c.pins[0][1], y: c.pins[0][2], k: c.pins[0][3] === '+5V' ? 1 : 2 }));
  const pieces = made.filter(m => m.layer === 15).map(m => { const p = [[m.src[0], m.src[1]]]; for (let i = 3; i < m.src.length; i += 2) p.push([m.src[i], m.src[i + 1]]);
    if (p.length > 1 && p[p.length - 1][0] === p[0][0] && p[p.length - 1][1] === p[0][1]) p.pop();
    return { k: m.net === '+5V' ? 1 : 2, pts: p, pins: pads.map((q, i) => i).filter(i => (pads[i].k === (m.net === '+5V' ? 1 : 2)) && inPoly(pads[i].x, pads[i].y, p)) }; });
  check('P5', pads, { pieces });
  const covered = new Set(pieces.flatMap(p => p.pins)); if (covered.size !== pads.length) bad('P5: ' + (pads.length - covered.size) + ' pins without copper');
  console.log('P5:', r.split, '|', JSON.stringify(r.options), '|', (r.pours || []).join('; '));
  console.log(fail ? fail + ' FAILED' : 'PASS');
  process.exit(fail ? 1 : 0);
})();
