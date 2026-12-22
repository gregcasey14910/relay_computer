// Offline test of P2 / P3 (board 5 x 7 -> 5 x 4 in, top edge fixed, the rest north 3 in) against a fake EasyEDA PCB.
// Run: node mock_shrink.js        Units mil, Y up. Board top edge y = 500, bottom y = -6500 (7 in).
const { aluBuild } = require('./dist/alu_build.js');
const D = require('./dist/data.json');
let fail = 0; const bad = m => { fail++; console.log('FAIL', m); };

function world(outlineKind, opts = {}) {
  const W = { comps: [], pads: [], vias: [], strings: [], lines: [], arcs: [], polys: [], fills: [], pours: [] };
  let n = 0; const id = () => 'o' + (n++);
  // design parts in the lower 4 in (y -6300 .. -2700), each with 2 pads 100 mil apart and an attached designator
  D.parts.forEach((p, i) => {
    const c = { id: id(), ref: p.ref, x: -100 + (i % 40) * 120, y: p.ref === 'P4' ? 400 : -6300 + Math.floor(i / 40) * 1000 };
    if (opts.badPart && p.ref === 'U5') c.y = -1000;                      // in the top strip: must refuse
    W.comps.push(c);
    W.strings.push({ id: id(), owner: c.id, text: p.ref, x: c.x, y: c.y + 80 });
  });
  W.comps.push({ id: id(), ref: 'MH1', x: 100, y: 300 }, { id: id(), ref: 'MH2', x: 4600, y: -6300 });   // holes not in the design: top stays, bottom moves
  W.pads.push({ id: id(), x: 4600, y: 350, net: '' }, { id: id(), x: 100, y: -6400, net: '' });         // free tooling holes: top stays, bottom moves
  W.vias.push({ id: id(), x: 2400, y: 420, net: '' }, { id: id(), x: 2000, y: -4000, net: 'GND' });     // net-less via in top strip stays; GND via moves
  W.strings.push({ id: id(), text: 'P4 note', x: 3800, y: 450 }, { id: id(), text: 'ALU Rev 2', x: 2000, y: -6200 });
  W.lines.push({ id: id(), layer: 3, sx: 0, sy: -4000, ex: 500, ey: -4000, net: 'B0' },                // track: moves
               { id: id(), layer: 3, sx: 3500, sy: 450, ex: 4000, ey: 450, net: '' });                  // silkscreen line by P4: stays
  W.fills.push({ id: id(), layer: 3, src: ['R', 1000, -6000, 300, 200, 0], net: '' });                   // a silkscreen box low on the board: moves
  W.fills.push({ id: id(), layer: 12, src: [80, 20, 'L', 120, 20, 120, -20, 80, -20], net: '' });          // top tooling hole drawn as a multi-layer fill: stays
  W.pours = [{ id: id(), layer: 15, net: 'GND', src: [[-150, 393.7, 'L', 4750, 393.7, 4750, -6450, -150, -6450]] }];   // board-size plane: shortened
  if (outlineKind === 'R') W.polys.push({ id: 'OUT', layer: 11, src: ['R', -200, 500, 5000, 7000, 0] });
  if (outlineKind === 'Rb') W.polys.push({ id: 'OUT', layer: 11, src: ['R', -200, -6500, 5000, 7000, 0] });   // stored corner = bottom-left
  if (outlineKind === 'pts') W.polys.push({ id: 'OUT', layer: 11, src: [-200, 500, 'L', 4800, 500, 4800, -6500, -200, -6500, -200, 500] });
  if (outlineKind === 'segs') W.lines.push(
    { id: id(), layer: 11, sx: -200, sy: 500, ex: 4800, ey: 500, net: '' }, { id: id(), layer: 11, sx: 4800, sy: 500, ex: 4800, ey: -6500, net: '' },
    { id: id(), layer: 11, sx: 4800, sy: -6500, ex: -200, ey: -6500, net: '' }, { id: id(), layer: 11, sx: -200, sy: -6500, ex: -200, ey: 500, net: '' });
  return W;
}

function api(W) {
  const pt = o => ({ getState_PrimitiveId: () => o.id, getState_X: () => o.x, getState_Y: () => o.y, getState_Net: () => o.net,
    getState_Designator: () => o.ref, getState_Text: () => o.text, toAsync: () => { throw new Error('no'); } });
  const ln = o => ({ getState_PrimitiveId: () => o.id, getState_Layer: () => o.layer, getState_Net: () => o.net,
    getState_StartX: () => o.sx, getState_StartY: () => o.sy, getState_EndX: () => o.ex, getState_EndY: () => o.ey, toAsync: () => { throw new Error('no'); } });
  const pg = o => ({ getState_PrimitiveId: () => o.id, getState_Layer: () => o.layer, getState_Net: () => o.net,
    getState_Polygon: () => ({ getSource: () => o.src }), toAsync: () => { throw new Error('no'); } });
  const compPads = c => [{ n: '1', x: c.x - 50, y: c.y }, { n: '2', x: c.x + 50, y: c.y }];
  const movePt = list => async (i, o) => { const q = list.find(z => z.id === i); q.x = o.x; q.y = o.y; return true; };
  const moveLn = list => async (i, o) => { const q = list.find(z => z.id === i); q.sx = o.startX; q.sy = o.startY; q.ex = o.endX; q.ey = o.endY; return true; };
  const movePg = list => async (i, o) => { const q = list.find(z => z.id === i); if (!o.polygon || !o.polygon.src) throw new Error('no polygon'); q.src = o.polygon.src; return true; };
  let groups = 0;
  const e = {
    pcb_PrimitiveComponent: { getAll: async () => W.comps.map(pt),
      modify: async (i, o) => { const c = W.comps.find(z => z.id === i); const dx = o.x - c.x, dy = o.y - c.y; c.x = o.x; c.y = o.y;
        for (const s of W.strings) if (s.owner === i) { s.x += dx; s.y += dy; } return true; },          // attached text rides along
      getAllPinsByPrimitiveId: async i => compPads(W.comps.find(z => z.id === i)).map(p => ({ getState_PadNumber: () => p.n, getState_X: () => p.x, getState_Y: () => p.y })) },
    // pcb_PrimitivePad.getAll returns footprint pads too: P3 must not move those a second time
    pcb_PrimitivePad: { getAll: async () => [...W.pads.map(pt), ...W.comps.flatMap(c => compPads(c).map((p, k) => pt({ id: c.id + 'p' + k, x: p.x, y: p.y, net: 'X' })))],
      modify: async (i, o) => { const q = W.pads.find(z => z.id === i); if (!q) throw new Error('footprint pad moved directly: ' + i); q.x = o.x; q.y = o.y; return true; } },
    pcb_PrimitiveVia: { getAll: async () => W.vias.map(pt), modify: movePt(W.vias) },
    pcb_PrimitiveString: { getAll: async () => W.strings.map(pt), modify: movePt(W.strings) },
    pcb_PrimitiveLine: { getAll: async () => W.lines.map(ln), modify: moveLn(W.lines) },
    pcb_PrimitiveArc: { getAll: async () => W.arcs.map(ln), modify: moveLn(W.arcs) },
    pcb_PrimitivePolyline: { getAll: async () => W.polys.map(pg), modify: movePg(W.polys) },
    pcb_PrimitiveFill: { getAll: async () => W.fills.map(pg), modify: movePg(W.fills) },
    pcb_PrimitivePour: { getAll: async () => W.pours.map(o => ({ getState_PrimitiveId: () => o.id, getState_Layer: () => o.layer, getState_Net: () => o.net,
      getState_ComplexPolygon: () => ({ getSource: () => o.src }), toAsync: () => { throw new Error('no'); } })),
      modify: async (i, o) => { const q = W.pours.find(z => z.id === i); if (!o.complexPolygon || !o.complexPolygon.src) throw new Error('no complexPolygon'); q.src = o.complexPolygon.src; return true; } },
    pcb_MathPolygon: { createPolygon: src => ({ src }), createComplexPolygon: src => ({ src }) },
    pcb_Document: { beginCommandGroup: async () => ({ groupId: 'g' }), commitCommandGroup: async () => { groups++; return true; } },
  };
  return { e, groups: () => groups };
}

const clone = o => JSON.parse(JSON.stringify(o));
(async () => {
  for (const kind of ['R', 'Rb', 'pts', 'segs']) {
    const W = world(kind), A = api(W), before = clone(W);
    const chk = await aluBuild(A.e, 'shrinkCheck');
    if (chk.problems.length) bad(kind + ' P2 problems ' + JSON.stringify(chk.problems));
    if (JSON.stringify(W) !== JSON.stringify(before)) bad(kind + ' P2 changed something');
    const r = await aluBuild(A.e, 'shrink');
    if (r.problems.length) bad(kind + ' P3 problems ' + JSON.stringify(r.problems));
    const was = id => [...before.comps, ...before.pads, ...before.vias, ...before.strings].find(z => z.id === id);
    const dy = o => o.y - was(o.id).y;
    for (const c of W.comps) { const want = (c.ref === 'P4' || c.ref === 'MH1') ? 0 : 3000; if (dy(c) !== want) bad(kind + ' ' + c.ref + ' moved ' + dy(c)); }
    for (const s of W.strings) { const want = s.text === 'P4 note' || s.text === 'P4' ? 0 : 3000; if (dy(s) !== want) bad(kind + ' text ' + s.text + ' moved ' + dy(s)); }
    for (const p of W.pads) { const want = was(p.id).y > 0 ? 0 : 3000; if (dy(p) !== want) bad(kind + ' hole at ' + p.x + ' moved ' + dy(p)); }
    for (const v of W.vias) { const want = v.net ? 3000 : 0; if (dy(v) !== want) bad(kind + ' via ' + v.net + ' moved ' + dy(v)); }
    const trk = W.lines.find(l => l.net === 'B0'), silk = W.lines.find(l => l.layer === 3 && !l.net);
    if (trk.sy !== -1000 || trk.ey !== -1000) bad(kind + ' track not moved');
    if (silk.sy !== 450) bad(kind + ' P4 silkscreen line moved');
    if (W.fills[0].src[2] !== -3000) bad(kind + ' silkscreen box not moved: ' + JSON.stringify(W.fills[0].src));
    if (W.fills[1].src[1] !== 20) bad(kind + ' multi-layer tooling-hole fill moved');
    const pys = W.pours[0].src[0].filter((v, i) => typeof v === 'number' && (i === 1 || (i > 2 && (i - 3) % 2 === 1)));
    if (Math.max(...pys) !== 393.7 || Math.min(...pys) !== -3450) bad(kind + ' pour not shortened: ' + JSON.stringify(W.pours[0].src));
    if (!r.shortening || r.shortening.length !== 1) bad(kind + ' pour not reported as shortened');
    // outline: top edge 500, bottom -3500
    let ys;
    if (kind === 'segs') ys = W.lines.filter(l => l.layer === 11).flatMap(l => [l.sy, l.ey]);
    else { const s = W.polys[0].src; ys = kind === 'Rb' ? [s[2], s[2] + s[4]] : s[0] === 'R' ? [s[2], s[2] - s[4]] : s.filter((v, i) => typeof v === 'number' && (i % 2 === 1 || (i > 2 && (i - 3) % 2 === 1))); }
    if (kind === 'pts') ys = [W.polys[0].src[1], ...W.polys[0].src.slice(3).filter((v, i) => i % 2 === 1)];
    if (Math.max(...ys) !== 500 || Math.min(...ys) !== -3500) bad(kind + ' outline y ' + Math.min(...ys) + '..' + Math.max(...ys));
    // every design part inside the new board
    for (const c of W.comps) if (c.y > 500 || c.y < -3500) bad(kind + ' ' + c.ref + ' off the new board at ' + c.y);
    if (A.groups() !== 1) bad(kind + ' not one undo step');
    const again = await aluBuild(A.e, 'shrink');
    if (!/already 5 x 4/.test(again.problems.join(' '))) bad(kind + ' second run did not stop: ' + JSON.stringify(again.problems));
    console.log(kind + ':', r.outlineWas, '->', r.outlineNow || '(segments)', '| moved', r.moved, '| with their part', r.movedWithTheirPart || 0, '| staying', r.staying.length);
  }
  // refusal: a design part in the top strip
  const W = world('R', { badPart: true }), A = api(W), before = clone(W);
  const r = await aluBuild(A.e, 'shrink');
  if (!/U5/.test(r.problems.join(' '))) bad('U5 in the top strip not refused: ' + JSON.stringify(r.problems));
  if (JSON.stringify(W) !== JSON.stringify(before)) bad('refused run changed something');
  console.log('refusal:', r.problems[0].slice(0, 110));
  console.log(fail ? fail + ' FAILED' : 'PASS');
  process.exit(fail ? 1 : 0);
})();
