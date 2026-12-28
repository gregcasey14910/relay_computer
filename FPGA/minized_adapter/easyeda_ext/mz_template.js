/* MiniZed_Adapter: EasyEDA Pro builder. __DATA__ is filled in by build_eext.py from design.py. M1 / M2 code comes from the ALU extension. */
async function mzBuild(eda, MODE) {
  const DATA = __DATA__;
  const report = { mode: MODE, placed: 0, wires: 0, flags: 0, problems: [] };
  const SG = (o, k) => { try { return o['getState_' + k](); } catch (e) { return undefined; } };
  const norm = s => String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const snap10 = v => Math.round(v / 10) * 10;
  const msg = e => String((e && e.message) || e);
  const ALIAS = { A: ['A', 'ANODE', 'P'], K: ['K', 'C', 'CATHODE', 'N'] };
  const devCache = {};

  async function device(key) {
    if (key in devCache) return devCache[key];
    const [lcsc, mpn] = DATA.lib[key];
    const tryL = async (...a) => { try { const f = await eda.lib_Device.getByLcscIds(...a); return Array.isArray(f) ? f : (f ? [f] : []); } catch (e) { return []; } };
    let list = await tryL(lcsc, undefined, true);
    if (!list.length) list = await tryL(lcsc);
    if (!list.length) {   // keyword search, keep only hits that carry this exact LCSC number (or exact MPN)
      const vals = o => { const v = []; const walk = x => { if (x && typeof x === 'object') Object.values(x).forEach(walk); else if (x != null) v.push(String(x).toUpperCase().trim()); }; walk(o); return v; };
      for (const kw of [lcsc, mpn]) {
        let res = null; try { res = await eda.lib_Device.search(kw); } catch (e) {}
        const hits = Array.isArray(res) ? res : (res && Array.isArray(res.list) ? res.list : []);
        const mine = hits.filter(h => vals(h).includes(lcsc.toUpperCase()) || vals(h).includes(mpn.toUpperCase()));
        if (mine.length) { list = mine; report.searched = Object.assign(report.searched || {}, { [key]: 'found by search "' + kw + '"' }); break; }
      }
    }
    const hasFoot = it => Object.keys(it || {}).some(k => /foot/i.test(k) && it[k] && JSON.stringify(it[k]) !== '""' && JSON.stringify(it[k]) !== '{}');
    const item = list.find(hasFoot) || list[0] || null;
    if (!item) report.problems.push(key + ': LCSC ' + lcsc + ' (' + mpn + ') not found in the library - nothing substituted');
    else if (!item.libraryUuid) { try { item.libraryUuid = await eda.lib_LibrariesList.getSystemLibraryUuid(); } catch (e) {} }
    devCache[key] = item;
    return item;
  }

  async function pinsOf(comp) {
    let pins = null;
    try { pins = await eda.sch_PrimitiveComponent.getAllPinsByPrimitiveId(comp.getState_PrimitiveId()); } catch (e) {}
    if (!pins || !pins.length) { try { pins = await comp.getAllPins(); } catch (e) {} }
    return (pins || []).map(p => ({ name: String(SG(p, 'PinName') ?? p.pinName ?? ''), number: String(SG(p, 'PinNumber') ?? p.pinNumber ?? ''),
      x: SG(p, 'X') ?? p.x, y: SG(p, 'Y') ?? p.y }));
  }

  function findPin(pins, want) {
    if (/^\d+$/.test(want)) return pins.find(p => norm(p.number) === norm(want)) || null;
    const sign = { A: '+', K: '-' }[want], al = (ALIAS[want] || [want]).map(norm);
    return pins.find(p => (sign && String(p.name).trim() === sign) || (norm(p.name) && al.includes(norm(p.name)))) || null;   // by NAME only
  }

  async function create(key, x, y, rot) {
    const dev = await device(key); if (!dev) return null;
    try { return (await eda.sch_PrimitiveComponent.create(dev, x, y, undefined, rot || 0, false, true, true)) || null; }
    catch (e) { report.problems.push(key + ': create failed: ' + msg(e)); return null; }
  }
  async function setRef(c, ref) {
    try { await eda.sch_PrimitiveComponent.modify(c.getState_PrimitiveId(), { designator: ref }); return; } catch (e) {}
    try { const a = c.toAsync(); a.setState_Designator(ref); await a.done(); } catch (e) { report.problems.push(ref + ': designator not set - set it by hand'); }
  }
  const wantsOf = key => { const refs = DATA.parts.filter(p => p.key === key).map(p => p.ref);
    return [...new Set(DATA.conn.filter(c => refs.includes(c.ref)).map(c => c.pin))]; };

  // ---------------- M1 probe ----------------
  if (MODE === 'probe') {
    report.pinsSeen = {};
    const tmp = []; let x = -3000;
    for (const key of Object.keys(DATA.lib)) {
      const c = await create(key, x, -3000, 0); x += 600;
      if (!c) continue;
      tmp.push(c.getState_PrimitiveId());
      const ps = await pinsOf(c);
      const miss = wantsOf(key).filter(w => !findPin(ps, w));
      report.pinsSeen[key + ' ' + DATA.lib[key][0]] = (miss.length ? 'MISSING ' + miss.join(',') + ' | ' : 'OK | ') + ps.map(p => p.number + ':' + p.name).join(' ');
      if (miss.length) report.problems.push(key + ': pins not found: ' + miss.join(', '));
    }
    try { if (tmp.length) await eda.sch_PrimitiveComponent.delete(tmp); } catch (e) { report.problems.push('probe parts not deleted (far bottom-left) - delete them by hand'); }
    report.next = report.problems.length ? 'Send this report to Claude. Do not run M2 yet.' : 'All parts and pins found. Next: M2 on the empty page.';
    return report;
  }

  // ---------------- M2 draw ----------------
  if (MODE === 'draw') {
    // refuse a page that is not empty (the sheet frame does not count)
    // only parts with a designator count: the sheet frame / title block has none
    let nComp = 0, nWire = 0; const seen = [];
    try { for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
      const d = String(SG(c, 'Designator') || ''), t = String(SG(c, 'ComponentType') || ''), nm = String(SG(c, 'Name') || '');
      seen.push((d || '-') + '/' + (nm || '-') + '/' + (t || '-'));
      if (d) nComp++; } } catch (e) {}
    report.pageItems = seen;
    try { nWire = ((await eda.sch_PrimitiveWire.getAll()) || []).length; } catch (e) {}
    if (nComp || nWire) { report.problems.push('this page is not empty (' + nComp + ' parts, ' + nWire + ' wires: ' + seen.join(', ') + ') - Ctrl+A, Delete, then run M2 again. Nothing was placed.'); return report; }

    // the sheet frame: report what it says about itself (position / size), for diagnosis
    try { for (const c of (await eda.sch_PrimitiveComponent.getAll()) || []) {
      if (String(SG(c, 'Designator') || '')) continue;
      const st = {}; for (let o = c; o && o !== Object.prototype; o = Object.getPrototypeOf(o))
        for (const k of Object.getOwnPropertyNames(o)) if (k.startsWith('getState_') && !(k.slice(9) in st)) {
          try { const v = c[k](); if (v == null || typeof v !== 'object' || Array.isArray(v)) st[k.slice(9)] = v; } catch (e) {} }
      (report.frame = report.frame || []).push(st);
    } } catch (e) {}

    // 1a. measure every symbol: place one of each (key, rotation) far away, read pin offsets, delete again
    const shape = {}, tmpIds = [];
    for (const p of DATA.parts) {
      const k = p.key + '@' + (p.rot || 0); if (k in shape) continue;
      const c = await create(p.key, -20000, -20000, p.rot); if (!c) { shape[k] = null; continue; }
      tmpIds.push(c.getState_PrimitiveId());
      const ox = SG(c, 'X') ?? -20000, oy = SG(c, 'Y') ?? -20000;
      shape[k] = (await pinsOf(c)).map(q => Object.assign({}, q, { x: q.x - ox, y: q.y - oy }));
    }
    try { if (tmpIds.length) await eda.sch_PrimitiveComponent.delete(tmpIds); } catch (e) { report.problems.push('measuring parts left at (-20000,-20000) - delete them by hand'); }

    // 1b. footprint box of each part = its pins + stubs + room for the net name / power flag at the stub end
    const dirFor = (ps, pin) => {
      const xs = ps.map(q => q.x), ys = ps.map(q => q.y), eq = (a, b) => Math.abs(a - b) < 0.6;
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (ps.length === 2) { const q = ps.find(z => z !== pin) || pin; const dx = pin.x - q.x, dy = pin.y - q.y;
        return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1]; }
      if (eq(x0, x1)) return [Math.sign(pin.x) || -1, 0];
      if (eq(y0, y1)) return [0, Math.sign(pin.y) || 1];
      if (eq(pin.x, x0)) return [-1, 0]; if (eq(pin.x, x1)) return [1, 0];
      return eq(pin.y, y1) ? [0, 1] : [0, -1];
    };
    const boxOf = p => {
      const ps = shape[p.key + '@' + (p.rot || 0)]; if (!ps || !ps.length) return null;
      const many = ps.length > 4, xs = [], ys = [];
      for (const q of ps) { xs.push(q.x); ys.push(q.y); }
      for (const cn of DATA.conn.filter(c => c.ref === p.ref)) {
        const pin = findPin(ps, cn.pin); if (!pin) continue;
        const d = dirFor(ps, pin);
        const pow = DATA.power.includes(cn.net) || DATA.ground.includes(cn.net);
        const reach = (many ? 80 : 30) + (pow ? 40 : 8 + 6 * cn.net.length);
        xs.push(pin.x + d[0] * reach + (d[0] ? 0 : 15)); xs.push(pin.x + (d[0] ? 0 : -15));
        ys.push(pin.y + d[1] * reach + (d[1] ? 0 : 8)); ys.push(pin.y + (d[1] ? 0 : -8));
      }
      const pad = 15;
      return { l: Math.min(...xs) - pad, r: Math.max(...xs) + pad, b: Math.min(...ys) - pad, t: Math.max(...ys) + pad };
    };
    // 1c. pack the design's rows (top to bottom, left to right) into the smallest standard sheet that holds them
    const rowsY = [...new Set(DATA.parts.map(p => p.y))].sort((a, b) => b - a);
    const rowParts = [];   // consecutive rows of 2-pin parts flow together as one stream
    for (const y of rowsY) {
      const row = DATA.parts.filter(p => p.y === y).sort((a, b) => a.x - b.x);
      const two = r => r.every(p => (shape[p.key + '@' + (p.rot || 0)] || []).length === 2);
      if (rowParts.length && two(row) && two(rowParts[rowParts.length - 1])) rowParts[rowParts.length - 1].push(...row);
      else rowParts.push(row);
    }
    const SHEETS = [['A4', 1169, 827], ['A3', 1654, 1169], ['A2', 2339, 1654], ['A1', 3311, 2339], ['A0', 4681, 3311]];
    const pack = W => {   // returns { pos: {ref: [x,y]}, w, h }
      const pos = {}; let yTop = 0, maxW = 0;
      for (const row of rowParts) {
        let x = 0, rowH = 0, line = [];
        const flush = () => { for (const [p, bx, px] of line) pos[p.ref] = [px - bx.l, yTop - bx.t]; yTop -= rowH + 25; maxW = Math.max(maxW, x); x = 0; rowH = 0; line = []; };
        for (const p of row) {
          const bx = boxOf(p) || { l: -20, r: 20, b: -20, t: 20 };
          const w = bx.r - bx.l, h = bx.t - bx.b;
          if (x && x + w > W) flush();
          line.push([p, bx, x]); x += w + 10; rowH = Math.max(rowH, h);
        }
        if (line.length) flush();
      }
      return { pos, w: maxW, h: -yTop };
    };
    let chosen = null;
    for (const [name, sw, sh] of SHEETS) {
      const W = sw - 120, H = sh - 120 - 110;          // margins + title block strip along the bottom
      const r = pack(W); if (r.w <= W && r.h <= H) { chosen = { name, sw, sh, ...r }; break; }
    }
    if (!chosen) { const [name, sw, sh] = SHEETS[SHEETS.length - 1]; chosen = { name, sw, sh, ...pack(sw - 120) }; report.problems.push('drawing is larger than A0'); }
    report.sheet = 'needs ' + chosen.name + ' or larger (drawing ' + Math.round(chosen.w) + ' x ' + Math.round(chosen.h) + ' units of 10 mil)';
    // the page's own frame: its name gives the size (e.g. NO_A4), its X/Y is the bottom-right corner
    const fr = (report.frame || []).find(f => /A[0-4]/i.test(String(f.Name || '')) && f.X != null && f.Y != null);
    const frSize = fr && SHEETS.find(s => s[0] === String(fr.Name).toUpperCase().match(/A[0-4]/)[0]);
    let offX, offY;
    if (frSize) {
      const [name, sw, sh] = frSize, W = sw - 120, H = sh - 120 - 110;
      const r = pack(W);   // pack to the frame's own width
      if (r.w > W || r.h > H) {
        report.problems.push('the page is ' + name + ' but the drawing ' + report.sheet + '. Set the sheet size to ' + chosen.name +
          ' or larger, then run M2 again. Nothing was placed.');
        return report;
      }
      chosen = { name, sw, sh, ...r };
      offX = snap10(fr.X - sw + 60 + (W - r.w) / 2);              // centred left-right inside the frame
      offY = snap10(fr.Y + 110 + 60 + H - (H - r.h) / 2);          // centred in the space above the title block
      report.sheet += '; placed inside the ' + name + ' frame';
    } else {   // no frame found: centre on the origin
      offX = snap10(-chosen.w / 2); offY = snap10(chosen.h / 2 + 55);
      report.sheet += '; no sheet frame found, centred on the origin';
    }
    for (const p of DATA.parts) if (chosen.pos[p.ref]) { p.x = snap10(chosen.pos[p.ref][0] + offX); p.y = snap10(chosen.pos[p.ref][1] + offY); }

    // 1d. place every part, read its pins
    const placed = {};
    for (const p of DATA.parts) {
      const c = await create(p.key, p.x, p.y, p.rot);
      if (!c) { report.problems.push(p.ref + ': not placed'); continue; }
      await setRef(c, p.ref); report.placed++;
      placed[p.ref] = { c, ps: await pinsOf(c), cx: SG(c, 'X'), cy: SG(c, 'Y') };
    }
    const allPins = [];
    for (const [ref, o] of Object.entries(placed)) for (const p of o.ps) allPins.push({ ref, number: p.number, x: p.x, y: p.y });

    // 2. a stub on every connected pin, pointing away from the part's origin; labels staggered (short / long) per side
    const failed = {};
    const onS = (px, py, [x1, y1, x2, y2]) => px >= Math.min(x1, x2) - 0.6 && px <= Math.max(x1, x2) + 0.6 && py >= Math.min(y1, y2) - 0.6 && py <= Math.max(y1, y2) + 0.6;
    for (const p of DATA.parts) {
      const o = placed[p.ref]; if (!o) continue;
      const rows = [];
      // direction out of the part: 2-pin parts along their axis; one column/row of pins away from the part origin;
      // otherwise (DIP) by the edge of the pin box the pin sits on
      const xs = o.ps.map(q => q.x), ys = o.ps.map(q => q.y), eq = (a, b) => Math.abs(a - b) < 0.6;
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const dirOf = pin => {
        if (o.ps.length === 2) { const q = o.ps.find(z => z !== pin) || pin; const dx = pin.x - q.x, dy = pin.y - q.y;
          return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1]; }
        if (eq(x0, x1)) return [Math.sign(pin.x - o.cx) || -1, 0];
        if (eq(y0, y1)) return [0, Math.sign(pin.y - o.cy) || 1];
        if (eq(pin.x, x0)) return [-1, 0]; if (eq(pin.x, x1)) return [1, 0];
        return eq(pin.y, y1) ? [0, 1] : [0, -1];
      };
      for (const cn of DATA.conn.filter(c => c.ref === p.ref)) {
        const pin = findPin(o.ps, cn.pin);
        if (!pin) { report.problems.push(p.ref + ' pin ' + cn.pin + ' (' + cn.net + ') not found - not drawn'); continue; }
        const dir = dirOf(pin);
        rows.push({ cn, pin, dir, side: dir.join(',') });
      }
      const many = o.ps.length > 4;
      for (const side of [...new Set(rows.map(r => r.side))]) {
        const mine = rows.filter(r => r.side === side).sort((a, b) => (b.pin.y - a.pin.y) || (a.pin.x - b.pin.x));
        mine.forEach((r, i) => {
          const len = many ? [30, 80][i % 2] : 30;
          r.ln = [r.pin.x, r.pin.y, snap10(r.pin.x + r.dir[0] * len), snap10(r.pin.y + r.dir[1] * len)];
        });
      }
      for (const r of rows) {
        const hit = allPins.filter(q => !(q.ref === p.ref && q.number === r.pin.number) && onS(q.x, q.y, r.ln));
        if (hit.length) { report.problems.push('stub ' + p.ref + '-' + r.cn.pin + ' ' + r.cn.net + ' would run over ' + hit.map(q => q.ref + '-' + q.number).join(', ') + ' - not drawn'); continue; }
        const pow = DATA.power.includes(r.cn.net) ? 'Power' : DATA.ground.includes(r.cn.net) ? 'Ground' : null;
        let w = null, err = '';
        try { w = await eda.sch_PrimitiveWire.create(r.ln, r.cn.net); } catch (e) { err = msg(e); }
        if (!w && pow) { try { w = await eda.sch_PrimitiveWire.create(r.ln); } catch (e) { err = err || msg(e); } }
        if (!w) {
          // retry without snapping: the stub keeps the pin's own coordinates exactly (off-grid pins)
          const len = Math.abs(r.ln[2] - r.ln[0]) + Math.abs(r.ln[3] - r.ln[1]) || 40;
          const ln2 = [r.pin.x, r.pin.y, r.pin.x + r.dir[0] * len, r.pin.y + r.dir[1] * len];
          try { w = await eda.sch_PrimitiveWire.create(ln2, r.cn.net); } catch (e) { err = err || msg(e); }
          if (w) { r.ln = ln2; report.offGrid = (report.offGrid || 0) + 1; }
        }
        if (!w) {
          (failed[p.ref] = failed[p.ref] || []).push(r.cn.pin);
          if (!report.firstFail) report.firstFail = { pin: p.ref + '-' + r.cn.pin, net: r.cn.net, line: r.ln, pinXY: [r.pin.x, r.pin.y],
            part: [o.cx, o.cy], error: err || '(create returned nothing)' };
          continue;
        }
        report.wires++;
        if (pow) {
          let f = null;
          const rot = r.dir[0] ? (r.dir[0] > 0 ? 270 : 90) : (r.dir[1] > 0 ? 0 : 180);
          try { f = await eda.sch_PrimitiveComponent.createNetFlag(pow, r.cn.net, r.ln[2], r.ln[3], pow === 'Ground' ? (rot + 180) % 360 : rot, false); } catch (e) {}
          if (!f) { try { f = await eda.sch_PrimitiveComponent.createNetFlag(pow, r.cn.net, r.ln[2], r.ln[3], 0, false); } catch (e) {} }
          if (f) report.flags++; else report.problems.push(r.cn.net + ' flag not placed at ' + p.ref + '-' + r.cn.pin + ' - add it at the stub end by hand');
        }
      }
    }

    for (const [ref, pins] of Object.entries(failed)) report.problems.push('wires failed on ' + ref + ' (' + pins.length + ' pins): ' + pins.join(','));

    // 3. read back: every signal net should now exist on some wire
    const want = [...new Set(DATA.conn.map(c => c.net))].filter(n => !DATA.power.includes(n) && !DATA.ground.includes(n));
    let have = [];
    for (let t = 0; t < 8; t++) {
      if (t) await new Promise(r => setTimeout(r, 400));
      let ws = []; try { ws = (await eda.sch_PrimitiveWire.getAll()) || []; } catch (e) {}
      have = ws.map(w => String(SG(w, 'Net') || ''));
      if (want.every(n => have.includes(n))) break;
    }
    const missing = want.filter(n => !have.includes(n));
    if (missing.length) report.problems.push('nets not found on any wire after drawing: ' + missing.slice(0, 30).join(', ') + (missing.length > 30 ? ' ...' : ''));
    report.expected = { parts: DATA.parts.length, pinConnections: DATA.conn.length, signalNets: want.length };
    report.next = report.problems.length ? 'Send this report to Claude.' : 'Done. Save, then Export > Netlist (Protel) and send it to Claude for the check.';
    return report;
  }

  // ---------------- M3 check (changes nothing) / M4 place (PCB editor) ----------------
  // Every pad has a target position in design.py. The footprint is read from the board, the rotation (0/90/180/270) that puts
  // every pad on its target is chosen, LEDs are matched by NET (anode net / GND), so pin numbering cannot turn one round.
  // Nothing moves unless every part fits.
  if (MODE === 'drc') {   // M7: run the design rule check, report a short list
    delete report.placed; delete report.wires; delete report.flags; if (!eda.pcb_Drc) { report.problems.push('this is not a PCB'); return report; }
    try { report.passed = await eda.pcb_Drc.check(true, false, false); } catch (e) { report.problems.push('DRC did not run: ' + msg(e)); }
    try { const l = await eda.pcb_Drc.check(true, true, true); 
      // the answer is a tree: group > kind or net > single errors
      const order = g => /connection/i.test(g.name) ? 0 : /physical/i.test(g.name) ? 1 : 2, S = [...l].sort((a, b) => order(a) - order(b)); report.counts = {}; report.details = {};
      const strip = (v, d = 0) => { if (v === null || typeof v !== 'object') return typeof v === 'number' ? Math.round(v * 10) / 10 : v; if (d > 4) return '..'; if (Array.isArray(v)) return v.slice(0, 6).map(x => strip(x, d + 1));
        const o = {}; for (const [k, x] of Object.entries(v)) if (!/^(visible|errorType|errorObjType|globalIndex|uuid|parentId)$/i.test(k) && x !== null && x !== '') o[k] = strip(x, d + 1); return o; };
      for (const G of S) { const subs = G.list || []; report.counts[G.name] = Object.fromEntries(subs.map(q => [q.name, (q.list || [1]).length]));
        report.details[G.name] = subs.slice(0, order(G) ? 2 : 3).map(q => q.name + ': ' + (q.list || [q]).slice(0, 2).map(e => JSON.stringify(strip(e)).slice(0, order(G) ? 330 : 520)).join(' || ')); } try { console.log('DRC full list', JSON.stringify(l)); } catch (e) {} } catch (e) { report.listError = msg(e); }
    // is every track and via of the design on the board?
    try { const C = DATA.route, ln = (await eda.pcb_PrimitiveLine.getAll()).map(o => ({ n: SG(o, 'Net'), L: String(SG(o, 'Layer')), a: SG(o, 'StartX'), b: SG(o, 'StartY'), c: SG(o, 'EndX'), d: SG(o, 'EndY'), w: SG(o, 'LineWidth') })).filter(o => o.L === '1' || o.L === '2');
      const dist = (x, y, s) => { const l = (s.c - s.a) ** 2 + (s.d - s.b) ** 2, u = l ? Math.max(0, Math.min(1, ((x - s.a) * (s.c - s.a) + (y - s.b) * (s.d - s.b)) / l)) : 0; return Math.hypot(x - s.a - u * (s.c - s.a), y - s.b - u * (s.d - s.b)); };
      const lost = C.tracks.filter(([n, L, a, b, c, d]) => [.02, .25, .5, .75, .98].some(u => !ln.some(s => s.n === n && s.L === String(L) && dist(a + u * (c - a), b + u * (d - b), s) < 1)));
      const vs = await eda.pcb_PrimitiveVia.getAll(), lostV = C.vias.filter(v => !vs.some(o => SG(o, 'Net') === v[0] && Math.hypot(SG(o, 'X') - v[1], SG(o, 'Y') - v[2]) < 1));
      report.compare = { onBoard: ln.length, design: C.tracks.length, noNet: ln.filter(s => !s.n).length, missingTracks: lost.length, missingVias: lostV.length, first: lost.slice(0, 4).map(t => t.join(' ')) }; } catch (e) { report.compareError = msg(e); }
    report.next = report.passed ? 'No errors. Save, then send Claude a screenshot.' : 'Send this report to Claude.'; return report;
  }
  if (MODE === 'silkProbe') {   // M9: where do the LED outlines live? Reads only.
    delete report.placed; delete report.wires; delete report.flags; const t = async f => { try { return await f(); } catch (e) { return 'ERR ' + msg(e); } }, cut = (v, n) => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? 'undefined' : s.slice(0, n); };
    const all = await t(() => eda.pcb_PrimitiveComponent.getAll()); if (!Array.isArray(all)) { report.problems.push('this is not a PCB'); return report; }
    const F = eda.lib_Footprint, LL = eda.lib_LibrariesList || {}, LV = eda.sys_FileManager || {}; report.libs = {}; for (const k of ['getSystemLibraryUuid', 'getPersonalLibraryUuid', 'getProjectLibraryUuid']) report.libs[k] = LL[k] ? cut(await t(() => LL[k]()), 60) : 'no such command';
    report.commands = { getSource: !!(F && F.getDocumentSource), updateSource: !!(F && F.updateDocumentSource), docFootprints: !!LV.getDocumentFootprintSources, setDocumentSource: !!LV.setDocumentSource };
    const silk = src => { const l = String(src).split(/\r?\n/), hit = l.filter(x => !/PAD/.test(x) && (/^\["(POLY|FILL|STRING|ARC|LINE)",[^\[]*?,3,/.test(x) || /"layerId":\s*3\b/.test(x))); return { chars: String(src).length, lines: l.length, silkLines: hit.length, head: cut(l[0], 90), samples: hit.slice(0, 2).map(x => x.slice(0, 220)) }; };
    const seen = {}; report.leds = {};
    for (const p of DATA.parts.filter(q => /^LED/.test(q.key))) { if (seen[p.key]) continue; const c = all.find(o => SG(o, 'Designator') === p.ref); if (!c) continue; seen[p.key] = 1; const f = SG(c, 'Footprint'), r = report.leds[p.key + ' ' + p.ref] = { footprint: cut(f, 160) };
      if (f && F && F.getDocumentSource) for (const lib of [...new Set([f.libraryUuid, report.libs.getProjectLibraryUuid])]) { const s = await t(() => F.getDocumentSource(f.uuid, lib)); r['source in ' + String(lib).slice(0, 8)] = typeof s === 'string' && s.length > 200 ? silk(s) : cut(s, 90); if (typeof s === 'string') console.log(p.key, lib, s); } }
    if (LV.getDocumentFootprintSources) { const d = await t(() => LV.getDocumentFootprintSources()); report.docFootprints = Array.isArray(d) ? d.length + ' ' + cut(d.map(x => Object.keys(x))[0], 100) : cut(d, 120); const one = Array.isArray(d) && d.find(x => /LED/i.test(JSON.stringify(x))); if (one) report.docSample = silk(one.documentSource || JSON.stringify(one)); }
    const d = await t(() => LV.getDocumentSource()); report.pcbSource = typeof d === 'string' ? { chars: d.length, ledLines: d.split(/\r?\n/).filter(x => /LED1"/.test(x)).slice(0, 3).map(x => x.slice(0, 260)) } : cut(d, 90);
    const at = await t(() => eda.pcb_PrimitiveAttribute.getAll()); if (Array.isArray(at)) report.names = at.filter(o => /^LED\d+$/.test(String(SG(o, 'Value')))).length + ' LED name texts';
    report.next = 'Nothing was changed. Send this report to Claude.'; return report;
  }
  // M10: take the silkscreen out of the project's own LED footprints, hide the LED names, print where + is. M11 puts it all back.
  if (MODE === 'silkOff' || MODE === 'silkOn') {
    delete report.placed; delete report.wires; delete report.flags; const OFF = MODE === 'silkOff', F = eda.lib_Footprint, ST = eda.sys_Storage, A = eda.pcb_PrimitiveAttribute, KEY = 'mzLedFootprints';
    let all = []; try { all = await eda.pcb_PrimitiveComponent.getAll(); } catch (e) {} const leds = DATA.parts.filter(q => /^LED/.test(q.key)).map(p => all.find(o => SG(o, 'Designator') === p.ref)).filter(Boolean);
    const stop = t => { report.problems.push(t + ' Nothing was changed.'); report.next = 'Send this report to Claude.'; return report; };
    if (leds.length !== 22) return stop('found ' + leds.length + ' of 22 LEDs - open the PCB.'); if (!F || !F.updateDocumentSource || !ST) return stop('this EasyEDA has no command to change a footprint.');
    const isSilk = l => { const m = /^\{"type":"([A-Z_0-9]+)"/.exec(l); return !!m && ['POLY', 'FILL', 'ARC', 'CIRCLE', 'STRING', 'IMAGE', 'LINE'].includes(m[1]) && /"layerId":3[,}]/.test(l); };
    const rest = s => s.split(/\r?\n/).filter(l => l.trim() && !isSilk(l) && !/^\{"type":"DOCHEAD"/.test(l)).map(l => l.replace(/"ticket":\d+/, '')).sort().join('\n'), nSilk = s => s.split(/\r?\n/).filter(isSilk).length;
    const pads = s => s.split(/\r?\n/).filter(l => /^\{"type":"PAD"/.test(l)).length;
    const fps = {}; for (const c of leds) { const f = SG(c, 'Footprint'); if (f && f.uuid) fps[f.uuid] = f; }
    let kept = {}; try { kept = JSON.parse(await ST.getExtensionUserConfig(KEY) || '{}'); } catch (e) {}
    const plan = []; for (const f of Object.values(fps)) { let s = ''; try { s = await F.getDocumentSource(f.uuid, f.libraryUuid); } catch (e) {} if (!s) return stop('cannot read footprint ' + f.name + '.');
      if (OFF) { if (!nSilk(s)) { plan.push({ f, s, to: null }); continue; } if (pads(s) !== 2) return stop(f.name + ' has ' + pads(s) + ' pads, expected 2.'); plan.push({ f, s, to: s.split('\n').filter(l => !isSilk(l)).join('\n') }); kept[f.uuid] = s; }
      else { if (!kept[f.uuid]) return stop('no saved outline for ' + f.name + '.'); plan.push({ f, s, to: kept[f.uuid] }); } }
    if (OFF) { let ok = false; try { await ST.setExtensionUserConfig(KEY, JSON.stringify(kept)); ok = await ST.getExtensionUserConfig(KEY) === JSON.stringify(kept); } catch (e) { report.storeError = msg(e); } if (!ok) return stop('could not save a copy of the old footprints.'); }
    const names = (await A.getAll()).filter(o => /^LED\d+$/.test(String(SG(o, 'Value'))) && SG(o, 'Key') === 'Designator'); let n = 0; for (const o of names) { try { if (await A.modify(SG(o, 'PrimitiveId'), { valueVisible: !OFF })) n++; } catch (e) { report.nameError = msg(e); } } report.names = n + ' LED names ' + (OFF ? 'hidden' : 'shown');
    const note = DATA.pcb.silk.find(t => /^ALL LEDs/.test(t[0])), S = eda.pcb_PrimitiveString, have = (await S.getAll()).some(o => SG(o, 'Text') === note[0]); if (OFF && note && !have) { try { await S.create(3, note[1], note[2], note[0], 'default', note[3], 6, 5, note[4], false, 0, false, false); report.note = 'added'; } catch (e) { report.problems.push('text not made: ' + note[0]); } } else report.note = have ? 'was there' : '-';
    report.footprints = []; report.ways = {}; const wait = ms => new Promise(r => setTimeout(r, ms)), read = async f => { try { return await F.getDocumentSource(f.uuid, f.libraryUuid) || ''; } catch (e) { return ''; } };
    const FM = eda.sys_FileManager, EC = eda.dmt_EditorControl, isThis = (t, f) => { const h = String(t || '').split('\n')[0]; return /"docType":"FOOTPRINT"/.test(h) && h.includes(f.uuid); };
    // way 1 and 2: write to the library. Way 3: open the footprint in its editor, write there, save, close
    const WAYS = [['library', async (f, to) => F.updateDocumentSource(f.uuid, f.libraryUuid, to)], ['project', async (f, to) => F.updateDocumentSource(f.uuid, 'project', to)],
      ['editor', async (f, to) => { const tab = await F.openInEditor(f.uuid, f.libraryUuid) || await F.openInEditor(f.uuid, 'project'); if (!tab) return 'did not open'; let out = 'not the footprint in front';
        try { let src = ''; for (let i = 0; i < 24; i++) { await wait(400); try { src = await FM.getDocumentSource(); } catch (e) { src = ''; } if (isThis(src, f)) break; }
          if (isThis(src, f)) { const t2 = OFF ? src.split('\n').filter(l => !isSilk(l)).join('\n') : to; if (isThis(await FM.getDocumentSource(), f)) { const r1 = await FM.setDocumentSource(t2); await wait(500);
            let r2 = 'no save'; const chk = await FM.getDocumentSource(); if (isThis(chk, f) && nSilk(chk) === nSilk(to) && pads(chk) === 2) r2 = await eda.pcb_Document.save(); await wait(700); out = 'set ' + r1 + ', silk ' + nSilk(chk) + ', save ' + r2; } }
        } finally { try { await EC.closeDocument(tab); } catch (e) {} await wait(300); } return out; }]];
    for (const { f, s, to } of plan) { if (to === null) { report.footprints.push(f.name + ': no outline any more'); continue; }
      let now = s, good = false; const log = []; for (const [w, go] of WAYS) { let r; try { r = await go(f, to); } catch (e) { r = msg(e); } now = await read(f); good = !!now && rest(now) === rest(to) && nSilk(now) === nSilk(to); log.push(w + ': ' + r); if (good) break; }
      report.ways[f.name] = log; report.footprints.push(f.name + ': ' + nSilk(s) + ' -> ' + nSilk(now) + ' silk items, pads ' + pads(now) + (good ? ', OK' : ', NOT as wanted'));
      if (!good) { report.problems.push(f.name + ' did not change as wanted'); if (nSilk(now) === nSilk(to)) report.differs = { want: rest(to).split('\n').filter(l => !rest(now).includes(l)).slice(0, 2).map(l => l.slice(0, 200)), got: rest(now).split('\n').filter(l => !rest(to).includes(l)).slice(0, 2).map(l => l.slice(0, 200)) }; } }
    report.next = 'Save, close the PCB, press F5, open it again. If the outlines still show: select all LEDs, right-click, Update Footprint from Library. Then M7.'; return report;
  }
  if (MODE === 'repair') {   // M8: put back missing tracks and vias, make anew the vias that the DRC calls disconnected, tracks wider than 100 mil to 98.4
    delete report.placed; delete report.wires; delete report.flags; const C = DATA.route, LP = eda.pcb_PrimitiveLine, VP = eda.pcb_PrimitiveVia, D = eda.pcb_Document;
    if (!LP || !VP) { report.problems.push('this is not a PCB'); return report; }
    const lines = async () => (await LP.getAll()).map(o => ({ id: SG(o, 'PrimitiveId'), n: SG(o, 'Net'), L: String(SG(o, 'Layer')), a: SG(o, 'StartX'), b: SG(o, 'StartY'), c: SG(o, 'EndX'), d: SG(o, 'EndY'), w: SG(o, 'LineWidth') })).filter(o => o.L === '1' || o.L === '2');
    const vias = async () => (await VP.getAll()).map(o => ({ id: SG(o, 'PrimitiveId'), n: SG(o, 'Net'), x: SG(o, 'X'), y: SG(o, 'Y'), hole: SG(o, 'HoleDiameter'), dia: SG(o, 'Diameter'), type: SG(o, 'ViaType') }));
    const dist = (x, y, s) => { const l = (s.c - s.a) ** 2 + (s.d - s.b) ** 2, u = l ? Math.max(0, Math.min(1, ((x - s.a) * (s.c - s.a) + (y - s.b) * (s.d - s.b)) / l)) : 0; return Math.hypot(x - s.a - u * (s.c - s.a), y - s.b - u * (s.d - s.b)); };
    const lostT = l => C.tracks.filter(([n, L, a, b, c, d]) => [.02, .25, .5, .75, .98].some(u => !l.some(s => s.n === n && s.L === String(L) && dist(a + u * (c - a), b + u * (d - b), s) < 1)));
    const at = (vs, v) => vs.filter(o => Math.hypot(o.x - v[1], o.y - v[2]) < 1);
    const ln = await lines(), vs = await vias(), lt = lostT(ln); if (ln.length < 200) { report.problems.push('only ' + ln.length + ' tracks on the board: run M6 instead. Nothing was changed.'); return report; }
    let cut = []; try { const t = await eda.pcb_Drc.check(true, false, true); for (const G of t) if (/connection/i.test(G.name)) cut = (G.list || []).map(q => q.name); } catch (e) { report.drcError = msg(e); }
    report.disconnectedBefore = cut;
    const fix = C.vias.filter(v => v[0] !== 'GND' && (cut.includes(v[0]) || !at(vs, v).some(o => o.n === v[0]))), gone = C.vias.filter(v => !at(vs, v).length), noNet = C.vias.filter(v => at(vs, v).length && !at(vs, v).some(o => o.n === v[0]));
    report.found = { tracksMissing: lt.length, viasMissing: gone.length, missing: gone.slice(0, 30).map(v => v.join(' ')), viasWithWrongNet: noNet.map(v => v[0] + ' is ' + at(vs, v)[0].n), sample: fix.length ? at(vs, fix[0])[0] || 'none at ' + fix[0].join(' ') : '', sampleGood: vs.find(o => o.n === 'J7') };
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('MiniZed_Adapter repair'); } catch (e) {}
    const did = { tracksAdded: 0, viasDeleted: 0, viasMade: 0, narrowed: 0 }; let first = '';
    for (const [n, L, x1, y1, x2, y2, w] of lt) { try { if (await LP.create(n, L, x1, y1, x2, y2, w, false)) did.tracksAdded++; } catch (e) { first = first || msg(e); } }
    for (const v of [...fix, ...gone.filter(v => v[0] === 'GND')]) { const old = at(vs, v); try { if (old.length && await VP.delete(old.map(o => o.id))) did.viasDeleted += old.length; } catch (e) { first = first || msg(e); }
      try { if (await VP.create(v[0], v[1], v[2], C.rule.via[0], C.rule.via[1])) did.viasMade++; } catch (e) { first = first || msg(e); } }
    for (const s of ln) if (s.w > 100) { try { if (await LP.modify(s.id, { lineWidth: 98.4 })) did.narrowed++; } catch (e) { first = first || msg(e); } }
    try { await eda.pcb_PrimitivePour.rebuildCopperRegions(); } catch (e) { report.fillError = msg(e); }
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.did = did; if (first) report.firstError = first; const v2 = await vias(), l2 = await lines();
    report.now = { tracksMissing: lostT(l2).length, viasMissing: C.vias.filter(v => !at(v2, v).some(o => o.n === v[0])).length, over100mil: l2.filter(s => s.w > 100).length };
    if (report.now.tracksMissing || report.now.viasMissing) report.problems.push('still something missing');
    try { const t = await eda.pcb_Drc.check(true, false, true); report.drcNow = Object.fromEntries(t.map(G => [G.name, Object.fromEntries((G.list || []).map(q => [q.name, (q.list || [1]).length]))])); } catch (e) {}
    report.next = 'Send this report to Claude.'; return report;
  }
  if (MODE === 'rules') {   // M5: net classes for the power nets; reads the rule set so that its widths can be set in a later version
    delete report.placed; delete report.wires; delete report.flags; const R = eda.pcb_Drc; if (!R || !R.createNetClass) { report.problems.push('no net class commands here - open the PCB editor'); return report; }
    const sig = [...new Set(DATA.conn.map(c => c.net))].filter(n => !['GND', '+5V', '3V3'].includes(n)); report.classes = [];
    let have = []; try { have = ((await R.getAllNetClasses()) || []).map(c => c.name); } catch (e) {}
    // no colours: V4.1.140 draws { alpha: 1 } almost transparent (v0.2.0-0.2.2 made every net invisible). Old classes are made anew without one.
    const N = eda.pcb_Net, all = [...sig, 'GND', '+5V', '3V3'], colour = async n => { try { return await N.getNetColor(n); } catch (e) { return undefined; } };
    report.colourBefore = JSON.stringify(await colour('+5V')) + '';
    for (const [n, nets] of [['POWER_5V', ['+5V']], ['POWER_GND', ['GND']], ['POWER_3V3', ['3V3']], ['SIGNAL', sig]]) {
      if (have.includes(n)) { try { await R.deleteNetClass(n); } catch (e) { report.classError = msg(e); } }
      let ok = false; try { ok = await R.createNetClass(n, nets, null); } catch (e) { report.classError = msg(e); } if (ok) report.classes.push(n + ': ' + nets.length + ' nets'); else report.problems.push('net class ' + n + ' not made'); }
    let cleared = 0; for (const n of all) { try { if (await N.setNetColor(n, null)) cleared++; } catch (e) { report.colourError = msg(e); } }
    report.coloursRemoved = cleared + ' of ' + all.length; report.colourNow = JSON.stringify(await colour('+5V')) + '';
    try { const c = await R.getCurrentRuleConfiguration(); report.ruleSet = c && c.name; const f = (o, k, d) => { if (!o || typeof o !== 'object' || d > 4) return null; if (o[k]) return o[k]; for (const v of Object.values(o)) { const z = f(v, k, d + 1); if (z) return z; } return null; };
      report.track = JSON.stringify(f(c, 'Track', 0)).slice(0, 700); report.copper = JSON.stringify(f(c, 'Copper Zone', 0)).slice(0, 700); console.log('rule set', JSON.stringify(c)); } catch (e) { report.ruleError = msg(e); }
    report.next = 'Next: M6. It draws the copper with its own widths and does not need these rules.'; return report;
  }
  if (MODE === 'placeCheck' || MODE === 'place' || MODE === 'route') {
    const APPLY = MODE === 'place', P = eda.pcb_PrimitiveComponent, D = eda.pcb_Document, MP = eda.pcb_MathPolygon, PC = DATA.pcb, TOL = 6;
    delete report.placed; delete report.wires; delete report.flags;
    if (!P || !MP) { report.problems.push('this is not a PCB - open the PCB editor and run it there. Nothing was changed.'); return report; }
    const get = async k => { try { return (eda[k] && eda[k].getAll && await eda[k].getAll()) || []; } catch (e) { report.problems.push('could not read ' + k + ': ' + msg(e)); return []; } };
    const srcOf = v => { try { const s = v && v.getSource ? v.getSource() : v; return Array.isArray(s) ? (Array.isArray(s[0]) ? s[0] : s) : null; } catch (e) { return null; } };
    const isOl = o => { const L = SG(o, 'Layer'); return L === 11 || String(L) === '11' || /OUTLINE/i.test(String(L)); };
    const byRef = {}; for (const c of await get('pcb_PrimitiveComponent')) { const d = String(SG(c, 'Designator') || ''); if (d) (byRef[d] = byRef[d] || []).push(c); }
    const refs = DATA.parts.map(p => p.ref), missing = refs.filter(r => !byRef[r]), dup = refs.filter(r => byRef[r] && byRef[r].length > 1);
    const extra = Object.keys(byRef).filter(r => !refs.includes(r)); if (extra.length) report.notOurs = 'not moved: ' + extra.join(', ');
    if (missing.length) report.problems.push('not on this PCB: ' + missing.join(', ') + ' - run Design > Update PCB from schematic first');
    if (dup.length) report.problems.push('more than one part named ' + dup.join(', '));
    if (report.problems.length) { report.problems.push('Nothing was changed.'); return report; }
    const id = r => SG(byRef[r][0], 'PrimitiveId');
    const padsOf = async r => ((await P.getAllPinsByPrimitiveId(id(r))) || []).map(p => ({ n: String(SG(p, 'PadNumber') ?? SG(p, 'PinNumber') ?? ''), net: String(SG(p, 'Net') ?? ''), x: SG(p, 'X'), y: SG(p, 'Y') }));
    const netAt = {}; for (const c of DATA.conn) netAt[c.ref + '-' + c.pin] = c.net;
    const goalOf = (r, p) => { const t = PC.target[r]; if (t.A) { if (p.net === netAt[r + '-A']) return t.A; if (p.net === netAt[r + '-K']) return t.K; return null; } return t[p.n] || null; };
    const turn = (x, y, a) => { const c = Math.round(Math.cos(a * Math.PI / 180)), s = Math.round(Math.sin(a * Math.PI / 180)); return [x * c - y * s, x * s + y * c]; };

    // 1. plan
    const plan = {}, wrongNet = [];
    for (const r of refs) {
      const c = byRef[r][0], cx = SG(c, 'X'), cy = SG(c, 'Y'), now = SG(c, 'Rotation') || 0;
      let ps = []; try { ps = await padsOf(r); } catch (e) {}
      const use = ps.map(p => ({ p, g: goalOf(r, p) })).filter(q => q.g), need = Object.keys(PC.target[r]).length;
      if (use.length !== need) { report.problems.push(r + ': ' + use.length + ' of ' + need + ' pads matched (seen: ' + ps.map(p => p.n + '=' + (p.net || '-')).join(' ') + ')'); continue; }
      for (const p of ps) { const w = PC.target[r].A ? null : netAt[r + '-' + p.n]; if (w && p.net && p.net !== w) wrongNet.push(r + '-' + p.n + ' is ' + p.net + ', should be ' + w); }
      let best = null;
      for (const d of [0, 90, 180, 270]) {
        const v = use.map(q => { const t = turn(q.p.x - cx, q.p.y - cy, d); return [q.g[0] - t[0], q.g[1] - t[1]]; });
        const ox = v.reduce((a, b) => a + b[0], 0) / v.length, oy = v.reduce((a, b) => a + b[1], 0) / v.length;
        const err = Math.max(...v.map(q => Math.hypot(q[0] - ox, q[1] - oy)));
        if (!best || err < best.err - 0.01) best = { err, x: Math.round(ox * 100) / 100, y: Math.round(oy * 100) / 100, rot: (((now + d) % 360) + 360) % 360 };
      }
      if (best.err > (PC.loose[r] || TOL)) report.problems.push(r + ': the footprint does not fit its place (' + Math.round(best.err) + ' mil off)');
      plan[r] = best;
    }
    if (wrongNet.length) report.problems.push('nets differ from the design: ' + wrongNet.slice(0, 12).join('; '));
    const [bw, bh] = PC.size, ols = (await get('pcb_PrimitivePolyline')).filter(isOl), want = ['R', 0, bh, bw, bh, 0, 0];
    // holes from an earlier version of the design would stay behind next to the new ones: refuse
    const circles = async () => (await get('pcb_PrimitiveFill')).filter(o => String(SG(o, 'Layer')) === '12' || /MULTI/i.test(String(SG(o, 'Layer')))).map(o => srcOf(SG(o, 'ComplexPolygon')) || srcOf(SG(o, 'Polygon')) || []);
    const old = (await circles()).filter(s => !(s[0] === 'CIRCLE' && PC.holes.some(h => Math.hypot(s[1] - h[1], s[2] - h[2]) < 5)));
    if (MODE === 'route' ? old.some(s => s[0] === 'CIRCLE') : old.length) report.problems.push(old.length + ' old holes are on the board. Undo the earlier M4 (Ctrl+Z), or delete all its holes and texts by hand, then run this again');
    if (ols.length > 1) report.problems.push(ols.length + ' outline shapes on the board - delete all but one');
    if (MODE === 'route') {   // M6: the copper from route.json (made and checked by route.js / check_route.py for exactly this placement)
      const C = DATA.route, away = refs.filter(r => { const c = byRef[r][0], g = plan[r]; return g && (Math.hypot(SG(c, 'X') - g.x, SG(c, 'Y') - g.y) > 2 || Math.round(((SG(c, 'Rotation') || 0) % 360 + 360) % 360) !== g.rot); });
      if (away.length) report.problems.push(away.length + ' parts are not where v0.2 puts them (' + away.slice(0, 8).join(', ') + '): run M4 of this version first');
      if ((await circles()).length < PC.holes.length) report.problems.push('the 5 mounting holes are not on the board: run M4 of this version first');
      const nt = async () => (await get('pcb_PrimitiveLine')).filter(o => ['1', '2'].includes(String(SG(o, 'Layer')))).length, nv = async () => (await get('pcb_PrimitiveVia')).length, np = async () => (await get('pcb_PrimitivePour')).length;
      const b4 = [await nt(), await nv(), await np()];       // tracks and vias of an earlier M6 are there and only the copper areas are missing: add just those
      const vs = await get('pcb_PrimitiveVia'), areasOnly = b4[2] === 0 && b4[0] >= C.tracks.length && b4[1] === C.vias.length && C.vias.every(v => vs.some(o => SG(o, 'Net') === v[0] && Math.hypot(SG(o, 'X') - v[1], SG(o, 'Y') - v[2]) < 1));
      if (areasOnly) report.mode2 = 'tracks and vias were there: only the copper areas are added';
      else if (b4.some(n => n)) report.problems.push('there is copper already: ' + b4[0] + ' tracks, ' + b4[1] + ' vias, ' + b4[2] + ' copper areas. Undo or delete it first');
      try { const n = await eda.pcb_Layer.getTheNumberOfCopperLayers(); if (n && n !== 2) report.problems.push('the board has ' + n + ' copper layers, it must be 2 (Layer Manager)'); } catch (e) {}
      if (report.problems.length) { report.problems.push('Nothing was changed.'); report.next = 'Send this report to Claude.'; return report; }
      let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('MiniZed_Adapter routing'); } catch (e) {}
      const fail = { tracks: 0, vias: 0 }; let first = '';
      for (const [n, L, x1, y1, x2, y2, w] of areasOnly ? [] : C.tracks) { let o = null; try { o = await eda.pcb_PrimitiveLine.create(n, L, x1, y1, x2, y2, w, false); } catch (e) { first = first || msg(e); } if (!o) fail.tracks++; }
      for (const [n, x, y] of areasOnly ? [] : C.vias) { let o = null; try { o = await eda.pcb_PrimitiveVia.create(n, x, y, C.rule.via[0], C.rule.via[1]); } catch (e) { first = first || msg(e); } if (!o) fail.vias++; }
      const areas = []; for (const [n, L, P, name] of C.pours) { const ring = [P[0][0], P[0][1], 'L', ...[...P.slice(1), P[0]].flat()];   // 'L' after the first point, closed
        try { await eda.pcb_PrimitivePour.create(n, L, MP.createPolygon(ring), 'solid', false, name, 1, 10, false); } catch (e) { first = first || msg(e); }
        if ((await get('pcb_PrimitivePour')).some(o => SG(o, 'Net') === n && String(SG(o, 'Layer')) === String(L))) areas.push(name); else report.problems.push('copper area ' + name + ' not made'); }
      try { const f = eda.pcb_PrimitivePour.rebuildCopperRegions; if (f) report.filled = ((await f.call(eda.pcb_PrimitivePour)) || []).length + ' areas filled'; } catch (e) { report.fillError = msg(e); }
      report.onBoard = { tracks: (await nt()) + ' of ' + C.tracks.length, vias: (await nv()) + ' of ' + C.vias.length, areas };
      if (fail.tracks || fail.vias) report.problems.push('not made: ' + JSON.stringify(fail)); if (first) report.firstError = first;
      try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
      report.next = report.problems.length ? 'Send this report to Claude.' : 'Done. Rebuild all copper areas (Shift+B), then M7 checks the rules.'; return report;
    }
    if (report.problems.length) { report.problems.push('Nothing was changed.'); report.next = 'Send this report to Claude.'; return report; }
    report.rotations = [...new Set(DATA.parts.map(p => p.key))].map(k => { const p = DATA.parts.find(q => q.key === k); return k + ' ' + plan[p.ref].rot; }).join(', ');
    if (!APPLY) { report.next = 'All ' + refs.length + ' parts fit. Nothing was changed. Next: M4.'; return report; }

    // 2. outline, holes, parts, text: one undo step
    let grp = null; try { if (D && D.beginCommandGroup) grp = await D.beginCommandGroup('MiniZed_Adapter placement'); } catch (e) {}
    try {
      const o = ols.length ? await eda.pcb_PrimitivePolyline.modify(SG(ols[0], 'PrimitiveId'), { polygon: MP.createPolygon(want) }) : await eda.pcb_PrimitivePolyline.create('', 11, MP.createPolygon(want), 10, false);
      report.outline = o ? (ols.length ? 'changed to' : 'drawn') + ' 101.6 x 101.6 mm, lower-left corner at 0,0' : 'FAILED'; if (!o) report.problems.push('outline not made');
    } catch (e) { report.problems.push('outline not made: ' + msg(e)); }
    let moved = 0; const bad = [];
    for (const r of refs) { let ok = false; const g = plan[r];
      try { ok = !!(await P.modify(id(r), { x: g.x, y: g.y, rotation: g.rot })); } catch (e) {}
      if (!ok) { try { const a = byRef[r][0].toAsync(); a.setState_X(g.x); a.setState_Y(g.y); a.setState_Rotation(g.rot); await a.done(); ok = true; } catch (e) {} }
      if (ok) moved++; else bad.push(r); }
    report.moved = moved; if (bad.length) report.problems.push('could not move (locked or grouped?): ' + bad.join(', '));
    // read back: every pad on its target
    const off = []; for (const r of refs) { if (bad.includes(r)) continue; for (const p of await padsOf(r)) { const g = goalOf(r, p); if (g && Math.hypot(p.x - g[0], p.y - g[1]) > (PC.loose[r] || TOL) + 1) { off.push(r + '-' + p.n); break; } } }
    if (off.length) report.problems.push('not on target after the move: ' + off.join(', '));
    const fills = (await get('pcb_PrimitiveFill')).filter(o => String(SG(o, 'Layer')) === '12' || /MULTI/i.test(String(SG(o, 'Layer')))).map(o => srcOf(SG(o, 'ComplexPolygon')) || srcOf(SG(o, 'Polygon')) || []);
    let holes = 0; for (const [name, x, y, rad] of PC.holes) {
      if (fills.some(s => s[0] === 'CIRCLE' && Math.hypot(s[1] - x, s[2] - y) < 5)) { holes++; continue; }
      let f = null; try { f = await eda.pcb_PrimitiveFill.create(12, MP.createPolygon(['CIRCLE', x, y, rad]), '', 0, 0, false); } catch (e) {}
      if (f) holes++; else report.problems.push('hole ' + name + ' not made - draw it by hand at ' + x + ', ' + y + ' mil, radius ' + rad); }
    report.holes = holes;
    const S = eda.pcb_PrimitiveString, have = (await get('pcb_PrimitiveString')).map(o => SG(o, 'Text') + '@' + Math.round(SG(o, 'X')) + ',' + Math.round(SG(o, 'Y')));
    let texts = 0; const noText = [];
    for (const [t, x, y, size, rot] of PC.silk) { if (have.includes(t + '@' + Math.round(x) + ',' + Math.round(y))) { texts++; continue; }
      let s = null; try { s = await S.create(3, x, y, t, 'default', size, 6, 5, rot, false, 0, false, false); } catch (e) { report.textError = msg(e); } if (s) texts++; else noText.push(t); }
    report.texts = texts; if (noText.length) report.problems.push('texts not made, add by hand: ' + noText.join(', '));
    try { if (grp && grp.groupId) report.undo = (await D.commitCommandGroup(grp.groupId)) ? 'one step: Ctrl+Z' : 'Ctrl+Z, step by step'; } catch (e) {}
    report.next = report.problems.length ? 'Send this report to Claude. Undo: Ctrl+Z.' : 'Done. Save, then send Claude a screenshot before routing. Undo: Ctrl+Z.';
    return report;
  }

  report.problems.push("unknown mode"); return report;
}
