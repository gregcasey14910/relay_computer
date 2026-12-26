"""Serial link to the CYD (protocol: README.md). A thread reads the port.

`events` is a queue of ("snap", Snapshot) ("char", text) ("text", line) ("lost", reason)
("silent", None) = no answer, trying again  ("back", None) = answers again
("tiles", bytes) = parts of the CYD's picture ("torn", None) = some were damaged on the way.
"""

from __future__ import annotations

import base64
import queue
import threading
import time
from dataclasses import dataclass

BAUD = 115200                    # the CYD goes back to it when the PC is gone
FAST_BAUD = 460800
REGISTERS = ["A", "B", "C", "D", "M", "XY", "J", "PC", "INST", "ADDR", "DATA", "FLAGS", "INCR"]
WIDE = {"M", "XY", "J", "PC", "ADDR", "INCR"}
SIGNALS = ("F0 F1 F2 CL NZ EZ CY SN LXY frz Hlt RSTb LIN LIC LPC CLK CLS RSTa Reset I2B SIC SPC "
           "AT14 AT12 AT10 AT08 RSET IM16 IMSC ILOD ISTR IALU INCB IMV8 ISET IGTP SEJ SEY SEX SXY "
           "SM2 SM1 SEM MEW MER B2M LJ2 LJ1 LDY LDX LM2 LM1 RSD RSC RSB RSA RLD RLC RLB RLA ICY "
           "SHL NOT XOR ORR AND INC ADD").split()       # order of BitField in P2P_Signals.h


class LinkError(Exception):
    pass


def frame(body: str) -> str:
    cs = 0
    for ch in body.encode("ascii"):
        cs ^= ch
    return f"@{body}*{cs:02X}\n"


def unframe(line: str) -> str | None:
    if line[:1] != "@" or line[-3:-2] != "*" or not line.isascii():
        return None
    body = line[1:-3]
    return body if frame(body).strip() == line else None


def mem_sum(data: bytes) -> int:
    a = b = 0
    for x in data:
        a = (a + x) % 255
        b = (b + a) % 255
    return b << 8 | a


@dataclass
class Snapshot:
    mode: str                   # G running, H halted, I stepping, T Time and Temp
    speed: int
    state: int                  # clock state, -1 after a reset
    regs: dict[str, int]
    switches: int
    signals: set[str]
    memory: int                 # checksum of the memory
    instructions: int
    leds: int = 0               # LED1 = bit 7
    buttons: int = 0            # button 1 = bit 0
    screen: str = ""            # what the CYD shows
    status: str = ""            # its status line
    alarm: str = ""             # why it gave up its relays, "" = nothing wrong

    @classmethod
    def parse(cls, body: str) -> Snapshot:
        f = body.split(",")
        regs = {n: int(v, 16) & (0xFFFF if n in WIDE else 0xFF) for n, v in zip(REGISTERS, f[4:17])}
        bits = bin(int("1" + f[18], 16))[3:]
        return cls(f[1], int(f[2]), int(f[3]), regs, int(f[17], 16),
                   {n for n, b in zip(SIGNALS, bits) if b == "1"}, int(f[19], 16), int(f[20]),
                   *((int(f[21], 16), int(f[22], 16), f[23], f[24].strip(), *f[25:26]) if len(f) > 24 else ()))


def ports() -> list[tuple[str, str]]:
    from serial.tools import list_ports
    return [(p.device, p.description) for p in sorted(list_ports.comports(), key=lambda p: (len(p.device), p.device))]


class Link:
    def __init__(self, port: str, device=None) -> None:
        self.events: queue.Queue = queue.Queue()
        self.answers: queue.Queue = queue.Queue()
        self.lock = threading.RLock()
        self.seq = 0
        self.port = port
        self.mem_size = 0
        self.closed = False
        if device is None:
            import serial
            device = serial.Serial()
            device.port, device.baudrate, device.timeout = port, BAUD, 0.05
            device.write_timeout = 2
            device.dtr = device.rts = False          # do not reset the CYD
            try:
                device.open()
            except serial.SerialException as exc:
                raise LinkError(f"{port} cannot be opened. Is a serial monitor using it?\n{exc}") from exc
        self.dev = device
        threading.Thread(target=self._reader, daemon=True).start()
        threading.Thread(target=self._keep_alive, daemon=True).start()

    def _keep_alive(self) -> None:
        """The CYD forgets a PC that is silent for 5 s."""
        while not self.closed:
            time.sleep(1.5)
            if self.mem_size and not self.closed:
                try:
                    self.command("P")
                except LinkError:
                    self._recover()

    def _recover(self) -> None:
        """No answer: the CYD was restarted or took the PC as gone, and listens at the first speed again.
        Or it is only busy: so try both speeds until it answers."""
        self.events.put(("silent", None))
        while not self.closed:
            with self.lock:                          # other commands wait meanwhile
                now = self.dev.baudrate
                for baud in (now, BAUD if now == FAST_BAUD else FAST_BAUD):
                    try:
                        self.dev.baudrate = baud
                        self.command("P", timeout=0.4, tries=2)
                        if baud == BAUD:
                            self.command("H", timeout=1.0)
                            self._speed_up()
                        self.events.put(("back", None))
                        return
                    except LinkError:
                        pass
                    except Exception:                # the port is gone: _reader reports it
                        return
            time.sleep(0.5)

    def _reader(self) -> None:
        buf = b""
        while not self.closed:
            try:
                buf += self.dev.read(max(1, self.dev.in_waiting))
            except Exception as exc:                 # unplugged
                if not self.closed:
                    self.events.put(("lost", str(exc)))
                return
            while b"\n" in buf:
                raw, buf = buf.split(b"\n", 1)
                line = raw.decode("latin-1").strip()
                at = line.find("@")                  # boot noise may come before it
                body = unframe(line[at:]) if at >= 0 else None
                try:
                    if body is None:
                        if at >= 0 and "@V" in line:
                            self.events.put(("torn", None))
                        elif line:
                            self.events.put(("text", line))
                    elif body[0] == "R":
                        self.answers.put(body.split(",", 3))
                    elif body[0] == "S":
                        self.events.put(("snap", Snapshot.parse(body)))
                    elif body[0] == "V":
                        self.events.put(("tiles", base64.b64decode(body[2:], validate=True)))
                    elif body[0] == "C":
                        self.events.put(("char", chr(int(body[2:], 16))))
                except (ValueError, IndexError):
                    self.events.put(("text", line))

    def command(self, cmd: str, *args: str, timeout: float = 1.5, tries: int = 4) -> str:
        """Send, wait for the answer, send again if none came. A repeat is not carried out twice."""
        with self.lock:
            self.seq = self.seq % 250 + 1
            text = frame(",".join([str(self.seq), cmd, *args]))
            for _ in range(tries):
                if self.closed:
                    break
                try:
                    self.dev.write(text.encode("ascii"))
                except Exception as exc:
                    raise LinkError(f"{self.port}: {exc}") from exc
                end = time.monotonic() + timeout
                while (left := end - time.monotonic()) > 0:
                    try:
                        answer = self.answers.get(timeout=left)
                    except queue.Empty:
                        break
                    if answer[1] == str(self.seq):
                        if answer[2] != "OK":
                            raise LinkError(f"The CYD refused: {answer[3].lower()}")
                        return answer[3]
            raise LinkError(f"No answer from the CYD on {self.port}")

    def hello(self) -> None:
        answer = self.command("H", timeout=1.0, tries=8).split(",")     # it may still be starting
        if answer[0] != "PCRC1":
            raise LinkError(f"Unknown firmware on {self.port}: {answer[0]}")
        self._speed_up()
        self.mem_size = int(answer[1], 16)

    def _speed_up(self) -> None:
        self.command("U", f"{FAST_BAUD:X}")
        time.sleep(0.03)
        self.dev.baudrate = FAST_BAUD
        try:
            self.command("P", timeout=0.5)
        except LinkError:                            # this cable or adapter cannot do it
            self.dev.baudrate = BAUD
            self.command("H", timeout=1.0, tries=8)

    def read(self, address: int, count: int) -> bytes:
        first = address & ~31
        data = b""
        while first + len(data) < address + count:
            at = min(first + len(data), self.mem_size - 32)
            data += bytes.fromhex(self.command("D", f"{at:X}"))
        return data[address - first:address - first + count]

    def download(self, image: bytes, progress=lambda done, total: None) -> None:
        """Stop, clear the memory, write, compare the whole memory, reset."""
        if len(image) > self.mem_size:
            raise LinkError(f"The program is {len(image)} bytes; the CYD has {self.mem_size}")
        self.command("S")
        self.command("Z")
        for at in range(0, len(image), 32):
            block = image[at:at + 32]
            if any(block):
                self.command("W", f"{at:X}", block.hex().upper())
            progress(min(at + 32, len(image)), len(image))
        want = mem_sum(image + bytes(self.mem_size - len(image)))
        got = int(self.command("C"), 16)
        if got != want:
            raise LinkError(f"The memory differs after the download ({got:04X}, should be {want:04X})")
        self.command("R", timeout=8)                 # a relay card takes its time

    def close(self) -> None:
        if not self.closed:
            try:
                self.command("Q", timeout=0.3, tries=1)
            except LinkError:
                pass
            self.closed = True
            self.dev.close()
