// Offline mock test of the DTL extension: G1 probe, G2 DTL_NAND2 gate, G3 DTL_DLATCH wiring.
// Usage: node mock_test.js   (after python build_eext.py)
const fs = require('fs'), path = require('path');
eval(fs.readFileSync(path.join(__dirname, '..', 'easyeda_ext', 'relay_build.js'), 'utf8') + ';global.relayBuild=relayBuild;');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };

// Pin names exactly as EasyEDA reported them in the G1 probe (10 Dec 2026)
const PINS = { C402212: [['2', 'A'], ['1', 'C']], C119347: [['2', '2'], ['1', '1']], C119324: [['2', '2'], ['1', '1']], C118536: [['3', 'C'], ['2', 'B'], ['1', 'E']] };
function makeEda(pins) {
  let id = 0, wid = 0; const sc = {}, wires = [];
  const pin = (n, nm, x, y) => ({ getState_PinName: () => nm, getState_PinNumber: () => n, getState_X: () => x, getState_Y: () => y });
  return { sc, wires, eda: {
    lib_Device: { getByLcscIds: async l => (pins[l] ? { uuid: 'u' + l, lcsc: l, footprint: { name: 'f' } } : undefined), search: async () => [] },
    lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
    sch_PrimitiveComponent: {
      create: async (d, x, y) => { const pid = 's' + (++id); sc[pid] = { l: d.lcsc, x, y, getState_PrimitiveId: () => pid, getState_X: () => x, getState_Y: () => y, getState_Designator: () => sc[pid].ref }; return sc[pid]; },
      modify: async (pid, p) => { if (p.designator) sc[pid].ref = p.designator; },
      delete: async ids => { for (const i of [].concat(ids)) delete sc[i]; },
      getAll: async () => Object.values(sc),
      getAllPinsByPrimitiveId: async pid => { const c = sc[pid]; return pins[c.l].map(([n, nm], i) => pin(n, nm, c.x + (i - 1) * 20, c.y)); } },
    sch_PrimitiveWire: { create: async (pts, net) => { wires.push({ id: 'w' + (++wid), net, pts }); return {}; }, getAll: async () => wires },
  } };
}

(async () => {
  let m = makeEda(PINS);
  const p = await relayBuild(m.eda, 'probe');
  ok(p.problems.length === 0 && Object.keys(m.sc).length === 0, 'G1 probe: 4 part types match, probe parts deleted. problems ' + JSON.stringify(p.problems));
  // Diode symbol with numbers only: must refuse to guess K/A
  m = makeEda(Object.assign({}, PINS, { C402212: [['1', ''], ['2', '']] }));
  const p2 = await relayBuild(m.eda, 'probe');
  ok(/C402212/.test(p2.problems.join()), 'G1 probe: diode without pin names reported, not guessed');
  // ---------- G2 DTL_NAND2: symbols that rotate (Y up, rotation counter-clockwise, mirror flips x first) ----------
  // Default shapes chosen so the builder MUST rotate: diode anode left (drawing wants cathode left on D1/D2),
  // resistor lying flat, transistor already upright.
  const GEO = { C402212: { A: [-20, 0], C: [20, 0] }, C119347: { 1: [-30, 0], 2: [30, 0] }, C119324: { 1: [-30, 0], 2: [30, 0] },
                C118536: { B: [-20, 0], C: [10, 20], E: [10, -20] } };
  const NUM = { A: '2', C: '1', B: '2', E: '1' };
  function geoEda() {
    let id = 0, wid = 0; const sc = {}, wires = [], syms = [];
    const xf = (c, [x, y]) => { if (c.mir) x = -x; const a = c.rot * Math.PI / 180; return [Math.round(c.x + x * Math.cos(a) - y * Math.sin(a)), Math.round(c.y + x * Math.sin(a) + y * Math.cos(a))]; };
    const pinsOfC = c => Object.entries(GEO[c.l]).map(([nm, xy]) => { const [x, y] = xf(c, xy); const isR = /^\d$/.test(nm);
      const num = isR ? nm : (c.l === 'C118536' ? { B: '2', C: '3', E: '1' }[nm] : NUM[nm]);
      return { getState_PinName: () => nm, getState_PinNumber: () => num, getState_X: () => x, getState_Y: () => y }; });
    return { sc, wires, syms, pinsOfC, eda: {
      lib_Device: { getByLcscIds: async l => ({ uuid: 'u' + l, lcsc: l, footprint: { name: 'f' } }), search: async () => [] },
      lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
      sch_PrimitiveComponent: {
        create: async (d, x, y, sub, rot, mir) => { const pid = 's' + (++id); sc[pid] = { l: d.lcsc, x, y, rot: rot || 0, mir: !!mir, getState_PrimitiveId: () => pid, getState_X: () => x, getState_Y: () => y, getState_Designator: () => sc[pid].ref }; return sc[pid]; },
        modify: async (pid, p) => { if (p.designator) sc[pid].ref = p.designator; },
        delete: async ids => { for (const i of [].concat(ids)) delete sc[i]; },
        getAll: async () => Object.values(sc),
        getAllPinsByPrimitiveId: async pid => pinsOfC(sc[pid]),
        createNetPort: async (dir, net, x, y) => { syms.push(['port', net, x, y]); return {}; },
        createNetFlag: async (kind, net, x, y) => { syms.push([kind, net, x, y]); return {}; } },
      sch_PrimitiveWire: {
        create: async (pts, net) => { for (let i = 0; i + 3 < pts.length; i += 2) if (pts[i] !== pts[i + 2] && pts[i + 1] !== pts[i + 3]) return undefined;   // diagonal: fail like EasyEDA
          wires.push({ net, pts }); return {}; },
        getAll: async () => wires },
    } };
  }
  const g = geoEda();
  const d = await relayBuild(g.eda, 'dtlnand2');
  ok(d.problems.length === 0, 'G2 DTL_NAND2: no problems ' + JSON.stringify(d.problems) + ' orientation ' + JSON.stringify(d.orientation));
  ok(d.placed === 6 && Object.keys(g.sc).length === 6, 'G2: 6 parts on the sheet, every trial part deleted (' + Object.keys(g.sc).length + ' left)');
  // Every pin must sit on a wire of its own net; every net's wires must touch each other
  const onSeg = (px, py, w) => { for (let i = 0; i + 3 < w.pts.length; i += 2) { const [x1, y1, x2, y2] = w.pts.slice(i, i + 4);
    if (px >= Math.min(x1, x2) && px <= Math.max(x1, x2) && py >= Math.min(y1, y2) && py <= Math.max(y1, y2)) return true; } return false; };
  const NET = {}; for (const n of [['D1', 'K', 'A'], ['D1', 'A', 'AND_IN'], ['D2', 'K', 'B'], ['D2', 'A', 'AND_IN'], ['D3', 'A', 'AND_IN'], ['D3', 'K', 'BASE'],
    ['R1', '1', 'VCC'], ['R1', '2', 'AND_IN'], ['R2', '1', 'VCC'], ['R2', '2', 'Y'], ['Q1', 'B', 'BASE'], ['Q1', 'C', 'Y'], ['Q1', 'E', 'GND']]) NET[n[0] + '.' + n[1]] = n[2];
  const badPins = [];
  for (const c of Object.values(g.sc)) for (const p of g.pinsOfC(c)) {
    const role = p.getState_PinName() === 'C' && c.l === 'C402212' ? 'K' : p.getState_PinName();
    const net = NET[c.ref + '.' + role], x = p.getState_X(), y = p.getState_Y();
    if (!g.wires.some(w => w.net === net && onSeg(x, y, w))) badPins.push(c.ref + '.' + role + '@' + x + ',' + y);
    const wrong = g.wires.filter(w => w.net !== net && onSeg(x, y, w)).map(w => w.net);
    if (wrong.length) badPins.push(c.ref + '.' + role + ' touches ' + wrong.join(','));
  }
  ok(!badPins.length, 'G2: every pin on a wire of its own net, none on another net ' + JSON.stringify(badPins));
  const split = [];
  for (const net of new Set(g.wires.map(w => w.net))) {
    const ws = g.wires.filter(w => w.net === net), grp = ws.map((_, i) => i);
    const find = i => grp[i] === i ? i : (grp[i] = find(grp[i]));
    const ends = w => [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 2], w.pts[w.pts.length - 1]]];
    ws.forEach((a, i) => ws.forEach((b, j) => { if (i !== j && ends(a).some(([x, y]) => onSeg(x, y, b))) grp[find(i)] = find(j); }));
    if (new Set(ws.map((_, i) => find(i))).size > 1) split.push(net);
  }
  if (process.env.DBG) console.log(JSON.stringify(g.wires));
  ok(!split.length && d.wires === 10, 'G2: ' + d.wires + ' wires, each net in one piece ' + JSON.stringify(split));
  ok(g.syms.length === 5, 'G2: ports A, B, Y and VCC / GND flags placed: ' + JSON.stringify(g.syms));
  const pos = r => Object.values(g.sc).find(c => c.ref === r);
  ok(pos('D1').y > pos('D2').y && pos('R1').y > pos('D1').y && pos('Q1').x > pos('D3').x && pos('R2').y > pos('Q1').y,
    'G2 layout like the drawing: D1 above D2, R1 above the node, Q1 right of D3, R2 above Q1');
  const d2 = await relayBuild(g.eda, 'dtlnand2');
  ok(d2.placed === 0 && /not empty/.test(d2.problems.join()), 'G2 on a page that is not empty: refused');

  // ---------- G3 DTL_DLATCH: four DTL_NAND2 block symbols (body 140 x 140 like the builder's box, pins A/B left, Y right) ----------
  {
    let id = 0; const sc = {}, wires = [], ports = [];
    const NP = { A: [-40, 120], B: [-40, 100], Y: [180, 120] };
    const pinsAt = c => Object.entries(NP).map(([nm, [x, y]], i) => ({ getState_PinName: () => nm, getState_PinNumber: () => String(i + 1), getState_X: () => c.x + x, getState_Y: () => c.y + y }));
    const eda = {
      sch_Primitive: { getPrimitivesBBox: async ids => { const c = sc[ids[0]]; return { minX: c.x - 40, maxX: c.x + 180, minY: c.y, maxY: c.y + 140 }; } },
      sch_PrimitiveComponent: {
        modify: async (pid, p) => { if (p.designator) sc[pid].ref = p.designator; },
        delete: async ids => { for (const i of [].concat(ids)) delete sc[i]; },
        getAll: async () => Object.values(sc),
        getAllPinsByPrimitiveId: async pid => pinsAt(sc[pid]),
        createNetPort: async (dir, net, x, y) => { ports.push(net); return {}; } },
      sch_PrimitiveWire: {
        create: async (pts, net) => { for (let i = 0; i + 3 < pts.length; i += 2) if (pts[i] !== pts[i + 2] && pts[i + 1] !== pts[i + 3]) return undefined; wires.push({ net, pts }); return {}; },
        getAll: async () => wires },
    };
    function checkLatch(tag) {
    const NETL = { U1: { A: 'D', B: 'E', Y: 'S_N' }, U2: { A: 'S_N', B: 'E', Y: 'R_N' }, U3: { A: 'S_N', B: 'QN', Y: 'Q' }, U4: { A: 'Q', B: 'R_N', Y: 'QN' } };
    const segs = w => { const s = []; for (let i = 0; i + 3 < w.pts.length; i += 2) s.push(w.pts.slice(i, i + 4)); return s; };
    const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) && px <= Math.max(x1, x2) && py >= Math.min(y1, y2) && py <= Math.max(y1, y2);
    const bad = [];
    for (const c of Object.values(sc)) for (const p of pinsAt(c)) {
      const net = NETL[c.ref][p.getState_PinName()], x = p.getState_X(), y = p.getState_Y();
      if (!wires.some(w => w.net === net && segs(w).some(s => onS(x, y, s)))) bad.push(c.ref + '.' + p.getState_PinName() + ' not on ' + net);
      const wrong = wires.filter(w => w.net !== net && segs(w).some(s => onS(x, y, s))).map(w => w.net);
      if (wrong.length) bad.push(c.ref + '.' + p.getState_PinName() + ' touches ' + wrong.join(','));
    }
    ok(!bad.length, tag + ' G3: every gate pin on its own net only ' + JSON.stringify(bad));
    const split = [];
    for (const net of new Set(wires.map(w => w.net))) {
      const ws = wires.filter(w => w.net === net), grp = ws.map((_, i) => i), find = i => grp[i] === i ? i : (grp[i] = find(grp[i]));
      const ends = w => [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 2], w.pts[w.pts.length - 1]]];
      ws.forEach((a, i) => ws.forEach((b, j) => { if (i !== j && ends(a).some(([x, y]) => segs(b).some(s => onS(x, y, s)))) grp[find(i)] = find(j); }));
      if (new Set(ws.map((_, i) => find(i))).size > 1) split.push(net);
    }
    ok(!split.length && JSON.stringify([...new Set(wires.map(w => w.net))].sort()) === JSON.stringify(['D', 'E', 'Q', 'QN', 'R_N', 'S_N']), tag + ' G3: nets D E S_N R_N Q QN, each in one piece ' + JSON.stringify(split));
    // no wire through a gate body (strict inside of the 140 x 140 box)
    const through = [];
    for (const c of Object.values(sc)) for (const w of wires) for (const [x1, y1, x2, y2] of segs(w)) {
      const inX = v => v > c.x && v < c.x + 140, inY = v => v > c.y && v < c.y + 140;
      if (y1 === y2 && inY(y1) && Math.max(x1, x2) > c.x && Math.min(x1, x2) < c.x + 140) through.push(c.ref + ' ' + w.net);
      if (x1 === x2 && inX(x1) && Math.max(y1, y2) > c.y && Math.min(y1, y2) < c.y + 140) through.push(c.ref + ' ' + w.net);
    }
    ok(!through.length, tag + ' G3: no wire through a gate body ' + JSON.stringify(through));
    let cross = 0;
    for (let i = 0; i < wires.length; i++) for (let j = i + 1; j < wires.length; j++) if (wires[i].net !== wires[j].net)
      for (const a of segs(wires[i])) for (const b of segs(wires[j])) {
        const h = a[1] === a[3] ? a : b[1] === b[3] ? b : null, v = h === a ? b : a;
        if (!h || v[0] !== v[2]) continue;
        if (v[0] > Math.min(h[0], h[2]) && v[0] < Math.max(h[0], h[2]) && h[1] > Math.min(v[1], v[3]) && h[1] < Math.max(v[1], v[3])) cross++;
      }
    ok(cross === 1, tag + ' G3: exactly one wire crossing (the Q / QN feedback X), found ' + cross);
    ok(JSON.stringify(ports.sort()) === JSON.stringify(['D', 'E', 'Q', 'QN']), tag + ' G3: ports D, E, Q, QN');
    }
    // four blocks placed by hand (not in a neat grid)
    const put = (x, y) => { const pid = 'h' + (++id); sc[pid] = { x, y, getState_PrimitiveId: () => pid, getState_X: () => x, getState_Y: () => y, getState_ComponentType: () => 'block_symbol', getState_Designator: () => sc[pid].ref || 'CBB?' }; };
    put(1010, 380); put(300, 400); put(1000, 700); put(310, 690);
    const H = await relayBuild(eda, 'dtldlatch');
    ok(H.problems.length === 0 && wires.length > 0, 'G3 hand-placed: wired, problems ' + JSON.stringify(H.problems) + ' layout ' + JSON.stringify(H.layout));
    const refAt = Object.fromEntries(Object.values(sc).map(c => [c.ref, c.x + ',' + c.y]));
    ok(refAt.U1 === '310,690' && refAt.U2 === '300,400' && refAt.U3 === '1000,700' && refAt.U4 === '1010,380', 'G3 hand-placed: U1..U4 by position ' + JSON.stringify(refAt));
    checkLatch('hand-placed');
    const L2 = await relayBuild(eda, 'dtldlatch');
    ok(L2.problems.length > 0 && /wires/.test(L2.problems.join()), 'G3 on a page that already has wires: refused');
    // too close together: refused with a move hint
    for (const k of Object.keys(sc)) delete sc[k]; wires.length = 0;
    put(300, 400); put(300, 700); put(560, 400); put(560, 700);
    const T = await relayBuild(eda, 'dtldlatch');
    ok(wires.length === 0 && /further right/.test(T.problems.join()), 'G3 hand-placed too close: refused with a hint ' + JSON.stringify(T.problems));
    // empty page and the extension cannot place: tells the user to place by hand
    for (const k of Object.keys(sc)) delete sc[k];
    const E = await relayBuild(eda, 'dtldlatch');
    ok(/by hand/.test(E.problems.join()) && Object.keys(sc).length === 0, 'G3 on an empty page: asks for four hand-placed blocks');
  }

  // ---------- G4-G6: hand-placed blocks joined by named stubs ----------
  {
    const GEOM = { NAND2: { A: [-40, 120], B: [-40, 100], Y: [180, 120] },
                   DLATCH: { D: [-40, 120], E: [-40, 100], Q: [180, 120], QN: [180, 100] },
                   MUX: { A: [-40, 160], B: [-40, 140], S: [-40, 120], E: [-40, 100], Q: [180, 160], QN: [180, 140] } };
    function pageEda() {
      let id = 0; const sc = {}, wires = [], ports = [];
      const pinsAt = c => Object.entries(GEOM[c.kind]).map(([nm, [x, y]], i) => ({ getState_PinName: () => nm, getState_PinNumber: () => String(i + 1), getState_X: () => c.x + x, getState_Y: () => c.y + y }));
      const put = (kind, x, y) => { const pid = 'b' + (++id); sc[pid] = { kind, x, y, getState_PrimitiveId: () => pid, getState_X: () => x, getState_Y: () => y, getState_ComponentType: () => 'block_symbol', getState_Designator: () => sc[pid].ref || 'CBB?' }; return sc[pid]; };
      return { sc, wires, ports, put, pinsAt, eda: {
        sch_PrimitiveComponent: { modify: async (pid, p) => { if (p.designator) sc[pid].ref = p.designator; }, getAll: async () => Object.values(sc),
          getAllPinsByPrimitiveId: async pid => pinsAt(sc[pid]), createNetPort: async (dir, net, x, y) => { ports.push([dir, net, x, y]); return {}; } },
        sch_PrimitiveWire: { create: async (pts, net) => { wires.push({ net, pts }); return {}; }, getAll: async () => wires } } };
    }
    // net of every block pin, read back from the stubs (a stub starts on the pin)
    const netOf = (m, c, pin) => { const p = m.pinsAt(c).find(q => q.getState_PinName() === pin); const w = m.wires.filter(w => w.pts[0] === p.getState_X() && w.pts[1] === p.getState_Y()); return w.length === 1 ? w[0].net : '?' + w.length; };

    // G4: four NAND2 in a column (not in order on the page), latch to the right
    const m = pageEda();
    m.put('NAND2', 300, 300); m.put('DLATCH', 900, 600); m.put('NAND2', 300, 900); m.put('NAND2', 310, 500); m.put('NAND2', 300, 700);
    const r4 = await relayBuild(m.eda, 'dtl2muxlatch');
    ok(r4.problems.length === 0 && r4.wires === 16 && m.ports.length === 6, 'G4 DTL_2MUX_LATCH: 16 wires, 6 ports, problems ' + JSON.stringify(r4.problems) + ' ports ' + JSON.stringify(m.ports.map(p => p[1])));
    const U = {}; for (const c of Object.values(m.sc)) U[c.ref] = c;
    ok(U.U1.y === 900 && U.U2.y === 700 && U.U3.y === 500 && U.U4.y === 300 && U.U5.kind === 'DLATCH', 'G4: U1..U4 top to bottom, U5 = latch');
    // simulate: NAND per block, latch D input must equal S ? B : A
    const nets = {}; for (const c of Object.values(m.sc)) for (const pin of Object.keys(GEOM[c.kind])) nets[c.ref + '.' + pin] = netOf(m, c, pin);
    let simOk = true;
    for (let v = 0; v < 8; v++) {
      const val = { A: v & 1, B: (v >> 1) & 1, S: (v >> 2) & 1 };
      for (let k = 0; k < 4; k++) for (const u of ['U1', 'U2', 'U3', 'U4']) {
        const a = val[nets[u + '.A']], b = val[nets[u + '.B']];
        if (a !== undefined && b !== undefined) val[nets[u + '.Y']] = (a & b) ? 0 : 1;
      }
      if (val[nets['U5.D']] !== (val.S ? val.B : val.A)) simOk = false;
    }
    ok(simOk, 'G4: latch D = S ? B : A for all 8 input combinations ' + JSON.stringify(nets));
    const pl = m.ports.filter(p => p[1] === 'A' || p[1] === 'B' || p[1] === 'S');
    ok(new Set(m.ports.map(p => p[2] + ',' + p[3])).size === 6, 'G4: no two ports on the same spot');
    const again = await relayBuild(m.eda, 'dtl2muxlatch');
    ok(again.problems.length > 0 && /wires/.test(again.problems.join()), 'G4 on a page that already has wires: refused');

    // G5: 16 bits on one page, two columns of 8 + two inverters (placed out of order)
    const pg = pageEda();
    for (let i = 7; i >= 0; i--) { pg.put('MUX', 2000, 3000 - i * 300); pg.put('MUX', 400, 3000 - i * 300); }
    const invR = pg.put('NAND2', 2000, 3400), invL = pg.put('NAND2', 400, 3400);
    const r5 = await relayBuild(pg.eda, 'dtlreg16');
    ok(r5.problems.length === 0 && r5.wires === 102 && pg.ports.length === 68, 'G5 16-bit page: 102 wires, 68 ports, problems ' + JSON.stringify(r5.problems));
    const at = (x, y) => Object.values(pg.sc).find(c => c.x === x && c.y === y);
    ok(at(400, 3000).ref === 'BIT15' && at(400, 900).ref === 'BIT8' && at(2000, 3000).ref === 'BIT7' && at(2000, 900).ref === 'BIT0', 'G5: left column BIT15..BIT8, right column BIT7..BIT0');
    ok(netOf(pg, at(400, 900), 'Q') === 'Q8' && netOf(pg, at(2000, 3000), 'A') === 'A7' && netOf(pg, at(400, 2100), 'S') === 'S_H' && netOf(pg, at(2000, 2100), 'S') === 'S_L'
       && netOf(pg, at(400, 1200), 'E') === 'E_H' && netOf(pg, at(2000, 1200), 'E') === 'E_L', 'G5: nets per bit, S_H / E_H on the left, S_L / E_L on the right');
    ok(invL.ref === 'INV_H' && netOf(pg, invL, 'A') === 'HOLD_H' && netOf(pg, invL, 'Y') === 'E_H' && invR.ref === 'INV_L' && netOf(pg, invR, 'B') === 'HOLD_L' && netOf(pg, invR, 'Y') === 'E_L',
      'G5: INV_H = NAND(HOLD_H, HOLD_H) -> E_H, INV_L = NAND(HOLD_L, HOLD_L) -> E_L');
    ok(['S_H', 'S_L', 'HOLD_H', 'HOLD_L'].every(n => pg.ports.filter(p => p[1] === n).length === 1) && !pg.ports.some(p => /^E_/.test(p[1])), 'G5: one port each for S_H, S_L, HOLD_H, HOLD_L; no E ports');
    const r5b = await relayBuild(pg.eda, 'dtlreg16');
    ok(r5b.problems.length > 0 && /wires/.test(r5b.problems.join()), 'G5 on a page that already has wires: refused');
    const one = pageEda(); for (let i = 0; i < 16; i++) one.put('MUX', 400, 6000 - i * 300); one.put('NAND2', 400, 6400); one.put('NAND2', 900, 6400);
    const r9 = await relayBuild(one.eda, 'dtlreg16');
    ok(one.wires.length === 0 && /two clear columns/.test(r9.problems.join()), 'G5 with all 16 in one column: refused, nothing drawn');
    const few = pageEda(); for (let i = 0; i < 8; i++) few.put('MUX', 400, 3000 - i * 300); few.put('NAND2', 400, 3400);
    const r7 = await relayBuild(few.eda, 'dtlreg16');
    ok(few.wires.length === 0 && /16 DTL_2MUX_LATCH/.test(r7.problems.join()), 'G5 with 8 blocks: refused, nothing drawn');

    // G9: a broken register page (stubs + ports from G5, some stray wires) is cleared and redrawn with the bus names
    {
      const pg9 = pageEda(), ed = pg9.eda; let wn = 0;
      const W = {}, P = {};
      ed.sch_PrimitiveWire = { create: async (pts, net) => { const id = 'w' + (++wn); W[id] = { net, pts, getState_PrimitiveId: () => id }; return W[id]; }, getAll: async () => Object.values(W),
        delete: async ids => { for (const i of [].concat(ids)) delete W[i]; } };
      ed.sch_PrimitiveComponent.createNetPort = async (dir, net, x, y) => { const id = 'p' + (++wn); P[id] = { net, getState_PrimitiveId: () => id, getState_ComponentType: () => 'netport', getState_Name: () => net }; pg9.sc[id] = P[id]; return P[id]; };
      ed.sch_PrimitiveComponent.delete = async ids => { for (const i of [].concat(ids)) { delete pg9.sc[i]; delete P[i]; } };
      for (let i = 7; i >= 0; i--) { pg9.put('MUX', 2000, 3000 - i * 300); pg9.put('MUX', 400, 3000 - i * 300); }
      pg9.put('NAND2', 2000, 3400); pg9.put('NAND2', 400, 3400);
      await relayBuild(ed, 'dtlreg16');
      await ed.sch_PrimitiveWire.create([5000, 5000, 5100, 5000], 'D_DBUS7');      // a misplaced G8 wire
      const r9b = await relayBuild(ed, 'rebuild16');
      const ws = Object.values(W), ps = Object.values(P);
      const pinNet = (c, pin) => { const p = pg9.pinsAt(c).find(q => q.getState_PinName() === pin); const w = ws.filter(w => w.pts[0] === p.getState_X() && w.pts[1] === p.getState_Y()); return w.length === 1 ? w[0].net : '?' + w.length; };
      const at9 = (x, y) => Object.values(pg9.sc).find(c => c.kind && c.x === x && c.y === y);
      ok(r9b.problems.length === 0 && r9b.cleared.wires === 103 && r9b.cleared.ports === 68 && ws.length === 102 && ps.length === 68, 'G9: cleared 103 wires + 68 ports, redrew 102 wires + 68 ports, problems ' + JSON.stringify(r9b.problems));
      ok(pinNet(at9(400, 3000), 'A') === 'D_ABUSF' && pinNet(at9(400, 3000), 'B') === 'D_DBUS7' && pinNet(at9(2000, 3000), 'B') === 'D_DBUS7' && pinNet(at9(2000, 900), 'A') === 'D_ABUS0' && pinNet(at9(400, 900), 'A') === 'D_ABUS8',
        'G9: BIT15 A = D_ABUSF, B = D_DBUS7; BIT7 B = D_DBUS7; BIT0 A = D_ABUS0; BIT8 A = D_ABUS8');
      ok(!ws.some(w => /^[AB]\d/.test(w.net)) && !ps.some(p => /^[AB]\d/.test(p.net)) && pinNet(at9(400, 3000), 'Q') === 'REG15' && pinNet(at9(2000, 900), 'Q') === 'REG0' && pinNet(at9(2000, 900), 'QN') === 'QN0' && !ws.some(w => w.pts[0] === 5000), 'G9: no A0/B0 names left, Q15 -> REG15, Q0 -> REG0, QN0 kept, the stray wire is gone');
      ok(pinNet(at9(400, 2100), 'S') === 'D_ENH' && pinNet(at9(2000, 2100), 'S') === 'D_ENL' && ps.filter(p => p.net === 'D_ENH').length === 1 && !ws.some(w => /^S_/.test(w.net)), 'G9: S of the high byte = D_ENH, low byte = D_ENL (one port each), no S_H / S_L left');
      pg9.put('R', 9000, 9000); { const k = Object.keys(pg9.sc).pop(); pg9.sc[k].getState_ComponentType = () => 'part'; pg9.sc[k].getState_Designator = () => 'R1'; }
      const before = Object.keys(W).length, r9c = await relayBuild(ed, 'rebuild16');
      ok(/not blocks or ports/.test(r9c.problems.join()) && Object.keys(W).length === before, 'G9 with a stray part on the page: refused, nothing deleted');
    }
  }

  // ---------- G6: rename nets on one page ----------
  {
    // ports as EasyEDA 4.1 behaves: modify() changes a hidden net value but NOT the visible Name
    const W = [], C = {}; let pid = 0;
    const wire = (id, net) => { const w = { id, net, getState_PrimitiveId: () => id, getState_Net: () => w.net }; W.push(w); };
    const port = (id, name, t, x, y) => { C[id] = { name, net: name, t, x, y, getState_PrimitiveId: () => id, getState_ComponentType: () => C[id].t,
      getState_Name: () => C[id].name, getState_Net: () => C[id].net, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => 0 }; };
    const mkEda = () => ({ sch_PrimitiveWire: { getAll: async () => W, modify: async (id, p) => { W.find(w => w.id === id).net = p.net; } },
      sch_PrimitiveComponent: { getAll: async () => Object.values(C), get: async id => C[id], modify: async (id, p) => { if (p.net) C[id].net = p.net; },
        createNetPort: async (dir, name, x, y) => { const id = 'new' + (++pid); port(id, name, 'netport', x, y); C[id].dir = dir; return C[id]; },
        delete: async ids => { for (const i of [].concat(ids)) delete C[i]; } } });
    for (let i = 0; i < 16; i++) { wire('wa' + i, 'A' + i); wire('wb' + i, 'B' + i); wire('wq' + i, 'Q' + i); port('pa' + i, 'A' + i, 'netport', 100, i * 30); }
    port('pq', 'Q3', 'netport', 900, 0);
    wire('wl', 'D_LDL'); wire('wh', 'D_LDH'); wire('we', 'D_ENL'); port('pv', 'VCC', 'netflag', 0, 0); port('u1', '', 'part', 0, 0);
    const eda6 = mkEda();
    const r6 = await relayBuild(eda6, 'netrename');
    const net = id => W.find(w => w.id === id).net;
    const portAt = (x, y) => Object.values(C).find(c => c.t === 'netport' && c.x === x && c.y === y);
    ok(r6.problems.length === 0 && r6.total.wires === 34 && r6.total.ports === 16, 'G6: 34 wires renamed, 16 ports replaced, problems ' + JSON.stringify(r6.problems));
    ok(net('wa0') === 'D_ABUS0' && net('wa10') === 'D_ABUSA' && net('wa15') === 'D_ABUSF' && portAt(100, 11 * 30).name === 'D_ABUSB' && !C.pa11, 'G6: A0 -> D_ABUS0, A10 -> D_ABUSA, A15 -> D_ABUSF (hex); port A11 replaced by a D_ABUSB port at the same spot');
    ok(portAt(100, 0).dir === 'IN' && C.pq.name === 'Q3' && Object.values(C).filter(c => c.t === 'netport').length === 17, 'G6: new ports are IN, Q3 port untouched, no extra ports');
    // G7 on a page where v1.4.0 already ran: wires renamed, ports show the old Name with the new hidden Net
    for (let i = 0; i < 4; i++) { port('old' + i, 'A' + (12 + i), 'netport', 300, i * 30); C['old' + i].net = 'D_ABUS' + 'CDEF'[i]; }
    const r7 = await relayBuild(mkEda(), 'portfix');
    ok(r7.problems.length === 0 && r7.portsReplaced === 4 && portAt(300, 90).name === 'D_ABUSF' && !C.old3 && r7.samplePort && r7.samplePort.Name, 'G7: 4 stale A12-A15 ports replaced (D_ABUSF at the same spot), sample port state reported');
    const r7b = await relayBuild(mkEda(), 'portfix');
    ok(/no port named/.test(r7b.problems.join()), 'G7 run twice: nothing left to fix, says so');
    ok(net('wb3') === 'D_DBUS3' && net('wb8') === 'D_DBUS0' && net('wb15') === 'D_DBUS7', 'G6: B0-7 and B8-15 both -> D_DBUS0-7');
    ok(net('wl') === 'HOLD_L' && net('wh') === 'HOLD_H' && net('we') === 'D_ENL' && net('wq5') === 'Q5' && C.pv.net === 'VCC', 'G6: D_LDL/D_LDH -> HOLD_L/HOLD_H; D_ENL, Q5, VCC untouched');
    const r6b = await relayBuild(eda6, 'netrename');
    ok(/nothing on this page matched/.test(r6b.problems.join()), 'G6 run twice: second run finds nothing and says so');
  }

  // ---------- G8: redraw the stub wire on each renamed port ----------
  {
    const W = {}, C = {}; let n = 0;
    const mkW = (line, net) => { const id = 'w' + (++n); W[id] = { line, net, getState_PrimitiveId: () => id, getState_Net: () => W[id].net, getState_Line: () => W[id].line }; return W[id]; };
    const port = (id, name, x, y) => { C[id] = { getState_PrimitiveId: () => id, getState_ComponentType: () => 'netport', getState_Name: () => name, getState_X: () => x, getState_Y: () => y }; };
    port('p1', 'D_DBUS7', 100, 50); port('p2', 'D_ABUSF', 100, 80); port('p3', 'Q15', 900, 50);
    mkW([100, 50, 210, 50], 'D_DBUS7');      // reads the new name, still shows B15 in EasyEDA
    mkW([100, 80, 140, 80], 'D_ABUSF'); mkW([900, 50, 860, 50], 'Q15'); mkW([300, 300, 400, 300], 'S_H');
    const eda8 = { sch_PrimitiveComponent: { getAll: async () => Object.values(C) },
      sch_PrimitiveWire: { getAll: async () => Object.values(W), create: async (line, net) => mkW(line, net), delete: async ids => { for (const i of [].concat(ids)) delete W[i]; } } };
    const r8 = await relayBuild(eda8, 'wirefix');
    const ws = Object.values(W);
    ok(r8.problems.length === 0 && r8.redrawn === 2 && ws.length === 4 && ws.some(w => w.net === 'D_DBUS7' && w.line[2] === 210) && ws.some(w => w.net === 'Q15') && ws.some(w => w.net === 'S_H'),
      'G8: 2 stubs on D_ name ports redrawn with the same line, Q15 and S_H wires untouched, problems ' + JSON.stringify(r8.problems));
  }

  // ---------- G10: Conns page, W_ABUS -> REG bus, W_DBUS removed ----------
  {
    const W = {}, C = {}; let n = 0;
    const mkW = (line, net) => { const id = 'w' + (++n); W[id] = { line, net, getState_PrimitiveId: () => id, getState_Net: () => W[id].net }; return W[id]; };
    // MCP23017 symbol: GPB 1-8 on the left, GPA 21-28 on the right (x 200), pin 21 at the top
    const mcp = (ref, x0) => { C[ref] = { ref, x0, getState_PrimitiveId: () => ref, getState_Designator: () => ref, getState_ComponentType: () => 'part',
      pins: [...Array(8)].map((_, i) => ({ n: String(i + 1), nm: 'GPB' + i, x: x0, y: 800 - i * 10 })).concat([...Array(8)].map((_, i) => ({ n: String(21 + i), nm: 'GPA' + i, x: x0 + 200, y: 800 - i * 10 }))) }; };
    mcp('U2', 0); mcp('U3', 1000); mcp('U4', 2000);
    for (let i = 0; i < 8; i++) { mkW([200, 800 - i * 10, 260, 800 - i * 10], 'W_DBUS' + (7 - i)); mkW([1200, 800 - i * 10, 1260, 800 - i * 10], 'W_ABUS' + (7 - i)); mkW([2200, 800 - i * 10, 2260, 800 - i * 10], 'W_ABUS' + 'FEDCBA98'[i]); }
    mkW([0, 800, -60, 800], 'D_DBUS0'); mkW([0, 0, 60, 0], 'HOLD_L');
    C.pw = { getState_PrimitiveId: () => 'pw', getState_ComponentType: () => 'netport', getState_Name: () => 'W_DBUS3' };
    const eda10 = { sch_PrimitiveComponent: { getAll: async () => Object.values(C), getAllPinsByPrimitiveId: async id => C[id].pins.map(p => ({ getState_PinName: () => p.nm, getState_PinNumber: () => p.n, getState_X: () => p.x, getState_Y: () => p.y })),
        delete: async ids => { for (const i of [].concat(ids)) delete C[i]; } },
      sch_PrimitiveWire: { getAll: async () => Object.values(W), create: async (line, net) => mkW(line, net), delete: async ids => { for (const i of [].concat(ids)) delete W[i]; } } };
    const r10 = await relayBuild(eda10, 'conns');
    const ws = Object.values(W), at = (x, y) => ws.filter(w => w.line[0] === x && w.line[1] === y).map(w => w.net).join();
    ok(r10.problems.length === 0 && r10.deleted.wires === 24 && r10.deleted.ports === 1 && r10.wires === 16 && ws.length === 18, 'G10: 24 W_ wires + 1 port deleted, 16 REG stubs drawn, problems ' + JSON.stringify(r10.problems));
    ok(at(1200, 800) === 'REG7' && at(1200, 730) === 'REG0' && at(2200, 800) === 'REG15' && at(2200, 730) === 'REG8' && ws.filter(w => /^REG/.test(w.net)).every(w => w.line[2] > w.line[0]) && ws.every(w => w.net !== 'W_DBUS0') && at(0, 800) === 'D_DBUS0' && at(0, 0) === 'HOLD_L',
      'G10: U3 GPA0 = REG7, GPA7 = REG0; U4 GPA0 = REG15, GPA7 = REG8; stubs point away from the chip; D_DBUS0 / HOLD_L untouched');
    const e2 = { sch_PrimitiveComponent: { getAll: async () => [], delete: async () => {} }, sch_PrimitiveWire: { getAll: async () => [], delete: async () => {} } };
    ok(/not on this page/.test((await relayBuild(e2, 'conns')).problems.join()), 'G10 on a page without U3 / U4: refused, nothing changed');
  }

  // ---------- G11: U2 rewire ----------
  for (const guard of [false, true]) {
    const W = {}, C = {}; let n = 0;
    const mkW = (line, net) => { const id = 'w' + (++n); W[id] = { line, net, getState_PrimitiveId: () => id, getState_Net: () => W[id].net, getState_Line: () => W[id].line }; return W[id]; };
    const P = (nm, num, x, y) => ({ nm, n: num, x, y });
    const mcp = (ref, x0) => { C[ref] = { ref, getState_PrimitiveId: () => ref, getState_Designator: () => ref, getState_ComponentType: () => 'part',
      pins: [...Array(8)].map((_, i) => P('GPB' + i, String(i + 1), x0, 800 - i * 10)).concat([...Array(8)].map((_, i) => P('GPA' + i, String(21 + i), x0 + 60, 800 - i * 10)), [...Array(6)].map((_, i) => P('X', String(9 + i), x0, 720 - i * 10)), [...Array(6)].map((_, i) => P('X', String(15 + i), x0 + 60, 720 - i * 10))) }; };
    mcp('U2', 0); mcp('U3', 1000); mcp('U7', 2000);
    const led = (ref, x) => { C[ref] = { ref, getState_PrimitiveId: () => ref, getState_Designator: () => ref, getState_ComponentType: () => 'part', pins: [P('A', '2', x, 500), P('K', '1', x, 480)] }; };
    [1, 2, 3, 4].forEach(f => led('LEDF' + f, 2500 + f * 50));
    C.port = { getState_PrimitiveId: () => 'port', getState_ComponentType: () => 'netport', getState_Name: () => 'D_DBUS3', getState_X: () => -100, getState_Y: () => 570 };
    for (let i = 0; i < 8; i++) { const y = 800 - i * 10, x = -70 - i * 10; mkW([0, y, x, y, x, y - 200], 'D_DBUS' + i); }
    ['D_LDL', 'D_ENL', 'D_LDH', 'D_ENH'].forEach((nm, i) => mkW([2000, 800 - i * 10, 1940, 800 - i * 10], nm));
    // LEDs: U7 GPA0 -> LEDF4, GPA1 -> LEDF1 (L-shaped, two segments each), GPB6 -> LEDF2, GPB7 -> LEDF3
    mkW([2060, 800, 2700, 800], ''); mkW([2700, 800, 2700, 500], '');
    mkW([2060, 790, 2550, 790], ''); mkW([2550, 790, 2550, 500], '');
    mkW([2000, 740, 1900, 740, 1900, 600, 2600, 600, 2600, 500], ''); mkW([2000, 730, 1890, 730, 1890, 590, 2650, 590, 2650, 500], '');
    mkW([1000, 800, 950, 800], 'D_ABUS0');                                // U3 untouched
    if (guard) mkW([0, 730, 0, 600, 1000, 600, 1000, 790], 'D_DBUS7');   // a U2 wire that also reaches U3-2: must be left alone
    const eda11 = { sch_PrimitiveComponent: { getAll: async () => Object.values(C), getAllPinsByPrimitiveId: async id => C[id].pins.map(p => ({ getState_PinName: () => p.nm, getState_PinNumber: () => p.n, getState_X: () => p.x, getState_Y: () => p.y })),
        delete: async ids => { for (const i of [].concat(ids)) delete C[i]; } },
      sch_PrimitiveWire: { getAll: async () => Object.values(W), create: async (line, net) => mkW(line, net), delete: async ids => { for (const i of [].concat(ids)) delete W[i]; } } };
    const r = await relayBuild(eda11, 'u2rewire');
    const ws = Object.values(W), at = (x, y) => ws.filter(w => w.line[0] === x && w.line[1] === y).map(w => w.net).join();
    if (!guard) {
      ok(r.problems.length === 0 && r.deleted.wires === 18 && r.deleted.ports === 1 && r.wires === 20, 'G11: 18 old wires + 1 port deleted, 20 stubs drawn, problems ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.deleted));
      ok(at(0, 800) === 'D_DBUS0' && at(0, 730) === 'D_DBUS7' && at(60, 730) === 'HOLD_L' && at(60, 740) === 'D_ENL' && at(60, 750) === 'HOLD_H' && at(60, 760) === 'D_ENH'
        && at(60, 770) === 'LED_F4' && at(60, 800) === 'LED_F1' && at(2700, 500) === 'LED_F4' && at(2550, 500) === 'LED_F1' && at(1000, 800) === 'D_ABUS0'
        && ws.every(w => !/^D_L|^\$|^$/.test(w.net)) && ws.filter(w => w.line[0] === 0).every(w => w.line[2] === -60) && at(2700, 500) && ws.find(w => w.line[0] === 2700 && w.line[1] === 500).line[3] === 560,
        'G11: GPB0-7 = D_DBUS0-7 pointing left, GPA7-4 = HOLD_L/D_ENL/HOLD_H/D_ENH, GPA3-0 = LED_F4..1, LED stubs point up off the anode, U3 untouched');
    } else {
      ok(r.notDeleted && r.notDeleted.length === 1 && /U3-2/.test(r.notDeleted[0]) && ws.some(w => w.line[3] === 600), 'G11 guard: a U2 wire group that also reaches U3 is left alone and reported ' + JSON.stringify(r.notDeleted));
    }
  }

  // ---------- G12: SOIC -> DIP swap ----------
  for (const kind of ['same', 'shift', 'diff']) {
    const C = {}; let n = 0;
    const SOIC = (x, y) => [...Array(28)].map((_, i) => ({ n: String(i + 1), x: x + (i < 14 ? 0 : 60), y: y - (i < 14 ? i : 27 - i) * 10 }));
    const DIP = (x, y) => kind === 'same' ? SOIC(x, y) : kind === 'shift' ? SOIC(x + 30, y - 20) : SOIC(x, y).map((p, i) => ({ n: p.n, x: p.x + (i % 2) * 10, y: p.y }));
    const mk = (lcsc, ref, x, y) => { const id = 'c' + (++n); C[id] = { lcsc, ref, x, y, getState_PrimitiveId: () => id, getState_Designator: () => C[id].ref, getState_X: () => x, getState_Y: () => y, getState_ComponentType: () => 'part' }; return C[id]; };
    mk('C47023', 'U2', 0, 800); mk('C47023', 'U3', 1000, 800); mk('C47023', 'U4', 2000, 800); mk('C47023', 'U7', 3000, 800);
    const eda12 = { lib_Device: { getByLcscIds: async l => (l === 'C647352' ? { lcsc: l, libraryUuid: 'sys' } : undefined) },
      sch_PrimitiveComponent: { getAll: async () => Object.values(C),
        create: async (d, x, y) => { const c = mk(d.lcsc, '?', x, y); return c; },
        modify: async (id, p) => { if (p.designator) C[id].ref = p.designator; },
        delete: async ids => { for (const i of [].concat(ids)) delete C[i]; },
        getAllPinsByPrimitiveId: async id => { const c = C[id]; return (c.lcsc === 'C47023' ? SOIC(c.x, c.y) : DIP(c.x, c.y)).map(p => ({ getState_PinName: () => 'P' + p.n, getState_PinNumber: () => p.n, getState_X: () => p.x, getState_Y: () => p.y })); } } };
    const r = await relayBuild(eda12, 'swapsp');
    const cs = Object.values(C), dips = cs.filter(c => c.lcsc === 'C647352').map(c => c.ref).sort().join();
    if (kind === 'diff') ok(r.swapped.length === 0 && r.kept.length === 3 && cs.length === 4 && !dips, 'G12 different DIP pinout: all three old SOIC parts kept, no stray DIP left ' + JSON.stringify(r.kept));
    else ok(r.problems.length === 0 && dips === 'U2,U3,U4' && cs.length === 4 && cs.find(c => c.ref === 'U7').lcsc === 'C47023'
      && cs.filter(c => c.lcsc === 'C647352').every(c => (((c.x % 1000) + 1000) % 1000 === (kind === 'same' ? 0 : 970))), 'G12 (' + kind + '): U2, U3, U4 now C647352 on the old pin spots, U7 untouched ' + JSON.stringify(r.problems));
  }

  // ---------- G13: VCC regulator ----------
  for (const capNames of [['+', '-'], ['1', '2'], ['X', 'Y']]) {
    const C = {}, W = [], F = []; let n = 0;
    const SYM = { C32833: [['1', 'GND', 0, -20], ['2', 'VOUT', 30, 0], ['3', 'VIN', -30, 0], ['4', 'VOUT', 30, 0]], C88807: [['1', capNames[0], 0, 20], ['2', capNames[1], 0, -20]], X: [['1', 'A', 0, 0], ['2', 'B', 100, 0]] };
    const mk = (l, x, y, ref) => { const id = 'c' + (++n); C[id] = { l, x, y, ref, getState_PrimitiveId: () => id, getState_Designator: () => C[id].ref, getState_ComponentType: () => 'part' }; return C[id]; };
    mk('X', 0, 500, 'U1'); mk('X', 300, 600, 'C1'); mk('X', 300, 700, 'C2');
    W.push({ line: [400, 600, 900, 600], net: 'SDA', getState_Line: () => [400, 600, 900, 600] });
    const eda13 = { lib_Device: { getByLcscIds: async l => (SYM[l] ? { lcsc: l, libraryUuid: 'sys' } : undefined), search: async () => [] },
      lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
      sch_PrimitiveComponent: { getAll: async () => Object.values(C), create: async (d, x, y) => mk(d.lcsc, x, y, '?'), createNetFlag: async (k, net, x, y) => { F.push(k + ':' + net + '@' + x + ',' + y); return {}; },
        modify: async (id, p) => { if (p.designator) C[id].ref = p.designator; }, delete: async ids => { for (const i of [].concat(ids)) delete C[i]; },
        getAllPinsByPrimitiveId: async id => SYM[C[id].l].map(([num, nm, dx, dy]) => ({ getState_PinName: () => nm, getState_PinNumber: () => num, getState_X: () => C[id].x + dx, getState_Y: () => C[id].y + dy })) },
      sch_PrimitiveWire: { getAll: async () => W, create: async (line, net) => { W.push({ line, net }); return {}; } } };
    const r = await relayBuild(eda13, 'vccreg');
    const cs = Object.values(C), nets = W.slice(1).map(w => w.net + '@' + w.line[0] + ',' + w.line[1]).sort();
    if (capNames[0] !== 'X') ok(r.problems.length === 0 && cs.length === 6 && cs.some(c => c.ref === 'U2' && c.l === 'C32833') && cs.some(c => c.ref === 'C3') && cs.some(c => c.ref === 'C4') && r.wires === 7 && F.length === 7 && F.includes('Ground:GND@1300,540') && F.includes('Power:VCC@1370,600') && F.includes('Power:+5V@1100,660')
      && JSON.stringify(nets) === JSON.stringify(['+5V@1100,620', '+5V@1270,600', 'GND@1100,580', 'GND@1300,580', 'GND@1500,580', 'VCC@1330,600', 'VCC@1500,620'].sort()) || false,
      'G13: U2 LD1117AV33 + C3 / C4 placed right of the page, IN=+5V OUT=VCC GND, caps on +5V and VCC ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(nets));
    else ok(cs.length === 3 && W.length === 1 && /\+ \/ -/.test(r.problems.join()), 'G13: capacitor pins with unknown names (X / Y) - not guessed, parts removed, no wires ' + JSON.stringify(r.problems));
  }

  // ---------- G14: wire an LD1117 + 2 caps that are already on the page; plain wire with a net name refused -> plain wire + flag ----------
  {
    const C = {}, W = [], F = []; let n = 0;
    const SYM = { REG: [['3', 'VIN', -30, 0], ['1', 'GND', 0, -20], ['2', 'VOUT', 30, 0]], CAP: [['1', '1', -10, 0], ['2', '2', 10, 0]] };
    const mk = (k, name, ref, x, y) => { const id = 'c' + (++n); C[id] = { k, x, y, getState_PrimitiveId: () => id, getState_Designator: () => ref, getState_Name: () => name, getState_ComponentType: () => 'part' }; };
    mk('REG', 'LD1117AV33', 'U5', 1000, 500); mk('CAP', '25TWL10MEFC5X11', 'C8', 1000, 300); mk('CAP', '25TWL10MEFC5X11', 'C7', 1000, 700); mk('CAP', '10uF 0805', 'C1', 0, 0);
    const eda14 = { sch_PrimitiveComponent: { getAll: async () => Object.values(C), createNetFlag: async (k, net, x, y) => { F.push(k + ':' + net + '@' + x + ',' + y); return {}; },
        getAllPinsByPrimitiveId: async id => (SYM[C[id].k] || [['1', '1', 0, 0], ['2', '2', 10, 0]]).map(([num, nm, dx, dy]) => ({ getState_PinName: () => nm, getState_PinNumber: () => num, getState_X: () => C[id].x + dx, getState_Y: () => C[id].y + dy })) },
      sch_PrimitiveWire: { getAll: async () => W, create: async (line, net) => { if (net) throw new Error('power net name not allowed on a wire'); W.push({ line }); return {}; } } };
    const r = await relayBuild(eda14, 'vccwire');
    ok(r.problems.length === 0 && r.wires === 7 && r.flags === 7 && W.length === 7 && r.errors.length === 7 && /C7 10uF/.test(r.added.inputCap) && /C8/.test(r.added.outputCap)
      && F.includes('Power:+5V@930,500') && F.includes('Power:VCC@1070,500') && F.includes('Ground:GND@1000,440') && F.includes('Power:+5V@950,700') && F.includes('Ground:GND@1050,700') && F.includes('Power:VCC@950,300'),
      'G14: existing U5 / C7 / C8 wired; wire names refused -> plain wires + 7 flags, tie broken by designator (C7 = input) ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(F));
  }

  // ---------- G15: copy the bit 15 LED to bits 14..0 ----------
  {
    const C = {}, W = [], F = []; let n = 0;
    const QX = 500, QY = b => 2000 - b * 100;
    const SYM = { BLK: [['5', 'Q', 0, 0], ['6', 'QN', 0, -20]], LED: [['2', 'A', -20, 0], ['1', 'K', 20, 0]], RES: [['1', '1', -30, 0], ['2', '2', 30, 0]] };
    const mk = (k, ref, x, y, extra) => { const id = 'c' + (++n); C[id] = Object.assign({ k, ref, x, y, getState_PrimitiveId: () => id, getState_Designator: () => C[id].ref, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => 0, getState_ComponentType: () => 'part' }, extra || {}); return C[id]; };
    for (let b = 0; b < 16; b++) mk('BLK', 'BIT' + b, QX, QY(b));
    mk('LED', 'LEDR15', QX + 120, QY(15) - 40, { getState_SupplierId: () => 'C2286' });
    mk('RES', 'RLED15', QX + 250, QY(15) - 40, { getState_SupplierId: () => 'C23179' });
    mk('GNDF', 'GND?', QX + 330, QY(15) - 40, { getState_ComponentType: () => 'netflag' });
    W.push({ line: [QX + 60, QY(15), QX + 60, QY(15) - 40, QX + 100, QY(15) - 40], getState_Line: () => [QX + 60, QY(15), QX + 60, QY(15) - 40, QX + 100, QY(15) - 40] });
    const KIND = { C2286: 'LED', C23179: 'RES' };
    const eda15 = { lib_Device: { getByLcscIds: async l => (KIND[l] ? { lcsc: l, libraryUuid: 'sys' } : undefined), search: async () => [] },
      lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
      sch_PrimitiveComponent: { getAll: async () => Object.values(C), create: async (d, x, y) => mk(KIND[d.lcsc], '?', x, y),
        modify: async (id, p) => { if (p.designator) C[id].ref = p.designator; },
        createNetFlag: async (k, net, x, y) => { F.push(net + '@' + x + ',' + y); return {}; },
        getAllPinsByPrimitiveId: async id => (SYM[C[id].k] || []).map(([num, nm, dx, dy]) => ({ getState_PinName: () => nm, getState_PinNumber: () => num, getState_X: () => C[id].x + dx, getState_Y: () => C[id].y + dy })) },
      sch_PrimitiveWire: { getAll: async () => W, create: async (line, net) => { W.push({ line, net }); return {}; } } };
    const r = await relayBuild(eda15, 'regleds');
    const leds = Object.values(C).filter(c => /^LEDR\d+$/.test(c.ref)), w3 = W.filter(w => w.net === 'REG3');
    ok(r.problems.length === 0 && r.done.length === 15 && leds.length === 16 && F.length === 15 && r.wires === 45 && F.includes('GND@830,1660')
      && w3.length === 1 && JSON.stringify(w3[0].line) === JSON.stringify([560, 1700, 560, 1660, 600, 1660])
      && Object.values(C).some(c => c.ref === 'RLED3' && c.x === 750 && c.y === 1660) && W.some(w => !w.net && JSON.stringify(w.line) === JSON.stringify([640, 1660, 720, 1660])),
      'G15: LEDR0-14 / RLED0-14 + GND flags placed like bit 15; REG3 taps the REG line at the same x, LED -> R -> GND wired ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.template));
    const r2 = await relayBuild(eda15, 'regleds');
    ok(r2.done.length === 0 && r2.skipped.length === 15, 'G15 run twice: every bit already has its LED - nothing added');
  }

  // ---------- G16: PCB capture ----------
  {
    const mkC = (des, x, y, rot) => ({ getState_PrimitiveId: () => des, getState_Designator: () => des, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => rot, getState_Layer: () => 1 });
    const parts = [mkC('Q1$BIT15/U1', 1000, 1000, 90), mkC('D1$BIT15/U1', 900, 1000, 90), mkC('R1$BIT15/U1', 950, 1000, 270), mkC('Q1$BIT14/U1', 5000, 5000, 0)];
    const line = (x1, y1, x2, y2, net) => ({ getState_StartX: () => x1, getState_StartY: () => y1, getState_EndX: () => x2, getState_EndY: () => y2, getState_LineWidth: () => 10, getState_Layer: () => 1, getState_Net: () => net });
    const eda16 = { pcb_PrimitiveComponent: { getAll: async () => parts, getAllPinsByPrimitiveId: async id => [{ getState_X: () => parts.find(p => p.getState_PrimitiveId() === id).getState_X(), getState_Y: () => 1000, getState_Net: () => 'N1' }] },
      pcb_SelectControl: { getAllSelectedPrimitives_PrimitiveId: async () => [] },
      pcb_PrimitiveLine: { getAll: async () => [line(900, 1000, 1000, 1000, 'N1'), line(4000, 4000, 4100, 4000, 'N1'), line(900, 1000, 950, 1000, 'OTHER')] } };
    const r = await relayBuild(eda16, 'pcbcapture');
    ok(r.problems.length === 0 && r.cell.length === 3 && r.reference === 'Q1$BIT15/U1' && r.cell.some(c => c.role === 'D1' && c.dx === -100 && c.rot === 90) && r.tracks.length === 1 && r.tracks[0].x1 === -100,
      'G16: nothing selected -> the 3 $BIT15/U1 parts captured relative to Q1, 1 cell track kept (far track and other-net track dropped) ' + JSON.stringify(r.problems));
  }

  // ---------- G17: PCB restore of the controller group ----------
  {
    const C = {};
    const mk = (des, x, y) => { C[des + Object.keys(C).length] = { des, x, y, rot: 0, getState_PrimitiveId: () => des + '#', getState_Designator: () => des, getState_X: () => C2[des].x, getState_Y: () => C2[des].y, getState_Rotation: () => C2[des].rot }; };
    const C2 = {};
    for (const d of ['U1', 'CON1', 'BUZ1', 'P4', 'H5', 'R106', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'RG5', 'RG6', 'RG7', 'RG8', 'RG9', 'RG10', 'Q1$BIT0/U1']) { C2[d] = { x: 9000, y: 9000, rot: 0 }; mk(d, 9000, 9000); }
    const eda17 = { pcb_PrimitiveComponent: { getAll: async () => Object.values(C), modify: async (id, p) => { const d = id.slice(0, -1); Object.assign(C2[d], { x: p.x, y: p.y, rot: p.rotation }); } } };
    const r = await relayBuild(eda17, 'pcbrestore');
    ok(r.problems.length === 0 && r.moved.length === 18 && C2.U1.x === 704 && C2.U1.rot === -180 && C2.P4.y === 6582 && C2.G5.x === 344 && C2['Q1$BIT0/U1'].x === 9000,
      'G17: 18 controller parts moved to the captured spots around U1 (704, 482), DTL parts untouched ' + JSON.stringify(r.problems));
    const r2 = await relayBuild({ pcb_PrimitiveComponent: { getAll: async () => [] } }, 'pcbrestore');
    ok(/Update PCB/.test(r2.problems.join()), 'G17 before the update (no U1): refused, nothing moved');
  }

  // ---------- G18: copy the gate cell to all 130 gates ----------
  {
    const S = {}; let n = 0;
    const PADS = { D: [[0, -161], [0, 161]], R: [[0, -207], [0, 207]], Q: [[0, -50], [0, 0], [0, 50]] };
    const add = (des, x, y, rot) => { const id = 'p' + (++n); S[id] = { des, x, y, rot }; };
    const sufs = []; for (let b = 0; b < 16; b++) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) sufs.push('$BIT' + b + '/' + g);
    sufs.push('$INV_H', '$INV_L');
    for (const suf of sufs) for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + suf, 9000, 9000, 0);
    const T = { D1: [-650, -50, 90], D2: [-500, -50, 90], D3: [-300, -50, 90], R1: [-400, 300, -90], R2: [-200, 300, -90], Q1: [0, 0, 90] };
    for (const s of Object.values(S)) if (s.des.endsWith('$BIT15/U1')) { const t = T[s.des.split('$')[0]]; s.x = 1000 + t[0]; s.y = 5000 + t[1]; s.rot = t[2]; }
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const eda18 = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj),
      modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }),
      getAllPinsByPrimitiveId: async id => (PADS[S[id].des[0]] || []).map(([dx, dy]) => ({ getState_X: () => S[id].x + dx, getState_Y: () => S[id].y + dy })) } };
    const r = await relayBuild(eda18, 'pcbcells');
    const at = d => Object.values(S).find(s => s.des === d);
    // pads span x: -650..+50 = 700 (+150 -> 850), y: -211..+507 = 718 (+150 -> 900)
    ok(r.problems.length === 0 && r.moved === 774 && r.pitch.cellX === 750 && r.pitch.cellY === 818 && r.gapBetweenCells === 100
      && at('Q1$BIT15/U2').x === 1750 && at('Q1$BIT14/U1').y === 4182 && at('D1$BIT7/U1').x === 1000 + 6400 - 650 && at('Q1$BIT0/U5/U4').y === 5000 - 7 * 818
      && at('R1$BIT3/U4').rot === -90 && at('Q1$INV_L').y === 5818 && at('Q1$BIT15/U1').x === 1000,
      'G18: 129 gates (774 parts) placed in the BIT15/U1 pattern, gap between cells = internal column step (100), 750 x 818 mil cells, rows down, bits 7..0 in the right column ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.pitch));

    // tighten the template by hand and run again: everything follows
    for (const s of Object.values(S)) if (s.des === 'D1$BIT15/U1') s.x = 1000 - 550;
    const r2 = await relayBuild(eda18, 'pcbcells');
    ok(r2.problems.length === 0 && r2.pattern.D1[0] === -550 && at('D1$BIT3/U2').x - at('Q1$BIT3/U2').x === -550 && r2.pitch.cellX === 650 && r2.gapBetweenCells === 100,
      'G18 again after the template was tightened: new pattern read live (D1 at -550), every gate follows, gap held at the 100 mil minimum, pitch ' + JSON.stringify(r2.pitch));
  }


  // ---------- G19-G21: generic schematic mock (rotation counter-clockwise, mirror flips x first) ----------
  function schMock(SYM, LIB, searchHits) {
    const C = {}, W = []; let n = 0, wn = 0;
    const xf = (c, [x, y]) => { if (c.mir) x = -x; const a = (c.rot || 0) * Math.PI / 180; return [Math.round(c.x + x * Math.cos(a) - y * Math.sin(a)), Math.round(c.y + x * Math.sin(a) + y * Math.cos(a))]; };
    const pinsOfC = c => (SYM[c.k] || []).map(([num, nm, dx, dy]) => { const [x, y] = xf(c, [dx, dy]); return { getState_PinName: () => nm, getState_PinNumber: () => num, getState_X: () => x, getState_Y: () => y }; });
    const mk = (k, ref, x, y, o) => { const id = 'c' + (++n); C[id] = Object.assign({ k, ref, x, y, rot: 0, mir: false, type: 'part', getState_PrimitiveId: () => id, getState_Designator: () => C[id].ref, getState_X: () => C[id].x, getState_Y: () => C[id].y,
      getState_Rotation: () => C[id].rot, getState_Mirror: () => C[id].mir, getState_ComponentType: () => C[id].type, getState_SupplierId: () => C[id].lcsc || '' }, o || {}); return C[id]; };
    const wire = (line, net) => { const id = 'w' + (++wn); W.push({ id, line, net, getState_PrimitiveId: () => id, getState_Line: () => line, getState_Net: () => net || '' }); return W[W.length - 1]; };
    const eda = { lib_Device: { getByLcscIds: async l => (LIB[l] ? { lcsc: l, k: LIB[l], libraryUuid: 'sys' } : undefined), search: async q => (searchHits[q] || []) },
      lib_LibrariesList: { getSystemLibraryUuid: async () => 'sys' },
      sch_PrimitiveComponent: { getAll: async () => Object.values(C), create: async (d, x, y, s, rot, mir) => mk(d.k, '?', x, y, { rot: rot || 0, mir: !!mir, lcsc: d.lcsc }),
        modify: async (id, p) => { if (p.designator) C[id].ref = p.designator; }, delete: async ids => { for (const i of [].concat(ids)) delete C[i]; },
        createNetFlag: async (k, net, x, y) => mk('flag', '', x, y, { type: 'netflag', net, kind: k }),
        createNetPort: async (dir, net, x, y) => mk('port', '', x, y, { type: 'netport', net, dir }),
        getAllPinsByPrimitiveId: async id => pinsOfC(C[id]) },
      sch_PrimitiveWire: { getAll: async () => W, create: async (line, net) => wire(line, net), delete: async ids => { for (const i of [].concat(ids)) { const j = W.findIndex(w => w.id === i); if (j >= 0) W.splice(j, 1); } } } };
    return { C, W, mk, wire, eda, pinsOfC };
  }
  const dip = names => { const h = names.length / 2; return names.map((nm, i) => [String(i + 1), nm, i < h ? -30 : 30, i < h ? -10 * i : -10 * (names.length - 1 - i)]); };
  const N157 = ['A/B', '1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3B', '3A', '4Y', '4B', '4A', '~G', 'VCC'];
  const N74 = ['~1CLR', '1D', '1CLK', '~1PRE', '1Q', '~1Q', 'GND', '~2Q', '2Q', '~2PRE', '2CLK', '2D', '~2CLR', 'VCC'];
  for (const variant of ['good', 'badnames']) {
    const SYM = { BLK: [['1', 'A', -40, 0], ['2', 'B', -40, -10], ['3', 'S', -40, -20], ['4', 'E', -40, -30], ['5', 'Q', 40, 0], ['6', 'QN', 40, -10]], NAND: [['1', 'A', -40, 0], ['2', 'B', -40, -10], ['3', 'Y', 40, 0]],
      LED: [['2', 'A', -20, 0], ['1', 'K', 20, 0]], M157: dip(N157), F74: dip(variant === 'good' ? N74 : N74.map((s, i) => (i === 1 ? 'XYZ' : s))) };
    const m = schMock(SYM, { C1547126: 'M157' }, { CD74HC74E: [{ k: 'F74', mpn: 'CD74HC74E', pkg: 'DIP-14' }, { k: 'F74', mpn: 'CD74HC74M96' }] });
    const HEX = '0123456789ABCDEF';
    for (let b = 0; b < 16; b++) {
      const x = b >= 8 ? 1000 : 3000, y = 5000 - (b >= 8 ? 15 - b : 7 - b) * 300;
      m.mk('BLK', 'BIT' + b, x, y, { type: b === 15 ? 'sheetSymbol' : 'block' });   // v1.16.1: a type that mentions 'sheet' is still a part
      const st = [['A', -40, 0, 'D_ABUS' + HEX[b]], ['B', -40, -10, 'D_DBUS' + (b & 7)], ['S', -40, -20, b >= 8 ? 'D_ENH' : 'D_ENL'], ['E', -40, -30, b >= 8 ? 'E_H' : 'E_L'], ['Q', 40, 0, 'REG' + b], ['QN', 40, -10, 'QN' + b]];
      for (const [, dx, dy, net] of st) { const x2 = x + dx + Math.sign(dx) * 40; m.wire([x + dx, y + dy, x2, y + dy], net); if (!/^E_/.test(net)) m.mk('port', '', x2, y + dy, { type: 'netport', net }); }
    }
    m.mk('NAND', 'INV_H', 1000, 5400, { type: 'block' }); m.wire([960, 5400, 920, 5400], 'HOLD_H'); m.mk('port', '', 920, 5400, { type: 'netport' }); m.wire([1040, 5400, 1080, 5400], 'E_H');
    m.mk('NAND', 'INV_L', 3000, 5400, { type: 'block' }); m.wire([2960, 5400, 2920, 5400], 'HOLD_L');
    m.mk('LED', 'LEDR15', 1100, 4950); m.wire([1060, 5000, 1060, 4950, 1080, 4950]);         // hand-drawn anode wire, tapped off the REG15 stub, no name
    const nW0 = m.W.length;
    const r = await relayBuild(m.eda, 'reghc');
    const refs = Object.values(m.C).map(c => c.ref);
    if (variant === 'badnames') { ok(/pinout/.test(r.problems.join()) && refs.includes('BIT15') && m.W.length === nW0 && !refs.includes('U11'), 'G19 with a CD74HC74E symbol whose pin 2 is not D: refused, nothing changed ' + JSON.stringify(r.problems)); continue; }
    const parts = Object.values(m.C);
    const pinNet = (ref, num) => { const c = parts.find(q => q.ref === ref); const p = m.pinsOfC(c).find(q => q.getState_PinNumber() === String(num)); const x = p.getState_X(), y = p.getState_Y();
      const w = m.W.filter(w => w.line[0] === x && w.line[1] === y); return w.length === 1 ? (w[0].net || '') : w.length + ' wires'; };
    const flagAt = (ref, num) => { const c = parts.find(q => q.ref === ref); const p = m.pinsOfC(c).find(q => q.getState_PinNumber() === String(num)); const w = m.W.find(w => w.line[0] === p.getState_X() && w.line[1] === p.getState_Y());
      return w && parts.some(f => f.type === 'netflag' && f.x === w.line[2] && f.y === w.line[3]) ? parts.find(f => f.type === 'netflag' && f.x === w.line[2] && f.y === w.line[3]).net : null; };
    if (process.env.DBG) console.log(JSON.stringify(refs), JSON.stringify(m.W.filter(w => ['E_H', 'D_ABUSF', 'QN15', 'D_ABUS7', ''].includes(w.net || '')).map(w => [w.net, w.line])));
    const gone = ['BIT8', 'BIT15', 'INV_H'].every(b => !refs.includes(b)) && ['BIT0', 'BIT7', 'INV_L', 'LEDR15'].every(b => refs.includes(b));
    const oldW = !m.W.some(w => ['E_H', 'QN15'].includes(w.net) || (w.line[0] === 960 && w.line[1] === 5000)) && m.W.some(w => w.net === 'D_ABUS7') && m.W.some(w => !w.net && w.line[0] === 1060);
    ok(r.problems.length === 0 && gone && oldW && ['U11', 'U12', 'U13', 'U14', 'U15', 'U16'].every(u => refs.includes(u)), 'G19: BIT15..BIT8 + INV_H and their stubs removed; bits 7-0, INV_L, LEDR15 and its wire kept; U11-U16 placed ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.deleted));
    ok(pinNet('U11', 1) === 'D_ENH' && pinNet('U11', 2) === 'D_ABUS8' && pinNet('U11', 3) === 'D_DBUS0' && pinNet('U11', 4) === 'MD8' && pinNet('U12', 14) === 'D_ABUSF' && pinNet('U12', 13) === 'D_DBUS7' && pinNet('U12', 12) === 'MD15'
      && pinNet('U13', 2) === 'MD8' && pinNet('U13', 3) === 'HOLD_H' && pinNet('U13', 5) === 'REG8' && pinNet('U16', 12) === 'MD15' && pinNet('U16', 11) === 'HOLD_H' && pinNet('U16', 9) === 'REG15' && pinNet('U13', 6) === '0 wires'
      && flagAt('U11', 15) === 'GND' && flagAt('U11', 16) === 'VCC' && flagAt('U14', 1) === 'VCC' && flagAt('U14', 10) === 'VCC' && flagAt('U14', 7) === 'GND',
      'G19: mux S = D_ENH, A = D_ABUSn, B = D_DBUSk, Y = MDn -> FF D; CLK = HOLD_H; Q = REGn; /CLR /PRE = VCC, /G = GND, /Q open');
    ok(r.wires === 81 && r.flags === 30 && r.ports === 26 && r.reconnected.length === 1 && m.W.some(w => w.net === 'REG15' && w.line[0] === 1060 && w.line[1] === 5000),
      'G19: 80 stubs + 1 piece of REG15 back under the LEDR15 tap, 30 power flags, 26 ports ' + JSON.stringify([r.wires, r.flags, r.ports, r.reconnected]));
    const r2 = await relayBuild(m.eda, 'reghc');
    ok(/already/.test(r2.problems.join()), 'G19 run twice: refused');
  }

  // ---------- G20: logic analyser headers ----------
  {
    const HS = []; for (let i = 0; i < 8; i++) { HS.push([String(2 * i + 1), String(2 * i + 1), -20, -10 * i]); HS.push([String(2 * i + 2), String(2 * i + 2), 20, -10 * i]); }
    const m = schMock({ X: [['1', 'P', 0, 0]], HDR: HS }, { C68234: 'HDR' }, {});
    m.mk('X', 'U2', 0, 0); m.mk('X', 'U3', 0, 500); m.mk('X', 'U4', 1000, 1000);
    const r = await relayBuild(m.eda, 'laheaders');
    const parts = Object.values(m.C), hdr = ref => parts.find(c => c.ref === ref);
    const netAt = (ref, num) => { const p = m.pinsOfC(hdr(ref)).find(q => q.getState_PinNumber() === String(num)); const w = m.W.find(w => w.line[0] === p.getState_X() && w.line[1] === p.getState_Y()); return w ? (w.net || '') : null; };
    ok(r.problems.length === 0 && ['LA1', 'LA2', 'LA3', 'LA4', 'LA5', 'LA6'].every(hdr) && netAt('LA1', 1) === 'D_ABUS8' && netAt('LA1', 15) === 'D_ABUSF' && netAt('LA2', 1) === 'D_ABUS0' && netAt('LA3', 15) === 'D_DBUS7'
      && netAt('LA4', 1) === 'REG8' && netAt('LA5', 15) === 'REG7' && netAt('LA6', 7) === 'HOLD_H' && netAt('LA6', 9) === null && netAt('LA2', 16) === 'GND' && r.wires === 44 + 48 + 6 && r.flags === 6 && hdr('LA1').x > 1000,
      'G20: LA1-LA6 right of the page, odd pins = signals (pin 1 = lowest bit), LA6 = D_ENL HOLD_L D_ENH HOLD_H + 4 spare, even pins on a GND bus with one flag each ' + JSON.stringify(r.problems) + ' wires ' + r.wires);
    const r2 = await relayBuild(m.eda, 'laheaders');
    ok(/already/.test(r2.problems.join()), 'G20 run twice: refused');
  }

  // ---------- G21: SMD -> through-hole LEDs / resistors ----------
  {
    const SYM = { LEDS: [['1', 'K', 20, 0], ['2', 'A', -20, 0]], RS: [['1', '1', -20, 0], ['2', '2', 20, 0]],
                  LEDT: [['1', 'A', 0, 20], ['2', 'K', 0, -20]], RT: [['1', '1', -15, 0], ['2', '2', 15, 0]] };
    const m = schMock(SYM, { C99771: 'LEDT', C119317: 'RT' }, {});
    for (let i = 5; i <= 10; i++) { m.mk('LEDS', 'G' + i, 100 * i, 0, { lcsc: 'C2286' }); m.mk('RS', 'RG' + i, 100 * i, 300, { lcsc: 'C23179' }); }
    const r = await relayBuild(m.eda, 'thtswap');
    const parts = Object.values(m.C), g7 = parts.find(c => c.ref === 'G7'), rg7 = parts.find(c => c.ref === 'RG7');
    const pin = (c, nm) => m.pinsOfC(c).find(p => p.getState_PinName() === nm);
    ok(r.problems.length === 0 && r.swapped.length === 12 && parts.length === 12 && g7.k === 'LEDT' && pin(g7, 'A').getState_X() === 680 && pin(g7, 'A').getState_Y() === 0 && pin(g7, 'K').getState_X() === 720
      && rg7.k === 'RT' && m.W.length === 6 && m.W.every(w => w.line[0] !== w.line[2] && w.line[1] === 300 && Math.abs(w.line[2] - w.line[0]) === 10),
      'G21: G5-G10 -> C99771 turned so A / K land on the old A / K; RG5-RG10 -> C119317 (shorter) + one bridge wire each ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.swapped));
    const r2 = await relayBuild(m.eda, 'thtswap');
    ok(r2.skipped.length === 12 && r2.swapped.length === 0, 'G21 run twice: all 12 already through-hole, nothing changed');
  }

  // ---------- G25: remaining SMD -> through-hole (Reg page set, then Conns page set) ----------
  {
    const SYM = { LEDS: [['1', 'A', -20, 0], ['2', 'K', 20, 0]], LEDS15: [['1', 'K', 20, 0], ['2', 'A', -20, 0]], RS: [['1', '1', -20, 0], ['2', '2', 20, 0]],
                  LEDT: [['1', 'A', 0, 20], ['2', 'K', 0, -20]], RT: [['1', '1', -15, 0], ['2', '2', 15, 0]] };
    const m = schMock(SYM, { C99771: 'LEDT', C119317: 'RT', C119347: 'RT' }, {});
    for (let n = 0; n < 16; n++) { m.mk(n === 15 ? 'LEDS15' : 'LEDS', 'LEDR' + n, 100 * n, 0, { lcsc: 'C2286' }); m.mk('RS', n ? 'RLED' + n : 'R1', 100 * n, 300, { lcsc: 'C23179' }); }
    const r = await relayBuild(m.eda, 'thtswap2');
    const parts = Object.values(m.C), refs = parts.map(c => c.ref), l15 = parts.find(c => c.ref === 'LEDR15');
    const pin = (c, nm) => m.pinsOfC(c).find(p => p.getState_PinName() === nm);
    ok(r.problems.length === 0 && r.swapped.length === 32 && refs.includes('RLED0') && !refs.includes('R1') && l15.k === 'LEDT' && pin(l15, 'A').getState_X() === 1480 && pin(l15, 'K').getState_X() === 1520,
      'G25 Reg page: LEDR0-15 -> C99771 (A/K by name, LEDR15 too), RLED1-15 + R1 -> C119317, R1 renamed RLED0 ' + JSON.stringify(r.problems) + ' ' + r.swapped.length);
    const m2 = schMock(SYM, { C99771: 'LEDT', C119317: 'RT', C119347: 'RT' }, {});
    for (let n = 1; n <= 4; n++) { m2.mk('LEDS', 'LEDF' + n, 100 * n, 0); m2.mk('RS', 'RLEDF' + n, 100 * n, 300); }
    for (let n = 97; n <= 102; n++) m2.mk('RS', 'R' + n, 100 * n, 600, { lcsc: '' });
    m2.mk('RS', 'R106', 0, 900);
    const q = await relayBuild(m2.eda, 'thtswap2');
    const p2 = Object.values(m2.C);
    ok(q.swapped.length === 14 && p2.find(c => c.ref === 'R100').k === 'RT' && p2.find(c => c.ref === 'R106').k === 'RS' && /R106/.test(q.problems.join()),
      'G25 Conns page: LEDF/RLEDF + R97-R102 (C119347) swapped; R106 left and reported when no 0R link is found ' + JSON.stringify(q.problems) + ' ' + q.swapped.length);
  }

  // ---------- G22: ESP32 LEDs ----------
  {
    const U1S = []; for (let i = 1; i <= 16; i++) U1S.push([String(i), 'P' + i, i <= 8 ? -50 : 50, i <= 8 ? -10 * (i - 1) : -10 * (16 - i)]);
    const SYM = { U1: U1S, LEDT: [['1', 'A', -20, 0], ['2', 'K', 20, 0]], RT: [['1', '1', 15, 0], ['2', '2', -15, 0]], BUZ: [['1', '+', -10, 0], ['2', '-', 10, 0]], H5: [['6', '6', 0, 0]] };
    const m = schMock(SYM, { C99771: 'LEDT', C119317: 'RT' }, {});
    m.mk('U1', 'U1', 0, 0);
    const u1 = num => { const c = Object.values(m.C).find(q => q.ref === 'U1'); const p = m.pinsOfC(c).find(q => q.getState_PinNumber() === String(num)); return [p.getState_X(), p.getState_Y()]; };
    [[1, 'GPIO5'], [2, 'GPIO6'], [3, 'GPIO7'], [4, 'GPIO8'], [5, ''], [6, ''], [7, 'W_BK_EN'], [8, 'D_BK_EN'], [11, 'SEL2BP']].forEach(([n, net]) => {
      const [x, y] = u1(n), x2 = x + Math.sign(x) * 40; m.wire([x, y, x2, y], net || undefined); if (/BK_EN/.test(net)) m.mk('port', '', x2, y, { type: 'netport', net }); });
    m.mk('H5', 'H5', 0, 400); m.wire([0, 400, 40, 400], 'SEL2BP');
    for (let i = 5; i <= 10; i++) { const y = 1000 - 100 * (i - 5);
      m.mk('LEDT', 'G' + i, 500, y, { lcsc: 'C99771' }); m.mk('RT', 'RG' + i, 600, y, { lcsc: 'C119317' });
      m.wire([520, y, 585, y]);                                                       // G-K to RG-2
      m.wire([615, y, 655, y]); m.mk('flag', '', 655, y, { type: 'netflag', net: 'GND' });
      m.wire([480, y, 440, y], 'GPIO' + i); }
    m.mk('BUZ', 'BUZ1', 300, 1200); m.wire([290, 1200, 250, 1200], 'GPIO10'); m.wire([310, 1200, 350, 1200]); m.mk('flag', '', 350, 1200, { type: 'netflag', net: 'GND' });
    const r = await relayBuild(m.eda, 'espleds');
    const parts = Object.values(m.C), refs = parts.map(c => c.ref);
    const netAt = ([x, y]) => { const w = m.W.filter(w => (w.line[0] === x && w.line[1] === y)); return w.map(v => v.net || '').join('|'); };
    const pinXY = (ref, nm) => { const c = parts.find(q => q.ref === ref); const p = m.pinsOfC(c).find(q => q.getState_PinName() === nm); return [p.getState_X(), p.getState_Y()]; };
    if (process.env.DBG) console.log(JSON.stringify(r, null, 1));
    ok(r.problems.length === 0 && !refs.includes('BUZ1') && !refs.includes('G9') && ['G20', 'RG20', 'G21', 'RG21', 'G4', 'RG4'].every(x => refs.includes(x))
      && netAt(u1(6)) === 'GPIO10' && netAt(u1(7)) === 'GPIO20' && netAt(u1(8)) === 'GPIO21' && netAt(u1(5)) === '' && netAt(pinXY('G20', 'A')) === 'GPIO20'
      && netAt(pinXY('G21', 'A')) === 'GPIO21' && netAt(pinXY('G4', 'A')) === 'GPIO4' && !m.W.some(w => /BK_EN|SEL2BP/.test(w.net || '')) && m.W.filter(w => w.net === 'GPIO2').length === 2
      && !parts.some(c => /BK_EN/.test(c.net || '')) && !m.W.some(w => w.line[0] === 290 || w.line[0] === 310),
      'G22: BUZ1 + its wires gone; U1-6/7/8 = GPIO10/20/21 (BK_EN ports gone), U1-5 GPIO9 untouched; G9 -> G20 on GPIO20; G21, G4 added; SEL2BP -> GPIO2 ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.added));
    const g21 = parts.find(c => c.ref === 'G21'), rg21 = parts.find(c => c.ref === 'RG21');
    ok(g21.x === 500 && g21.y === 400 && rg21.x === 600 && m.W.some(w => w.line[0] === 520 && w.line[1] === 400 && w.line[2] === 585) && parts.some(f => f.type === 'netflag' && f.net === 'GND' && f.y === 300),
      'G22: new pairs continue G10/RG10 spacing, cathode wire copied, RG GND flag ' + JSON.stringify([g21.x, g21.y]));
    const r2 = await relayBuild(m.eda, 'espleds');
    ok(/already/.test(r2.problems.join()), 'G22 run twice: refused');
  }

  // ---------- G23: HC decoupling caps, outside the frame; earlier caps (a messy run) removed first ----------
  {
    const m = schMock({ M157: dip(N157), F74: dip(N74), CAP: [['1', '1', -10, 0], ['2', '2', 10, 0]] }, { C5632437: 'CAP' }, {});
    ['U11', 'U12', 'U13', 'U14', 'U15', 'U16'].forEach((u, i) => m.mk(i < 2 ? 'M157' : 'F74', u, 1000, 5000 - 330 * i));
    m.mk('CAP', 'C11', 1000, 5300); m.wire([990, 5300, 950, 5300], 'VCC'); m.mk('flag', '', 950, 5300, { type: 'netflag', net: 'VCC' }); m.wire([1010, 5300, 1050, 5300], 'GND'); m.mk('flag', '', 1050, 5300, { type: 'netflag', net: 'GND' });
    m.mk('CAP', 'C16', 1000, 3000);
    const r = await relayBuild(m.eda, 'hcdecap');
    const parts = Object.values(m.C), caps = parts.filter(c => /^C1[1-6]$/.test(c.ref)), flags = parts.filter(c => c.type === 'netflag');
    ok(r.problems.length === 0 && r.removed.length === 2 && caps.length === 6 && caps.every(c => c.x > 1500) && flags.length === 12 && flags.every(f => f.x > 1500) && !m.W.some(w => w.line[0] === 990 || w.line[0] === 1010),
      'G23: old C11 / C16 + stubs + flags removed; C11-C16 redrawn in a column right of everything, VCC + GND flag each ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.removed));
  }

  // ---------- G24: SEL2BP -> GPIO2 (one named wire at U1-11, an unnamed wire + a SEL2BP label at H5-6) ----------
  {
    const U1S = []; for (let i = 1; i <= 16; i++) U1S.push([String(i), 'P' + i, i <= 8 ? -50 : 50, i <= 8 ? -10 * (i - 1) : -10 * (16 - i)]);
    const m = schMock({ U1: U1S, H5: [['6', '6', 0, 0], ['5', '5', 0, 10]] }, {}, {});
    m.mk('U1', 'U1', 0, 0); m.mk('H5', 'H5', 0, 400);
    m.wire([50, -50, 90, -50], 'SEL2BP');
    m.wire([0, 400, -40, 400]); m.mk('lbl', '', -40, 400, { type: 'netlabel', getState_Net: () => 'SEL2BP' });
    const r = await relayBuild(m.eda, 'gpio2');
    const parts = Object.values(m.C);
    ok(r.problems.length === 0 && m.W.filter(w => w.net === 'GPIO2').length === 2 && !m.W.some(w => w.net === 'SEL2BP') && !parts.some(c => c.type === 'netlabel')
      && m.W.some(w => w.net === 'GPIO2' && w.line[0] === 0 && w.line[2] < 0) && m.W.some(w => w.net === 'GPIO2' && w.line[0] === 50 && w.line[2] > 50),
      'G24: U1-11 and H5-6 each get a GPIO2 stub in the old direction; SEL2BP wire + label gone ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.relabelled));
  }

  // ---------- G24 again: one 3-segment wire U1-11 .. H5-6; create() refuses polylines (as EasyEDA did); also the bare case ----------
  for (const bare of [false, true]) {
    const U1S = []; for (let i = 1; i <= 16; i++) U1S.push([String(i), 'P' + i, i <= 8 ? -50 : 50, i <= 8 ? -10 * (i - 1) : -10 * (16 - i)]);
    const m = schMock({ U1: U1S, H5: [['6', '6', 0, 0], ['5', '5', 0, 10]] }, {}, {});
    m.mk('U1', 'U1', 0, 0); m.mk('H5', 'H5', 300, 400);
    if (!bare) m.wire([50, -50, 100, -50, 100, 400, 300, 400], 'SEL2BP');
    const cr = m.eda.sch_PrimitiveWire.create; m.eda.sch_PrimitiveWire.create = async (line, net) => (line.length > 4 ? undefined : cr(line, net));
    const r = await relayBuild(m.eda, 'gpio2');
    const g = m.W.filter(w => w.net === 'GPIO2');
    ok(r.problems.length === 0 && !m.W.some(w => w.net === 'SEL2BP') && (bare ? g.length === 2 : g.length === 3 && g.every(w => w.line.length === 4)),
      'G24 ' + (bare ? '(both pins bare): a GPIO2 stub each' : '(one bent wire): redrawn as 3 straight GPIO2 segments') + ' ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.relabelled));
  }


  // ---------- G18 with BIT7/U1 as the template (bits 15..8 are HC chips now) ----------
  {
    const S = {}; let n = 0;
    const PADS = { D: [[0, -50], [0, 50]], R: [[0, -50], [0, 50]], Q: [[-50, 0], [0, 0], [50, 0]] };
    const add = (des, x, y, rot) => { S['p' + (++n)] = { des, x, y, rot }; };
    const sufs = []; for (let b = 0; b < 8; b++) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) sufs.push('$BIT' + b + '/' + g);
    sufs.push('$INV_L');
    for (const suf of sufs) for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + suf, 9000, 9000, 0);
    const T = { D1: [-250, 200, 0], D2: [-125, 200, 0], D3: [0, 200, 0], R1: [125, 200, 0], R2: [250, 200, 0], Q1: [0, 0, 0] };
    for (const s of Object.values(S)) if (s.des.endsWith('$BIT7/U1')) { const t = T[s.des.split('$')[0]]; s.x = 2000 + t[0]; s.y = 6000 + t[1]; s.rot = t[2]; }
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }),
      getAllPinsByPrimitiveId: async id => (PADS[S[id].des[0]] || []).map(([dx, dy]) => ({ getState_X: () => S[id].x + dx, getState_Y: () => S[id].y + dy })) } };
    const r = await relayBuild(e, 'pcbcells');
    const at = d => Object.values(S).find(s => s.des === d);
    ok(r.problems.length === 0 && r.template === '$BIT7/U1' && r.moved === 64 * 6 && at('Q1$BIT7/U2').x === 2000 + r.pitch.cellX && at('Q1$BIT0/U1').y === 6000 - 7 * r.pitch.cellY && at('Q1$INV_L').x === 2000 && at('Q1$INV_L').y === 6000 + r.pitch.cellY,
      'G18 with BIT7/U1 as template: 64 gates copied, one column, INV_L on top, pitch ' + JSON.stringify(r.pitch) + ' ' + JSON.stringify(r.problems));
  }
  // ---------- G18: latch gates' resistors use a footprint copy with the origin far from the pads ----------
  {
    const S = {}; let n = 0;
    const PADS = { D: [['1', 0, -50], ['2', 0, 50]], R: [['1', 0, -50], ['2', 0, 50]], Q: [['1', -50, 0], ['2', 0, 0], ['3', 50, 0]] };
    const OFF = d => (/^R\d\$BIT\d\/U5\//.test(d) ? [6000, -3000] : [0, 0]);
    const add = (des, x, y, rot) => { S['p' + (++n)] = { des, x, y, rot }; };
    for (let b = 0; b < 8; b++) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + '$BIT' + b + '/' + g, 9000, 9000, 0);
    for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + '$INV_L', 9000, 9000, 0);
    const T = { D1: [-100, 300], D2: [0, 300], D3: [100, 300], R1: [-150, 100], R2: [150, 100], Q1: [0, 0] };
    for (const s of Object.values(S)) if (s.des.endsWith('$BIT7/U1')) { const t = T[s.des.split('$')[0]]; s.x = 2000 + t[0]; s.y = 6000 + t[1]; }
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const pads = id => { const o = OFF(S[id].des); return (PADS[S[id].des[0]] || []).map(([nm, dx, dy]) => ({ getState_PadNumber: () => nm, getState_X: () => S[id].x + dx + o[0], getState_Y: () => S[id].y + dy + o[1] })); };
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) } };
    const r = await relayBuild(e, 'pcbcells');
    const idOf = d => Object.keys(S).find(k => S[k].des === d);
    const p1 = d => { const p = pads(idOf(d))[0]; return [p.getState_X(), p.getState_Y()]; };
    const rel = (d, g) => { const a = p1(d + g), q = S[idOf('Q1' + g)]; return [a[0] - q.x, a[1] - q.y]; };
    ok(r.problems.length === 0 && r.padAligned === 64 && JSON.stringify(rel('R1', '$BIT3/U5/U2')) === JSON.stringify(rel('R1', '$BIT7/U1')) && JSON.stringify(rel('R2', '$BIT0/U5/U4')) === JSON.stringify(rel('R2', '$BIT7/U1')),
      'G18: 64 latch resistors with a far-off footprint origin are lined up by pad 1 - pads sit like the template ' + JSON.stringify(r.problems) + ' ' + r.padAlignedNote);
  }
  // ---------- G18: latch resistors are a footprint copy drawn turned 90 deg (pads along x) with the origin elsewhere ----------
  {
    const S = {}; let n = 0;
    const PADS = { D: [['1', 0, -50], ['2', 0, 50]], R: [['1', 0, -50], ['2', 0, 50]], Q: [['1', -50, 0], ['2', 0, 0], ['3', 50, 0]] };
    const odd = d => /^R\d\$BIT\d\/U5\//.test(d);
    const add = (des, x, y, rot) => { S['p' + (++n)] = { des, x, y, rot }; };
    for (let b = 0; b < 8; b++) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + '$BIT' + b + '/' + g, 9000, 9000, 0);
    for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) add(r + '$INV_L', 9000, 9000, 0);
    const T = { D1: [-100, 300], D2: [0, 300], D3: [100, 300], R1: [-150, 100], R2: [150, 100], Q1: [0, 0] };
    for (const s of Object.values(S)) if (s.des.endsWith('$BIT7/U1')) { const t = T[s.des.split('$')[0]]; s.x = 2000 + t[0]; s.y = 6000 + t[1]; }
    const rotp = (dx, dy, r) => { const a = r * Math.PI / 180; return [Math.round(dx * Math.cos(a) - dy * Math.sin(a)), Math.round(dx * Math.sin(a) + dy * Math.cos(a))]; };
    const pads = id => { const s = S[id]; return (PADS[s.des[0]] || []).map(([nm, dx, dy]) => {
      let v = odd(s.des) ? rotp(dx, dy, 90) : [dx, dy]; if (odd(s.des)) v = [v[0] + 4000, v[1] - 2000];   // the odd copy: pads along x, origin 4000/-2000 away
      v = rotp(v[0], v[1], s.rot); return { getState_PadNumber: () => nm, getState_X: () => s.x + v[0], getState_Y: () => s.y + v[1] }; }); };
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) } };
    const r = await relayBuild(e, 'pcbcells');
    const idOf = d => Object.keys(S).find(k => S[k].des === d);
    const rel = (d, g) => { const q = S[idOf('Q1' + g)]; return pads(idOf(d + g)).map(p => [Math.round(p.getState_X() - q.x), Math.round(p.getState_Y() - q.y)]); };
    ok(r.problems.length === 0 && r.turned === 64 && r.shapeDiffers.length === 0 && JSON.stringify(rel('R1', '$BIT3/U5/U2')) === JSON.stringify(rel('R1', '$BIT7/U1')) && JSON.stringify(rel('R2', '$BIT0/U5/U4')) === JSON.stringify(rel('R2', '$BIT7/U1')),
      'G18: 64 latch resistors drawn turned 90 deg + far origin: rotated and lined up, both pads sit like the template ' + JSON.stringify(r.problems) + ' ' + r.turnedNote);
  }
  // ---------- G26 / G27: fit the DTL gates inside the board outline ----------
  for (const p4AtBottomRight of [false, true]) {
    const S = {}; let n = 0;
    const PADS = { D: [[0, -161], [0, 161]], R: [[0, -207], [0, 207]], Q: [[0, -50], [0, 0], [0, 50]], P: [[-100, 0], [100, 0], [0, 150]], U: [[-300, -300], [300, 300]] };
    const add = (des, x, y, rot) => { const id = 'p' + (++n); S[id] = { des, x, y, rot }; };
    const T = { D1: [-650, -50, 90], D2: [-500, -50, 90], D3: [-300, -50, 90], R1: [-400, 300, -90], R2: [-200, 300, -90], Q1: [0, 0, 90] };
    const GT = ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4'];
    const gate = (suf, qx, qy) => { for (const [r, [dx, dy, rot]] of Object.entries(T)) add(r + suf, qx + dx, qy + dy, rot); };
    // G18 layout, off the board to the right (x 14000+)
    for (let b = 7; b >= 0; b--) GT.forEach((g, k) => gate('$BIT' + b + '/' + g, 14000 + k * 750, 7500 - (7 - b) * 818));
    gate('$INV_L', 14000, 7500 + 818);
    add('U1', 1000, 4000, 0);
    if (p4AtBottomRight) add('P4', 11000, 1600, 180); else add('P4', 1500, 8000, 180);
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    // board 0..12000 x 0..9000 mil (Y up); the outline source is stored Y-down, as EasyEDA's docs say
    const W = 12000, H = 9000, HOLES = [[200, 200], [W - 200, 200], [200, H - 200], [W - 200, H - 200]].concat(p4AtBottomRight ? [[W / 2, H / 2]] : []);
    const eda26 = {
      pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj),
        modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }),
        getAllPinsByPrimitiveId: async id => (PADS[S[id].des[0]] || []).map(([dx, dy]) => ({ getState_X: () => S[id].x + dx, getState_Y: () => S[id].y + dy, getState_Hole: () => (S[id].des === 'P4' ? ['ROUND', 120, 120] : ['ROUND', 35, 35]) })) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => [0, 0, 'L', W, 0, W, -H, 0, -H] }) }, { getState_Layer: () => 3, getState_Polygon: () => [0, 0, 'L', 1, 1] }] },
      pcb_PrimitivePad: { getAll: async () => HOLES.map(([x, y]) => ({ getState_X: () => x, getState_Y: () => y, getState_Hole: () => ({ holeType: 'ROUND', width: 126, height: 126 }), getState_Width: () => 126 })) },
    };
    const before = JSON.stringify(S);
    const plan = await relayBuild(eda26, 'pcbfitplan');
    const unchanged = JSON.stringify(S) === before;
    const r = await relayBuild(eda26, 'pcbfit');
    // check: every DTL pad box inside the usable area, clear of holes + P4, right edge near the board edge
    const RES = 20 / 0.0254; let bad = [], maxX = -1e9;
    const p4 = Object.values(S).find(s => s.des === 'P4');
    for (const s of Object.values(S)) { if (!s.des.includes('$')) continue;
      for (const [dx, dy] of PADS[s.des[0]]) { const x = s.x + dx, y = s.y + dy; maxX = Math.max(maxX, x);
        if (x < 100 || x > W - 100 || y < 100 || y > H - 100 || (x < 90 / 0.0254 && y < 20 / 0.0254) || (x > W - 30 / 0.0254 && y > H - 20 / 0.0254)) bad.push(s.des + ' outside');
        if (HOLES.some(([hx, hy]) => Math.hypot(hx - x, hy - y) < 63 + 60)) bad.push(s.des + ' on a hole');
        if (Math.abs(x - p4.x) < 300 && y > p4.y - 200 && y < p4.y + 350) bad.push(s.des + ' on P4'); } }
    ok(unchanged && plan.problems.length === 0 && plan.board.yFlipped === true && plan.holes.length >= 4 && plan.gates === 65
      && r.problems.length === 0 && r.moved === 390 && bad.length === 0 && maxX > W - 100 - 25 - 30
      && (p4AtBottomRight ? /re-packed/.test(r.method) : /one block/.test(r.method)),
      'G26 plan changes nothing; G27 ' + (p4AtBottomRight ? '(P4 in the way: re-pack, band ' + JSON.stringify(r.band) + ')' : '(as one block)') + ': 65 gates inside the outline, clear of the holes + P4, clear of the 90 x 20 mm LED area and the 30 x 20 mm P4 corner, right-aligned (right pad x ' + maxX + ') ' + JSON.stringify(r.problems) + ' ' + bad.slice(0, 3) + ' ' + r.method);
  }
  {
    const r = await relayBuild({ pcb_PrimitiveComponent: { getAll: async () => [] } }, 'pcbfit');
    ok(/no board outline/.test(r.problems.join()), 'G27 with no board outline: refused, nothing moved');
  }

  {
    // the real board (12 Dec): outline 7058 above the parts, free pads far off -> refused, not planned
    const comps = [['U1', 704, 482], ['P4', 4358, 6582], ['Q1$BIT7/U1', 3000, 5000]].map(([d, x, y]) => ({ getState_PrimitiveId: () => d, getState_Designator: () => d, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => 0 }));
    const e = { pcb_PrimitiveComponent: { getAll: async () => comps, getAllPinsByPrimitiveId: async () => [] },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_Layer: () => 11, getState_Polygon: () => [14, 7058, 'L', 5014, 7058, 5014, 14058, 14, 14058] }] } };
    const r = await relayBuild(e, 'pcbfitplan');
    ok(/not in the same coordinates/.test(r.problems.join()) && !r.method, 'G26 with the outline in another frame (real report 12 Dec): refused, asks for G28');
    const pr = await relayBuild(e, 'pcbprobe');
    ok(pr.problems.length === 0 && pr.outline.length === 1 && pr.parts.length === 4 && pr.allPartOrigins.n === 3, 'G28 probe runs and reports outline, parts and origins');
  }
  {
    // the real outline (G28 probe 12 Dec): R from the top-left corner, height down; a far-off big-hole part is ignored
    const comps = [['U1', 704, 482], ['P4', 4358, 6582], ['J9', 2500, -19000]].map(([d, x, y]) => ({ getState_PrimitiveId: () => d, getState_Designator: () => d, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => 0 }));
    for (let b = 0; b < 8; b++) for (let k = 0; k < 8; k++) for (const r of ['D1', 'Q1']) { const d = r + '$BIT' + b + '/U' + k, x = 500 + k * 300, y = 20000 + b * 500; comps.push({ getState_PrimitiveId: () => d, getState_Designator: () => d, getState_X: () => x, getState_Y: () => y, getState_Rotation: () => 0 }); }
    const e = { pcb_PrimitiveComponent: { getAll: async () => comps, getAllPinsByPrimitiveId: async id => (id === 'J9' ? [[-450, 450], [450, 450], [-450, -450], [450, -450]].map(([dx, dy]) => ({ getState_X: () => 2500 + dx, getState_Y: () => -19000 + dy, getState_Hole: () => ['ROUND', 98] })) : []) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_PrimitiveId: () => 'o', getState_LineWidth: () => 10, getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', 14, 7058, 5000, 7000, 0, 50] }) }] },
      pcb_Primitive: { getPrimitivesBBox: async () => ({ minX: 9, minY: 53, maxX: 5019, maxY: 7063 }) } };
    const r = await relayBuild(e, 'pcbfitplan');
    ok(r.board && r.board.boxMil.y1 === 58 && r.board.boxMil.y2 === 7058 && !r.board.yFlipped && r.apiBBox.differsMil === 0 && r.holesOffBoardIgnored.length === 4,
      'G26 on the real outline: board y 58..7058 (R from top-left, height down), agrees with the API box, off-board 2.5 mm pads ignored ' + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.board && r.board.boxMil));
  }
  {
    // one gate scattered (not run through G18), one diode with the old flat footprint -> refused, both named
    const S = {}; let n = 0; const add = (des, x, y) => { S['c' + (++n)] = { des, x, y }; };
    for (const g of ['$BIT7/U1', '$BIT7/U2', '$BIT6/U1']) for (const [r, dx] of [['D1', -200], ['D2', -100], ['D3', 0], ['R1', 100], ['R2', 200], ['Q1', 0]]) add(r + g, 1000 + dx + (g === '$BIT6/U1' && r === 'R2' ? 3000 : 0), 3000 + (r === 'Q1' ? -200 : 0));
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => 0 });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), getAllPinsByPrimitiveId: async id => [[0, -50], [0, 50]].map(([dx, dy]) => ({ getState_X: () => S[id].x + dx, getState_Y: () => S[id].y + dy })) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_Layer: () => 11, getState_Polygon: () => ['R', 0, 7000, 5000, 7000, 0, 0] }] },
      pcb_PrimitiveAttribute: { getAll: async () => Object.keys(S).map(id => ({ getState_Key: () => 'Footprint', getState_ParentPrimitiveId: () => id, getState_Value: () => (S[id].des === 'D1$BIT6/U1' ? 'DO-35_P8.20' : S[id].des[0] + '_vertical') })) } };
    const r = await relayBuild(e, 'pcbfitplan');
    ok(/same footprint \(D1\)/.test(r.problems.join()) && /BIT6\/U1: DO-35_P8.20/i.test((r.oddFootprints || {D1: ['']}).D1[0]) && /1 of 3 gates are not in the \$BIT7\/U1 layout/.test(r.problems.join()) && /BIT6\/U1/.test(r.spreadGates[0]) && !r.method,
      'G26: a scattered gate and a diode with the flat footprint are both named, nothing planned ' + JSON.stringify(r.problems));
  }
  {
    // G29: hide DTL designators only; one modify() refused -> toAsync fallback
    const comps = ['D1$BIT7/U1', 'Q1$BIT7/U1', 'U1'].map(d => ({ getState_PrimitiveId: () => 'c' + d, getState_Designator: () => d }));
    const AT = comps.flatMap(c => ['Designator', 'Footprint'].map(k => ({ k, p: c.getState_PrimitiveId(), v: k === 'Designator', id: 'a' + k + c.getState_PrimitiveId() })));
    const ao = a => ({ getState_PrimitiveId: () => a.id, getState_Key: () => a.k, getState_ParentPrimitiveId: () => a.p, getState_ValueVisible: () => a.v, getState_KeyVisible: () => false,
      toAsync: () => ({ setState_ValueVisible: v => { a.v = v; }, setState_KeyVisible: () => {}, done: async () => {} }) });
    const e = { pcb_PrimitiveComponent: { getAll: async () => comps }, pcb_PrimitiveAttribute: { getAll: async () => AT.map(ao),
      modify: async (id, p) => { if (id.includes('Q1')) throw new Error('no'); AT.find(a => a.id === id).v = p.valueVisible; } } };
    const r = await relayBuild(e, 'pcbhiderefdes');
    ok(r.problems.length === 0 && r.hidden === 2 && AT.find(a => a.id === 'aDesignatorcU1').v === true && AT.filter(a => a.k === 'Designator' && a.p !== 'cU1').every(a => a.v === false),
      'G29: designators of the 2 DTL parts hidden (one via toAsync), U1 keeps its refdes ' + JSON.stringify(r.problems));
  }
  {
    // G30 / G31: 6 columns on the real board (5000 x 7000 mil, y 58..7058), cells 388 x 398 like the user's gate
    const S = {}; let n = 0; const add = (des, x, y) => { S['c' + (++n)] = { des, x, y, rot: 0 }; };
    const T = { D1: [-100, 300], D2: [0, 300], D3: [100, 300], R1: [-150, 100], R2: [140, 105], Q1: [0, 0] };
    const PADS = { D: [[0, -50], [0, 50]], R: [[0, -50], [0, 50]], Q: [[-50, 0], [0, 0], [50, 0]] };
    const GT = ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4'];
    const gate = (suf, qx, qy) => { for (const [r, [dx, dy]] of Object.entries(T)) add(r + suf, qx + dx, qy + dy); };
    for (let b = 7; b >= 0; b--) GT.forEach((g, k) => gate('$BIT' + b + '/' + g, 1800 + k * 388, 6500 - (7 - b) * 398 - 398));
    gate('$INV_L', 1800, 6500);
    add('P4', 4358, 6582); add('U1', 704, 482);
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => 0 });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y }),
        getAllPinsByPrimitiveId: async id => (S[id].des === 'P4' ? [[-100, 0], [100, 0], [0, 150]] : PADS[S[id].des[0]] || []).map(([dx, dy]) => ({ getState_X: () => S[id].x + dx, getState_Y: () => S[id].y + dy })) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_PrimitiveId: () => 'o', getState_LineWidth: () => 10, getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', 14, 7058, 5000, 7000, 0, 50] }) }] },
      pcb_Primitive: { getPrimitivesBBox: async () => ({ minX: 9, minY: 53, maxX: 5019, maxY: 7063 }) } };
    const plan = await relayBuild(e, 'pcbfitplan6');
    const r = await relayBuild(e, 'pcbfit6');
    const q = Object.values(S).filter(s => s.des.startsWith('Q1$'));
    const xs = [...new Set(q.map(s => Math.round(s.x)))].sort((a, b) => a - b), MM = 1 / 0.0254;
    let bad = [];
    for (const s of Object.values(S)) { if (!s.des.includes('$')) continue;
      for (const [dx, dy] of PADS[s.des[0]]) { const x = s.x + dx, y = s.y + dy;
        if (x < 114 || x > 4914 || y < 158 || y > 6958) bad.push(s.des + ' off board');
        if (x > 5014 - 30 * MM && y > 7058 - 20 * MM) bad.push(s.des + ' in P4 corner');
        if (x < 14 + 90 * MM && y < 58 + 20 * MM) bad.push(s.des + ' in LED area'); } }
    const qy = d => S[Object.keys(S).find(k => S[k].des === 'Q1' + d)];
    const top = Math.max(...q.map(s => s.y)), topRow = q.filter(s => Math.abs(s.y - top) < 1).length;
    ok(plan.problems.length === 0 && r.problems.length === 0 && r.moved === 390 && xs.length === 6 && bad.length === 0 && topRow > 1 && topRow < 6
      && Math.abs(qy('$INV_L').y - top) < 1 && Math.abs(qy('$BIT7/U1').x - qy('$INV_L').x - 390) < 1 && Math.abs(Math.max(...xs) + 140 + 25 - 4914) < 1,   // rightmost pad (R2, +140) + 25 mil margin on the usable edge
      'G30/G31: 65 gates in 6 columns, signal order from INV_L, top row ' + topRow + ' gates beside the P4 corner, inside the board, clear of P4 + LED area ' + JSON.stringify(r.problems) + ' ' + bad.slice(0, 3) + ' ' + r.method);
  }
  {
    // G32: MCP23017 modules left of the DTL block; footprints rotate for real (CCW, Y up), pad numbers as EasyEDA gives them
    const FP = { DIP: [], LA: [], R: [['1', -206, 0], ['2', 206, 0]], C: [['1', -31, 0], ['2', 31, 0]], D: [['1', 0, -50], ['2', 0, 50]], Q: [['1', -50, 0], ['2', 0, 0], ['3', 50, 0]] };
    for (let i = 1; i <= 28; i++) FP.DIP.push([String(i), i <= 14 ? -650 + 100 * (i - 1) : 650 - 100 * (i - 15), i <= 14 ? -150 : 150]);
    for (let n = 1; n <= 16; n++) FP.LA.push([String(n), -350 + 100 * Math.floor((n - 1) / 2), (n - 1) % 2 ? 50 : -50]);
    const kind = d => (/^U\d$/.test(d) ? 'DIP' : /^LA/.test(d) ? 'LA' : /^R\d+$/.test(d) ? 'R' : /^C\d$/.test(d) ? 'C' : d[0]);
    const S = {}; let n = 0; const add = (des, x, y, rot) => { S['c' + (++n)] = { des, x, y, rot: rot || 0 }; };
    const T = { D1: [-100, 300], D2: [0, 300], D3: [100, 300], R1: [-150, 100], R2: [140, 105], Q1: [0, 0] };
    const gates = ['$INV_L']; for (let b = 7; b >= 0; b--) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) gates.push('$BIT' + b + '/' + g);
    gates.forEach((g, i) => { const c = i % 6, r = Math.floor(i / 6); for (const [p, [dx, dy]] of Object.entries(T)) add(p + g, 2809 + c * 388 + dx, 6583 - r * 398 + dy); });
    for (const d of ['U2', 'U3', 'U4', 'LA1', 'LA2', 'LA3', 'LA4', 'LA5', 'LA6', 'R97', 'R98', 'R99', 'R100', 'R101', 'R102', 'C3', 'C4', 'C5']) add(d, -3000, -3000, 90);
    const rot = (x, y, r) => { const a = r * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
    const pads = id => { const s = S[id]; return FP[kind(s.des)].map(([nm, dx, dy]) => { const v = rot(dx, dy, s.rot); return { getState_PadNumber: () => nm, getState_X: () => s.x + v[0], getState_Y: () => s.y + v[1] }; }); };
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_PrimitiveId: () => 'o', getState_LineWidth: () => 10, getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', 14, 7058, 5000, 7000, 0, 50] }) }] },
      pcb_Primitive: { getPrimitivesBBox: async () => ({ minX: 9, minY: 53, maxX: 5019, maxY: 7063 }) } };
    const r = await relayBuild(e, 'pcbmcp');
    const P = (d, num) => { const id = Object.keys(S).find(k => S[k].des === d); const p = pads(id).find(q => q.getState_PadNumber() === num); return [Math.round(p.getState_X()), Math.round(p.getState_Y())]; };
    const bad = [];
    for (const [U, HB, HA] of [['U2', 'LA3', 'LA6'], ['U3', 'LA2', 'LA5'], ['U4', 'LA1', 'LA4']]) {
      if (!(P(U, '1')[0] < P(U, '14')[0] && P(U, '1')[1] === P(U, '14')[1] && P(U, '1')[1] < P(U, '28')[1])) bad.push(U + ' not horizontal with pin 1 lower-left');
      const sB = Math.sign(P(U, '1')[1] - P(U, '28')[1]);
      for (let k = 0; k < 8; k++) {
        const hb = P(HB, String(2 * k + 1)), ub = P(U, String(k + 1)), ha = P(HA, String(2 * k + 1)), ua = P(U, String(28 - k));
        if (hb[0] !== ub[0] || hb[1] - ub[1] !== sB * 300 || P(HB, String(2 * k + 2))[1] - ub[1] !== sB * 200) bad.push(HB + '-' + (2 * k + 1) + ' not over ' + U + '-' + (k + 1));
        if (ha[0] !== ua[0] || ua[1] - ha[1] !== sB * 200) bad.push(HA + '-' + (2 * k + 1) + ' not over ' + U + '-' + (28 - k));
      }
      if (Math.sign(P(HA, '2')[1] - P(HA, '1')[1]) !== -sB) bad.push(U + ' port-A header: GND row faces the chip');
    }
    for (const [R, U, pn] of [['R97', 'U3', '15'], ['R98', 'U2', '18'], ['R99', 'U3', '18'], ['R100', 'U4', '15'], ['R101', 'U4', '16'], ['R102', 'U4', '18']]) {
      const a = P(R, '1'), b = P(R, '2'), q = P(U, pn), out = Math.sign(P(U, '14')[0] - P(U, '1')[0]);
      if (a[0] !== q[0] || Math.abs(a[1] - q[1]) < 200 || Math.abs(a[1] - q[1]) > 400 || b[1] !== a[1] || Math.sign(b[0] - a[0]) !== out) bad.push(R + ' not lying flat off ' + U + '-' + pn); }
    for (const [C, U] of [['C3', 'U2'], ['C4', 'U3'], ['C5', 'U4']]) { const a = P(C, '1'), b = P(C, '2'), p9 = P(U, '9'), p10 = P(U, '10');
      if (Math.abs(a[0] - p9[0]) >= Math.abs(b[0] - p9[0]) || Math.abs((a[0] + b[0]) / 2 - (p9[0] + p10[0]) / 2) > 1 || Math.abs(a[1] - p9[1]) !== 200) bad.push(C + ' not between ' + U + ' pins 9/10'); }
    ok(r.problems.filter(p => !/^P4 not found/.test(p)).length === 0 && r.modules.length === 3 && bad.length === 0 && P('U2', '1')[1] > P('U3', '1')[1] && P('U3', '1')[1] > P('U4', '1')[1] && r.modules.every(m => m.boxMil.x1 === r.modules[0].boxMil.x1) && Math.max(...r.modules.map(m => m.boxMil.x2)) === 2258   // left-justified group, widest module's pads 230 from the DTL
      && r.modules[0].boxMil.y2 === 6958 && r.modules[1].boxMil.y2 === r.modules[0].boxMil.y1 - 50 && r.modules[2].boxMil.y1 === 58 + 787 + 1 + 50,   // U4 just above the LED area   // DTL left edge = leftmost R1 pad (gate -150, flat mock footprint -206) - 25 margin; channel 230
      'G32: U2, U3 at the top, U4 low (gap kept), group next to the DTL and left-justified, pin 1 lower-left; LA headers pin-for-pin on both ports (port A GND row outside, port B GND row inside - the only way with straight signals); R97-R102 flat off their pins; C3-C5 at VDD ' + JSON.stringify(r.problems) + ' ' + bad.slice(0, 4) + ' ' + JSON.stringify(r.modules.map(m => m.boxMil)));
  }
  {
    // G33 after G32: U11-U16 (HC157 = DIP-16, HC74 = DIP-14) + C11-C16 into the free space left of the DTL, nearest U4
    const dip = N => { const a = []; for (let i = 1; i <= N; i++) { const h = N / 2; a.push([String(i), i <= h ? -(h - 1) * 50 + 100 * (i - 1) : (h - 1) * 50 - 100 * (i - h - 1), i <= h ? -150 : 150]); } return a; };
    const FP = { DIP28: dip(28), DIP16: dip(16), DIP14: dip(14), LA: [], R: [['1', -206, 0], ['2', 206, 0]], RV: [['1', 0, -50], ['2', 0, 50]], C: [['1', -31, 0], ['2', 31, 0]], CT: [['1', -100, 0], ['2', 100, 0]], D: [['1', 0, -50], ['2', 0, 50]], Q: [['1', -50, 0], ['2', 0, 0], ['3', 50, 0]] };
    for (let n = 1; n <= 16; n++) FP.LA.push([String(n), -350 + 100 * Math.floor((n - 1) / 2), (n - 1) % 2 ? 50 : -50]);
    let uprightR = false;   // real DTL resistors stand upright (2.54 mm); G32/G33 expectations were made with flat ones
    const kind = d => (uprightR && /^R[12][$]/.test(d) ? 'RV' : /^U[234]$/.test(d) ? 'DIP28' : /^U1[12]$/.test(d) ? 'DIP16' : /^U1[3-6]$/.test(d) ? 'DIP14' : /^LA/.test(d) ? 'LA' : /^R\d+$/.test(d) ? 'R' : /^C1\d$/.test(d) ? 'CT' : /^C\d$/.test(d) ? 'C' : d[0]);
    const S = {}; let n = 0; const add = (des, x, y, rot) => { S['c' + (++n)] = { des, x, y, rot: rot || 0 }; };
    const T = { D1: [-100, 300], D2: [0, 300], D3: [100, 300], R1: [-150, 100], R2: [140, 105], Q1: [0, 0] };
    const gates = ['$INV_L']; for (let b = 7; b >= 0; b--) for (const g of ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4']) gates.push('$BIT' + b + '/' + g);
    gates.forEach((g, i) => { const c = i % 6, r = Math.floor(i / 6); for (const [p, [dx, dy]] of Object.entries(T)) add(p + g, 2809 + c * 388 + dx, 6583 - r * 398 + dy); });
    for (const d of ['U2', 'U3', 'U4', 'LA1', 'LA2', 'LA3', 'LA4', 'LA5', 'LA6', 'R97', 'R98', 'R99', 'R100', 'R101', 'R102', 'C3', 'C4', 'C5', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16']) add(d, -3000, -3000, 90);
    add('CON1', 300, 1200, 0);   // something already on the board, low on the left (ESP32 corner)
    const rot = (x, y, r) => { const a = r * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
    FP.CON1 = [['1', 0, -150], ['2', 0, -50], ['3', 0, 50], ['4', 0, 150]];
    const pads = id => { const s = S[id]; return (FP[s.des === 'CON1' ? 'CON1' : kind(s.des)] || []).map(([nm, dx, dy]) => { const v = rot(dx, dy, s.rot); return { getState_PadNumber: () => nm, getState_X: () => s.x + v[0], getState_Y: () => s.y + v[1] }; }); };
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_PrimitiveId: () => 'o', getState_LineWidth: () => 10, getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', 14, 7058, 5000, 7000, 0, 50] }) }] },
      pcb_Primitive: { getPrimitivesBBox: async () => ({ minX: 9, minY: 53, maxX: 5019, maxY: 7063 }) } };
    const r1 = await relayBuild(e, 'pcbmcp');
    const r = await relayBuild(e, 'pcbhc');
    const idOf = d => Object.keys(S).find(k => S[k].des === d);
    const P = (d, num) => { const p = pads(idOf(d)).find(q => q.getState_PadNumber() === num); return [Math.round(p.getState_X()), Math.round(p.getState_Y())]; };
    const box = d => { const ps = pads(idOf(d)).map(p => [p.getState_X(), p.getState_Y()]); return [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))]; };
    const hit = (a, b, m) => a[0] - m < b[2] && a[2] + m > b[0] && a[1] - m < b[3] && a[3] + m > b[1];
    const bad = [], others = Object.values(S).filter(s => !/^(U1[1-6]|C1[1-6])$/.test(s.des) && s.x > 0).map(s => s.des);
    for (const u of ['U11', 'U12', 'U13', 'U14', 'U15', 'U16']) {
      const N = u < 'U13' ? 16 : 14, b = box(u), c = 'C' + u.slice(1), vcc = P(u, String(N));
      if (!(P(u, '1')[0] < P(u, String(N / 2))[0] && P(u, '1')[1] === P(u, String(N / 2))[1] && P(u, '1')[1] < vcc[1])) bad.push(u + ' not horizontal pin 1 bottom-left');
      if (b[0] < 114 || b[2] > 4914 || b[1] < 158 + 787 || b[3] > 6958) bad.push(u + ' off the usable board / in the LED area');
      if (P(c, '1')[1] !== vcc[1] || P(c, '1')[0] >= b[0] || P(c, '2')[1] >= P(c, '1')[1]) bad.push(c + ' not standing left of ' + u + ' VCC');
      for (const o of others.concat(['U11', 'U12', 'U13', 'U14', 'U15', 'U16'].filter(x => x !== u))) if (hit(b, box(o), 60)) bad.push(u + ' overlaps ' + o);
    }
    const col = d => P(d, '1')[0];
    ok(r1.modules.length === 3 && r.problems.filter(p => !/^P4 not found/.test(p)).length === 0 && bad.length === 0 && /^2 columns x 3 rows/.test(r.arrangement) && col('U11') === col('U13') && col('U13') === col('U14') && col('U12') === col('U15') && P('U11', '1')[1] > P('U13', '1')[1]
      && ['U11', 'U12', 'U13', 'U14', 'U15', 'U16'].every(u => box(u)[3] < r1.modules[1].boxMil.y1) && /below U3/.test(r.target) && /lifted under/.test(r.u4Module) && Math.min(...['U4', 'LA1', 'LA4'].map(d => box(d)[0])) - 60 === r1.modules[0].boxMil.x1
      && Math.max(...['U4', 'LA1', 'LA4', 'R100', 'R101', 'R102', 'C5'].map(d => box(d)[3])) < Math.min(...['U13', 'U14', 'U15', 'U16'].map(u => box(u)[1]))
      && Math.abs(Math.min(...['C11', 'C13', 'C14'].map(c => box(c)[0])) - 60 - 114) < 1,
      'G33: U11-U16 flush with the board left edge in the gap below U3, U4 lifted under them (x kept), horizontal (pin 1 left), C11-C16 at VCC, 2 columns (U11/U13/U14, U12/U15/U16), clear of the MCP modules, DTL, CON1 and the LED area ' + JSON.stringify(r.problems) + ' ' + bad.slice(0, 4) + ' ' + r.arrangement + ' ' + JSON.stringify(r.placed) + ' ' + r.u4Module);
    {
      // G38 after G32/G33: an RLED row at the bottom, a slot hole on the right; left column 200 off the edges, gates spread
      for (let i = 0; i < 16; i++) add('RLED' + i, 2600 + 125 * i, 806, 90);   // standing: pads y 600..1012
      const fills = [{ layer: 12, src: ['CIRCLE', 4700, 3000, 69] }];
      e.pcb_PrimitiveFill = { getAll: async () => fills.map((f, i) => ({ getState_PrimitiveId: () => 'f' + i, getState_Layer: () => f.layer, getState_ComplexPolygon: () => ({ getSource: () => f.src }) })) };
      uprightR = true;
      const r3 = await relayBuild(e, 'pcbspread');
      const L = ['U2', 'U3', 'U4', 'LA1', 'LA2', 'LA3', 'LA4', 'LA5', 'LA6', 'R97', 'R98', 'R99', 'R100', 'R101', 'R102', 'C3', 'C4', 'C5', 'U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16'];
      const lb = L.map(box), lx1 = Math.min(...lb.map(b => b[0])), lx2 = Math.max(...lb.map(b => b[2])), ly2 = Math.max(...lb.map(b => b[3]));
      const gids = Object.keys(S).filter(k => S[k].des.includes('$')), gp = gids.flatMap(k => pads(k).map(p => [p.getState_X(), p.getState_Y()]));
      const gx1 = Math.min(...gp.map(p => p[0])), gx2 = Math.max(...gp.map(p => p[0])), gy1 = Math.min(...gp.map(p => p[1])), gy2 = Math.max(...gp.map(p => p[1]));
      const nearHole = gp.some(([x, y]) => Math.hypot(x - 4700, y - 3000) < 69 + 100);
      const p4 = gp.some(([x, y]) => x > 5014 - 1181 && y > 7058 - 787);
      ok(r3.problems.filter(p => !/^P4 not found/.test(p)).length === 0 && lx1 >= 214 - 0.5 && ly2 <= 6858 + 0.5 && gx1 - lx2 >= 300 - 0.5 && gx2 <= 4814 + 0.5 && gy2 <= 6858 + 0.5 && gy1 >= 1012 + 300 - 0.5 && !nearHole && !p4 && r3.pitchMil.y > 450 && /^RLED/.test(r3.bottomLimitBy),
        'G38: left column 200 mil off the edges, gates 300 from it, 200 from right/top, 300 above the RLED row, clear of the slot hole and the P4 corner, rows spread '
        + JSON.stringify(r3.problems) + ' ' + JSON.stringify(r3.pitchMil) + ' ' + JSON.stringify(r3.dtlAfterPadsMil) + ' left x ' + lx1 + '..' + lx2 + ' top ' + ly2 + ' gates x ' + gx1 + '..' + gx2 + ' y ' + gy1 + '..' + gy2 + ' hole ' + nearHole + ' p4 ' + p4);
      // G39: power parts (off the board, top right) into the corner under P4, gates re-flow round them
      FP.U = [['1', -100, 0], ['2', 0, 0], ['3', 100, 0]];
      add('P4', 4300, 6900, 0); FP.P4 = [['1', -200, -50], ['2', 200, -50], ['3', -200, 50], ['4', 200, 50]];
      for (const [d, x] of [['C1', 5600], ['U5', 5900], ['C2', 6200], ['C7', 6500], ['C8', 6800], ['C6', 7100], ['R106', 7400]]) add(d, x, 6500, 0);
      e.pcb_Primitive = { getPrimitivesBBox: async ids => { if (ids[0] === 'o') return { minX: 9, minY: 53, maxX: 5019, maxY: 7063 };
        const ps = pads(ids[0]).map(p => [p.getState_X(), p.getState_Y()]); if (!ps.length) return null;
        return { minX: Math.min(...ps.map(p => p[0])) - 60, maxX: Math.max(...ps.map(p => p[0])) + 60, minY: Math.min(...ps.map(p => p[1])) - 60, maxY: Math.max(...ps.map(p => p[1])) + 60 }; } };
      const kindOld = FP.P4; const pads2 = id => { const s2 = S[id]; return s2.des === 'P4' ? FP.P4.map(([nm, dx, dy]) => ({ getState_PadNumber: () => nm, getState_X: () => s2.x + dx, getState_Y: () => s2.y + dy })) : pads(id); };
      e.pcb_PrimitiveComponent.getAllPinsByPrimitiveId = async id => pads2(id);
      const r4 = await relayBuild(e, 'pcbpower');
      const PW = ['C1', 'U5', 'C2', 'C7', 'C8', 'C6', 'R106'], pb = PW.map(d => { const ps = pads2(idOf(d)).map(p => [p.getState_X(), p.getState_Y()]); return [Math.min(...ps.map(p => p[0])), Math.min(...ps.map(p => p[1])), Math.max(...ps.map(p => p[0])), Math.max(...ps.map(p => p[1]))]; });
      const p4pads = pads2(idOf('P4')).map(p => [p.getState_X(), p.getState_Y()]), p4y1 = Math.min(...p4pads.map(p => p[1]));
      const gp2 = Object.keys(S).filter(k => S[k].des.includes('$')).flatMap(k => pads(k).map(p => [p.getState_X(), p.getState_Y()]));
      const clash = gp2.filter(([x, y]) => pb.some(b => x > b[0] - 100 && x < b[2] + 100 && y > b[1] - 100 && y < b[3] + 100)).length;
      ok(r4.problems.filter(p => !/^P4 not found/.test(p)).length === 0 && pb.every(b => b[2] <= 4814 + 0.5 && b[3] < p4y1 - 100 && b[0] >= 4814 - 1310 - 1) && clash === 0 && gp2.every(([x, y]) => y >= 1312 - 0.5),
        'G39: U5, C1, C2, C6-C8, R106 packed under P4 in the top-right corner (200 mil from the edge, 100+ below P4), gates re-flowed clear of them '
        + JSON.stringify(r4.problems) + ' ' + JSON.stringify(r4.powerBlockMil) + ' clash ' + clash + ' ' + JSON.stringify(r4.pitchMil) + ' ' + JSON.stringify(r4.power));
    }
  }
  {
    // G34: LEDR0-15 from the user's four corners (panel frame), RLED0-15 standing in one row above them
    const FP = { LED: [['1', -50, 0], ['2', 50, 0]], R: [['1', -206, 0], ['2', 206, 0]] };
    const S = {}; let n = 0; const add = (des, x, y, rot) => { S['c' + (++n)] = { des, x, y, rot: rot || 0 }; };
    for (let i = 0; i < 16; i++) { add('LEDR' + i, -2000, -2000 - 100 * i, 90); add('RLED' + i, -3000, -2000 - 100 * i, 0); }
    const rot = (x, y, r) => { const a = r * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
    const pads = id => { const s = S[id]; return FP[/^LED/.test(s.des) ? 'LED' : 'R'].map(([nm, dx, dy]) => { const v = rot(dx, dy, s.rot); return { getState_PadNumber: () => nm, getState_X: () => s.x + v[0], getState_Y: () => s.y + v[1] }; }); };
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) },
      pcb_PrimitivePolyline: { getAll: async () => [{ getState_PrimitiveId: () => 'o', getState_LineWidth: () => 10, getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', 14, 7058, 5000, 7000, 0, 50] }) }] },
      pcb_Primitive: { getPrimitivesBBox: async () => ({ minX: 9, minY: 53, maxX: 5019, maxY: 7063 }) } };
    const r = await relayBuild(e, 'pcbled');
    const idOf = d => Object.keys(S).find(k => S[k].des === d);
    const P = (d, num) => { const p = pads(idOf(d)).find(q => q.getState_PadNumber() === num); return [Math.round(p.getState_X()), Math.round(p.getState_Y())]; };
    const bad = [];
    for (let i = 0; i < 16; i++) { const L = 'LEDR' + i, R = 'RLED' + i, a = P(L, '1'), k = P(L, '2'), r1 = P(R, '1'), r2 = P(R, '2');
      if (!(a[1] === k[1] && a[0] < k[0])) bad.push(L + ' not anode-left');
      if (!(r1[0] === r2[0] && r1[1] < r2[1])) bad.push(R + ' not standing pad 1 down');
      if (Math.abs(r1[0] - k[0]) > 125) bad.push(R + ' not above its LED cathode'); }
    const rx = [...Array(16).keys()].map(i => P('RLED' + i, '1')[0]).sort((a, b) => a - b), steps = new Set(rx.slice(1).map((x, i) => x - rx[i]));
    const ys = new Set([...Array(16).keys()].map(i => P('RLED' + i, '1')[1]));
    ok(r.frame === 'origin at the board top-left corner' && S[idOf('LEDR0')].x === 3314 && S[idOf('LEDR0')].y === 658 && S[idOf('LEDR15')].x === 1564 && S[idOf('LEDR15')].y === 758
      && bad.length === 0 && steps.size === 1 && steps.has(125) && ys.size === 1 && r.problems.length === 1 && /only 100 mil apart/.test(r.problems[0]),
      'G34: LEDs on the corners (panel origin = board top-left), anode left; RLED0-15 standing in one cordwood row, 125 mil pitch, over the cathodes; row-gap warning '
      + r.frame + ' ' + JSON.stringify(r.problems) + ' ' + bad.slice(0, 4) + ' ' + [...steps] + ' ' + r.notes);
  }
  {
    // G35: everything moves by (-204, -6582); outline R to -190,476; pads/attributes that ride with their part are not moved twice
    const comps = { a: { des: 'U2', x: 1000, y: 6000 }, b: { des: 'LEDR0', x: 3314, y: 658 } };
    const pads = { p1: { x: 1050, y: 6000, parent: 'a' }, p2: { x: 3364, y: 658, parent: 'b' }, free: { x: -3000, y: -19000 } };
    const attrs = { t1: { x: 1000, y: 6100, parent: 'a' } };
    const lines = { l1: { sx: 100, sy: 100, ex: 200, ey: 300 } };
    let outline = ['R', 14, 7058, 5000, 7000, 0, 50], arcPoly = [500, 500, 'ARC', 90, 600, 600, 'L', 500, 600];
    const fills = []; let origin = { offsetX: 14, offsetY: 7058 }, groups = 0;
    const g = (o, m) => new Proxy({}, { get: (_, k) => () => m[k.replace('getState_', '')] });
    const mkComp = id => g(null, { PrimitiveId: id, Designator: comps[id].des, X: comps[id].x, Y: comps[id].y });
    const e = {
      pcb_Document: { beginCommandGroup: async () => ({ groupId: 'g1' }), commitCommandGroup: async () => (groups++, true), getCanvasOrigin: async () => origin, setCanvasOrigin: async (x, y) => (origin = { offsetX: x, offsetY: y }, true) },
      pcb_MathPolygon: { createPolygon: s => ({ getSource: () => s }), createComplexPolygon: s => ({ getSource: () => s }) },
      pcb_PrimitiveComponent: { getAll: async () => Object.keys(comps).map(mkComp), getAllPinsByPrimitiveId: async () => [],
        modify: async (id, p) => { const c = comps[id], ddx = p.x - c.x, ddy = p.y - c.y; c.x = p.x; c.y = p.y;
          for (const q of Object.values(pads)) if (q.parent === id) { q.x += ddx; q.y += ddy; } return true; } },   // pads ride along, attributes do not
      pcb_PrimitivePad: { getAll: async () => Object.keys(pads).map(id => g(null, { PrimitiveId: id, X: pads[id].x, Y: pads[id].y })), modify: async (id, p) => Object.assign(pads[id], { x: p.x, y: p.y }) },
      pcb_PrimitiveAttribute: { getAll: async () => Object.keys(attrs).map(id => g(null, { PrimitiveId: id, X: attrs[id].x, Y: attrs[id].y })), modify: async (id, p) => Object.assign(attrs[id], { x: p.x, y: p.y }) },
      pcb_PrimitiveLine: { getAll: async () => Object.keys(lines).map(id => g(null, { PrimitiveId: id, StartX: lines[id].sx, StartY: lines[id].sy, EndX: lines[id].ex, EndY: lines[id].ey })),
        modify: async (id, p) => Object.assign(lines[id], { sx: p.startX, sy: p.startY, ex: p.endX, ey: p.endY }) },
      pcb_PrimitivePolyline: { getAll: async () => [g(null, { PrimitiveId: 'o', Layer: 11, Polygon: { getSource: () => outline } }), g(null, { PrimitiveId: 'q', Layer: 3, Polygon: { getSource: () => arcPoly } })],
        modify: async (id, p) => { if (id === 'o') outline = p.polygon.getSource(); else arcPoly = p.polygon.getSource(); return true; } },
      pcb_PrimitiveFill: { getAll: async () => fills.map((f, i) => g(null, { PrimitiveId: 'f' + i, Layer: f.layer, ComplexPolygon: f.poly })), modify: async () => true,
        create: async (layer, poly) => (fills.push({ layer, poly }), {}) },
    };
    const r = await relayBuild(e, 'pcbrebase');
    const r2 = await relayBuild(e, 'pcbrebase');   // second run: nothing to move, hole already there
    ok(r.problems.length === 0 && JSON.stringify(outline) === JSON.stringify(['R', -190, 476, 5000, 7000, 0, 50]) && comps.a.x === 796 && comps.a.y === -582 && comps.b.y === 658 - 6582
      && pads.p1.x === 846 && pads.free.x === -3204 && pads.free.y === -25582 && attrs.t1.x === 796 && attrs.t1.y === -482 && lines.l1.sx === -104 && lines.l1.ey === -6282
      && JSON.stringify(arcPoly) === JSON.stringify([296, -6082, 'ARC', 90, 396, -5982, 'L', 296, -5982]) && origin.offsetX === 0 && origin.offsetY === 0 && fills.length === 1 && fills[0].layer === 12
      && JSON.stringify(fills[0].poly.getSource()) === JSON.stringify(['CIRCLE', 0, 0, 68.9]) && groups === 2 && r2.toolingHole === 'already there' && r2.shiftMil[0] === 0 && r2.shiftMil[1] === 0,
      'G35: outline to -190,476, parts/tracks/free pads/attributes moved once by -204,-6582, arc polygon shifted, canvas origin 0,0, slot hole at 0,0 (once) '
      + JSON.stringify(r.problems) + ' ' + JSON.stringify(r.moved) + ' ' + JSON.stringify(outline) + ' ' + JSON.stringify(arcPoly) + ' ' + JSON.stringify(attrs) + ' ' + JSON.stringify(pads));
  }
  {
    // G36: G LEDs ordered by their U1 pads (U1 left of / below the box: right column = near), G37: LEDF1-4 + RLEDF continuing the RLED row
    const S = {}; let n = 0; const add = (des, x, y, rot) => { S['c' + (++n)] = { des, x, y, rot: rot || 0 }; };
    const GP = { G5: 1, G6: 2, G7: 3, G8: 4, G10: 6, G20: 7, G21: 8, G4: 13 }, GPIO = { G5: 5, G6: 6, G7: 7, G8: 8, G10: 10, G20: 20, G21: 21, G4: 4 };
    for (const g of Object.keys(GP)) { add(g, -2000, -9000, 90); add('R' + g, -3000, -9000, 0); }
    for (let i = 1; i <= 4; i++) { add('LEDF' + i, -2000, -8000 - 100 * i, 90); add('RLEDF' + i, -3000, -8000 - 100 * i, 0); }
    for (let i = 0; i < 16; i++) add('RLED' + i, i < 8 ? 3239 - 250 * i : 3364 - 250 * (i - 8), -6100 + 206, 90);   // the G34 row (pad low at -6100)
    add('U1', 500, -6000, 0);
    // U1: 16 pads, 1-8 down the RIGHT column (x 850, top first), 9-16 up the left column (x 150) - pin 13 = 5th from the bottom on the left
    const U1P = []; for (let i = 1; i <= 8; i++) U1P.push([String(i), 350, 400 - 100 * (i - 1)]); for (let i = 9; i <= 16; i++) U1P.push([String(i), -350, -300 + 100 * (i - 9)]);
    const rot = (x, y, r) => { const a = r * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
    const netOf = (d, nm) => { if (d === 'U1') { const g = Object.keys(GP).find(k => String(GP[k]) === nm); return g ? 'GPIO' + GPIO[g] : 'X' + nm; }
      const base = d.replace(/^R(?=G|LEDF)/, ''); if (/^R(G|LEDF)/.test(d)) return nm === '2' ? 'K_' + base : 'GND';
      if (/^RLED\d/.test(d)) return nm === '1' ? 'K_LEDR' : 'GND'; return nm === '1' ? (GP[d] ? 'GPIO' + GPIO[d] : 'A_' + d) : 'K_' + d; };
    const pads = id => { const s = S[id]; const fp = s.des === 'U1' ? U1P : /^(G|LED)/.test(s.des) ? [['1', -50, 0], ['2', 50, 0]] : [['1', -206, 0], ['2', 206, 0]];
      return fp.map(([nm, dx, dy]) => { const v = rot(dx, dy, s.rot); return { getState_PadNumber: () => nm, getState_X: () => s.x + v[0], getState_Y: () => s.y + v[1], getState_Net: () => netOf(s.des, nm) }; }); };
    const obj = id => ({ getState_PrimitiveId: () => id, getState_Designator: () => S[id].des, getState_X: () => S[id].x, getState_Y: () => S[id].y, getState_Rotation: () => S[id].rot });
    const e = { pcb_Document: { convertCanvasOriginToDataOrigin: async (x, y) => ({ x, y }) },
      pcb_PrimitiveComponent: { getAll: async () => Object.keys(S).map(obj), modify: async (id, p) => Object.assign(S[id], { x: p.x, y: p.y, rot: p.rotation }), getAllPinsByPrimitiveId: async id => pads(id) } };
    const r = await relayBuild(e, 'pcbledg');
    const idOf = d => Object.keys(S).find(k => S[k].des === d), Pp = (d, nm) => { const p = pads(idOf(d)).find(q => q.getState_PadNumber() === nm); return [Math.round(p.getState_X()), Math.round(p.getState_Y())]; };
    const order = Object.keys(GP).sort((a, b) => S[idOf(a)].x - S[idOf(b)].x), bad = [];
    for (const g of order) { const k = Pp(g, '2'), lo = Pp('R' + g, '2'), hi = Pp('R' + g, '1'); if (!(lo[0] === k[0] && hi[0] === k[0] && lo[1] < hi[1])) bad.push('R' + g); }
    ok(order.join(' ') === 'G4 G5 G6 G7 G8 G10 G20 G21' && bad.length === 0 && r.problems.length === 0 && S[idOf('G4')].x === 1000 && S[idOf('G21')].x === 2220,
      'G36: G LEDs left to right in U1 order (far-column G4 first, then pins 1..8 top-down), RG standing over each cathode ' + order.join(' ') + ' ' + JSON.stringify(r.problems) + ' ' + bad + ' ' + r.order);
    const r2 = await relayBuild(e, 'pcbledf');
    const xs = ['LEDF2', 'LEDF4', 'LEDF1', 'LEDF3'].map(d => Pp('R' + d, '2')), bad2 = [];
    if (JSON.stringify(xs.map(p => p[0])) !== JSON.stringify([1364, 1239, 1114, 989]) || !xs.every(p => p[1] === -6100)) bad2.push('cordwood ' + JSON.stringify(xs));
    for (const [d, x, y] of [['LEDF1', 1050, -6300], ['LEDF2', 1250, -6300], ['LEDF3', 1050, -6400], ['LEDF4', 1250, -6400]]) if (S[idOf(d)].x !== x || S[idOf(d)].y !== y) bad2.push(d);
    ok(bad2.length === 0 && r2.problems.length === 1, 'G37: LEDF1-4 on the user spots, RLEDF2/4/1/3 continue the RLED row leftwards at 125 mil ' + bad2 + ' ' + JSON.stringify(r2.problems) + ' ' + r2.cordwood);
  }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
