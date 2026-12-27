"""Microcode for the relay computer with an Am2910 as its state generator:  python microcode.py
Writes out/microcode.bin (32K x 8 SRAM, one chip) and out/microcode.txt (to read).

SRAM address:  A4-A0 = 2910 outputs Y4-Y0 = the state,  A12-A5 = opcode,  A14-A13 = which byte of the word (0, 1, 2)

The word, 24 bits:
  3-0    dsrc   who drives the data bus (MER: the memory)      16-14  alu    function, when the ALU drives the data bus
  6-4    asrc   who drives the address bus                     17     halt
  10-7   dst    who loads from the data bus (MEW: the memory)  19-18  seq    what the 2910 does next
  11 LXY   12 LPC   13 LIC                                     23-20  cond   flags that make a GOTO jump: S C Z NZ
A word of zeros drives nothing, loads nothing and sends the 2910 to state 0.

States 0 to 4 are the same for all opcodes: the opcode arrives in state 2. GOTO: state 21 asks the 2910 to jump to state
24, wired to its D inputs, when the computer does NOT jump; 24 and 25 are 22 and 23 without LPC."""
from pathlib import Path

DSRC = ["-", "RSA", "RSB", "RSC", "RSD", "SM1", "SM2", "SEX", "SEY", "I2B", "IALU", "MER", "SWD"]
ASRC = ["-", "SEM", "SXY", "SEJ", "SPC", "SIC", "SWA"]
DST = ["-", "RLA", "RLB", "RLC", "RLD", "LM1", "LM2", "LDX", "LDY", "LJ1", "LJ2", "LIN", "MEW"]
ALU = ["CL", "ADD", "INC", "AND", "ORR", "XOR", "NOT", "SHL"]           # = opcode bits 2-0
SEQ = ["JZ", "CJP", "CONT"]
FIELDS = {"dsrc": (0, 4), "asrc": (4, 3), "dst": (7, 4), "LXY": (11, 1), "LPC": (12, 1), "LIC": (13, 1),
          "alu": (14, 3), "halt": (17, 1), "seq": (18, 2), "cond": (20, 4)}
NO_JUMP = 24
SIZE = 32768


def pack(**f) -> int:
    word = 0
    for name, value in f.items():
        at, width = FIELDS[name]
        assert 0 <= value < 1 << width, (name, value)
        word |= value << at
    return word


def unpack(word: int) -> dict:
    return {name: word >> at & (1 << width) - 1 for name, (at, width) in FIELDS.items()}


def instruction(op: int) -> dict:
    """state -> fields, as names."""
    t = {s: {} for s in range(8)}
    last = 7

    def put(first, count, **f):
        for s in range(first, first + count):
            assert not t.setdefault(s, {}).keys() & f.keys(), (op, s, f)
            t[s].update(f)

    # fetch: PC -> memory -> INST, and PC + 1 back into PC
    put(1, 3, asrc="SPC", dsrc="MER")
    put(2, 1, dst="LIN")
    put(3, 1, LIC=1)
    put(5, 2, asrc="SIC")
    put(5, 1, LPC=1)
    rr = op & 3
    if op < 0x40:                                                       # MOV8
        put(5, 2, dsrc=DSRC[1 + (op & 7)])
        put(5, 1, dst=DST[1 + (op >> 3)])
    elif op < 0x80:                                                     # SETAB
        put(5, 2, dsrc="I2B")
        put(5, 1, dst="RLB" if op & 0x20 else "RLA")
    elif op < 0x90:                                                     # ALU
        put(5, 2, dsrc="IALU", alu=op & 7)
        put(5, 1, dst="RLD" if op & 8 else "RLA")
    elif op < 0x94:                                                     # LOAD
        put(8, 3, asrc="SEM", dsrc="MER")
        put(9, 1, dst=DST[1 + rr])
        last = 11
    elif 0x98 <= op < 0x9C:                                             # STORE
        put(8, 3, asrc="SEM", dsrc=DSRC[1 + rr])
        put(9, 1, dst="MEW")
        last = 11
    elif 0xA0 <= op < 0xA8:                                             # MOV16
        put(8, 2, asrc=("SEM", "SXY", "SEJ", "SWA")[rr])
        put(8, 1, **{"LPC" if op & 4 else "LXY": 1})
        last = 9
    elif op in (0xAC, 0xAD):                                            # LDSW
        put(8, 2, dsrc="SWD")
        put(8, 1, dst="RLD" if op & 1 else "RLA")
        last = 9
    elif op in (0xAE, 0xAF):                                            # HALT
        if op & 1:
            put(8, 2, asrc="SWA")
            put(8, 1, LPC=1)
        put(9, 1, halt=1)
        last = 9
    elif op == 0xB0:                                                    # INCXY
        put(8, 2, asrc="SXY")
        put(8, 1, LIC=1)
        put(11, 2, asrc="SIC")
        put(11, 1, LXY=1)
        last = 13
    elif op >= 0xC0:                                                    # GOTO
        for s, half in (8, "1"), (15, "2"):
            put(s, 3, asrc="SPC", dsrc="MER")
            put(s + 1, 1, dst=("LJ" if op & 0x20 else "LM") + half, LIC=1)
            put(s + 4, 2, asrc="SIC")
            put(s + 4, 1, LPC=1)
        if op & 1:
            put(19, 1, LXY=1)
        for s in 22, NO_JUMP:
            put(s, 2, asrc="SEJ")
        put(22, 1, LPC=1)
        put(21, 1, seq="CJP", cond=op >> 1 & 15)                        # S C Z NZ
        put(NO_JUMP + 1, 1, seq="JZ")
        last = 23
    else:                                                               # not an instruction: 24 states, nothing happens
        last = 23
    put(last, 1, seq="JZ")
    for s in range(last + 1):
        t.setdefault(s, {}).setdefault("seq", "CONT")
    if NO_JUMP in t:
        t[NO_JUMP]["seq"] = "CONT"
    return t


def word_of(f: dict) -> int:
    codes = {"dsrc": DSRC, "asrc": ASRC, "dst": DST, "seq": SEQ}
    return pack(**{k: codes[k].index(v) if k in codes else v for k, v in f.items()})


def image() -> bytes:
    out = bytearray(SIZE)
    for op in range(256):
        for state, f in instruction(op).items():
            w = word_of(f)
            for byte in range(3):
                out[byte << 13 | op << 5 | state] = w >> 8 * byte & 255
    return bytes(out)


def main():
    out = Path(__file__).parent / "out"
    out.mkdir(exist_ok=True)
    (out / "microcode.bin").write_bytes(image())
    lines, used = [], 0
    for op in range(256):
        t = instruction(op)
        used += len(t)
        lines.append(f"opcode {op:02X}")
        lines += [f"  state {s:2}  {word_of(f):06X}  " + " ".join(f"{k}={v}" for k, v in f.items() if k != 'seq') +
                  f"  -> {f['seq']}" for s, f in sorted(t.items())]
    (out / "microcode.txt").write_text("\n".join(lines) + "\n")
    print(f"{used} words of 24 bits in use ({used * 3} bytes); out/microcode.bin, out/microcode.txt")


if __name__ == "__main__":
    main()
