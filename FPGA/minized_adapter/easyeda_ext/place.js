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
