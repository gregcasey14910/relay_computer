"""The relay computer in Python, one instruction at a time.

A port of the model in Master/selftest.cpp, which the CYD is checked against.
A STORE to CONSOLE prints a character; there is no memory there.
"""

from __future__ import annotations

MEM_SIZE = 4096          # RC_MEM_SIZE in Master/definitions.h
CONSOLE = 0xFF00         # CONSOLE_ADDR in Master/definitions.h
CARD = 0xFF10            # CARD_ADDR: status and counters of the card in slot 1, 8 bytes


class Sim:
    def __init__(self, image: bytes = b"") -> None:
        self.mem = bytearray(MEM_SIZE)
        self.mem[:len(image)] = image
        self.switches = 0
        self.out = ""
        self.steps = self.states = 0
        self.card = False                           # True: pretend a card is in slot 1
        self.dev = bytearray(8)
        self.reset()

    def reset(self) -> None:
        self.r = [0, 0, 0, 0]                       # A B C D
        self.m = self.xy = self.j = self.pc = 0
        self.inst = 0
        self.z = self.c = self.s = self.halted = False

    def read(self, a: int) -> int:
        return self.mem[a] if a < MEM_SIZE else self.dev[a - CARD] if CARD <= a < CARD + 8 else 0

    def write(self, a: int, v: int) -> None:
        if a < MEM_SIZE:
            self.mem[a] = v
        elif a == CONSOLE:
            self.out += chr(v)
        elif a == CARD and self.card:
            self.dev[0] = v & 1                     # linked at once
        elif a == CARD + 1 and self.card:
            self.dev[2:4] = (self.steps & 0xFFFF).to_bytes(2, "big")

    def get8(self, n: int) -> int:
        if n < 4:
            return self.r[n]
        return (self.m >> 8, self.m & 255, self.xy >> 8, self.xy & 255)[n - 4]

    def put8(self, n: int, v: int) -> None:
        if n < 4:
            self.r[n] = v
        elif n < 6:
            self.m = self.m & 0xFF | v << 8 if n == 4 else self.m & 0xFF00 | v
        else:
            self.xy = self.xy & 0xFF | v << 8 if n == 6 else self.xy & 0xFF00 | v

    def step(self) -> None:
        self.halted = False
        op = self.inst = self.read(self.pc)
        self.pc = self.pc + 1 & 0xFFFF
        self.steps += 1
        states = 24
        rr = op & 3
        if op < 0x40:
            d, s = op >> 3, op & 7
            self.put8(d, 0 if d == s else self.get8(s))
            states = 8
        elif op < 0x80:
            v = op & 31
            self.r[op >> 5 & 1] = v - 32 & 255 if v > 15 else v
            states = 8
        elif op < 0x90:
            b, c = self.r[1], self.r[2]
            v = (0, b + c, b + 1, b & c, b | c, b ^ c, 255 - b, b * 2)[op & 7]
            self.c = v > 255
            v &= 255
            self.r[3 if op & 8 else 0] = v
            self.z, self.s = v == 0, v >= 128
            states = 8
        elif op <= 0x93:
            self.r[rr] = self.read(self.m)
            states = 12
        elif 0x98 <= op <= 0x9B:
            self.write(self.m, self.r[rr])
            states = 12
        elif 0xA0 <= op <= 0xA7:
            v = (self.m, 0 if op == 0xA1 else self.xy, self.j, self.switches)[rr]
            if op & 4:
                self.pc = v
            else:
                self.xy = v
            states = 10
        elif op in (0xAC, 0xAD):
            self.r[3 if op & 1 else 0] = self.switches & 255
            states = 10
        elif op in (0xAE, 0xAF):
            self.halted = True
            if op & 1:
                self.pc = self.switches
            states = 10
        elif op == 0xB0:
            self.xy = self.xy + 1 & 0xFFFF
            states = 14
        elif op >= 0xC0:
            a = self.read(self.pc) << 8 | self.read(self.pc + 1 & 0xFFFF)
            self.pc = self.pc + 2 & 0xFFFF
            if op & 32:
                self.j = a
            else:
                self.m = a
            if op & 1:
                self.xy = self.pc
            if op & 16 and self.s or op & 8 and self.c or op & 4 and self.z or op & 2 and not self.z:
                self.pc = self.j
        self.states += states

    def run(self, limit: int = 5_000_000) -> None:
        """Until a HALT."""
        for _ in range(limit):
            self.step()
            if self.halted:
                return
        raise RuntimeError(f"still running after {limit} instructions")
