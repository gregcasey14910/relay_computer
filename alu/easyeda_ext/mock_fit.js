// P7 / P8 against a board rebuilt from P6's CSV (test/alu_layout_2026-12-21.csv). Pins come from the CSV extents.
const fs = require('fs'), path = require('path');
const { aluBuild } = require('./dist/alu_build.js');
const rows = fs.readFileSync(path.join(__dirname, 'test', 'alu_layout_2026-12-21.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map(l => l.split(','));
const mk = st => { const o = { st }; return new Proxy(o, { get: (t, k) => typeof k === 'string' && k.startsWith('getState_') ? () => t.st[k.slice(9)] : t[k] }); };
const along = (a, b) => { const n = b - a; if (n < 1) return [a]; if (Math.abs(n / 100 - Math.round(n / 100)) < 0.05 && n >= 300) { const o = []; for (let v = a; v <= b + 1; v += 100) o.push(v); return o; } return [a, b]; };
function board(outlineKind) {
  const st = { comp: [], pins: {}, pad: [], via: [], fill: [], img: [], poly: [], pour: [] };
  for (const r of rows) { const [kind, name, x, y, rot, layer, x0, y0, x1, y1, net, , id] = r; const N = Number;
    if (kind === 'part') { const c = mk({ PrimitiveId: id, Designator: name, X: N(x), Y: N(y), Rotation: N(rot), Layer: 1 }); st.comp.push(c);
      const ps = []; if (N(x1) - N(x0) > 1 && N(y1) - N(y0) > 1) { for (const v of along(N(x0), N(x1))) ps.push([v, N(y0)], [v, N(y1)]); }
      else if (N(x1) - N(x0) > 1) along(N(x0), N(x1)).forEach(v => ps.push([v, N(y0)])); else along(N(y0), N(y1)).forEach(v => ps.push([N(x0), v]));
      st.pins[id] = ps.map(([px, py]) => ({ dx: px - N(x), dy: py - N(y) })); }
    else if (kind === 'via') st.via.push(mk({ PrimitiveId: id, X: N(x), Y: N(y), Net: net }));
    else if (kind === 'fill') st.fill.push(mk({ PrimitiveId: id, Layer: 12, Polygon: ['CIRCLE', N(x), N(y), 69] }));
    else if (kind === 'image') st.img.push(mk({ PrimitiveId: id, X: N(x), Y: N(y), Width: N(x1) - N(x0), Height: N(y1) - N(y0), Layer: 3 }));
    else if (kind === 'polyline' && name === 'outline') st.poly.push(mk({ PrimitiveId: id, Layer: 11, Polygon: outlineKind === 'R' ? ['R', -200, 500, 5000, 4000, 0, 0] : [-200, 500, 'L', 4800, 500, 4800, -3500, -200, -3500, -200, 500] })); }
  const pinsOf = id => { const c = st.comp.find(q => q.st.PrimitiveId === id), a = (c.st.Rotation - c.st._rot0) * Math.PI / 180 || 0;
    return st.pins[id].map(p => mk({ X: c.st.X + p.dx * Math.cos(a) - p.dy * Math.sin(a), Y: c.st.Y + p.dx * Math.sin(a) + p.dy * Math.cos(a) })); };
  st.comp.forEach(c => c.st._rot0 = c.st.Rotation);
  const modder = list => async (id, props) => { const o = list().find(q => q.st.PrimitiveId === id); if (!o) return false;
    for (const [k, v] of Object.entries(props)) o.st[k[0].toUpperCase() + k.slice(1)] = v; return true; };
  const eda = { st,
    pcb_PrimitiveComponent: { getAll: async () => st.comp, getAllPinsByPrimitiveId: async id => pinsOf(id), modify: modder(() => st.comp) },
    pcb_PrimitivePolyline: { getAll: async () => st.poly, modify: modder(() => st.poly) },
    pcb_PrimitiveFill: { getAll: async () => st.fill, modify: modder(() => st.fill) },
    pcb_PrimitiveImage: { getAll: async () => st.img, modify: modder(() => st.img) },
    pcb_PrimitiveVia: { getAll: async () => st.via }, pcb_PrimitivePad: { getAll: async () => st.pad },
    pcb_Document: { beginCommandGroup: async () => ({ groupId: 1 }), commitCommandGroup: async () => true } };
  return eda;
}
(async () => {
  let ok = true; const fail = m => { ok = false; console.log('FAIL', m); };
  for (const kind of ['R', 'pts']) {
    const eda = board(kind);
    const chk = await aluBuild(eda, 'fitCheck');
    if (chk.problems.length) { console.log(JSON.stringify(chk, null, 1)); fail(kind + ' check: ' + chk.problems.join(' ')); continue; }
    if (kind === 'R') console.log('check:', JSON.stringify({ via: chk.viasOnNewPins, off: chk.viasOffBoard, p4: chk.p4Body }));
    const r = await aluBuild(eda, 'fit');
    if (r.problems.length) { fail(kind + ' apply: ' + r.problems.join(' ')); continue; }
    if (r.outlineNow !== '4.00 x 4.00 in') fail(kind + ' outline ' + r.outlineNow);
    // everything (pins, holes) inside -200..3800, -3500..500
    for (const c of eda.st.comp) for (const p of await eda.pcb_PrimitiveComponent.getAllPinsByPrimitiveId(c.st.PrimitiveId))
      if (p.getState_X() > 3760 || p.getState_X() < -160) fail(c.st.Designator + ' pin x ' + p.getState_X());
    for (const f of eda.st.fill) if (f.st.Polygon[1] > 3700) fail('hole at ' + f.st.Polygon[1]);
    const img = eda.st.img[0].st; if (img.X !== 100 || img.Y !== 470 || img.Width !== 504) fail('logo ' + JSON.stringify(img));
    const again = await aluBuild(eda, 'fitCheck'); if (!/already 4 x 4/.test(again.problems.join(''))) fail('second run: ' + again.problems.join(''));
  }
  console.log(ok ? 'PASS' : 'FAILED');
})();
