// Offline test of alu_build.js (A1 probe + A2 draw) against a fake EasyEDA. Run: node mock_test.js
// The fake draws DIP symbols with pins on the left/right (origin = centre), headers with pins on one side, 2-pin parts
// horizontal at rot 0 (+-20 units). After A2 it rebuilds the connectivity from the wires (EasyEDA joins anything that
// touches) and compares it with design.py's connection list.
const { aluBuild } = require('./dist/alu_build.js');
let fail = 0; const bad = m => { fail++; console.log('FAIL', m); };

function symbol(lcsc) {
  const dip = n => { const ps = []; const h = n / 2;
    for (let i = 1; i <= h; i++) ps.push({ number: String(i), name: 'P' + i, x: -40, y: (h + 1) / 2 * 10 - i * 10 });
    for (let i = h + 1; i <= n; i++) ps.push({ number: String(i), name: 'P' + i, x: 40, y: (h + 1) / 2 * 10 - (n + 1 - i) * 10 });
    return ps; };
  const hdr = n => Array.from({ length: n }, (_, i) => ({ number: String(i + 1), name: String(i + 1), x: -20, y: (n - 1) * 5 - i * 10 }));
  return { C647352: dip(28), C347587: dip(20), C561300: dip(24), C492408: hdr(9), C492403: hdr(4), C9140: hdr(10),
    C87271: [{ number: '1', name: 'K', x: -20, y: 0 }, { number: '2', name: 'A', x: 20, y: 0 }], C124645: [{ number: '1', name: 'A', x: -20, y: 0 }, { number: '2', name: 'K', x: 20, y: 0 }], C88163: [{ number: '1', name: 'A', x: -20, y: 0 }, { number: '2', name: 'K', x: 20, y: 0 }] }[lcsc]
    || [{ number: '1', name: '1', x: -20, y: 0 }, { number: '2', name: '2', x: 20, y: 0 }];
}
function mkEda(sheet) {
  const comps = [], wires = [], flags = []; let id = 0;
  const rotp = (p, r) => { const a = r * Math.PI / 180; return { x: Math.round(p.x * Math.cos(a) - p.y * Math.sin(a)), y: Math.round(p.x * Math.sin(a) + p.y * Math.cos(a)) }; };
  const comp = (dev, x, y, rot) => { const c = { id: 'c' + (++id), dev, x, y, rot, ref: '',
    pins: symbol(dev.lcsc).map(p => Object.assign({}, p, (q => ({ x: x + q.x, y: y + q.y }))(rotp(p, rot)))) };
    c.getState_PrimitiveId = () => c.id; c.getState_Designator = () => c.ref; c.getState_X = () => c.x; c.getState_Y = () => c.y;
    c.getState_ComponentType = () => 'part'; c.getState_Name = () => dev.lcsc; return c; };
  if (sheet) { const f = { id: 'e1', pins: [], ref: '', dev: { lcsc: 'sheet' }, getState_PrimitiveId: () => 'e1', getState_Designator: () => '',
    getState_Name: () => 'NO_' + sheet, getState_ComponentType: () => 'sheet', getState_X: () => 574, getState_Y: () => -403 }; comps.push(f); }
  const eda = {
    lib_Device: { getByLcscIds: async l => ({ lcsc: l, footprint: { x: 1 }, libraryUuid: 'sys' }), search: async () => [] },
    lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
    sch_PrimitiveComponent: {
      create: async (dev, x, y, _, rot) => { const c = comp(dev, x, y, rot); comps.push(c); return c; },
      getAll: async () => comps.slice(),
      getAllPinsByPrimitiveId: async pid => comps.find(c => c.id === pid).pins.map(p => ({ getState_PinName: () => p.name, getState_PinNumber: () => p.number, getState_X: () => p.x, getState_Y: () => p.y })),
      modify: async (pid, o) => { comps.find(c => c.id === pid).ref = o.designator; },
      delete: async ids => { for (const i of [].concat(ids)) { const k = comps.findIndex(c => c.id === i); if (k >= 0) comps.splice(k, 1); } },
      createNetFlag: async (kind, net, x, y) => { const f = { id: 'f' + (++id), kind, net, x, y, ref: '', pins: [], dev: { lcsc: 'flag' },
        getState_PrimitiveId: () => f.id, getState_Designator: () => '', getState_ComponentType: () => 'netflag', getState_Name: () => net,
        getState_X: () => x, getState_Y: () => y }; flags.push(f); comps.push(f); return f; },
    },
    sch_PrimitiveWire: { create: async (ln, net) => { const w = { id: 'w' + (++id), ln, net }; w.getState_Net = () => net; w.getState_Line = () => ln.slice();
        w.getState_PrimitiveId = () => w.id; wires.push(w); return w; }, getAll: async () => wires.slice(),
      delete: async ids => { for (const i of [].concat(ids)) { const k = wires.findIndex(w => w.id === i); if (k >= 0) wires.splice(k, 1); } } },
  };
  return { eda, comps, wires, flags };
}

function check(m, D, label) {
  // connectivity: union-find over wire endpoints / pins that touch any wire
  const key = (x, y) => x + ',' + y, par = {};
  const f = a => (par[a] === undefined ? (par[a] = a) : par[a] === a ? a : (par[a] = f(par[a])));
  const u = (a, b) => { par[f(a)] = f(b); };
  const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) && px <= Math.max(x1, x2) && py >= Math.min(y1, y2) && py <= Math.max(y1, y2);
  const pts = []; for (const w of m.wires) { pts.push([w.ln[0], w.ln[1]], [w.ln[2], w.ln[3]]); u(key(w.ln[0], w.ln[1]), key(w.ln[2], w.ln[3])); }
  for (const c of m.comps) for (const p of c.pins) pts.push([p.x, p.y]);
  for (const w of m.wires) for (const [x, y] of pts) if (onS(x, y, w.ln)) u(key(x, y), key(w.ln[0], w.ln[1]));
  // same net name = joined (labels)
  const byNet = {}; for (const w of m.wires) { if (byNet[w.net]) u(key(w.ln[0], w.ln[1]), byNet[w.net]); else byNet[w.net] = key(w.ln[0], w.ln[1]); }
  const pinGroup = {}; for (const c of m.comps) for (const p of c.pins) pinGroup[c.ref + '-' + (['C87271', 'C124645', 'C88163'].includes(c.dev.lcsc) ? p.name : p.number)] = f(key(p.x, p.y));
  const want = {}; for (const cn of D.conn) (want[cn.net] = want[cn.net] || []).push(cn.ref + '-' + cn.pin);
  const groupNet = {};
  for (const [net, pins] of Object.entries(want)) {
    const gs = new Set(pins.map(p => pinGroup[p]));
    if (gs.size !== 1) bad(label + ': ' + net + ' split over ' + gs.size + ' groups');
    for (const g of gs) { if (groupNet[g] && groupNet[g] !== net) bad(label + ': ' + 'nets ' + net + ' and ' + groupNet[g] + ' are SHORTED'); groupNet[g] = net; }
  }
  // unconnected pins must not have joined anything
  const used = new Set(D.conn.map(c => c.ref + '-' + c.pin));
  for (const [p, g] of Object.entries(pinGroup)) if (!used.has(p) && groupNet[g]) bad(label + ': ' + p + ' (unused) touches net ' + groupNet[g]);
  const names = new Set(D.conn.map(c => c.net));
  for (const w of m.wires) if (!names.has(w.net)) { bad(label + ': wire with old net ' + w.net + ' left on the page'); break; }
  for (const c of m.comps) if (c.ref && !D.parts.some(p => p.ref === c.ref)) bad(label + ': part ' + c.ref + ' is not in the design');
  for (const fl of m.flags) if (m.comps.includes(fl) && !m.wires.some(w => (w.ln[2] === fl.x && w.ln[3] === fl.y) || (w.ln[0] === fl.x && w.ln[1] === fl.y))) { bad(label + ': orphan flag ' + fl.net); break; }
  return Object.keys(want).length;
}

(async () => {
  const D = require('./dist/data.json');
  // probe
  let m = mkEda(); let r = await aluBuild(m.eda, 'probe');
  if (r.problems.length) bad('probe problems ' + JSON.stringify(r.problems)); if (m.comps.length) bad('probe left parts');
  // draw on an A4 page: must refuse and place nothing
  m = mkEda('A4'); r = await aluBuild(m.eda, 'draw');
  if (r.placed || !r.problems.some(x => /Set the sheet size/.test(x))) bad('A4 page not refused: ' + JSON.stringify(r.problems));
  // draw on an A1 page: everything inside the frame (frame X/Y = bottom-right corner)
  m = mkEda('A1'); r = await aluBuild(m.eda, 'draw');
  { const [L, R, B, T] = [574 - 3311, 574, -403, -403 + 2339];
    for (const c of m.comps) for (const q of c.pins) if (q.x < L || q.x > R || q.y < B + 110 || q.y > T) { bad(c.ref + ' outside the frame'); break; } }
  if (r.problems.length) bad('draw problems ' + JSON.stringify(r.problems.slice(0, 8)));
  if (r.placed !== D.parts.length) bad('placed ' + r.placed + ' of ' + D.parts.length);
  check(m, D, 'A2');
  console.log(r.sheet); console.log('A2:', 'placed', r.placed, 'wires', r.wires, 'flags', r.flags);
  // A3: draw the OLD design (Rev 2a build), then update it to the current design
  for (const fx of ['rev2a', 'rev2b', 'rev2c']) { const old = require('./test/' + fx + '_alu_build.js'); const m2 = mkEda('A1'); console.log('A3 from ' + fx + ':');
    const r0 = await old.aluBuild(m2.eda, 'draw'); if (r0.problems.length) bad(fx + ' draw ' + JSON.stringify(r0.problems.slice(0, 4)));
    const r3 = await aluBuild(m2.eda, 'sync');
    if (r3.problems.length) bad('A3 problems ' + JSON.stringify(r3.problems.slice(0, 6)));
    const n = check(m2, D, 'A3');
    console.log('A3:', JSON.stringify(r3.summary)); console.log('   ', (r3.changes || []).join(' | ').slice(0, 400));
    const r4 = await aluBuild(m2.eda, 'sync');
    if (!(r4.changes || []).some(x => /nothing to change/.test(x))) bad('A3 second run still changes: ' + JSON.stringify(r4.changes));
    console.log('A3: nets checked', n, '- second run:', (r4.changes || []).join(' | ')); }
  console.log(fail ? fail + ' FAILED' : 'PASS');
  process.exit(fail ? 1 : 0);
})();
