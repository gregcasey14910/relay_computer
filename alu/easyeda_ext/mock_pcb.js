// Offline test of P1 (PCB placement) against a fake EasyEDA PCB. Run: node mock_pcb.js
// Footprints (mil, rotation 0) are deliberately NOT in the wanted orientation, so P1 must find the rotation itself:
// DIPs stand vertical with pin 1 top-left, axial parts lie horizontal, headers stand with pin 1 at the bottom.
// Rotation is counter-clockwise, Y up. The parts start stacked on one spot (as after Update PCB from schematic).
const { aluBuild } = require('./dist/alu_build.js');
const D = require('./dist/data.json');
let fail = 0; const bad = m => { fail++; console.log('FAIL', m); };

function fp(key) {
  const dip = (n, row) => { const h = n / 2, ps = [];
    for (let i = 1; i <= h; i++) ps.push({ n: String(i), x: -row / 2, y: (h - 1) * 50 - (i - 1) * 100 });           // left column, pin 1 top
    for (let i = h + 1; i <= n; i++) ps.push({ n: String(i), x: row / 2, y: (h - 1) * 50 - (n - i) * 100 });       // right column, bottom up
    return ps; };
  const col = n => Array.from({ length: n }, (_, i) => ({ n: String(i + 1), x: 0, y: -(n - 1) * 50 + i * 100 }));  // pin 1 at the bottom
  const two = d => [{ n: '1', x: -d, y: 0 }, { n: '2', x: d, y: 0 }];
  return { MCP23017: dip(28, 300), HCT244: dip(20, 300), LS181: dip(24, 600), HDR9: col(9), HDR4: col(4),
    IDC10: Array.from({ length: 10 }, (_, i) => ({ n: String(i + 1), x: i % 2 ? 50 : -50, y: 200 - Math.floor(i / 2) * 100 })),   // 1 top-left, 2 top-right
    R0_1206: two(60), R10K: two(150), R2K2: two(150), R1K: two(200), R330: two(200), C100N: two(50), C10U: two(50),
    LED: [{ n: '1', x: 50, y: 0 }, { n: '2', x: -50, y: 0 }], LED_Y: [{ n: '1', x: 50, y: 0 }, { n: '2', x: -50, y: 0 }],
    LED_G: [{ n: '1', x: 50, y: 0 }, { n: '2', x: -50, y: 0 }], HCT244: dip(20, 300) }[key];
}
const keyOf = Object.fromEntries(D.parts.map(p => [p.ref, p.key]));
const rot = (p, r) => { const a = r * Math.PI / 180; return { x: Math.round(p.x * Math.cos(a) - p.y * Math.sin(a)), y: Math.round(p.x * Math.sin(a) + p.y * Math.cos(a)) }; };
const comps = D.parts.map((p, i) => ({ id: 'p' + i, ref: p.ref, x: 1000, y: -2000, r: 0 }));
comps.push({ id: 'old1', ref: 'LO31', x: 0, y: 0, r: 0 });              // a Rev 1 leftover: must not be moved
const S = c => ({ getState_PrimitiveId: () => c.id, getState_Designator: () => c.ref, getState_X: () => c.x, getState_Y: () => c.y,
  getState_Rotation: () => c.r, toAsync: () => { throw new Error('no'); } });
const pads = c => (keyOf[c.ref] ? fp(keyOf[c.ref]) : [{ n: '1', x: 0, y: 0 }]).map(p => { const q = rot(p, c.r); return { n: p.n, x: c.x + q.x, y: c.y + q.y }; });
let groups = 0;
const eda = {
  pcb_PrimitiveComponent: {
    getAll: async () => comps.map(S),
    get: async id => S(comps.find(c => c.id === id)),
    modify: async (id, o) => { const c = comps.find(q => q.id === id); c.x = o.x; c.y = o.y; c.r = o.rotation; return S(c); },
    getAllPinsByPrimitiveId: async id => pads(comps.find(c => c.id === id)).map(p => ({ getState_PadNumber: () => p.n, getState_X: () => p.x, getState_Y: () => p.y })),
  },
  pcb_PrimitivePolyline: { getAll: async () => [{ getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', -200, 500, 5000, 7000, 0] }) }] },
  pcb_Document: { beginCommandGroup: async () => ({ groupId: 'g' }), commitCommandGroup: async () => { groups++; return true; } },
};

(async () => {
  const r = await aluBuild(eda, 'pcb');
  if (r.problems.length) bad('problems ' + JSON.stringify(r.problems.slice(0, 6)));
  if (r.placed !== D.parts.length) bad('moved ' + r.placed + ' of ' + D.parts.length);
  const old = comps.find(c => c.id === 'old1'); if (old.x || old.y) bad('Rev 1 leftover was moved');
  if (!/LO31/.test(r.notOurs || '')) bad('leftover not reported');
  // geometry: pad boxes (+40 mil) never overlap, all inside x -200 .. 4800, below the top edge 500
  const box = c => { const ps = pads(c); return { ref: c.ref, l: Math.min(...ps.map(p => p.x)) - 40, r: Math.max(...ps.map(p => p.x)) + 40,
    b: Math.min(...ps.map(p => p.y)) - 40, t: Math.max(...ps.map(p => p.y)) + 40 }; };
  const bs = comps.filter(c => keyOf[c.ref]).map(box);
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], c = bs[j];
    if (a.l < c.r && c.l < a.r && a.b < c.t && c.b < a.t) bad('overlap ' + a.ref + ' ' + c.ref); }
  for (const b of bs) if (b.l < -200 || b.r > 4800 || b.t > 500) bad(b.ref + ' off the board');
  // DIP rule: horizontal, pin 1 lower-left
  for (const c of comps.filter(c => ['MCP23017', 'HCT244', 'LS181', 'IDC10'].includes(keyOf[c.ref]))) {
    const ps = pads(c), p1 = ps.find(p => p.n === '1');
    if (p1.x !== Math.min(...ps.map(p => p.x)) || p1.y !== Math.min(...ps.map(p => p.y))) bad(c.ref + ' pin 1 not lower-left');
  }
  // LED resistors centred under their LED
  const cx = ref => { const b = box(comps.find(c => c.ref === ref)); return (b.l + b.r) / 2; };
  for (const [res, led] of Object.entries(D.pcb.rows[1].under)) if (Math.abs(cx(res) - cx(led)) > 5) bad(res + ' not under ' + led);
  if (groups !== 1) bad('not one undo step');
  console.log(r.boardNeeded);
  console.log(fail ? fail + ' FAILED' : 'PASS', '- moved', r.placed, 'rotations', JSON.stringify(r.rotations));
  process.exit(fail ? 1 : 0);
})();
