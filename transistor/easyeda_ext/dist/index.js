var edaEsbuildExportName = (() => {
/*
 * DTL (diode-transistor logic) for the relay computer: EasyEDA Pro schematic builder.
 * {"parts": [{"ref": "D1", "lcsc": "C402212", "mpn": "1N4148", "x": 300, "y": 400}, {"ref": "D2", "lcsc": "C402212", "mpn": "1N4148", "x": 300, "y": 300}, {"ref": "D3", "lcsc": "C402212", "mpn": "1N4148", "x": 550, "y": 400}, {"ref": "R1", "lcsc": "C119347", "mpn": "MF1/4W-10KOhm+-1% T", "x": 450, "y": 600}, {"ref": "R2", "lcsc": "C119324", "mpn": "MF1/4W-1KOhm+-1% T", "x": 750, "y": 600}, {"ref": "Q1", "lcsc": "C118536", "mpn": "2N2222A", "x": 750, "y": 400}], "nets": [{"ref": "D1", "pin": "K", "net": "A"}, {"ref": "D1", "pin": "A", "net": "AND_IN"}, {"ref": "D2", "pin": "K", "net": "B"}, {"ref": "D2", "pin": "A", "net": "AND_IN"}, {"ref": "D3", "pin": "A", "net": "AND_IN"}, {"ref": "D3", "pin": "K", "net": "BASE"}, {"ref": "R1", "pin": "1", "net": "VCC"}, {"ref": "R1", "pin": "2", "net": "AND_IN"}, {"ref": "R2", "pin": "1", "net": "VCC"}, {"ref": "R2", "pin": "2", "net": "OUT_AB"}, {"ref": "Q1", "pin": "B", "net": "BASE"}, {"ref": "Q1", "pin": "C", "net": "OUT_AB"}, {"ref": "Q1", "pin": "E", "net": "GND"}]} is filled in by build_eext.py from dtlnand2/parts.csv + dtlnand2/netlist.csv. Do not hand-edit the data here.
 *
 * Modes (one menu item each):
 *   probe     - G1: places one of each LCSC part, reports the pin names EasyEDA has, deletes them again. Changes nothing.
 *   dtlnand2  - G2: inside the DTL_NAND2 reuse block: places D1-D3, R1, R2, Q1 like the hand drawing, wires them,
 *               adds ports A, B, Y and VCC / GND flags.
 *   dtl2muxlatch - G4: inside the DTL_2MUX_LATCH block: wires 4 hand-placed DTL_NAND2 (2:1 MUX) + 1 DTL_DLATCH with named
 *               stubs, ports A, B, S, E, Q, QN.
 *   dtlreg16  - G5: the 16-bit register on one page: 16 hand-placed DTL_2MUX_LATCH in two columns (left = bits 15..8,
 *               right = 7..0) + 2 DTL_NAND2 HOLD inverters (HOLD active LOW, like the relay board), named stubs and ports.
 *   dtldlatch - G3: inside the DTL_DLATCH reuse block (or any page): wires four DTL_NAND2 blocks the user placed by hand
 *               into a gated D latch, adds ports D, E, Q, QN. (EasyEDA 4.1 will not place a reuse block from an extension.)
 * Guards: a page that is not empty is refused; a pin that cannot be matched by name is reported, never guessed;
 * an LCSC number must match exactly or the part is reported "not found".
 */
async function relayBuild(eda, MODE) {
  const DATA = {"parts": [{"ref": "D1", "lcsc": "C402212", "mpn": "1N4148", "x": 300, "y": 400}, {"ref": "D2", "lcsc": "C402212", "mpn": "1N4148", "x": 300, "y": 300}, {"ref": "D3", "lcsc": "C402212", "mpn": "1N4148", "x": 550, "y": 400}, {"ref": "R1", "lcsc": "C119347", "mpn": "MF1/4W-10KOhm+-1% T", "x": 450, "y": 600}, {"ref": "R2", "lcsc": "C119324", "mpn": "MF1/4W-1KOhm+-1% T", "x": 750, "y": 600}, {"ref": "Q1", "lcsc": "C118536", "mpn": "2N2222A", "x": 750, "y": 400}], "nets": [{"ref": "D1", "pin": "K", "net": "A"}, {"ref": "D1", "pin": "A", "net": "AND_IN"}, {"ref": "D2", "pin": "K", "net": "B"}, {"ref": "D2", "pin": "A", "net": "AND_IN"}, {"ref": "D3", "pin": "A", "net": "AND_IN"}, {"ref": "D3", "pin": "K", "net": "BASE"}, {"ref": "R1", "pin": "1", "net": "VCC"}, {"ref": "R1", "pin": "2", "net": "AND_IN"}, {"ref": "R2", "pin": "1", "net": "VCC"}, {"ref": "R2", "pin": "2", "net": "OUT_AB"}, {"ref": "Q1", "pin": "B", "net": "BASE"}, {"ref": "Q1", "pin": "C", "net": "OUT_AB"}, {"ref": "Q1", "pin": "E", "net": "GND"}]};
  const STUB = 20;                                         // 200 mil wire on each pin (units are 10 mil)
  const report = { mode: MODE, placed: 0, wires: 0, problems: [], pinsSeen: {} };
  const devCache = {};

  const norm = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ALIAS = {
    // v0.1.1: EasyEDA's 1N4148 (C402212) names its pins 1:C, 2:A - 'C' = cathode. Safe here: K is only ever asked of a diode.
    A: ['A', 'ANODE', '+', 'P'], K: ['K', 'C', 'CATHODE', '-', 'N'],
    B: ['B', 'BASE'], C: ['C', 'COLLECTOR'], E: ['E', 'EMITTER'],
  };
  // '+' and '-' normalise to '' - drop empty aliases so a pin WITHOUT a name never matches a role
  const aliasesOf = want => { const w = norm(want); return (ALIAS[w] ? ALIAS[w].map(norm) : [w]).filter(Boolean); };
  const SG = (o, k) => { try { return o['getState_' + k](); } catch (e) { return undefined; } };

  async function device(lcsc) {
    if (devCache[lcsc] !== undefined) return devCache[lcsc];
    let found = null;
    try { found = await eda.lib_Device.getByLcscIds(lcsc, undefined, true); } catch (e) {}
    if (!found) { try { found = await eda.lib_Device.getByLcscIds(lcsc); } catch (e) {} }
    let list = Array.isArray(found) ? found : (found ? [found] : []);
    if (!list.length) {   // getByLcscIds misses some parts: keyword search, keep only hits that carry this exact LCSC number
      const mpn = (DATA.parts.find(p => p.lcsc === lcsc) || {}).mpn;
      report.searched = report.searched || {};
      for (const kw of [lcsc, mpn].filter(Boolean)) {
        let res = null;
        try { res = await eda.lib_Device.search(kw); } catch (e) { report.searched[kw] = 'error ' + String((e && e.message) || e); continue; }
        const hits = Array.isArray(res) ? res : (res && Array.isArray(res.list) ? res.list : []);
        const exact = it => { const want = lcsc.toUpperCase(); const vals = []; const walk = o => { if (o && typeof o === 'object') Object.values(o).forEach(walk); else if (o != null) vals.push(String(o).toUpperCase().trim()); }; walk(it); return vals.includes(want); };
        const mine = hits.filter(exact);
        report.searched[kw] = hits.length + ' hits, ' + mine.length + ' with ' + lcsc;
        if (mine.length) { list = mine; break; }
      }
    }
    const hasFoot = it => Object.keys(it || {}).some(k => /foot/i.test(k) && it[k] && JSON.stringify(it[k]) !== '""' && JSON.stringify(it[k]) !== '{}');
    const item = list.find(hasFoot) || list[0];
    if (!item) { report.problems.push('LCSC ' + lcsc + ' not found in the system library - nothing substituted'); devCache[lcsc] = null; return null; }
    if (!item.libraryUuid) { try { item.libraryUuid = await eda.lib_LibrariesList.getSystemLibraryUuid(); } catch (e) {} }
    devCache[lcsc] = item;
    return item;
  }

  async function pinsOf(comp) {
    const id = comp.getState_PrimitiveId();
    let pins = null;
    try { pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(id); } catch (e) {}
    if (!pins || !pins.length) { try { pins = await comp.getAllPins(); } catch (e) {} }
    return (pins || []).map(p => ({
      raw: p,
      name: p.getState_PinName ? p.getState_PinName() : p.pinName,
      number: p.getState_PinNumber ? p.getState_PinNumber() : p.pinNumber,
      x: p.getState_X ? p.getState_X() : p.x,
      y: p.getState_Y ? p.getState_Y() : p.y,
    }));
  }

  async function place(lcsc, ref, x, y, rot, mir) {
    const dev = await device(lcsc);
    if (!dev) return null;
    const comp = await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, rot || 0, !!mir, true, true);
    if (!comp) { report.problems.push(ref + ': create failed'); return null; }
    try { await eda.sch_PrimitiveComponent.modify(comp.getState_PrimitiveId(), { designator: ref }); }
    catch (e) {
      try { const a = comp.toAsync(); a.setState_Designator(ref); await a.done(); }
      catch (e2) { report.problems.push(ref + ': could not set designator'); }
    }
    report.placed++;
    return comp;
  }

  function findPin(pins, want) {
    if (/^\d+$/.test(want)) return pins.find(p => norm(p.number) === norm(want));
    const al = aliasesOf(want);
    return pins.find(p => norm(p.name) && al.includes(norm(p.name))) || null;          // by NAME only: a number is never guessed to be a role
  }

  // ---------------- probe ----------------
  if (MODE === 'probe') {
    const lcscs = [...new Set(DATA.parts.map(p => p.lcsc))];
    const tmp = [];
    let x = 0;
    for (const l of lcscs) {
      const c = await place(l, 'PROBE', x, -600); x += 200;
      if (!c) continue;
      tmp.push(c.getState_PrimitiveId());
      const pins = await pinsOf(c);
      const refs = DATA.parts.filter(p => p.lcsc === l).map(p => p.ref);
      report.pinsSeen[l + ' (' + refs.join(',') + ')'] = pins.map(p => p.number + ':' + p.name);
      const wants = [...new Set(DATA.nets.filter(n => refs.includes(n.ref)).map(n => n.pin))];
      const miss = wants.filter(w => !findPin(pins, w));
      report.pinsSeen[l + ' match'] = miss.length ? 'NO MATCH for ' + miss.join(', ') + ' - send this report to Claude' : 'OK (' + wants.join(', ') + ')';
      if (miss.length) report.problems.push(l + ': pin names do not match ' + miss.join(', '));
    }
    try { await eda.sch_PrimitiveComponent.delete(tmp); } catch (e) { report.problems.push('probe parts not deleted - remove them by hand'); }
    report.placed = 0;
    report.next = report.problems.length ? 'Send this report to Claude before running G2.' : 'All pins match. Next: G2 (DTL_NAND2) on the empty block page.';
    return report;
  }

  // Refuse a page that is not empty (old wires under new parts merge nets). The sheet frame counts as a component: ignore it.
  async function pageIsEmpty() {
    let nComp = 0, nWire = 0; const seen = [];
    try {
      for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
        const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || SG(c, 'Title') || '');
        const frame = !d && (/sheet|frame|drawing|title/i.test(t + ' ' + nm) || !nm);
        seen.push((d || '(no designator)') + (t ? ' type ' + t : '') + (nm ? ' "' + nm.slice(0, 40) + '"' : '') + (frame ? ' - frame, ignored' : ''));
        if (!frame) nComp++;
      }
    } catch (e) {}
    try { nWire = ((await eda.sch_PrimitiveWire.getAll()) || []).length; } catch (e) {}
    if (seen.length) report.onSheet = seen.slice(0, 12);
    if (nComp || nWire) { report.problems.push('this page is not empty (' + nComp + ' parts, ' + nWire + ' wires) - select all (Ctrl+A), delete, then run again. Nothing was placed.'); return false; }
    return true;
  }

  // ---------------- dtlnand2: the gate, laid out and wired like the hand drawing, inside the DTL_NAND2 reuse block ----------------
  // Units 10 mil, Y up. Each part is tried at 0/90/180/270 (and mirrored) in a spare corner, its pins read back, and the first
  // orientation that faces the way the drawing does is kept - nothing is assumed about how EasyEDA draws the symbols.
  if (MODE === 'dtlnand2') {
    const OUT = 'Y';                                            // the block's output pin (= NOT (A AND B))
    if (!(await pageIsEmpty())) return report;
    const same = (u, v) => Math.abs(u - v) < 0.5;
    const FACE = {   // which way each part must face, tested on its pins by role
      KA: r => r.K.x < r.A.x && same(r.K.y, r.A.y),                 // D1, D2: cathode left (to the input), anode right
      AK: r => r.A.x < r.K.x && same(r.A.y, r.K.y),                 // D3: anode left, cathode right (to the base)
      V:  r => same(r['1'].x, r['2'].x) && r['1'].y > r['2'].y,     // R1, R2: upright, pin 1 at the top (VCC)
      Q:  r => r.B.x < r.C.x && r.B.x < r.E.x && r.C.y > r.E.y,     // Q1: base left, collector up, emitter down
    };
    const KIND = { D1: 'KA', D2: 'KA', D3: 'AK', R1: 'V', R2: 'V', Q1: 'Q' };
    const ROLES = { KA: ['K', 'A'], AK: ['A', 'K'], V: ['1', '2'], Q: ['B', 'C', 'E'] };
    const oriCache = {};
    async function orientation(lcsc, kind) {
      const key = lcsc + kind;
      if (oriCache[key] !== undefined) return oriCache[key];
      const dev = await device(lcsc);
      let hit = null;
      if (dev) {
        for (const mir of [false, true]) {
          for (const rot of [0, 90, 180, 270]) {
            const c = await eda.sch_PrimitiveComponent.create(dev, 3000, 3000, undefined, rot, mir, true, true);
            if (!c) continue;
            const pins = await pinsOf(c);
            const ax = c.getState_X(), ay = c.getState_Y();
            try { await eda.sch_PrimitiveComponent.delete([c.getState_PrimitiveId()]); } catch (e) { report.problems.push('a trial part was not deleted (near x 3000, y 3000) - delete it by hand'); }
            const r = {}; let all = true;
            for (const w of ROLES[kind]) { const p = findPin(pins, w); if (!p) { all = false; break; } r[w] = { x: p.x - ax, y: p.y - ay }; }
            if (all && FACE[kind](r)) { hit = { rot, mir, off: r }; break; }
          }
          if (hit) break;
        }
      }
      if (!hit) report.problems.push(lcsc + ': no rotation makes it face like the drawing (' + kind + ') - send this report to Claude');
      report.orientation = report.orientation || {};
      report.orientation[lcsc + ' ' + kind] = hit ? 'rotation ' + hit.rot + (hit.mir ? ' mirrored' : '') : 'none';
      oriCache[key] = hit;
      return hit;
    }

    const part = ref => DATA.parts.find(p => p.ref === ref);
    const at = {};                                              // ref -> { role: {x, y} } read back from the sheet
    async function put(ref, role, tx, ty) {                     // place ref so pin 'role' lands on (tx, ty)
      const p = part(ref), o = await orientation(p.lcsc, KIND[ref]);
      if (!o) return false;
      const c = await place(p.lcsc, ref, tx - o.off[role].x, ty - o.off[role].y, o.rot, o.mir);
      if (!c) return false;
      const pins = await pinsOf(c);
      at[ref] = {};
      for (const w of ROLES[KIND[ref]]) { const q = findPin(pins, w); if (q) at[ref][w] = { x: q.x, y: q.y }; }
      return true;
    }
    async function wire(net, pts) {                             // pts = [[x,y], ...]; makes every step horizontal or vertical
      const path = [pts[0]];
      for (const q of pts.slice(1)) {
        const l = path[path.length - 1];
        if (!same(l[0], q[0]) && !same(l[1], q[1])) path.push([q[0], l[1]]);
        path.push(q);
      }
      const flat = []; let prev = null;
      for (const q of path) { if (prev && same(prev[0], q[0]) && same(prev[1], q[1])) continue; flat.push(q[0], q[1]); prev = q; }
      if (flat.length < 4) return;
      const w = await eda.sch_PrimitiveWire.create(flat, net);
      if (w) report.wires++; else report.problems.push('wire failed: ' + net + ' ' + JSON.stringify(flat));
    }
    const snap = v => Math.round(v / 10) * 10;

    // Layout (the hand drawing): A row y 450, B row y 350, inputs at x 200
    const YA = 450, YB = 350, XIN = 200;
    const ok = await put('D1', 'A', 400, YA) & await put('D2', 'A', 400, YB) & await put('D3', 'A', 560, YA)
      & await put('R1', '2', 460, YA + 60);
    if (!ok || !at.D3 || !at.D3.K) { report.problems.push('stopped: the first parts did not place'); return report; }
    await put('Q1', 'B', snap(at.D3.K.x + 50), YA);
    if (!at.Q1) { report.problems.push('stopped: Q1 did not place'); return report; }
    await put('R2', '2', at.Q1.C.x, snap(at.Q1.C.y + 80));
    if (!at.R2) { report.problems.push('stopped: R2 did not place'); return report; }

    const { D1, D2, D3, R1, R2, Q1 } = at;
    // AND node first, so the drops onto it get junction dots
    await wire('AND_IN', [[D1.A.x, D1.A.y], [D3.A.x, D3.A.y]]);
    await wire('AND_IN', [[R1['2'].x, R1['2'].y], [R1['2'].x, YA]]);
    await wire('AND_IN', [[D2.A.x, D2.A.y], [510, D2.A.y], [510, YA]]);
    await wire('A', [[D1.K.x, D1.K.y], [XIN, D1.K.y]]);
    await wire('B', [[D2.K.x, D2.K.y], [XIN, D2.K.y]]);
    await wire('BASE', [[D3.K.x, D3.K.y], [Q1.B.x, Q1.B.y]]);
    await wire(OUT, [[Q1.C.x, Q1.C.y], [R2['2'].x, R2['2'].y]]);
    const yOut = snap((Q1.C.y + R2['2'].y) / 2), xOut = snap(Q1.C.x + 150);
    await wire(OUT, [[Q1.C.x, yOut], [xOut, yOut]]);
    const rail = snap(Math.max(R1['1'].y, R2['1'].y) + 40);
    await wire('VCC', [[R1['1'].x, R1['1'].y], [R1['1'].x, rail], [R2['1'].x, rail], [R2['1'].x, R2['1'].y]]);
    const yGnd = snap(Q1.E.y - 50);
    await wire('GND', [[Q1.E.x, Q1.E.y], [Q1.E.x, yGnd]]);

    // Symbols: ports A, B, Y (they become the block symbol's pins), VCC and GND flags
    report.symbols = [];
    const sym = async (what, fn) => { try { const s = await fn(); report.symbols.push(what + (s ? ' ok' : ' FAILED')); if (!s) report.problems.push(what + ' not placed - add it by hand'); } catch (e) { report.symbols.push(what + ' error'); report.problems.push(what + ' not placed (' + String((e && e.message) || e) + ') - add it by hand'); } };
    await sym('port A', () => eda.sch_PrimitiveComponent.createNetPort('IN', 'A', XIN, D1.K.y, 0, false));
    await sym('port B', () => eda.sch_PrimitiveComponent.createNetPort('IN', 'B', XIN, D2.K.y, 0, false));
    await sym('port ' + OUT, () => eda.sch_PrimitiveComponent.createNetPort('OUT', OUT, xOut, yOut, 0, false));
    await sym('VCC flag', () => eda.sch_PrimitiveComponent.createNetFlag('Power', 'VCC', snap((R1['1'].x + R2['1'].x) / 2), rail, 0, false));
    await sym('GND flag', () => eda.sch_PrimitiveComponent.createNetFlag('Ground', 'GND', Q1.E.x, yGnd, 0, false));

    try {
      const refs = ((await eda.sch_PrimitiveComponent.getAll()) || []).map(c => String(SG(c, 'Designator') || ''));
      const bad = DATA.parts.map(p => p.ref).filter(r => refs.filter(x => x === r).length !== 1);
      report.readBack = bad.length ? 'NOT once on the sheet: ' + bad.join(', ') : 'all ' + DATA.parts.length + ' parts on the sheet once';
      if (bad.length) report.problems.push(report.readBack);
    } catch (e) { report.readBack = 'could not read the sheet back'; }
    report.next = report.problems.length ? 'Send this report to Claude. Undo: select all + delete.' : 'Done. Check the drawing, then Design > Check (ERC).';
    return report;
  }

  // ---------------- dtldlatch: gated D latch from four DTL_NAND2 reuse blocks ----------------
  //   U1 = NAND(D, E) -> S_N     U3 = NAND(S_N, QN) -> Q
  //   U2 = NAND(S_N, E) -> R_N   U4 = NAND(R_N, Q)  -> QN
  // The user places four DTL_NAND2 block symbols by hand (EasyEDA 4.1 returns an object from createCbbSymbol but puts nothing
  // on the canvas), 2 left and 2 right, no wires. G3 reads their pins, names them U1-U4 by position and draws the wiring in
  // lanes between them; the Q / QN feedback is the latch's one crossing (crossing wires do not connect in EasyEDA).
  if (MODE === 'dtldlatch') {
    let handBlocks = [];
    {
      const others = [], seen = [];
      let nWire = 0;
      try {
        for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
          const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || SG(c, 'Title') || '');
          const block = /block|cbb/i.test(t) || /^CBB/i.test(d);
          const frame = !block && !d && (/sheet|frame|drawing|title/i.test(t + ' ' + nm) || !nm);
          seen.push((d || '(no designator)') + (t ? ' type ' + t : '') + (nm ? ' "' + nm.slice(0, 40) + '"' : '') + (frame ? ' - frame, ignored' : block ? ' - reuse block' : ''));
          if (block) handBlocks.push(c); else if (!frame) others.push(c);
        }
      } catch (e) {}
      try { nWire = ((await eda.sch_PrimitiveWire.getAll()) || []).length; } catch (e) {}
      if (seen.length) report.onSheet = seen.slice(0, 12);
      if (others.length || nWire) { report.problems.push('this page has ' + others.length + ' other parts and ' + nWire + ' wires - G3 wants only the four DTL_NAND2 blocks. Nothing was drawn.'); return report; }
      if (handBlocks.length && handBlocks.length !== 4) { report.problems.push('found ' + handBlocks.length + ' reuse blocks - place exactly 4 DTL_NAND2 blocks (2 left, 2 right), then run G3 again. Nothing was drawn.'); return report; }
    }
    const same = (u, v) => Math.abs(u - v) < 0.5;
    const snap = v => Math.round(v / 10) * 10;

    if (handBlocks.length !== 4) { report.problems.push('no DTL_NAND2 blocks on this page. Place FOUR by hand (Place > Block Symbol > Personal > DTL_NAND2): 2 on the left, 2 on the right, about 1 inch apart, no wires. Then run G3 again - it draws all the wiring.'); return report; }
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function gatePins(sym) {                              // pins A, B, Y of one block (retried: a block can be slow to report)
      let pins = [];
      for (let i = 0; i < 8 && !pins.length; i++) { if (i) await sleep(250); pins = await pinsOf(sym); }
      const r = {};
      for (const w of ['A', 'B', 'Y']) { const p = pins.find(q => norm(q.name) === w); if (p) r[w] = { x: p.x, y: p.y }; }
      r.all = pins.map(p => p.number + ':' + p.name);
      return r;
    }
    async function bbox(sym, pins) {        // body box of a placed gate; falls back to a guess around the pins
      try {
        const b = await eda.sch_Primitive.getPrimitivesBBox([sym.getState_PrimitiveId()]);
        if (b && isFinite(b.minX) && isFinite(b.maxY)) {
          const ys = ['A', 'B', 'Y'].map(k => pins[k].y);
          if (ys.every(y => y >= b.minY - 1 && y <= b.maxY + 1)) return { x0: b.minX, x1: b.maxX, y0: b.minY, y1: b.maxY, how: 'bbox' };
          return { x0: b.minX, x1: b.maxX, y0: -b.maxY, y1: -b.minY, how: 'bbox (y flipped)' };    // the API counted y downwards
        }
      } catch (e) {}
      const ys = ['A', 'B', 'Y'].map(k => pins[k].y);
      return { x0: pins.A.x, x1: pins.Y.x, y0: Math.min(...ys) - 150, y1: Math.max(...ys) + 30, how: 'guessed from the pins' };
    }

    const P = {}, BB = {};
    async function nameIt(sym, ref) {
      try { await eda.sch_PrimitiveComponent.modify(sym.getState_PrimitiveId(), { designator: ref }); }
      catch (e) { try { const a = sym.toAsync(); a.setState_Designator(ref); await a.done(); } catch (e2) { report.problems.push(ref + ': designator not set (cosmetic)'); } }
    }
    // read the four blocks, sort into columns (by x) and rows (top = larger y, Y up)
    const g = [];
    for (const c of handBlocks) {
      const pins = await gatePins(c);
      if (!pins.A || !pins.B || !pins.Y) { report.problems.push('a block (' + SG(c, 'Designator') + ' at ' + SG(c, 'X') + ', ' + SG(c, 'Y') + ') has pins [' + (pins.all.join(', ') || 'none') + '] - a DTL_NAND2 has A, B, Y. Send this report to Claude. Nothing was drawn.'); return report; }
      g.push({ c, pins });
    }
    g.sort((a, b) => a.pins.A.x - b.pins.A.x);
    const byTop = (a, b) => b.pins.A.y - a.pins.A.y;
    const Lc = g.slice(0, 2).sort(byTop), Rc = g.slice(2).sort(byTop);
    for (const [ref, it] of [['U1', Lc[0]], ['U2', Lc[1]], ['U3', Rc[0]], ['U4', Rc[1]]]) { P[ref] = it.pins; BB[ref] = await bbox(it.c, it.pins); await nameIt(it.c, ref); }
    const { U1, U2, U3, U4 } = P;

    async function wire(net, pts) {
      const path = [pts[0]];
      for (const q of pts.slice(1)) { const l = path[path.length - 1]; if (!same(l[0], q[0]) && !same(l[1], q[1])) path.push([q[0], l[1]]); path.push(q); }
      const flat = []; let prev = null;
      for (const q of path) { if (prev && same(prev[0], q[0]) && same(prev[1], q[1])) continue; flat.push(q[0], q[1]); prev = q; }
      if (flat.length < 4) return true;
      let w = null;
      try { w = await eda.sch_PrimitiveWire.create(flat, net); } catch (e) {}
      if (w) { report.wires++; return true; }
      return false;
    }
    async function must(net, pts) { if (!(await wire(net, pts))) report.problems.push('wire failed: ' + net); }
    // a feedback wire that EasyEDA refuses (the crossing) falls back to a short named stub on the input pin: same net by name
    async function feedback(net, pts, pin) {
      if (await wire(net, pts)) return;
      if (await wire(net, [[pin.x, pin.y], [pin.x - 20, pin.y]])) { report.notes = (report.notes || []).concat(net + ' feedback drawn as a named stub (EasyEDA refused the crossing wire); it is still connected by name'); return; }
      report.problems.push('wire failed: ' + net + ' feedback');
    }

    // lanes (x) and gap rows (y)
    const lA = Math.min(U1.A.x, U2.A.x), lY = Math.max(U1.Y.x, U2.Y.x, BB.U1.x1, BB.U2.x1), rA = Math.min(U3.A.x, U4.A.x, BB.U3.x0, BB.U4.x0), rY = Math.max(U3.Y.x, U4.Y.x);
    const xIn = snap(lA - 150), xE = snap(lA - 60), xL2 = snap(lA - 30);
    const xS = snap(lY + 40), xR = snap(lY + 80), xF = snap(lY + 120), xF2 = snap(lY + 160);
    const xQ = snap(rY + 40), xQN = snap(rY + 80), xOut = snap(rY + 160);
    const gc = snap((Math.min(BB.U1.y0, BB.U3.y0) + Math.max(BB.U2.y1, BB.U4.y1)) / 2), yX1 = gc + 20, yX2 = gc - 20;
    report.layout = { leftPairRight: lY, rightPairLeft: rA, gapRow: gc, rowGap: Math.min(BB.U1.y0, BB.U3.y0) - Math.max(BB.U2.y1, BB.U4.y1),
      boxes: Object.fromEntries(['U1', 'U2', 'U3', 'U4'].map(k => [k, [BB[k].x0, BB[k].y0, BB[k].x1, BB[k].y1, BB[k].how].join(' ')])),
      pins: Object.fromEntries(['U1', 'U2', 'U3', 'U4'].map(k => [k, ['A', 'B', 'Y'].map(n => n + ' ' + P[k][n].x + ',' + P[k][n].y).join('  ')])) };
    const room = [];
    if (rA - xF2 < 30) room.push('move the right pair ' + Math.ceil((30 - (rA - xF2)) / 10) * 10 + ' mil (x10) further right - the wires need 4 lanes between the columns');
    if (Math.min(BB.U1.y0, BB.U3.y0) - Math.max(BB.U2.y1, BB.U4.y1) < 60) room.push('leave more space between the top and bottom rows (at least 0.6 in) - the crossing wires run there');
    if (room.length) { room.forEach(r => report.problems.push(r + '. Nothing was drawn; move the blocks and run G3 again.')); return report; }

    await must('D', [[xIn, U1.A.y], [U1.A.x, U1.A.y]]);
    await must('E', [[xIn, U1.B.y], [U1.B.x, U1.B.y]]);
    await must('E', [[xE, U1.B.y], [xE, U2.B.y], [U2.B.x, U2.B.y]]);
    await must('S_N', [[U1.Y.x, U1.Y.y], [xS, U1.Y.y], [xS, gc], [xL2, gc], [xL2, U2.A.y], [U2.A.x, U2.A.y]]);
    await must('S_N', [[xS, U1.Y.y], [xS, U3.A.y], [U3.A.x, U3.A.y]]);
    await must('R_N', [[U2.Y.x, U2.Y.y], [xR, U2.Y.y], [xR, U4.B.y], [U4.B.x, U4.B.y]]);
    await must('Q', [[U3.Y.x, U3.Y.y], [xOut, U3.Y.y]]);
    await must('QN', [[U4.Y.x, U4.Y.y], [xOut, U4.Y.y]]);
    await feedback('QN', [[xQN, U4.Y.y], [xQN, yX2], [xF2, yX2], [xF2, U3.B.y], [U3.B.x, U3.B.y]], U3.B);
    await feedback('Q', [[xQ, U3.Y.y], [xQ, yX1], [xF, yX1], [xF, U4.A.y], [U4.A.x, U4.A.y]], U4.A);

    report.symbols = [];
    for (const [dir, net, x, y] of [['IN', 'D', xIn, U1.A.y], ['IN', 'E', xIn, U1.B.y], ['OUT', 'Q', xOut, U3.Y.y], ['OUT', 'QN', xOut, U4.Y.y]]) {
      let s = null;
      try { s = await eda.sch_PrimitiveComponent.createNetPort(dir, net, x, y, 0, false); } catch (e) {}
      report.symbols.push('port ' + net + (s ? ' ok' : ' FAILED'));
      if (!s) report.problems.push('port ' + net + ' not placed - add it by hand');
    }
    report.next = report.problems.length ? 'Send this report to Claude. Undo: select all + delete.' : 'Done. Check the drawing, then Design > Check (ERC).';
    return report;
  }

  // ---------------- G4-G6: hand-placed blocks joined by named wire stubs ----------------
  // EasyEDA joins wires that carry the same net name, so every block pin gets a short wire carrying its net, pointing away
  // from the block; nets that leave the sheet also get a port at the stub end. Stubs on the same side alternate between
  // short and long so the ports do not sit on top of each other (block pins are only 0.1 in apart).
  if (MODE === 'dtl2muxlatch' || MODE === 'dtlreg16' || MODE === 'rebuild16') {
    const snap = v => Math.round(v / 10) * 10;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    // G9: clear the register page's wires and ports (blocks stay), then G5 draws it again with the final bus names
    const REBUILD = MODE === 'rebuild16';
    if (REBUILD) {
      const ports = [], stray = [];
      for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
        const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || SG(c, 'Title') || '');
        const block = /block|cbb/i.test(t) || /^CBB/i.test(d);
        if (block) continue;
        if (/port|flag/i.test(t)) { ports.push(SG(c, 'PrimitiveId')); continue; }
        const frame = !d && (/sheet|frame|drawing|title/i.test(t + ' ' + nm) || !nm);
        if (!frame) stray.push((d || nm || '?') + ' type ' + t);
      }
      if (stray.length) { report.problems.push('this page has parts that are not blocks or ports: ' + stray.slice(0, 10).join('; ') + ' - G9 only clears the DTL register page. Nothing was changed.'); return report; }
      let wids = []; try { wids = ((await eda.sch_PrimitiveWire.getAll()) || []).map(w => SG(w, 'PrimitiveId')); } catch (e) {}
      try { if (wids.length) await eda.sch_PrimitiveWire.delete(wids); } catch (e) { report.problems.push('could not delete the wires: ' + String((e && e.message) || e)); return report; }
      try { if (ports.length) await eda.sch_PrimitiveComponent.delete(ports); } catch (e) { report.problems.push('wires deleted but not the ports: ' + String((e && e.message) || e) + ' - delete the ports by hand, then run G9 again'); return report; }
      report.cleared = { wires: wids.length, ports: ports.length };
      await sleep(300);
    }
    const KINDS = {                                   // block kind -> its pin names (how a block is recognised)
      NAND2: ['A', 'B', 'Y'],
      DLATCH: ['D', 'E', 'Q', 'QN'],
      MUXLATCH: ['A', 'B', 'S', 'E', 'Q', 'QN'],
    };
    const kindOf = names => Object.keys(KINDS).find(k => KINDS[k].length === names.length && KINDS[k].every(n => names.includes(n)));

    // 1. read the page: only reuse blocks, no wires
    const blocks = [], others = [], seen = [];
    let nWire = 0;
    try {
      for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
        const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || SG(c, 'Title') || '');
        const block = /block|cbb/i.test(t) || /^CBB/i.test(d);
        const frame = !block && !d && (/sheet|frame|drawing|title/i.test(t + ' ' + nm) || !nm);
        seen.push((d || '(no designator)') + (t ? ' type ' + t : '') + (frame ? ' - frame, ignored' : block ? ' - reuse block' : ''));
        if (block) blocks.push(c); else if (!frame) others.push(c);
      }
    } catch (e) {}
    try { nWire = ((await eda.sch_PrimitiveWire.getAll()) || []).length; } catch (e) {}
    if (seen.length) report.onSheet = seen.slice(0, 20);
    if (others.length || nWire) { report.problems.push('this page has ' + others.length + ' other parts and ' + nWire + ' wires - it must hold only the hand-placed blocks, no wires. Nothing was drawn.'); return report; }

    // 2. each block's pins (retried: a block can be slow to report) and its kind
    const B = [];
    for (const c of blocks) {
      let pins = [];
      for (let i = 0; i < 8 && !pins.length; i++) { if (i) await sleep(250); pins = await pinsOf(c); }
      const P = {}; for (const p of pins) P[norm(p.name)] = { x: p.x, y: p.y };
      const kind = kindOf(Object.keys(P));
      const xs = pins.map(p => p.x), ys = pins.map(p => p.y);
      B.push({ c, P, kind, cx: (Math.min(...xs) + Math.max(...xs)) / 2, top: Math.max(...ys), names: Object.keys(P) });
    }
    const unknown = B.filter(b => !b.kind);
    if (unknown.length) { report.problems.push('blocks with unexpected pins: ' + unknown.map(b => SG(b.c, 'Designator') + ' [' + b.names.join(', ') + ']').join('; ') + '. Nothing was drawn.'); return report; }
    const byPos = (a, b) => (b.top - a.top) || (a.cx - b.cx);           // top to bottom, then left to right (Y up)

    async function nameIt(sym, ref) {
      try { await eda.sch_PrimitiveComponent.modify(sym.getState_PrimitiveId(), { designator: ref }); }
      catch (e) { try { const a = sym.toAsync(); a.setState_Designator(ref); await a.done(); } catch (e2) { report.problems.push(ref + ': designator not set (cosmetic)'); } }
    }
    // stubs for one block: nets = { pinName: netName }, ports = { pinName: 'IN' | 'OUT' } for nets that leave the sheet
    async function stubs(b, nets, ports) {
      const sides = { L: [], R: [] };
      for (const [pin, net] of Object.entries(nets)) { const p = b.P[pin]; (p.x < b.cx ? sides.L : sides.R).push({ pin, net, p }); }
      for (const side of ['L', 'R']) {
        sides[side].sort((u, v) => v.p.y - u.p.y);
        for (let i = 0; i < sides[side].length; i++) {
          const { pin, net, p } = sides[side][i];
          const len = i % 2 ? 110 : 40;
          const x2 = snap(side === 'L' ? p.x - len : p.x + len);
          let w = null;
          try { w = await eda.sch_PrimitiveWire.create([p.x, p.y, x2, p.y], net); } catch (e) {}
          if (w) report.wires++; else report.problems.push('wire failed: ' + net + ' at ' + SG(b.c, 'Designator') + '.' + pin);
          if (ports && ports[pin]) {
            let s = null;
            try { s = await eda.sch_PrimitiveComponent.createNetPort(ports[pin], net, x2, p.y, 0, false); } catch (e) {}
            report.ports = (report.ports || 0) + (s ? 1 : 0);
            if (!s) report.problems.push('port ' + net + ' not placed - add it by hand');
          }
        }
      }
    }

    if (MODE === 'dtl2muxlatch') {
      // ---- G4: one bit. 2:1 MUX (S = 0 -> A, S = 1 -> B) into a D latch ----
      //   U1 NAND(S, S) -> S_N   U2 NAND(A, S_N) -> P   U3 NAND(B, S) -> R   U4 NAND(P, R) -> D   U5 DTL_DLATCH(D, E) -> Q, QN
      const nands = B.filter(b => b.kind === 'NAND2').sort(byPos), latches = B.filter(b => b.kind === 'DLATCH');
      if (nands.length !== 4 || latches.length !== 1) { report.problems.push('found ' + nands.length + ' DTL_NAND2 and ' + latches.length + ' DTL_DLATCH - place exactly 4 DTL_NAND2 (one column, top to bottom = U1..U4) and 1 DTL_DLATCH (to the right), no wires, then run G4 again. Nothing was drawn.'); return report; }
      const [U1, U2, U3, U4] = nands, U5 = latches[0];
      for (const [b, ref] of [[U1, 'U1'], [U2, 'U2'], [U3, 'U3'], [U4, 'U4'], [U5, 'U5']]) await nameIt(b.c, ref);
      await stubs(U1, { A: 'S', B: 'S', Y: 'S_N' }, { A: 'IN' });
      await stubs(U2, { A: 'A', B: 'S_N', Y: 'P' }, { A: 'IN' });
      await stubs(U3, { A: 'B', B: 'S', Y: 'R' }, { A: 'IN' });
      await stubs(U4, { A: 'P', B: 'R', Y: 'D' }, null);
      await stubs(U5, { D: 'D', E: 'E', Q: 'Q', QN: 'QN' }, { E: 'IN', Q: 'OUT', QN: 'OUT' });
      report.roles = 'U1 inverter NAND(S,S)->S_N; U2 NAND(A,S_N)->P; U3 NAND(B,S)->R; U4 NAND(P,R)->D; U5 DTL_DLATCH D,E->Q,QN';
      report.expect = '16 wires, 6 ports (S, A, B, E, Q, QN)';
    } else {
      // ---- G5: the 16-bit register on one page ----
      // Two columns of 8 DTL_2MUX_LATCH: left = upper byte (bits 15..8 top to bottom), right = lower byte (bits 7..0), plus two
      // DTL_NAND2 HOLD inverters (left one = INV_H, right one = INV_L). Each byte has its own select and hold, like the relay
      // board: S = 0 selects A, 1 selects B; HOLD is active LOW (HIGH = hold, LOW = load); NAND(HOLD, HOLD) -> E for its byte.
      const bl = B.filter(b => b.kind === 'MUXLATCH').sort((a, b) => a.cx - b.cx), inv = B.filter(b => b.kind === 'NAND2').sort((a, b) => a.cx - b.cx);
      if (bl.length !== 16 || inv.length !== 2 || B.length !== 18) { report.problems.push('found ' + bl.length + ' DTL_2MUX_LATCH, ' + inv.length + ' DTL_NAND2 and ' + (B.length - bl.length - inv.length) + ' other blocks - place 16 DTL_2MUX_LATCH in two columns of 8 (left = bits 15-8, right = bits 7-0, top = highest bit) and 2 DTL_NAND2 HOLD inverters (one above each column), no wires, then run G5 again. Nothing was drawn.'); return report; }
      const left = bl.slice(0, 8), right = bl.slice(8);
      if (Math.max(...left.map(b => b.cx)) >= Math.min(...right.map(b => b.cx)) - 50) { report.problems.push('the 16 blocks are not in two clear columns of 8 - line them up, left column = bits 15-8, right column = bits 7-0, then run G5 again. Nothing was drawn.'); return report; }
      report.bytes = [];
      for (const [col, iv, high] of [[left, inv[0], true], [right, inv[1], false]]) {
        const bits = high ? [15, 14, 13, 12, 11, 10, 9, 8] : [7, 6, 5, 4, 3, 2, 1, 0];
        const SEL = REBUILD ? (high ? 'D_ENH' : 'D_ENL') : (high ? 'S_H' : 'S_L'),   // G9: select straight from U7 GPB3 / GPB1
               HOLD = high ? 'HOLD_H' : 'HOLD_L', EN = high ? 'E_H' : 'E_L', INV = high ? 'INV_H' : 'INV_L';
        await nameIt(iv.c, INV);
        await stubs(iv, { A: HOLD, B: HOLD, Y: EN }, { A: 'IN' });
        col.sort(byPos);
        for (let i = 0; i < 8; i++) {
          const n = bits[i], b = col[i];
          await nameIt(b.c, 'BIT' + n);
          // shared select: the top bit of the byte gets the S port, the rest join it by name; E comes from the inverter, no port
          const nA = REBUILD ? 'D_ABUS' + '0123456789ABCDEF'[n] : 'A' + n, nB = REBUILD ? 'D_DBUS' + (n & 7) : 'B' + n;
          await stubs(b, { A: nA, B: nB, S: SEL, E: EN, Q: REBUILD ? 'REG' + n : 'Q' + n, QN: 'QN' + n },   // G9: Q -> REG bus (read back on U3/U4 GPA)
                      Object.assign({ A: 'IN', B: 'IN', Q: 'OUT', QN: 'OUT' }, i === 0 ? { S: 'IN' } : {}));
        }
        report.bytes.push((high ? 'upper (left column): BIT15..BIT8' : 'lower (right column): BIT7..BIT0') + ', ' + SEL + ' (0 = A, 1 = B), ' + HOLD + ' (1 = hold, 0 = load) -> ' + INV + ' -> ' + EN);
      }
      report.expect = '102 wires, 68 ports';
    }
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z, or select the wires and ports and delete them.' : 'Done. Check the drawing, then Design > Check (ERC).';
    return report;
  }

  // ---------------- G6 / G7: rename nets on the open page (joins the Reg page to the Conns page by name) ----------------
  // G6 renames wire net names. A net port's visible name could NOT be changed with modify() in EasyEDA 4.1 (v1.4.0 reported
  // success but the port still showed A15), so ports are replaced: a new port with the new name at the same spot, then the old
  // one deleted. G7 does only that port step (for pages G6 v1.4.0 already ran on).
  const MAP = {};
  {
    const HEX = '0123456789ABCDEF';
    for (let i = 0; i < 16; i++) MAP['A' + i] = 'D_ABUS' + HEX[i];          // mux A input <- address bus driver (U3/U4 GPB)
    for (let i = 0; i < 16; i++) MAP['B' + i] = 'D_DBUS' + (i & 7);         // mux B input <- data bus driver (U2 GPB), both bytes
    MAP.D_LDL = 'HOLD_L';                                                   // U7 GPB0 -> keeps the DTL name
    MAP.D_LDH = 'HOLD_H';                                                   // U7 GPB2
  }
  // every getState_ value of an object (diagnostics: which property holds the port's visible name)
  const states = o => { const out = {}; let p = o; const seen = new Set();
    while (p && p !== Object.prototype) { for (const k of Object.getOwnPropertyNames(p)) if (/^getState_/.test(k) && !seen.has(k)) { seen.add(k); try { const v = o[k](); if (v !== undefined && typeof v !== 'object' && typeof v !== 'function') out[k.slice(9)] = v; } catch (e) {} } p = Object.getPrototypeOf(p); }
    return out; };
  // replace each net port whose name is in MAP; returns { done: [...], failed: [...] }
  async function replacePorts() {
    const res = { done: [], failed: [] };
    let comps = []; try { comps = (await eda.sch_PrimitiveComponent.getAll()) || []; } catch (e) {}
    for (const c of comps) {
      const t = String(SG(c, 'ComponentType') || '');
      if (!/port/i.test(t)) continue;
      if (!res.sample) res.sample = states(c);
      const names = ['Name', 'Net', 'GlobalNetName', 'Designator'].map(k => String(SG(c, k) || ''));
      const old = names.find(n => MAP[n]);
      if (!old) continue;
      const nu = MAP[old], id = SG(c, 'PrimitiveId');
      const x = SG(c, 'X'), y = SG(c, 'Y'), rot = SG(c, 'Rotation') || 0, mir = !!SG(c, 'Mirror');
      const dir = 'IN';                                                    // every name in MAP is a register input
      let s = null;
      try { s = await eda.sch_PrimitiveComponent.createNetPort(dir, nu, x, y, rot, mir); } catch (e) {}
      if (!s) { res.failed.push('port ' + old + ': new ' + nu + ' port not placed - old one kept, rename it by hand'); continue; }
      let gone = false;
      try { await eda.sch_PrimitiveComponent.delete([id]); gone = true; } catch (e) {}
      if (!gone) { try { await eda.sch_PrimitiveComponent.delete(id); gone = true; } catch (e) {} }
      if (gone) res.done.push(old + ' -> ' + nu); else res.failed.push('port ' + old + ': new ' + nu + ' placed but the old port was not deleted - delete it by hand');
    }
    return res;
  }

  // G8: the wire stub on a renamed port can show its old name (B15) even though EasyEDA reports the new net. Redraw it:
  // every wire with an end on a port named D_ABUS* / D_DBUS* / HOLD_* is deleted and drawn again carrying the port's name.
  if (MODE === 'wirefix') {
    const WANT = new Set(Object.values(MAP));
    const lineOf = w => { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} return (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); };
    const near = (a, b) => Math.abs(a - b) < 0.6;
    let comps = [], wires = [];
    try { comps = (await eda.sch_PrimitiveComponent.getAll()) || []; } catch (e) {}
    try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) { report.problems.push('could not read the wires'); }
    const ports = comps.filter(c => /port/i.test(String(SG(c, 'ComponentType') || ''))).map(c => ({ name: ['Name', 'Net'].map(k => String(SG(c, k) || '')).find(n => WANT.has(n)), x: SG(c, 'X'), y: SG(c, 'Y') })).filter(p => p.name);
    report.portsSeen = ports.length; report.redrawn = 0; report.before = {}; report.failed = [];
    if (wires[0]) report.sampleWire = states(wires[0]);
    for (const w of wires) {
      const fl = lineOf(w); if (fl.length < 4) continue;
      const ends = [[fl[0], fl[1]], [fl[fl.length - 2], fl[fl.length - 1]]];
      const p = ports.find(q => ends.some(e => near(e[0], q.x) && near(e[1], q.y)));
      if (!p) continue;
      const was = String(SG(w, 'Net') || '');
      report.before[p.name] = (report.before[p.name] ? report.before[p.name] + ', ' : '') + (was || '(none)');
      let nw = null;
      try { nw = await eda.sch_PrimitiveWire.create(fl, p.name); } catch (e) {}
      if (!nw) { report.failed.push(p.name + ': new wire not drawn - old one kept'); continue; }
      let gone = false;
      try { await eda.sch_PrimitiveWire.delete([SG(w, 'PrimitiveId')]); gone = true; } catch (e) {}
      if (!gone) { try { await eda.sch_PrimitiveWire.delete(SG(w, 'PrimitiveId')); gone = true; } catch (e) {} }
      if (gone) report.redrawn++; else report.failed.push(p.name + ': new wire drawn but the old one was not deleted - delete it by hand');
    }
    if (report.failed.length) report.problems.push(report.failed.length + ' wires not fixed - see "failed"');
    if (!ports.length) report.problems.push('no D_ABUS / D_DBUS / HOLD ports on this page - open the Reg page (run G7 first if the ports still show A0 / B0 names).');
    else if (!report.redrawn && !report.failed.length) report.problems.push(ports.length + ' ports found but no wire ends on them - send this report (sampleWire) to Claude.');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Each port stub now carries the port name. Export the netlist again.';
    return report;
  }

  // G10: the Conns page. The register read-back bus REG0-REG15 goes to U3 / U4 GPA (where W_ABUS0-F were, same pins);
  // the W_ABUS and W_DBUS names are removed. Old wires are deleted by net name; new stubs start on the real MCP pins
  // (read from the part, like G5 - not from a wire's stored line, which is what broke G8).
  if (MODE === 'conns') {
    const HEX = '0123456789ABCDEF', OLD = new Set();
    for (let i = 0; i < 16; i++) OLD.add('W_ABUS' + HEX[i]);
    for (let i = 0; i < 8; i++) OLD.add('W_DBUS' + i);
    const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
    const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d) byRef[d] = c; }
    const missing = ['U3', 'U4'].filter(r => !byRef[r]);
    if (missing.length) { report.problems.push(missing.join(', ') + ' not on this page - open the Conns page and run G10 again. Nothing was changed.'); return report; }
    // the pins first, so nothing is deleted if they cannot be read
    const plan = [];                                     // { net, x, y, dir }  dir: +1 stub to the right, -1 to the left
    for (const [ref, base] of [['U3', 0], ['U4', 8]]) {
      const pins = await pinsOf(byRef[ref]);
      const cx = pins.reduce((s, p) => s + p.x, 0) / (pins.length || 1);
      for (let k = 0; k < 8; k++) {                      // GPA0 (pin 21) = bit 7 of the byte ... GPA7 (pin 28) = bit 0
        const want = 'GPA' + (7 - k);
        const p = pins.find(q => norm(q.name) === want) || pins.find(q => String(q.number) === String(28 - k));
        if (!p) { report.problems.push(ref + ' pin ' + want + ' not found (pins seen: ' + pins.map(q => q.number + ':' + q.name).join(' ') + '). Nothing was changed.'); return report; }
        plan.push({ net: 'REG' + (base + k), x: p.x, y: p.y, dir: p.x >= cx ? 1 : -1 });
      }
    }
    // delete the old W_ABUS / W_DBUS wires and any ports / flags with those names
    let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
    const wDel = wires.filter(w => OLD.has(String(SG(w, 'Net') || ''))).map(w => SG(w, 'PrimitiveId'));
    const pDel = comps.filter(c => /port|flag/i.test(String(SG(c, 'ComponentType') || '')) && ['Name', 'Net'].some(k => OLD.has(String(SG(c, k) || '')))).map(c => SG(c, 'PrimitiveId'));
    try { if (wDel.length) await eda.sch_PrimitiveWire.delete(wDel); } catch (e) { report.problems.push('could not delete the old wires: ' + String((e && e.message) || e) + '. Nothing was drawn.'); return report; }
    try { if (pDel.length) await eda.sch_PrimitiveComponent.delete(pDel); } catch (e) { report.problems.push('old ports not deleted - delete W_ABUS / W_DBUS ports by hand'); }
    report.deleted = { wires: wDel.length, ports: pDel.length };
    // draw the REG stubs, 0.4 / 1.1 in alternating so the names do not overlap
    let i = 0;
    for (const q of plan) {
      const x2 = Math.round((q.x + q.dir * (i++ % 2 ? 110 : 40)) / 10) * 10;
      let w = null;
      try { w = await eda.sch_PrimitiveWire.create([q.x, q.y, x2, q.y], q.net); } catch (e) {}
      if (w) report.wires++; else report.problems.push('wire failed: ' + q.net);
    }
    // check, the G8 lesson: read back
    let nets = [];                                       // EasyEDA can take a moment to report new wire names: retry
    for (let t = 0; t < 8; t++) {
      if (t) await new Promise(r => setTimeout(r, 400));
      let after = []; try { after = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      nets = after.map(w => String(SG(w, 'Net') || ''));
      if (plan.every(q => nets.includes(q.net))) break;
    }
    const left = nets.filter(n => OLD.has(n));
    const regs = plan.filter(q => nets.includes(q.net)).length;
    report.check = { regWiresFound: regs + ' of 16', oldNamesLeft: left.length };
    if (left.length) report.problems.push('still on the page: ' + [...new Set(left)].join(', '));
    if (regs < 16) report.problems.push('only ' + regs + ' of 16 REG wires read back - look at U3 / U4 GPA: if the REG labels are there, they are fine (EasyEDA was slow to report); export the netlist and run check_netlist.py to be sure');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. U3 GPA7..GPA0 = REG0..REG7, U4 GPA7..GPA0 = REG8..REG15; U2 GPA is unconnected. Check the stubs sit on the pins, then export the netlist.';
    return report;
  }

  // G11: Conns page. Everything wired to these pins is found by GEOMETRY (wires that touch the pin, and wires that touch
  // those), deleted, and redrawn as one straight named stub per pin:
  //   U2 GPB0-7 (pins 1-8)     -> D_DBUS0-7 (same nets, clean)
  //   U7 GPB0-3 (pins 1-4)     -> moved to U2 GPA7-4 (pins 28-25): HOLD_L, D_ENL, HOLD_H (was D_LDH), D_ENH
  //   U7 GPB6/7, GPA0/1 -> LEDs -> LED anodes go to U2 GPA3-0 (pins 24-21): LEDF4, LEDF3, LEDF2, LEDF1 via LED_F4..LED_F1
  // A wire group that also touches any OTHER pin is not deleted (reported), so nothing else can be cut.
  if (MODE === 'u2rewire') {
    const LEN = 60;                                                        // 600 mil stubs, all the same length
    const segsOf = fl => { const s = []; for (let i = 0; i + 3 < fl.length; i += 2) s.push(fl.slice(i, i + 4)); return s; };
    const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) - 0.6 && px <= Math.max(x1, x2) + 0.6 && py >= Math.min(y1, y2) - 0.6 && py <= Math.max(y1, y2) + 0.6
      && Math.abs((x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)) < 0.6 * (Math.abs(x2 - x1) + Math.abs(y2 - y1) + 1);
    const lineOf = w => { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} return (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); };
    const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
    const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d) byRef[d] = c; }
    const need = ['U2', 'U7', 'LEDF1', 'LEDF2', 'LEDF3', 'LEDF4'];
    const missing = need.filter(r => !byRef[r]);
    if (missing.length) { report.problems.push(missing.join(', ') + ' not on this page - open the Conns page and run G11 again. Nothing was changed.'); return report; }
    // every pin on the page (for the guard), and the pins this step works on
    const allPins = []; const pinMap = {};
    for (const c of comps) {
      if (/port|flag|frame/i.test(String(SG(c, 'ComponentType') || ''))) continue;
      const ref = String(SG(c, 'Designator') || ''); let ps = [];
      try { ps = await pinsOf(c); } catch (e) {}
      pinMap[ref] = ps; for (const p of ps) allPins.push({ ref, num: String(p.number), name: p.name, x: p.x, y: p.y });
    }
    const pinOf = (ref, num, name) => (pinMap[ref] || []).find(p => String(p.number) === num) || (name && (pinMap[ref] || []).find(p => norm(p.name) === name)) || null;
    const ctr = ref => { const ps = pinMap[ref] || []; return [ps.reduce((s, p) => s + p.x, 0) / (ps.length || 1), ps.reduce((s, p) => s + p.y, 0) / (ps.length || 1)]; };
    const plan = [];                                                       // { ref, pin, net, x, y, dx, dy }
    const add = (ref, num, name, net) => {
      const p = pinOf(ref, num, name);
      if (!p) { report.problems.push(ref + ' pin ' + num + ' (' + name + ') not found - pins seen: ' + (pinMap[ref] || []).map(q => q.number + ':' + q.name).join(' ')); return; }
      // a chip pin points straight out sideways (left / right of the chip's middle) - never up or down, or it runs over
      // the pin next to it (v1.6.0 did that on U2 pins 1/2 and 27/28); a 2-pin part points away from its other pin
      const ps = pinMap[ref] || []; let dx, dy;
      if (ps.length > 2) { dx = Math.sign(p.x - ctr(ref)[0]) || 1; dy = 0; }
      else { const o = ps.find(q => q !== p) || p; dx = p.x - o.x; dy = p.y - o.y;
        if (Math.abs(dx) >= Math.abs(dy)) { dx = Math.sign(dx) || 1; dy = 0; } else { dy = Math.sign(dy); dx = 0; } }
      plan.push({ ref, pin: num, net, x: p.x, y: p.y, dx, dy });
    };
    for (let i = 0; i < 8; i++) add('U2', String(1 + i), 'GPB' + i, 'D_DBUS' + i);
    ['HOLD_L', 'D_ENL', 'HOLD_H', 'D_ENH'].forEach((n, k) => add('U2', String(28 - k), 'GPA' + (7 - k), n));       // U7 GPB0..3 -> U2 GPA7..4
    [4, 3, 2, 1].forEach((f, k) => { add('U2', String(24 - k), 'GPA' + (3 - k), 'LED_F' + f); add('LEDF' + f, '2', 'A', 'LED_F' + f); });
    if (report.problems.length) { report.problems.push('Nothing was changed.'); return report; }
    // pins whose old wiring goes: the new stub pins + U7 GPB0-3 (1-4) + U7 GPB6/7 (7, 8) + U7 GPA0/1 (21, 22)
    const clear = plan.map(q => ({ ref: q.ref, x: q.x, y: q.y }));
    for (const n of ['1', '2', '3', '4', '7', '8', '21', '22']) { const p = pinOf('U7', n); if (p) clear.push({ ref: 'U7', x: p.x, y: p.y }); }
    const isClear = p => clear.some(c => Math.abs(c.x - p.x) < 0.6 && Math.abs(c.y - p.y) < 0.6);
    // wire groups that touch a pin to clear
    let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) { report.problems.push('could not read the wires. Nothing was changed.'); return report; }
    const W = wires.map(w => ({ id: SG(w, 'PrimitiveId'), net: String(SG(w, 'Net') || ''), fl: lineOf(w) })).filter(w => w.fl.length >= 4);
    W.forEach(w => { w.segs = segsOf(w.fl); w.pts = []; for (let i = 0; i + 1 < w.fl.length; i += 2) w.pts.push([w.fl[i], w.fl[i + 1]]); });
    const touch = (a, b) => a.pts.some(([x, y]) => b.segs.some(s => onS(x, y, s))) || b.pts.some(([x, y]) => a.segs.some(s => onS(x, y, s)));
    const done = new Set(), del = [], kept = [];
    for (const c of clear) {
      const start = W.filter(w => !done.has(w.id) && w.segs.some(s => onS(c.x, c.y, s)));
      if (!start.length) continue;
      const grp = new Set(start.map(w => w.id)); let grew = true;
      while (grew) { grew = false; for (const w of W) if (!grp.has(w.id) && W.some(v => grp.has(v.id) && touch(v, w))) { grp.add(w.id); grew = true; } }
      const gw = W.filter(w => grp.has(w.id));
      gw.forEach(w => done.add(w.id));
      const other = allPins.filter(p => !isClear(p) && gw.some(w => w.segs.some(s => onS(p.x, p.y, s))));
      if (other.length) { kept.push([...new Set(gw.map(w => w.net || '(no name)'))].join('/') + ' also reaches ' + other.map(p => p.ref + '-' + p.num).join(', ')); continue; }
      gw.forEach(w => del.push(w));
    }
    // ports / flags sitting on a deleted wire, or straight on a cleared pin
    const pDel = comps.filter(c => /port|flag/i.test(String(SG(c, 'ComponentType') || ''))).filter(c => {
      const x = SG(c, 'X'), y = SG(c, 'Y'); if (typeof x !== 'number') return false;
      return isClear({ x, y }) || del.some(w => w.segs.some(s => onS(x, y, s)));
    }).map(c => SG(c, 'PrimitiveId'));
    if (kept.length) { report.notDeleted = kept; report.problems.push(kept.length + ' wire groups touch other pins too and were left alone - see notDeleted'); }
    try { if (del.length) await eda.sch_PrimitiveWire.delete(del.map(w => w.id)); } catch (e) { report.problems.push('could not delete the old wires: ' + String((e && e.message) || e) + '. Nothing was drawn.'); return report; }
    try { if (pDel.length) await eda.sch_PrimitiveComponent.delete(pDel); } catch (e) { report.problems.push('old ports not deleted - delete them by hand'); }
    report.deleted = { wires: del.length, ports: pDel.length, oldNets: [...new Set(del.map(w => w.net || '(no name)'))].sort() };
    // new stubs: straight out from each pin, all the same length
    for (const q of plan) {
      const x2 = Math.round((q.x + q.dx * LEN) / 10) * 10, y2 = Math.round((q.y + q.dy * LEN) / 10) * 10;
      const ln = q.dx ? [q.x, q.y, x2, q.y] : [q.x, q.y, q.x, y2];
      const hit = allPins.filter(p => !(Math.abs(p.x - q.x) < 0.6 && Math.abs(p.y - q.y) < 0.6) && onS(p.x, p.y, ln));
      if (hit.length) { report.problems.push('stub ' + q.ref + '-' + q.pin + ' ' + q.net + ' would run over ' + hit.map(p => p.ref + '-' + p.num).join(', ') + ' - not drawn'); continue; }
      let w = null; try { w = await eda.sch_PrimitiveWire.create(ln, q.net); } catch (e) {}
      if (w) report.wires++; else report.problems.push('wire failed: ' + q.ref + '-' + q.pin + ' ' + q.net);
    }
    let nets = [];
    for (let t = 0; t < 8; t++) {
      if (t) await new Promise(r => setTimeout(r, 400));
      let after = []; try { after = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      nets = after.map(w => String(SG(w, 'Net') || ''));
      if (plan.every(q => nets.includes(q.net))) break;
    }
    const miss = [...new Set(plan.map(q => q.net))].filter(n => !nets.includes(n));
    report.check = { stubs: report.wires + ' of ' + plan.length, notReadBack: miss };
    if (nets.includes('D_LDH')) report.problems.push('a D_LDH wire is still on the page - delete it by hand');
    if (miss.length) report.problems.push('not read back: ' + miss.join(', ') + ' - look at the page; if the labels are there EasyEDA was just slow. Export the netlist and run check_netlist.py');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. U2: GPB0-7 = D_DBUS0-7, GPA7-4 = HOLD_L, D_ENL, HOLD_H, D_ENH, GPA3-0 = LED_F4..LED_F1 (LEDF4..LEDF1 anodes). U7 GPB0-3, GPB6/7, GPA0/1 are now free. Export the netlist.';
    return report;
  }

  // G12: U2, U3, U4 MCP23017-E/SO (C47023, SOIC-28) -> MCP23017-E/SP (C647352, SPDIP-28), same symbol position.
  // The new part is placed where the old one is; it is only kept if EVERY pin lands on the old pin's spot (so every wire
  // still ends on a pin). If the DIP symbol is drawn shifted, it is moved by that shift. Otherwise the old part is kept.
  if (MODE === 'swapsp') {
    const NEW = 'C647352', REFS = ['U2', 'U3', 'U4'];
    const near = (a, b) => Math.abs(a - b) < 0.6;
    const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
    const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d) byRef[d] = c; }
    const here = REFS.filter(r => byRef[r]);
    if (!here.length) { report.problems.push('none of ' + REFS.join(', ') + ' on this page - open the Conns page and run G12 again. Nothing was changed.'); return report; }
    let dev = null;
    try { const f = await eda.lib_Device.getByLcscIds(NEW, undefined, true); dev = Array.isArray(f) ? f[0] : f; } catch (e) {}
    if (!dev) { try { const f = await eda.lib_Device.getByLcscIds(NEW); dev = Array.isArray(f) ? f[0] : f; } catch (e) {} }
    if (!dev) { report.problems.push('LCSC ' + NEW + ' (MCP23017-E/SP) not found in the library. Nothing was changed.'); return report; }
    if (!dev.libraryUuid) { try { dev.libraryUuid = await eda.lib_LibrariesList.getSystemLibraryUuid(); } catch (e) {} }
    report.swapped = []; report.kept = [];
    const pinTable = ps => { const t = {}; for (const p of ps) t[String(p.number)] = p; return t; };
    for (const ref of here) {
      const old = byRef[ref], oid = SG(old, 'PrimitiveId');
      const x = SG(old, 'X'), y = SG(old, 'Y'), rot = SG(old, 'Rotation') || 0, mir = !!SG(old, 'Mirror');
      const op = pinTable(await pinsOf(old));
      const keys = Object.keys(op);
      const fits = np => keys.length >= 28 && keys.every(k => np[k] && near(np[k].x, op[k].x) && near(np[k].y, op[k].y));
      let nc = null;
      try { nc = await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, rot, mir, true, true); } catch (e) {}
      if (!nc) { report.kept.push(ref + ': the DIP part could not be placed'); continue; }
      let np = pinTable(await pinsOf(nc));
      if (!fits(np) && np['1'] && op['1']) {                               // same shape, drawn shifted: place again by the shift
        const dx = op['1'].x - np['1'].x, dy = op['1'].y - np['1'].y;
        try { await eda.sch_PrimitiveComponent.delete([nc.getState_PrimitiveId()]); } catch (e) {}
        nc = null;
        try { nc = await eda.sch_PrimitiveComponent.create(dev, x + dx, y + dy, undefined, rot, mir, true, true); } catch (e) {}
        np = nc ? pinTable(await pinsOf(nc)) : {};
      }
      if (!nc || !fits(np)) {
        const bad = keys.filter(k => !(np[k] && near(np[k].x, op[k].x) && near(np[k].y, op[k].y)));
        if (nc) { try { await eda.sch_PrimitiveComponent.delete([nc.getState_PrimitiveId()]); } catch (e) { report.problems.push(ref + ': a stray DIP part may be left on the page - delete it by hand'); } }
        report.kept.push(ref + ': the DIP symbol pins are laid out differently (' + bad.length + ' of ' + keys.length + ' pins off, e.g. ' + bad.slice(0, 4).join(', ') + ') - old SOIC part kept');
        continue;
      }
      let gone = false;
      try { await eda.sch_PrimitiveComponent.delete([oid]); gone = true; } catch (e) {}
      if (!gone) { report.problems.push(ref + ': DIP part placed but the old SOIC part was not deleted - delete it by hand'); continue; }
      try { await eda.sch_PrimitiveComponent.modify(nc.getState_PrimitiveId(), { designator: ref }); }
      catch (e) { report.problems.push(ref + ': new part placed, designator not set - set it to ' + ref + ' by hand'); }
      report.swapped.push(ref);
    }
    if (report.kept.length) report.problems.push(report.kept.length + ' parts not changed - see "kept"');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.swapped.join(', ') + ' are MCP23017-E/SP (C647352), every pin on its old spot. Export the netlist to confirm.';
    return report;
  }

  // G13: VCC regulator on the Conns page. LD1117AV33 (TO-220, C32833) IN = +5V, OUT = VCC, GND = GND, with a 10 uF
  // electrolytic (C88807) on the input and on the output. Placed to the right of everything on the page, joined by
  // named stubs. Pins are matched by NAME; if a pin (or a capacitor's +/-) cannot be told apart, the parts are removed
  // again and the pins EasyEDA reports are listed - nothing is guessed.
  if (MODE === 'vccreg' || MODE === 'vccwire') {
    const REG = 'C32833', CAP = 'C88807', LEN = 40;
    const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
    const txt = c => Object.values(states(c)).join(' ');
    const lds = comps.filter(c => /LD1117/i.test(txt(c)));
    let u, ci, co, rU, rCi, rCo, X, Y, undo;
    if (MODE === 'vccreg') {
      if (lds.length) { report.problems.push('an LD1117 is already on this page (' + lds.map(c => SG(c, 'Designator')).join(', ') + ') - run G14 to wire it. Nothing was changed.'); return report; }
      const refs = new Set(comps.map(c => String(SG(c, 'Designator') || '')));
      const free = p => { let i = 1; while (refs.has(p + i)) i++; refs.add(p + i); return p + i; };
      // where: right of every pin and wire on the page
      let maxX = -Infinity, ys = [];
      for (const c of comps) { if (/frame|sheet/i.test(String(SG(c, 'ComponentType') || ''))) continue; let ps = []; try { ps = await pinsOf(c); } catch (e) {} for (const p of ps) { if (p.x > maxX) maxX = p.x; ys.push(p.y); } }
      let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      for (const w of wires) { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} const fl = (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); for (let i = 0; i + 1 < fl.length; i += 2) { if (fl[i] > maxX) maxX = fl[i]; ys.push(fl[i + 1]); } }
      if (!isFinite(maxX)) { maxX = 0; ys = [0]; }
      X = Math.round((maxX + 400) / 10) * 10; Y = Math.round((ys.reduce((s, v) => s + v, 0) / ys.length) / 10) * 10;
      rU = free('U'); rCi = free('C'); rCo = free('C');
      u = await place(REG, rU, X, Y); ci = await place(CAP, rCi, X - 200, Y); co = await place(CAP, rCo, X + 200, Y);
      const placed = [u, ci, co].filter(Boolean);
      undo = async why => { report.problems.push(why + '. The parts were removed again; nothing else was changed.');
        try { await eda.sch_PrimitiveComponent.delete(placed.map(c => c.getState_PrimitiveId())); } catch (e) { report.problems.push('could not remove ' + [rU, rCi, rCo].join(', ') + ' - delete them by hand'); } return report; };
      if (placed.length < 3) return undo('a part could not be placed (LD1117AV33 ' + REG + ' / electrolytic ' + CAP + ')');
    } else {
      // G14: wire the LD1117 and the two C88807 capacitors already on the page (placed by an earlier G13 that drew no stubs)
      undo = async why => { report.problems.push(why + '. Nothing was changed.'); return report; };
      const caps = comps.filter(c => /C88807|25TWL10/i.test(txt(c)));
      if (lds.length !== 1 || caps.length !== 2) return undo('need exactly 1 LD1117 and 2 C88807 capacitors on this page, found ' + lds.length + ' and ' + caps.length + ' (' + caps.map(c => SG(c, 'Designator')).join(', ') + ')');
      u = lds[0];
      const up0 = await pinsOf(u), vin = up0.find(p => norm(p.name) === 'VIN') || up0[0];
      const d = async c => { const ps = await pinsOf(c); const m = ps.reduce((s, p) => [s[0] + p.x / ps.length, s[1] + p.y / ps.length], [0, 0]); return Math.hypot(m[0] - vin.x, m[1] - vin.y); };
      const [d0, d1] = [await d(caps[0]), await d(caps[1])];
      const ord = Math.abs(d0 - d1) < 1 ? caps.slice().sort((a, b) => String(SG(a, 'Designator')).localeCompare(String(SG(b, 'Designator')), undefined, { numeric: true })) : (d0 < d1 ? caps : [caps[1], caps[0]]);
      [ci, co] = ord;
      rU = SG(u, 'Designator'); rCi = SG(ci, 'Designator'); rCo = SG(co, 'Designator');
    }
    const up = await pinsOf(u), cip = await pinsOf(ci), cop = await pinsOf(co);
    report.pinsSeen = { [rU + ' LD1117AV33']: up.map(p => p.number + ':' + p.name), [rCi + ' 10uF']: cip.map(p => p.number + ':' + p.name) };
    const byName = (ps, names) => { const hit = ps.filter(p => names.includes(norm(p.name))); const spots = new Set(hit.map(p => p.x + ',' + p.y)); return spots.size === 1 ? hit[0] : null; };
    const pIn = byName(up, ['VIN', 'IN', 'VI', 'INPUT']), pOut = byName(up, ['VOUT', 'OUT', 'VO', 'OUTPUT']), pG = byName(up, ['GND', 'ADJ', 'GNDADJ', 'ADJGND', 'COM']);
    if (!pIn || !pOut || !pG) return undo('LD1117AV33 pins not recognised (need IN / OUT / GND by name)');
    const pol = ps => { const raw = p => String(p.name == null ? '' : p.name).trim().toUpperCase();
      const plus = ps.find(p => ['+', 'P', 'POS', 'POSITIVE', 'A', 'ANODE'].includes(raw(p))), minus = ps.find(p => ['-', 'N', 'NEG', 'NEGATIVE', 'K', 'C', 'CATHODE'].includes(raw(p)));
      if (plus && minus && plus !== minus) return { plus, minus };
      // C88807's symbol numbers its pins 1 / 2 with no names; checked by hand in EasyEDA (11 Dec 2026): pin 1 is +
      const p1 = ps.find(p => String(p.number) === '1'), p2 = ps.find(p => String(p.number) === '2');
      if (ps.length === 2 && p1 && p2 && raw(p1) === '1' && raw(p2) === '2') { report.capPolarity = 'C88807 pin 1 = + (by number, confirmed by hand)'; return { plus: p1, minus: p2 }; }
      return null; };
    const ciP = pol(cip), coP = pol(cop);
    if (!ciP || !coP) return undo('capacitor + / - pins not recognised by name');
    // stubs: chip pins point away from the chip's middle, a capacitor pin away from its other pin.
    // Each stub ends in a power / ground flag (like G2's VCC / GND) - EasyEDA may refuse a plain wire named +5V / VCC / GND.
    const ctr = ps => [ps.reduce((s, p) => s + p.x, 0) / ps.length, ps.reduce((s, p) => s + p.y, 0) / ps.length];
    const dirOf = (p, ps) => { const [cx, cy] = ps.length === 2 ? [ps.find(q => q !== p).x, ps.find(q => q !== p).y] : ctr(ps);
      let dx = p.x - cx, dy = p.y - cy; if (Math.abs(dx) >= Math.abs(dy)) return [Math.sign(dx) || 1, 0]; return [0, Math.sign(dy) || 1]; };
    const plan = [[pIn, up, '+5V', rU + ' VIN'], [pOut, up, 'VCC', rU + ' VOUT'], [pG, up, 'GND', rU + ' GND'], [ciP.plus, cip, '+5V', rCi + ' +'], [ciP.minus, cip, 'GND', rCi + ' -'], [coP.plus, cop, 'VCC', rCo + ' +'], [coP.minus, cop, 'GND', rCo + ' -']];
    report.errors = []; report.flags = 0;
    const msg = e => String((e && e.message) || e);
    for (const [p, ps, net, what] of plan) {
      const [dx, dy] = dirOf(p, ps);
      const x2 = dx ? Math.round((p.x + dx * LEN) / 10) * 10 : p.x, y2 = dy ? Math.round((p.y + dy * LEN) / 10) * 10 : p.y;
      const ln = [p.x, p.y, x2, y2];
      let w = null;
      try { w = await eda.sch_PrimitiveWire.create(ln, net); } catch (e) { report.errors.push(what + ' wire named ' + net + ': ' + msg(e)); }
      if (!w) { try { w = await eda.sch_PrimitiveWire.create(ln); } catch (e) { report.errors.push(what + ' plain wire: ' + msg(e)); } }
      if (w) report.wires++; else { report.problems.push('wire failed: ' + what + ' (' + net + ')'); continue; }
      let f = null;
      try { f = await eda.sch_PrimitiveComponent.createNetFlag(net === 'GND' ? 'Ground' : 'Power', net, x2, y2, 0, false); } catch (e) { report.errors.push(what + ' flag ' + net + ': ' + msg(e)); }
      if (f) report.flags++; else report.problems.push(net + ' flag not placed on ' + what + ' - add a ' + net + ' flag at the stub end by hand');
    }
    if (!report.errors.length) delete report.errors;
    report.added = { regulator: rU + ' LD1117AV33 (' + REG + ')', inputCap: rCi + ' 10uF 25V (' + CAP + ') on +5V', outputCap: rCo + ' 10uF 25V (' + CAP + ') on VCC' };
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + rU + ' IN = +5V, OUT = VCC, GND; ' + rCi + ' on +5V, ' + rCo + ' on VCC; 7 stubs, each with a flag. Export the netlist.';
    return report;
  }

  // G15: Reg page. Copies the hand-drawn bit 15 indicator (LEDR15 + RLED15 + GND flag, anode tapped off REG15) to bits 14..0.
  // Positions / rotations are measured from BIT15's Q pin and repeated from each BITn's Q pin; wires are drawn from the
  // NEW parts' real pin positions (never copied from old wire data). A bit that already has LEDRn is skipped.
  if (MODE === 'regleds') {
    const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
    const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d) byRef[d] = c; }
    const need = ['BIT15', 'LEDR15', 'RLED15'].filter(r => !byRef[r]);
    if (need.length) { report.problems.push(need.join(', ') + ' not on this page - open the Reg page (with your hand-drawn bit 15 LED) and run G15 again. Nothing was changed.'); return report; }
    const lcscOf = (c, dflt) => { const v = Object.values(states(c)).map(String).find(s => /^C\d{3,}$/.test(s)); return v || dflt; };
    const LED = lcscOf(byRef.LEDR15, 'C2286'), RES = lcscOf(byRef.RLED15, 'C23179');
    report.parts = { led: LED, resistor: RES };
    const qOf = async ref => { const ps = await pinsOf(byRef[ref]); return ps.find(p => norm(p.name) === 'Q') || null; };
    const Qt = await qOf('BIT15');
    const ledT = await pinsOf(byRef.LEDR15), resT = await pinsOf(byRef.RLED15);
    const At = ledT.find(p => norm(p.name) === 'A'), Kt = ledT.find(p => ['K', 'C'].includes(norm(p.name)));
    if (!Qt || !At || !Kt || resT.length !== 2) { report.problems.push('template not readable (BIT15 Q / LEDR15 A,K / RLED15 pins) - pins seen: LEDR15 ' + ledT.map(p => p.number + ':' + p.name).join(' ') + ', RLED15 ' + resT.map(p => p.number + ':' + p.name).join(' ') + '. Nothing was changed.'); return report; }
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const rNearT = resT.slice().sort((a, b) => dist(a, Kt) - dist(b, Kt))[0], rFarT = resT.find(p => p !== rNearT);
    // the GND flag of the template: the ground / flag symbol closest to RLED15's far pin
    const flags = comps.filter(c => /flag|ground|power/i.test(String(SG(c, 'ComponentType') || '')) && typeof SG(c, 'X') === 'number');
    const gT = flags.map(c => ({ c, d: Math.hypot(SG(c, 'X') - rFarT.x, SG(c, 'Y') - rFarT.y) })).sort((a, b) => a.d - b.d)[0];
    if (!gT || gT.d > 300) { report.problems.push('no GND flag found near RLED15 - add it to the bit 15 template and run G15 again. Nothing was changed.'); return report; }
    const G = { x: SG(gT.c, 'X'), y: SG(gT.c, 'Y'), rot: SG(gT.c, 'Rotation') || 0 };
    // where the anode wire leaves the REG line: a vertex of the template wire on the anode that sits on Q's row
    const lineOf = w => { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} return (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); };
    let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
    let jx = null;
    for (const w of wires) { const fl = lineOf(w); const pts = []; for (let i = 0; i + 1 < fl.length; i += 2) pts.push([fl[i], fl[i + 1]]);
      if (!pts.some(([x, y]) => Math.abs(x - At.x) < 0.6 && Math.abs(y - At.y) < 0.6)) continue;
      const j = pts.find(([x, y]) => Math.abs(y - Qt.y) < 0.6); if (j) { jx = j[0]; break; } }
    if (jx === null) jx = At.x;                                            // no tap found: drop straight from Q's row above the anode
    const rel = c => ({ dx: SG(c, 'X') - Qt.x, dy: SG(c, 'Y') - Qt.y, rot: SG(c, 'Rotation') || 0, mir: !!SG(c, 'Mirror') });
    const L = rel(byRef.LEDR15), R = rel(byRef.RLED15);
    report.template = { jxFromQ: jx - Qt.x, led: L, res: R, gnd: { dx: G.x - Qt.x, dy: G.y - Qt.y, rot: G.rot } };
    const path = (a, b, vFirst) => (a.x === b.x || a.y === b.y) ? [a.x, a.y, b.x, b.y] : (vFirst ? [a.x, a.y, a.x, b.y, b.x, b.y] : [a.x, a.y, b.x, a.y, b.x, b.y]);
    const draw = async (ln, net, what) => { let w = null;
      try { w = net ? await eda.sch_PrimitiveWire.create(ln, net) : await eda.sch_PrimitiveWire.create(ln); } catch (e) {}
      if (!w && !net) { try { w = await eda.sch_PrimitiveWire.create(ln, what.replace(/\W/g, '_')); } catch (e) {} }
      if (w) report.wires++; else report.problems.push('wire failed: ' + what); };
    report.done = []; report.skipped = [];
    for (let n = 14; n >= 0; n--) {
      if (!byRef['BIT' + n]) { report.skipped.push('BIT' + n + ' not on page'); continue; }
      if (byRef['LEDR' + n] || byRef['RLED' + n]) { report.skipped.push('bit ' + n + ' already has LEDR' + n + ' / RLED' + n); continue; }
      const Q = await qOf('BIT' + n);
      if (!Q) { report.problems.push('BIT' + n + ': pin Q not found'); continue; }
      const led = await place(LED, 'LEDR' + n, Q.x + L.dx, Q.y + L.dy, L.rot, L.mir);
      const res = await place(RES, 'RLED' + n, Q.x + R.dx, Q.y + R.dy, R.rot, R.mir);
      if (!led || !res) { report.problems.push('bit ' + n + ': part not placed'); continue; }
      const lp = await pinsOf(led), rp = await pinsOf(res);
      const A = lp.find(p => norm(p.name) === 'A'), K = lp.find(p => ['K', 'C'].includes(norm(p.name)));
      if (!A || !K || rp.length !== 2) { report.problems.push('bit ' + n + ': new LED / resistor pins not readable - wire it by hand'); continue; }
      const rNear = rp.slice().sort((a, b) => dist(a, K) - dist(b, K))[0], rFar = rp.find(p => p !== rNear);
      const gx = Q.x + G.x - Qt.x, gy = Q.y + G.y - Qt.y;
      let f = null; try { f = await eda.sch_PrimitiveComponent.createNetFlag('Ground', 'GND', gx, gy, G.rot, false); } catch (e) {}
      if (!f) report.problems.push('bit ' + n + ': GND flag not placed - add it by hand');
      await draw(path({ x: Q.x + jx - Qt.x, y: Q.y }, A, true), 'REG' + n, 'REG' + n + ' -> LEDR' + n);   // tap off the REG line, down, into the anode
      await draw(path(K, rNear, false), null, 'LEDR' + n + ' -> RLED' + n);
      await draw(path(rFar, { x: gx, y: gy }, false), 'GND', 'RLED' + n + ' -> GND');
      report.done.push(n);
    }
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: LEDR / RLED added to bits ' + report.done.join(', ') + ', copied from bit 15. Look at a couple of bits, then export the netlist.';
    return report;
  }

  // ---------------- G19-G21: shared helpers (whole chips / headers / part swaps) ----------------
  if (MODE === 'reghc' || MODE === 'laheaders' || MODE === 'thtswap' || MODE === 'thtswap2' || MODE === 'espleds' || MODE === 'hcdecap' || MODE === 'gpio2' || MODE === 'la7' || MODE === 'la8') {
    const snap10 = v => Math.round(v / 10) * 10;
    const segsOf = fl => { const s = []; for (let i = 0; i + 3 < fl.length; i += 2) s.push(fl.slice(i, i + 4)); return s; };
    const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) - 0.6 && px <= Math.max(x1, x2) + 0.6 && py >= Math.min(y1, y2) - 0.6 && py <= Math.max(y1, y2) + 0.6
      && Math.abs((x2 - x1) * (py - y1) - (y2 - y1) * (px - x1)) < 0.6 * (Math.abs(x2 - x1) + Math.abs(y2 - y1) + 1);
    const lineOf = w => { let ln = null; try { ln = w.getState_Line ? w.getState_Line() : w.line; } catch (e) {} return (Array.isArray(ln) ? ln : []).flat(3).filter(v => typeof v === 'number'); };
    // ports / flags / the sheet frame are not parts. A reuse block is a part even if its type mentions 'sheet' (v1.16.0 dropped them)
    const isSym = c => { const t = String(SG(c, 'ComponentType') || ''), d = String(SG(c, 'Designator') || '');
      if (/block|cbb/i.test(t)) return false; return /port|flag/i.test(t) || (!d && /frame|sheet/i.test(t)); };
    const seenOn = comps => comps.slice(0, 25).map(c => (SG(c, 'Designator') || '(none)') + ' [' + (SG(c, 'ComponentType') || '?') + ']');
    const pid = c => c.getState_PrimitiveId();
    const refuse = why => { report.problems.push(why + ' Nothing was changed.'); return report; };
    // a library device by LCSC number, or (no LCSC listing) by an EXACT manufacturer part number from the library search
    async function devOf(lcsc, mpn) {
      const tryL = async (...a) => { try { const f = await eda.lib_Device.getByLcscIds(...a); return Array.isArray(f) ? f[0] : f; } catch (e) { return null; } };
      let it = null;
      if (lcsc) it = (await tryL(lcsc, undefined, true)) || (await tryL(lcsc));
      if (!it && mpn) {
        let res = null; try { res = await eda.lib_Device.search(mpn); } catch (e) {}
        const hits = Array.isArray(res) ? res : (res && Array.isArray(res.list) ? res.list : []);
        const vals = o => { const v = []; const walk = x => { if (x && typeof x === 'object') Object.values(x).forEach(walk); else if (x != null) v.push(String(x).toUpperCase().trim()); }; walk(o); return v; };
        const mine = hits.filter(h => vals(h).includes(mpn.toUpperCase()));
        report.searched = Object.assign(report.searched || {}, { [mpn]: hits.length + ' hits, ' + mine.length + ' with exactly ' + mpn });
        it = mine.find(h => vals(h).some(s => /DIP/.test(s))) || mine[0] || null;
      }
      if (it && !it.libraryUuid) { try { it.libraryUuid = await eda.lib_LibrariesList.getSystemLibraryUuid(); } catch (e) {} }
      return it;
    }
    async function mk(dev, x, y, rot, mir) { try { return (await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, rot || 0, !!mir, true, true)) || null; } catch (e) { return null; } }
    async function del(ids) { try { await eda.sch_PrimitiveComponent.delete([].concat(ids)); return true; } catch (e) { return false; } }
    async function setRef(c, ref) {
      try { await eda.sch_PrimitiveComponent.modify(pid(c), { designator: ref }); return true; }
      catch (e) { try { const a = c.toAsync(); a.setState_Designator(ref); await a.done(); return true; } catch (e2) { report.problems.push(ref + ': designator not set - set it by hand'); return false; } }
    }
    // place a part so its pins are centred on x and its top pin sits on topY (placed, measured, placed again by the shift)
    async function placeTop(dev, x, topY) {
      let c = await mk(dev, x, topY); if (!c) return null;
      let ps = await pinsOf(c); if (!ps.length) return { c, ps };
      const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
      let dx = snap10(x - (Math.min(...xs) + Math.max(...xs)) / 2); dx += snap10(ps[0].x + dx) - (ps[0].x + dx);
      const dy = topY - Math.max(...ys);
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) { await del(pid(c)); c = await mk(dev, x + dx, topY + dy); if (!c) return null; ps = await pinsOf(c); }
      return { c, ps };
    }
    const near = (a, b) => Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6;
    const between = (p, a, b) => onS(p.x, p.y, [a.x, a.y, b.x, b.y]) && !near(p, a) && !near(p, b);
    // swap one 2-pin part for a through-hole device on the same spot and wires (LED: A/K by name; else pin 1/2 either way)
    async function swapTHT(old, ref, isLed, dev, want, newRef) {
      report.swapped = report.swapped || []; report.kept = report.kept || []; report.skipped = report.skipped || [];
      {
        if (Object.values(states(old)).map(String).includes(want)) { report.skipped.push(ref + ' is already ' + want); return; }
        const op = await pinsOf(old);
        const roles = isLed ? [['A', findPin(op, 'A')], ['K', findPin(op, 'K')]] : [['1', op.find(p => String(p.number) === '1')], ['2', op.find(p => String(p.number) === '2')]];
        if (roles.some(r => !r[1]) || op.length !== 2) { report.kept.push(ref + ': old pins not recognised (' + op.map(p => p.number + ':' + p.name).join(' ') + ')'); return; }
        const x = SG(old, 'X'), y0 = SG(old, 'Y'), rot = SG(old, 'Rotation') || 0, mir = !!SG(old, 'Mirror');
        let best = null;
        const tries = [];
        for (const dr of [0, 90, 180, 270]) for (const m of [mir, !mir]) tries.push([(rot + dr) % 360, m]);
        for (const [rr, mm] of tries) {
          const c = await mk(dev, x, y0, rr, mm); if (!c) continue;
          const np = await pinsOf(c); await del(pid(c));
          const maps = isLed ? [[findPin(np, 'A'), findPin(np, 'K')]] : [[np.find(p => String(p.number) === '1'), np.find(p => String(p.number) === '2')], [np.find(p => String(p.number) === '2'), np.find(p => String(p.number) === '1')]];
          for (const [n0, n1] of maps) {
            if (!n0 || !n1) continue;
            const dx = roles[0][1].x - n0.x, dy = roles[0][1].y - n0.y, m1 = { x: n1.x + dx, y: n1.y + dy };
            if (near(m1, roles[1][1])) { best = { rr, mm, dx, dy, bridge: null }; break; }
            if (!best && between(m1, roles[0][1], roles[1][1])) best = { rr, mm, dx, dy, bridge: [m1.x, m1.y, roles[1][1].x, roles[1][1].y] };
          }
          if (best && !best.bridge) break;
        }
        if (!best) { report.kept.push(ref + ': the through-hole symbol is longer than the old one and does not fit between its pins - old part kept'); return; }
        const nc = await mk(dev, x + best.dx, y0 + best.dy, best.rr, best.mm);
        if (!nc) { report.kept.push(ref + ': new part could not be placed'); return; }
        if (!(await del(pid(old)))) { await del(pid(nc)); report.kept.push(ref + ': old part could not be deleted - nothing changed for it'); return; }
        await setRef(nc, newRef || ref);
        if (best.bridge) { let w = null; try { w = await eda.sch_PrimitiveWire.create(best.bridge); } catch (e) {} if (w) report.wires++; else report.problems.push(ref + ': bridge wire failed - draw it from the new pin to the old wire end by hand'); }
        report.swapped.push(ref + (newRef && newRef !== ref ? ' -> ' + newRef : '') + (best.bridge ? ' (shorter: bridged)' : ''));
      }
    }
    async function pageInfo() {
      const comps = (await eda.sch_PrimitiveComponent.getAll()) || [];
      const byRef = {}; for (const c of comps) { const d = String(SG(c, 'Designator') || ''); if (d && !isSym(c)) byRef[d] = c; }
      const allPins = [];
      for (const c of comps) { if (isSym(c)) continue; const ref = String(SG(c, 'Designator') || ''); let ps = []; try { ps = await pinsOf(c); } catch (e) {} for (const p of ps) allPins.push({ ref, number: String(p.number), name: p.name, x: p.x, y: p.y }); }
      let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      const W = wires.map(w => ({ id: SG(w, 'PrimitiveId'), net: String(SG(w, 'Net') || ''), fl: lineOf(w) })).filter(w => w.fl.length >= 4);
      W.forEach(w => { w.segs = segsOf(w.fl); w.pts = []; for (let i = 0; i + 1 < w.fl.length; i += 2) w.pts.push([w.fl[i], w.fl[i + 1]]); });
      const xs = allPins.map(p => p.x).concat(...W.map(w => w.pts.map(p => p[0]))), ys = allPins.map(p => p.y).concat(...W.map(w => w.pts.map(p => p[1])));
      return { comps, byRef, allPins, W, maxX: xs.length ? Math.max(...xs) : 0, maxY: ys.length ? Math.max(...ys) : 0 };
    }
    // one straight stub per pin, sideways out of the part (left / right of its middle), alternating short / long per side so
    // the labels do not sit on top of each other. item = { num, net, kind: 'sig' | 'Power' | 'Ground', port: 'IN' | 'OUT' | null }
    async function stubs(ref, ps, items, livePins, lens) {
      const cx = (Math.min(...ps.map(p => p.x)) + Math.max(...ps.map(p => p.x))) / 2;
      const rows = items.map(it => ({ it, p: ps.find(q => String(q.number) === String(it.num)) })).filter(r => { if (!r.p) report.problems.push(ref + ' pin ' + r.it.num + ' not found'); return !!r.p; });
      const ends = {};
      for (const side of [-1, 1]) {
        const mine = rows.filter(r => (Math.sign(r.p.x - cx) || 1) === side).sort((a, b) => b.p.y - a.p.y);
        for (let i = 0; i < mine.length; i++) {
          const { it, p } = mine[i];
          const len = (lens || [40, 110])[i % 2], x2 = snap10(p.x + side * len), ln = [p.x, p.y, x2, p.y];
          const hit = livePins.filter(q => !(Math.abs(q.x - p.x) < 0.6 && Math.abs(q.y - p.y) < 0.6) && onS(q.x, q.y, ln));
          if (hit.length) { report.problems.push('stub ' + ref + '-' + it.num + ' ' + it.net + ' would run over ' + hit.map(q => q.ref + '-' + q.number).join(', ') + ' - not drawn'); continue; }
          let w = null;
          try { w = await eda.sch_PrimitiveWire.create(ln, it.net); } catch (e) {}
          if (!w && it.kind !== 'sig') { try { w = await eda.sch_PrimitiveWire.create(ln); } catch (e) {} }
          if (!w) { report.problems.push('wire failed: ' + ref + '-' + it.num + ' ' + it.net); continue; }
          report.wires++; ends[it.num] = [x2, p.y, side];
          if (it.kind === 'Power' || it.kind === 'Ground') {
            let f = null; try { f = await eda.sch_PrimitiveComponent.createNetFlag(it.kind, it.net, x2, p.y, 0, false); } catch (e) {}
            if (f) report.flags = (report.flags || 0) + 1; else report.problems.push(it.net + ' flag not placed at ' + ref + '-' + it.num + ' - add it at the stub end by hand');
          } else if (it.port) {
            let s = null; try { s = await eda.sch_PrimitiveComponent.createNetPort(it.port, it.net, x2, p.y, 0, false); } catch (e) {}
            if (s) report.ports = (report.ports || 0) + 1; else report.problems.push('port ' + it.net + ' not placed at ' + ref + '-' + it.num + ' - add it by hand');
          }
        }
      }
      return ends;
    }
    async function readBack(nets) {
      let have = [];
      for (let t = 0; t < 8; t++) {
        if (t) await new Promise(r => setTimeout(r, 400));
        let after = []; try { after = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
        have = after.map(w => String(SG(w, 'Net') || ''));
        if (nets.every(n => have.includes(n))) break;
      }
      const miss = [...new Set(nets)].filter(n => !have.includes(n));
      if (miss.length) report.problems.push('not read back: ' + miss.join(', ') + ' - look at the page; if the labels are there EasyEDA was just slow. Export the netlist and run check_netlist.py');
      return miss;
    }


    // ---- shared by G22 / G23: wire chains, free space, safe stubs ----
    const touchW = (a, b) => a.pts.some(([x, y]) => b.segs.some(sg => onS(x, y, sg))) || b.pts.some(([x, y]) => a.segs.some(sg => onS(x, y, sg)));
    function chainAt(pg, pt) {                                   // every wire joined by geometry to the point
      const out = pg.W.filter(w => w.segs.some(sg => onS(pt.x, pt.y, sg)));
      for (let i = 0; i < out.length; i++) for (const w of pg.W) if (!out.includes(w) && touchW(out[i], w)) out.push(w);
      return out;
    }
    const pinsOnChain = (pg, ch) => pg.allPins.filter(p => ch.some(w => w.segs.some(sg => onS(p.x, p.y, sg))));
    const symsOnChain = (pg, ch) => pg.comps.filter(c => /port|flag|label/i.test(String(SG(c, 'ComponentType') || ''))).filter(c => { const x = SG(c, 'X'), y = SG(c, 'Y');
      return typeof x === 'number' && ch.some(w => w.segs.some(sg => onS(x, y, sg))); });
    const samePt = (a, b) => Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) < 0.6;
    function lineFree(pg, ln, from) {
      const [x1, y1, x2, y2] = ln;
      if (pg.allPins.some(q => !samePt(q, from) && onS(q.x, q.y, ln))) return false;
      if (pg.W.some(w => w.pts.some(([x, y]) => !(Math.abs(x - from.x) < 0.6 && Math.abs(y - from.y) < 0.6) && onS(x, y, ln)))) return false;
      if (pg.W.some(w => w.segs.some(sg => onS(x2, y2, sg) || onS(x1, y1, sg)))) return false;
      return true;
    }
    let lastBlock = '';
    function rectFree(pg, r, ignore) {
      const inR = (x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
      const q = pg.allPins.find(q => !ignore.includes(q.ref) && inR(q.x, q.y));
      if (q) { lastBlock = 'pin ' + q.ref + '-' + q.number; return false; }
      const w = pg.W.find(w => w.segs.some(([a, b, c, d]) => !(Math.max(a, c) < r[0] || Math.min(a, c) > r[2] || Math.max(b, d) < r[1] || Math.min(b, d) > r[3])));
      if (w) { lastBlock = 'wire ' + (w.net || '(unnamed)'); return false; }
      return true;
    }
    async function safeStub(pg, ref, p, pref, net, kind, port) {
      for (const side of [pref || 1, -(pref || 1)]) for (const len of [40, 80, 120]) {
        const ln = [p.x, p.y, snap10(p.x + side * len), p.y];
        if (!lineFree(pg, ln, p)) continue;
        let w = null; try { w = net && kind === 'sig' ? await eda.sch_PrimitiveWire.create(ln, net) : await eda.sch_PrimitiveWire.create(ln, net); } catch (e) {}
        if (!w && kind !== 'sig') { try { w = await eda.sch_PrimitiveWire.create(ln); } catch (e) {} }
        if (!w) { report.problems.push('wire failed: ' + ref + '-' + p.number + ' ' + net); return false; }
        report.wires++; const nw = { id: SG(w, 'PrimitiveId'), net: net || '', fl: ln, segs: [ln], pts: [[ln[0], ln[1]], [ln[2], ln[3]]] }; pg.W.push(nw);
        if (kind === 'Power' || kind === 'Ground') {
          let f = null; try { f = await eda.sch_PrimitiveComponent.createNetFlag(kind, net, ln[2], ln[3], 0, false); } catch (e) {}
          if (f) report.flags = (report.flags || 0) + 1; else report.problems.push(net + ' flag not placed at ' + ref + '-' + p.number + ' - add it at the stub end by hand');
        } else if (port) { let s2 = null; try { s2 = await eda.sch_PrimitiveComponent.createNetPort(port, net, ln[2], ln[3], 0, false); } catch (e) {} if (s2) report.ports = (report.ports || 0) + 1; }
        return true;
      }
      report.problems.push('no free room for a stub at ' + ref + '-' + p.number + ' (' + net + ') - draw it by hand');
      return false;
    }
    // remove what hangs on a pin (only if that wiring reaches no other pin), then give the pin a stub named net
    async function relabel(pg, ref, p, net, side) {
      const ch = chainAt(pg, p), others = pinsOnChain(pg, ch).filter(q => !(q.ref === ref && String(q.number) === String(p.number)));
      if (others.length) { report.problems.push(ref + '-' + p.number + ': its wire also reaches ' + others.map(q => q.ref + '-' + q.number).join(', ') + ' - not changed, label it ' + net + ' by hand'); return false; }
      const old = [...new Set(ch.map(w => w.net).filter(Boolean))], syms = symsOnChain(pg, ch).map(pid);
      const w0 = ch.find(w => w.pts.some(([x, y]) => Math.abs(x - p.x) < 0.6 && Math.abs(y - p.y) < 0.6));
      if (w0) { const far = w0.pts.find(([x, y]) => Math.abs(x - p.x) > 0.6); if (far) side = Math.sign(far[0] - p.x) || side; }
      if (ch.length) { try { await eda.sch_PrimitiveWire.delete(ch.map(w => w.id)); } catch (e) { report.problems.push(ref + '-' + p.number + ': old wire not deleted'); return false; } pg.W = pg.W.filter(w => !ch.includes(w)); }
      if (syms.length) await del(syms);
      report.relabelled.push(ref + '-' + p.number + ': ' + (old.join('/') || (ch.length ? '(unnamed)' : '(bare)')) + ' -> ' + net);
      return safeStub(pg, ref, p, side, net, 'sig');
    }

    // ---- G22: Conns page. ESP32-C3 LEDs: eight through-hole LEDs on safe pins; BUZ1 removed; GPIO9 (boot strap) left free ----
    //   G5-G8 GPIO5-8 and G10 GPIO10 stay. G9 -> G20 on GPIO20 (was W_BK_EN). New: G21 on GPIO21 (was D_BK_EN), G4 on GPIO4.
    //   U1-6 / U1-7 / U1-8 get GPIO10 / GPIO20 / GPIO21 stubs (U1-6 was on an unnamed net). New pairs copy G10/RG10's layout.
    if (MODE === 'espleds') {
      const pg = await pageInfo();
      const there = ['G20', 'G21', 'G4', 'RG20', 'RG21', 'RG4'].filter(r => pg.byRef[r]);
      if (there.length) return refuse(there.join(', ') + ' already on this page - G22 has been run.');
      const need0 = ['U1', 'G9', 'G10', 'RG9', 'RG10'].filter(r => !pg.byRef[r]);
      if (need0.length) { report.onPage = seenOn(pg.comps); return refuse(need0.join(', ') + ' not on this page - open the Conns page (after G21) and run G22 again.'); }
      const dLed = await devOf('C99771'), dRes = await devOf('C119317');
      if (!dLed || !dRes) return refuse('C99771 / C119317 not found in the library.');
      const P = ref => pg.allPins.filter(q => q.ref === ref), pin = (ref, num) => P(ref).find(q => String(q.number) === String(num));
      const pinN = (ref, nm) => P(ref).find(q => norm(q.name) === nm);
      const C = r => pg.byRef[r], pos = r => ({ x: SG(C(r), 'X'), y: SG(C(r), 'Y'), rot: SG(C(r), 'Rotation') || 0, mir: !!SG(C(r), 'Mirror') });
      const g9 = pos('G9'), g10 = pos('G10'), r9 = pos('RG9'), r10 = pos('RG10');
      let dG = { x: g10.x - g9.x, y: g10.y - g9.y }, dR = { x: r10.x - r9.x, y: r10.y - r9.y };
      if (Math.hypot(dG.x, dG.y) < 20 || Math.hypot(dG.x, dG.y) > 2000) dG = { x: 0, y: -200 };
      if (Math.hypot(dR.x, dR.y) < 20 || Math.hypot(dR.x, dR.y) > 2000) dR = dG;
      const u1 = P('U1'); if (u1.length < 16) return refuse('U1 has ' + u1.length + ' pins, expected 16 (ESP32-C3 SuperMini).');
      const ucx = (Math.min(...u1.map(q => q.x)) + Math.max(...u1.map(q => q.x))) / 2, uside = q => Math.sign(q.x - ucx) || 1;
      // template for the cathode link: the G10-K wiring, if it reaches only RG10
      const g10K = pinN('G10', 'K'), g10A = pinN('G10', 'A');
      if (!g10K || !g10A) return refuse('G10 pins A / K not found by name (run G21 first).');
      const chK = chainAt(pg, g10K), onK = pinsOnChain(pg, chK);
      const rgK = onK.find(q => q.ref === 'RG10'), copyK = rgK && onK.every(q => q.ref === 'G10' || q.ref === 'RG10') && Math.abs(dG.x - dR.x) < 0.6 && Math.abs(dG.y - dR.y) < 0.6;
      const rgKnum = rgK ? String(rgK.number) : '2', rgGnum = rgKnum === '2' ? '1' : '2';
      report.relabelled = []; report.removed = [];
      // 1. BUZ1 out
      if (C('BUZ1')) {
        for (const q of P('BUZ1')) { const ch = chainAt(pg, q), o = pinsOnChain(pg, ch).filter(z => z.ref !== 'BUZ1');
          if (o.length) { report.removed.push('BUZ1-' + q.number + ' wire kept (also reaches ' + o.map(z => z.ref + '-' + z.number).join(', ') + ')'); continue; }
          const syms = symsOnChain(pg, ch).map(pid);
          if (ch.length) { try { await eda.sch_PrimitiveWire.delete(ch.map(w => w.id)); pg.W = pg.W.filter(w => !ch.includes(w)); } catch (e) {} }
          if (syms.length) await del(syms); report.removed.push('BUZ1-' + q.number + ': ' + ch.length + ' wires, ' + syms.length + ' flags/ports'); }
        if (await del(pid(C('BUZ1')))) { report.removed.push('BUZ1 deleted'); pg.allPins = pg.allPins.filter(q => q.ref !== 'BUZ1'); } else report.problems.push('BUZ1 not deleted - delete it by hand');
      }
      // 2. ESP pins: GPIO10 / GPIO20 / GPIO21 (old W_BK_EN, D_BK_EN removed); G9 anode -> GPIO20, G9 -> G20
      for (const [num, net] of [['6', 'GPIO10'], ['7', 'GPIO20'], ['8', 'GPIO21']]) { const q = pin('U1', num); await relabel(pg, 'U1', q, net, uside(q)); }
      const g9A = pinN('G9', 'A'), g9K = pinN('G9', 'K');
      if (g9A && g9K) await relabel(pg, 'G9', g9A, 'GPIO20', Math.sign(g9A.x - g9K.x) || -1); else report.problems.push('G9 pins A / K not found');
      await setRef(C('G9'), 'G20'); await setRef(C('RG9'), 'RG20');
      // 2b. SEL2BP (U1-11 GPIO2 <-> H5-6, goes nowhere else) is renamed GPIO2: same wires, new name; its ports follow
      { const ws = pg.W.filter(w => w.net === 'SEL2BP'), ports = symsOnChain(pg, ws); let nw = 0;
        for (const w of ws) { let c = null; try { c = await eda.sch_PrimitiveWire.create(w.fl, 'GPIO2'); } catch (e) {}
          if (c) { try { await eda.sch_PrimitiveWire.delete([w.id]); } catch (e) {} nw++; Object.assign(w, { id: SG(c, 'PrimitiveId'), net: 'GPIO2' }); } }
        for (const c of ports) { const x = SG(c, 'X'), y = SG(c, 'Y'), st = Object.values(states(c)).map(String), dir = ['IN', 'OUT', 'BI'].find(d => st.includes(d)) || 'BI';
          await del(pid(c)); let q = null; try { q = await eda.sch_PrimitiveComponent.createNetPort(dir, 'GPIO2', x, y, 0, false); } catch (e) {} if (!q) report.problems.push('GPIO2 port not re-placed at ' + x + ',' + y); }
        if (ws.length) report.relabelled.push('SEL2BP -> GPIO2: ' + nw + '/' + ws.length + ' wires, ' + ports.length + ' ports');
        else report.relabelled.push('SEL2BP: no wire carries that name (already renamed?)'); }
      // 3. two new pairs below G10 / RG10, laid out like G10 / RG10
      report.added = []; let k = 1;
      for (const n of [21, 4]) {
        let done = false;
        for (; k <= 8 && !done; k++) {
          const gx = g10.x + k * dG.x, gy = g10.y + k * dG.y, rx = r10.x + k * dR.x, ry = r10.y + k * dR.y;
          const cg = await mk(dLed, gx, gy, g10.rot, g10.mir), cr = cg && await mk(dRes, rx, ry, r10.rot, r10.mir);
          if (!cg || !cr) { if (cg) await del(pid(cg)); report.problems.push('G' + n + ' / RG' + n + ' could not be placed'); break; }
          const pgp = (await pinsOf(cg)).concat(await pinsOf(cr));
          const box = [Math.min(...pgp.map(q => q.x)) - 20, Math.min(...pgp.map(q => q.y)) - 20, Math.max(...pgp.map(q => q.x)) + 20, Math.max(...pgp.map(q => q.y)) + 20];
          const tmpRef = String(SG(cg, 'Designator') || ''), tmpRef2 = String(SG(cr, 'Designator') || '');
          const pg2 = await pageInfo();
          if (!rectFree(pg2, box, [tmpRef, tmpRef2, ''].filter((v, i) => v || i === 2))) { await del([pid(cg), pid(cr)]); continue; }
          await setRef(cg, 'G' + n); await setRef(cr, 'RG' + n); report.placed += 2;
          const gp = await pinsOf(cg), rp = await pinsOf(cr);
          const A = gp.find(q => norm(q.name) === 'A'), K = gp.find(q => norm(q.name) === 'K');
          const RK = rp.find(q => String(q.number) === rgKnum), RG = rp.find(q => String(q.number) === rgGnum);
          pg.W = pg2.W; pg.allPins = pg2.allPins.map(q => q.ref === tmpRef ? Object.assign({}, q, { ref: 'G' + n }) : q.ref === tmpRef2 ? Object.assign({}, q, { ref: 'RG' + n }) : q);
          if (!A || !K || !RK || !RG) { report.problems.push('G' + n + ' / RG' + n + ': pins not recognised - wire them by hand'); done = true; break; }
          let linked = false;
          if (copyK) {
            linked = true;
            for (const w of chK) { const fl = w.fl.map((v, i) => v + k * (i % 2 ? dG.y : dG.x)); let nw = null;
              try { nw = w.net && !/^\$/.test(w.net) ? await eda.sch_PrimitiveWire.create(fl, 'LED_K' + n) : await eda.sch_PrimitiveWire.create(fl); } catch (e) {}
              if (nw) { report.wires++; pg.W.push({ id: SG(nw, 'PrimitiveId'), net: '', fl, segs: segsOf(fl), pts: fl.reduce((a, v, i) => (i % 2 ? a : a.concat([[v, fl[i + 1]]])), []) }); } else linked = false; }
          }
          if (!linked) { await safeStub(pg, 'G' + n, K, Math.sign(K.x - A.x) || 1, 'LED_K' + n, 'sig'); await safeStub(pg, 'RG' + n, RK, Math.sign(RK.x - RG.x) || 1, 'LED_K' + n, 'sig'); }
          await safeStub(pg, 'G' + n, A, Math.sign(A.x - K.x) || -1, 'GPIO' + n, 'sig');
          await safeStub(pg, 'RG' + n, RG, Math.sign(RG.x - RK.x) || -1, 'GND', 'Ground');
          report.added.push('G' + n + ' on GPIO' + n + ' + RG' + n + (linked ? ' (cathode wiring copied from G10)' : ' (cathode joined by net LED_K' + n + ')'));
          done = true;
        }
        if (!done) report.problems.push('no free room for G' + n + ' / RG' + n + ' below G10 - place them by hand');
      }
      report.check = { notReadBack: await readBack(['GPIO10', 'GPIO20', 'GPIO21', 'GPIO4', 'GPIO2']) };
      report.leds = 'G4 GPIO4, G5 GPIO5, G6 GPIO6, G7 GPIO7, G8 GPIO8 (SuperMini blue LED also on GPIO8, active low), G10 GPIO10, G20 GPIO20 (U0RXD), G21 GPIO21 (U0TXD: flickers at reset). GPIO9 (BOOT) left unconnected.';
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: 8 LEDs, BUZ1 gone. Export the netlist and run check_netlist.py.';
      return report;
    }

    // ---- G23: Reg page. 100 nF through-hole cap per HC chip, C11..C16 (= U11..U16), drawn in one column OUTSIDE the page frame,
    //   each with a VCC and a GND flag. Caps already on the page (any earlier G23) are removed first with their stubs and flags. ----
    if (MODE === 'hcdecap') {
      const CH = ['U11', 'U12', 'U13', 'U14', 'U15', 'U16'], CAPS = CH.map(u => 'C' + u.slice(1));
      let pg = await pageInfo();
      const miss = CH.filter(r => !pg.byRef[r]);
      if (miss.length) { report.onPage = seenOn(pg.comps); return refuse(miss.join(', ') + ' not on this page - open the Reg page (after G19) and run G23 again.'); }
      // 1. remove earlier caps: their wires (only if those reach no other part) and the flags on them
      report.removed = [];
      for (const ref of CAPS.filter(r => pg.byRef[r])) {
        let nw = 0, nf = 0;
        for (const q of pg.allPins.filter(z => z.ref === ref)) {
          const ch = chainAt(pg, q), o = pinsOnChain(pg, ch).filter(z => z.ref !== ref);
          if (o.length) { report.problems.push(ref + '-' + q.number + ' wire also reaches ' + o.map(z => z.ref + '-' + z.number).join(', ') + ' - left alone, check it'); continue; }
          const syms = symsOnChain(pg, ch).map(pid);
          if (ch.length) { try { await eda.sch_PrimitiveWire.delete(ch.map(w => w.id)); nw += ch.length; pg.W = pg.W.filter(w => !ch.includes(w)); } catch (e) {} }
          if (syms.length && await del(syms)) nf += syms.length;
        }
        if (await del(pid(pg.byRef[ref]))) report.removed.push(ref + ' (' + nw + ' wires, ' + nf + ' flags)'); else report.problems.push(ref + ' not deleted - delete it by hand');
      }
      pg = await pageInfo();
      let dev = await devOf('C5632437', '178MU0013'), used = 'C5632437 KNSCHA 178MU0013 100nF 50V X7R radial P5.08';
      if (!dev) { dev = await devOf('C600235', 'C322C104K5R5TA7301'); used = 'C600235 KEMET C322C104K5R5TA7301 100nF 50V X7R radial P5.08'; }
      if (!dev) return refuse('no through-hole 100 nF cap found (C5632437, C600235).');
      report.part = used;
      // 2. right of everything: parts, wires, flags, ports and the frame (its width if EasyEDA gives one)
      let right = pg.maxX, top = pg.maxY;
      for (const c of pg.comps) { const x = SG(c, 'X'), y = SG(c, 'Y'); if (typeof x === 'number') right = Math.max(right, x); if (typeof y === 'number') top = Math.max(top, y);
        const st = states(c), wk = Object.keys(st).find(k => /^width$/i.test(k)); if (wk && typeof x === 'number' && typeof st[wk] === 'number') right = Math.max(right, x + st[wk]); }
      const X = snap10(right + 600); let y = snap10(top);
      report.caps = [];
      for (const ref of CAPS) {
        const t = await placeTop(dev, X, y);
        if (!t || t.ps.length !== 2) { if (t) await del(pid(t.c)); report.problems.push(ref + ' not placed'); continue; }
        await setRef(t.c, ref); report.placed++;
        const cp = t.ps, vert = Math.abs(cp[0].x - cp[1].x) < 0.6;
        const [pv, pgnd] = vert ? (cp[0].y > cp[1].y ? [cp[0], cp[1]] : [cp[1], cp[0]]) : (cp[0].x < cp[1].x ? [cp[0], cp[1]] : [cp[1], cp[0]]);
        const pgx = await pageInfo();
        await safeStub(pgx, ref, pv, vert ? 1 : -1, 'VCC', 'Power');
        await safeStub(pgx, ref, pgnd, 1, 'GND', 'Ground');
        report.caps.push(ref + ' for ' + 'U' + ref.slice(1));
        y = snap10(Math.min(...cp.map(q => q.y)) - 200);
      }
      report.where = 'column at x = ' + X + ', outside the page frame';
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: C11-C16 (100 nF) outside the frame, VCC / GND flags. On the PCB put Cn next to Un pin 14/16. Export the netlist.';
      return report;
    }



    // ---- G24: Conns page. SEL2BP -> GPIO2 (U1-11 and H5-6). G22 could not redraw a wire on top of the old one: here the old
    //   wiring + any SEL2BP label on it are deleted first, then each pin gets a GPIO2 stub in the same direction ----
    if (MODE === 'gpio2') {
      const pg = await pageInfo();
      if (!pg.byRef.U1 || !pg.byRef.H5) { report.onPage = seenOn(pg.comps); return refuse('U1 / H5 not on this page - open the Conns page.'); }
      const pin = (ref, num) => pg.allPins.find(q => q.ref === ref && String(q.number) === String(num));
      const a = pin('U1', 11), h = pin('H5', 6);
      if (!a || !h) return refuse('U1-11 or H5-6 not found.');
      report.relabelled = [];
      const ch = chainAt(pg, a), on = pinsOnChain(pg, ch).filter(q => !(q.ref === 'U1' && String(q.number) === '11'));
      if (on.length && on.every(q => q.ref === 'H5' && String(q.number) === '6')) {          // one wire joins them: rename it in place
        const syms = symsOnChain(pg, ch).map(pid);
        try { await eda.sch_PrimitiveWire.delete(ch.map(w => w.id)); } catch (e) { return refuse('old SEL2BP wire not deleted.'); }
        if (syms.length) await del(syms);
        // one straight segment per wire: EasyEDA refuses a multi-bend polyline from create()
        const segs = [].concat(...ch.map(w => w.segs)); let n = 0;
        for (const sg of segs) { let c = null; try { c = await eda.sch_PrimitiveWire.create(sg, 'GPIO2'); } catch (e) {} if (c) n++; }
        report.wires += n;
        if (n === segs.length) report.relabelled.push('U1-11 .. H5-6 wire redrawn as GPIO2 (' + n + ' segments)');
        else report.problems.push('GPIO2: only ' + n + ' of ' + segs.length + ' segments drawn - finish the wire from U1-11 to H5-6 by hand and name it GPIO2');
      } else {                                                   // separate ends (or both bare after v1.17.1): a GPIO2 stub on each
        await relabel(pg, 'U1', a, 'GPIO2', 1);
        await relabel(pg, 'H5', h, 'GPIO2', -1);
      }
      // anything still named SEL2BP (a label / port left on its own)
      const after = await pageInfo();
      const left = after.comps.filter(c => !String(SG(c, 'Designator') || '') && Object.values(states(c)).map(String).includes('SEL2BP'));
      if (left.length) { await del(left.map(pid)); report.relabelled.push(left.length + ' stray SEL2BP label(s) deleted'); }
      if (after.W.some(w => w.net === 'SEL2BP')) report.problems.push('a wire named SEL2BP is still on the page - rename it GPIO2 by hand');
      report.check = { notReadBack: await readBack(['GPIO2']) };
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: SEL2BP is now GPIO2 (U1-11, H5-6). Export the netlist and run check_netlist.py.';
      return report;
    }

    // ---- G19: Reg page. Upper byte (bits 15-8) becomes CD74HC157E muxes + CD74HC74E flip-flops; bits 7-0 stay DTL ----
    //   U11, U12  CD74HC157E  quad 2:1 mux: S (pin 1) = D_ENH (0 = A = D_ABUSn, 1 = B = D_DBUSk), /G (15) = GND, Y -> MDn
    //   U13-U16   CD74HC74E   dual D flip-flop: D = MDn, CLK = HOLD_H (loads on the rising edge = end of the HOLD LOW pulse,
    //                         the moment the DTL latch closes), /CLR = /PRE = VCC, Q = REGn, /Q unused
    //   Pins are used BY NUMBER (the JEDEC '157 / '74 pinout) and each one is checked against its NAME on a trial part first.
    if (MODE === 'reghc') {
      const HEX = '0123456789ABCDEF';
      const OLD = ['BIT15', 'BIT14', 'BIT13', 'BIT12', 'BIT11', 'BIT10', 'BIT9', 'BIT8', 'INV_H'];
      const NEW_M = ['U11', 'U12'], NEW_F = ['U13', 'U14', 'U15', 'U16'];
      const MUX = { lcsc: 'C1547126', mpn: 'CD74HC157E' }, FF = { lcsc: '', mpn: 'CD74HC74E' };
      const pg = await pageInfo();
      const there = NEW_M.concat(NEW_F).filter(r => pg.byRef[r]);
      if (there.length) return refuse(there.join(', ') + ' already on this page - G19 has been run.');
      const miss = OLD.filter(r => !pg.byRef[r]);
      if (miss.length) { report.onPage = seenOn(pg.comps); return refuse(miss.join(', ') + ' not on this page - open the Reg page (BIT15..BIT8 + INV_H) and run G19 again (onPage lists what G19 found here).'); }
      const devM = await devOf(MUX.lcsc, MUX.mpn), devF = await devOf(FF.lcsc, FF.mpn);
      if (!devM || !devF) return refuse((devM ? '' : MUX.mpn + ' (LCSC ' + MUX.lcsc + ') ') + (devF ? '' : FF.mpn + ' ') + 'not found in the EasyEDA library (see "searched").');
      // 1. trial parts far to the right: every pin G19 uses must carry a name that fits the '157 / '74 pinout
      const CHK = {
        M: { 1: /S|AB|SEL/, 2: /A|I0/, 3: /B|I1/, 4: /Y|Z/, 7: /Y|Z/, 9: /Y|Z/, 12: /Y|Z/, 8: /GND|VSS/, 15: /G|E|ST/, 16: /VCC|VDD/ },
        F: { 1: /CL|R/, 2: /D/, 3: /C|CP|CK/, 4: /PR|S/, 5: /Q/, 7: /GND|VSS/, 9: /Q/, 10: /PR|S/, 11: /C|CP|CK/, 12: /D/, 13: /CL|R/, 14: /VCC|VDD/ } };
      const tx = snap10(pg.maxX + 1500);
      report.pinsSeen = {}; const span = {};
      for (const [dev, chk, label, n] of [[devM, CHK.M, MUX.mpn, 16], [devF, CHK.F, FF.mpn, 14]]) {
        const t = await placeTop(dev, tx, snap10(pg.maxY));
        if (!t) return refuse(label + ' could not be placed.');
        report.pinsSeen[label] = t.ps.map(p => p.number + ':' + p.name);
        span[label] = t.ps.length ? Math.max(...t.ps.map(p => p.x)) - Math.min(...t.ps.map(p => p.x)) : 0;
        await del(pid(t.c));
        const bad = Object.entries(chk).filter(([num, re]) => { const p = t.ps.find(q => String(q.number) === num); if (!p) return true; const nm = norm(p.name); return /[A-Z]/.test(nm) && !re.test(nm); }).map(([num]) => num);
        if (t.ps.length !== n || bad.length) return refuse(label + ': ' + t.ps.length + ' pins, names that do not fit the standard pinout on pins ' + (bad.join(', ') || '-') + ' (see pinsSeen) - send this report to Claude.');
      }
      // 2. the old wiring: a wire touching a BIT15..BIT8 / INV_H pin goes, unless it also touches another part's pin
      const doomP = pg.allPins.filter(p => OLD.includes(p.ref)), liveP = pg.allPins.filter(p => !OLD.includes(p.ref));
      const on = (w, ps) => ps.filter(p => w.segs.some(s => onS(p.x, p.y, s)));
      const delW = [], kept = [];
      for (const w of pg.W) { if (!on(w, doomP).length) continue; const o = on(w, liveP); if (o.length) { kept.push((w.net || '(no name)') + ' also reaches ' + o.map(p => p.ref + '-' + p.number).join(', ')); continue; } delW.push(w); }
      // a wire that stays but tapped a deleted one (e.g. an LEDR anode wire off the Q stub) gets a short piece of the old net back
      const taps = [];
      for (const w of pg.W) { if (delW.includes(w)) continue;
        for (const d of delW) { const pt = w.pts.find(([x, y]) => d.segs.some(s => onS(x, y, s))); if (pt && d.net) { taps.push({ x: pt[0], y: pt[1], net: d.net, seg: d.segs.find(s => onS(pt[0], pt[1], s)) }); break; } } }
      const pDel = pg.comps.filter(c => /port|flag/i.test(String(SG(c, 'ComponentType') || ''))).filter(c => { const x = SG(c, 'X'), y = SG(c, 'Y'); if (typeof x !== 'number') return false;
        return doomP.some(p => Math.abs(p.x - x) < 0.6 && Math.abs(p.y - y) < 0.6) || delW.some(w => w.segs.some(s => onS(x, y, s))); }).map(pid);
      const colP = doomP.filter(p => p.ref !== 'INV_H');
      // the chips' right-hand stubs (110 long) end 10 short of where the old Q pins were: the LEDRn parts sit right of those
      const qX = Math.max(...colP.map(p => p.x)), topY = snap10(Math.max(...colP.map(p => p.y)));
      const xFor = label => snap10(qX - 120 - span[label] / 2);
      try { if (delW.length) await eda.sch_PrimitiveWire.delete(delW.map(w => w.id)); } catch (e) { return refuse('could not delete the old wires: ' + String((e && e.message) || e) + '.'); }
      if (pDel.length && !(await del(pDel))) report.problems.push('old ports not deleted - delete them by hand');
      if (!(await del(OLD.map(r => pid(pg.byRef[r]))))) report.problems.push('the old blocks BIT15..BIT8 / INV_H were not deleted - delete them by hand');
      report.deleted = { blocks: OLD.join(' '), wires: delW.length, ports: pDel.length };
      if (kept.length) { report.notDeleted = kept; report.problems.push(kept.length + ' wires touch other parts too and were left alone - see notDeleted'); }
      report.reconnected = [];
      for (const t of taps) {
        const [x1, y1, x2, y2] = t.seg; const far = Math.hypot(x1 - t.x, y1 - t.y) > Math.hypot(x2 - t.x, y2 - t.y) ? [x1, y1] : [x2, y2];
        const d = Math.hypot(far[0] - t.x, far[1] - t.y); if (d < 1) continue;
        const L = Math.min(20, d), ex = t.x + (far[0] - t.x) / d * L, ey = t.y + (far[1] - t.y) / d * L;
        let w = null; try { w = await eda.sch_PrimitiveWire.create([t.x, t.y, ex, ey], t.net); } catch (e) {}
        if (w) { report.wires++; report.reconnected.push(t.net + ' at ' + t.x + ',' + t.y); } else report.problems.push('could not reconnect ' + t.net + ' at ' + t.x + ',' + t.y + ' - label that wire ' + t.net + ' by hand');
      }
      // 3. the six chips, stacked down where the old column was (top to bottom U11, U12, U13..U16)
      const chips = {}; let y = topY;
      for (const [ref, dev, label] of [[NEW_M[0], devM, MUX.mpn], [NEW_M[1], devM, MUX.mpn]].concat(NEW_F.map(r => [r, devF, FF.mpn]))) {
        const t = await placeTop(dev, xFor(label), y);
        if (!t || !t.ps.length) { report.problems.push(ref + ' not placed'); continue; }
        await setRef(t.c, ref); chips[ref] = t.ps; report.placed++;
        y = snap10(Math.min(...t.ps.map(p => p.y)) - 250);
      }
      // 4. the connections
      const SEC = [[2, 3, 4], [5, 6, 7], [11, 10, 9], [14, 13, 12]];                        // '157 sections: A, B, Y
      const HALF = [{ D: 2, CLK: 3, CLR: 1, PRE: 4, Q: 5 }, { D: 12, CLK: 11, CLR: 13, PRE: 10, Q: 9 }];   // '74 halves
      const plan = {}; NEW_M.concat(NEW_F).forEach(r => { plan[r] = []; });
      const P = (ref, num, net, kind, port) => plan[ref].push({ num: String(num), net, kind: kind || 'sig', port: port || null });
      NEW_M.forEach((r, i) => { P(r, 1, 'D_ENH', 'sig', i ? null : 'IN'); P(r, 15, 'GND', 'Ground'); P(r, 8, 'GND', 'Ground'); P(r, 16, 'VCC', 'Power'); });
      NEW_F.forEach(r => { P(r, 7, 'GND', 'Ground'); P(r, 14, 'VCC', 'Power'); });
      for (let k = 0; k < 8; k++) {
        const n = k + 8, [a, b, yy] = SEC[k & 3], m = NEW_M[k >> 2], f = NEW_F[k >> 1], h = HALF[k & 1];
        P(m, a, 'D_ABUS' + HEX[n], 'sig', 'IN'); P(m, b, 'D_DBUS' + k, 'sig', 'IN'); P(m, yy, 'MD' + n);
        P(f, h.D, 'MD' + n); P(f, h.CLK, 'HOLD_H', 'sig', k ? null : 'IN'); P(f, h.CLR, 'VCC', 'Power'); P(f, h.PRE, 'VCC', 'Power'); P(f, h.Q, 'REG' + n, 'sig', 'OUT');
      }
      const after = await pageInfo();
      for (const r of Object.keys(chips)) await stubs(r, chips[r], plan[r], after.allPins);
      const sigs = [].concat(...Object.values(plan)).filter(i => i.kind === 'sig').map(i => i.net);
      report.check = { notReadBack: await readBack(sigs) };
      report.design = { U11_U12: 'CD74HC157E: S = D_ENH (0 = D_ABUS, 1 = D_DBUS), /G = GND, Y -> MD8..MD15', U13_U16: 'CD74HC74E: D = MDn, CLK = HOLD_H (rising edge), /CLR = /PRE = VCC, Q -> REG8..REG15', bits: 'U11 = bits 8-11, U12 = 12-15; U13 = 8,9  U14 = 10,11  U15 = 12,13  U16 = 14,15' };
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Bits 15-8 are now 2 x CD74HC157E + 4 x CD74HC74E; bits 7-0 stay DTL. Add a 100 nF cap per chip, then export the netlist and run check_netlist.py.';
      return report;
    }

    // ---- G20: Conns page. Six 2x8 logic analyser headers (C68234): odd pins = 8 signals (pin 1 = lowest bit), even pins = GND ----
    if (MODE === 'laheaders' || MODE === 'la7' || MODE === 'la8') {
      const LA8 = MODE === 'la8', LA7 = MODE === 'la7' || LA8;
      const HDR = 'C68234', HEX = '0123456789ABCDEF';
      const r8 = (pre, from) => Array.from({ length: 8 }, (_, i) => pre + (pre === 'D_ABUS' ? HEX[from + i] : String(from + i)));
      const GROUPS = [['LA1', r8('D_ABUS', 8)], ['LA2', r8('D_ABUS', 0)], ['LA3', r8('D_DBUS', 0)], ['LA4', r8('REG', 8)], ['LA5', r8('REG', 0)],
                      ['LA6', ['D_ENL', 'HOLD_L', 'D_ENH', 'HOLD_H', null, null, null, null]]];
      if (LA7) GROUPS.splice(0, GROUPS.length, LA8 ? ['LA8', r8('MD', 0)] : ['LA7', r8('MD', 8)]);           // G42: MD8..MD15 on the Reg page, like LA2
      const pg = await pageInfo();
      const notConns = (LA8 ? ['LA7', 'BIT0', 'BIT7'] : LA7 ? ['C11', 'C16', 'U11'] : ['U2', 'U3', 'U4']).filter(r => !pg.byRef[r]);
      if (notConns.length) report.onPage = seenOn(pg.comps);
      if (notConns.length) return refuse(notConns.join(', ') + ' not on this page - open the ' + (LA8 ? 'Reg page (after G42) and run G43' : LA7 ? 'Reg page and run G42' : 'Conns page and run G20') + ' again.');
      const there = GROUPS.map(g => g[0]).filter(r => pg.byRef[r]);
      if (there.length) return refuse(there.join(', ') + ' already on this page - ' + (LA8 ? 'G43' : LA7 ? 'G42' : 'G20') + ' has been run.');
      const dev = await devOf(HDR);
      if (!dev) return refuse('LCSC ' + HDR + ' (2x8 2.54 mm header) not found in the library.');
      let X = snap10(pg.maxX + 600), y = snap10(pg.maxY);
      if (LA8) {
        // 1) copy the user's MD0 stub on BIT0 (same shape, relative to the MD pin) to BIT1..BIT7 with nets MD1..MD7
        const mdPin = ref => pg.allPins.find(q => q.ref === ref && /^MD$/i.test(String(q.name || '')));
        const p0 = mdPin('BIT0');
        if (!p0) { report.pinsSeen = { BIT0: pg.allPins.filter(q => q.ref === 'BIT0').map(q => q.number + ':' + q.name) }; return refuse('BIT0 has no pin named MD (see pinsSeen) - update the DTL_2MUX_LATCH symbol on all instances first.'); }
        const w0 = pg.W.find(w => w.net === 'MD0' && w.pts.some(([x, y]) => Math.abs(x - p0.x) < 0.6 && Math.abs(y - p0.y) < 0.6))
                || pg.W.find(w => w.segs.some(sg => onS(p0.x, p0.y, sg)));
        if (!w0) return refuse('no wire found on BIT0 MD - draw the MD0 stub on BIT0 first.');
        if (w0.net !== 'MD0') report.problems.push('the wire on BIT0 MD carries net "' + w0.net + '", not MD0 - check BIT0');
        let rel = w0.pts.map(([x, y]) => [x - p0.x, y - p0.y]);
        if (Math.hypot(...rel[0]) > Math.hypot(...rel[rel.length - 1])) rel = rel.reverse();          // start at the pin
        report.stubShape = rel.map(q => q.join(',')).join(' -> ');
        report.mdStubs = [];
        for (let n = 1; n < 8; n++) {
          const ref = 'BIT' + n, p = mdPin(ref);
          if (!p) { report.problems.push(ref + ': no MD pin - update the block symbol on this instance'); continue; }
          const ch = pg.W.filter(w => w.segs.some(sg => onS(p.x, p.y, sg)) || w.pts.some(([x, y]) => Math.abs(x - p.x) < 0.6 && Math.abs(y - p.y) < 0.6));
          if (ch.length) { report.mdStubs.push(ref + ': already wired (' + ch.map(w => w.net || '?').join(',') + ') - left alone'); continue; }
          const fl = [].concat(...rel.map(([dx, dy]) => [p.x + dx, p.y + dy])), segs = segsOf(fl), ends = [[fl[0], fl[1]], [fl[fl.length - 2], fl[fl.length - 1]]];
          const hitPin = pg.allPins.filter(q => !(q.ref === ref && q.name === p.name) && segs.some(sg => onS(q.x, q.y, sg)));
          const hitW = pg.W.filter(w => ends.slice(1).some(([x, y]) => w.segs.some(sg => onS(x, y, sg))) || w.pts.some(([x, y]) => segs.some(sg => onS(x, y, sg))));
          if (hitPin.length || hitW.length) { report.problems.push(ref + ': the MD' + n + ' stub would touch ' + hitPin.map(q => q.ref + '-' + q.number).concat(hitW.map(w => 'wire ' + (w.net || '?'))).join(', ') + ' - not drawn, add it by hand'); continue; }
          let w = null; try { w = await eda.sch_PrimitiveWire.create(fl, 'MD' + n); } catch (e) {}
          if (w) { report.wires++; report.mdStubs.push(ref + ' MD' + n); } else report.problems.push(ref + ': MD' + n + ' wire failed');
        }
        // 2) LA8 under LA7: same column, 300 below LA7's lowest pin / wire / GND flag
        const la = pg.allPins.filter(q => q.ref === 'LA7'), lx1 = Math.min(...la.map(q => q.x)), lx2 = Math.max(...la.map(q => q.x)), lb = Math.min(...la.map(q => q.y));
        const under = pg.allPins.map(q => [q.x, q.y]).concat(...pg.W.map(w => w.pts)).filter(([x, yy]) => x >= lx1 - 200 && x <= lx2 + 200 && yy <= lb + 0.6 && yy >= lb - 300);
        X = snap10((lx1 + lx2) / 2); y = snap10(Math.min(lb, ...under.map(q => q[1])) - 60 - 300);   // 60 = GND flag body
        report.at = { x: X, topY: y, underLA7: true };
      } else if (LA7) {   // under the decoupling caps C11..C16 (right of the frame): header centred on the cap column, 300 below anything there
        const cp = pg.allPins.filter(q => /^C1[1-6]$/.test(q.ref)), cx1 = Math.min(...cp.map(q => q.x)), cx2 = Math.max(...cp.map(q => q.x));
        const near = pg.allPins.map(q => [q.x, q.y]).concat(...pg.W.map(w => w.pts)).filter(([x]) => x >= cx1 - 300 && x <= cx2 + 300);
        const capBot = Math.min(...cp.map(q => q.y)), below = near.filter(([, yy]) => yy <= capBot + 0.6 && yy >= capBot - 400);
        X = snap10((cx1 + cx2) / 2); y = snap10(Math.min(capBot, ...below.map(q => q[1])) - 300);
        report.at = { x: X, topY: y, capColumn: [cx1, cx2] };
      }
      const placed = [], sigs = [];
      for (const [ref, nets] of GROUPS) {
        const t = await placeTop(dev, X, y);
        if (!t) { report.problems.push(ref + ' not placed'); continue; }
        placed.push(t.c);
        const nums = t.ps.map(p => String(p.number));
        if (t.ps.length !== 16 || !Array.from({ length: 16 }, (_, i) => String(i + 1)).every(n => nums.includes(n))) {
          report.pinsSeen = { [HDR]: t.ps.map(p => p.number + ':' + p.name) };
          for (const c of placed) await del(pid(c));
          return refuse(HDR + ' does not have pins 1..16 (see pinsSeen) - the headers placed so far were removed again.');
        }
        await setRef(t.c, ref); report.placed++;
        const items = [];
        nets.forEach((n, i) => { if (n) { items.push({ num: String(2 * i + 1), net: n, kind: 'sig' }); sigs.push(n); } });
        // GND: all even pins. If they sit in one straight column on one side, one GND bus + one flag; otherwise a flag per pin
        const ev = t.ps.filter(p => +p.number % 2 === 0), cx = (Math.min(...t.ps.map(p => p.x)) + Math.max(...t.ps.map(p => p.x))) / 2;
        const oneCol = ev.every(p => Math.abs(p.x - ev[0].x) < 0.6) && t.ps.filter(p => +p.number % 2 === 1).every(p => Math.sign(p.x - cx) !== Math.sign(ev[0].x - cx));
        const live = (await pageInfo()).allPins;
        if (oneCol) {
          const ends = await stubs(ref, t.ps, ev.map(p => ({ num: String(p.number), net: 'GND', kind: 'gnd-bus' })), live, [40, 40]);
          const e = Object.values(ends);
          if (e.length === 8) {
            const ex = e[0][0], top = Math.max(...e.map(v => v[1])), bot = Math.min(...e.map(v => v[1]));
            let w = null; try { w = await eda.sch_PrimitiveWire.create([ex, top, ex, bot], 'GND'); } catch (e2) {}
            if (!w) { try { w = await eda.sch_PrimitiveWire.create([ex, top, ex, bot]); } catch (e2) {} }
            if (w) report.wires++; else report.problems.push(ref + ': GND bus wire failed');
            let f = null; try { f = await eda.sch_PrimitiveComponent.createNetFlag('Ground', 'GND', ex, bot, 0, false); } catch (e2) {}
            if (f) report.flags = (report.flags || 0) + 1; else report.problems.push(ref + ': GND flag not placed - add one at the bottom of the GND bus');
          }
        } else items.push(...ev.map(p => ({ num: String(p.number), net: 'GND', kind: 'Ground' })));
        await stubs(ref, t.ps, items, live);
        y = snap10(Math.min(...t.ps.map(p => p.y)) - 300);
      }
      report.check = { notReadBack: await readBack(sigs) };
      report.headers = GROUPS.map(([r, n]) => r + ': ' + n.map((s, i) => 'pin ' + (2 * i + 1) + ' ' + (s || 'spare')).join(', ') + '; even pins GND');
      if (LA8) { report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: MD1..MD7 stubs on BIT1..BIT7 and LA8 (MD0..MD7 on odd pins 1..15, even pins GND) under LA7. Export the netlist (MD0..MD7 each = BITn MD + LA8 pin), then Design > Update PCB.'; return report; }
      if (LA7) { report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: LA7 (MD8..MD15 on odd pins 1..15, even pins GND) placed under C16. Move it by hand if it is not where you want it, then Design > Update PCB.'; return report; }
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: LA1..LA6 placed right of the page. On the PCB, turn each header so its even (GND) row is the bottom row. Export the netlist.';
      return report;
    }

    // ---- G21: Conns page. G5-G10 LEDs and RG5-RG10 resistors: SMD (0603) -> through-hole, same spot, same wires ----
    //   LED: C99771 Everlight 204-10SURD/S530-A3-L, 3 mm red diffused.  Resistor: C119317 CCO MF1/4W 470R 1% axial (the DTL family).
    //   The new part is tried in every rotation / mirror; it is kept if its pins land on the old pins (LED: A on A, K on K, by
    //   NAME), or if it is shorter and lies along the old part (then one short wire bridges to the old pin). Otherwise the old
    //   part stays and is reported.
    if (MODE === 'thtswap') {
      const LED = 'C99771', RES = 'C119317';
      const REFS = ['G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'RG5', 'RG6', 'RG7', 'RG8', 'RG9', 'RG10'];
      const pg = await pageInfo();
      const here = REFS.filter(r => pg.byRef[r]);
      if (!here.length) report.onPage = seenOn(pg.comps);
      if (!here.length) return refuse('none of G5-G10 / RG5-RG10 on this page - open the Conns page and run G21 again.');
      const dLed = await devOf(LED), dRes = await devOf(RES);
      if (!dLed || !dRes) return refuse((dLed ? '' : 'LED ' + LED + ' ') + (dRes ? '' : 'resistor ' + RES + ' ') + 'not found in the library.');
      for (const ref of here) { const isLed = /^G/.test(ref); await swapTHT(pg.byRef[ref], ref, isLed, isLed ? dLed : dRes, isLed ? LED : RES); }
      if (report.kept.length) report.problems.push(report.kept.length + ' parts not changed - see "kept"');
      report.parts = { led: LED + ' Everlight 204-10SURD/S530-A3-L 3 mm red', resistor: RES + ' CCO MF1/4W 470R 1% axial' };
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.swapped.join(', ') + '. Export the netlist to confirm G5-G10 / RG5-RG10 are on the same nets.';
      return report;
    }

    // ---- G25: the last SMD parts -> through-hole, same spot, same wires (run on BOTH pages; each run swaps what is on its page) ----
    //   Reg:   LEDR0-15 -> C99771 3 mm red; RLED1-15 and R1 (LEDR0's resistor, renamed RLED0) -> C119317 470R axial.
    //   Conns: LEDF1-4 -> C99771; RLEDF1-4 -> C119317; R97-R102 (FRC1206P000 0R parts labelled 10K, MCP23017 A0/RESET pull-ups)
    //          -> C119347 10k axial; R106 (ESP_5V link, not fitted on board #2) -> a through-hole 0R link, found by part number.
    if (MODE === 'thtswap2') {
      const pg = await pageInfo();
      const plan = [];                                   // [ref, isLed, kind, newRef]
      for (let n = 0; n < 16; n++) plan.push(['LEDR' + n, true, 'led']);
      for (let n = 1; n < 16; n++) plan.push(['RLED' + n, false, 'r470']);
      if (pg.byRef['LEDR0'] && pg.byRef['R1'] && !pg.byRef['RLED0']) plan.push(['R1', false, 'r470', 'RLED0']);
      for (let n = 1; n <= 4; n++) { plan.push(['LEDF' + n, true, 'led']); plan.push(['RLEDF' + n, false, 'r470']); }
      for (let n = 97; n <= 102; n++) plan.push(['R' + n, false, 'r10k']);
      plan.push(['R106', false, 'r0']);
      const todo = plan.filter(p => pg.byRef[p[0]]);
      if (!todo.length) { report.onPage = seenOn(pg.comps); return refuse('none of LEDR/RLED/LEDF/RLEDF/R97-R102/R106 on this page - run G25 on the Reg page and on the Conns page.'); }
      const need = new Set(todo.map(p => p[2])), dev = {}, id = { led: 'C99771', r470: 'C119317', r10k: 'C119347' };
      for (const k of ['led', 'r470', 'r10k']) if (need.has(k)) { dev[k] = await devOf(id[k]); if (!dev[k]) report.problems.push(id[k] + ' not found in the library - its parts were left alone.'); }
      if (need.has('r0')) {                              // no LCSC number known for an axial 0R: try maker part numbers, report which matched
        for (const mpn of ['ZOR-25-B-52-0R', 'CFR-25JB-52-0R', 'MF1/4W-0Ω±5% T', 'MF1/4W-0R', '0R-1/4W']) {
          const d = await devOf(null, mpn); if (d) { dev.r0 = d; id.r0 = mpn; break; }
        }
        if (!dev.r0) report.problems.push('R106: no through-hole 0R link found in the library (tried ' + Object.keys(report.searched || {}).join(', ') + ') - R106 left as 1206. Pick one by hand, or leave it: it is not fitted.');
      }
      for (const [ref, isLed, kind, newRef] of todo) {
        if (!dev[kind]) continue;
        await swapTHT(pg.byRef[ref], ref, isLed, dev[kind], id[kind], newRef);
      }
      report.page = todo.map(p => p[0]).join(' ');
      if ((report.kept || []).length) report.problems.push(report.kept.length + ' parts not changed - see "kept"');
      report.parts = { led: 'C99771 3 mm red', r470: 'C119317 470R axial', r10k: 'C119347 10k axial', r0: dev.r0 ? id.r0 : '(none)' };
      report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.'
        : 'Done on this page: ' + (report.swapped || []).length + ' parts. Run G25 on the other page too, then export the netlist.';
      return report;
    }
  }

  // G16: PCB. Capture a hand-placed cell as a pattern: every selected component (or, with nothing selected, the six parts of
  // gate $BIT15/U1) relative to the cell's transistor Q1 - role (designator before the $), dx, dy, rotation, layer - plus the
  // tracks and vias inside the cell's box on the cell's nets. Changes nothing. The report is pasted to Claude, who builds it
  // in as the fixed pattern for the other 129 gates.
  if (MODE === 'pcbcapture') {
    const P = eda.pcb_PrimitiveComponent, num = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
    if (!P) { report.problems.push('this is not a PCB - open the PCB of DTL_REG16 and run G16 there. Nothing was changed.'); return report; }
    let all = []; try { all = (await P.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB parts: ' + String((e && e.message) || e)); return report; }
    // 1) what is selected (several API spellings tried); 2) else the parts of $BIT15/U1
    let selIds = [];
    for (const f of ['getAllSelectedPrimitives_PrimitiveId', 'getAllSelectedPrimitives']) {
      try { const s = eda.pcb_SelectControl && eda.pcb_SelectControl[f] ? await eda.pcb_SelectControl[f]() : null;
        if (Array.isArray(s) && s.length) { selIds = s.map(x => typeof x === 'string' ? x : SG(x, 'PrimitiveId')).filter(Boolean); report.selectedWith = f; break; } } catch (e) {}
    }
    const des = c => String(SG(c, 'Designator') || '');
    let cell = all.filter(c => selIds.includes(SG(c, 'PrimitiveId')));
    if (!cell.length) { cell = all.filter(c => /\$BIT15\/U1$/.test(des(c))); report.selectedWith = 'nothing selected - used the parts of $BIT15/U1'; }
    if (!cell.length) { report.problems.push('no parts selected and no $BIT15/U1 parts found. Select the parts of your cell and run G16 again.'); return report; }
    const ref = cell.find(c => /^Q\d*\$/.test(des(c))) || cell[0];
    const X0 = SG(ref, 'X'), Y0 = SG(ref, 'Y');
    report.reference = des(ref);
    report.sampleComponent = states(cell[0]);
    report.cell = cell.map(c => ({ des: des(c), role: des(c).split('$')[0], dx: num(SG(c, 'X') - X0), dy: num(SG(c, 'Y') - Y0), rot: SG(c, 'Rotation'), layer: SG(c, 'Layer') }));
    // the cell's box, from its pads (fallback: part origins) + 3 mm
    let pads = [];
    for (const c of cell) { try { const ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; for (const p of ps) pads.push({ x: SG(p, 'X'), y: SG(p, 'Y'), net: SG(p, 'Net') }); } catch (e) {} }
    const pts = pads.length ? pads : cell.map(c => ({ x: SG(c, 'X'), y: SG(c, 'Y') }));
    const M = 3 / 0.0254;                                                  // 3 mm in mil (EasyEDA PCB units are mil)
    const box = { x1: Math.min(...pts.map(p => p.x)) - M, x2: Math.max(...pts.map(p => p.x)) + M, y1: Math.min(...pts.map(p => p.y)) - M, y2: Math.max(...pts.map(p => p.y)) + M };
    const inBox = (x, y) => x >= box.x1 && x <= box.x2 && y >= box.y1 && y <= box.y2;
    report.pads = pads.length;
    const nets = new Set(pads.map(p => p.net).filter(Boolean));
    report.tracks = []; report.vias = [];
    for (const kind of ['pcb_PrimitiveLine', 'pcb_PrimitiveTrack']) {
      if (!eda[kind]) continue;
      let ls = []; try { ls = (await eda[kind].getAll()) || []; } catch (e) { continue; }
      if (ls[0] && !report.sampleTrack) report.sampleTrack = states(ls[0]);
      for (const l of ls) {
        const x1 = SG(l, 'StartX'), y1 = SG(l, 'StartY'), x2 = SG(l, 'EndX'), y2 = SG(l, 'EndY');
        if (typeof x1 !== 'number' || !(inBox(x1, y1) && inBox(x2, y2))) continue;
        const net = SG(l, 'Net');
        if (nets.size && net && !nets.has(net) && !/^(VCC|GND)$/i.test(net)) continue;
        report.tracks.push({ x1: num(x1 - X0), y1: num(y1 - Y0), x2: num(x2 - X0), y2: num(y2 - Y0), w: SG(l, 'LineWidth'), layer: SG(l, 'Layer'), net });
      }
      if (report.tracks.length) break;
    }
    if (eda.pcb_PrimitiveVia) { let vs = []; try { vs = (await eda.pcb_PrimitiveVia.getAll()) || []; } catch (e) {}
      for (const v of vs) { const x = SG(v, 'X'), y = SG(v, 'Y'); if (typeof x === 'number' && inBox(x, y)) report.vias.push({ dx: num(x - X0), dy: num(y - Y0), d: SG(v, 'Diameter'), hole: SG(v, 'HoleDiameter'), net: SG(v, 'Net') }); } }
    report.next = 'Nothing was changed. Copy this whole report and paste it to Claude - it becomes the fixed pattern for every DTL_NAND2 cell.';
    return report;
  }

  // G17: PCB, AFTER "Update PCB from schematic". Moves the controller parts into the arrangement captured on 11 Dec 2026
  // (patterns/controller_capture_2026-12-11.json), renamed to the schematic designators. U1 (ESP32) goes back to where U6
  // was (704, 482 mil, rot -180); every other part keeps its captured offset from it. Each move is read back and checked.
  if (MODE === 'pcbrestore') {
    const P = eda.pcb_PrimitiveComponent;
    if (!P) { report.problems.push('this is not a PCB - open the PCB and run G17 there. Nothing was changed.'); return report; }
    const REF = { x: 704, y: 482 };
    // [schematic designator, old designator, dx, dy, rotation]   (mil, relative to the ESP32)
    const MAP = [
      ['U1', 'U6', 0, 0, -180], ['CON1', 'CON2', 850, 300, -90], ['BUZ1', 'BUZ2', 3250, -214, 0], ['P4', 'P5', 3654, 6100, 180],
      ['H5', 'H1', -472, 316, 90], ['R106', 'R160', -497.342, -343.09, 180],
      // the six GPIO LEDs left to right, each with the resistor 65 mil to its right
      ['G5', 'G1', -360, 550, -90], ['G6', 'G3', -230.532, 550, -90], ['G7', 'G2', -101.064, 550, -90],
      ['G8', 'G11', 28.404, 550, -90], ['G9', 'G12', 157.872, 550, -90], ['G10', 'G4', 287.34, 550, -90],
      ['RG5', 'RG1', -295.054, 554.068, 90], ['RG6', 'RG11', -165.587, 554.068, 90], ['RG7', 'RG12', -36.119, 554.068, 90],
      ['RG8', 'RG3', 93.349, 554.068, 90], ['RG9', 'RG2', 222.817, 554.068, 90], ['RG10', 'RG4', 352.285, 554.068, 90],
    ];
    let all = []; try { all = (await P.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB parts: ' + String((e && e.message) || e)); return report; }
    const byRef = {}; for (const c of all) { const d = String(SG(c, 'Designator') || ''); if (d) (byRef[d] = byRef[d] || []).push(c); }
    if (!byRef.U1) { report.problems.push('U1 (ESP32) is not on this PCB - run Design > Update PCB from schematic first, then G17. Nothing was changed.'); return report; }
    const leftovers = MAP.map(m => m[1]).filter(d => byRef[d] && !MAP.some(m => m[0] === d));
    if (leftovers.length) report.problems.push('old parts still on the PCB (' + leftovers.join(', ') + ') - delete them; they are not moved');
    report.moved = []; report.notFound = []; report.notChecked = [];
    for (const [nu, old, dx, dy, rot] of MAP) {
      const cs = byRef[nu] || [];
      if (cs.length !== 1) { report.notFound.push(nu + (cs.length ? ' (' + cs.length + ' parts with that name)' : '') + ' [was ' + old + ']'); continue; }
      const c = cs[0], id = SG(c, 'PrimitiveId'), x = REF.x + dx, y = REF.y + dy;
      let ok = false;
      try { await P.modify(id, { x, y, rotation: rot }); ok = true; } catch (e) {}
      if (!ok) { try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(rot); await a.done(); ok = true; } catch (e) {} }
      if (!ok) { report.problems.push(nu + ': could not be moved'); continue; }
      let now = null; try { now = ((await P.getAll()) || []).find(q => SG(q, 'PrimitiveId') === id); } catch (e) {}
      const good = now && Math.abs(SG(now, 'X') - x) < 0.5 && Math.abs(SG(now, 'Y') - y) < 0.5 && ((SG(now, 'Rotation') - rot) % 360 + 360) % 360 === 0;
      if (good) report.moved.push(nu + ' (was ' + old + ')');
      else if (now) report.problems.push(nu + ': asked for ' + x + ', ' + y + ' rot ' + rot + ' but it is at ' + SG(now, 'X') + ', ' + SG(now, 'Y') + ' rot ' + SG(now, 'Rotation'));
      else report.notChecked.push(nu);
    }
    if (report.notFound.length) report.problems.push(report.notFound.length + ' parts not found - see notFound');
    report.notMoved = 'LED0-LED9 from the old PCB have no match in the schematic - not placed';
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.moved.length + ' controller parts placed as captured. Next: place one DTL gate and run G16.';
    return report;
  }

  // G18: PCB. Copies the hand-placed gate $BIT15/U1 (captured by G16, 11 Dec 2026) to all 130 DTL_NAND2 gates.
  //   one bit = one row of 8 cells in signal order U1 U2 U3 U4 U5/U1 U5/U2 U5/U3 U5/U4
  //   left column = bits 15..8 (BIT15 on the first row), right column = bits 7..0; INV_H / INV_L one row above each column.
  // The pitch comes from the template's real pad area + clearance, so cells cannot overlap. Anchored on BIT15/U1's Q1
  // where you put it; that gate is not moved.
  if (MODE === 'pcbcells') {
    const P = eda.pcb_PrimitiveComponent;
    if (!P) { report.problems.push('this is not a PCB - open the PCB and run G18 there. Nothing was changed.'); return report; }
    const GATES = ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4'];
    const ROW_DIR = -1, COL_GAP = 400;                                    // mil; ROW_DIR -1 = each bit row below the one before
    let all = []; try { all = (await P.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB parts: ' + String((e && e.message) || e)); return report; }
    const byDes = {}; for (const c of all) { const d = String(SG(c, 'Designator') || ''); if (d) (byDes[d] = byDes[d] || []).push(c); }
    const one = d => (byDes[d] && byDes[d].length === 1 ? byDes[d][0] : null);
    // template: BIT15/U1 while bits 15..8 were DTL; since they became HC chips (G19), BIT7/U1
    const TPL = one('Q1$BIT15/U1') ? '$BIT15/U1' : '$BIT7/U1', ONECOL = TPL === '$BIT7/U1';
    const q0 = one('Q1' + TPL);
    if (!q0) { report.problems.push('Q1$BIT15/U1 and Q1$BIT7/U1 not found - place the first gate (and run Update PCB) first. Nothing was changed.'); return report; }
    report.template = TPL;
    const X0 = SG(q0, 'X'), Y0 = SG(q0, 'Y');
    // the pattern is read LIVE from gate $BIT15/U1: tighten that gate by hand, run G18 again, every gate follows
    const CELL = {};
    for (const r of ['D1', 'D2', 'D3', 'R1', 'R2', 'Q1']) {
      const c = one(r + TPL);
      if (!c) { report.problems.push(r + TPL + ' not found - the template gate needs all 6 parts. Nothing was changed.'); return report; }
      CELL[r] = [SG(c, 'X') - X0, SG(c, 'Y') - Y0, SG(c, 'Rotation') || 0];
    }
    report.pattern = Object.fromEntries(Object.entries(CELL).map(([k, v]) => [k, v.map(n => Math.round(n * 100) / 100)]));
    // pitch from the template's pads
    const pads = [];
    for (const r of Object.keys(CELL)) { const c = one(r + TPL); if (!c) continue; try { for (const p of (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []) pads.push([SG(p, 'X'), SG(p, 'Y')]); } catch (e) {} }
    if (pads.length < 13) { report.problems.push('template pads not readable (' + pads.length + ' of 13). Nothing was changed.'); return report; }
    // gap between neighbouring cells = the cell's own column spacing (the smallest step between pad columns of different
    // parts, e.g. D1 -> D2), the same left-right and top-bottom: pad pitch stays even across cell edges
    const padsBy = [];
    for (const r of Object.keys(CELL)) { const c = one(r + TPL); try { for (const p of (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []) padsBy.push({ r, x: SG(p, 'X') }); } catch (e) {} }
    let GAP = Infinity;
    for (const a of padsBy) for (const b of padsBy) if (a.r !== b.r) { const d = Math.abs(a.x - b.x); if (d > 1 && d < GAP) GAP = d; }
    GAP = isFinite(GAP) ? Math.round(GAP / 25) * 25 || 100 : 100;
    GAP = Math.max(GAP, 100);   // never under 100 mil pad-to-pad between neighbouring cells: 63 mil (1.6 mm) pads at 50 mil would short (12 Dec)
    const PX = Math.round(Math.max(...pads.map(p => p[0])) - Math.min(...pads.map(p => p[0])) + GAP);
    const PY = Math.round(Math.max(...pads.map(p => p[1])) - Math.min(...pads.map(p => p[1])) + GAP);
    report.gapBetweenCells = GAP;
    const COLW = GATES.length * PX + COL_GAP;
    report.pitch = { cellX: PX, cellY: PY, columnStep: COLW, units: 'mil' };
    // where each gate's Q1 goes
    const spots = [];
    const C0 = ONECOL ? -1 : 0;                                            // one column (bits 7..0) when BIT7/U1 is the template
    for (let bit = ONECOL ? 7 : 15; bit >= 0; bit--) {
      const col = bit >= 8 ? 0 : 1, row = col === 0 ? 15 - bit : 7 - bit;
      GATES.forEach((g, k) => spots.push(['$BIT' + bit + '/' + g, X0 + (col + C0) * COLW + k * PX, Y0 + ROW_DIR * row * PY]));
    }
    if (!ONECOL) spots.push(['$INV_H', X0, Y0 - ROW_DIR * PY]);
    spots.push(['$INV_L', X0 + (1 + C0) * COLW, Y0 - ROW_DIR * PY]);
    report.missing = []; report.moved = 0;
    const want = [];
    for (const [suf, qx, qy] of spots) {
      if (suf === TPL) continue;                                   // the template stays where you put it
      for (const [role, [dx, dy, rot]] of Object.entries(CELL)) {
        const c = one(role + suf);
        if (!c) { report.missing.push(role + suf); continue; }
        const id = SG(c, 'PrimitiveId'), x = qx + dx, y = qy + dy;
        let ok = false;
        try { await P.modify(id, { x, y, rotation: rot }); ok = true; } catch (e) {}
        if (!ok) { try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(rot); await a.done(); ok = true; } catch (e) {} }
        if (ok) { report.moved++; want.push([id, role + suf, x, y, rot, role, qx, qy, c]); } else report.problems.push(role + suf + ': could not be moved');
      }
    }
    // pass 2 (12 Dec): footprints of the same name can come from different library copies with the origin somewhere
    // else - placing by origin then throws the pads far away. Line each part's pad 1 up with the template's pad 1.
    const padMap = ps => { const m = {}; (ps || []).forEach((p, i) => { const k = SG(p, 'PadNumber'); m[String(k == null || k === '' ? i : k)] = [SG(p, 'X'), SG(p, 'Y')]; }); return m; };
    const tplPads = {};
    for (const r of Object.keys(CELL)) { let m = {}; try { m = padMap(await P.getAllPinsByPrimitiveId(SG(one(r + TPL), 'PrimitiveId'))); } catch (e) {}
      tplPads[r] = Object.fromEntries(Object.entries(m).map(([k, [x, y]]) => [k, [x - X0, y - Y0]])); }
    report.padAligned = []; report.shapeDiffers = []; report.turned = [];
    const mv = async (id, c, x, y, r) => { try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
      try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
    const norm360 = r => { r = ((r % 360) + 360) % 360; return r > 180 ? r - 360 : r; };
    for (const w of want) {
      const [id, name, , , rot0, role, qx, qy, c] = w, tp = tplPads[role] || {}, keys = Object.keys(tp);
      if (!keys.length) continue;
      // try the template rotation first, then the other three: a footprint copy may be drawn turned
      let done = false;
      for (const dr of [0, 90, 180, 270]) {
        const rot = norm360(rot0 + dr);
        if (dr) { if (!(await mv(id, c, w[2], w[3], rot))) break; }
        let m = {}; try { m = padMap(await P.getAllPinsByPrimitiveId(id)); } catch (e) { break; }
        const k = tp['1'] && m['1'] ? '1' : keys.find(n => m[n]); if (!k) break;
        const sx = qx + tp[k][0] - m[k][0], sy = qy + tp[k][1] - m[k][1];
        const fits = keys.every(n => !m[n] || (Math.abs(m[n][0] + sx - qx - tp[n][0]) <= 5 && Math.abs(m[n][1] + sy - qy - tp[n][1]) <= 5));
        if (!fits) continue;
        if (Math.abs(sx) > 0.5 || Math.abs(sy) > 0.5) {
          if (!(await mv(id, c, w[2] + sx, w[3] + sy, rot))) { report.problems.push(name + ': pads could not be lined up'); done = true; break; }
          w[2] += sx; w[3] += sy; report.padAligned.push(name);
        }
        if (dr) { w[4] = rot; report.turned.push(name + ' +' + dr); }
        done = true; break;
      }
      if (!done) { await mv(id, c, w[2], w[3], rot0); w[4] = rot0; report.shapeDiffers.push(name); }
    }
    if (report.turned.length) report.turnedNote = report.turned.length + ' parts have a footprint copy drawn turned - rotated so their pads match the template, e.g. ' + report.turned.slice(0, 4).join(', ');
    report.turned = report.turned.length;
    if (report.padAligned.length) report.padAlignedNote = report.padAligned.length + ' parts have a footprint whose origin is not where the template\'s is - moved so pad 1 matches the template, e.g. ' + report.padAligned.slice(0, 4).join(', ');
    report.padAligned = report.padAligned.length;
    if (report.shapeDiffers.length) report.problems.push(report.shapeDiffers.length + ' parts have a different pad layout from the template (other footprint copy?), e.g. ' + report.shapeDiffers.slice(0, 4).join(', '));
    // one read-back for all
    let after = []; try { after = (await P.getAll()) || []; } catch (e) {}
    const now = {}; for (const c of after) now[SG(c, 'PrimitiveId')] = c;
    const off = want.filter(([id, , x, y, rot]) => { const c = now[id]; return !c || Math.abs(SG(c, 'X') - x) > 0.5 || Math.abs(SG(c, 'Y') - y) > 0.5 || ((SG(c, 'Rotation') - rot) % 360 + 360) % 360 !== 0; });
    if (off.length) report.problems.push(off.length + ' parts are not where they were sent, e.g. ' + off.slice(0, 3).map(w => w[1]).join(', '));
    if (report.missing.length) report.problems.push(report.missing.length + ' parts not found - see missing');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.moved + ' parts placed (' + (report.moved / 6) + ' gates) in your cell pattern, ' + PX + ' x ' + PY + ' mil per cell. Look it over and tell Claude the spacing / direction you want changed, if any.';
    return report;
  }

  // G26 (plan, changes nothing) / G27 (apply): PCB. Moves every DTL gate (parts with '$' in the designator, 6 per gate)
  // inside the board outline, right-aligned, clear of the mounting holes and P4, above the LED strip at the bottom.
  // 1) tries to shift the whole DTL block as it is (G18 layout kept), right edge on the board's right edge;
  // 2) else re-packs the gates on the G18 pitch: INV row on top, then one row of 8 per bit (BIT7 first), right-aligned,
  //    skipping cells that hit a hole / P4, widening the band leftwards only as far as needed.
  // Rotation and each gate's internal layout are kept. Tracks are not moved.
  // G28: PCB coordinate probe - changes nothing. The outline polygon and free pads came back in a different frame
  // from the parts (G26 report 12 Dec 2026): dump everything needed to find the offset.
  // G29: PCB. Hides the designator (refdes) text of every DTL part ('$' in the designator). Read back after.
  // ---------------- G41: show missing ref des of the non-DTL parts, centred on the part body, top silk ----------------
  if (MODE === 'pcbshowref') {
    const P = eda.pcb_PrimitiveComponent, A = eda.pcb_PrimitiveAttribute;
    if (!P || !A) { report.problems.push('this is not a PCB (or the attribute API is missing). Nothing was changed.'); return report; }
    let all = [], at = [];
    try { all = (await P.getAll()) || []; at = (await A.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB: ' + String((e && e.message) || e)); return report; }
    const byId = {}; for (const c of all) byId[SG(c, 'PrimitiveId')] = c;
    const isDes = a => /^designator$/i.test(String(SG(a, 'Key') || ''));
    const shown = a => SG(a, 'ValueVisible') !== false;
    const onSilk = a => [3, 4].includes(Number(SG(a, 'Layer')));
    const mine = at.filter(a => isDes(a) && byId[SG(a, 'ParentPrimitiveId')] && !String(SG(byId[SG(a, 'ParentPrimitiveId')], 'Designator') || '').includes('$'));
    // size of a normal visible ref des (median), so the new ones match the rest
    const ok = mine.filter(a => shown(a) && onSilk(a));
    const med = k => { const v = ok.map(a => Number(SG(a, k))).filter(n => n > 0).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
    const FS = med('FontSize') || 45, LW = med('LineWidth') || 6;
    report.style = { fontSize: FS, lineWidth: LW, from: ok.length + ' visible ref des' };
    const todo = mine.filter(a => !shown(a) || !onSilk(a) || !String(SG(a, 'Value') || '').trim());
    const withDes = new Set(mine.map(a => SG(a, 'ParentPrimitiveId')));
    report.noDesignatorText = all.filter(c => { const d = String(SG(c, 'Designator') || ''); return d && !d.includes('$') && !withDes.has(SG(c, 'PrimitiveId')); }).map(c => SG(c, 'Designator'));
    if (todo[0]) report.sampleBefore = states(todo[0]);
    report.fixed = []; report.failed = [];
    for (const a of todo) {
      const c = byId[SG(a, 'ParentPrimitiveId')], ref = String(SG(c, 'Designator') || '?');
      let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
      const xy = ps.map(p => [SG(p, 'X'), SG(p, 'Y')]).filter(q => typeof q[0] === 'number');
      let cx = SG(c, 'X'), cy = SG(c, 'Y'), rot = 0;
      if (xy.length) { const xs = xy.map(q => q[0]), ys = xy.map(q => q[1]);
        cx = (Math.min(...xs) + Math.max(...xs)) / 2; cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        rot = (Math.max(...ys) - Math.min(...ys)) > (Math.max(...xs) - Math.min(...xs)) ? 90 : 0; }
      const opt = { layer: 3, x: cx, y: cy, valueVisible: true, keyVisible: false, alignMode: 5, rotation: rot, fontSize: FS, lineWidth: LW, mirror: false };
      if (!String(SG(a, 'Value') || '').trim()) opt.value = ref;
      const id = SG(a, 'PrimitiveId'); let done = false;
      try { await A.modify(id, opt); done = true; } catch (e) {}
      if (!done) { try { const x = a.toAsync(); x.setState_Layer(3); x.setState_X(cx); x.setState_Y(cy); x.setState_ValueVisible(true); x.setState_KeyVisible(false);
        try { x.setState_AlignMode(5); x.setState_Rotation(rot); x.setState_FontSize(FS); x.setState_LineWidth(LW); x.setState_Mirror(false); } catch (e2) {}
        await x.done(); done = true; } catch (e) {} }
      if (done) report.fixed.push(ref + ' @ ' + Math.round(cx) + ',' + Math.round(cy) + (rot ? ' rot 90' : '')); else report.failed.push(ref);
    }
    let after = []; try { after = (await A.getAll()) || []; } catch (e) {}
    const still = after.filter(a => todo.some(t => SG(t, 'PrimitiveId') === SG(a, 'PrimitiveId')) && (!shown(a) || !onSilk(a)));
    if (still.length) { report.problems.push(still.length + ' ref des still hidden or off the silkscreen'); report.sampleStill = states(still[0]); }
    if (report.failed.length) report.problems.push(report.failed.length + ' not changed - see "failed"');
    if (report.noDesignatorText.length) report.problems.push(report.noDesignatorText.length + ' parts have no ref des text at all (see noDesignatorText) - send this report to Claude');
    else delete report.noDesignatorText;
    if (!todo.length && !report.problems.length) report.next = 'Nothing to do: every non-DTL ref des is already visible on silk. If one still looks missing, it may be under another part - send a screenshot.';
    else report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.fixed.length + ' ref des shown, centred on the part body (top silk). DTL ref des stay hidden. Undo: Ctrl+Z.';
    return report;
  }

  if (MODE === 'pcbhiderefdes') {
    const P = eda.pcb_PrimitiveComponent, A = eda.pcb_PrimitiveAttribute;
    if (!P || !A) { report.problems.push('this is not a PCB (or the attribute API is missing). Nothing was changed.'); return report; }
    let all = [], at = [];
    try { all = (await P.getAll()) || []; at = (await A.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB: ' + String((e && e.message) || e)); return report; }
    const dtl = new Set(all.filter(c => String(SG(c, 'Designator') || '').includes('$')).map(c => SG(c, 'PrimitiveId')));
    const isDes = a => /^designator$/i.test(String(SG(a, 'Key') || '')) && dtl.has(SG(a, 'ParentPrimitiveId'));
    const shown = a => SG(a, 'ValueVisible') !== false || SG(a, 'KeyVisible') === true;
    const todo = at.filter(a => isDes(a) && shown(a));
    report.dtlParts = dtl.size; report.designatorTexts = at.filter(isDes).length; report.hidden = 0;
    if (todo[0]) report.sampleBefore = states(todo[0]);
    for (const a of todo) { const id = SG(a, 'PrimitiveId'); let ok = false;
      try { await A.modify(id, { valueVisible: false, keyVisible: false }); ok = true; } catch (e) {}
      if (!ok) { try { const x = a.toAsync(); x.setState_ValueVisible(false); x.setState_KeyVisible(false); await x.done(); ok = true; } catch (e) {} }
      if (ok) report.hidden++; }
    let after = []; try { after = (await A.getAll()) || []; } catch (e) {}
    const still = after.filter(a => isDes(a) && shown(a));
    if (still.length) { report.problems.push(still.length + ' DTL designators are still visible'); report.sampleStill = states(still[0]); }
    if (!report.designatorTexts) report.problems.push('no Designator attributes found on the DTL parts - send this report to Claude');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: the designators of ' + report.designatorTexts + ' DTL parts are hidden (they stay in the netlist/BOM). Undo: Ctrl+Z.';
    return report;
  }

  if (MODE === 'pcbprobe') {
    const P = eda.pcb_PrimitiveComponent;
    if (!P) { report.problems.push('this is not a PCB. Nothing was changed.'); return report; }
    const J = v => { try { return JSON.stringify(v, (k, x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x)).slice(0, 600); } catch (e) { return String(v); } };
    const fnNames = o => { const s = new Set(); let p = o; while (p && p !== Object.prototype) { Object.getOwnPropertyNames(p).forEach(k => { try { if (typeof o[k] === 'function') s.add(k); } catch (e) {} }); p = Object.getPrototypeOf(p); } return [...s].sort(); };
    const BB = async id => { for (const o of [eda.pcb_Primitive, eda.pcb_Document]) { if (!o || !o.getPrimitivesBBox) continue; try { return J(await o.getPrimitivesBBox([id])); } catch (e) { return 'error ' + String((e && e.message) || e); } } return 'no getPrimitivesBBox'; };
    report.pcbDocumentFunctions = eda.pcb_Document ? fnNames(eda.pcb_Document) : 'none';
    for (const f of ['getCanvasOrigin', 'getCurrentCanvasOrigin']) if (eda.pcb_Document && eda.pcb_Document[f]) { try { report['doc_' + f] = J(await eda.pcb_Document[f]()); } catch (e) { report['doc_' + f] = 'error ' + String((e && e.message) || e); } }
    report.outline = [];
    if (eda.pcb_PrimitivePolyline) { let xs = []; try { xs = (await eda.pcb_PrimitivePolyline.getAll()) || []; } catch (e) {}
      for (const o of xs) { const L = SG(o, 'Layer'); if (!(L === 11 || /OUTLINE/i.test(String(L)))) continue;
        const pg = SG(o, 'Polygon'); let src = null; try { src = pg && pg.getSource ? pg.getSource() : pg; } catch (e) {}
        report.outline.push({ states: states(o), polygon: J(src), polygonFunctions: pg && typeof pg === 'object' ? fnNames(pg) : typeof pg, bbox: await BB(SG(o, 'PrimitiveId')) }); } }
    report.freePads = [];
    if (eda.pcb_PrimitivePad) { let ps = []; try { ps = (await eda.pcb_PrimitivePad.getAll()) || []; } catch (e) {}
      for (const p of ps.slice(0, 12)) report.freePads.push({ states: states(p), hole: J(SG(p, 'Hole')), pad: J(SG(p, 'Pad')), bbox: await BB(SG(p, 'PrimitiveId')) }); }
    let all = []; try { all = (await P.getAll()) || []; } catch (e) {}
    report.parts = [];
    for (const d of ['U1', 'P4', 'Q1$BIT7/U1', 'Q1$BIT0/U5/U4']) { const c = all.find(x => SG(x, 'Designator') === d); if (!c) { report.parts.push(d + ' not found'); continue; }
      let pads = []; try { pads = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
      report.parts.push({ des: d, states: states(c), pads: pads.slice(0, 3).map(p => [SG(p, 'PadNumber'), SG(p, 'X'), SG(p, 'Y'), J(SG(p, 'Hole'))]), bbox: await BB(SG(c, 'PrimitiveId')) }); }
    const xs = all.map(c => SG(c, 'X')).filter(v => typeof v === 'number'), ys = all.map(c => SG(c, 'Y')).filter(v => typeof v === 'number');
    report.allPartOrigins = { n: xs.length, x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
    report.next = 'Nothing was changed. Paste this whole report to Claude, plus: what the property panel shows for X/Y when you click one mounting hole and when you click U1.';
    return report;
  }

  // G36 / G37 (user, 12 Dec), canvas mil:
  //   G36: the ESP32 status LEDs G4-G21 + RG4-RG21 in one row in the box above the RLED row (x ~1000..2220, LED y -5300), in the
  //        order their anode traces leave U1 (walking round U1 towards the box: far pad column bottom-up, then near column top-down);
  //        each resistor stands over its LED's cathode, the end on the cathode net down.
  //   G37: LEDF1 1050,-6300  LEDF2 1250,-6300  LEDF3 1050,-6400  LEDF4 1250,-6400 (user typed 1259; 1250 keeps the grid); RLEDF1-4
  //        continue the RLED cordwood row to the left (same height, same 125 mil pitch), upper LED's resistor first in each column.
  if (MODE === 'pcbledg' || MODE === 'pcbledf') {
    const G = MODE === 'pcbledg' ? 'G36' : 'G37';
    const P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document;
    if (!P) { report.problems.push('this is not a PCB - open the PCB and run ' + G + ' there. Nothing was changed.'); return report; }
    const r1 = n => Math.round(n * 10) / 10, des = c => String(SG(c, 'Designator') || '');
    const toData = async (x, y) => { try { if (D && D.convertCanvasOriginToDataOrigin) { const q = await D.convertCanvasOriginToDataOrigin(x, y); if (q && typeof q.x === 'number') return [q.x, q.y]; } } catch (e) {} return [x, y]; };
    const all = (await P.getAll()) || [], byD = {}; for (const c of all) (byD[des(c)] = byD[des(c)] || []).push(c);
    const one = d => (byD[d] && byD[d].length === 1 ? byD[d][0] : null);
    const pmap = async c => { const m = {}; let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
      for (const p of ps) m[String(SG(p, 'PadNumber'))] = [SG(p, 'X'), SG(p, 'Y'), String(SG(p, 'Net') || '')]; return m; };
    const mv = async (c, x, y, r) => { const id = SG(c, 'PrimitiveId'); try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
      try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
    async function orient(c, test) { const x = SG(c, 'X'), y = SG(c, 'Y'); let best = null;
      for (const r of [0, 90, 180, -90]) { if (!(await mv(c, x, y, r))) return null; const m = await pmap(c); const sc = test(m); if (sc >= 0 && (!best || sc > best.sc)) best = { r, sc, m }; }
      if (best) await mv(c, x, y, best.r); return best ? Object.assign(best, { x, y }) : null; }
    // LED: origin to the (canvas) point, pads side by side, anode (pad 1) left. Returns its cathode pad (data coords + net) and pad top.
    const putLed = async (d, cx, cy) => { const L = one(d);
      const o = await orient(L, m => (m['1'] && m['2'] && Math.abs(m['1'][1] - m['2'][1]) < 1 && m['1'][0] < m['2'][0] ? 1 : -1));
      if (!o) { report.problems.push(d + ': no rotation puts its pads side by side, anode left - not moved'); return null; }
      const [X, Y] = await toData(cx, cy); if (!(await mv(L, X, Y, o.r))) { report.problems.push(d + ': could not be moved'); return null; }
      const ddx = X - o.x, ddy = Y - o.y; return { k: [o.m['2'][0] + ddx, o.m['2'][1] + ddy], kNet: o.m['2'][2], top: Math.max(o.m['1'][1], o.m['2'][1]) + ddy }; };
    // resistor: standing, its end on the LED's cathode net down at data point (X, Y)
    const putRes = async (d, kNet, X, Y) => { const R = one(d), rm = await pmap(R), low = Object.keys(rm).find(q => kNet && rm[q][2] === kNet) || '2', high = low === '1' ? '2' : '1';
      const o = await orient(R, m => (m[low] && m[high] && Math.abs(m[low][0] - m[high][0]) < 1 && m[low][1] < m[high][1] ? 1 : -1));
      if (!o) { report.problems.push(d + ': no rotation stands it up - not moved'); return false; }
      if (!(await mv(R, o.x + X - o.m[low][0], o.y + Y - o.m[low][1], o.r))) { report.problems.push(d + ': could not be moved'); return false; }
      return low; };
    report.placed = [];
    if (MODE === 'pcbledg') {
      const BX1 = 1000, BX2 = 2220, LEDY = -5300, RLIFT = 200, MAXP = 250;
      const leds = Object.keys(byD).filter(d => /^G\d+$/.test(d) && one(d) && one('R' + d));
      const odd = Object.keys(byD).filter(d => /^G\d+$/.test(d) && !leds.includes(d));
      if (odd.length) report.problems.push('left alone (not exactly one LED + one R' + odd[0] + '): ' + odd.join(', '));
      if (!leds.length) { report.problems.push('no G LEDs with RG resistors on the PCB. Nothing was changed.'); return report; }
      const u1 = one('U1'); if (!u1) { report.problems.push('U1 (ESP32) not found exactly once - cannot tell the order. Nothing was changed.'); return report; }
      const um = await pmap(u1), upads = Object.entries(um).filter(([, v]) => typeof v[0] === 'number');
      const xs = upads.map(([, v]) => v[0]), xmid = (Math.min(...xs) + Math.max(...xs)) / 2, [bx] = await toData((BX1 + BX2) / 2, LEDY);
      const nearRight = bx > xmid;                               // the pad column facing the box
      const info = []; for (const d of leds) { const lm = await pmap(one(d)), net = (lm['1'] || [])[2], hit = upads.find(([, v]) => net && v[2] === net);
        info.push({ d, net, pin: hit ? hit[0] : null, x: hit ? hit[1][0] : null, y: hit ? hit[1][1] : null }); }
      const near = q => (nearRight ? q.x > xmid : q.x < xmid);
      const key = q => (q.pin == null ? [2, 0] : near(q) ? [1, -q.y] : [0, q.y]);   // far column bottom-up, then near column top-down, unmatched last
      info.sort((a, b) => { const A = key(a), B = key(b); return A[0] - B[0] || A[1] - B[1]; });
      const unmatched = info.filter(q => q.pin == null).map(q => q.d); if (unmatched.length) report.problems.push('no U1 pad on the anode net of ' + unmatched.join(', ') + ' - put at the right end');
      const n = info.length, pitch = n > 1 ? Math.min(MAXP, (BX2 - BX1) / (n - 1)) : 0, x0 = (BX1 + BX2) / 2 - pitch * (n - 1) / 2;
      report.order = info.map(q => q.d + (q.pin ? ' (U1-' + q.pin + ' ' + q.net + ')' : '')).join(', ');
      report.row = n + ' LEDs left to right, pitch ' + r1(pitch) + ' mil, canvas x ' + r1(x0) + ' .. ' + r1(x0 + pitch * (n - 1)) + ', y ' + LEDY;
      if (pitch < 150 && n > 1) report.problems.push('LED pitch ' + r1(pitch) + ' mil: 3 mm LEDs (150 mil at the rim) touch.');
      for (let i = 0; i < n; i++) { const d = info[i].d, L = await putLed(d, x0 + i * pitch, LEDY); if (!L) continue;
        const low = await putRes('R' + d, L.kNet, L.k[0], L.top + RLIFT); if (low) report.placed.push(d + ' + R' + d); }
      report.next = report.problems.length ? 'Look it over; Ctrl+Z undoes it. Send this report to Claude.' : 'Done: ' + n + ' LEDs + resistors in ESP32 order (' + info.map(q => q.d).join(' ') + '). Ctrl+Z undoes it.';
      return report;
    }
    // G37
    const SPOT = { LEDF1: [1050, -6300], LEDF2: [1250, -6300], LEDF3: [1050, -6400], LEDF4: [1250, -6400] };
    const miss = Object.keys(SPOT).filter(d => !one(d) || !one('R' + d)); if (miss.length) { report.problems.push('not found exactly once (LED or its R): ' + miss.join(', ') + '. Nothing was changed.'); return report; }
    const L = {}; for (const [d, [x, y]] of Object.entries(SPOT)) { L[d] = await putLed(d, x, y); if (!L[d]) return report; }
    // the RLED row: same height, carry on left of its leftmost resistor at its pitch
    const rl = []; for (let i = 0; i < 16; i++) { const c = one('RLED' + i); if (!c) continue; const m = await pmap(c), v = Object.values(m); if (v.length === 2 && Math.abs(v[0][0] - v[1][0]) < 1) rl.push([v[0][0], Math.min(v[0][1], v[1][1])]); }
    const top = Math.max(...Object.values(L).map(q => q.top));
    let X0, Y0, PITCH = 125;
    if (rl.length >= 2) { const xs = rl.map(p => p[0]).sort((a, b) => a - b); PITCH = Math.round(Math.min(...xs.slice(1).map((x, i) => x - xs[i]).filter(v => v > 1)) || 125);
      X0 = xs[0] - PITCH; Y0 = rl[0][1]; report.cordwood = 'carries on the RLED row: y ' + r1(Y0) + ', pitch ' + PITCH + ', from x ' + r1(X0) + ' leftwards'; }
    else { X0 = Math.max(L.LEDF2.k[0], L.LEDF4.k[0]); Y0 = top + 200; report.cordwood = 'RLED row not found - own row 200 mil above the LEDs'; }
    let i = 0; for (const d of ['LEDF2', 'LEDF4', 'LEDF1', 'LEDF3']) { const low = await putRes('R' + d, L[d].kNet, X0 - PITCH * i++, Y0); if (low) report.placed.push(d + ' + R' + d + ' at x ' + r1(X0 - PITCH * (i - 1))); }
    report.problems.push('LEDF rows are 100 mil apart (like LEDR): 3 mm LEDs touch - say if you want a bigger gap');
    report.next = 'Done: LEDF1-4 on your spots, RLEDF1-4 continue the RLED row. Ctrl+Z undoes it.';
    return report;
  }
  // G35 (user, 12 Dec): re-base the PCB like the RegisterRC board - canvas origin = data origin, board outline top-left at
  // (-190, 476), 68.9 mil radius tooling hole (Multi-Layer fill = slot region) at 0,0. Every primitive moves by the same amount.
  if (MODE === 'pcbrebase') {
    const TX = -190, TY = 476, HOLE_R = 68.9;
    const P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document, MP = eda.pcb_MathPolygon;
    if (!P) { report.problems.push('this is not a PCB - open the PCB and run G35 there. Nothing was changed.'); return report; }
    const r1 = n => Math.round(n * 10) / 10, get = async k => { try { return (eda[k] && eda[k].getAll ? (await eda[k].getAll()) : null) || []; } catch (e) { return []; } };
    const srcOf = pg => { try { return pg && pg.getSource ? pg.getSource() : null; } catch (e) { return null; } };
    // outline: layer 11 polyline; 'R' gives the top-left corner directly, else the top-left of its points
    let ol = null; for (const o of await get('pcb_PrimitivePolyline')) { const L = SG(o, 'Layer'); if (L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L))) { ol = o; break; } }
    if (!ol) { report.problems.push('no board outline (layer 11 polyline) found. Nothing was changed.'); return report; }
    const osrc = srcOf(SG(ol, 'Polygon')); let x0, y0;
    if (Array.isArray(osrc) && osrc[0] === 'R') { x0 = Number(osrc[1]); y0 = Number(osrc[2]); }
    else { const nums = (osrc || []).filter(v => typeof v === 'number'); const xs = nums.filter((v, i) => i % 2 === 0), ys = nums.filter((v, i) => i % 2 === 1);
      if (!xs.length) { report.problems.push('could not read the outline shape. Nothing was changed.'); return report; } x0 = Math.min(...xs); y0 = Math.max(...ys); }
    const dx = TX - x0, dy = TY - y0;
    report.outlineWas = 'top-left ' + r1(x0) + ', ' + r1(y0); report.shiftMil = [r1(dx), r1(dy)];
    // shift a polygon source: R/CIRCLE keep size; L/ARC/CARC/C coordinate pairs; nested arrays = complex polygon rings
    const shiftSrc = src => { if (!Array.isArray(src)) return src; if (src.length && Array.isArray(src[0])) return src.map(shiftSrc);
      const out = src.slice(); let i = 0, mode = 'L';
      while (i < out.length) { const t = out[i];
        if (typeof t === 'string') { mode = t.toUpperCase(); i++;
          if (mode === 'R' || mode === 'CIRCLE') { out[i] += dx; out[i + 1] += dy; i += mode === 'R' ? 6 : 3; mode = 'L'; }
          continue; }
        if (mode === 'ARC' || mode === 'CARC') { out[i + 1] += dx; out[i + 2] += dy; i += 3; continue; }   // angle, x, y
        out[i] += dx; out[i + 1] += dy; i += 2; }
      return out; };
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('G35 re-base'); } catch (e) {}
    const moved = {}, failed = [], skipped = {};
    const tryMod = async (k, o, prop) => { const id = SG(o, 'PrimitiveId'); try { if (await eda[k].modify(id, prop)) { moved[k] = (moved[k] || 0) + 1; return true; } } catch (e) {}
      failed.push(k.replace('pcb_Primitive', '') + ' ' + id); return false; };
    // snapshot what may ride along with its component (pads, attributes)
    const snap = async k => (await get(k)).map(o => [SG(o, 'PrimitiveId'), SG(o, 'X'), SG(o, 'Y')]);
    const padsBefore = await snap('pcb_PrimitivePad'), attrBefore = await snap('pcb_PrimitiveAttribute');
    for (const c of await get('pcb_PrimitiveComponent')) await tryMod('pcb_PrimitiveComponent', c, { x: SG(c, 'X') + dx, y: SG(c, 'Y') + dy });
    for (const [k, before] of [['pcb_PrimitivePad', padsBefore], ['pcb_PrimitiveAttribute', attrBefore]]) {   // the ones that did not ride along
      const now = {}; for (const o of await get(k)) now[SG(o, 'PrimitiveId')] = o;
      for (const [id, x, y] of before) { const o = now[id]; if (!o || typeof x !== 'number' || typeof y !== 'number') continue;
        const X = SG(o, 'X'), Y = SG(o, 'Y'); if (Math.abs(X - x) < 0.5 && Math.abs(Y - y) < 0.5) await tryMod(k, o, { x: x + dx, y: y + dy }); } }
    for (const o of await get('pcb_PrimitiveLine')) await tryMod('pcb_PrimitiveLine', o, { startX: SG(o, 'StartX') + dx, startY: SG(o, 'StartY') + dy, endX: SG(o, 'EndX') + dx, endY: SG(o, 'EndY') + dy });
    for (const o of await get('pcb_PrimitiveArc')) await tryMod('pcb_PrimitiveArc', o, { startX: SG(o, 'StartX') + dx, startY: SG(o, 'StartY') + dy, endX: SG(o, 'EndX') + dx, endY: SG(o, 'EndY') + dy });
    for (const k of ['pcb_PrimitiveVia', 'pcb_PrimitiveString', 'pcb_PrimitiveImage']) for (const o of await get(k)) await tryMod(k, o, { x: SG(o, 'X') + dx, y: SG(o, 'Y') + dy });
    for (const o of await get('pcb_PrimitiveObject')) await tryMod('pcb_PrimitiveObject', o, { topLeftX: SG(o, 'TopLeftX') + dx, topLeftY: SG(o, 'TopLeftY') + dy });
    for (const o of await get('pcb_PrimitivePolyline')) { const sr = srcOf(SG(o, 'Polygon')); if (!sr) { failed.push('Polyline ' + SG(o, 'PrimitiveId') + ' (shape unreadable)'); continue; }
      await tryMod('pcb_PrimitivePolyline', o, { polygon: MP.createPolygon(shiftSrc(sr)) }); }
    for (const k of ['pcb_PrimitiveFill', 'pcb_PrimitiveRegion', 'pcb_PrimitivePour']) for (const o of await get(k)) {
      const sr = srcOf(SG(o, 'ComplexPolygon')) || srcOf(SG(o, 'Polygon')); if (!sr) { failed.push(k.replace('pcb_Primitive', '') + ' ' + SG(o, 'PrimitiveId') + ' (shape unreadable)'); continue; }
      await tryMod(k, o, { complexPolygon: MP.createComplexPolygon(shiftSrc(sr)) }); }
    const dims = await get('pcb_PrimitiveDimension'); if (dims.length) skipped.dimensions = dims.length + ' not moved - move or redraw them by hand';
    const poured = await get('pcb_PrimitivePoured'); if (poured.length) skipped.pouredCopper = 'rebuild the copper pours (Shift+B) after this';
    // canvas origin back on the data origin, so the property panel shows the same numbers as the API (and G34)
    try { report.canvasOriginWas = D && D.getCanvasOrigin ? await D.getCanvasOrigin() : null; if (D && D.setCanvasOrigin) report.canvasOriginReset = await D.setCanvasOrigin(0, 0); } catch (e) { report.problems.push('could not reset the canvas origin: ' + String((e && e.message) || e)); }
    // tooling hole: Multi-Layer fill (= slot region), circle r 68.9 at 0,0 - unless one is there already
    const have = (await get('pcb_PrimitiveFill')).some(o => { const L = SG(o, 'Layer'), sr = srcOf(SG(o, 'ComplexPolygon')) || srcOf(SG(o, 'Polygon'));
      return (L === 12 || String(L) === '12') && JSON.stringify(sr || '').includes('"CIRCLE",0,0'); });
    if (have) report.toolingHole = 'already there';
    else { let f = null; try { f = await eda.pcb_PrimitiveFill.create(12, MP.createPolygon(['CIRCLE', 0, 0, HOLE_R]), '', 0, 0, false); } catch (e) { report.problems.push('tooling hole not created: ' + String((e && e.message) || e)); }
      if (f) report.toolingHole = 'slot region, circle r ' + HOLE_R + ' mil at 0,0'; else if (!report.problems.some(p => /tooling/.test(p))) report.problems.push('tooling hole not created (EasyEDA returned nothing) - draw it by hand: Slot Region, Round, centre 0,0, radius 68.9 mil'); }
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z (or it is in the undo list as "G35 re-base")' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.moved = moved; if (Object.keys(skipped).length) report.skipped = skipped;
    if (failed.length) report.problems.push(failed.length + ' primitives could not be moved, e.g. ' + failed.slice(0, 6).join(', '));
    report.next = report.problems.length ? 'Send this report to Claude.' : 'Done: board outline top-left at -190, 476, tooling hole at 0,0, everything moved by ' + r1(dx) + ', ' + r1(dy) + ' mil. Check the outline in the property panel, then run G34 again for the LEDs.';
    return report;
  }
  if (MODE === 'pcbfitplan' || MODE === 'pcbfit' || MODE === 'pcbfitplan6' || MODE === 'pcbfit6' || MODE === 'pcbmcp' || MODE === 'pcbhc' || MODE === 'pcbled' || MODE === 'pcbspread' || MODE === 'pcbpower') {
    // G30 / G31 (12 Dec): 6 columns, gates flow in signal order (INV_L, BIT7 U1..U5/U4, BIT6 ...) left to right, top to bottom,
    // right-aligned; any cell that hits P4 / the LED area / a hole is skipped, so the top rows fill round the P4 corner.
    const FLOW = /6$/.test(MODE) ? 6 : 0;
    const P = eda.pcb_PrimitiveComponent, APPLY = MODE === 'pcbfit' || MODE === 'pcbfit6', G = FLOW ? (APPLY ? 'G31' : 'G30') : (APPLY ? 'G27' : 'G26');
    if (!P) { report.problems.push('this is not a PCB - open the PCB and run ' + G + ' there. Nothing was changed.'); return report; }
    const MIL = 1 / 0.0254;
    const P4_W = Math.round(30 * MIL), P4_H = Math.round(20 * MIL);    // P4 area kept free: board top-right corner, 30 mm across x 20 mm down
    const LED_W = Math.round(90 * MIL), LED_H = Math.round(20 * MIL);   // LED area kept free: board corner (0,0) to (90 mm, 20 mm)
    const EDGE = 100, PAD_M = 25, HOLE_MIN = 90, HOLE_CLR = 60, P4_CLR = 200, STEP = 25;   // mil
    const GATES = ['U1', 'U2', 'U3', 'U4', 'U5/U1', 'U5/U2', 'U5/U3', 'U5/U4'];
    const mm = n => Math.round(n * 0.0254 * 10) / 10, r1 = n => Math.round(n * 10) / 10;
    const des = c => String(SG(c, 'Designator') || '');
    const maxNum = v => { let m = 0; const w = o => { if (typeof o === 'number' && isFinite(o) && o < 2000) m = Math.max(m, o); else if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === 'object') Object.values(o).forEach(w); }; w(v); return m; };
    const bbox = pts => ({ x1: Math.min(...pts.map(p => p[0])), x2: Math.max(...pts.map(p => p[0])), y1: Math.min(...pts.map(p => p[1])), y2: Math.max(...pts.map(p => p[1])) });
    const grow = (b, m) => ({ x1: b.x1 - m, x2: b.x2 + m, y1: b.y1 - m, y2: b.y2 + m });
    const shift = (b, dx, dy) => ({ x1: b.x1 + dx, x2: b.x2 + dx, y1: b.y1 + dy, y2: b.y2 + dy });
    const overlap = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
    const boxMm = b => ({ x1: mm(b.x1), y1: mm(b.y1), x2: mm(b.x2), y2: mm(b.y2) });

    let all = []; try { all = (await P.getAll()) || []; } catch (e) { report.problems.push('could not read the PCB parts: ' + String((e && e.message) || e)); return report; }
    const padCache = {};
    const padsOf = async c => { const id = SG(c, 'PrimitiveId'); if (padCache[id]) return padCache[id]; let ps = [];
      try { ps = (await P.getAllPinsByPrimitiveId(id)) || []; } catch (e) {}
      return (padCache[id] = ps.map(p => ({ x: SG(p, 'X'), y: SG(p, 'Y'), net: SG(p, 'Net'), hole: maxNum(SG(p, 'Hole')), size: Math.max(maxNum(SG(p, 'Width')), maxNum(SG(p, 'Height')), maxNum(SG(p, 'Pad'))) })).filter(p => typeof p.x === 'number')); };

    // ---- board outline (layer 11): polyline / fill polygon, else lines + arcs (box only) ----
    const srcOf = v => { if (!v) return null; if (Array.isArray(v)) return Array.isArray(v[0]) ? v[0] : v;
      for (const f of ['getSource', 'getSourceArray', 'toSource']) if (typeof v[f] === 'function') { try { const s = v[f](); if (Array.isArray(s)) return Array.isArray(s[0]) ? s[0] : s; } catch (e) {} }
      for (const k of ['source', 'polygon', 'polygons']) if (Array.isArray(v[k])) return Array.isArray(v[k][0]) ? v[k][0] : v[k];
      return null; };
    const parsePoly = src => { const pts = []; if (!Array.isArray(src)) return pts; let i = 0; const n = () => Number(src[i++]);
      while (i < src.length) { const t = src[i];
        if (typeof t === 'string' && isNaN(Number(t))) { i++; const T = t.toUpperCase();
          if (T === 'ARC' || T === 'CARC') { n(); pts.push([n(), n()]); }
          else if (T === 'C') { n(); n(); n(); n(); pts.push([n(), n()]); }
          else if (T === 'R') { const x = n(), y = n(), w = n(), h = n(); n(); n(); pts.push([x, y], [x + w, y], [x + w, y - h], [x, y - h]); }   // top-left corner, height runs DOWN (G28 probe 12 Dec)
          else if (T === 'CIRCLE') { const cx = n(), cy = n(), r = n(); for (let k = 0; k < 16; k++) pts.push([cx + r * Math.cos(k * Math.PI / 8), cy + r * Math.sin(k * Math.PI / 8)]); }
          continue; }
        pts.push([n(), n()]); }
      return pts.filter(p => isFinite(p[0]) && isFinite(p[1])); };
    const isLayer = (L, num, re) => L === num || String(L) === String(num) || re.test(String(L));
    const outlines = [], holeShapes = [];
    for (const kind of ['pcb_PrimitivePolyline', 'pcb_PrimitiveFill', 'pcb_PrimitiveRegion']) {
      if (!eda[kind] || !eda[kind].getAll) continue;
      let xs = []; try { xs = (await eda[kind].getAll()) || []; } catch (e) { continue; }
      for (const o of xs) { const L = SG(o, 'Layer'), out = isLayer(L, 11, /OUTLINE/i), hole = isLayer(L, 47, /^HOLE/i);
        if (!out && !hole) continue;
        const pts = parsePoly(srcOf(SG(o, 'Polygon')) || srcOf(SG(o, 'ComplexPolygon')));
        if (pts.length >= 2) (out ? outlines : holeShapes).push({ from: kind, pts, id: SG(o, 'PrimitiveId'), lw: SG(o, 'LineWidth') || 0 });
        else report[out ? 'outlineUnread' : 'holeUnread'] = Object.assign(states(o), { polygon: JSON.stringify(SG(o, 'Polygon') || SG(o, 'ComplexPolygon') || null).slice(0, 300) }); }
    }
    if (!outlines.length) { const pts = [];
      for (const kind of ['pcb_PrimitiveLine', 'pcb_PrimitiveArc']) { if (!eda[kind] || !eda[kind].getAll) continue;
        let xs = []; try { xs = (await eda[kind].getAll()) || []; } catch (e) { continue; }
        for (const o of xs) if (isLayer(SG(o, 'Layer'), 11, /OUTLINE/i)) for (const [a, b] of [['StartX', 'StartY'], ['EndX', 'EndY']]) { const x = SG(o, a), y = SG(o, b); if (typeof x === 'number') pts.push([x, y]); } }
      if (pts.length >= 2) { const b = bbox(pts); outlines.push({ from: 'lines on the outline layer (box only)', boxOnly: true, pts: [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]] }); }
    }
    if (!outlines.length) { report.problems.push('no board outline found (layer 11, Board Outline). Draw it, or send this report to Claude. Nothing was changed.'); return report; }
    const area = o => { const b = bbox(o.pts); return (b.x2 - b.x1) * (b.y2 - b.y1); };
    const outline = outlines.sort((a, b) => area(b) - area(a))[0];
    // outline sources may be stored Y-down: take the sign that puts more part origins inside the board
    const origins = all.filter(c => !des(c).includes('$')).map(c => [SG(c, 'X'), SG(c, 'Y')]).filter(p => typeof p[0] === 'number');
    const count = pts => { const b = bbox(pts); return origins.filter(([x, y]) => x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2).length; };
    const neg = pts => pts.map(([x, y]) => [x, -y]);
    const FLIP = count(neg(outline.pts)) > count(outline.pts);
    const poly = FLIP ? neg(outline.pts) : outline.pts, B = bbox(poly);
    const BBF = eda.pcb_Primitive && eda.pcb_Primitive.getPrimitivesBBox ? eda.pcb_Primitive : (eda.pcb_Document && eda.pcb_Document.getPrimitivesBBox ? eda.pcb_Document : null);
    if (BBF && outline.id) { try { const a = await BBF.getPrimitivesBBox([outline.id]);
      if (a && typeof a.minX === 'number') { const h = outline.lw / 2, d = Math.max(Math.abs(a.minX + h - B.x1), Math.abs(a.maxX - h - B.x2), Math.abs(a.minY + h - B.y1), Math.abs(a.maxY - h - B.y2));
        report.apiBBox = { minX: a.minX, minY: a.minY, maxX: a.maxX, maxY: a.maxY, differsMil: r1(d) };
        if (d > 20) { report.problems.push('the outline read from its polygon differs from EasyEDA\'s own box by ' + r1(d) + ' mil. Nothing was changed - send this report to Claude.'); return report; } } } catch (e) {} }
    const nIn = count(poly), share = nIn / Math.max(1, origins.length);
    if (origins.length && share < 0.5) {
      if (!report.apiBBox) { report.problems.push('the board outline and the parts are not in the same coordinates: only ' + nIn + ' of ' + origins.length + ' non-DTL part origins fall inside the outline. Nothing was changed - run G28 and send its report to Claude.'); report.next = 'Nothing was changed. Run G28 (probe) and paste its report to Claude.'; return report; }
      const ins = all.filter(c => !des(c).includes('$') && (([x, y]) => x >= B.x1 && x <= B.x2 && y >= B.y1 && y <= B.y2)([SG(c, 'X'), SG(c, 'Y')])).map(des);
      report.note = 'outline confirmed by EasyEDA, but only ' + nIn + ' of ' + origins.length + ' non-DTL parts are on the board now (' + ins.join(', ') + '); the rest are outside it and are not obstacles';
    }
    report.board = { from: outline.from, points: poly.length, yFlipped: FLIP, widthMm: mm(B.x2 - B.x1), heightMm: mm(B.y2 - B.y1), boxMil: { x1: r1(B.x1), y1: r1(B.y1), x2: r1(B.x2), y2: r1(B.y2) }, partsInside: count(poly) + ' of ' + origins.length };
    const U = { x1: B.x1 + EDGE, x2: B.x2 - EDGE, y1: B.y1 + EDGE, y2: B.y2 - EDGE };
    const LEDBOX = { x1: B.x1 - 1, x2: B.x1 + LED_W, y1: B.y1 - 1, y2: B.y1 + LED_H };
    const P4BOX = { x1: B.x2 - P4_W, x2: B.x2 + 1, y1: B.y2 - P4_H, y2: B.y2 + 1 };
    report.usable = { note: 'board minus ' + EDGE + ' mil edge; LED area kept free: bottom-left corner to (' + mm(LED_W) + ' mm, ' + mm(LED_H) + ' mm); P4 area kept free: top-right corner, ' + mm(P4_W) + ' x ' + mm(P4_H) + ' mm', boxMil: { x1: r1(U.x1), y1: r1(U.y1), x2: r1(U.x2), y2: r1(U.y2) } };
    const inPoly = (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const polyOK = !outline.boxOnly && poly.length >= 3;

    // ---- obstacles: mounting holes (+ clearance), P4 ----
    const holes = [];
    const addHole = (x, y, d, from) => { if (typeof x !== 'number' || holes.some(h => Math.abs(h.x - x) < 5 && Math.abs(h.y - y) < 5)) return; holes.push({ x, y, r: d / 2 + HOLE_CLR, d, from }); };
    if (eda.pcb_PrimitivePad && eda.pcb_PrimitivePad.getAll) { let ps = []; try { ps = (await eda.pcb_PrimitivePad.getAll()) || []; } catch (e) {}
      for (const p of ps) { const h = maxNum(SG(p, 'Hole')); if (h >= HOLE_MIN) addHole(SG(p, 'X'), SG(p, 'Y'), Math.max(h, maxNum(SG(p, 'Width')), maxNum(SG(p, 'Height')), maxNum(SG(p, 'Pad'))), 'pad'); } }
    if (eda.pcb_PrimitiveVia && eda.pcb_PrimitiveVia.getAll) { let vs = []; try { vs = (await eda.pcb_PrimitiveVia.getAll()) || []; } catch (e) {}
      for (const v of vs) { const h = SG(v, 'HoleDiameter'); if (h >= HOLE_MIN) addHole(SG(v, 'X'), SG(v, 'Y'), Math.max(h, SG(v, 'Diameter') || 0), 'via'); } }
    for (const s of holeShapes) { const b = bbox(FLIP ? neg(s.pts) : s.pts); addHole((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, Math.max(b.x2 - b.x1, b.y2 - b.y1), 'hole layer'); }
    report.pcbClasses = Object.keys(eda).filter(k => /^pcb_Primitive/.test(k));
    for (const kind of report.pcbClasses) {
      if (/Component|Pad$|Via|Polyline|Fill|Region|Line$|Arc|Text|String|Image|Pour|Dimension/.test(kind) || !eda[kind].getAll) continue;
      let xs = []; try { xs = (await eda[kind].getAll()) || []; } catch (e) { continue; }
      if (xs.length) report['seen_' + kind] = xs.length + ' items, e.g. ' + JSON.stringify(states(xs[0])).slice(0, 300);
      for (const o of xs) { const L = SG(o, 'Layer'); if (!/Hole/i.test(kind) && !isLayer(L, 47, /^HOLE/i)) continue;
        let x = SG(o, 'X'), y = SG(o, 'Y'), d = Math.max(maxNum(SG(o, 'Diameter')), maxNum(SG(o, 'HoleDiameter')), maxNum(SG(o, 'Hole')), maxNum(SG(o, 'Width')));
        if (BBF) { try { const a = await BBF.getPrimitivesBBox([SG(o, 'PrimitiveId')]); if (a && typeof a.minX === 'number') { x = (a.minX + a.maxX) / 2; y = (a.minY + a.maxY) / 2; d = Math.max(a.maxX - a.minX, a.maxY - a.minY); } } catch (e) {} }
        if (typeof x === 'number' && d > 0) addHole(x, y, d, kind); } }
    const nonDtl = all.filter(c => !des(c).includes('$'));
    for (const c of nonDtl) {
      const d = des(c), fp = JSON.stringify(SG(c, 'Footprint') || '') + ' ' + String(SG(c, 'Name') || '');
      const named = /MOUNT|HOLE|^MH\d*$/i.test(d) || /MOUNT|HOLE/i.test(fp);
      const ps = await padsOf(c);
      for (const p of ps) if (p.hole >= HOLE_MIN || named) addHole(p.x, p.y, Math.max(p.hole, p.size, named ? 3.2 * MIL : 0), d + ' pad');
      if (named && !ps.length) addHole(SG(c, 'X'), SG(c, 'Y'), 6 * MIL, d + ' (no pads read: 6 mm assumed)');
    }
    const offBoard = holes.filter(h => h.x < B.x1 || h.x > B.x2 || h.y < B.y1 || h.y > B.y2);
    if (offBoard.length) { report.holesOffBoardIgnored = offBoard.map(h => [Math.round(h.x), Math.round(h.y), mm(h.d) + ' mm', h.from]); for (const h of offBoard) holes.splice(holes.indexOf(h), 1); }
    report.holes = holes.map(h => ({ x: r1(h.x), y: r1(h.y), dMm: mm(h.d), keepOutMm: mm(2 * h.r), from: h.from }));
    if (!holes.length) report.warning = 'no mounting holes on the board yet - none kept clear. Add them later where the gates leave room, or tell Claude where they go.';
    const p4c = nonDtl.filter(c => des(c) === 'P4');
    let P4 = null;
    if (p4c.length === 1) { const ps = await padsOf(p4c[0]); P4 = grow(ps.length ? bbox(ps.map(p => [p.x, p.y])) : bbox([[SG(p4c[0], 'X'), SG(p4c[0], 'Y')]]), ps.length ? P4_CLR : 300); report.p4KeepOutMil = { x1: r1(P4.x1), y1: r1(P4.y1), x2: r1(P4.x2), y2: r1(P4.y2) }; }
    else report.problems.push('P4 not found (' + p4c.length + ' parts named P4) - it is not kept clear');
    if (P4 && !(P4.x1 + P4_CLR >= P4BOX.x1 && P4.y1 + P4_CLR >= P4BOX.y1)) report.p4Note = 'P4 is not fully inside the top-right P4 area - both are kept clear';
    const hitsHole = b => holes.some(h => { const cx = Math.min(Math.max(h.x, b.x1), b.x2), cy = Math.min(Math.max(h.y, b.y1), b.y2); return (cx - h.x) ** 2 + (cy - h.y) ** 2 < h.r * h.r; });
    const inBoard = b => { if (b.x1 < U.x1 || b.x2 > U.x2 || b.y1 < U.y1 || b.y2 > U.y2) return false;
      if (!polyOK) return true; const e = grow(b, EDGE - 1);
      if (![[e.x1, e.y1], [e.x2, e.y1], [e.x2, e.y2], [e.x1, e.y2]].every(([x, y]) => inPoly(x, y))) return false;
      return !poly.some(([x, y]) => x > e.x1 && x < e.x2 && y > e.y1 && y < e.y2); };
    const free = b => inBoard(b) && !hitsHole(b) && !overlap(b, LEDBOX) && !overlap(b, P4BOX) && !(P4 && overlap(b, P4));

    if (MODE === 'pcbled') {
      // user, 12 Dec: LEDR0-15 in a rectangle given by its corners (property-panel coordinates), RLED0-15 standing (north-south) in one
      // cordwood row above them. LEDR0 3300,-6400  LEDR7 1550,-6400  LEDR8 3300,-6300  LEDR15 1550,-6300; the rest evenly between.
      const CORNER = { LEDR0: [3300, -6400], LEDR7: [1550, -6400], LEDR8: [3300, -6300], LEDR15: [1550, -6300] };
      const RPITCH = 125, RLIFT = 200;                           // mil: resistor-to-resistor, top LED row pads to resistor pad 1
      report.problems = report.problems.filter(p => !/^P4 not found/.test(p));   // P4 is not in the LED area's way
      const byD = {}; for (const c of all) (byD[des(c)] = byD[des(c)] || []).push(c);
      const LEDS = [], RES = []; for (let i = 0; i < 16; i++) { LEDS.push('LEDR' + i); RES.push('RLED' + i); }
      const miss = LEDS.concat(RES).filter(d => !byD[d] || byD[d].length !== 1);
      if (miss.length) { report.problems.push('not found exactly once on the PCB: ' + miss.join(', ') + '. Nothing was changed.'); return report; }
      // the panel's frame: the one that puts all four corners in the LED area (the API frame is Y up)
      const FR = [['as given', (x, y) => [x, y]], ['Y negated', (x, y) => [x, -y]],
                  ['origin at the board top-left corner', (x, y) => [x + B.x1, y + B.y2]], ['origin at the board top-left, Y down', (x, y) => [x + B.x1, B.y2 - y]],
                  ['origin at the board bottom-left corner', (x, y) => [x + B.x1, y + B.y1]]];
      const inLed = ([x, y]) => x >= LEDBOX.x1 - 200 && x <= LEDBOX.x2 + 200 && y >= LEDBOX.y1 - 200 && y <= LEDBOX.y2 + 200;
      const fr = FR.find(([, f]) => Object.values(CORNER).every(([x, y]) => inLed(f(x, y))));
      if (!fr) { report.problems.push('none of the frames I know puts your corners in the LED area (' + JSON.stringify(LEDBOX) + '). Select LEDR0 and tell Claude the X/Y the property panel shows. Nothing was changed.'); return report; }
      report.frame = fr[0]; const F = fr[1];
      const pmap = async c => { const m = {}; let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
        for (const p of ps) m[String(SG(p, 'PadNumber'))] = [SG(p, 'X'), SG(p, 'Y')]; return m; };
      const mv = async (c, x, y, r) => { const id = SG(c, 'PrimitiveId'); try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
        try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
      async function orient(c, test) { const x = SG(c, 'X'), y = SG(c, 'Y'); let best = null;
        for (const r of [0, 90, 180, -90]) { if (!(await mv(c, x, y, r))) return null; const m = await pmap(c); const sc = test(m); if (sc >= 0 && (!best || sc > best.sc)) best = { r, sc, m }; }
        if (best) await mv(c, x, y, best.r); return best ? Object.assign(best, { x, y }) : null; }
      const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const want = {}; for (let i = 0; i < 8; i++) { want['LEDR' + i] = F(...lerp(CORNER.LEDR0, CORNER.LEDR7, i / 7)); want['LEDR' + (i + 8)] = F(...lerp(CORNER.LEDR8, CORNER.LEDR15, i / 7)); }
      // LEDs: pads in a horizontal line, pad 1 (anode, REG net) on the left; part origin on the given point
      const K = {}, padsAt = []; report.placed = [];
      for (const d of LEDS) { const c = byD[d][0];
        const o = await orient(c, m => (m['1'] && m['2'] && Math.abs(m['1'][1] - m['2'][1]) < 1 && m['1'][0] < m['2'][0] ? 1 : -1));
        if (!o) { report.problems.push(d + ': no rotation puts its pads side by side, anode left - not moved'); continue; }
        const [X, Y] = want[d]; if (!(await mv(c, X, Y, o.r))) { report.problems.push(d + ': could not be moved'); continue; }
        const dx = X - o.x, dy = Y - o.y; K[d] = [o.m['2'][0] + dx, o.m['2'][1] + dy]; padsAt.push([o.m['1'][0] + dx, o.m['1'][1] + dy], K[d]); }
      if (Object.keys(K).length < 16) return report;
      // resistors: one row above the upper LED row; RLEDn+8 over its LED's cathode, RLEDn one pitch left of it; pad 1 (to the cathode) at the bottom
      const upper = want.LEDR8[1] > want.LEDR0[1] ? 8 : 0, lower = 8 - upper;
      const topY = Math.max(...padsAt.map(p => p[1])), rowY = topY + RLIFT; let rTop = rowY;
      for (let i = 0; i < 8; i++) for (const [n, off] of [[i + upper, 0], [i + lower, -RPITCH]]) {
        const d = 'RLED' + n, c = byD[d][0], kx = K['LEDR' + (i + upper)][0];
        const o = await orient(c, m => (m['1'] && m['2'] && Math.abs(m['1'][0] - m['2'][0]) < 1 && m['1'][1] < m['2'][1] ? 1 : -1));
        if (!o) { report.problems.push(d + ': no rotation stands it up with pad 1 at the bottom - not moved'); continue; }
        const X = kx + off, Y = rowY; if (!(await mv(c, o.x + X - o.m['1'][0], o.y + Y - o.m['1'][1], o.r))) report.problems.push(d + ': could not be moved');
        else { report.placed.push(d + ' pad 1 at ' + r1(X) + ', ' + r1(Y)); rTop = Math.max(rTop, Y + Math.abs(o.m['2'][1] - o.m['1'][1])); } }
      // checks
      const lx = LEDS.map(d => want[d][0]), dxs = [...new Set(lx.map(r1))].sort((a, b) => a - b), rowGap = Math.abs(want.LEDR8[1] - want.LEDR0[1]);
      report.leds = 'LEDR0..7 and LEDR8..15 at x ' + r1(Math.max(...lx)) + ' .. ' + r1(Math.min(...lx)) + ' every ' + r1(Math.abs(want.LEDR1[0] - want.LEDR0[0])) + ' mil, rows ' + r1(want.LEDR0[1]) + ' and ' + r1(want.LEDR8[1]) + ' (API mil)';
      if (rowGap < 150) report.problems.push('the two LED rows are only ' + r1(rowGap) + ' mil apart: a 3 mm LED is 118 mil across (150 mil at the rim), so LEDs in the two rows touch. Placed as asked - tell Claude a bigger row gap or a stagger if you want it changed.');
      if (rTop > LEDBOX.y2) report.notes = 'the resistor row reaches y ' + r1(rTop) + ', ' + mm(rTop - LEDBOX.y2) + ' mm above the top of the LED area';
      for (const k of Object.keys(report)) if (/^(pcbClasses|seen_|holesOffBoardIgnored|holes$|dtlFootprints|apiBBox|note$|usable|board|warning|p4KeepOutMil|templateGate|gates|parts|dtlNowMil|pitchMil)/.test(k)) delete report[k];
      report.next = report.problems.length ? 'Look it over; Ctrl+Z undoes it. Send this report to Claude.' : 'Done: LEDR0-15 in two rows, RLED0-15 standing in one row above them. Check LEDR0 shows 3300, -6400 in the property panel. Ctrl+Z undoes it.';
      return report;
    }
    // ---- DTL gates: one block per '$suffix', box = its pads + PAD_M, anchor = its Q1 ----
    const blocks = {};
    for (const c of all) { const d = des(c), k = d.indexOf('$'); if (k < 0) continue; const s = d.slice(k); (blocks[s] = blocks[s] || { suf: s, parts: [] }).parts.push(c); }
    const sufs = Object.keys(blocks);
    if (!sufs.length) { report.problems.push('no DTL parts (designators with $) on this PCB. Nothing was changed.'); return report; }
    for (const s of sufs) { const b = blocks[s], pts = [];
      for (const c of b.parts) { const ps = await padsOf(c); if (ps.length) ps.forEach(p => pts.push([p.x, p.y])); else pts.push([SG(c, 'X'), SG(c, 'Y')]); }
      b.box = grow(bbox(pts), PAD_M);
      const q = b.parts.find(c => /^Q/i.test(des(c))) || b.parts[0]; b.ax = SG(q, 'X'); b.ay = SG(q, 'Y');
      b.rel = shift(b.box, -b.ax, -b.ay); }
    // footprint per DTL role (did the upright footprints reach every gate?) and gates not in the template layout
    report.dtlFootprints = {};
    if (eda.pcb_PrimitiveAttribute && eda.pcb_PrimitiveAttribute.getAll) { let at = []; try { at = (await eda.pcb_PrimitiveAttribute.getAll()) || []; } catch (e) {}
      const fp = {}; for (const a of at) if (SG(a, 'Key') === 'Footprint') fp[SG(a, 'ParentPrimitiveId')] = String(SG(a, 'Value') || '').toUpperCase();   // other capitals = same footprint
      for (const s of sufs) for (const c of blocks[s].parts) { const role = des(c).split('$')[0], f = fp[SG(c, 'PrimitiveId')] || '?';
        const m = (report.dtlFootprints[role] = report.dtlFootprints[role] || {}); m[f] = (m[f] || 0) + 1; } }
    const mixed = Object.entries(report.dtlFootprints).filter(([, m]) => Object.keys(m).length > 1).map(([r]) => r);
    if (mixed.length) { report.oddFootprints = {};
      const fpOf = {}; if (eda.pcb_PrimitiveAttribute) { let at = []; try { at = (await eda.pcb_PrimitiveAttribute.getAll()) || []; } catch (e) {} for (const a of at) if (SG(a, 'Key') === 'Footprint') fpOf[SG(a, 'ParentPrimitiveId')] = String(SG(a, 'Value') || '').toUpperCase(); }
      for (const role of mixed) { const m = report.dtlFootprints[role], main = Object.keys(m).sort((a, b) => m[b] - m[a])[0];
        report.oddFootprints[role] = sufs.flatMap(s => blocks[s].parts.filter(c => des(c).split('$')[0] === role && fpOf[SG(c, 'PrimitiveId')] !== main).map(c => s + ': ' + fpOf[SG(c, 'PrimitiveId')])).slice(0, 20); } }
    const tpl = blocks['$BIT7/U1'] || blocks[sufs[0]], tw = tpl.box.x2 - tpl.box.x1, th = tpl.box.y2 - tpl.box.y1;
    report.templateGate = { gate: tpl.suf, sizeMil: [r1(tw), r1(th)] };
    const spread = sufs.filter(s => { const b = blocks[s].box; return b.x2 - b.x1 > tw * 1.3 + 50 || b.y2 - b.y1 > th * 1.3 + 50; });
    if (mixed.length || spread.length) {
      if (mixed.length) report.problems.push('the DTL parts do not all have the same footprint (' + mixed.join(', ') + ') - see dtlFootprints. Change the footprint in the DTL_NAND2 sheet and run Update PCB again.');
      if (spread.length) { report.spreadGates = spread.slice(0, 10).map(s => s + ' ' + r1(blocks[s].box.x2 - blocks[s].box.x1) + ' x ' + r1(blocks[s].box.y2 - blocks[s].box.y1) + ' mil');
        report.problems.push(spread.length + ' of ' + sufs.length + ' gates are not in the ' + tpl.suf + ' layout (' + r1(tw) + ' x ' + r1(th) + ' mil) - see spreadGates. Run G18 first.'); }
      report.next = 'Nothing was changed. Fix the above, then run G26 again.'; return report;
    }
    const union = bs => bs.reduce((u, b) => ({ x1: Math.min(u.x1, b.x1), x2: Math.max(u.x2, b.x2), y1: Math.min(u.y1, b.y1), y2: Math.max(u.y2, b.y2) }));
    const cluster = union(sufs.map(s => blocks[s].box));
    report.gates = sufs.length; report.parts = sufs.reduce((n, s) => n + blocks[s].parts.length, 0);
    report.dtlNowMil = { x1: r1(cluster.x1), y1: r1(cluster.y1), x2: r1(cluster.x2), y2: r1(cluster.y2), widthMm: mm(cluster.x2 - cluster.x1), heightMm: mm(cluster.y2 - cluster.y1) };
    const relU = union(sufs.map(s => blocks[s].rel)), CW = relU.x2 - relU.x1, CH = relU.y2 - relU.y1;
    const pitch = (a, b, k) => (blocks[a] && blocks[b] ? Math.abs(blocks[b][k] - blocks[a][k]) : 0);
    // cell pitch: the gate's pad box + 100 mil pad-to-pad (as G18), or the spacing in use if larger (BIT7 U1->U2 always share a row)
    const PX = Math.max(CW + 50, pitch('$BIT7/U1', '$BIT7/U2', 'ax')), PY = FLOW ? CH + 50 : Math.max(CH + 50, pitch('$BIT7/U1', '$BIT6/U1', 'ay'));
    report.pitchMil = { x: r1(PX), y: r1(PY) };

    // G38 (user, 12 Dec): 1) the left column (U2, U3 modules, 74HC block, U4 module) at least 200 mil (pads) from the board edge:
    //   all moved down together until the top clears, any block too near the left edge moved right on its own.
    //   2) the DTL gates spread over the free area right of it: 300 mil from the left column, 200 from the right / top edges,
    //   down to 300 mil above the LED resistor row; 6 columns, flow order as G31, rows as far apart as fits.
    //   P4 (and its corner), OLED1 (user: ignore it) and the tooling hole are not moved.
    if (MODE === 'pcbspread' || MODE === 'pcbpower') {
      const M = 200, GAPL = 300, GAPB = 300, PADGAP = 100;
      const byD = {}; for (const c of all) (byD[des(c)] = byD[des(c)] || []).push(c);
      const one = d => (byD[d] && byD[d].length === 1 ? byD[d][0] : null);
      const onB = c => { const x = SG(c, 'X'), y = SG(c, 'Y'); return x >= B.x1 && x <= B.x2 && y >= B.y1 && y <= B.y2; };
      const padBox = async cs => { const pts = []; for (const c of cs) for (const p of await padsOf(c)) pts.push([p.x, p.y]); return pts.length ? bbox(pts) : null; };
      const GR = [['U2 module', ['U2', 'LA3', 'LA6', 'R98', 'C3']], ['U3 module', ['U3', 'LA2', 'LA5', 'R97', 'R99', 'C4']],
                  ['74HC block', ['U11', 'U12', 'U13', 'U14', 'U15', 'U16', 'C11', 'C12', 'C13', 'C14', 'C15', 'C16']], ['U4 module', ['U4', 'LA1', 'LA4', 'R100', 'R101', 'R102', 'C5']]];
      const gb = []; for (const [nm, names] of GR) { const cs = names.map(one).filter(c => c && onB(c)); const b = await padBox(cs); if (b) gb.push({ nm, cs, b }); }
      if (!gb.length) { report.problems.push('none of U2/U3/U4/U11-U16 on the board. Nothing was changed.'); return report; }
      const leftSet = new Set(gb.flatMap(g => g.cs.map(c => SG(c, 'PrimitiveId'))));
      const dyL = Math.min(0, B.y2 - M - Math.max(...gb.map(g => g.b.y2)));
      for (const g of gb) { g.dx = Math.max(0, B.x1 + M - g.b.x1); g.nb = shift(g.b, g.dx, dyL); }
      report.leftColumn = gb.map(g => g.nm + ': ' + (g.dx || dyL ? 'moved ' + r1(g.dx) + ', ' + r1(dyL) : 'stays') + ' (pads x ' + r1(g.nb.x1) + '..' + r1(g.nb.x2) + ', y ' + r1(g.nb.y1) + '..' + r1(g.nb.y2) + ')');
      // G39 (user, 12 Dec): the power parts still off the board (U5 regulator, C1 C2 C6 C7 C8, R106) into the top-right corner,
      // under P4 (P4 does not move), packed in rows from the top-right; then the gates re-flow round them (G38 rules) - gates of
      // the right-hand columns that lose their spot go down to the bottom.
      const POWER = MODE === 'pcbpower' ? ['C1', 'U5', 'C2', 'C7', 'C8', 'C6', 'R106'] : [];
      let pwBoxes = [], pwLayout = null; const pwParts = [];
      if (POWER.length) {
        const missP = POWER.filter(d => !one(d)); if (missP.length) report.problems.push('not found exactly once (left out): ' + missP.join(', '));
        const BBc = async c => { if (BBF) { try { const a = await BBF.getPrimitivesBBox([SG(c, 'PrimitiveId')]); if (a && typeof a.minX === 'number') return { x1: a.minX, x2: a.maxX, y1: a.minY, y2: a.maxY }; } catch (e) {} }
          delete padCache[SG(c, 'PrimitiveId')]; const b = await padBox([c]); return b ? grow(b, 60) : null; };
        const mvTo = async (c, x, y, r) => { const id = SG(c, 'PrimitiveId'); delete padCache[id]; try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
          try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
        const p4 = one('P4'); let p4b = p4 ? await BBc(p4) : null; const p4p = p4 ? await padBox([p4]) : null; if (p4p) p4b = p4b ? { x1: Math.min(p4b.x1, p4p.x1), x2: Math.max(p4b.x2, p4p.x2), y1: Math.min(p4b.y1, p4p.y1), y2: Math.max(p4b.y2, p4p.y2) } : p4p;
        const XR = B.x2 - M, GAPP = 50, YT = Math.min(B.y2 - M, p4b ? p4b.y1 - 100 : B.y2 - M);
        // measure every rotation once (box relative to the part origin), then put it back
        for (const d of POWER) { const c = one(d); if (!c) continue; const x = SG(c, 'X'), y = SG(c, 'Y'), r0 = SG(c, 'Rotation') || 0, rots = [];
          for (const r of [0, 90, 180, -90]) { if (!(await mvTo(c, x, y, r))) continue; const b = await BBc(c); if (b) rots.push({ r, rel: shift(b, -x, -y) }); }
          await mvTo(c, x, y, r0); if (rots.length) pwParts.push({ d, c, x, y, rots }); else report.problems.push(d + ': could not read its size - not placed'); }
        // shelf pack for a block width W: rows from the top under P4, each row right to left; each part in its flattest rotation that fits W
        pwLayout = W => { const out = []; let cur = XR, rowTop = YT, rowBot = YT;
          for (const q of pwParts) { const ok = q.rots.filter(o => o.rel.x2 - o.rel.x1 <= W); if (!ok.length) return null;
            const o = ok.reduce((m, o2) => (o2.rel.y2 - o2.rel.y1 < m.rel.y2 - m.rel.y1 - 0.5 ? o2 : m)), w = o.rel.x2 - o.rel.x1;
            if (cur - w < XR - W - 0.5) { rowTop = rowBot - GAPP; cur = XR; }
            const X = cur - o.rel.x2, Y = rowTop - o.rel.y2, nb = shift(o.rel, X, Y); out.push({ q, r: o.r, X, Y, nb }); rowBot = Math.min(rowBot, nb.y1); cur = nb.x1 - GAPP; }
          return out; };
        report.powerUnder = p4b ? 'P4 (its pads/body end at y ' + r1(p4b.y1) + ')' : 'P4 not found - from the top edge margin';
      }
      // everything else on the board that stays: obstacles (pad boxes), OLED1 ignored
      const obst = [];
      for (const c of all) { const d = des(c); if (d.includes('$') || leftSet.has(SG(c, 'PrimitiveId')) || /^OLED/i.test(d) || POWER.includes(d) || !onB(c)) continue;
        const b = await padBox([c]); if (b) obst.push([d, b]); }
      const holeB = [];                                          // tooling / mounting holes: Multi-Layer fills (slot regions) on the board
      if (eda.pcb_PrimitiveFill && eda.pcb_PrimitiveFill.getAll) { let fs = []; try { fs = (await eda.pcb_PrimitiveFill.getAll()) || []; } catch (e) {}
        for (const f of fs) { const L = SG(f, 'Layer'); if (!(L === 12 || String(L) === '12' || /MULTI/i.test(String(L)))) continue;
          const pts = parsePoly(srcOf(SG(f, 'ComplexPolygon')) || srcOf(SG(f, 'Polygon'))); if (pts.length) { const hb = bbox(pts); if (overlap(hb, B)) holeB.push(hb); } } }
      report.holesKeptClear = holeB.length;
      for (const g of gb) { if (g.nb.y1 < B.y1 + M) report.problems.push(g.nm + ' ends up within 200 mil of the bottom edge');
        const hit = obst.filter(([, b]) => overlap(grow(g.nb, PADGAP), b)).map(([d]) => d); if (hit.length) report.problems.push(g.nm + ' would come within 100 mil of ' + hit.join(', '));
        if (holeB.some(h => overlap(grow(g.nb, PADGAP), h))) report.problems.push(g.nm + ' would come within 100 mil of the tooling hole'); }
      // DTL area
      const leftX2 = Math.max(...gb.map(g => g.nb.x2));
      const rl = []; for (const c of all) if (/^RLED/.test(des(c)) && onB(c)) rl.push(c);
      const rb = await padBox(rl), rTop = rb ? rb.y2 : B.y1 + M;
      if (rb) { let top = null; for (const c of rl) { const b = await padBox([c]); if (b && (!top || b.y2 > top[1])) top = [des(c), b.y2]; } report.bottomLimitBy = top[0] + ' (pad top y ' + r1(top[1]) + ')'; }
      const R = { x1: leftX2 + GAPL, x2: B.x2 - M, y1: rTop + GAPB, y2: B.y2 - M };
      report.dtlArea = { padsMil: { x1: r1(R.x1), x2: r1(R.x2), y1: r1(R.y1), y2: r1(R.y2) }, mm: [mm(R.x2 - R.x1), mm(R.y2 - R.y1)], from: 'left column + 300, right/top edge - 200, ' + (rb ? 'LED resistor row top + 300' : 'no RLED parts: bottom edge + 200') };
      const pr = grow(relU, -PAD_M), W = pr.x2 - pr.x1, H = pr.y2 - pr.y1;
      const bits = []; for (let b = 15; b >= 0; b--) { const g = GATES.map(x => '$BIT' + b + '/' + x).filter(q => blocks[q]); if (g.length) bits.push(g); }
      const order = ['$INV_H', '$INV_L'].filter(q => blocks[q]).concat(bits.flat()); for (const q of sufs) if (!order.includes(q)) order.push(q);
      const COLS = 6, PXs = (R.x2 - R.x1 - W) / (COLS - 1), PMIN = PADGAP;
      if (PXs < W + PMIN) { report.problems.push('the area is too narrow for 6 columns (' + mm(R.x2 - R.x1) + ' mm, needs ' + mm(6 * W + 5 * PMIN) + ' mm). Nothing was changed.'); return report; }
      const blockers = obst.map(([, b]) => grow(b, PADGAP)).concat(holeB.map(h => grow(h, PADGAP)), MODE === 'pcbpower' ? [] : [P4BOX], P4 ? [P4] : []);   // G38: P4 corner kept free for the parts still off the board; G39: they are in it
      const qx = c => R.x2 - pr.x2 - c * PXs;
      const tryPY = PYS => { const cells = []; for (let r = 0; ; r++) { const y = R.y2 - pr.y2 - r * PYS; if (y + pr.y1 < R.y1) break;
          for (let c = COLS - 1; c >= 0; c--) { const b = shift(pr, qx(c), y); if (!blockers.some(x => overlap(b, x))) cells.push([qx(c), y]); if (cells.length === order.length) return cells; } }
        return null; };
      const fitGates = () => { let py = Math.floor((R.y2 - R.y1 - H) / (Math.ceil(order.length / COLS) - 1)), cl = null;
        for (; py >= H + PMIN && !(cl = tryPY(py)); py -= 5); return cl ? { py, cl } : null; };
      let pwPlan = null, fit = null;
      if (pwLayout) {                                            // try block widths from one gate column to four; keep the one with the widest row pitch
        for (const W of [PXs * 1 - 50, PXs * 1.5, PXs * 2 - 50, PXs * 2.5, PXs * 3 - 50, PXs * 4 - 50]) { const L = pwLayout(W); if (!L) continue;
          pwBoxes = L.map(o => [o.q.d, o.nb]); if (pwBoxes.some(([, b]) => b.y1 < R.y1)) continue;
          const bl = blockers.length; blockers.push(...pwBoxes.map(([, b]) => grow(b, 50))); const f = fitGates(); blockers.length = bl;
          if (f && (!fit || f.py > fit.py)) { fit = f; pwPlan = { W, L }; } }
        if (!pwPlan) { report.problems.push('the power parts and the 65 gates do not fit together at any block width - nothing was changed. More room: lower the part that sets the bottom limit (' + (report.bottomLimitBy || '?') + ').'); return report; }
        pwBoxes = pwPlan.L.map(o => [o.q.d, o.nb]); blockers.push(...pwBoxes.map(([, b]) => grow(b, 50)));
        report.power = pwPlan.L.map(o => o.q.d + ' rot ' + o.r + ' at x ' + r1(o.nb.x1) + '..' + r1(o.nb.x2) + ', y ' + r1(o.nb.y1) + '..' + r1(o.nb.y2));
        const u = union(pwBoxes.map(x => x[1])); report.powerBlockMil = { x1: r1(u.x1), x2: r1(u.x2), y1: r1(u.y1), y2: r1(u.y2), width: r1(pwPlan.W) };
      } else fit = fitGates();
      let PYS = fit ? fit.py : 0, cells = fit ? fit.cl : null;
      if (!cells) { report.problems.push('the ' + order.length + ' gates do not fit in that area even at the tightest row pitch (' + r1(H + PMIN) + ' mil). ' + (pwBoxes.length ? '' : 'Nothing was changed.')); return report; }
      const used = union(cells.map(([x, y]) => shift(pr, x, y)));
      report.pitchMil = { x: r1(PXs), y: PYS, gapBetweenGatesMil: [r1(PXs - W), r1(PYS - H)] };
      report.dtlAfterPadsMil = { x1: r1(used.x1), x2: r1(used.x2), y1: r1(used.y1), y2: r1(used.y2), spareAtBottomMil: r1(used.y1 - R.y1) };
      // move: left column, then gates
      report.moved = 0;
      const mvBy = async (c, dx, dy) => { const id = SG(c, 'PrimitiveId'), x = SG(c, 'X') + dx, y = SG(c, 'Y') + dy, rot = SG(c, 'Rotation') || 0;
        try { await P.modify(id, { x, y, rotation: rot }); report.moved++; return; } catch (e) {}
        try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(rot); await a.done(); report.moved++; } catch (e) { report.problems.push(des(c) + ': could not be moved'); } };
      for (const g of gb) if (g.dx || dyL) for (const c of g.cs) await mvBy(c, g.dx, dyL);
      if (pwPlan) for (const o of pwPlan.L) { const id = SG(o.q.c, 'PrimitiveId'); let ok = false; try { await P.modify(id, { x: o.X, y: o.Y, rotation: o.r }); ok = true; } catch (e) {}
        if (!ok) { try { const a = o.q.c.toAsync(); a.setState_X(o.X); a.setState_Y(o.Y); a.setState_Rotation(o.r); await a.done(); ok = true; } catch (e) {} }
        if (ok) report.moved++; else report.problems.push(o.q.d + ': could not be moved'); }
      for (let i = 0; i < order.length; i++) { const q = order[i], b = blocks[q], dx = cells[i][0] - b.ax, dy = cells[i][1] - b.ay;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) for (const c of b.parts) await mvBy(c, dx, dy); }
      for (const k of Object.keys(report)) if (/^(pcbClasses|seen_|holesOffBoardIgnored|holes$|dtlFootprints|apiBBox|note$|usable|board|warning|p4KeepOutMil|templateGate|gates|parts|dtlNowMil)/.test(k)) delete report[k];
      report.next = report.problems.length ? 'Look it over; Ctrl+Z undoes it. Send this report to Claude.' : 'Done: left column 200 mil off the edges, ' + order.length + ' gates spread ' + r1(PXs) + ' x ' + PYS + ' mil. Ctrl+Z undoes it.';
      return report;
    }

    // G32 (12 Dec): the three MCP23017 'modules' in the column left of the DTL block, top to bottom U2, U3, U4.
    // Each chip lies horizontal with pin 1 lower-left (as the 74HC chips; ports on the left half, power/I2C facing the DTL), its port-B LA header on the pin-1 row
    // side and its port-A LA header on the other side, each header's odd-pin (signal) row facing the chip, header pin 1 over
    // chip pin 1 (port B) / pin 28 (port A): LAx-1,3..15 = GPB0..7 / GPA7..0 run straight across. Rotations are found by
    // trying 0/90/180/-90 and reading where the pads land, never assumed.
    // G33 (12 Dec): the upper byte in 74HC (U11/U12 HC157 muxes, U13-U16 HC74 flip-flops) + their 100 nF caps C11-C16 (Cn = Un),
    // horizontal, pin 1 on the LEFT, cap standing just left of the chip, pad 1 (VCC) level with the VCC pin (16 / 14).
    // Two chains (U11 -> U13, U14 and U12 -> U15, U16, the MD8-15 lines) = two columns of three. The block goes in the free space
    // left of the DTL (everything already on the board is avoided), at the spot nearest U4 (D_ABUS8-F in, REG8-15 back).
    if (MODE === 'pcbhc') {
      const CHIPS = ['U11', 'U12', 'U13', 'U14', 'U15', 'U16'], VCCPIN = { U11: '16', U12: '16' }, STEP2 = 25;
      const byD = {}; for (const c of all) (byD[des(c)] = byD[des(c)] || []).push(c);
      const capOf = u => 'C' + u.slice(1);
      const miss = CHIPS.concat(CHIPS.map(capOf)).filter(d => !byD[d] || byD[d].length !== 1);
      if (miss.length) { report.problems.push('not found exactly once on the PCB: ' + miss.join(', ') + '. Nothing was changed.'); return report; }
      const pmap = async c => { const m = {}; let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
        for (const p of ps) m[String(SG(p, 'PadNumber'))] = [SG(p, 'X'), SG(p, 'Y')]; return m; };
      const mv = async (c, x, y, r) => { const id = SG(c, 'PrimitiveId'); try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
        try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
      const sgn = v => (v > 0.5 ? 1 : v < -0.5 ? -1 : 0);
      async function orient(c, test) { const x = SG(c, 'X'), y = SG(c, 'Y'); let best = null;
        for (const r of [0, 90, 180, -90]) { if (!(await mv(c, x, y, r))) return null; const m = await pmap(c); const sc = test(m); if (sc >= 0 && (!best || sc > best.sc)) best = { r, sc, m }; }
        if (best) await mv(c, x, y, best.r); return best ? Object.assign(best, { x, y }) : null; }
      // 1) orient every chip (pins in horizontal rows, pin 1 left, pin-1 row at the bottom if the footprint allows) and cap (vertical, pad 1 up)
      const O = {};
      for (const u of CHIPS) {
        const c = byD[u][0], m0 = await pmap(c), N = Object.keys(m0).filter(k => /^\d+$/.test(k)).length, half = String(N / 2);
        const o = await orient(c, m => (m['1'] && m[half] && m[String(N)] && Math.abs(m['1'][1] - m[half][1]) < 1 && m['1'][0] < m[half][0] ? 1 + (m['1'][1] < m[String(N)][1] ? 1 : 0) : -1));
        if (!o) { report.problems.push(u + ': no rotation puts its pins in horizontal rows with pin 1 on the left. Nothing else was moved.'); return report; }
        if (o.sc < 2) report.problems.push(u + ': pin 1 row ends up on top (footprint drawn mirrored?)');
        const cc = byD[capOf(u)][0], oc = await orient(cc, m => (m['1'] && m['2'] && Math.abs(m['1'][0] - m['2'][0]) < 1 && m['1'][1] > m['2'][1] ? 1 : -1));
        if (!oc) { report.problems.push(capOf(u) + ': no rotation stands it up with pad 1 on top. Nothing else was moved.'); return report; }
        O[u] = { c, o, N, cc, oc, vcc: VCCPIN[u] || String(N) };
      }
      // 2) each cell relative to the chip's pin 1: chip pads + cap (pad 1 level with VCC, 150 mil left of the chip's left pin column)
      const rel = {}, CAPGAP = 150;
      for (const u of CHIPS) { const { o, oc, vcc } = O[u], p1 = o.m['1'], left = Math.min(...Object.values(o.m).map(v => v[0]));
        const pts = Object.values(o.m).map(v => [v[0] - p1[0], v[1] - p1[1]]);
        const c1 = [left - CAPGAP - p1[0], o.m[vcc][1] - p1[1]], dC = [oc.m['2'][0] - oc.m['1'][0], oc.m['2'][1] - oc.m['1'][1]];
        pts.push(c1, [c1[0] + dC[0], c1[1] + dC[1]]);
        rel[u] = { box: grow(bbox(pts), 60), cap1: c1 }; }
      const CW2 = Math.max(...CHIPS.map(u => rel[u].box.x2 - rel[u].box.x1)), CH2 = Math.max(...CHIPS.map(u => rel[u].box.y2 - rel[u].box.y1));
      // 3) obstacles: every other part already on the board, the DTL gates, P4 corner, LED area
      const U3M = ['U3', 'LA2', 'LA5', 'R97', 'R99', 'C4'], U4M = ['U4', 'LA1', 'LA4', 'R100', 'R101', 'R102', 'C5'];   // as G32 builds them
      const movers = new Set(CHIPS.concat(CHIPS.map(capOf), U4M));
      const obst = [];
      for (const c of all) { const d = des(c); if (d.includes('$') || movers.has(d)) continue;
        const x = SG(c, 'X'), y = SG(c, 'Y'); if (!(x >= B.x1 && x <= B.x2 && y >= B.y1 && y <= B.y2)) continue;
        const ps = await padsOf(c); if (ps.length) obst.push([d, grow(bbox(ps.map(p => [p.x, p.y])), 60)]); }
      const dtlB = sufs.map(s => blocks[s].box);
      const okBox = b => inBoard(b) && !overlap(b, P4BOX) && !overlap(b, LEDBOX) && !dtlB.some(x => overlap(b, x)) && !obst.some(([, x]) => overlap(b, x));
      // 4) arrangements: cell (col, row) -> chip; try each, every anchor on a 25 mil grid, keep the one nearest U4
      const ARR = [['2 columns x 3 rows', [['U11', 0, 0], ['U13', 0, 1], ['U14', 0, 2], ['U12', 1, 0], ['U15', 1, 1], ['U16', 1, 2]]],
                   ['3 columns x 2 rows', [['U11', 0, 0], ['U13', 1, 0], ['U14', 2, 0], ['U12', 0, 1], ['U15', 1, 1], ['U16', 2, 1]]],
                   ['1 row', CHIPS.map((u, i) => [['U11', 'U13', 'U14', 'U12', 'U15', 'U16'][i], i, 0])],
                   ['1 column', CHIPS.map((u, i) => [['U11', 'U13', 'U14', 'U12', 'U15', 'U16'][i], 0, i])]];
      // aim: half way between U3 and U4 (user, 12 Dec: the 74HC block in the middle); else U4; else the middle of the left area
      const onB = c => c && SG(c, 'X') >= B.x1 && SG(c, 'X') <= B.x2 && SG(c, 'Y') >= B.y1 && SG(c, 'Y') <= B.y2;
      const u3 = (byD.U3 || [])[0], u4 = (byD.U4 || [])[0];
      const T = onB(u3) && onB(u4) ? [(SG(u3, 'X') + SG(u4, 'X')) / 2, (SG(u3, 'Y') + SG(u4, 'Y')) / 2] : onB(u4) ? [SG(u4, 'X'), SG(u4, 'Y')] : [(B.x1 + cluster.x1) / 2, (B.y1 + B.y2) / 2];
      report.target = (onB(u3) && onB(u4) ? 'half way between U3 and U4' : onB(u4) ? 'U4' : 'left area centre') + ' at ' + T.map(r1).join(', ');
      let best = null;
      // (user, 12 Dec, 2nd markup) column packed from the top, flush left: the 2 x 3 block right under the U3 module
      const grpBox = async names => { const pts = []; for (const d of names) { const c = (byD[d] || [])[0]; if (c && onB(c)) for (const p of await padsOf(c)) pts.push([p.x, p.y]); } return pts.length ? grow(bbox(pts), 60) : null; };
      const GAPM = 50, b3 = onB(u3) ? await grpBox(U3M) : null;
      // (user, 12 Dec, 3rd markup) in the gap between U3 and U4, flush with the board's left edge: highest free spot at x = left margin
      if (b3) { const [name, cells] = ARR[0], ax = U.x1;
        for (let ay = b3.y1 + 3000; ay - 3 * CH2 >= U.y1 && !best; ay -= STEP2) { if (ay > U.y2) continue;
          const boxes = cells.map(([u, cx, cy]) => { const r = rel[u].box, X = ax + cx * CW2 - r.x1, Y = ay - cy * CH2 - r.y2; return [u, X, Y, shift(r, X, Y)]; });
          if (boxes.every(b => okBox(b[3]))) { best = { name: name + ', flush left in the gap below U3', boxes, dist: 0 }; report.target = 'below U3, flush with the board left edge'; } }
        if (!best) report.problems.push('the 2 x 3 block does not fit flush left below U3 - placed in the nearest free spot instead'); }
      for (const [name, cells] of best ? [] : ARR) {
        const cols = Math.max(...cells.map(c => c[1])) + 1, rows = Math.max(...cells.map(c => c[2])) + 1;
        // cell (col,row): its box's top-left at (ax + col*CW2, ay - row*CH2); chip pin 1 = that corner - rel box corner
        for (let ax = U.x1; ax + cols * CW2 <= cluster.x1; ax += STEP2) for (let ay = U.y2; ay - rows * CH2 >= U.y1; ay -= STEP2) {
          const boxes = cells.map(([u, cx, cy]) => { const r = rel[u].box, X = ax + cx * CW2 - r.x1, Y = ay - cy * CH2 - r.y2; return [u, X, Y, shift(r, X, Y)]; });
          if (!boxes.every(b => okBox(b[3]))) continue;
          const mx = ax + cols * CW2 / 2, my = ay - rows * CH2 / 2, dist = Math.hypot(mx - T[0], my - T[1]);
          if (!best || dist < best.dist) best = { name, boxes, dist };
        }
        if (best) break;                                         // arrangements in order of preference: 2 x 3 first
      }
      if (!best) { report.problems.push('the six chips do not fit in the free space left of the DTL in any arrangement (each cell ' + r1(CW2) + ' x ' + r1(CH2) + ' mil). They were only turned, not moved. Tell Claude what may move.'); return report; }
      // 5) move: chip pin 1 to X, Y; cap pad 1 to its spot
      report.arrangement = best.name; report.cellMil = [r1(CW2), r1(CH2)]; report.placed = [];
      for (const [u, X, Y] of best.boxes) { const { c, o, cc, oc } = O[u];
        const ok1 = await mv(c, o.x + X - o.m['1'][0], o.y + Y - o.m['1'][1], o.r);
        const cx = X + rel[u].cap1[0], cy = Y + rel[u].cap1[1], ok2 = await mv(cc, oc.x + cx - oc.m['1'][0], oc.y + cy - oc.m['1'][1], oc.r);
        if (!ok1 || !ok2) report.problems.push(u + ' / ' + capOf(u) + ': could not be moved');
        report.placed.push(u + ' pin 1 at ' + r1(X) + ', ' + r1(Y) + ' (rot ' + o.r + '), ' + capOf(u) + ' beside pin ' + O[u].vcc); }
      report.fromTargetMil = r1(best.dist);
      // then the U4 module (G32's) under the 74HC block, flush left, every part moved by the same amount
      if (onB(u4) && /below U3/.test(best.name)) {                // U4 keeps its x (group left edge, G32); only lifted
        const hcBot = Math.min(...best.boxes.map(b => b[3].y1), b3.y1), b4 = await grpBox(U4M);
        if (b4) { const dx = 0, dy = Math.max(0, hcBot - GAPM - b4.y2), nb = shift(b4, dx, dy);
          const keep = obst.filter(([d]) => !CHIPS.includes(d)), clash = keep.filter(([, x]) => overlap(nb, x)).map(([d]) => d);
          if (!inBoard(nb) || overlap(nb, LEDBOX) || clash.length) report.problems.push('U4 module under the 74HC block would ' + (clash.length ? 'hit ' + clash.join(', ') : 'leave the board / enter the LED area') + ' - U4 was not moved');
          else { for (const d of U4M) { const c = (byD[d] || [])[0]; if (!c) continue;
              if (!(await mv(c, SG(c, 'X') + dx, SG(c, 'Y') + dy, SG(c, 'Rotation') || 0))) report.problems.push(d + ': could not be moved'); }
            report.u4Module = 'lifted under the 74HC block (x unchanged): box y ' + r1(nb.y1) + ' .. ' + r1(nb.y2) + ', free below it down to the LED area: ' + mm(nb.y1 - LEDBOX.y2) + ' mm'; } } }
      for (const k of Object.keys(report)) if (/^(pcbClasses|seen_|holesOffBoardIgnored|holes$|dtlFootprints|apiBBox|note|usable|board|warning|p4KeepOutMil|templateGate|gates|parts|dtlNowMil|pitchMil)/.test(k)) delete report[k];
      report.next = report.problems.length ? 'Look it over; Ctrl+Z undoes it. Send this report to Claude.' : 'Done: U11-U16 + C11-C16 placed (' + best.name + ')' + (report.u4Module ? ', U4 module below them' : '') + '. Ctrl+Z undoes it.';
      return report;
    }
    if (MODE === 'pcbmcp') {
      const CHANNEL = 230, ROWGAP = 200, PITCH = 1350;          // mil: chip pin 1 to DTL edge, chip row to header row, module step
      const MODS = [['U2', 'LA3', 'LA6'], ['U3', 'LA2', 'LA5'], ['U4', 'LA1', 'LA4']];
      // parts that belong to one chip: 10k pull-ups (netlist 12-12d: pad 1 on the chip pin, pad 2 on VDD) lying flat off the port-A
      // row's free left end, pad 1 below its pin, pad 2 outward (away from pin 1), one row further out per resistor; the 0603 decap (C3/C4/C5 - the netlist cannot say whose, so one each)
      // beside VDD/VSS (pins 9/10) on the port-B row's free left end, pad 1 (VDD) towards pin 9.
      const SAT = { U2: [['R98', '18'], ['C3', '9']], U3: [['R97', '15'], ['R99', '18'], ['C4', '9']], U4: [['R100', '15'], ['R101', '16'], ['R102', '18'], ['C5', '9']] };
      const byD = {}; for (const c of all) (byD[des(c)] = byD[des(c)] || []).push(c);
      const miss = MODS.flat().filter(d => !byD[d] || byD[d].length !== 1);
      if (miss.length) { report.problems.push('not found exactly once on the PCB: ' + miss.join(', ') + '. Nothing was changed.'); return report; }
      const pmap = async c => { const m = {}; let ps = []; try { ps = (await P.getAllPinsByPrimitiveId(SG(c, 'PrimitiveId'))) || []; } catch (e) {}
        for (const p of ps) m[String(SG(p, 'PadNumber'))] = [SG(p, 'X'), SG(p, 'Y')]; return m; };
      const mv = async (c, x, y, r) => { const id = SG(c, 'PrimitiveId'); try { await P.modify(id, { x, y, rotation: r }); return true; } catch (e) {}
        try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(r); await a.done(); return true; } catch (e) { return false; } };
      const sgn = v => (v > 0.5 ? 1 : v < -0.5 ? -1 : 0);
      // try the 4 rotations in place, keep the best score; returns pads relative to the origin used
      async function orient(c, test) { const x = SG(c, 'X'), y = SG(c, 'Y'); let best = null;
        for (const r of [0, 90, 180, -90]) { if (!(await mv(c, x, y, r))) return null; const m = await pmap(c); const sc = test(m); if (sc >= 0 && (!best || sc > best.sc)) best = { r, sc, m }; }
        if (best) await mv(c, x, y, best.r); return best ? Object.assign(best, { x, y }) : null; }
      let cur = [];                                              // parts of the module being built: [part, x, y, rotation]
      const place = async (c, o, pad, X, Y) => { const ox = o.x + X - o.m[pad][0], oy = o.y + Y - o.m[pad][1];
        if (!(await mv(c, ox, oy, o.r))) return null; cur.push([c, ox, oy, o.r]); const d = [ox - o.x, oy - o.y]; return n => (o.m[n] ? [o.m[n][0] + d[0], o.m[n][1] + d[1]] : null); };
      const yMid = (cluster.y1 + cluster.y2) / 2, X1 = cluster.x1 - CHANNEL;
      report.modules = []; const boxes = [];
      for (let k = 0; k < MODS.length; k++) {
        cur = [];
        const [U, HB, HA] = MODS[k], yc = yMid + (1 - k) * PITCH, info = { chip: U, headers: HB + ' (port B) / ' + HA + ' (port A)' };
        const chip = byD[U][0];
        // pin 1 lower-left, like the 74HC chips (user, 12 Dec): pins 1-14 along the bottom, ports on the left half
        const oc = await orient(chip, m => (m['1'] && m['14'] && m['28'] && Math.abs(m['1'][1] - m['14'][1]) < 1 && m['1'][0] < m['14'][0] ? 1 + (m['1'][1] < m['28'][1] ? 1 : 0) : -1));
        if (!oc) { report.problems.push(U + ': no rotation puts pins 1-14 in a horizontal row with pin 1 on the left - not placed'); continue; }
        if (oc.sc < 2) report.problems.push(U + ': pin 1 ends up upper-left, not lower-left (footprint drawn mirrored?)');
        const sB = sgn(oc.m['1'][1] - oc.m['28'][1]), half = Math.abs(oc.m['1'][1] - oc.m['28'][1]) / 2;
        const pin = await place(chip, oc, '1', X1, yc + sB * half);
        if (!pin) { report.problems.push(U + ': could not be moved'); continue; }
        info.chipRotation = oc.r; info.pin1 = pin('1').map(r1);
        const pts = ['1', '14', '15', '28'].map(pin);
        for (const [H, first, next, side] of [[HB, '1', '2', sB], [HA, '28', '27', -sB]]) {
          const dirX = sgn(pin(next)[0] - pin(first)[0]), h = byD[H][0];
          const oh = await orient(h, m => (m['1'] && m['3'] && m['2'] && Math.abs(m['1'][1] - m['3'][1]) < 1 ? (sgn(m['3'][0] - m['1'][0]) === dirX ? 2 : 0) + (sgn(m['2'][1] - m['1'][1]) === side ? 1 : 0) : -1));
          if (!oh) { report.problems.push(H + ': no rotation puts its odd pins in a horizontal row - not placed'); continue; }
          // a DIP counts its pins round the chip, a 2x8 header zig-zags: on one of the two ports the header cannot have both the
          // signals in straight order AND its GND row away from the chip. Straight signals win; the GND row then sits between
          // (traces pass between its pins) and the header moves out one row so its nearest row keeps ROWGAP.
          if (oh.sc < 2) report.problems.push(H + ': no rotation runs its signals in the same order as ' + U + ' - placed reversed, traces will cross');
          const inward = oh.sc % 2 ? 0 : Math.abs(oh.m['2'][1] - oh.m['1'][1]);
          if (inward) info[H + 'Note'] = 'GND row faces ' + U + ' (signals straight across, passing between the GND pins)';
          const hp = await place(h, oh, '1', pin(first)[0], pin(first)[1] + side * (ROWGAP + inward));
          if (!hp) { report.problems.push(H + ': could not be moved'); continue; }
          info[H + 'Rotation'] = oh.r;
          for (const n of ['1', '2', '15', '16']) if (hp(n)) pts.push(hp(n));
        }
        info.withIt = [];
        for (const [ref, pn] of SAT[U]) {
          const c = (byD[ref] || [])[0]; if (!c || byD[ref].length !== 1) { info.withIt.push(ref + ' not found'); continue; }
          let o, X, Y;
          if (ref[0] === 'R') {                                    // flat, off the port-A row; nth resistor one row further out
            const out = sgn(pin('14')[0] - pin('1')[0]), j = SAT[U].filter(x => x[0][0] === 'R').findIndex(x => x[0] === ref);
            o = await orient(c, m => (m['1'] && m['2'] && Math.abs(m['1'][1] - m['2'][1]) < 1 && sgn(m['2'][0] - m['1'][0]) === out ? 1 : -1));
            X = pin(pn)[0]; Y = pin(pn)[1] - sB * (ROWGAP + 100 * j);
          } else {                                                 // lies along the port-B row between pins 9 and 10
            const d = sgn(pin('9')[0] - pin('10')[0]);
            o = await orient(c, m => (m['1'] && m['2'] && Math.abs(m['1'][1] - m['2'][1]) < 1 && sgn(m['1'][0] - m['2'][0]) === d ? 1 : -1));
            if (o) { const h = Math.abs(o.m['1'][0] - o.m['2'][0]) / 2, mid = (pin('9')[0] + pin('10')[0]) / 2;   // wide (through-hole) cap: pad 1 at pin 9, not past it toward the LA header
              X = d < 0 ? Math.max(mid - h, pin('9')[0]) : Math.min(mid + h, pin('9')[0]); Y = pin('9')[1] + sB * ROWGAP; }
          }
          if (!o) { report.problems.push(ref + ': no rotation lines its pads up as wanted - not moved'); continue; }
          const rp = await place(c, o, '1', X, Y);
          if (!rp) { report.problems.push(ref + ': could not be moved'); continue; }
          info.withIt.push(ref + (ref[0] === 'R' ? ' at pin ' + pn : ' at pins 9/10'));
          pts.push(rp('1'), rp('2'));
        }
        const b = grow(bbox(pts.filter(Boolean)), 60); boxes.push([U, b, cur, info]);
        report.modules.push(info);
      }
      // stack (user, 12 Dec): U2 and U3 packed against the top edge, U4 down on the LED area, the 74HC block (G33) between U3 and U4
      const GAPM = 50, want = [];
      if (boxes[0]) want.push(U.y2 - boxes[0][1].y2);
      if (boxes[1]) want.push(boxes[0][1].y1 + want[0] - GAPM - boxes[1][1].y2);
      // (user, 12 Dec, 3rd markup) U4 low (gap between U3 and U4 kept for the 74HC block; G33 then lifts U4 under it);
      // the MCP group stays next to the DTL (widest module's right edge at the channel), modules left-justified within the group
      if (boxes[2]) want.push(LEDBOX.y2 + 1 + GAPM - boxes[2][1].y1);
      const GX = cluster.x1 - CHANNEL + 60 - Math.max(...boxes.map(b => b[1].x2 - b[1].x1));   // box is pads + 60: widest module's pads CHANNEL from the DTL
      for (let k = 0; k < boxes.length; k++) { const dy = want[k], dx = GX - boxes[k][1].x1; if (Math.abs(dy) < 0.5 && Math.abs(dx) < 0.5) continue;
        for (const [c, x, y, r] of boxes[k][2]) if (!(await mv(c, x + dx, y + dy, r))) report.problems.push(des(c) + ': could not be moved into the stack');
        boxes[k][1] = shift(boxes[k][1], dx, dy); if (boxes[k][3].pin1) boxes[k][3].pin1 = [r1(boxes[k][3].pin1[0] + dx), r1(boxes[k][3].pin1[1] + dy)]; }
      for (const [nm, b, , info] of boxes) info.boxMil = { x1: r1(b.x1), y1: r1(b.y1), x2: r1(b.x2), y2: r1(b.y2) };
      const mine = new Set(MODS.flat().concat(Object.values(SAT).flat().map(x => x[0])));
      const others = [];                                         // parts already on the board that G32 does not move
      for (const c of all) { const d = des(c); if (d.includes('$') || mine.has(d)) continue; const x = SG(c, 'X'), y = SG(c, 'Y');
        if (x >= B.x1 && x <= B.x2 && y >= B.y1 && y <= B.y2) { const ps = await padsOf(c); if (ps.length) others.push([d, bbox(ps.map(p => [p.x, p.y]))]); } }
      for (const [nm, b] of boxes) { const hit = others.filter(([, x]) => overlap(b, x)).map(([d]) => d);
        if (hit.length) report.problems.push(nm + ' module overlaps ' + hit.join(', ') + ' (already on the board, not moved)'); }
      for (const [nm, b] of boxes) {                             // (nm, not U: U is the usable area)
        if (b.x1 < U.x1 || b.y1 < U.y1 || b.y2 > U.y2) report.problems.push(nm + ' module runs past the board edge margin');
        if (sufs.some(s => overlap(blocks[s].box, b))) report.problems.push(nm + ' module overlaps the DTL gates');
        if (overlap(b, P4BOX) || overlap(b, LEDBOX)) report.problems.push(nm + ' module is in the P4 corner or the LED area');
        for (const [V, c] of boxes) if (V > nm && overlap(b, c)) report.problems.push(nm + ' and ' + V + ' modules overlap');
      }
      for (const k of Object.keys(report)) if (/^(pcbClasses|seen_|holesOffBoardIgnored|holes$|dtlFootprints|apiBBox|note|usable|board|warning|p4KeepOutMil|templateGate|gates|parts|dtlNowMil|pitchMil)/.test(k)) delete report[k];
      report.next = report.problems.length ? 'Look it over; Ctrl+Z undoes it. Send this report to Claude.' : 'Done: U2, U3 at the top, U4 low, group next to the DTL and left-justified, LA1-LA6 beside their ports, R97-R102 + C3/C4/C5 with their chips. Run G33: it puts U11-U16 in the gap flush with the board left edge and lifts U4 under them. Ctrl+Z undoes it.';
      return report;
    }

    // ---- 1) shift the whole DTL block as it is ----
    const target = {};   // suf -> [dx, dy]
    let method = null;
    const dx0 = U.x2 - cluster.x2;
    if (!FLOW) search: for (let sx = 0; sx <= PX; sx += STEP) for (let dy = U.y2 - cluster.y2; cluster.y1 + dy >= U.y1; dy -= STEP) {
      const dx = dx0 - sx;
      if (sufs.every(s => free(shift(blocks[s].box, dx, dy)))) { for (const s of sufs) target[s] = [dx, dy]; method = 'moved as one block (your layout kept), ' + r1(sx) + ' mil in from the right edge, ' + r1(U.y2 - cluster.y2 - dy) + ' mil down from the top'; break search; }
    }
    // ---- 2) re-pack on the pitch, right-aligned ----
    if (!method) {
      const bits = []; for (let b = 15; b >= 0; b--) { const g = GATES.map(x => '$BIT' + b + '/' + x).filter(s => blocks[s]); if (g.length) bits.push(g); }
      const groups = [['$INV_H', '$INV_L'].filter(s => blocks[s])].filter(g => g.length).concat(bits);
      const known = new Set(groups.flat()); for (const s of sufs) if (!known.has(s)) groups.push([s]);
      const qx = c => U.x2 - relU.x2 - c * PX, qy = r => U.y2 - relU.y2 - r * PY;
      let NCOL = 0; while (qx(NCOL) + relU.x1 >= U.x1) NCOL++;
      let NROW = 0; while (qy(NROW) + relU.y1 >= U.y1) NROW++;
      const cellFree = (c, r) => free(shift(relU, qx(c), qy(r)));
      if (FLOW) {
        const order = groups.flat(), cells = [];
        for (let r = 0; r < NROW && cells.length < order.length; r++) for (let c = FLOW - 1; c >= 0 && cells.length < order.length; c--) if (c < NCOL && cellFree(c, r)) cells.push([c, r]);
        if (cells.length < order.length) report.problems.push('6 columns do not fit: ' + order.length + ' gates, only ' + cells.length + ' free cells of ' + r1(PX) + ' x ' + r1(PY) + ' mil in a 6-cell band (' + NROW + ' rows). ' + (APPLY ? 'Nothing was changed.' : ''));
        else { order.forEach((s, i) => { const [c, r] = cells[i]; target[s] = [qx(c) - blocks[s].ax, qy(r) - blocks[s].ay]; });
          const rows = cells[order.length - 1][1] + 1, perRow = []; for (let r = 0; r < rows; r++) perRow.push(cells.slice(0, order.length).filter(x => x[1] === r).length);
          method = '6 columns: ' + order.length + ' gates in signal order, ' + rows + ' rows (gates per row: ' + perRow.join(' ') + '), right-aligned, cell ' + r1(PX) + ' x ' + r1(PY) + ' mil';
          report.band = { cells: 6, widthMm: mm(6 * PX), heightMm: mm(rows * PY) }; }
      }
      const pack = W => { const out = []; let gi = 0;
        for (let r = 0; r < NROW && gi < groups.length; r++) {
          const fc = []; for (let c = W - 1; c >= 0; c--) if (cellFree(c, r)) fc.push(c);
          let n = 0, k = gi; while (k < groups.length && n + groups[k].length <= fc.length) { n += groups[k].length; k++; }
          if (k === gi) continue;
          const use = fc.slice(fc.length - n); let u = 0;
          for (; gi < k; gi++) for (const s of groups[gi]) out.push([s, use[u++], r]);
        }
        return gi === groups.length ? out : null; };
      const need = Math.max(...groups.map(g => g.length));
      for (let W = need; W <= NCOL && !method && !FLOW; W++) { const out = pack(W); if (!out) continue;
        for (const [s, c, r] of out) target[s] = [qx(c) - blocks[s].ax, qy(r) - blocks[s].ay];
        const rows = Math.max(...out.map(o => o[2])) + 1;
        method = 're-packed: ' + groups.length + ' rows of gates (' + groups.map(g => g[0].replace(/\/.*$/, '')).join(' ') + ') in a band ' + W + ' cells wide (' + mm(W * PX) + ' mm) from the right edge, ' + rows + ' lattice rows used, cell ' + r1(PX) + ' x ' + r1(PY) + ' mil';
        report.band = { cells: W, widthMm: mm(W * PX), of: NCOL + ' cells across the usable width' }; }
      if (!method && !FLOW) report.problems.push('the gates do not fit: they need ' + groups.length + ' rows of ' + r1(PY) + ' mil (' + mm(groups.length * PY) + ' mm) at ' + need + ' cells wide; the usable area is ' + mm(U.x2 - U.x1) + ' x ' + mm(U.y2 - U.y1) + ' mm (' + NCOL + ' x ' + NROW + ' cells) after holes, P4 and the LED strip. ' + (APPLY ? 'Nothing was changed. ' : '') + 'Tell Claude what may give (smaller LED strip, tighter cell, two bits per row...).');
    }
    report.method = method;
    if (!method) { report.next = 'Nothing was changed. Send this report to Claude.'; return report; }
    const after = union(sufs.map(s => shift(blocks[s].box, ...target[s])));
    report.dtlAfter = Object.assign(boxMm(after), { widthMm: mm(after.x2 - after.x1), heightMm: mm(after.y2 - after.y1), fromRightEdgeMm: mm(B.x2 - after.x2), aboveBottomMm: mm(after.y1 - B.y1), belowTopMm: mm(B.y2 - after.y2) });
    // other parts that the DTL area would now cover (not moved - for you to shift)
    report.overlaps = [];
    for (const c of nonDtl) { const ps = await padsOf(c); const b = ps.length ? bbox(ps.map(p => [p.x, p.y])) : bbox([[SG(c, 'X'), SG(c, 'Y')]]);
      if (sufs.some(s => overlap(shift(blocks[s].box, ...target[s]), b))) report.overlaps.push(des(c)); }

    if (!APPLY) {
      report.sample = ['$INV_L', '$BIT7/U1', '$BIT7/U5/U4', '$BIT0/U1', '$BIT0/U5/U4'].filter(s => target[s]).map(s => s + ' Q1 -> ' + r1(blocks[s].ax + target[s][0]) + ', ' + r1(blocks[s].ay + target[s][1]));
      report.next = 'Nothing was changed. ' + (report.problems.length ? 'Fix the problems above or send this report to Claude.' : 'If this looks right, run ' + (FLOW ? 'G31' : 'G27') + ' to move the parts. ' + (report.overlaps.length ? report.overlaps.length + ' other parts would sit under the DTL area (see overlaps) - they are not moved.' : ''));
      return report;
    }
    report.moved = 0; const want = [];
    for (const s of sufs) { const [dx, dy] = target[s]; if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) continue;
      for (const c of blocks[s].parts) { const id = SG(c, 'PrimitiveId'), x = SG(c, 'X') + dx, y = SG(c, 'Y') + dy, rot = SG(c, 'Rotation') || 0;
        let ok = false;
        try { await P.modify(id, { x, y, rotation: rot }); ok = true; } catch (e) {}
        if (!ok) { try { const a = c.toAsync(); a.setState_X(x); a.setState_Y(y); a.setState_Rotation(rot); await a.done(); ok = true; } catch (e) {} }
        if (ok) { report.moved++; want.push([id, des(c), x, y]); } else report.problems.push(des(c) + ': could not be moved'); } }
    let now = []; try { now = (await P.getAll()) || []; } catch (e) {}
    const byId = {}; for (const c of now) byId[SG(c, 'PrimitiveId')] = c;
    const off = want.filter(([id, , x, y]) => { const c = byId[id]; return !c || Math.abs(SG(c, 'X') - x) > 0.5 || Math.abs(SG(c, 'Y') - y) > 0.5; });
    if (off.length) report.problems.push(off.length + ' parts are not where they were sent, e.g. ' + off.slice(0, 3).map(w => w[1]).join(', '));
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done: ' + report.moved + ' parts (' + sufs.length + ' gates) moved inside the outline, right-aligned. Tracks were not moved. Undo: Ctrl+Z.';
    return report;
  }

  if (MODE === 'portfix') {
    const r = await replacePorts();
    report.portsReplaced = r.done.length; report.replaced = r.done; report.failed = r.failed;
    report.samplePort = r.sample || 'no net ports found on this page';
    if (r.failed.length) report.problems.push(r.failed.length + ' ports not fixed - see "failed"');
    if (!r.done.length && !r.failed.length) report.problems.push('no port named A0-A15, B0-B15, D_LDL or D_LDH on this page. Open the Reg page and run G7 again; if the ports still show A15 etc., send this report (samplePort shows what EasyEDA reports for a port).');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. The ports now show D_ABUS / D_DBUS names. Export the netlist again.';
    return report;
  }

  if (MODE === 'netrename') {
    report.renamed = {}; report.failed = [];
    const bump = (k, what) => { report.renamed[k] = report.renamed[k] || { wires: 0, ports: 0 }; report.renamed[k][what]++; };
    const after = new Set();

    // wires
    let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) { report.problems.push('could not read the wires: ' + String((e && e.message) || e)); }
    for (const w of wires) {
      const old = String(SG(w, 'Net') || ''), nu = MAP[old];
      if (!nu) { if (old) after.add(old); continue; }
      const id = SG(w, 'PrimitiveId');
      let done = false;
      try { await eda.sch_PrimitiveWire.modify(id, { net: nu }); done = true; } catch (e) {}
      if (!done) { try { const a = w.toAsync(); a.setState_Net(nu); await a.done(); done = true; } catch (e) {} }
      if (done) { bump(old + ' -> ' + nu, 'wires'); after.add(nu); } else { report.failed.push('wire ' + id + ' ' + old); after.add(old); }
    }
    // net ports: replaced (new port, old one deleted) - modify() does not change the visible name
    const pr = await replacePorts();
    for (const d of pr.done) { bump(d, 'ports'); after.add(d.split(' -> ')[1]); }
    report.failed.push(...pr.failed);
    const hit = new Set(Object.keys(report.renamed).map(k => k.split(' -> ')[0]));
    report.total = Object.values(report.renamed).reduce((s, v) => ({ wires: s.wires + v.wires, ports: s.ports + v.ports }), { wires: 0, ports: 0 });
    report.notOnThisPage = Object.keys(MAP).filter(k => !hit.has(k));
    report.netsNowOnPage = [...after].sort();
    if (report.failed.length) report.problems.push(report.failed.length + ' items not renamed - see "failed"');
    if (!hit.size) report.problems.push('nothing on this page matched (A0-A15, B0-B15, D_LDL, D_LDH). Open the Reg or Conns page and run G6 again.');
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done on this page. Run G6 on the other page too, then export the netlist again.';
    return report;
  }

  // ---------------- G40: merge VDD into VCC on the open page ----------------
  // every power flag / net port / net label named VDD is replaced by a VCC one on the same spot (EasyEDA 4.1 does not
  // change a symbol's visible name with modify()), then wires that carry the net VDD are renamed VCC.
  if (MODE === 'vddvcc') {
    const FROM = 'VDD', TO = 'VCC';
    report.flags = 0; report.ports = 0; report.wireCount = 0; report.failed = []; report.otherVddLike = []; report.vddHits = []; report.symbolTypes = {};
    let comps = []; try { comps = (await eda.sch_PrimitiveComponent.getAll()) || []; } catch (e) { report.problems.push('could not read the page: ' + String((e && e.message) || e)); }
    for (const c of comps) {
      const t = String(SG(c, 'ComponentType') || ''), des0 = String(SG(c, 'Designator') || '');
      const st0 = states(c), vals = Object.values(st0).map(String);
      if (vals.includes(FROM)) report.vddHits.push({ type: t, designator: des0, states: st0 });
      if (!/port|flag|label|power|ground|net/i.test(t) && des0) continue;    // a real part (has a designator)
      if (/frame|sheet|block|cbb/i.test(t)) continue;
      report.symbolTypes[t || '(none)'] = (report.symbolTypes[t || '(none)'] || 0) + 1;
      const names = ['Name', 'Net', 'GlobalNetName'].map(k => String(SG(c, k) || ''));
      if (!names.includes(FROM)) { const odd = names.find(n => /^(VDD|3V3|\+3\.3V|VDD3V3|\+3V3)$/i.test(n) && n !== FROM); if (odd) report.otherVddLike.push(odd + ' [' + t + ']'); continue; }
      const id = SG(c, 'PrimitiveId'), x = SG(c, 'X'), y = SG(c, 'Y'), rot = SG(c, 'Rotation') || 0, mir = !!SG(c, 'Mirror');
      const isPort = /port/i.test(t);
      let s = null;
      if (isPort) {
        const st = states(c); const d = String(st.PortType || st.Direction || st.PinType || '').toUpperCase();
        const dir = /^OUT/.test(d) ? 'OUT' : /^IN/.test(d) ? 'IN' : 'BI';
        try { s = await eda.sch_PrimitiveComponent.createNetPort(dir, TO, x, y, rot, mir); } catch (e) {}
      } else {
        try { s = await eda.sch_PrimitiveComponent.createNetFlag('Power', TO, x, y, rot, mir); } catch (e) {}
      }
      if (!s) { report.failed.push(t + ' ' + FROM + ' at ' + x + ',' + y + ': new ' + TO + ' not placed - rename it by hand'); continue; }
      let gone = false;
      try { await eda.sch_PrimitiveComponent.delete([id]); gone = true; } catch (e) {}
      if (!gone) { try { await eda.sch_PrimitiveComponent.delete(id); gone = true; } catch (e) {} }
      if (!gone) { report.failed.push(t + ' at ' + x + ',' + y + ': ' + TO + ' placed but the old ' + FROM + ' was not deleted - delete it by hand'); continue; }
      if (isPort) report.ports++; else report.flags++;
    }
    let wires = []; try { wires = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
    for (const w of wires) {
      if (String(SG(w, 'Net') || '') !== FROM) continue;
      const id = SG(w, 'PrimitiveId'); let done = false;
      try { await eda.sch_PrimitiveWire.modify(id, { net: TO }); done = true; } catch (e) {}
      if (!done) { try { const a = w.toAsync(); a.setState_Net(TO); await a.done(); done = true; } catch (e) {} }
      if (done) report.wireCount++; else report.failed.push('wire ' + id + ' still ' + FROM);
    }
    let left = 0; try { left = ((await eda.sch_PrimitiveWire.getAll()) || []).filter(w => String(SG(w, 'Net') || '') === FROM).length; } catch (e) {}
    if (left) report.problems.push(left + ' wires still carry ' + FROM);
    if (report.failed.length) report.problems.push(report.failed.length + ' items not changed - see "failed"');
    const wn = {}; for (const w of wires) { const n = String(SG(w, 'Net') || ''); if (n) wn[n] = (wn[n] || 0) + 1; }
    report.wireNetsOnPage = Object.keys(wn).length + ' nets: ' + Object.keys(wn).sort().slice(0, 60).join(' ');
    report.partsOnPage = comps.filter(c => SG(c, 'Designator')).length;
    if (!report.vddHits.length) delete report.vddHits; else report.vddHits = report.vddHits.slice(0, 6);
    if (!report.flags && !report.ports && !report.wireCount) report.problems.push('nothing named ' + FROM + ' on this page (see symbolTypes / wireNetsOnPage / vddHits). If this is the Reg page, open the Conns page (U1, U2-U4) and run G40 there.');
    if (!report.otherVddLike.length) delete report.otherVddLike;
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.'
      : 'Done on this page. Run G40 on the other page(s), export the netlist (VDD should be gone, VCC = old VCC + 20), then Design > Update PCB.';
    return report;
  }

  return { mode: MODE, problems: ['unknown mode ' + MODE] };
}

  async function show(title, rep) {
    if (rep && typeof rep === 'object' && !Array.isArray(rep)) {
      rep = Object.assign({ extension: 'v1.35.0' }, rep);
      const o = {}; for (const k of ['extension', 'mode', 'problems', 'next']) if (k in rep) o[k] = rep[k];
      for (const k of ['placed', 'wires', 'pinsSeen']) if (rep[k] === 0 || (rep[k] && typeof rep[k] === 'object' && !Object.keys(rep[k]).length)) delete rep[k];
      rep = Object.assign(o, rep);
    }
    const full = JSON.stringify(rep, null, 1);
    try { console.log(title + '\n' + full); } catch (e) {}
    let copied = false;
    try { if (navigator && navigator.clipboard) { await navigator.clipboard.writeText(full); copied = true; } } catch (e) {}
    // one line per item, problems + next first: short enough to fit the window
    let txt = rep && typeof rep === 'object' && !Array.isArray(rep) ? Object.entries(rep).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\n') : String(rep);
    if (txt.length > 2500) txt = txt.slice(0, 2500) + ' ...';
    txt = (copied ? 'FULL REPORT COPIED - just paste it to Claude (Ctrl+V).\n\n' : 'Full report: browser console (F12).\n\n') + txt;
    try { eda.sys_Dialog.showInformationMessage(txt, title); } catch (e) {}
  }
  async function run(mode) {
    try { await show('DTL ' + mode + ' report', await relayBuild(eda, mode)); }
    catch (e) { await show('DTL ' + mode + ' failed', { error: String((e && e.message) || e) }); }
  }
  function activate() {}
  function probeParts() { return run('probe'); }
  function dtlNand2() { return run('dtlnand2'); }
  function dtlDlatch() { return run('dtldlatch'); }
  function dtlMux() { return run('dtl2muxlatch'); }
  function dtlReg16() { return run('dtlreg16'); }
  function dtlRename() { return run('netrename'); }
  function dtlPortFix() { return run('portfix'); }
  function dtlWireFix() { return run('wirefix'); }
  function dtlRebuild16() { return run('rebuild16'); }
  function dtlConns() { return run('conns'); }
  function dtlU2Rewire() { return run('u2rewire'); }
  function dtlSwapSP() { return run('swapsp'); }
  function dtlVccReg() { return run('vccreg'); }
  function dtlVccWire() { return run('vccwire'); }
  function dtlRegLeds() { return run('regleds'); }
  function dtlPcbCapture() { return run('pcbcapture'); }
  function dtlPcbRestore() { return run('pcbrestore'); }
  function dtlPcbCells() { return run('pcbcells'); }
  function dtlPcbFitPlan() { return run('pcbfitplan'); }
  function dtlPcbFit() { return run('pcbfit'); }
  function dtlPcbFitPlan6() { return run('pcbfitplan6'); }
  function dtlPcbFit6() { return run('pcbfit6'); }
  function dtlPcbMcp() { return run('pcbmcp'); }
  function dtlPcbHc() { return run('pcbhc'); }
  function dtlPcbLed() { return run('pcbled'); }
  function dtlPcbLedG() { return run('pcbledg'); }
  function dtlPcbLedF() { return run('pcbledf'); }
  function dtlPcbSpread() { return run('pcbspread'); }
  function dtlPcbPower() { return run('pcbpower'); }
  function dtlVddVcc() { return run('vddvcc'); }
  function dtlLa7() { return run('la7'); }
  function dtlLa8() { return run('la8'); }
  function dtlPcbShowRef() { return run('pcbshowref'); }
  function dtlPcbRebase() { return run('pcbrebase'); }
  function dtlPcbProbe() { return run('pcbprobe'); }
  function dtlPcbHideRef() { return run('pcbhiderefdes'); }
  function dtlRegHC() { return run('reghc'); }
  function dtlLaHeaders() { return run('laheaders'); }
  function dtlThtSwap() { return run('thtswap'); }
  function dtlEspLeds() { return run('espleds'); }
  function dtlHcDecap() { return run('hcdecap'); }
  function dtlGpio2() { return run('gpio2'); }
  function dtlThtSwap2() { return run('thtswap2'); }
  function about() {
    try { eda.sys_Dialog.showInformationMessage('DTL logic v1.35.0. G1 probes the parts. G2: inside the DTL_NAND2 reuse block, draws the gate. G3: place four DTL_NAND2 blocks by hand (2 left, 2 right), then G3 wires the D latch.', 'About'); } catch (e) {}
  }
  return { activate, probeParts, dtlNand2, dtlDlatch, dtlMux, dtlReg16, dtlRename, dtlPortFix, dtlWireFix, dtlRebuild16, dtlConns, dtlU2Rewire, dtlSwapSP, dtlVccReg, dtlVccWire, dtlRegLeds, dtlPcbCapture, dtlPcbRestore, dtlPcbCells, dtlPcbFitPlan, dtlPcbFit, dtlPcbFitPlan6, dtlPcbFit6, dtlPcbMcp, dtlPcbHc, dtlPcbLed, dtlPcbLedG, dtlPcbLedF, dtlPcbSpread, dtlPcbPower, dtlPcbRebase, dtlPcbProbe, dtlPcbHideRef, dtlRegHC, dtlLaHeaders, dtlThtSwap, dtlEspLeds, dtlHcDecap, dtlGpio2, dtlThtSwap2, dtlVddVcc, dtlPcbShowRef, dtlLa7, dtlLa8, about };
})();
