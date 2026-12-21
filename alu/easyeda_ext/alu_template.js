/*
 * ALU board Rev 2: EasyEDA Pro schematic builder. __DATA__ is filled in by build_eext.py from design.py. Do not hand-edit data here.
 * Modes:
 *   probe - A1: places one of each library part off to the side, reports its pins, checks every pin the design needs exists,
 *           deletes them again. Changes nothing.
 *   draw  - A2: on an EMPTY page: places all parts, sets designators, puts a named stub on every used pin (same name =
 *           connected), +5V / VDD / GND get power flags. Reads the wires back and lists any net it could not find.
 * Guards: page must be empty; pins are matched by NUMBER (LEDs by name A/K), never guessed; an LCSC number must match exactly.
 */
async function aluBuild(eda, MODE) {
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
    const al = (ALIAS[want] || [want]).map(norm);
    return pins.find(p => norm(p.name) && al.includes(norm(p.name))) || null;   // by NAME only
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

  // ---------------- A1 probe ----------------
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
    report.next = report.problems.length ? 'Send this report to Claude. Do not run A2 yet.' : 'All parts and pins found. Next: A2 on the empty page.';
    return report;
  }

  // ---------------- A2 draw ----------------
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
    if (nComp || nWire) { report.problems.push('this page is not empty (' + nComp + ' parts, ' + nWire + ' wires: ' + seen.join(', ') + ') - Ctrl+A, Delete, then run A2 again. Nothing was placed.'); return report; }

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
          ' or larger, then run A2 again. Nothing was placed.');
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

  report.problems.push('unknown mode ' + MODE);
  return report;
}
