"""BASIC programs run in the simulator; answers compared with Python."""
import random
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rcctrl.asm import AsmError, assemble, disassemble, length  # noqa: E402
from rcctrl.basic import BasicError, build_file, compile_basic, wrap  # noqa: E402
from rcctrl.sim import Sim  # noqa: E402

EDGE = [0, 1, -1, 2, 9, 10, 127, 128, -128, 255, 256, -255, -256, 1000, 32767, -32767, -32768]


def run(source, inputs=()):
    c = compile_basic(source)
    s = Sim(c.program.image())
    inputs = list(inputs)
    while True:
        s.run()
        if s.pc not in c.inputs:
            return s
        s.switches = inputs.pop(0) & 0xFFFF


def pairs(n, seed):
    rnd = random.Random(seed)
    size = lambda: rnd.choice((20, 300, 32767))
    return [(a, b) for a in EDGE for b in EDGE] + [
        (rnd.randint(-size(), size()), rnd.randint(-size(), size())) for _ in range(n)]


def ask(line, todo):
    """One program, many pairs through INPUT."""
    s = run(f"10 INPUT A, B\n20 IF A = 1234 THEN IF B = 4321 THEN END\n{line}\n90 GOTO 10",
            [x for p in todo + [(1234, 4321)] for x in p])
    return s.out.replace("? ", "").split()


@pytest.mark.parametrize("op", "+-*/")
def test_arithmetic(op):
    todo = [(a, b) for a, b in pairs(300, op) if b or op != "/"]
    def answer(a, b):
        if op == "/":
            q = abs(a) // abs(b)
            return wrap(-q if (a < 0) != (b < 0) else q)
        return wrap({"+": a + b, "-": a - b, "*": a * b}[op])
    assert ask(f"30 PRINT A {op} B", todo) == [str(answer(a, b)) for a, b in todo]


@pytest.mark.parametrize("op,py", [("=", "=="), ("<>", "!="), ("<", "<"), (">", ">"), ("<=", "<="), (">=", ">=")])
def test_compare(op, py):
    todo = pairs(200, op) + [(5, 5), (-300, -300)]
    want = [str(int(eval(f"{a}{py}{b}"))) for a, b in todo]
    assert ask(f"30 IF A {op} B THEN 50\n40 PRINT 0: GOTO 10\n50 PRINT 1", todo) == want
    for k in (0, 7, -7, 300, -32768 + 1):
        want = [str(int(eval(f"{a}{py}{k}"))) for a, b in todo]
        assert ask(f"30 R = 0: IF A {op} {k} THEN R = 1\n40 PRINT R", todo) == want


def test_random_expressions():
    rnd = random.Random(7)
    vals = {"A": 7, "B": -300, "C": 12345, "D": 0}

    def make(d):
        if d == 0 or rnd.random() < 0.2:
            return rnd.choice(list(vals) + [str(rnd.randint(0, 999))])
        return f"({make(d - 1)}{rnd.choice('+-*')}{make(d - 1)})"
    for _ in range(60):
        e = make(4)
        s = run("10 A=7:B=-300:C=12345\n20 PRINT -" + e)
        assert s.out == f"{wrap(-eval(e, {}, vals))}\n", e


def test_programs():
    out = {}
    for name, inputs in (("fibonacci", []), ("squares", []), ("average", [0, 3, 10, -4, 30])):
        out[name] = run((ROOT / f"programs/{name}.bas").read_text(), inputs).out
    fib = [0, 1]
    while len(fib) < 20:
        fib.append(fib[-1] + fib[-2])
    assert out["fibonacci"] == "".join(f"{i}\t{f}\n" for i, f in enumerate(fib, 1))
    assert out["squares"].splitlines()[1:] == [f"{n}\t{n * n}\t{n ** 3}" for n in range(1, 13)]
    assert "TOTAL 36, AVERAGE 12" in out["average"]
    s = Sim(build_file(ROOT / "programs/first.asm").program.image())
    s.run()
    assert s.r[0] == 5


def test_language():
    assert run("10 FOR I=5 TO 1 STEP -2:PRINT I;:NEXT\n20 FOR I=2 TO 1:PRINT I:NEXT I").out == "531"
    assert run('10 PRINT "A;""B""":REM x: y').out == 'A;"B"\n'
    assert run("10 IF 1=2 THEN PRINT 1: PRINT 2\n20 PRINT 3").out == "3\n"
    assert run("10 PRINT 5/(A)").out == "DIVIDE BY 0\n"
    assert run("10 GOSUB 10").out == "GOSUB/RETURN ERROR\n" == run("10 RETURN").out
    deep = "10 N=N+1:IF N=8 THEN 40\n20 GOSUB 10\n30 PRINT N;:RETURN\n40 PRINT 0:END"
    assert run(deep).out == "0\n"
    nested = "10 GOSUB 20:GOSUB 20:END\n20 PRINT 1;:GOSUB 30:PRINT 3;:RETURN\n30 PRINT 2;:RETURN"
    assert run(nested).out == "123123"


def test_second_run_is_the_same():
    s = run("10 A=A+1:GOSUB 20:PRINT A:END\n20 RETURN")
    s.reset(); s.run()
    assert s.out == "1\n1\n"


@pytest.mark.parametrize("bad", ["PRINT 1", "10 GOTO 20", "10 FOR I=1 TO 2", "10 NEXT", "10 A=40000",
                                 "10 FOO", '10 PRINT "A', "10 A=1/0", "10 IF A THEN 10", "10 A=1 2",
                                 "10 IF A=1 THEN", "10 A=", "20 A=1\n10 A=2", "10 PRINT @"])
def test_errors(bad):
    with pytest.raises(BasicError):
        compile_basic(bad)
    big = "\n".join(f"{n} A=B*C+D" for n in range(1, 200))
    with pytest.raises(BasicError):
        compile_basic(big)


def test_disassembler_round_trip():
    for op in range(256):
        text = disassemble(op, 0x12, 0x34)
        if text[0] == "?" or "?" in text:
            continue
        text = text.replace("1234", "0x1234")
        got = assemble(text).image()
        want = bytes([op, 0x12, 0x34][:length(op)])
        assert got == want or (op & 0xC0 == 0xC0 and text.startswith("lwi")), text
    with pytest.raises(AsmError):
        assemble("ldi a,16")
