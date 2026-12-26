"""A CYD made of software: speaks the serial protocol, runs programs in sim.Sim.

For tests, and for working without the hardware ("Simulator" in the port list).
It steps whole instructions, so it shows no clock states or control signals.
"""

from __future__ import annotations

import base64
import threading
import time

from .link import frame, mem_sum, unframe
from .asm import disassemble
from .screen import Drawing
from .sim import CONSOLE, MEM_SIZE, Sim


class FakeCyd:
    def __init__(self) -> None:
        self.sim = Sim()
        self.running = False
        self.speed = 0
        self.line = None
        self.out = bytearray()
        self.lock = threading.Lock()
        self.last_seq, self.answer = "", ""
        self.step_at = 0.0
        self.baudrate = 115200
        self.last_snap, self.snap_at = "", 0.0
        self.live = False
        self.down = self.seen = 0            # panel buttons
        self.since = [0.0] * 8
        self.screen, self.tt = "RELAY COMPUTER", False
        self.step_mode = self.relay = False
        self.power = True                    # 5 V on the relays
        self.alarm = ""
        self.picture: Drawing | None = None
        self.painted, self.paint_at = None, 0.0

    in_waiting = 4096

    def close(self) -> None:
        self.live = self.running = False

    def write(self, data: bytes) -> None:
        with self.lock:
            for line in data.decode("ascii").splitlines():
                body = unframe(line)
                if body is None:
                    continue
                seq, cmd, *args = body.split(",")
                self.live = cmd != "Q"
                if seq != self.last_seq or cmd == "H":
                    ok, text = self._do(cmd, args)
                    self.answer = f"R,{seq},{'OK' if ok else 'ERR'},{text}"
                    self.last_seq = seq
                self._send(self.answer)

    def read(self, size: int = 1) -> bytes:
        with self.lock:
            self._work()
            data, self.out = bytes(self.out), bytearray()
        if not data:
            time.sleep(0.005)
        return data

    def _send(self, body: str) -> None:
        self.out += frame(body).encode("ascii")

    def _do(self, cmd: str, args: list[str]) -> tuple[bool, str]:
        s = self.sim
        n = int(args[0], 16) if args and args[0] else 0
        if cmd in "WZRGITLS":
            self.line = None
        if cmd in "WZ" and self.running:
            return False, "RUNNING"
        if cmd == "H":
            return True, f"PCRC1,{MEM_SIZE:X},{CONSOLE:X}"
        if cmd == "G":
            self.running = True
        elif cmd == "S":
            self.running = False
        elif cmd in "IT":
            self.running = False
            self._step()
        elif cmd == "L":
            self.line = [int(a, 16) for a in args]
            self.running = True
        elif cmd == "R":
            s.reset()
        elif cmd == "M":
            self.picture, self.painted = Drawing(), None
        elif cmd == "B":
            self._buttons(n)
        elif cmd == "X":
            s.switches = n
        elif cmd == "F":
            self.speed = n
        elif cmd == "Z":
            s.mem[:] = bytes(MEM_SIZE)
        elif cmd == "C":
            return True, f"{mem_sum(s.mem):04X}"
        elif cmd == "W":
            data = bytes.fromhex(args[1])
            s.mem[n:n + len(data)] = data
        elif cmd == "D":
            return True, s.mem[n:n + 32].hex().upper()
        elif cmd not in "PQU":
            return False, "UNKNOWN COMMAND"
        return True, ""

    def _buttons(self, down: int) -> None:
        """The panel buttons act as in Master/cyd_panel.cpp; holding RESET works, holding STEP is one step."""
        now = time.monotonic()
        for i in range(8):
            was, on = self.down >> i & 1, down >> i & 1
            if on and not was:
                self.since[i] = now
                self.seen |= 1 << i
                if i != 5:
                    self._press(i + 1)
            elif was and not on and i == 5:
                self._press(6)
        self.down = down

    def _press(self, n: int) -> None:
        self.line = None
        if self.tt and n not in (1, 2, 7):
            return
        if n in (1, 2):
            name = ("CONFIG", "DETAIL")[n - 1]
            self.screen = "" if self.screen == name else name
        elif n == 4:
            self.running, self.step_mode = not self.running, False
        elif n == 5:
            self.step_mode = not self.step_mode
            self.running = not self.step_mode
        elif n == 6:
            if self.running:
                self.speed = (self.speed + 1) % 4
            else:
                self._step()
        elif n == 7:
            self.tt, self.screen = not self.tt, ""
        elif n == 8:
            self.relay = not self.relay and self.power
            self.alarm = "" if self.power else "THE RELAYS HAVE NO POWER."

    def _step(self) -> None:
        self.sim.out = ""
        self.sim.step()
        for ch in self.sim.out:
            self._send(f"C,{ord(ch):02X}")
        if self.sim.halted:
            self.running = False
        elif self.line:
            lo, hi, end = self.line
            if self.sim.pc < end and (self.sim.pc <= lo or self.sim.pc >= hi):
                self.running, self.line = False, None

    def _paint(self, now: float) -> None:
        """The CYD's main screen (Master/display.cpp); the other screens only by name."""
        if not self.picture or now - self.paint_at < 0.15:
            return
        s, d = self.sim, self.picture
        name = "TIME AND TEMP" if self.tt and not self.screen else self.screen or "RELAY COMPUTER"
        flags = s.z << 2 | s.c << 1 | s.s
        rows = [("A Rg", s.r[0], 2), ("B Rg", s.r[1], 2), ("C Rg", s.r[2], 2), ("D Rg", s.r[3], 2), ("M Rg", s.m, 4),
                ("XY R", s.xy, 4), ("J Rg", s.j, 4), ("PC_R", s.pc, 4), ("INST", s.inst, 2), ("Flgs", flags, 4)]
        what = (name, self.running, tuple(rows))
        if what == self.painted:
            return
        if not self.painted or self.painted[0] != name:
            d.rect(0, 0, 240, 320, 0)
            d.text(4, 2, name, 0xFFE0, 2)
        self.painted, self.paint_at = what, now
        if name == "RELAY COMPUTER":
            d.text(4, 22, "GO    simulator" if self.running else "HALT  simulator", 0x07E0 if self.running else 0xF800)
            for i, (label, value, digits) in enumerate(rows):
                d.text(4, 36 + i * 20, f"{label:<5} {f'{value:0{digits}X}':>4}", 0xFFFF, 2)
                if label == "INST":
                    d.text(136, 36 + i * 20, f"{disassemble(value).split()[0]:<5}", 0x07E0, 2)
        else:
            d.text(4, 40, "Only the real CYD draws this.", 0xFFFF)
        for data in d.changes():
            self._send("V," + base64.b64encode(data).decode())

    def _work(self) -> None:
        now = time.monotonic()
        if self.speed == 4:
            for _ in range(300):
                if not self.running or self.tt:
                    break
                self._step()
        elif self.running and not self.tt and now - self.step_at > (0.05 if self.speed else 0.012):
            self.step_at = now
            self._step()
            self.snap_at = 0.0                                # one snapshot for each instruction
        self._paint(now)
        if self.down & 4 and now - self.since[2] > 1:         # RESET held 1 s
            self.since[2] = now + 1e9
            if not self.tt:
                self.sim.reset()
        if not self.live or now - self.snap_at < 0.05:
            return
        self.snap_at = now
        s = self.sim
        flags = s.z << 2 | s.c << 1 | s.s
        regs = [*s.r, s.m, s.xy, s.j, s.pc, s.inst, 0, 0, flags, 0, s.switches]
        mode = "T" if self.tt else "G" if self.running else "H"
        leds = ((self.screen == "CONFIG") << 7 | (self.screen == "DETAIL") << 6 | (mode == "G") << 4
                | self.step_mode << 3 | (not self.tt) << 1 | self.relay)
        screen = self.screen or ("TIME AND TEMP" if self.tt else "RELAY COMPUTER")
        status = f"{ {'T': 'TT', 'G': 'GO'}.get(mode, 'STEP' if self.step_mode else 'HALT')} simulator"
        body = (f"S,{mode},{self.speed},0," + ",".join(f"{r:X}" for r in regs)
                + f",{'0' * 17},{mem_sum(s.mem):04X},{s.steps},{leds:02X},{self.seen | self.down:02X},{screen},{status},{self.alarm}")
        self.seen = 0
        if body != self.last_snap:
            self.last_snap = body
            self._send(body)
