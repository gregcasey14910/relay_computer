"""Run short programs on the real CYD and compare with the simulator.  python tests/hardware_check.py COM28"""
import queue
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rcctrl.basic import compile_basic  # noqa: E402
from rcctrl.link import Link  # noqa: E402
from rcctrl.sim import Sim  # noqa: E402

MATH = """10 FOR I = 1 TO 2
20 INPUT A, B
30 PRINT A + B; " "; A - B; " "; A * B; " "; A / B
40 IF A < B THEN PRINT "LESS"
50 NEXT I"""
TESTS = [("squares", (ROOT / "programs/squares.bas").read_text().replace("TO 12", "TO 3"), []),
         ("fibonacci", (ROOT / "programs/fibonacci.bas").read_text().replace("TO 20", "TO 5"), []),
         ("math", MATH, [20000, 7, -300, 25])]


def expected(c, inputs):
    s, todo = Sim(c.program.image()), list(inputs)
    while True:
        s.run()
        if s.pc not in c.inputs:
            return s
        s.switches = todo.pop(0) & 0xFFFF


def main():
    link, bad = Link(sys.argv[1]), 0
    link.hello()
    link.command("F", "4")
    for name, source, inputs in TESTS:
        c = compile_basic(source)
        want, todo = expected(c, inputs), list(inputs)
        image = c.program.image()
        t0 = time.monotonic()
        link.download(image)
        t1 = time.monotonic()
        while not link.events.empty():
            link.events.get()
        link.command("G")
        out, answered = "", None
        while time.monotonic() - t1 < 45:
            try:
                kind, v = link.events.get(timeout=1)
            except queue.Empty:
                continue
            if kind == "char":
                out += v
            if kind == "snap" and v.mode == "H" and v.regs["INST"] == 0xAE:
                if v.regs["PC"] in c.inputs and v.instructions != answered:
                    answered = v.instructions
                    link.command("X", f"{todo.pop(0) & 0xFFFF:X}")
                    link.command("G")
                elif v.regs["PC"] == want.pc:
                    break
        t2 = time.monotonic()
        same = out == want.out and link.read(0, len(image)) == want.mem[:len(image)]
        bad += not same
        print(f"{name}: {'PASS' if same else 'FAIL'}  {len(image)} bytes, download {t1 - t0:.1f} s, "
              f"run {t2 - t1:.1f} s, {want.steps / (t2 - t1):.0f} instructions/s", flush=True)
        if not same:
            print(repr(out), "\n", repr(want.out))
    link.command("F", "0")
    link.close()
    sys.exit(bad > 0)


main()
