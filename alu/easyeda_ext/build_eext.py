"""Package the ALU Rev 2 schematic builder as an EasyEDA Pro extension (.eext).
Usage:  python build_eext.py
Reads design.py, fills it into alu_template.js, writes dist/index.js + extension.json and release/alu-rev2_v<VERSION>.eext
(same layout as the DTL / UYK-7 extensions: extension.json + dist/index.js IIFE + images/ + locales/, zipped).
Menu: schematic editor > ALU.
"""
import json, os, subprocess, sys, uuid, zipfile

VERSION = '0.8.1'
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import design

for d in ('dist', 'images', 'locales', 'release'):
    os.makedirs(os.path.join(HERE, d), exist_ok=True)

for ref, key in design.PARTS:
    if ref not in design.POS: raise SystemExit('REFUSED: no position for ' + ref)
data = {
    'lib': {k: list(v) for k, v in design.LIB.items()},
    'parts': [{'ref': r, 'key': k, 'x': design.POS[r][0], 'y': design.POS[r][1], 'rot': design.POS[r][2]} for r, k in design.PARTS],
    'conn': [{'ref': r, 'pin': p, 'net': n} for r, p, n in design.CONN],
    'power': sorted(design.POWER), 'ground': sorted(design.GROUND),
    'pcb': {'width': design.PCB_WIDTH, 'margin': design.PCB_MARGIN, 'rowGap': design.PCB_ROW_GAP, 'gap': design.PCB_GAP,
            'orient': design.ORIENT, 'minBox': design.MIN_BOX, 'rows': design.PCB_ROWS},
}

cfg_path = os.path.join(HERE, 'extension.json')
old_uuid = json.load(open(cfg_path, encoding='utf-8')).get('uuid') if os.path.exists(cfg_path) else None
cfg = {
    'name': 'alu-rev2', 'uuid': old_uuid or uuid.uuid4().hex,
    'displayName': 'ALU board Rev 2 (relay computer)',
    'description': 'Draws the ALU Rev 2 schematic (MCP23017 + 74LS181, ESP-NOW virtual back panel) on an empty page.',
    'version': VERSION, 'publisher': 'Relay computer project', 'engines': {'eda': '^4.0.0'}, 'license': 'Apache-2.0',
    'repository': {'type': 'extension-store', 'url': ''}, 'categories': 'Other', 'keywords': ['Tool'],
    'images': {'logo': './images/logo.png'}, 'homepage': '', 'bugs': '', 'activationEvents': {},
    'entry': './dist/index', 'dependentExtensions': {},
    'headerMenus': {'sch': [{'id': 'aluMenu', 'title': 'ALU', 'menuItems': [
        {'id': 'aluProbe', 'title': 'A1. Probe the parts (changes nothing)', 'registerFn': 'aluProbe'},
        {'id': 'aluDraw', 'title': 'A2. Draw the ALU Rev 2 schematic on this EMPTY page', 'registerFn': 'aluDraw'},
        {'id': 'aluSync', 'title': 'A3. Update this drawn schematic to the current design', 'registerFn': 'aluSync'},
        {'id': 'aluAbout', 'title': 'About', 'registerFn': 'about'}]}],
                    'pcb': [{'id': 'aluPcbMenu', 'title': 'ALU', 'menuItems': [
        {'id': 'aluPcbPlace', 'title': 'P1. Place every part on the 5 in board (one Ctrl+Z undoes it)', 'registerFn': 'aluPcbPlace'},
        {'id': 'aluPcbShrinkCheck', 'title': 'P2. Check: board 5 x 7 -> 5 x 4 in (changes nothing)', 'registerFn': 'aluPcbShrinkCheck'},
        {'id': 'aluPcbShrink', 'title': 'P3. Shrink board to 5 x 4 in, move all but P4 + top holes north 3 in (one Ctrl+Z)', 'registerFn': 'aluPcbShrink'},
        {'id': 'aluPcbPoursCheck', 'title': 'P4. Check: Inner1 +5V / VDD pours (changes nothing)', 'registerFn': 'aluPcbPoursCheck'},
        {'id': 'aluPcbPours', 'title': 'P5. Make the Inner1 +5V / VDD pours (replaces Inner1 pours, one Ctrl+Z)', 'registerFn': 'aluPcbPours'},
        {'id': 'aluPcbLayout', 'title': 'P6. List the board layout to a CSV file (changes nothing)', 'registerFn': 'aluPcbLayout'},
        {'id': 'aluPcbFitCheck', 'title': 'P7. Check: board 5 x 4 -> 4 x 4 in, move list (changes nothing)', 'registerFn': 'aluPcbFitCheck'},
        {'id': 'aluPcbFit', 'title': 'P8. Make the board 4 x 4 in and move the parts (one Ctrl+Z)', 'registerFn': 'aluPcbFit'},
        {'id': 'aluPcbAbout', 'title': 'About', 'registerFn': 'about'}]}]},
}
json.dump(cfg, open(cfg_path, 'w', encoding='utf-8'), indent='\t')
json.dump({}, open(os.path.join(HERE, 'locales', 'en.json'), 'w'))

body = open(os.path.join(HERE, 'alu_template.js'), encoding='utf-8').read().replace('__DATA__', json.dumps(data, ensure_ascii=False))
json.dump(data, open(os.path.join(HERE, 'dist', 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False)
open(os.path.join(HERE, 'dist', 'alu_build.js'), 'w', encoding='utf-8').write(body + '\nif (typeof module !== "undefined") module.exports = { aluBuild, planRegions };\n')

index = f"""var edaEsbuildExportName = (() => {{
{body}
  async function show(title, rep) {{
    if (rep && typeof rep === 'object') rep = Object.assign({{ extension: 'alu-rev2 v{VERSION}' }}, rep);
    const full = JSON.stringify(rep, null, 1);
    try {{ console.log(title + '\\n' + full); }} catch (e) {{}}
    let txt = rep && typeof rep === 'object' ? Object.entries(rep).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\\n') : String(rep);
    if (txt.length > 2500) txt = txt.slice(0, 2500) + ' ...';
    try {{ eda.sys_Dialog.showInformationMessage('Full report: browser console (F12).\\n\\n' + txt, title); }} catch (e) {{}}
  }}
  async function run(mode) {{
    try {{ await show('ALU ' + mode + ' report', await aluBuild(eda, mode)); }}
    catch (e) {{ await show('ALU ' + mode + ' failed', {{ error: String((e && e.message) || e) }}); }}
  }}
  function activate() {{}}
  function aluProbe() {{ return run('probe'); }}
  function aluDraw() {{ return run('draw'); }}
  function aluPcbPlace() {{ return run('pcb'); }}
  function aluSync() {{ return run('sync'); }}
  function aluPcbShrinkCheck() {{ return run('shrinkCheck'); }}
  function aluPcbShrink() {{ return run('shrink'); }}
  function aluPcbPoursCheck() {{ return run('poursCheck'); }}
  function aluPcbPours() {{ return run('pours'); }}
  function aluPcbLayout() {{ return run('layout'); }}
  function aluPcbFitCheck() {{ return run('fitCheck'); }}
  function aluPcbFit() {{ return run('fit'); }}
  function about() {{
    try {{ eda.sys_Dialog.showInformationMessage('ALU Rev 2 v{VERSION}. A1 probes the parts (changes nothing). A2 draws the whole schematic on an empty page with named stubs. A3 updates a drawn page to the current design. P1 (PCB editor) places every part on the 5 in board. P2 checks and P3 does the 5 x 7 -> 5 x 4 in shrink (top edge, P4 and the top holes stay; the rest moves north 3 in). P4 checks and P5 makes the Inner1 +5V / VDD pours. P6 lists the board layout to a CSV file. P7 checks and P8 makes the board 4 x 4 in (NW corner kept) with the parts moved in.', 'About'); }} catch (e) {{}}
  }}
  return {{ activate, aluProbe, aluDraw, aluPcbPlace, aluSync, aluPcbShrinkCheck, aluPcbShrink, aluPcbPoursCheck, aluPcbPours, aluPcbLayout, aluPcbFitCheck, aluPcbFit, about }};
}})();
"""
index_path = os.path.join(HERE, 'dist', 'index.js')
open(index_path, 'w', encoding='utf-8').write(index)
chk = subprocess.run(['node', '--check', index_path], capture_output=True, text=True)
if chk.returncode != 0: raise SystemExit('REFUSED: dist/index.js has a syntax error - nothing packaged. ' + (chk.stderr or '')[:800])

logo = os.path.join(HERE, 'images', 'logo.png')
if not os.path.exists(logo):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (128, 128), (30, 40, 70)); d = ImageDraw.Draw(im)
    d.polygon([(20, 20), (60, 20), (70, 50), (80, 20), (108, 20), (90, 108), (38, 108)], outline=(255, 192, 0), width=5)
    d.text((44, 52), 'ALU', fill=(244, 238, 220), font=ImageFont.truetype('C:/Windows/Fonts/calibrib.ttf', 24))
    im.save(logo)

out = os.path.join(HERE, 'release', f"alu-rev2_v{VERSION}.eext")
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for rel in ['extension.json', 'dist/index.js', 'images/logo.png', 'locales/en.json']:
        z.write(os.path.join(HERE, rel), rel)
print('packaged', out, os.path.getsize(out), 'bytes;', len(data['parts']), 'parts,', len(data['conn']), 'connections')
