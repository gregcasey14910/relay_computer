// Offline test: M1-M4 against a fake EasyEDA that uses the real library symbols and footprints (test/library.json, from
// easyeda.com 2026-12-27; C119304 and C282146 assumed equal to their series). Run: node mock_test.js
const { mzBuild } = require('./dist/mz_build.js'), D = require('./dist/data.json'), LIB = require('./test/library.json');
let fail = 0; const bad = m => { fail++; console.log('FAIL', m); }, ok = (c, m) => c ? console.log('ok  ', m) : bad(m);
const rot = (x, y, r) => { const a = r * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [x * c - y * s, x * s + y * c]; };
const G = o => Object.fromEntries(Object.entries(o).map(([k, v]) => ['getState_' + k, () => v]));
const keyOf = Object.fromEntries(D.parts.map(p => [p.ref, D.lib[p.key][0]]));

function sch(sheet) {
  const comps = [], wires = []; let id = 0;
  if (sheet) comps.push({ id: 'e1', pins: [], ref: '', name: 'NO_' + sheet, x: 574, y: -403 });
  const wrap = c => ({ getState_PrimitiveId: () => c.id, getState_Designator: () => c.ref, getState_X: () => c.x, getState_Y: () => c.y, getState_Name: () => c.name, getState_ComponentType: () => 'part' });
  const eda = { lib_Device: { getByLcscIds: async l => ({ lcsc: l, footprint: { x: 1 }, libraryUuid: 's' }), search: async () => [] }, lib_LibrariesList: { getSystemLibraryUuid: async () => 's' },
    sch_PrimitiveComponent: {
      create: async (d, x, y, _, r) => { const c = { id: 'c' + (++id), ref: '', x, y, name: d.lcsc, lcsc: d.lcsc, pins: LIB[d.lcsc].pins.map(([n, nm, px, py]) => { const [a, b] = rot(px, py, r); return { n, nm, x: x + a, y: y + b }; }) }; comps.push(c); return wrap(c); },
      getAll: async () => comps.map(wrap), modify: async (i, o) => { comps.find(c => c.id === i).ref = o.designator; },
      getAllPinsByPrimitiveId: async i => comps.find(c => c.id === i).pins.map(p => G({ PinName: p.nm, PinNumber: p.n, X: p.x, Y: p.y })),
      delete: async ids => { for (const i of [].concat(ids)) comps.splice(comps.findIndex(c => c.id === i), 1); },
      createNetFlag: async (k, net, x, y) => { const f = { id: 'f' + (++id), ref: '', name: net, x, y, pins: [] }; comps.push(f); return wrap(f); } },
    sch_PrimitiveWire: { create: async (ln, net) => { wires.push({ ln, net }); return G({ Net: net }); }, getAll: async () => wires.map(w => G({ Net: w.net })) } };
  return { eda, comps, wires };
}
function connectivity(m) {
  const par = {}, k = (x, y) => Math.round(x * 10) + ',' + Math.round(y * 10), f = a => par[a] === undefined ? (par[a] = a) : par[a] === a ? a : (par[a] = f(par[a])), u = (a, b) => { par[f(a)] = f(b); };
  const on = (x, y, [a, b, c, d]) => x >= Math.min(a, c) - .1 && x <= Math.max(a, c) + .1 && y >= Math.min(b, d) - .1 && y <= Math.max(b, d) + .1;
  const pins = m.comps.flatMap(c => c.pins.map(p => ({ ref: c.ref, led: D.parts.some(q => q.ref === c.ref && /LED/.test(q.key)), ...p }))), ends = [...pins, ...m.wires.flatMap(w => [{ x: w.ln[0], y: w.ln[1] }, { x: w.ln[2], y: w.ln[3] }])];
  for (const w of m.wires) { u(k(w.ln[0], w.ln[1]), 'N' + w.net); for (const p of ends) if (on(p.x, p.y, w.ln)) u(k(p.x, p.y), 'N' + w.net); }
  const nets = [...new Set(D.conn.map(c => c.net))]; for (let i = 0; i < nets.length; i++) for (let j = i + 1; j < nets.length; j++) if (f('N' + nets[i]) === f('N' + nets[j])) bad('SHORT ' + nets[i] + ' / ' + nets[j]);
  const AK = { A: /^(A|\+)$/, K: /^(K|C|-)$/ }, used = new Set();
  for (const c of D.conn) { const p = pins.find(q => q.ref === c.ref && (AK[c.pin] ? AK[c.pin].test(q.nm) : q.n === c.pin)); if (!p) { bad('no pin ' + c.ref + '-' + c.pin); continue; } used.add(p); if (f(k(p.x, p.y)) !== f('N' + c.net)) bad(c.ref + '-' + c.pin + ' not on ' + c.net); }
  for (const p of pins) if (!used.has(p) && nets.some(n => f(k(p.x, p.y)) === f('N' + n))) bad('unused pin on a net: ' + p.ref + '-' + p.n);
}

function pcb(opt = {}) {
  const netOf = (ref, n) => { const lc = keyOf[ref], nm = (LIB[lc].pins.find(p => p[0] === n) || [])[1]; const c = D.conn.find(c => c.ref === ref && (c.pin === n || (c.pin === 'A' && /^(A|\+)$/.test(nm)) || (c.pin === 'K' && /^(K|C|-)$/.test(nm)))); return c ? c.net : ''; };
  const cs = D.parts.map((p, i) => ({ id: 'p' + i, ref: p.ref, x: 6000 + i * 10, y: -3000, r: [0, 90, 180, 270][i % 4] })), S = { polys: [], fills: [], strs: [], groups: 0, lines: [], vias: [], pours: [], classes: [], col: { '+5V': { r: 220, g: 40, b: 40, alpha: 1 } } };
  const W = c => G({ PrimitiveId: c.id, Designator: c.ref, X: c.x, Y: c.y, Rotation: c.r }), PL = o => ({ ...G({ PrimitiveId: o.id, Layer: o.layer }), getState_Polygon: () => o.poly, getState_ComplexPolygon: () => undefined });
  if (opt.outline) S.polys.push({ id: 'o', layer: 11, poly: { getSource: () => ['R', 500, 900, 1000, 1000, 0, 0] } });
  if (opt.drop) cs.splice(cs.findIndex(c => c.ref === opt.drop), 1);
  const eda = { pcb_MathPolygon: { createPolygon: s => (s[0] === 'R' || s[0] === 'CIRCLE' || (s[2] === 'L' && s.slice(3).every(Number.isFinite) && s.length > 8) ? { getSource: () => s } : undefined) }, pcb_Document: { beginCommandGroup: async () => ({ groupId: 1 }), commitCommandGroup: async () => { S.groups++; return true; } },
    pcb_PrimitiveComponent: { getAll: async () => cs.map(W), modify: async (i, o) => { const c = cs.find(q => q.id === i); c.x = o.x; c.y = o.y; c.r = o.rotation; S.changed = 1; return W(c); },
      getAllPinsByPrimitiveId: async i => { const c = cs.find(q => q.id === i); return LIB[keyOf[c.ref]].pads.map(([n, x, y]) => { const [a, b] = rot(x * (opt.mirror === c.ref ? -1 : 1), y, c.r); let net = netOf(c.ref, n); if (opt.swapNet === c.ref) net = net === 'GND' ? '+5V' : 'GND'; return G({ PadNumber: n, Net: net, X: c.x + a, Y: c.y + b }); }); } },
    pcb_PrimitivePolyline: { getAll: async () => S.polys.map(PL), create: async (net, layer, poly) => { const o = { id: 'n', layer, poly }; S.polys.push(o); S.changed = 1; return PL(o); }, modify: async (i, o) => { S.polys[0].poly = o.polygon; S.changed = 1; return PL(S.polys[0]); } },
    pcb_PrimitiveFill: { getAll: async () => S.fills.map(PL), create: async (layer, poly) => { const o = { layer, poly }; S.fills.push(o); return PL(o); } },
    pcb_PrimitiveLine: { getAll: async () => S.lines.map(G), create: async (Net, Layer, x1, y1, x2, y2, w) => { if (![x1, y1, x2, y2, w].every(Number.isFinite)) throw Error('bad'); S.lines.push({ PrimitiveId: 'L' + S.lines.length, Net, Layer, StartX: x1, StartY: y1, EndX: x2, EndY: y2, LineWidth: w }); return {}; }, modify: async (i, o) => { S.lines.find(q => q.PrimitiveId === i).LineWidth = o.lineWidth; return {}; } },
    pcb_PrimitiveVia: { getAll: async () => S.vias.map(G), delete: async ids => { S.vias = S.vias.filter(v => !ids.includes(v.PrimitiveId)); return true; }, create: async (Net, X, Y, h, d) => { S.vias.push({ PrimitiveId: 'V' + (S.vn = (S.vn || 0) + 1), Net, X, Y, h, d }); return {}; } },
    pcb_PrimitivePour: { getAll: async () => S.pours.map(G), create: async (Net, Layer, p) => { const s = p.getSource(); if (s[0] !== s[s.length - 2] || s[1] !== s[s.length - 1]) throw Error('open ring'); S.pours.push({ Net, Layer }); return {}; }, rebuildCopperRegions: async () => S.pours },
    pcb_Layer: { getTheNumberOfCopperLayers: async () => opt.layers || 2 },
    pcb_Net: { getNetColor: async n => S.col[n], setNetColor: async (n, c) => { S.col[n] = c; return true; } },
    pcb_Drc: { getAllNetClasses: async () => S.classes, deleteNetClass: async n => { S.classes = S.classes.filter(c => c.name !== n); return true; }, createNetClass: async (name, nets, color) => { S.classes.push({ name, nets, color }); return true; }, getCurrentRuleConfiguration: async () => ({ name: 'x', config: { Physics: { Track: { a: 1 } } } }), check: async (a, b, v) => v ? (opt.drc || []) : !opt.drc },
    pcb_PrimitiveString: { getAll: async () => S.strs.map(G), create: async (l, x, y, t) => { S.strs.push({ Text: t, X: x, Y: y }); return {}; } } };
  return { eda, cs, S, netOf };
}

(async () => {
  let m = sch(), r = await mzBuild(m.eda, 'probe'); ok(!r.problems.length && !m.comps.length, 'M1 finds every pin of ' + Object.keys(D.lib).length + ' parts and leaves nothing behind ' + JSON.stringify(r.problems));
  for (const s of ['A4', 'A3', 'A2']) { m = sch(s); r = await mzBuild(m.eda, 'draw'); if (r.placed) break; console.log('     ' + s + ' refused:', r.problems[0].slice(0, 150)); }
  ok(!r.problems.length && r.placed === D.parts.length && r.wires === D.conn.length, 'M2 ' + r.placed + ' parts, ' + r.wires + ' stubs, ' + r.flags + ' flags; ' + r.sheet + ' ' + JSON.stringify(r.problems.slice(0, 4))); connectivity(m);
  r = await mzBuild(m.eda, 'draw'); ok(!r.placed, 'M2 refuses a page that is not empty');
  for (const o of [{}, { outline: 1 }]) { const b = pcb(o); r = await mzBuild(b.eda, 'placeCheck'); ok(!r.problems.length && !b.S.changed, 'M3 all fit, nothing changed ' + JSON.stringify(r.problems.slice(0, 5)));
    r = await mzBuild(b.eda, 'place'); ok(!r.problems.length && r.moved === D.parts.length && r.holes === 5 && b.S.groups === 1 && b.S.polys.length === 1 && JSON.stringify(b.S.polys[0].poly.getSource()) === '["R",0,4000,4000,4000,0,0]', 'M4 moved ' + r.moved + ', holes ' + r.holes + ', texts ' + r.texts + ', ' + r.outline + ', ' + r.rotations + ' ' + JSON.stringify(r.problems.slice(0, 5)));
    for (const ref of ['P4', 'P5', 'P6', 'P7']) { const c = b.cs.find(q => q.ref === ref), ps = LIB.C9140.pads.map(([n, x, y]) => { const [a, d] = rot(x, y, c.r); return { x: a, y: c.y + d, net: b.netOf(ref, n) }; });
      const right = ps.filter(p => p.x > 50), left = ps.filter(p => p.x < 50); if (c.r !== 180 || right.length !== 4 || !right.every(p => p.net === '+5V') || !left.every(p => p.net === 'GND')) bad(ref + ' +5 V not on the right two columns with the shroud north'); if (Math.max(...ps.map(p => p.y)) > 3945) bad(ref + ' too near the edge'); }
    for (const p of D.parts.filter(p => /^LED/.test(p.key))) { const c = b.cs.find(q => q.ref === p.ref), a = LIB[keyOf[p.ref]].pads.map(([n, x, y]) => ({ x: rot(x, y, c.r)[0], net: b.netOf(p.ref, n) })).sort((u, v) => u.x - v.x); if (a[0].net !== 'GND' || !/_A$/.test(a[1].net)) bad(p.ref + ': + not on the right'); }
    const n = b.S.strs.length; r = await mzBuild(b.eda, 'place'); ok(b.S.strs.length === n && b.S.fills.length === 5, 'M4 again adds no second holes or texts'); }
  { const b = pcb(); r = await mzBuild(b.eda, 'route'); ok(r.problems.length && !b.S.lines.length, 'M6 refuses before M4');
    await mzBuild(b.eda, 'place'); b.S.classes.push({ name: 'SIGNAL', nets: [], color: {} }); r = await mzBuild(b.eda, 'rules'); ok(!r.problems.length && b.S.classes.length === 4 && b.S.classes.every(c => c.color === null) && b.S.col['+5V'] === null, 'M5 ' + r.classes.join(', '));
    r = await mzBuild(b.eda, 'route'); ok(!r.problems.length && b.S.lines.length === D.route.tracks.length && b.S.vias.length === D.route.vias.length && b.S.pours.length === 3, 'M6 ' + JSON.stringify(r.onBoard) + ' ' + JSON.stringify(r.problems));
    const n = b.S.lines.length; b.S.pours.length = 0; r = await mzBuild(b.eda, 'route'); ok(!r.problems.length && b.S.pours.length === 3 && b.S.lines.length === n, 'M6 adds only missing areas'); r = await mzBuild(b.eda, 'route'); ok(b.S.lines.length === n && /copper already/.test(r.problems[0]), 'M6 again refuses'); r = await mzBuild(b.eda, 'drc'); ok(r.passed === true && r.compare.missingTracks === 0 && r.compare.missingVias === 0, 'M7 runs ' + JSON.stringify(r.compare));
    { const z = pcb({ drc: [{ name: 'Clearance Error', list: [{ name: 'Device to Device', list: [{ visible: true, ruleName: 'x', obj1: { typeName: 'c' } }] }] }, { name: 'Connection Error', list: [{ name: 'LJ1', list: [{ errorType: 'q', obj1: { typeName: 'Track', x: 1.234 } }] }] }] }); await mzBuild(z.eda, 'place'); await mzBuild(z.eda, 'route'); z.S.lines.splice(200, 1); r = await mzBuild(z.eda, 'drc'); ok(!r.passed && Object.keys(r.details)[0] === 'Connection Error' && r.compare.missingTracks === 1, 'M7 details ' + JSON.stringify(r.details)); }
    { const z = pcb({ drc: [{ name: 'Connection Error', list: [{ name: 'LJ1', list: [{}] }] }] }); r = await mzBuild(z.eda, 'repair'); ok(!z.S.lines.length && r.problems.length, 'M8 refuses an empty board'); await mzBuild(z.eda, 'place'); await mzBuild(z.eda, 'route');
      const nv = z.S.vias.length; z.S.vias = z.S.vias.filter(v => v.Net !== 'SDA'); z.S.lines.splice(200, 2); z.S.lines[3].LineWidth = 157; r = await mzBuild(z.eda, 'repair'); ok(!r.problems.length && z.S.vias.length === nv && r.did.tracksAdded === 2 && r.did.viasDeleted === 2 && r.did.viasMade === 4 && r.did.narrowed === 1, 'M8 ' + JSON.stringify(r.did)); }
    { const z = pcb(), L = t => (y, i) => '{"type":"' + t + '","ticket":' + i + ',"id":"e' + i + '"}||{"groupId":0,"layerId":' + y + ',"path":[1,2]}|', mk = k => ['{"type":"DOCHEAD","ticket":1}||{"docType":"FOOTPRINT","uuid":"' + k + '"}|', '{"type":"LAYER","ticket":2}||{"layerId":3}|', L('PAD')(12, 3), L('PAD')(12, 4), L('POLY')(3, 5), L('FILL')(3, 6), L('POLY')(48, 7), L('ATTR')(3, 8)].join('\n'), src = {}, cfg = {}, vis = {};
      const ga = z.eda.pcb_PrimitiveComponent.getAll; z.eda.pcb_PrimitiveComponent.getAll = async () => (await ga()).map(o => { const k = D.parts.find(p => p.ref === o.getState_Designator()).key; src[k] = src[k] || mk(k); return { ...o, getState_Footprint: () => ({ uuid: k, libraryUuid: 'q', name: k }) }; });
      z.eda.lib_Footprint = { getDocumentSource: async u => src[u], updateDocumentSource: async () => false, openInEditor: async u => { if (u === 'LED_G') return 'pcbstays'; ed.u = u; ed.s = src[u]; return 'tab'; } }; const ed = {}; let wrong = 0; z.eda.dmt_EditorControl = { closeDocument: async () => { ed.u = ''; } };
      z.eda.sys_FileManager = { getDocumentSource: async () => ed.u ? ed.s : '{"type":"DOCHEAD"}||{"docType":"PCB"}|', setDocumentSource: async s => { if (!ed.u) wrong++; ed.s = s; return true; } }; z.eda.pcb_Document.save = async () => { if (!ed.u) wrong++; src[ed.u] = ed.s; return true; }; z.eda.sys_Storage = { getExtensionUserConfig: async k => cfg[k], setExtensionUserConfig: async (k, v) => { cfg[k] = v; return true; } };
      z.eda.pcb_PrimitiveAttribute = { getAll: async () => D.parts.map(p => G({ Value: p.ref, Key: 'Designator', PrimitiveId: p.ref })), modify: async (i, o) => { vis[i] = o.valueVisible; return {}; } };
      r = await mzBuild(z.eda, 'silkOff'); const c1 = src.LED_R; ok(r.problems.length === 1 && /LED_G/.test(r.problems[0]) && !wrong && r.footprints.length === 5 && c1.split('\n').length === 6 && /"type":"ATTR"/.test(c1) && /"layerId":48/.test(c1) && Object.keys(vis).length === 22 && r.note === 'added', 'M10 ' + r.footprints[0] + '; ' + r.names);
      r = await mzBuild(z.eda, 'silkOff'); ok(src.LED_R === c1 && !wrong, 'M10 again changes nothing'); r = await mzBuild(z.eda, 'silkOn'); ok(src.LED_R === mk('LED_R') && !wrong && vis.LED3 === true, 'M11 puts everything back'); }
    r = await mzBuild(b.eda, 'silkProbe'); ok(!r.problems.length && Object.keys(r.leds).length === 5, 'M9 reads ' + Object.keys(r.leds).join(', '));
    const c = pcb({ layers: 4 }); await mzBuild(c.eda, 'place'); r = await mzBuild(c.eda, 'route'); ok(!c.S.lines.length, 'M6 refuses 4 layers');
    const e = pcb(); await mzBuild(e.eda, 'place'); e.cs.find(q => q.ref === 'R9').x += 40; r = await mzBuild(e.eda, 'route'); ok(!e.S.lines.length && /R9/.test(r.problems[0]), 'M6 refuses a moved part'); }
  { const b = pcb(); b.S.fills.push({ layer: 12, poly: { getSource: () => ['CIRCLE', 2398, 1114, 67] } }); r = await mzBuild(b.eda, 'place'); ok(r.problems.some(p => /1 old holes/.test(p)) && !b.S.changed, 'M4 refuses a board with a hole from v0.1.0'); }
  for (const [o, re] of [[{ mirror: 'P4' }, /P4: the footprint does not fit/], [{ swapNet: 'P6' }, /P6-\d+ is/], [{ drop: 'R7' }, /not on this PCB: R7/]]) { const b = pcb(o); r = await mzBuild(b.eda, 'place'); ok(r.problems.some(p => re.test(p)) && !b.S.changed, 'M4 refuses ' + JSON.stringify(o) + ', nothing changed'); }
  console.log(fail ? fail + ' FAILED' : 'PASS'); process.exit(fail ? 1 : 0);
})();
