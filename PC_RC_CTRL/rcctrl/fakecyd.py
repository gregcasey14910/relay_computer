"""A CYD made of software: speaks the serial protocol, runs programs in sim.Sim.

For tests, and for working without the hardware ("Simulator" in the port list).
It steps whole instructions, so it shows no clock states or control signals.
"""

from __future__ import annotations

import threading
import time

from .link import frame, mem_sum, unframe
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
        self.last_snap, self.snap_at = "", 0.0
        self.live = False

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
        elif cmd not in "PQ":
            return False, "UNKNOWN COMMAND"
        return True, ""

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

    def _work(self) -> None:
        for _ in range({0: 3, 4: 300}.get(self.speed, 1)):
            if not self.running:
                break
            self._step()
        now = time.monotonic()
        if not self.live or now - self.snap_at < 0.05:
            return
        self.snap_at = now
        s = self.sim
        flags = s.z << 2 | s.c << 1 | s.s
        regs = [*s.r, s.m, s.xy, s.j, s.pc, s.inst, 0, 0, flags, 0, s.switches]
        body = (f"S,{'G' if self.running else 'H'},{self.speed},0," + ",".join(f"{r:X}" for r in regs)
                + f",{'0' * 17},{mem_sum(s.mem):04X},{s.steps}")
        if body != self.last_snap:
            self.last_snap = body
            self._send(body)
