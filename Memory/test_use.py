"""Test USING the memory board:  python test_use.py <CYD port> <address of the UNO Q> [program.bas] [speed 0 = FAST, 4 = MAX] [seconds]
A program is loaded through the CYD and runs. Then the UNO Q, read directly from the PC, must hold the same 4096 bytes as
the CYD's copy, and a program that ends must have printed what the simulator prints. PC_RC_CTRL must be closed."""
import queue
import sys
import time

import serial
from test_load import ROOT, SIZE, contents
from test_memory import Memory
from rcctrl.basic import compile_basic
from rcctrl.link import Link
from rcctrl.sim import Sim


def console(port, command):
    """A command of the serial monitor, e.g. n."""
    s = serial.Serial()
    s.port, s.baudrate, s.timeout, s.dtr, s.rts = port, 115200, .2, False, False
    s.open()
    time.sleep(.3)
    s.reset_input_buffer()
    s.write(command.encode() + b"\n")
    time.sleep(1)
    text = s.read(9000).decode("utf8", "replace")
    s.close()
    return [l for l in text.splitlines() if l.startswith(("[mem]", "[net]", "[test]", "[J]"))]


def run(link, m, name, speed, seconds):
    c = compile_basic((ROOT.parent / "PC_RC_CTRL/programs" / name).read_text())
    image, want = c.program.image(), None
    if name in ("squares.bas", "fibonacci.bas"):
        want = Sim(image)
        want.run()
    link.command("S")
    link.command("F", str(speed))
    link.download(image)
    t = time.monotonic()
    while contents(m) != image + bytes(SIZE - len(image)):
        assert time.monotonic() - t < 15, "the program did not arrive on the UNO Q"
    time.sleep(1)
    while not link.events.empty():
        link.events.get()
    link.command("G")
    t0, out, first, last, ended = time.monotonic(), "", None, None, False
    while time.monotonic() - t0 < seconds and not ended:
        try:
            kind, v = link.events.get(timeout=.5)
        except queue.Empty:
            continue
        if kind == "char":
            out += v
        if kind == "snap":
            first = first or (time.monotonic(), v.instructions)
            last = (time.monotonic(), v.instructions)
            ended = v.mode == "H" and want is not None and v.regs["PC"] == want.pc
    link.command("S")
    time.sleep(2 if speed != 4 else 8)                      # at MAX the last writes are sent on at leisure
    copy = b"".join(link.read(a, 32) for a in range(0, SIZE, 32))
    there = contents(m)
    different = sum(a != b for a, b in zip(copy, there))
    changed = sum(a != b for a, b in zip(there, image + bytes(SIZE)))
    text = want is None or (out == want.out if ended else want.out.startswith(out))
    print(f"{name} at {'MAX' if speed == 4 else 'FAST'}: {(last[1] - first[1]) / (last[0] - first[0]):.0f} instructions/s, "
          f"{'ended, ' if ended else ''}{len(out)} characters printed{'' if want is None else ' as the simulator' if text else ' WRONG'}; "
          f"UNO Q and CYD copy differ in {different} bytes, the program changed {changed}", flush=True)
    return different == 0 and text


def main():
    port, host = sys.argv[1:3]
    jobs = [(sys.argv[3], int(sys.argv[4]), float(sys.argv[5]))] if len(sys.argv) > 5 else \
        [("squares.bas", 0, 25), ("squares.bas", 4, 20), ("fibonacci.bas", 4, 20)]
    console(port, "nr")
    link, good = Link(port), True
    link.hello()
    m = Memory(host)
    for job in jobs:
        good = run(link, m, *job) and good
    link.command("F", "0")
    link.close()
    time.sleep(6)                                          # the CYD goes back to 115200 baud
    print("\n".join(console(port, "n")))
    print("PASS" if good else "FAIL")
    return good


if __name__ == "__main__":
    sys.exit(0 if main() else 1)
