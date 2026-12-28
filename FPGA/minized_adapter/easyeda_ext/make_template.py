"""One-time: takes the proven probe + draw code from the ALU extension and adds the MiniZed_Adapter PCB mode (place.js)."""
import os
H = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(H, '..', '..', '..', 'alu', 'easyeda_ext', 'alu_template.js')
s = open(A, encoding='utf-8').read()
s = s[s.index('async function aluBuild'):s.index('  // ---------------- A3 update')]
def r(a, b, n=1):
    global s; assert s.count(a) >= 1, a; s = s.replace(a, b)
r('async function aluBuild', 'async function mzBuild')
r("const al = (ALIAS[want] || [want]).map(norm);\n    return pins.find(p => norm(p.name) && al.includes(norm(p.name))) || null;   // by NAME only",
  "const sign = { A: '+', K: '-' }[want], al = (ALIAS[want] || [want]).map(norm);\n    return pins.find(p => (sign && String(p.name).trim() === sign) || (norm(p.name) && al.includes(norm(p.name)))) || null;   // by NAME only")
for a, b in (('A1 probe', 'M1 probe'), ('A2 draw', 'M2 draw'), ('Do not run A2 yet', 'Do not run M2 yet'), ('Next: A2 on', 'Next: M2 on'), ('then run A2 again', 'then run M2 again')): r(a, b)
head = '/* MiniZed_Adapter: EasyEDA Pro builder. __DATA__ is filled in by build_eext.py from design.py. M1 / M2 code comes from the ALU extension. */\n'
open(os.path.join(H, 'mz_template.js'), 'w', encoding='utf-8').write(head + s + open(os.path.join(H, 'place.js'), encoding='utf-8').read() + '\n  report.problems.push("unknown mode"); return report;\n}\n')
