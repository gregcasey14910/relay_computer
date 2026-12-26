"""A small BASIC compiler for the relay computer (same language as the UDT one).

BASIC -> assembly source -> ``asm.assemble``. The code starts at 0000, then the
run-time routines the program uses, then variables and temporaries.

    [line] statement [: statement ...]
    LET v = expr          (LET optional)    v: A-Z, optionally followed by a digit
    PRINT item [; item | , item ...] [; | ,]     ; joins, , tabs
    INPUT ["prompt";] v [, v ...]
    IF expr relop expr THEN line | statement     relop: = <> < <= > >=
    GOTO line   GOSUB line (8 deep)   RETURN
    FOR v = expr TO expr [STEP constant] ... NEXT [v]
    PAUSE (GO continues)   STOP   END   REM ...
    POKE address, value                     one byte
    ASM "instruction" [, "instruction" ...] relay computer assembly, as in asm.py; every register is
                                            free to use, variable A is at V_A (high byte) and V_A+1
Expressions: numbers, $hex, variables, SW (the 16 front panel switches), PEEK(address), ( ) - + * /.
Numbers are 16 bits, -32768..32767; / truncates toward zero; + - * wrap round.

Use of the machine: a 16-bit result is in D (high) and A (low). B and C feed the
ALU, M addresses memory. XY holds the return address inside a routine. There is
no add-with-carry, so the high byte has two paths, chosen with bcs.
PRINT stores characters at CONSOLE, where no memory is; the CYD passes them to
the PC. INPUT halts; the PC sets the switches to the number and presses GO.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from .asm import AsmError, Program, assemble
from .sim import CONSOLE, MEM_SIZE

RELOPS = ("<>", "<=", ">=", "=", "<", ">")
OPPOSITE = {"=": "<>", "<>": "=", "<": ">=", ">=": "<", ">": "<=", "<=": ">"}
TOKEN = re.compile(r'\s*(?:(\d+|\$[0-9A-Fa-f]+)|("(?:[^"]|"")*")|([A-Za-z][A-Za-z0-9]*)|(<>|<=|>=|\S))')
VAR = re.compile(r"[A-Z][0-9]?")


class BasicError(Exception):
    def __init__(self, line: str, message: str) -> None:
        super().__init__(f"line {line}: {message}" if line else message)
        self.line = line


@dataclass
class Compiled:
    program: Program
    source: str                                                    # generated assembly
    variables: dict[str, int] = field(default_factory=dict)        # name -> address
    line_addresses: dict[int, int] = field(default_factory=dict)   # BASIC line -> address
    code_end: int = 0
    inputs: set[int] = field(default_factory=set)      # PC while halted for INPUT

    def line_at(self, address: int) -> int | None:
        if address >= self.code_end:
            return None
        before = [(a, n) for n, a in self.line_addresses.items() if a <= address]
        return max(before)[1] if before else None


# --- run-time routines: name -> (assembly, routines it calls) -----------------

SAVE = """        mov a,x             ; keep the return address: X and Y work
        mov b,y
        lwi m,R_RET
        str a
        lwi m,R_RET+1
        str b
"""
RETURN = """        lwi m,R_RET
        ldr b
        mov x,b
        lwi m,R_RET+1
        ldr b
        mov y,b
        rts
"""


def _try_subtract(p: str, yes: str, no: str) -> str:
    """XY >= divisor? then XY = XY - divisor. R_N holds minus the divisor."""
    return f"""        mov b,y
        lwi m,R_N+1
        ldr c
        add a
        mov b,x
        lwi m,R_N
        ldr c
        bcs {p}1
        add d
        bcs {yes}
        b   {no}
{p}1:   add d
        mov b,d
        bcs {p}2
        inc d
        bcs {yes}
        b   {no}
{p}2:   inc d
{yes}:  mov x,d
        mov y,a
"""


def _negate(p: str) -> str:
    """D:A = minus the 16 bits in B (low) and C (high)."""
    return f"""        not a
        mov b,c
        not d
        mov b,a
        inc a
        bcs {p}1
        b   {p}2
{p}1:   mov b,d
        inc d
{p}2:
"""


# The shifts need the carry of the low byte before the high byte's shift changes it.
_SHIFT_XY = """        mov b,y             ; XY * 2
        shl a
        mov y,a
        mov b,x
        bcs {p}1
        shl d
        b   {p}2
{p}1:   shl d
        mov b,d
        inc d
{p}2:   mov x,d
"""


RUNTIME: dict[str, tuple[str, tuple[str, ...]]] = {
    "PRSTR": (f"""
; PRSTR: print the text after the call, up to a 0
PRSTR:  mov m1,x
        mov m2,y
        ldr b
        ixy
        mov c,b
        orr a
        beq PS1
        lwi m,{CONSOLE}
        str a
        b   PRSTR
PS1:    rts
""", ()),
    "PRNUM": (f"""
; PRNUM: print D:A as a signed decimal number
PRNUM:  lwi m,R_V
        str d
        lwi m,R_V+1
        str a
{SAVE}        lwi m,R_V+1
        ldr b
        mov y,b
        lwi m,R_V
        ldr b
        mov x,b
        mov c,b
        orr a
        bmi PN1
        b   PN2
PN1:    lwi m,45            ; minus sign
        mov a,m2
        lwi m,{CONSOLE}
        str a
        mov b,y
        mov c,x
{_negate("PG")}        mov x,d
        mov y,a
PN2:    ldi a,0
        lwi m,R_F           ; not 0 once a digit is printed
        str a
        mov b,x
        mov c,b
        orr a
        lwi m,PTAB
        bne PN7
        lwi m,PTAB+4        ; below 256: start at 100
PN7:    mov b,m2
        lwi m,R_P
        str b
PN3:    lwi m,R_P           ; next power of ten
        ldr b
        lwi m,PTAB
        mov m2,b
        ldr c
        inc d
        mov m2,d
        ldr a
        lwi m,R_N+1
        str a
        lwi m,R_N
        str c
        mov b,d
        inc d
        lwi m,R_P
        str d
        mov b,c
        orr a
        beq PN9
        mov a,a
        lwi m,R_D
        str a
PN4:
{_try_subtract("PT", "PN5", "PN6")}        lwi m,R_D
        ldr b
        inc a
        str a
        b   PN4
PN6:    lwi m,R_D           ; print it, unless it is a leading 0
        ldr b
        lwi m,R_F
        ldr c
        orr a
        beq PN3
        str a
        lwi m,R_D
        ldr b
        lwi m,48
        mov c,m2
        add a
        lwi m,{CONSOLE}
        str a
        b   PN3
PN9:    mov b,y             ; units
        lwi m,48
        mov c,m2
        add a
        lwi m,{CONSOLE}
        str a
{RETURN}        ALIGN 16
PTAB:   DW  -10000, -1000, -100, -10, 0
""", ()),
    "MULT": (f"""
; MULT: D:A = R_A * R_B (low 16 bits, so signs take care of themselves)
MULT:
{SAVE}        mov x,x
        mov y,y
        lwi m,R_B
        ldr b
        mov c,b
        orr a
        beq MU3
        lwi m,R_A
        ldr b
        mov c,b
        orr a
        bne MU2
        lwi m,R_A+1         ; R_A is one byte and R_B two: swap them
        ldr c
        lwi m,R_B+1
        ldr d
        str c
        lwi m,R_A+1
        str d
        lwi m,R_B
        ldr d
        lwi m,R_A
        str d
        b   MU3
MU2:    lwi m,1             ; the high byte of R_B first
        mov a,m2
        lwi m,R_F
        str a
        lwi m,R_B
        b   MU4
MU3:    mov a,a             ; then the low byte
        lwi m,R_F
        str a
        lwi m,R_B+1
MU4:    ldr a
        lwi m,R_T
        str a
        ldi a,1             ; one bit walks left: 8 rounds
        lwi m,R_D
        str a
MU5:
{_SHIFT_XY.format(p="MS")}        lwi m,R_T           ; next bit of R_B
        ldr b
        shl a
        str a
        bcs MU6
        b   MU8
MU6:    mov b,y             ; result + R_A
        lwi m,R_A+1
        ldr c
        add a
        mov y,a
        mov b,x
        lwi m,R_A
        ldr c
        bcs MU7
        add d
        mov x,d
        b   MU8
MU7:    add d
        mov b,d
        inc d
        mov x,d
MU8:    lwi m,R_D
        ldr b
        shl a
        str a
        bne MU5
        lwi m,R_F
        ldr b
        mov c,b
        orr a
        bne MU3
        mov d,x
        mov a,y
{RETURN}""", ()),
    "DIVD": (f"""
; DIVD: D:A = R_A / R_B, truncated toward zero
DIVD:
{SAVE}        lwi m,R_A           ; sign of the result
        ldr b
        lwi m,R_B
        ldr c
        eor a
        lwi m,R_S
        str a
        mov c,b             ; R_A = |R_A|
        orr a
        bmi DV1
        b   DV2
DV1:    lwi m,R_A+1
        ldr b
{_negate("DA")}        lwi m,R_A
        str d
        lwi m,R_A+1
        str a
DV2:    lwi m,R_B+1         ; R_N = -|R_B|
        ldr b
        lwi m,R_B
        ldr c
        orr a
        beq DV0
        mov a,b
        mov d,c
        mov b,c
        mov x,a
        orr a
        mov a,x
        bmi DV3
        mov b,a
{_negate("DB")}DV3:    lwi m,R_N
        str d
        lwi m,R_N+1
        str a
        mov x,x             ; remainder
        mov y,y
        lwi m,R_A
        ldr b
        mov c,b
        orr a
        beq DV4             ; high byte 0: 8 rounds are enough
        lwi m,R_F
        str a
        mov a,b
        b   DV5
DV4:    mov a,a             ; the low byte
        lwi m,R_F
        str a
        lwi m,R_A+1
        ldr a
DV5:    lwi m,R_T           ; bits leave at the left, the quotient comes in at the right
        str a
        ldi a,1
        lwi m,R_D
        str a
DV6:
{_SHIFT_XY.format(p="DS")}        lwi m,R_T
        ldr b
        shl a
        str a
        bcs DV7
        b   DV8
DV7:    mov b,y
        inc a
        mov y,a
DV8:
{_try_subtract("DT", "DV9", "DV10")}        lwi m,R_T
        ldr b
        inc a
        str a
DV10:   lwi m,R_D
        ldr b
        shl a
        str a
        bne DV6
        lwi m,R_T
        ldr d
        lwi m,R_F
        ldr b
        mov c,b
        orr a
        beq DV11
        lwi m,R_A
        str d
        b   DV4
DV11:   lwi m,R_A+1
        str d
        mov b,d             ; the quotient, with its sign
        lwi m,R_A
        ldr c
        mov a,b
        mov d,c
        mov x,a
        mov y,b
        lwi m,R_S
        ldr b
        mov c,b
        orr a
        mov a,x
        bmi DV12
        b   DV13
DV12:   mov b,a
        mov c,d
{_negate("DC")}DV13:
{RETURN}DV0:    bl  PRSTR
        DB  "DIVIDE BY 0", 10, 0
DV14:   hlt
        b   DV14
""", ("PRSTR",)),
    "GOSUB": ("""
; GOSUBR: called by bl GOSUBR, b line. Stacks the address of the b.
GOSUBR: lwi m,GSTACK+16
        mov c,m2
        lwi m,R_SP
        ldr b
        eor a
        beq GSE
        lwi m,GSTACK
        mov m2,b
        mov a,x
        str a
        inc a
        mov m2,a
        mov c,y
        str c
        mov b,a
        inc a
        lwi m,R_SP
        str a
        rts
; RETR: back to the instruction after that b
RETR:   lwi m,GSTACK
        mov c,m2
        lwi m,R_SP
        ldr b
        eor a
        beq GSE
        ldi a,-2
        mov c,a
        add a
        str a
        lwi m,GSTACK
        mov m2,a
        ldr d
        mov b,a
        inc a
        mov m2,a
        ldr c
        mov x,d
        mov y,c
        ixy
        ixy
        ixy
        rts
GSE:    bl  PRSTR
        DB  "GOSUB/RETURN ERROR", 10, 0
GSE1:   hlt
        b   GSE1
""", ("PRSTR",)),
}

WORK = {                        # working cells of the routines: name -> bytes
    "PRNUM": {"R_RET": 2, "R_V": 2, "R_N": 2, "R_F": 1, "R_P": 1, "R_D": 1},
    "MULT": {"R_RET": 2, "R_A": 2, "R_B": 2, "R_F": 1, "R_T": 1, "R_D": 1},
    "DIVD": {"R_RET": 2, "R_A": 2, "R_B": 2, "R_N": 2, "R_F": 1, "R_T": 1, "R_D": 1, "R_S": 1},
    "GOSUB": {"R_SP": 1},
}


# --- expressions: ("num", n) ("var", name) ("sw",) ("neg", e) (op, left, right) ---

def wrap(n: int) -> int:
    return (n + 32768 & 0xFFFF) - 32768


class Parser:
    def __init__(self, text: str, line: str) -> None:
        self.line = line
        self.tokens: list[str] = []
        self.pos = 0
        text = text.rstrip()
        at = 0
        while at < len(text):
            m = TOKEN.match(text, at)
            token = m.group(m.lastindex)
            self.tokens.append(token.upper() if m.lastindex == 3 else token)
            at = m.end()
            if self.tokens[-1] == "REM":
                break

    def peek(self) -> str | None:
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def next(self) -> str:
        token = self.peek()
        if token is None:
            raise BasicError(self.line, "something is missing at the end")
        self.pos += 1
        return token

    def accept(self, token: str) -> bool:
        if self.peek() == token:
            self.pos += 1
            return True
        return False

    def expect(self, token: str) -> None:
        if not self.accept(token):
            raise BasicError(self.line, f"expected {token}, found {self.peek() or 'the end'}")

    def at_end(self) -> bool:
        return self.peek() in (None, ":")

    def variable(self) -> str:
        name = self.next()
        if not VAR.fullmatch(name):
            raise BasicError(self.line, f"{name} is not a variable (A-Z, or a letter and a digit)")
        return name

    def expr(self):
        node = self.term()
        while self.peek() in ("+", "-"):
            node = self.fold(self.next(), node, self.term())
        return node

    def term(self):
        node = self.factor()
        while self.peek() in ("*", "/"):
            node = self.fold(self.next(), node, self.factor())
        return node

    def fold(self, op: str, a, b):
        if op == "/" and b == ("num", 0):
            raise BasicError(self.line, "divide by 0")
        if a[0] == b[0] == "num" and op != "/":
            x, y = a[1], b[1]
            return ("num", wrap(x + y if op == "+" else x - y if op == "-" else x * y))
        return (op, a, b)

    def factor(self):
        token = self.next()
        if token == "-":
            node = self.factor()
            return ("num", wrap(-node[1])) if node[0] == "num" else ("neg", node)
        if token == "+":
            return self.factor()
        if token == "(":
            node = self.expr()
            self.expect(")")
            return node
        if token.isdigit():
            if int(token) > 32767:
                raise BasicError(self.line, f"{token} is too large (largest is 32767)")
            return ("num", int(token))
        if token[0] == "$" and len(token) > 1:
            if int(token[1:], 16) > 0xFFFF:
                raise BasicError(self.line, f"{token} is too large (largest is $FFFF)")
            return ("num", wrap(int(token[1:], 16)))
        if token == "SW":
            return ("sw",)
        if token == "PEEK":
            self.expect("(")
            node = self.expr()
            self.expect(")")
            return ("peek", node)
        if VAR.fullmatch(token):
            return ("var", token)
        raise BasicError(self.line, f"unexpected {token}")


# --- compiler ----------------------------------------------------------------------
# A place is ("num", n) or ("mem", label): 16 bits, high byte first in memory.

def source_line(assembly: list[str]) -> str:
    """The last BASIC line quoted in the generated assembly."""
    return next((x for x in reversed(assembly) if re.match(r"; \d+ ", x)), "").upper()


class Compiler:
    def __init__(self) -> None:
        self.code: list[str] = []
        self.variables: dict[str, str] = {}
        self.cells: dict[str, int] = {}
        self.used: list[str] = []
        self.count = 0
        self.depth = 0
        self.loops: list[tuple] = []
        self.numbers: set[int] = set()
        self.targets: list[tuple[str, int]] = []
        self.input_labels: list[str] = []
        self.line = ""

    # --- helpers
    def emit(self, *lines: str) -> None:
        self.code += ["        " + x for x in lines]

    def mark(self, label: str) -> None:
        self.code.append(f"{label}:")

    def label(self, stem: str = "Z") -> str:
        self.count += 1
        return f"{stem}_{self.count}"

    def var(self, name: str) -> str:
        return self.variables.setdefault(name, f"V_{name}")

    def use(self, name: str) -> None:
        if name not in self.used:
            self.used.append(name)
            self.cells.update(WORK.get(name, {}))
            for other in RUNTIME[name][1]:
                self.use(other)

    def call(self, name: str) -> None:
        self.use(name)
        self.emit(f"bl  {name}")

    def temp(self) -> str:
        name = f"T_{self.depth}"
        self.depth += 1
        self.cells[name] = 2
        return name

    def target(self, token: str) -> str:
        if not token.isdigit():
            raise BasicError(self.line, f"expected a line number, found {token}")
        self.targets.append((self.line, int(token)))
        return f"L{int(token)}"

    def load(self, reg: str, place, high: bool) -> None:
        """One byte of a place into A, B, C or D. Changes M; never the flags or another register."""
        if place[0] == "mem":
            self.emit(f"lwi m,{place[1]}{'' if high else '+1'}", f"ldr {reg}")
            return
        byte = place[1] >> 8 & 255 if high else place[1] & 255
        if reg in "ab" and (byte < 16 or byte >= 240):
            self.emit(f"ldi {reg},{byte - 256 if byte > 15 else byte}")
        elif byte == 0:
            self.emit(f"mov {reg},{reg}")
        else:
            self.emit(f"lwi m,{byte}", f"mov {reg},m2")

    def fetch(self, place) -> None:                 # D:A = place
        self.load("d", place, True)
        self.load("a", place, False)

    def store(self, label: str) -> None:            # place = D:A
        self.emit(f"lwi m,{label}", "str d", f"lwi m,{label}+1", "str a")

    # --- expressions
    def place(self, node):
        """Where the value of node is; computes it into a temporary if needed."""
        if node[0] == "num":
            return node
        if node[0] == "var":
            return ("mem", self.var(node[1]))
        keep = self.depth
        self.gen(node)
        self.depth = keep
        t = self.temp()
        self.store(t)
        return ("mem", t)

    def gen(self, node) -> None:
        """D:A = the value of node."""
        if node[0] in ("num", "var"):
            self.fetch(self.place(node))
            return
        if node[0] == "sw":
            self.emit("mov16 xy,sw", "mov d,x", "mov a,y")
            return
        if node[0] == "peek":
            keep = self.depth
            place = self.place(node[1])
            self.depth = keep
            self.point(place)
            self.emit("ldr a", "mov d,d")
            return
        if node[0] == "neg":
            node = ("-", ("num", 0), node[1])
        op = node[0]
        keep = self.depth
        left = self.place(node[1])
        right = self.place(node[2])
        self.depth = keep
        if op == "-" and right[0] == "num":
            op, right = "+", ("num", wrap(-right[1]))
        if op == "+":
            self.load("b", left, False)
            self.load("c", right, False)
            self.emit("add a")
            self.load("b", left, True)
            self.load("c", right, True)
            self.add_high()
        elif op == "-":                             # L - R = not (not L + R)
            self.load("b", left, True)
            self.emit("not d")
            self.load("b", left, False)
            self.emit("not a", "mov b,a")
            self.load("c", right, False)
            self.emit("add a", "mov b,d")
            self.load("c", right, True)
            self.add_high()
            self.emit("mov b,a", "not a", "mov b,d", "not d")
        else:
            for cell, src in (("R_A", left), ("R_B", right)):
                self.fetch(src)
                self.store(cell)
            self.call("MULT" if op == "*" else "DIVD")

    def point(self, place) -> None:                 # M = the value of place; A and D stay
        if place[0] == "num":
            self.emit(f"lwi m,{place[1] & 0xFFFF}")
            return
        self.load("b", place, True)
        self.load("c", place, False)
        self.emit("mov m1,b", "mov m2,c")

    def add_high(self) -> None:                     # D = B + C + carry
        one, end = self.label(), self.label()
        self.emit(f"bcs {one}", "add d", f"b   {end}")
        self.mark(one)
        self.emit("add d", "mov b,d", "inc d")
        self.mark(end)

    # --- conditions
    def jump_if(self, relop: str, left, right, target: str) -> None:
        if relop in (">", "<="):
            left, right, relop = right, left, "<" if relop == ">" else ">="
        skip = self.label()
        if relop == ">=":
            self.less(left, right, skip)
            self.emit(f"b   {target}")
        elif relop == "<":
            self.less(left, right, target)
        else:
            for high in (False, True):
                self.load("b", left, high)
                self.load("c", right, high)
                self.emit("eor a")
                if relop == "<>":
                    self.emit(f"bne {target}")
                elif not high:
                    self.emit(f"bne {skip}")
                else:
                    self.emit(f"beq {target}")
        self.mark(skip)

    def flip(self, place, mask: int, reg: str) -> None:
        """X or Y = high byte of place, exclusive or mask."""
        if place[0] == "num":
            self.emit(f"lwi m,{(place[1] >> 8 & 255) ^ mask}", f"mov {reg},m2")
        else:
            self.load("b", place, True)
            self.emit(f"lwi m,{mask}", "mov c,m2", "eor a", f"mov {reg},a")

    def less(self, left, right, yes: str) -> None:
        """Jump to yes if left < right, else go on. Correct for every pair of numbers."""
        if right == ("num", 0):
            self.load("b", left, True)
            self.emit("mov c,b", "orr a", f"bmi {yes}")
            return
        # With the sign bits flipped it is an unsigned compare: carry out of (not L) + R
        self.flip(left, 0x7F, "y")
        self.flip(right, 0x80, "x")
        if left[0] == "num":
            self.load("b", ("num", ~left[1]), False)
        else:
            self.load("b", left, False)
            self.emit("not a", "mov b,a")
        self.load("c", right, False)
        one, end = self.label(), self.label()
        self.emit("add a", "mov b,y", "mov c,x", f"bcs {one}", "add a", f"bcs {yes}", f"b   {end}")
        self.mark(one)
        self.emit("add a", f"bcs {yes}", "mov b,a", "inc a", f"beq {yes}")
        self.mark(end)

    # --- statements
    def statement(self, p: Parser) -> None:
        word = p.peek()
        if word is None or word == ":":
            return
        handler = getattr(self, f"st_{word}", None) if word.isalpha() else None
        if handler:
            p.next()
            handler(p)
        elif VAR.fullmatch(word):
            self.st_LET(p)
        else:
            raise BasicError(self.line, f"unknown statement {word}")

    def st_REM(self, p: Parser) -> None:
        p.pos = len(p.tokens)

    def st_LET(self, p: Parser) -> None:
        name = p.variable()
        p.expect("=")
        self.gen(p.expr())
        self.store(self.var(name))

    def st_POKE(self, p: Parser) -> None:
        address = p.expr()
        p.expect(",")
        value = p.expr()
        keep = self.depth
        address, value = self.place(address), self.place(value)
        self.depth = keep
        self.load("a", value, False)
        self.point(address)
        self.emit("str a")

    def st_ASM(self, p: Parser) -> None:
        while True:
            token = p.next()
            if token[:1] != '"' or len(token) < 2:
                raise BasicError(self.line, 'ASM needs "instruction"')
            code = token[1:-1].replace('""', '"')
            for name in re.findall(r"\bV_([A-Z][0-9]?)\b", code.upper()):
                self.var(name)
            self.emit(code)
            if not p.accept(","):
                break

    def text(self, token: str) -> None:
        if token[:1] != '"' or len(token) < 2:
            raise BasicError(self.line, "a quote is missing")
        out, run = [], ""
        for ch in token[1:-1].replace('""', '"'):
            if not " " <= ch <= "~":
                raise BasicError(self.line, f"cannot print {ch!r}")
            if ch == '"':
                out += ([f'"{run}"'] if run else []) + ["34"]
                run = ""
            else:
                run += ch
        out += [f'"{run}"'] if run else []
        if out:
            self.call("PRSTR")
            self.emit(f"DB  {', '.join(out)}, 0")

    def char(self, code: int) -> None:
        self.load("a", ("num", code), False)
        self.emit(f"lwi m,{CONSOLE}", "str a")

    def st_PRINT(self, p: Parser) -> None:
        newline = True
        while not p.at_end():
            newline = False
            if p.accept(";"):
                continue
            if p.accept(","):
                self.char(9)
                continue
            newline = True
            if p.peek()[0] == '"':
                self.text(p.next())
            else:
                self.gen(p.expr())
                self.call("PRNUM")
        if newline:
            self.char(10)

    def st_INPUT(self, p: Parser) -> None:
        if (p.peek() or "")[:1] == '"':
            self.text(p.next())
            if not p.accept(";"):
                p.expect(",")
        while True:
            name = p.variable()
            self.text('"? "')
            self.emit("hlt")
            self.input_labels.append(self.label("IN"))
            self.mark(self.input_labels[-1])
            self.gen(("sw",))
            self.store(self.var(name))
            if not p.accept(","):
                break

    def st_IF(self, p: Parser) -> None:
        left = p.expr()
        relop = p.next()
        if relop not in RELOPS:
            raise BasicError(self.line, f"expected a comparison, found {relop}")
        right = p.expr()
        p.expect("THEN")
        keep = self.depth
        left, right = self.place(left), self.place(right)
        self.depth = keep
        if (p.peek() or "").isdigit():
            self.jump_if(relop, left, right, self.target(p.next()))
            return
        if p.at_end():
            raise BasicError(self.line, "THEN needs a line number or a statement")
        if p.peek() in ("FOR", "NEXT"):
            raise BasicError(self.line, f"{p.peek()} cannot follow THEN")
        skip = self.label()                         # everything after THEN depends on the IF
        self.jump_if(OPPOSITE[relop], left, right, skip)
        self.statement(p)
        while p.accept(":"):
            if p.peek() in ("FOR", "NEXT"):
                raise BasicError(self.line, f"{p.peek()} cannot follow THEN")
            self.statement(p)
        self.mark(skip)

    def st_GOTO(self, p: Parser) -> None:
        self.emit(f"b   {self.target(p.next())}")

    def st_GOSUB(self, p: Parser) -> None:
        self.use("GOSUB")
        self.emit("bl  GOSUBR", f"b   {self.target(p.next())}")

    def st_RETURN(self, p: Parser) -> None:
        self.use("GOSUB")
        self.emit("b   RETR")

    def st_FOR(self, p: Parser) -> None:
        name = p.variable()
        p.expect("=")
        start = p.expr()
        p.expect("TO")
        limit = p.expr()
        step = p.expr() if p.accept("STEP") else ("num", 1)
        if step[0] != "num" or step[1] == 0:
            raise BasicError(self.line, "STEP must be a number, not 0")
        self.gen(start)
        self.store(self.var(name))
        if limit[0] != "num":                       # the limit is fixed when the loop starts
            cell = self.label("F")
            self.cells[cell] = 2
            self.gen(limit)
            self.store(cell)
            limit = ("mem", cell)
        top, done = self.label("FOR"), self.label("NXT")
        self.mark(top)
        self.jump_if(">" if step[1] > 0 else "<", ("mem", self.var(name)), limit, done)
        self.loops.append((name, top, done, step))

    def st_NEXT(self, p: Parser) -> None:
        if not self.loops:
            raise BasicError(self.line, "NEXT without FOR")
        name, top, done, step = self.loops.pop()
        if not p.at_end() and p.next() != name:
            raise BasicError(self.line, f"this NEXT belongs to FOR {name}")
        self.gen(("+", ("var", name), step))
        self.store(self.var(name))
        self.emit(f"b   {top}")
        self.mark(done)

    def st_END(self, p: Parser) -> None:
        self.emit("b   FINISH")

    st_STOP = st_END

    def st_PAUSE(self, p: Parser) -> None:
        self.emit("hlt")

    # --- program
    def compile(self, source: str) -> Compiled:
        for row, raw in enumerate(source.splitlines(), 1):
            text = raw.strip()
            if not text:
                continue
            m = re.match(r"(\d+)\s*(.*)", text)
            if not m:
                raise BasicError("", f"row {row} has no line number: {text}")
            number = int(m.group(1))
            self.line = str(number)
            if number in self.numbers:
                raise BasicError(self.line, "this line number is used twice")
            if self.numbers and number < max(self.numbers):
                raise BasicError(self.line, "line numbers must go up")
            self.numbers.add(number)
            self.code.append(f"; {text}")
            self.mark(f"L{number}")
            p = Parser(m.group(2), self.line)
            self.statement(p)
            while not p.peek() is None:
                if not p.accept(":"):
                    raise BasicError(self.line, f"unexpected {p.peek()}")
                self.statement(p)
        if self.loops:
            raise BasicError(self.line, f"FOR {self.loops[-1][0]} has no NEXT")
        for line, target in self.targets:
            if target not in self.numbers:
                raise BasicError(line, f"there is no line {target}")
        return self.finish()

    def finish(self) -> Compiled:
        out = ["; generated by rcctrl.basic", "        ORG 0"]
        if self.variables:                          # a second run starts from 0 too
            out += ["        lwi m,VEND          ; clear the variables", "        mov c,m2",
                    "        lwi m,VARS", "        mov16 xy,m", "        mov d,d",
                    "CLR:    mov m1,x", "        mov m2,y", "        str d", "        ixy",
                    "        mov b,y", "        eor a", "        bne CLR"]
        if "GOSUB" in self.used:
            out += ["        lwi m,GSTACK        ; empty GOSUB stack", "        mov a,m2",
                    "        lwi m,R_SP", "        str a"]
        out += self.code + ["FINISH: hlt                 ; the end; GO stays here", "        b   FINISH"]
        out += [RUNTIME[name][0].strip("\n") for name in self.used]
        if "GOSUB" in self.used:
            out += ["        ALIGN 32", "GSTACK: RES 16"]
        out += [f"{name}: RES {size}" for name, size in self.cells.items()]
        names = sorted(self.variables)
        if len(names) > 127:
            raise BasicError("", "too many variables (127 at most)")
        out += ["VARS:"] + [f"{self.variables[n]}: RES 2" for n in names] + ["VEND:"]
        text = "\n".join(out) + "\n"
        try:
            program = assemble(text)
        except AsmError as exc:
            before = text.splitlines()[:exc.line_no]
            line = next((m.group(1) for m in (re.match(r"; (\d+) ", x) for x in reversed(before)) if m), "")
            if re.search(r'\bASM\s*"', source_line(before)):
                raise BasicError(line, f"ASM: {exc.message}") from exc
            raise BasicError("", f"compiler error, please report it: {exc}") from exc
        if program.end > MEM_SIZE:
            raise BasicError("", f"the program needs {program.end} bytes; the memory has {MEM_SIZE}")
        s = program.symbols
        return Compiled(program, text, {n: s[self.variables[n].upper()] for n in names},
                        {n: s[f"L{n}"] for n in self.numbers}, s["FINISH"],
                        {s[x] for x in self.input_labels})


def compile_basic(source: str) -> Compiled:
    return Compiler().compile(source)


def build(source: str, basic: bool) -> Compiled:
    """BASIC or assembly source -> a program ready to load."""
    if basic:
        return compile_basic(source)
    program = assemble(source)
    if program.end > MEM_SIZE:
        raise BasicError("", f"the program needs {program.end} bytes; the memory has {MEM_SIZE}")
    return Compiled(program, source, code_end=program.end)


def build_file(path: str | Path) -> Compiled:
    path = Path(path)
    return build(path.read_text(encoding="utf-8"), path.suffix.lower() == ".bas")
