"""Assembler and disassembler for the relay computer.

The mnemonics are the ones on the CYD's DETAIL screen (Master/cyd_detail.cpp).

    [label:]  mnemonic  [operands]      ; comment

    mov d,s        d, s = a b c d m1 m2 x y; onto itself = clear
    ldi a,n        a or b, n = -16..15 (or the byte F0..FF, 00..0F)
    clr add inc and orr eor not shl     a or d; always on B and C
    ldr r  str r   memory at M; r = a b c d
    mov16 xy,s     s = m xy j sw          mov16 pc,s    rts = mov16 pc,xy
    ldsw a         a or d                 hlt    hlt sw    ixy
    lwi m,n        m or j, 16 bits
    b bl beq bne bcs bmi   address        (blcs, bleq ... = the same as a call)
    ORG n    DB n | "text" [, ...]    DW n    RES n    ALIGN n    name EQU n

Numbers are decimal; 0x1F or $1F is hexadecimal. ``*`` is the current address.
``<x`` is the high byte and ``>x`` the low byte of a 16-bit value.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

R8 = ["a", "b", "c", "d", "m1", "m2", "x", "y"]
ALU = ["clr", "add", "inc", "and", "orr", "eor", "not", "shl"]
SRC16 = ["m", "xy", "j", "sw"]
COND = {"": 0x06, "mi": 0x10, "cs": 0x08, "eq": 0x04, "ne": 0x02}
JUMPS = {f"b{link}{c}": 0xE0 | bits | (1 if link else 0)
         for link in ("", "l") for c, bits in COND.items()}


class AsmError(ValueError):
    def __init__(self, line_no: int, message: str) -> None:
        super().__init__(f"line {line_no}: {message}")
        self.line_no, self.message = line_no, message


@dataclass
class Program:
    data: dict[int, int] = field(default_factory=dict)       # address -> byte
    symbols: dict[str, int] = field(default_factory=dict)
    code: set[int] = field(default_factory=set)              # first byte of every instruction

    @property
    def end(self) -> int:
        return max(self.data, default=-1) + 1

    def image(self) -> bytes:
        return bytes(self.data.get(a, 0) for a in range(self.end))


def _split(text: str) -> list[str]:
    """Split at commas outside quotes."""
    return [p.strip() for p in re.findall(r'(?:"[^"]*"|[^,"])+', text)] if text.strip() else []


def _strip(line: str) -> str:
    return re.match(r'(?:"[^"]*"|[^;"])*', line).group(0).rstrip()


def _value(text: str, symbols: dict, here: int, no: int, final: bool) -> int:
    text = text.strip()
    if text[:1] in "<>" and text:
        v = _value(text[1:], symbols, here, no, final) & 0xFFFF
        return v >> 8 if text[0] == "<" else v & 0xFF
    total, pos = 0, 0
    pattern = re.compile(r"\s*([+-]?)\s*(0x[0-9a-f]+|\$[0-9a-f]+|\d+|[a-z_.]\w*|\*)", re.I)
    if not text:
        raise AsmError(no, "a value is missing")
    while pos < len(text):
        m = pattern.match(text, pos)
        if not m or (pos and not m.group(1)):
            raise AsmError(no, f"cannot read {text!r}")
        t = m.group(2)
        if t == "*":
            v = here
        elif t[0] == "$":
            v = int(t[1:], 16)
        elif t[0].isdigit():
            v = int(t, 16 if t[:2].lower() == "0x" else 10)
        elif t.upper() in symbols:
            v = symbols[t.upper()]
        elif final:
            raise AsmError(no, f"unknown name {t}")
        else:
            v = 0
        total += -v if m.group(1) == "-" else v
        pos = m.end()
        if not text[pos:].strip():
            break
    return total


def _index(names: list[str], name: str, no: int) -> int:
    if name.lower() not in names:
        raise AsmError(no, f"{name} is not one of {' '.join(names)}")
    return names.index(name.lower())


def _encode(op: str, args: list[str], val, no: int) -> list[int]:
    def need(n: int) -> None:
        if len(args) != n:
            raise AsmError(no, f"{op} needs {n} operand{'s' if n != 1 else ''}")

    if op in JUMPS:
        need(1)
        a = val(args[0]) & 0xFFFF
        return [JUMPS[op], a >> 8, a & 0xFF]
    if op == "mov":
        need(2)
        return [_index(R8, args[0], no) << 3 | _index(R8, args[1], no)]
    if op == "ldi":
        need(2)
        n = val(args[1])
        n = n - 256 if 240 <= n <= 255 else n
        if not -16 <= n <= 15:
            raise AsmError(no, f"ldi holds -16 to 15, not {n}")
        return [0x40 | _index(["a", "b"], args[0], no) << 5 | n & 31]
    if op in ALU:
        need(1)
        return [0x80 | _index(["a", "d"], args[0], no) << 3 | ALU.index(op)]
    if op in ("ldr", "str"):
        need(1)
        return [(0x90 if op == "ldr" else 0x98) | _index(R8[:4], args[0], no)]
    if op == "mov16":
        need(2)
        return [0xA0 | _index(["xy", "pc"], args[0], no) << 2 | _index(SRC16, args[1], no)]
    if op == "rts":
        need(0)
        return [0xA5]
    if op == "ldsw":
        need(1)
        return [0xAC | _index(["a", "d"], args[0], no)]
    if op == "hlt":
        if args:
            _index(["sw"], args[0], no)
        return [0xAF if args else 0xAE]
    if op == "ixy":
        need(0)
        return [0xB0]
    if op == "lwi":
        need(2)
        a = val(args[1]) & 0xFFFF
        return [0xC0 | _index(["m", "j"], args[0], no) << 5, a >> 8, a & 0xFF]
    raise AsmError(no, f"unknown instruction {op}")


def assemble(source: str) -> Program:
    symbols: dict[str, int] = {}
    prog = Program()
    for final in (False, True):          # pass 1 finds the labels, pass 2 writes the bytes
        here = 0
        prog = Program(symbols=symbols)
        for no, raw in enumerate(source.splitlines(), 1):
            text = _strip(raw).strip()
            m = re.match(r"([A-Za-z_.]\w*)\s*:\s*", text)
            if m:
                name = m.group(1).upper()
                if not final and name in symbols:
                    raise AsmError(no, f"{name} is defined twice")
                symbols[name] = here
                text = text[m.end():]
            if not text:
                continue
            m = re.match(r"([A-Za-z_.]\w*)\s+EQU\s+(.*)", text, re.I)
            if m:
                symbols[m.group(1).upper()] = _value(m.group(2), symbols, here, no, final)
                continue
            op, _, rest = text.partition(" ")
            op = op.lower()
            args = _split(rest)

            def val(t: str) -> int:
                return _value(t, symbols, here, no, final)

            if op == "org":
                here = val(rest)
                continue
            if op == "align":
                n = val(rest)
                here = -(-here // n) * n
                continue
            if op == "res":
                out = [0] * val(rest)
            elif op == "dw":
                out = [b for a in args for b in ((val(a) >> 8) & 255, val(a) & 255)]
            elif op == "db":
                out = []
                for a in args:
                    if a.startswith('"'):
                        out += a[1:-1].encode("latin-1", "replace")
                    else:
                        out.append(val(a) & 255)
            else:
                out = _encode(op, args, val, no)
                prog.code.add(here)
            for b in out:
                if final and here in prog.data:
                    raise AsmError(no, f"address {here:04X} is used twice")
                prog.data[here] = b
                here += 1
    return prog


def length(op: int) -> int:
    return 3 if op >= 0xC0 else 1


def disassemble(op: int, hi: int = 0, lo: int = 0) -> str:
    rr, a = op & 3, f"{hi << 8 | lo:04X}"
    if op < 0x40:
        return f"mov {R8[op >> 3]},{R8[op & 7]}"
    if op < 0x80:
        n = op & 31
        return f"ldi {'b' if op & 32 else 'a'},{n - 32 if n > 15 else n}"
    if op < 0x90:
        return f"{ALU[op & 7]} {'d' if op & 8 else 'a'}"
    if op & 0xFC == 0x90:
        return f"ldr {R8[rr]}"
    if op & 0xFC == 0x98:
        return f"str {R8[rr]}"
    if op == 0xA5:
        return "rts"
    if op & 0xF8 == 0xA0:
        return f"mov16 {'pc' if op & 4 else 'xy'},{SRC16[rr]}"
    if op & 0xFE == 0xAC:
        return f"ldsw {'d' if op & 1 else 'a'}"
    if op & 0xFE == 0xAE:
        return "hlt sw" if op & 1 else "hlt"
    if op == 0xB0:
        return "ixy"
    if op >= 0xC0:
        cond = op & 0x1E
        if not op & 0x20 or not cond:
            return f"lwi {'j' if op & 0x20 else 'm'},{a}"
        name = next((n for n, code in JUMPS.items() if code == op), None)
        return f"{name or 'b?'} {a}"
    return f"? {op:02X}"
