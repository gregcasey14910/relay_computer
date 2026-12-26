"""Writes programs/exercise.bas: the LED text and the ALU answers are computed here, the rest is plain source.

    python tests/make_exercise.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rcctrl.screen import FONT  # noqa: E402

lines, number = [], 0


def bas(text, at=None):
    global number
    number = at or number + 10
    lines.append(f"{number} {text}")


def asm(source):
    """A block of assembly, several instructions to a line."""
    row = []
    for x in source.strip().splitlines():
        for part in x.split("/"):
            part = part.strip().replace('"', '""')
            if part:
                row.append(f'"{part}"')
        if len(row) >= 4:
            bas("ASM " + ", ".join(row))
            row = []
    if row:
        bas("ASM " + ", ".join(row))


def copy(address, name):
    """A 16-bit counter into a BASIC variable."""
    return "".join(f"lwi m,{address + i} / ldr a / lwi m,{name}+{i} / str a\n" for i in (0, 1))


def flip(b):
    return int(f"{b:08b}"[::-1], 2)


def picture(*rows):
    """8 rows of 8 -> 8 columns, top row = bit 7."""
    return [sum((rows[y][x] != ".") << 7 - y for y in range(8)) for x in range(8)]


# --- LED pictures: 8 registers A D B C M1 M2 X Y = 8 columns of 8 dots on CONFIG
text = "ETC9000 RELAY"
leds = []
for ch in text:
    at = (ord(ch) - 32) * 5
    leds += [0] + [flip(b) for b in FONT[at:at + 5]] + [0, 0]
LAST = len(leds) - 8
PICTURES = [
    picture("..####..", ".######.", "##.##.##", "########", "..#..#..", ".#.##.#.", "#.#..#.#", "........"),
    picture("..####..", ".######.", "##.##.##", "########", ".#.##.#.", "#......#", ".#....#.", "........"),
    picture("........", ".##..##.", "########", "########", ".######.", "..####..", "...##...", "........"),
    picture("........", "........", "..#..#..", "..####..", "...##...", "........", "........", "........"),
    picture("..####..", ".######.", "###.##..", "#####...", "####....", "######..", ".######.", "..####.."),
    picture("..####..", ".######.", "###.####", "########", "####....", "########", ".######.", "..####.."),
    picture("########", "#......#", "#.####.#", "#.#..#.#", "#.#..#.#", "#.####.#", "#......#", "########"),
    picture("........", ".######.", ".#....#.", ".#.##.#.", ".#.##.#.", ".#....#.", ".######.", "........"),
]
FIRST = len(leds)
for p in PICTURES:
    leds += p
assert len(leds) <= 0xE0, len(leds)

# --- ALU answers: B, C, result, flags as in the GOTO instruction (s 16, c 8, z 4, n 2)
alu = []
for b, c in ((0x5A, 0xA6), (0xFF, 0x01), (0x35, 0x4A)):
    for v in (0, b + c, b + 1, b & c, b | c, b ^ c, 255 - b, b * 2):
        r = v & 255
        alu.append((b, c, r, 16 * (r > 127) + 8 * (v > 255) + (4 if r == 0 else 2)))

bas("REM EXERCISE THE WHOLE RELAY COMPUTER, FOR EVER. WRITTEN BY TESTS/MAKE_EXERCISE.PY")
bas("REM F = FAILURES IN THIS STEP, E = ALL FAILURES, N = PASS NUMBER")
bas("REM ASM LINES ARE RELAY COMPUTER INSTRUCTIONS; V_F IS THE BASIC VARIABLE F")
bas("REM --- ADDRESS 64: WHERE THE SWITCHES SEND THE COMPUTER")
asm("b START / ORG 64 / PAD: ldi b,10 / rts")
bas("REM --- ONE MORE FAILURE (STOPS COUNTING AT 255)")
asm("""BAD: lwi m,V_F+1 / ldr b / inc a / beq BADX
str a
BADX: rts / START: mov a,a""")

bas("REM --- A CARD IN SLOT 1 HOLDS A AND D FROM HERE ON ($FF10). WAIT UP TO 15 S FOR IT", 90)
asm("""
lwi m,0xFF10 / ldi a,1 / str a / mov16 xy,xy
SL1: lwi m,0xFF10 / ldr b / mov c,b / orr a / bne SL2
ixy / mov b,x / ldi a,4 / mov c,a / and a / beq SL1
SL2: lwi m,0xFF11 / str a
""" + copy(0xFF12, "V_O") + copy(0xFF16, "V_X"))
bas('PRINT "ECHO TRIBUTE COMPUTER 9000: EXERCISER"')
bas('PRINT "CONFIG SHOWS THE LEDS"')
bas("REM --- HALT, AND HALT WITH THE SWITCHES INTO PC: ONCE ONLY, THEY NEED YOU")
bas('INPUT "HALT TEST: TYPE 64"; S')
ask = number
bas(f"IF S <> 64 THEN {ask}")
bas('PRINT "HALTED. NOW PRESS GO"')
asm("""ldi b,0 / lwi m,HBACK / mov16 xy,m / hlt sw
bl BAD
HBACK: ldi a,10 / mov c,a / eor a / beq HOK
bl BAD
HOK: mov a,a""")
bas("L = PEEK($FF10): GOSUB 9000")

bas("N = N + 1: E1 = E", 400)
bas('PRINT: PRINT "===== PASS "; N; " ===== SLOT 1 ";')
bas("REM L = 0: SLOT 1 IS EMPTY, THE CYD HOLDS A AND D")
bas("L = PEEK($FF10)")
bas('IF L = 0 THEN PRINT "EMPTY"')
bas('IF L <> 0 THEN PRINT "CARD IN USE"')

bas("REM --- 1: ALL 64 MOVES. REGISTERS HOLD 1 TO 8, EVERY ONE IS CHECKED AFTERWARDS", 1000)
bas('PRINT "1 MOVE      64 OPCODES  ";')
asm("""
mov a,a / lwi m,OPC / str a / lwi m,DN
str a / lwi m,SN / str a
MV1: lwi m,OPC / ldr a / lwi m,MVX / str a / lwi m,MVZ / str a
lwi m,DN / ldr b / lwi m,SN / ldr c / eor a / beq MV2
mov b,c / inc a
MV2: mov d,a / bl EXPP / str d
ldi a,4 / mov d,a / ldi a,3 / mov c,a / lwi m,0x0708 / mov16 xy,m
lwi m,0x0506 / ldi a,1 / ldi b,2
MVX: mov a,a
lwi m,EXP+1 / str a / lwi m,EXP+3 / str b / lwi m,EXP+5 / str c / lwi m,EXP+7 / str d
mov a,x / lwi m,EXP+13 / str a / mov a,y / lwi m,EXP+15 / str a
ldi a,4 / mov d,a / ldi a,3 / mov c,a / lwi m,0x0708 / mov16 xy,m
lwi m,0x0506 / ldi a,1 / ldi b,2
MVZ: mov a,a
mov a,m1 / mov b,m2 / lwi m,EXP+9 / str a / lwi m,EXP+11 / str b
lwi m,EXP / mov16 xy,m
MV5: mov m1,x / mov m2,y / ldr b / ixy
mov m2,y / ldr c / ixy / eor a / bne MV6
mov b,y / lwi m,15 / mov c,m2 / and a / bne MV5
b MV7
MV6: bl BAD
MV7: lwi m,DN / ldr b / inc d / bl EXPP / str d
lwi m,OPC / ldr b / inc a / str a
lwi m,SN / ldr b / inc a / str a
mov b,a / lwi m,8 / mov c,m2 / eor a / bne MV1
lwi m,SN / str a / lwi m,DN / ldr b / inc a / str a
mov b,a / lwi m,8 / mov c,m2 / eor a / bne MV1
b MVEND
EXPP: lwi m,DN / ldr b / shl a / lwi m,EXP / mov c,m2 / mov b,a / orr a / mov m2,a / rts
OPC: DB 0 / DN: DB 0 / SN: DB 0
MVEND: mov a,a
""")
bas("GOSUB 9000")

bas("REM --- 2: SET A AND SET B, -16 TO 15", 2000)
bas('PRINT "2 SET A,B   64 OPCODES  ";')
asm("""
ldi a,-16 / lwi m,OPC / str a
SB1: lwi m,OPC / ldr b / lwi m,31 / mov c,m2 / and a / mov b,a
lwi m,0x40 / mov c,m2 / orr a / lwi m,SBA / str a
lwi m,0x60 / mov c,m2 / orr a / lwi m,SBB / str a
SBA: ldi a,0
SBB: ldi b,0
mov c,a / eor d / lwi m,OPC / ldr c / eor a
mov b,d / mov c,a / orr a / beq SB2
bl BAD
SB2: lwi m,OPC / ldr b / inc a / str a
mov b,a / lwi m,16 / mov c,m2 / eor a / bne SB1
""")
bas("GOSUB 9000")

bas("REM --- 3: THE ALU INTO A AND INTO D, WITH ALL FLAGS. ROWS OF ATB: B, C, RESULT, FLAGS", 3000)
bas('PRINT "3 ALU       16 OPCODES  ";')
asm("""
lwi m,ATB / mov a,m2 / lwi m,AP / str a
AL1: lwi m,AP / ldr a / lwi m,ATB / mov m2,a
ldr b / mov16 xy,m / ixy / mov m2,y / ldr c
ALX: clr a
bl FLG / mov d,m2 / lwi m,FL1 / str d
ALY: clr d
bl FLG / mov b,m2 / lwi m,RS1 / str a
lwi m,FL1 / ldr c / eor a / bne ALB
lwi m,AP / ldr a / lwi m,ATB / mov m2,a / mov16 xy,m / ixy / ixy
mov m2,y / ldr a / ixy / mov m2,y / ldr c / mov x,a
eor a / bne ALB
mov b,x / mov c,d / eor a / bne ALB
lwi m,RS1 / ldr c / eor a / beq ALN
ALB: bl BAD
ALN: lwi m,ALX / ldr b / inc a / mov b,a / lwi m,0x87 / mov c,m2 / and a
lwi m,ALX / str a / mov b,a / lwi m,8 / mov c,m2 / orr a / lwi m,ALY / str a
lwi m,AP / ldr b / ldi a,4 / mov c,a / add a / str a / bne AL1
b ALEND
FLG: bmi FL5
bcs FL3
beq FL2
lwi m,2 / rts
FL2: lwi m,4 / rts
FL3: beq FL4
lwi m,10 / rts
FL4: lwi m,12 / rts
FL5: bcs FL6
lwi m,18 / rts
FL6: lwi m,26 / rts
AP: DB 0 / FL1: DB 0 / RS1: DB 0
""")
for i in range(0, 24, 4):
    asm(("ORG 0xEA0 / ATB: " if not i else "") +
        "DB " + ",".join(f"0x{v:02X}" for row in alu[i:i + 4] for v in row))
    if not i:                               # the tables live at the top of the memory
        lines[-1] = lines[-1].replace('"ORG 0xEA0"', '"ALHERE: ORG 0xEA0"')
asm("ORG ALHERE / ALEND: mov a,a")
bas("GOSUB 9000")

bas("REM --- 4: LOAD, STORE, 16-BIT MOVES, SWITCHES, XY + 1", 4000)
bas('PRINT "4 LOAD STORE MOVE16 19 OPCODES  ";')


def is16(value):
    return (f"lwi m,{value} / mov b,x / mov c,m1 / eor d / mov b,y / mov c,m2 / eor a\n"
            "mov b,a / mov c,d / orr a / bne TRB\n")


asm("""
ldi a,4 / mov d,a / ldi a,3 / mov c,a / ldi b,2 / ldi a,1
lwi m,TC / str a / lwi m,TC+1 / str b / lwi m,TC+2 / str c / lwi m,TC+3 / str d
mov a,a / mov b,b / mov c,c / mov d,d
lwi m,TC+3 / ldr a / lwi m,TC+2 / ldr b / lwi m,TC+1 / ldr c / lwi m,TC / ldr d
mov x,a / mov y,d / mov d,c / lwi m,3 / mov c,m2 / eor a / bne TRB
mov b,d / lwi m,2 / mov c,m2 / eor a / bne TRB
""" + is16("0x0401") + """
lwi m,0x1234 / mov16 xy,m
""" + is16("0x1234") + """
mov16 xy,xy
""" + is16("0") + """
lwi j,0x2345 / mov16 xy,j
""" + is16("0x2345") + """
lwi m,0x00FF / mov16 xy,m / ixy
""" + is16("0x0100") + """
lwi m,0xFFFF / mov16 xy,m / ixy
""" + is16("0") + """
mov16 xy,sw
""" + is16("PAD") + """
ldsw a / ldsw d / mov b,a / mov c,d / eor a / bne TRB
lwi m,PAD / mov c,m2 / eor a / bne TRB
lwi m,TQ1 / mov16 pc,m / b TRB
TQ1: lwi j,TQ2 / mov16 pc,j / b TRB
TQ2: lwi m,TQ3 / mov16 xy,m / ldi b,0 / mov16 pc,sw
b TRB
TQ3: ldi a,10 / mov c,a / eor a / beq TRZ
TRB: bl BAD
b TRZ
TC: RES 4
TRZ: mov a,a
""")
bas("GOSUB 9000")

bas("REM --- 5: ALL 64 JUMPS, CALLS AND LOADS OF M OR J, EACH WITH 4 SETS OF FLAGS", 5000)
bas('PRINT "5 GOTO CALL 64 OPCODES  ";')
asm("""
lwi m,0xC0 / mov a,m2 / lwi m,GTX / str a
lwi m,GTT / mov a,m1 / mov b,m2 / lwi m,GTJ+1 / str a / lwi m,GTJ+2 / str b / lwi m,EM2 / str b
lwi m,GTB / mov a,m2 / lwi m,GK / str a
GT1: lwi m,GTX / ldr b / ldi a,1 / mov c,a / and a / beq GT2
lwi m,GTN / mov a,m2
GT2: lwi m,EY2 / str a
GT3: lwi m,GK / ldr a / lwi m,GTB / mov m2,a / mov16 xy,m / ixy / ixy
mov m2,y / ldr c / lwi m,GTX / ldr b / and a / beq GT4
ldi a,1
GT4: lwi m,ETK / str a
lwi m,GK / ldr a / lwi m,GTB / mov m2,a / ldr b / mov16 xy,m / ixy / mov m2,y / ldr c
lwi m,0 / mov16 xy,m
GTJ: lwi j,GTT / add a
GTX: lwi m,GTT
GTN: ldi b,0 / b GTC
GTF: ldi b,2 / b GTC
GTT: ldi b,1
GTC: mov d,m2 / mov a,y / lwi m,RS1 / str a
lwi m,ETK / ldr c / eor a / bne GTE
mov b,d / lwi m,EM2 / ldr c / eor a / bne GTE
lwi m,RS1 / ldr b / lwi m,EY2 / ldr c / eor a / beq GTL
GTE: bl BAD
GTL: lwi m,GK / ldr b / ldi a,4 / mov c,a / add a / str a
mov b,a / lwi m,GTB+16 / mov c,m2 / eor a / bne GT3
lwi m,GTB / mov a,m2 / lwi m,GK / str a
lwi m,GTX / ldr b / inc a / str a / beq GTZ
mov b,a / lwi m,0xE0 / mov c,m2 / eor a / bne GT1
lwi m,EM2 / str a
lwi m,GTF / mov a,m1 / mov b,m2 / lwi m,GTJ+1 / str a / lwi m,GTJ+2 / str b
b GT1
GK: DB 0 / ETK: DB 0 / EM2: DB 0 / EY2: DB 0
GTZ: mov a,a
""")
bas("GOSUB 9000")

bas("REM --- 6: ALL 4096 BYTES. EACH IS INVERTED, READ, PUT BACK, READ. MT2 TESTS THE PAGE OF MT1", 6000)
bas('PRINT "6 MEMORY 0000-0FFF, 256 EACH: ";')
bas("FOR P = 0 TO 15")


def tester(name):
    return f"""{name}: mov m1,x / mov m2,y / ldr b / not a / str a / ldr c
str b / ldr b / add d / mov b,d / inc d / bne MTE
ixy / mov c,c / mov b,y / orr a / bne {name}
b MTX
"""


asm("""
lwi m,V_P+1 / ldr b / mov x,b / mov y,y
lwi m,MT1 / mov c,m1 / eor a / beq MT2
b MT1 / ALIGN 32
""" + tester("MT1") + """
MTE: bl BAD
MTX: mov a,a
""")
bas('IF F = 0 THEN PRINT "#";')
bas('IF F <> 0 THEN PRINT "X";')
bas("NEXT P")
bas('PRINT " ";')
bas("GOSUB 9000")

bas("REM --- 7: 32 VALUES IN A, THE INVERSE IN D, THROUGH THE RADIO AND BACK", 7000)
bas('PRINT "7 ESP-NOW   32 VALUES IN A AND D  ";')
bas('IF L = 0 THEN PRINT "NO CARD, SKIPPED": GOTO 8000')
asm("""
mov x,x
ES1: mov b,x / not a / mov d,a / mov a,x
mov b,b / mov c,c / mov b,a / mov c,d / eor a
mov b,a / inc a / beq ES2
bl BAD
b ES3
ES2: lwi m,8 / mov c,m2 / mov b,x / add a / mov x,a / bne ES1
ES3: mov a,a
""")
bas("GOSUB 9000")

bas("REM --- 8: THE LEDS. 8 REGISTERS = 8 COLUMNS OF 8 DOTS ON THE CONFIG SCREEN", 8000)
bas(f'PRINT "8 LEDS ON THE CONFIG SCREEN: {text}"')
bas(f"FOR Q = 0 TO {LAST} STEP 8")
bas("GOSUB 8500")
bas("NEXT Q")
bas(f"FOR R = {FIRST} TO {FIRST + 48} STEP 16")
bas("FOR T = 1 TO 3")
bas("Q = R: GOSUB 8500")
bas("Q = R + 8: GOSUB 8500")
bas("NEXT T")
bas("NEXT R")
bas("GOTO 8700")
bas("REM SHOW 8 BYTES OF TXT FROM Q ON, HELD FOR 7 ROUNDS; J RUNS A LIGHT DOWN ITS COLUMNS", 8500)
asm("""
lwi m,V_Q+1 / ldr a / lwi m,TXT / mov m2,a / mov16 xy,m / ixy / ixy / ixy / ixy
mov m2,y / ldr a / ixy / mov m2,y / ldr b / ixy / mov m2,y / ldr c / ixy / mov m2,y / ldr d
lwi m,SHM+1 / str a / lwi m,SHM+2 / str b / lwi m,SHX+1 / str c / lwi m,SHX+2 / str d
lwi m,V_Q+1 / ldr a / lwi m,TXT / mov m2,a / mov16 xy,m
ldr a / ixy / mov m2,y / ldr d / ixy / mov m2,y / ldr b / ixy / mov m2,y / ldr c
lwi m,SHA+2 / str a / lwi m,SHB+2 / str b / lwi m,2 / mov a,m2 / lwi m,HC / str a
SHX: lwi m,0
mov16 xy,m
SHA: lwi m,0
mov a,m2
SHB: lwi m,0
mov b,m2
SHM: lwi m,0
""")
asm("\n".join(f"lwi j,0x{0x0101 << i & 0xFFFF | 0:04X}" for i in (*range(7, -1, -1), *range(8))))
asm("""lwi m,HC / ldr b / shl a / str a / bne SHA
b SHEND
HC: DB 0
SHEND: mov a,a""")
bas("RETURN")

bas("REM --- 9: A SIERPINSKI TRIANGLE: A STAR WHERE (COLUMN AND NOT ROW) IS 0", 8700)
bas('PRINT "9 SIERPINSKI"')
asm("""
mov x,x
SP1: mov y,x
SP2: mov b,y / lwi m,15 / mov c,m2 / eor a / beq SP3
lwi m,32 / mov a,m2 / lwi m,0xFF00 / str a
mov b,y / inc a / mov y,a / b SP2
SP3: mov y,y
SP4: mov b,x / not a / mov c,a / mov b,y / and a / lwi m,32 / bne SP5
lwi m,42
SP5: mov a,m2 / lwi m,0xFF00 / str a / lwi m,32 / mov a,m2 / lwi m,0xFF00 / str a
mov b,x / mov c,y / eor a / beq SP6
mov b,y / inc a / mov y,a / b SP4
SP6: ldi a,10 / lwi m,0xFF00 / str a
mov b,x / inc a / mov x,a / mov b,a / lwi m,16 / mov c,m2 / eor a / bne SP1
""")
bas("REM --- REPORT, THEN AGAIN")
bas('PRINT "PASS "; N; ": 229 OPCODES. FAILURES: "; E - E1; ", TOTAL "; E')
bas("GOTO 400")
bas("REM --- PASS OR FAIL, AND COUNT. WITH A CARD: ITS MESSAGES SINCE THE LAST REPORT", 9000)
bas("IF L = 0 THEN 9250")
bas("O1 = O: X1 = X: POKE $FF11, 0")
asm(copy(0xFF12, "V_O") + copy(0xFF16, "V_X"))
bas("X1 = X - X1: F = F + X1")
bas("REM ABOVE 3: THE RELAYS HAVE GIVEN UP, NO POWER OR FAULTY (THE CYD SAYS WHICH). TELL IT ONCE")
bas('IF PEEK($FF10) > 3 THEN F = F + 1: POKE $FF10, 1: PRINT "RELAYS OFF: POWER?  ";')
bas('PRINT O - O1; " MESSAGES, "; X1; " LOST  ";')
bas('IF PEEK($FF10) = 0 THEN F = F + 1: PRINT "CARD GONE  ";', 9200)
bas('IF F = 0 THEN PRINT "PASS": RETURN', 9250)
bas('PRINT "FAIL "; F')
bas("E = E + F: F = 0")
bas("RETURN")
bas("REM --- THE SECOND MEMORY TESTER, FAR FROM THE FIRST", 9500)
asm("ALIGN 32\n" + tester("MT2"))
bas("REM --- LED PICTURES, A BYTE PER COLUMN, THEN THE TABLES OF STEPS 5 AND 1")
for i in range(0, len(leds), 16):
    asm(("LDHERE: ORG 0xF00 / TXT: " if not i else "") + "DB " + ",".join(map(str, leds[i:i + 16])))
asm("""ORG 0xFE0 / GTB: DB 1,1,2,0, 0,0,4,0, 255,2,10,0, 128,0,18,0
EXP: DB 1,0,2,0,3,0,4,0,5,0,6,0,7,0,8,0
ORG LDHERE""")
(ROOT / "programs/exercise.bas").write_text("\n".join(lines) + "\n", encoding="utf-8")
