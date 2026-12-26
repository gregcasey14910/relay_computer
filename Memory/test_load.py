"""Test loading a program:  python test_load.py <CYD port> <address of the UNO Q> [program.bas ...]
The PC sends the program to the CYD (env cyd_wifi) over USB, as PC_RC_CTRL does; the CYD passes it on to the UNO Q over
Wi-Fi. Then the UNO Q is read directly from the PC: all 4096 bytes must be the program. PC_RC_CTRL must be closed."""
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT), str(ROOT.parent / "PC_RC_CTRL")]
from rcctrl.basic import compile_basic  # noqa: E402
from rcctrl.link import Link  # noqa: E402
from test_memory import MER, Memory  # noqa: E402

SIZE = 4096


def contents(m):
    return bytes(v for a in range(0, SIZE, 64) for v in m.ask([(MER, a + i, 0) for i in range(64)]))


def main():
    names = sys.argv[3:] or ["squares.bas", "fibonacci.bas", "exercise.bas"]
    link, failed = Link(sys.argv[1]), 0
    link.hello()
    m = Memory(sys.argv[2])
    for name in names:
        image = compile_basic((ROOT.parent / "PC_RC_CTRL/programs" / name).read_text()).program.image()
        want = image + bytes(SIZE - len(image))
        t0 = time.monotonic()
        link.download(image)
        t1 = time.monotonic()
        same = False
        while not same and time.monotonic() - t1 < 12:
            same = contents(m) == want
        t2 = time.monotonic()
        failed += not same
        print(f"{name}: {len(image)} bytes, to the CYD {t1 - t0:.1f} s, on the UNO Q {t2 - t1:.1f} s after that: "
              f"{'the same' if same else 'DIFFERENT'}", flush=True)
    link.close()
    print("PASS" if not failed else "FAIL")
    return failed


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
