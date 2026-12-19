"""Package the DTL (diode-transistor logic) builder as an EasyEDA Pro extension (.eext).
Usage:  python build_eext.py
Reads ../dtlnand2/parts.csv and ../dtlnand2/netlist.csv, fills them into relay_template.js, writes ../easyeda_ext/ and
../easyeda_ext/release/dtl-logic_v<VERSION>.eext. Same layout as the UYK-7 extension (EasyEDA's pro-api-sdk):
extension.json + dist/index.js (IIFE, global 'edaEsbuildExportName') + images/ + locales/, zipped.
Menu: schematic editor > DTL.
"""
import csv, json, os, subprocess, uuid, zipfile

VERSION = '1.35.0'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
EXT = os.path.join(ROOT, 'easyeda_ext')
BOARD = os.path.join(ROOT, 'dtlnand2')

# Schematic positions, units of 10 mil, origin = sheet bottom-left, Y up (same convention as the UYK-7 builder).
# Roughly the hand drawing: inputs left, R1 above the AND node, D3 into Q1, R2 above Q1.
POS = {'D1': [300, 400], 'D2': [300, 300], 'R1': [450, 600], 'D3': [550, 400], 'Q1': [750, 400], 'R2': [750, 600]}

for d in ('dist', 'images', 'locales', 'release'):
    os.makedirs(os.path.join(EXT, d), exist_ok=True)

parts = []
for r in csv.DictReader(open(os.path.join(BOARD, 'parts.csv'), encoding='utf-8')):
    if r['Ref'] not in POS: raise SystemExit('REFUSED: no schematic position for ' + r['Ref'] + ' in POS')
    parts.append({'ref': r['Ref'], 'lcsc': r['LCSC'], 'mpn': r['MPN'], 'x': POS[r['Ref']][0], 'y': POS[r['Ref']][1]})
nets = [{'ref': r['Designator'], 'pin': r['Pin'], 'net': r['Net']}
        for r in csv.DictReader(open(os.path.join(BOARD, 'netlist.csv'), encoding='utf-8'))]
refs = {p['ref'] for p in parts}
for n in nets:
    if n['ref'] not in refs: raise SystemExit('REFUSED: netlist names ' + n['ref'] + ', which is not in parts.csv')

cfg_path = os.path.join(EXT, 'extension.json')
old_uuid = json.load(open(cfg_path, encoding='utf-8')).get('uuid') if os.path.exists(cfg_path) else None
cfg = {
    'name': 'dtl-logic',
    'uuid': old_uuid or uuid.uuid4().hex,
    'displayName': 'DTL logic (diode-transistor logic)',
    'description': 'Builds the DTL_NAND2 reuse block from LCSC through-hole parts, and wires DTL_NAND2 blocks into a DTL_DLATCH.',
    'version': VERSION,
    'publisher': 'Relay computer project',
    'engines': {'eda': '^4.0.0'},
    'license': 'Apache-2.0',
    'repository': {'type': 'extension-store', 'url': ''},
    'categories': 'Other',
    'keywords': ['Tool'],
    'images': {'logo': './images/logo.png'},
    'homepage': '', 'bugs': '',
    'activationEvents': {},
    'entry': './dist/index',
    'dependentExtensions': {},
    'headerMenus': {
        'sch': [{'id': 'dtlMenu', 'title': 'DTL', 'menuItems': [
            {'id': 'dtlProbe', 'title': 'G1. Probe the LCSC parts (changes nothing)', 'registerFn': 'probeParts'},
            {'id': 'dtlNand2', 'title': 'G2. DTL_NAND2: draw the gate inside the DTL_NAND2 reuse block (ports A, B, Y)', 'registerFn': 'dtlNand2'},
            {'id': 'dtlDlatch', 'title': 'G3. DTL_DLATCH: wire 4 hand-placed DTL_NAND2 blocks (ports D, E, Q, QN)', 'registerFn': 'dtlDlatch'},
            {'id': 'dtlMux', 'title': 'G4. DTL_2MUX_LATCH: wire 4 DTL_NAND2 + 1 DTL_DLATCH (one bit; ports A, B, S, E, Q, QN)', 'registerFn': 'dtlMux'},
            {'id': 'dtlReg16', 'title': 'G5. DTL register, 16 bits on one page: 16 DTL_2MUX_LATCH (2 columns) + 2 DTL_NAND2 HOLD inverters', 'registerFn': 'dtlReg16'},
            {'id': 'dtlRename', 'title': 'G6. Rename nets on this page: A0-15 -> D_ABUS0-F, B0-15 -> D_DBUS0-7, D_LDL/D_LDH -> HOLD_L/HOLD_H', 'registerFn': 'dtlRename'},
            {'id': 'dtlPortFix', 'title': 'G7. Fix port names on this page: replace ports still named A0-15 / B0-15 with D_ABUS / D_DBUS ports', 'registerFn': 'dtlPortFix'},
            {'id': 'dtlWireFix', 'title': 'G8. Fix wire names at ports: redraw each stub on a D_ABUS / D_DBUS / HOLD port with the port name', 'registerFn': 'dtlWireFix'},
            {'id': 'dtlRebuild16', 'title': 'G9. Rebuild the register page: clear its wires and ports (blocks stay), redraw with D_ABUS0-F / D_DBUS0-7 inputs and D_ENH / D_ENL selects, Q -> REG0-15', 'registerFn': 'dtlRebuild16'},
            {'id': 'dtlConns', 'title': 'G10. Conns page: W_ABUS0-F -> REG0-15 read-back bus on U3/U4 GPA, remove W_DBUS0-7', 'registerFn': 'dtlConns'},
            {'id': 'dtlU2Rewire', 'title': 'G11. Conns page: redraw U2 GPB (D_DBUS0-7) clean; U7 GPB0-3 nets -> U2 GPA7-4; LEDF4-1 -> U2 GPA3-0', 'registerFn': 'dtlU2Rewire'},
            {'id': 'dtlSwapSP', 'title': 'G12. Conns page: U2, U3, U4 MCP23017-E/SO -> MCP23017-E/SP (C647352, DIP-28), same pins', 'registerFn': 'dtlSwapSP'},
            {'id': 'dtlVccReg', 'title': 'G13. Conns page: add LD1117AV33 (TO-220) VCC regulator, +5V in, 10uF caps in and out', 'registerFn': 'dtlVccReg'},
            {'id': 'dtlVccWire', 'title': 'G14. Conns page: wire the LD1117 + two 10uF caps already placed (+5V / VCC / GND stubs with flags)', 'registerFn': 'dtlVccWire'},
            {'id': 'dtlRegLeds', 'title': 'G15. Reg page: copy the bit 15 LED (LEDR15 + RLED15 + GND, off REG15) to bits 14..0', 'registerFn': 'dtlRegLeds'},
            {'id': 'dtlPcbCapture', 'title': 'G16. PCB: capture the selected cell (parts + tracks relative to Q1) as a pattern - changes nothing', 'registerFn': 'dtlPcbCapture'},
            {'id': 'dtlRegHC', 'title': 'G19. Reg page: bits 15-8 -> 2 x CD74HC157E mux + 4 x CD74HC74E flip-flop (removes BIT15..BIT8 + INV_H; bits 7-0 stay DTL)', 'registerFn': 'dtlRegHC'},
            {'id': 'dtlLaHeaders', 'title': 'G20. Conns page: 6 logic analyser headers LA1-LA6 (2x8, C68234): D_ABUS F-8 / 7-0, D_DBUS, REG 15-8 / 7-0, control; even pins GND', 'registerFn': 'dtlLaHeaders'},
            {'id': 'dtlEspLeds', 'title': 'G22. Conns page: 8 ESP32 LEDs (G4 G5-G8 G10 G20 G21), BUZ1 removed, GPIO9 left free', 'registerFn': 'dtlEspLeds'},
            {'id': 'dtlHcDecap', 'title': 'G23. Reg page: (re)draw 100 nF caps C11-C16 for U11-U16 outside the page frame', 'registerFn': 'dtlHcDecap'},
            {'id': 'dtlGpio2', 'title': 'G24. Conns page: rename SEL2BP -> GPIO2 (U1-11, H5-6)', 'registerFn': 'dtlGpio2'},
            {'id': 'dtlThtSwap2', 'title': 'G25. Reg + Conns pages: last SMD parts -> through-hole (LEDR/RLED, LEDF/RLEDF, R97-R102 10k, R106)', 'registerFn': 'dtlThtSwap2'},
            {'id': 'dtlThtSwap', 'title': 'G21. Conns page: G5-G10 LEDs + RG5-RG10 resistors SMD -> through-hole (C99771 3 mm red, C119317 470R metal film)', 'registerFn': 'dtlThtSwap'},
            {'id': 'dtlLa7', 'title': 'G42. Reg page: logic analyser header LA7 (2x8, like LA2): MD8..MD15 on odd pins, GND on even pins, under C16', 'registerFn': 'dtlLa7'},
            {'id': 'dtlLa8', 'title': 'G43. Reg page: MD1..MD7 stubs on BIT1..BIT7 (copy of the BIT0 MD0 stub) + header LA8 (MD0..MD7 / GND) under LA7', 'registerFn': 'dtlLa8'},
            {'id': 'dtlVddVcc', 'title': 'G40. Merge VDD into VCC on this page (flags/ports/wires named VDD -> VCC); run on every page', 'registerFn': 'dtlVddVcc'},
            {'id': 'dtlAbout', 'title': 'About', 'registerFn': 'about'}]}],
        'pcb': [{'id': 'dtlPcbMenu', 'title': 'DTL', 'menuItems': [
            {'id': 'dtlPcbCells', 'title': 'G18 Copy gate layout', 'registerFn': 'dtlPcbCells'},
            {'id': 'dtlPcbFitPlan', 'title': 'G26 Fit plan (no change)', 'registerFn': 'dtlPcbFitPlan'},
            {'id': 'dtlPcbFit', 'title': 'G27 Fit: move gates', 'registerFn': 'dtlPcbFit'},
            {'id': 'dtlPcbFitPlan6', 'title': 'G30 Fit 6 cols plan (no change)', 'registerFn': 'dtlPcbFitPlan6'},
            {'id': 'dtlPcbFit6', 'title': 'G31 Fit 6 cols: move gates', 'registerFn': 'dtlPcbFit6'},
            {'id': 'dtlPcbMcp', 'title': 'G32 Place MCP23017 + LA headers + pull-ups/caps', 'registerFn': 'dtlPcbMcp'},
            {'id': 'dtlPcbHc', 'title': 'G33 Place 74HC U11-U16 + C11-C16', 'registerFn': 'dtlPcbHc'},
            {'id': 'dtlPcbLed', 'title': 'G34 Place LEDR0-15 + RLED0-15', 'registerFn': 'dtlPcbLed'},
            {'id': 'dtlPcbLedG', 'title': 'G36 Place G4-G21 + RG (box above RLED row, ESP32 order)', 'registerFn': 'dtlPcbLedG'},
            {'id': 'dtlPcbLedF', 'title': 'G37 Place LEDF1-4 + RLEDF1-4', 'registerFn': 'dtlPcbLedF'},
            {'id': 'dtlPcbSpread', 'title': 'G38 Edge 200 mil + spread NAND2 gates', 'registerFn': 'dtlPcbSpread'},
            {'id': 'dtlPcbPower', 'title': 'G39 Power parts into the P4 corner + re-flow gates', 'registerFn': 'dtlPcbPower'},
            {'id': 'dtlPcbShowRef', 'title': 'G41 Show hidden ref des (non-DTL), centred on the part, top silk', 'registerFn': 'dtlPcbShowRef'},
            {'id': 'dtlPcbRebase', 'title': 'G35 Re-base: hole at 0,0, outline at -190,476', 'registerFn': 'dtlPcbRebase'},
            {'id': 'dtlPcbProbe', 'title': 'G28 Probe (no change)', 'registerFn': 'dtlPcbProbe'},
            {'id': 'dtlPcbHideRef', 'title': 'G29 Hide DTL refdes', 'registerFn': 'dtlPcbHideRef'},
            {'id': 'dtlPcbCapture2', 'title': 'G16 Capture cell (no change)', 'registerFn': 'dtlPcbCapture'},
            {'id': 'dtlPcbRestore', 'title': 'G17 Restore controller parts', 'registerFn': 'dtlPcbRestore'}]}],
    },
}
json.dump(cfg, open(cfg_path, 'w', encoding='utf-8'), indent='\t')
json.dump({}, open(os.path.join(EXT, 'locales', 'en.json'), 'w'))

body = open(os.path.join(HERE, 'relay_template.js'), encoding='utf-8').read()
body = body.replace('__DATA__', json.dumps({'parts': parts, 'nets': nets}))
# The built-up template is also written out on its own, so mock_test.js can load it
open(os.path.join(EXT, 'relay_build.js'), 'w', encoding='utf-8').write(body)

index = f"""var edaEsbuildExportName = (() => {{
{body}
  async function show(title, rep) {{
    if (rep && typeof rep === 'object' && !Array.isArray(rep)) {{
      rep = Object.assign({{ extension: 'v{VERSION}' }}, rep);
      const o = {{}}; for (const k of ['extension', 'mode', 'problems', 'next']) if (k in rep) o[k] = rep[k];
      for (const k of ['placed', 'wires', 'pinsSeen']) if (rep[k] === 0 || (rep[k] && typeof rep[k] === 'object' && !Object.keys(rep[k]).length)) delete rep[k];
      rep = Object.assign(o, rep);
    }}
    const full = JSON.stringify(rep, null, 1);
    try {{ console.log(title + '\\n' + full); }} catch (e) {{}}
    let copied = false;
    try {{ if (navigator && navigator.clipboard) {{ await navigator.clipboard.writeText(full); copied = true; }} }} catch (e) {{}}
    // one line per item, problems + next first: short enough to fit the window
    let txt = rep && typeof rep === 'object' && !Array.isArray(rep) ? Object.entries(rep).map(([k, v]) => k + ': ' + JSON.stringify(v)).join('\\n') : String(rep);
    if (txt.length > 2500) txt = txt.slice(0, 2500) + ' ...';
    txt = (copied ? 'FULL REPORT COPIED - just paste it to Claude (Ctrl+V).\\n\\n' : 'Full report: browser console (F12).\\n\\n') + txt;
    try {{ eda.sys_Dialog.showInformationMessage(txt, title); }} catch (e) {{}}
  }}
  async function run(mode) {{
    try {{ await show('DTL ' + mode + ' report', await relayBuild(eda, mode)); }}
    catch (e) {{ await show('DTL ' + mode + ' failed', {{ error: String((e && e.message) || e) }}); }}
  }}
  function activate() {{}}
  function probeParts() {{ return run('probe'); }}
  function dtlNand2() {{ return run('dtlnand2'); }}
  function dtlDlatch() {{ return run('dtldlatch'); }}
  function dtlMux() {{ return run('dtl2muxlatch'); }}
  function dtlReg16() {{ return run('dtlreg16'); }}
  function dtlRename() {{ return run('netrename'); }}
  function dtlPortFix() {{ return run('portfix'); }}
  function dtlWireFix() {{ return run('wirefix'); }}
  function dtlRebuild16() {{ return run('rebuild16'); }}
  function dtlConns() {{ return run('conns'); }}
  function dtlU2Rewire() {{ return run('u2rewire'); }}
  function dtlSwapSP() {{ return run('swapsp'); }}
  function dtlVccReg() {{ return run('vccreg'); }}
  function dtlVccWire() {{ return run('vccwire'); }}
  function dtlRegLeds() {{ return run('regleds'); }}
  function dtlPcbCapture() {{ return run('pcbcapture'); }}
  function dtlPcbRestore() {{ return run('pcbrestore'); }}
  function dtlPcbCells() {{ return run('pcbcells'); }}
  function dtlPcbFitPlan() {{ return run('pcbfitplan'); }}
  function dtlPcbFit() {{ return run('pcbfit'); }}
  function dtlPcbFitPlan6() {{ return run('pcbfitplan6'); }}
  function dtlPcbFit6() {{ return run('pcbfit6'); }}
  function dtlPcbMcp() {{ return run('pcbmcp'); }}
  function dtlPcbHc() {{ return run('pcbhc'); }}
  function dtlPcbLed() {{ return run('pcbled'); }}
  function dtlPcbLedG() {{ return run('pcbledg'); }}
  function dtlPcbLedF() {{ return run('pcbledf'); }}
  function dtlPcbSpread() {{ return run('pcbspread'); }}
  function dtlPcbPower() {{ return run('pcbpower'); }}
  function dtlVddVcc() {{ return run('vddvcc'); }}
  function dtlLa7() {{ return run('la7'); }}
  function dtlLa8() {{ return run('la8'); }}
  function dtlPcbShowRef() {{ return run('pcbshowref'); }}
  function dtlPcbRebase() {{ return run('pcbrebase'); }}
  function dtlPcbProbe() {{ return run('pcbprobe'); }}
  function dtlPcbHideRef() {{ return run('pcbhiderefdes'); }}
  function dtlRegHC() {{ return run('reghc'); }}
  function dtlLaHeaders() {{ return run('laheaders'); }}
  function dtlThtSwap() {{ return run('thtswap'); }}
  function dtlEspLeds() {{ return run('espleds'); }}
  function dtlHcDecap() {{ return run('hcdecap'); }}
  function dtlGpio2() {{ return run('gpio2'); }}
  function dtlThtSwap2() {{ return run('thtswap2'); }}
  function about() {{
    try {{ eda.sys_Dialog.showInformationMessage('DTL logic v{VERSION}. G1 probes the parts. G2: inside the DTL_NAND2 reuse block, draws the gate. G3: place four DTL_NAND2 blocks by hand (2 left, 2 right), then G3 wires the D latch.', 'About'); }} catch (e) {{}}
  }}
  return {{ activate, probeParts, dtlNand2, dtlDlatch, dtlMux, dtlReg16, dtlRename, dtlPortFix, dtlWireFix, dtlRebuild16, dtlConns, dtlU2Rewire, dtlSwapSP, dtlVccReg, dtlVccWire, dtlRegLeds, dtlPcbCapture, dtlPcbRestore, dtlPcbCells, dtlPcbFitPlan, dtlPcbFit, dtlPcbFitPlan6, dtlPcbFit6, dtlPcbMcp, dtlPcbHc, dtlPcbLed, dtlPcbLedG, dtlPcbLedF, dtlPcbSpread, dtlPcbPower, dtlPcbRebase, dtlPcbProbe, dtlPcbHideRef, dtlRegHC, dtlLaHeaders, dtlThtSwap, dtlEspLeds, dtlHcDecap, dtlGpio2, dtlThtSwap2, dtlVddVcc, dtlPcbShowRef, dtlLa7, dtlLa8, about }};
}})();
"""
index_path = os.path.join(EXT, 'dist', 'index.js')
open(index_path, 'w', encoding='utf-8').write(index)
# Refuse to package code that does not parse (a broken build makes every menu silently do nothing in EasyEDA)
chk = subprocess.run(['node', '--check', index_path], capture_output=True, text=True)
if chk.returncode != 0: raise SystemExit('REFUSED: dist/index.js has a syntax error - nothing packaged. ' + (chk.stderr or '')[:800])

logo = os.path.join(EXT, 'images', 'logo.png')
try:
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (128, 128), (30, 40, 70)); d = ImageDraw.Draw(im)
    d.rectangle((30, 30, 70, 90), outline=(255, 209, 102), width=5)      # a NAND-ish body
    d.pieslice((40, 30, 100, 90), -90, 90, outline=(255, 209, 102), width=5)
    d.ellipse((100, 54, 112, 66), outline=(255, 209, 102), width=4)
    d.text((40, 98), 'DTL', fill=(244, 238, 220), font=ImageFont.truetype('C:/Windows/Fonts/calibrib.ttf', 24))
    im.save(logo)
except Exception as e:
    if not os.path.exists(logo): raise SystemExit('REFUSED: no logo and Pillow failed: ' + str(e))

out = os.path.join(EXT, 'release', f"{cfg['name']}_v{VERSION}.eext")
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for rel in ['extension.json', 'dist/index.js', 'images/logo.png', 'locales/en.json']:
        z.write(os.path.join(EXT, rel), rel)
print('packaged', out, os.path.getsize(out), 'bytes')
