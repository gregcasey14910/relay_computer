"""The sequencer board on the PC: Am2910, one 32K x 8 SRAM, two MCP23017, and what the ESP32 does with them.
Board has pins only. Esp32 uses only those pins; it never decides anything from the opcode."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "PC_RC_CTRL"))
from microcode import ALU, ASRC, DSRC, DST, FIELDS, NO_JUMP, SEQ, unpack      # noqa: E402
from rcctrl.sim import Sim                                                    # noqa: E402

JZ, CJP, CONT = 0, 3, 14                         # the 2910's own codes on I3-I0
I_CODE = {SEQ.index("JZ"): JZ, SEQ.index("CJP"): CJP, SEQ.index("CONT"): CONT}


class Am2910:
    """The three instructions used here. D = 24 wired, CI = 1, /CCEN = 0, /RLD = 1."""

    def __init__(self):
        self.upc = 0x5A5                         # anything at power-up

    def y(self, i, cc):
        if i == JZ:
            return 0
        if i == CONT:
            return self.upc
        assert i == CJP, f"2910 instruction {i} is not used"
        return self.upc if cc else NO_JUMP       # /CC low = pass = take D


class Board:
    def __init__(self):
        self.seq, self.ram = Am2910(), bytearray(b"\xAA" * 32768)
        self.i, self.cc, self.clk, self.y_oe = JZ, 1, 0, 0           # MCP outputs, active-high names
        self.op = self.byte = 0
        self.ram_oe = self.ram_we = 0
        self.y_drive = self.d_drive = None                           # MCP pins turned to outputs, for loading
        self.writes = self.reads = self.clocks = 0                   # I2C transfers

    def address(self):
        assert self.y_oe != (self.y_drive is not None), "address lines: driven twice or not at all"
        y = self.seq.y(self.i, self.cc) if self.y_oe else self.y_drive
        return self.byte << 13 | self.op << 5 | y & 31

    def set(self, **pins):                       # one write to one MCP port
        self.writes += 1
        for name, v in pins.items():
            if name == "clk" and v and not self.clk:
                self.seq.upc = self.seq.y(self.i, self.cc) + 1 & 0xFFF
                self.clocks += 1
            if name == "ram_we" and v:
                assert not self.ram_oe and self.d_drive is not None
                self.ram[self.address()] = self.d_drive
            setattr(self, name, v)

    def data(self):
        self.reads += 1
        assert self.ram_oe and self.d_drive is None
        return self.ram[self.address()]

    def y_pins(self):
        self.reads += 1
        return self.address() & 31


class Esp32(Sim):
    """The relay computer: registers, buses and memory as in the Master, led by the words of the board."""

    def __init__(self, image=b"", microcode=None):
        super().__init__(image)
        self.b, self.inc, self.trace = Board(), 0, None
        if microcode:
            self.load(microcode)

    def load(self, code):
        b = self.b
        b.set(y_oe=0, ram_oe=0, i=JZ)
        for a in range(32768):
            b.y_drive, b.op, b.byte, b.d_drive = a & 31, a >> 5 & 255, a >> 13, code[a]
            b.set(ram_we=1)
            b.set(ram_we=0)
        b.d_drive = None
        b.set(ram_oe=1)
        for a in range(32768):
            b.y_drive, b.op, b.byte = a & 31, a >> 5 & 255, a >> 13
            assert b.data() == code[a], f"SRAM {a:04X}"
        b.y_drive, b.op = None, 0
        b.set(y_oe=1, i=JZ)                      # state 0 is on the address lines

    def state(self):
        """One clock state."""
        b, w = self.b, 0
        for n in range(3):                       # 1: read the word
            b.set(byte=n)
            w |= b.data() << 8 * n
        f = unpack(w)
        if self.trace is not None:
            self.trace.append((b.address() & 31, w))
        self.carry_out(f)                        # 2: the cards
        b.set(clk=1)                             # 3: clock, while the 2910 still shows this state
        b.set(clk=0)
        s, c, z, nz = (f["cond"] >> n & 1 for n in (3, 2, 1, 0))
        jump = s and self.s or c and self.c or z and self.z or nz and not self.z
        b.set(i=I_CODE[f["seq"]], cc=1 if jump else 0)               # 4: now it shows the next one
        return f

    def carry_out(self, f):
        d, a, t = DSRC[f["dsrc"]], ASRC[f["asrc"]], DST[f["dst"]]
        abus = {"-": 0, "SEM": self.m, "SXY": self.xy, "SEJ": self.j, "SPC": self.pc, "SIC": self.inc,
                "SWA": self.switches}[a]
        dbus = 0
        if d == "MER":
            dbus = self.read(abus)
        elif d == "I2B":
            dbus = (self.inst & 31 ^ 16) - 16 & 255
        elif d == "SWD":
            dbus = self.switches & 255
        elif d == "IALU":
            x, y = self.r[1], self.r[2]
            v = {"CL": 0, "ADD": x + y, "INC": x + 1, "AND": x & y, "ORR": x | y, "XOR": x ^ y, "NOT": 255 - x,
                 "SHL": x * 2}[ALU[f["alu"]]]
            dbus = v & 255
            self.c, self.z, self.s = v > 255, dbus == 0, dbus > 127
        elif d != "-":
            dbus = self.get8(DSRC.index(d) - 1)
        if DSRC.index(d) == DST.index(t) and 1 <= DSRC.index(d) <= 8:
            dbus = 0                             # a register onto itself clears it
        if t == "MEW":
            self.write(abus, dbus)
        elif t == "LIN":
            self.inst = dbus
            self.b.set(op=dbus)
        elif t == "LJ1":
            self.j = self.j & 0xFF | dbus << 8
        elif t == "LJ2":
            self.j = self.j & 0xFF00 | dbus
        elif t != "-":
            self.put8(DST.index(t) - 1, dbus)
        if f["LXY"]:
            self.xy = 0 if a == "SXY" else abus
        if f["LPC"]:
            self.pc = abus
        if f["LIC"]:
            self.inc = abus + 1 & 0xFFFF
        if f["halt"]:
            self.halted = True

    def step(self):
        """One instruction: until the 2910 is told to go back to state 0."""
        self.halted = False
        self.steps += 1
        while True:
            self.states += 1
            if self.state()["seq"] == SEQ.index("JZ"):
                return
            assert self.states < 10**9
