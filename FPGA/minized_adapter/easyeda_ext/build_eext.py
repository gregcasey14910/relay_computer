"""Package the MiniZed_Adapter builder as an EasyEDA Pro extension.  Usage: python build_eext.py"""
import hashlib, json, os, subprocess, sys, uuid, zipfile
VERSION = '0.2.8'
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import design as d
bad, nets = d.check()
if bad: raise SystemExit('REFUSED: ' + '; '.join(bad))
subprocess.run([sys.executable, os.path.join(H, 'make_template.py')], check=True)
for f in ('dist', 'images', 'locales', 'release'): os.makedirs(os.path.join(H, f), exist_ok=True)
mil = lambda v: round(v / 0.0254, 1)
data = {'lib': {k: list(v) for k, v in d.LIB.items()},
        'parts': [{'ref': r, 'key': k, 'x': d.POS[r][0], 'y': d.POS[r][1], 'rot': d.POS[r][2]} for r, k in d.PARTS],
        'conn': [{'ref': r, 'pin': p, 'net': n} for r, p, n in d.CONN], 'power': sorted(d.POWER), 'ground': sorted(d.GROUND),
        'pcb': {'size': [4000, 4000], 'target': {r: {k: [mil(x), mil(y)] for k, (x, y) in t.items()} for r, t in d.TARGET.items()},
                'loose': {r: 12 for r, k in d.PARTS if k in ('C100N', 'R100', 'R470', 'C470U')},
                'holes': [[n, mil(x), mil(y), mil(r)] for n, x, y, r in d.HOLES], 'silk': [[t, mil(x), mil(y), s, rot] for t, x, y, s, rot in d.SILK]}}
# route.json belongs to exactly this placement: refuse a stale one (order: build, node route.js, check_route.py, build)
sig = hashlib.md5(json.dumps([data['pcb']['target'], data['pcb']['holes'], data['conn']]).encode()).hexdigest(); rj = os.path.join(H, 'route.json')
data['sig'] = sig; data['route'] = json.load(open(rj)) if os.path.exists(rj) else None
if data['route'] and data['route'].get('sig') != sig: print('NOTE: route.json is for another placement - left out. Run node route.js, check_route.py, then build again'); data['route'] = None
cp = os.path.join(H, 'extension.json'); old = json.load(open(cp, encoding='utf-8'))['uuid'] if os.path.exists(cp) else uuid.uuid4().hex
item = lambda i, t: {'id': i, 'title': t, 'registerFn': i}
cfg = {'name': 'minized-adapter', 'uuid': old, 'displayName': 'MiniZed_Adapter (relay computer)', 'description': 'Draws the MiniZed_Adapter schematic and places its PCB.',
       'version': VERSION, 'publisher': 'Relay computer project', 'engines': {'eda': '^4.0.0'}, 'license': 'Apache-2.0', 'repository': {'type': 'extension-store', 'url': ''},
       'categories': 'Other', 'keywords': ['Tool'], 'images': {'logo': './images/logo.png'}, 'homepage': '', 'bugs': '', 'activationEvents': {}, 'entry': './dist/index', 'dependentExtensions': {},
       'headerMenus': {'sch': [{'id': 'mzMenu', 'title': 'MiniZed', 'menuItems': [item('mzProbe', 'M1. Probe the parts (changes nothing)'), item('mzDraw', 'M2. Draw the schematic on this EMPTY page')]}],
                       'pcb': [{'id': 'mzPcbMenu', 'title': 'MiniZed', 'menuItems': [item('mzPlaceCheck', 'M3. Check that every part fits (changes nothing)'), item('mzPlace', 'M4. Outline, holes, parts, text (one Ctrl+Z)'), item('mzRules', 'M5. Net classes for +5V, GND, 3V3 (no colours)'),
                           item('mzRoute', 'M6. Route: tracks, vias, copper areas (one Ctrl+Z)'), item('mzDrc', 'M7. Check the design rules (changes nothing)'),
                           item('mzRepair', 'M8. Repair missing or loose tracks and vias (one Ctrl+Z)'),
                           item('mzSilkProbe', 'M9. LED outlines: look (changes nothing)'),
                           item('mzSilkOff', 'M10. Take the outlines and names of the LEDs off'), item('mzSilkOn', 'M11. Put them back')]}]}}
json.dump(cfg, open(cp, 'w', encoding='utf-8'), indent='\t'); json.dump({}, open(os.path.join(H, 'locales', 'en.json'), 'w'))
body = open(os.path.join(H, 'mz_template.js'), encoding='utf-8').read().replace('__DATA__', json.dumps(data, ensure_ascii=False), 2).replace(json.dumps(data, ensure_ascii=False), 'design.py data', 1)
json.dump(data, open(os.path.join(H, 'dist', 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False)
open(os.path.join(H, 'dist', 'mz_build.js'), 'w', encoding='utf-8').write(body + '\nmodule.exports = { mzBuild };\n')
fns = {'mzProbe': 'probe', 'mzDraw': 'draw', 'mzPlaceCheck': 'placeCheck', 'mzPlace': 'place', 'mzRules': 'rules', 'mzRoute': 'route', 'mzDrc': 'drc', 'mzRepair': 'repair', 'mzSilkProbe': 'silkProbe', 'mzSilkOff': 'silkOff', 'mzSilkOn': 'silkOn'}
index = 'var edaEsbuildExportName = (() => {\n' + body + """
  async function show(title, rep) {
    rep = Object.assign({ extension: 'minized-adapter v%s' }, rep);
    try { console.log(title + '\\n' + JSON.stringify(rep, null, 1)); } catch (e) {}
    let txt = Object.entries(rep).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\\n'); if (txt.length > 9000) txt = txt.slice(0, 9000) + ' ...';
    try { eda.sys_Dialog.showInformationMessage('Full report: browser console (F12).\\n\\n' + txt, title); } catch (e) {}
  }
  async function run(mode) { try { await show('MiniZed ' + mode + ' report', await mzBuild(eda, mode)); } catch (e) { await show('MiniZed ' + mode + ' failed', { error: String((e && e.message) || e) }); } }
  return { activate() {}, %s };
})();
""" % (VERSION, ', '.join("%s() { return run('%s'); }" % kv for kv in fns.items()))
ip = os.path.join(H, 'dist', 'index.js'); open(ip, 'w', encoding='utf-8').write(index)
c = subprocess.run(['node', '--check', ip], capture_output=True, text=True, encoding='utf-8')
if c.returncode: raise SystemExit('REFUSED: syntax error ' + c.stderr[:800])
logo = os.path.join(H, 'images', 'logo.png')
if not os.path.exists(logo):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (128, 128), (32, 58, 51)); ImageDraw.Draw(im).text((64, 64), 'MZ', anchor='mm', fill=(224, 175, 74), font=ImageFont.truetype('C:/Windows/Fonts/calibrib.ttf', 64)); im.save(logo)
out = os.path.join(H, 'release', 'minized-adapter_v%s.eext' % VERSION)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for rel in ('extension.json', 'dist/index.js', 'images/logo.png', 'locales/en.json'): z.write(os.path.join(H, rel), rel)
if not data['route']: print('NOT FOR RELEASE: no routing inside')
print('packaged', out, os.path.getsize(out), 'bytes;', len(d.PARTS), 'parts,', len(d.CONN), 'connections,', len(nets), 'nets')
