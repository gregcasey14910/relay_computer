// Offline test of P4 / P5 (Inner1 +5V / VDD pours) against a fake EasyEDA PCB. Run: node mock_pours.js
// Board 5 x 4 in, outline 'R' top-left (-200, 500), corner radius 100. Units mil, Y up.
const { aluBuild } = require('./dist/alu_build.js');
let fail = 0; const bad = m => { fail++; console.log('FAIL', m); };

function world(layout) {
  const comps = [], free = [], pours = [{ id: 'old', layer: 15, net: '+5V', src: ['R', 0, 0, 10, 10, 0] }, { id: 'old2', layer: 15, net: '+5V', src: ['R', 0, 0, 10, 10, 0] }];
  const add = (ref, pins) => comps.push({ id: 'c' + comps.length, ref, pins });   // pins: [n, x, y, net, layer]
  if (layout === 'leftright') {       // VDD parts on the left, +5V on the right
    for (let i = 0; i < 6; i++) add('UV' + i, [['1', 200 + i * 300, -1000, 'VDD', 12], ['2', 200 + i * 300, -1300, 'X' + i, 12]]);
    for (let i = 0; i < 6; i++) add('U5' + i, [['1', 2600 + i * 300, -1500, '+5V', 12], ['2', 2600 + i * 300, -2500, 'Y' + i, 12]]);
    add('RX', [['1', 4000, -3000, 'VDD', 12]]);                     // one VDD pin among the +5V parts: a corner rect should catch it
  } else {                            // VDD across the top band, +5V below
    for (let i = 0; i < 10; i++) add('UV' + i, [['1', 100 + i * 450, 100, 'VDD', 12]]);
    for (let i = 0; i < 10; i++) add('U5' + i, [['1', 100 + i * 450, -2000, '+5V', 12]]);
    add('R106', [['1', 2000, -3000, '+5V', 1]]);                    // SMD on top: needs a via
  }
  free.push({ id: 'f1', x: 3000, y: -3300, net: 'GND' });
  if (layout === 'leftright') pours.push({ id: 'gnd2', layer: 16, net: 'GND', src: ['R', 0, 0, 10, 10, 0] });   // topbottom: no GND yet
  return { comps, free, pours, made: [] };
}

function api(W) {
  const S = o => Object.assign({ toAsync: () => { throw new Error('no'); } }, o);
  let groups = 0;
  return { groups: () => groups, e: {
    pcb_PrimitiveComponent: { getAll: async () => W.comps.map(c => S({ getState_PrimitiveId: () => c.id, getState_Designator: () => c.ref })),
      getAllPinsByPrimitiveId: async id => W.comps.find(c => c.id === id).pins.map(([n, x, y, net, layer]) =>
        S({ getState_PadNumber: () => n, getState_X: () => x, getState_Y: () => y, getState_Net: () => net, getState_Layer: () => layer })) },
    pcb_PrimitivePad: { getAll: async () => W.free.map(p => S({ getState_PrimitiveId: () => p.id, getState_X: () => p.x, getState_Y: () => p.y, getState_Net: () => p.net, getState_Layer: () => 12 })) },
    pcb_PrimitivePolyline: { getAll: async () => [S({ getState_Layer: () => 11, getState_Polygon: () => ({ getSource: () => ['R', -200, 500, 5000, 4000, 0, 100] }) })] },
    pcb_PrimitivePour: {
      getAll: async () => W.pours.map(p => S({ getState_PrimitiveId: () => p.id, getState_Layer: () => p.layer, getState_Net: () => p.net,
        getState_ComplexPolygon: () => ({ getSource: () => p.src }) })),
      delete: async ids => { const a = [].concat(ids); W.pours = W.pours.filter(p => !a.includes(p.id)); return true; },
      // like real EasyEDA: only createPolygon of a CLOSED ring works, anything else gives "reading 'primitiveId'"
      create: async (net, layer, pg, fill) => { const r = pg.src; if (pg.complex || r[r.length - 2] !== r[0] || r[r.length - 1] !== r[1]) throw new TypeError("Cannot read properties of undefined (reading 'primitiveId')");
        const open = r.slice(0, -2); W.made.push({ net, layer, src: open, fill: fill || 'solid' }); W.pours.push({ id: 'n' + W.made.length, layer, net, src: r }); return { id: 'n' }; } },
    pcb_MathPolygon: { createPolygon: src => ({ src }), createComplexPolygon: src => ({ src, complex: true }) },
    pcb_Document: { beginCommandGroup: async () => ({ groupId: 'g' }), commitCommandGroup: async () => { groups++; return true; } },
  } };
}

const pts = s => { const out = [[s[0], s[1]]]; for (let i = 3; i < s.length; i += 2) out.push([s[i], s[i + 1]]); return out; };
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
  const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const area = P => Math.abs(P.reduce((a, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return a + x * v - u * y; }, 0) / 2);

(async () => {
  for (const layout of ['leftright', 'topbottom']) {
    const W = world(layout), A = api(W), before = JSON.stringify(W);
    const chk = await aluBuild(A.e, 'poursCheck');
    if (chk.problems.length) bad(layout + ' P4 problems ' + JSON.stringify(chk.problems));
    if (JSON.stringify(W) !== before) bad(layout + ' P4 changed something');
    const r = await aluBuild(A.e, 'pours');
    if (r.problems.length) bad(layout + ' P5 problems ' + JSON.stringify(r.problems));
    const m1 = W.made.filter(m => m.layer === 15), m2 = W.made.filter(m => m.layer === 16);
    if (m1.length !== 2 || m1.some(m => m.fill !== 'solid') || new Set(m1.map(m => m.net)).size !== 2) bad(layout + ' not two solid Inner1 pours (+5V, VDD): ' + JSON.stringify(m1.map(m => m.net)));
    if (W.pours.some(p => p.id === 'old' || p.id === 'old2')) bad(layout + ' old Inner1 pours not deleted');
    if (JSON.stringify(r.nowOnInner1.slice().sort()) !== '["+5V","VDD"]') bad(layout + ' read-back Inner1 ' + JSON.stringify(r.nowOnInner1));
    if (layout === 'leftright' && (m2.length || !W.pours.some(p => p.id === 'gnd2'))) bad(layout + ' existing GND pour on Inner2 not kept as is');
    if (layout === 'topbottom' && (m2.length !== 1 || m2[0].net !== 'GND')) bad(layout + ' GND pour not added on Inner2');
    if (JSON.stringify(r.nowOnInner2) !== '["GND"]') bad(layout + ' read-back Inner2 ' + JSON.stringify(r.nowOnInner2));
    const poly = Object.fromEntries(W.made.filter(m => m.layer === 15).map(m => [m.net, pts(m.src)]));
    // every power pin inside its own pour (unless reported on the wrong side), never inside the other one
    const wrong = (r.wrongSide || []).join(' ');
    for (const c of W.comps) for (const [n, x, y, net] of c.pins) if (net === 'VDD' || net === '+5V') {
      const other = net === 'VDD' ? '+5V' : 'VDD';
      if (!wrong.includes(c.ref + '-' + n) && !inPoly(x, y, poly[net])) bad(layout + ' ' + c.ref + '-' + n + ' not in its ' + net + ' pour');
      if (inPoly(x, y, poly[other])) bad(layout + ' ' + c.ref + '-' + n + ' inside the ' + other + ' pour'); }
    // inside the board (inset), no overlap, together cover most of the board
    for (const [net, P] of Object.entries(poly)) for (const [x, y] of P) if (x < -180 || x > 4780 || y > 480 || y < -3480) bad(layout + ' ' + net + ' vertex outside: ' + x + ',' + y);
    for (let x = -150; x < 4800; x += 37) for (let y = -3450; y < 480; y += 41) if (inPoly(x, y, poly['+5V']) && inPoly(x, y, poly.VDD)) { bad(layout + ' pours overlap at ' + x + ',' + y); x = 1e9; break; }
    const cover = (area(poly['+5V']) + area(poly.VDD)) / (5000 * 4000);
    if (cover < 0.95) bad(layout + ' pours cover only ' + (cover * 100).toFixed(1) + '%');
    if (layout === 'topbottom' && !(r.smdPins || []).join(' ').includes('R106-1')) bad('SMD pin not reported');
    if (A.groups() !== 1) bad(layout + ' not one undo step');
    console.log(layout + ':', r.split, '|', r.clearance, '| wrong side', (r.wrongSide || []).length, '| cover', (cover * 100).toFixed(1) + '%', '|', r.inner2);
  }
  console.log(fail ? fail + ' FAILED' : 'PASS');
  process.exit(fail ? 1 : 0);
})();
