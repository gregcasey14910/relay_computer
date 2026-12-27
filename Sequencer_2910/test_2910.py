"""python test_2910.py [tables | machine | programs]     (without a word: all three)
tables    the microcode, state by state, against the Master's own C++ decoder, compiled here
machine   the simulated board, every opcode with every set of flags and random registers, against PC_RC_CTRL's simulator
programs  whole programs in lockstep with that simulator, a complete pass of exercise.bas among them"""
import os
import random
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from board import Esp32
from microcode import ALU, ASRC, DSRC, DST, SEQ, image, instruction, unpack, word_of
from rcctrl.basic import build_file
from rcctrl.sim import Sim

ROOT = Path(__file__).resolve().parents[1]
GXX = Path(r"D:\Xilinx\Vivado\2021.1\tps\mingw\6.2.0\win64.o\nt\bin\g++.exe")


def body(text, start):
    """A C++ function or enum from its first words to its closing brace."""
    a = text.index(start)
    i = text.index("{", a)
    depth = 0
    while True:
        depth += {"{": 1, "}": -1}.get(text[i], 0)
        i += 1
        if not depth:
            return text[a:i]


def master_table():
    """{(opcode, flags): [the set of signals in each state]} from the source of the Master."""
    control = (ROOT / "Master/control.cpp").read_text(encoding="utf8")
    seq = (ROOT / "Master/sequencer.cpp").read_text(encoding="utf8")
    p2p = (ROOT / "common/P2P_Signals.h").read_text(encoding="utf8")
    enum = body(p2p, "enum BitField")
    names = re.findall(r"^\s*(\w+)\s*=\s*(\d+)", enum, re.M)
    swd = re.search(r"if \((.*)\) varValues\[Da_B\] = front_switches & 0xFF;", control)[1]
    swa = re.search(r"if \((.*)\) varValues\[Ad_B\] = front_switches;", control)[1]
    halt = re.search(r"if \((state == 9 .*)\) HALT = 1;", control)[1].replace("varValues[INST]", "inst")
    assert "if (state == 8 || state == 9) {" in control and "if (state == 4) decode_instruction" in control
    source = "#include <cstdio>\n#include <cstdint>\n#include <cstring>\n" + enum + ";\n" + f"""
static bool t[68][64]; static int F; static bool decode_quiet = true;
struct {{ template<class... A> void printf(A...) {{}} }} Serial; static int varValues[4], PC_R = 0;
static bool if_s() {{ return F & 4; }} static bool if_c() {{ return F & 2; }} static bool if_z() {{ return F & 1; }}
static void set_bits(uint8_t n, uint8_t s, uint8_t c) {{ for (int i = s; i < s + c; i++) if (i < 24) t[n][i] = true; }}
{body(seq, "uint8_t get_Load_line")}
{body(seq, "uint8_t get_Select_line")}
{body(seq, "void set_fetch_tbits")}
{body(control, "static void decode_instruction")}
int main() {{
  for (int op = 0; op < 256; op++) for (F = 0; F < 8; F++) {{
    memset(t, 0, sizeof t); set_fetch_tbits(); uint8_t inst = op; decode_instruction(inst);
    int end = 24;
    for (int s = 23; s > 0; s--)
      if ((s == 8 && t[AT08][s]) || (s == 10 && t[AT10][s]) || (s == 12 && t[AT12][s]) || (s == 14 && t[AT14][s])) end = s;
    for (int state = 0; state < end; state++) {{
      printf("%d %d %d", op, F, state);
      for (int n = 0; n < 68; n++) if (t[n][state]) printf(" %d", n);
      if ((state == 8 || state == 9) && ({swd})) printf(" 100");
      if ((state == 8 || state == 9) && ({swa})) printf(" 101");
      if ({halt}) printf(" 102");
      printf("\\n");
    }}
  }}
}}"""
    by_number = {int(n): name for name, n in names} | {100: "SWD", 101: "SWA", 102: "HALT"}
    with tempfile.TemporaryDirectory() as d:
        (Path(d) / "m.cpp").write_text(source)
        env = os.environ | {"PATH": f"{GXX.parent};{os.environ['PATH']}"}
        subprocess.run([str(GXX), "-std=c++11", "-static", "-o", d + r"\m.exe", d + r"\m.cpp"], check=True, env=env)
        text = subprocess.run([d + r"\m.exe"], capture_output=True, text=True, check=True).stdout
    table = {}
    for line in text.splitlines():
        op, flags, state, *signals = map(int, line.split())
        states = table.setdefault((op, flags), [])
        assert state == len(states)
        states.append({by_number[n] for n in signals} - {"AT08", "AT10", "AT12", "AT14"})
    return table


def signals(word):
    f = unpack(word)
    if f["dsrc"] >= len(DSRC) or f["asrc"] >= len(ASRC) or f["dst"] >= len(DST) or f["seq"] >= len(SEQ):
        return {"?"}
    s = {DSRC[f["dsrc"]], ASRC[f["asrc"]], DST[f["dst"]]} - {"-"}
    s |= {n for n in ("LXY", "LPC", "LIC") if f[n]}
    if DSRC[f["dsrc"]] == "IALU":
        s.add(ALU[f["alu"]])
    elif f["alu"]:
        s.add("?")
    return s | ({"HALT"} if f["halt"] else set())


def walk(code, op, flags):
    """The words the 2910 goes through, by the rules of the microcode alone."""
    path, state = [], 0
    while len(path) < 40:
        w = sum(code[n << 13 | op << 5 | state] << 8 * n for n in range(3))
        f = unpack(w)
        path.append(signals(w))
        if f["seq"] == 0:
            break
        cond = f["cond"]
        jump = (cond & 8 and flags & 4) or (cond & 4 and flags & 2) or (cond & 2 and flags & 1) or (cond & 1 and not flags & 1)
        state = 24 if f["seq"] == 1 and not jump else state + 1 & 31
    return path


def differences(code, table, ops=range(256)):
    return [(op, fl) for op in ops for fl in range(8) if walk(code, op, fl) != table[op, fl]]


def tables():
    table, code = master_table(), image()
    bad = differences(code, table)
    states = sum(len(v) for v in table.values())
    assert len(table) == 2048
    for op in range(256):
        for s in range(5):
            assert word_of(instruction(op)[s]) == word_of(instruction(0)[s]), "fetch differs"
    print(f"tables: 256 opcodes x 8 sets of flags, {states} states against the Master's decoder: {len(bad)} differ {bad[:5]}")
    # does the comparison notice a wrong microcode? one bit wrong in a word that is used
    random.seed(1)
    seen, tries = 0, 400
    for _ in range(tries):
        op = random.randrange(256)
        broken, state = bytearray(code), random.choice(list(instruction(op)))
        broken[random.randrange(3) << 13 | op << 5 | state] ^= 1 << random.randrange(8)
        seen += bool(differences(broken, table, [op]))
    print(f"        one wrong bit put in, {tries} times: noticed {seen}, the others are cond bits where no GOTO is decided")
    return not bad and seen > 0


def same(a, b):
    return (a.r, a.m, a.xy, a.j, a.pc, a.inst, a.z, a.c, a.s, a.halted, a.out) == \
           (b.r, b.m, b.xy, b.j, b.pc, b.inst, b.z, b.c, b.s, b.halted, b.out)


def machine():
    random.seed(2)
    a, b, bad, n, states = Esp32(microcode=image()), Sim(), 0, 0, 0
    for op in range(256):
        for flags in range(8):
            for _ in range(4):
                m = random.randrange(4096)
                pc = random.randrange(4093)
                setup = dict(r=[random.randrange(256) for _ in range(4)], m=m, xy=random.choice((0xFFFF, random.randrange(65536))),
                             j=random.randrange(65536), pc=pc, switches=random.randrange(65536), z=bool(flags & 1),
                             c=bool(flags & 2), s=bool(flags & 4), out="")
                content = bytes((op, random.randrange(256), random.randrange(256)))
                byte = random.randrange(256)
                for x in a, b:
                    for k, v in setup.items():
                        setattr(x, k, list(v) if k == "r" else v)
                    x.mem[m] = byte
                    x.mem[pc:pc + 3] = content
                s0, t0 = a.states, b.states
                a.step()
                b.step()
                bad += not (same(a, b) and a.mem == b.mem and a.states - s0 == b.states - t0)
                n += 1
                states += a.states - s0
    print(f"machine: {n} instructions, {states} states on the simulated board: {bad} wrong")
    return not bad


def programs():
    good, code = True, image()
    for name in "squares.bas", "fibonacci.bas", "exercise.bas":
        c = build_file(ROOT / "PC_RC_CTRL/programs" / name)
        img, a, b, t0 = c.program.image(), None, None, time.time()
        a, b = Esp32(img, code), Sim(img)
        a.card = b.card = name == "exercise.bas"
        per = (a.b.writes, a.b.reads)
        ok = True
        while ok:
            a.step()
            b.step()
            ok = same(a, b) and a.states == b.states and (b.steps % 2000 or a.mem == b.mem)
            if b.halted:
                if name != "exercise.bas":
                    break
                a.switches = b.switches = 64
            if name == "exercise.bas" and b.steps % 64 == 0 and "TOTAL " in b.out and b.out.endswith("IN USE\n"):
                break
        ok = bool(ok) and a.mem == b.mem and a.b.clocks == a.states
        good &= ok
        tail = (" " + re.search(r"PASS 1: .*", b.out)[0]) if "PASS 1: " in b.out else ""
        w, r = ((x - y) / a.states for x, y in zip((a.b.writes, a.b.reads), per))
        print(f"programs: {name}: {b.steps} instructions, {a.states} states, {'same as the simulator' if ok else 'DIFFERS'}, "
              f"{time.time() - t0:.0f} s.{tail}  I2C per state: {w:.1f} writes, {r:.1f} reads", flush=True)
    return good


if __name__ == "__main__":
    parts = [globals()[p] for p in sys.argv[1:]] or [tables, machine, programs]
    results = [p() for p in parts]
    print("PASS" if all(results) else "FAIL")
    sys.exit(not all(results))
