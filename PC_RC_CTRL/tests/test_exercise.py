"""programs/exercise.bas on the simulator: complete, and it notices a broken computer."""
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rcctrl.basic import BasicError, build_file, compile_basic  # noqa: E402
from rcctrl.sim import MEM_SIZE, Sim  # noqa: E402

EXERCISE = build_file(ROOT / "programs/exercise.bas")
# every opcode that is an instruction
REAL = {*range(0x94), *range(0x98, 0x9C), *range(0xA0, 0xA8), *range(0xAC, 0xB1), *range(0xC0, 0x100)}


def run(sim, until, limit=400_000):
    """Answers the halt test; returns the opcodes used and the addresses that held both a byte and its inverse."""
    ops, inverted = set(), set()
    for _ in range(limit):
        before = sim.mem[sim.m] if sim.m < MEM_SIZE else None
        at = sim.m
        sim.step()
        ops.add(sim.inst)
        if sim.inst == 0x98 and before is not None and sim.mem[at] == before ^ 255:
            inverted.add(at)
        if sim.halted:
            if sim.pc in EXERCISE.inputs:
                sim.switches = 64
            else:
                assert sim.inst == 0xAF
        if until in sim.out:
            break
    return ops, inverted


def test_everything_is_exercised():
    s = Sim(EXERCISE.program.image())
    s.card = True
    ops, inverted = run(s, "PASS 1: ")
    assert ops == REAL and len(REAL) == 229
    assert len(inverted) == MEM_SIZE
    run(s, "TOTAL 0")
    assert "FAIL " not in s.out and s.out.count("PASS\n") == 8
    assert s.out.count("MESSAGES, 0 LOST") == 8 and "SLOT 1 CARD IN USE" in s.out
    assert s.dev[0] == 1                            # the card is never given up


def test_card_lost_on_the_way():
    s = Sim(EXERCISE.program.image())
    s.card = True
    run(s, "2 SET")
    s.dev[0] = 0
    s.card = False
    run(s, "3 ALU")
    row = next(x for x in s.out.split("\n") if x.startswith("2 "))
    assert "CARD GONE" in row and "FAIL 1" in row


@pytest.mark.parametrize("bit", [4, 8])
def test_relays_give_up(bit):
    s = Sim(EXERCISE.program.image())
    s.card = True
    run(s, "2 SET")
    s.dev[0] |= bit                                 # the card goes on emulating
    run(s, "4 LOAD")
    rows = {x[0]: x for x in s.out.split("\n") if x[1:2] == " "}
    assert "RELAYS OFF" in rows["2"] and "FAIL 1" in rows["2"]
    assert "RELAYS" not in rows["3"] and rows["3"].endswith("PASS")


def test_without_a_card():
    s = Sim(EXERCISE.program.image())
    run(s, "PASS 1: ")
    assert "NO CARD, SKIPPED" in s.out and "SLOT 1 EMPTY" in s.out and "MESSAGES" not in s.out and "FAIL " not in s.out


def test_two_testers_in_two_pages():
    s = EXERCISE.program.symbols
    assert s["MT1"] >> 8 != s["MT2"] >> 8
    for name in ("MT1", "MT2"):
        assert s[name] & 31 == 0                    # so it stays inside its page
    assert s["GTT"] & 255 and s["GTN"] & 255        # step 5 tells them from 0


class Broken(Sim):
    """Wrong in one way, from the first pass on (the halt test comes before)."""
    fault = ""

    def step(self):
        live = "PASS 1 " in self.out
        op = self.read(self.pc)
        if live and self.fault == op and (0x80 <= op < 0x90 or 0x40 <= op < 0x80):
            super().step()
            n = (3 if op & 8 else 0) if op >= 0x80 else op >> 5 & 1
            self.r[n] ^= 1
            return
        if live and self.fault == op and op < 0x40:
            super().step()
            self.put8(op >> 3, self.get8(op >> 3) ^ 16)
            return
        if live and self.fault == op and op >= 0xC0:         # jumps when it should not, and the reverse
            here = self.pc
            super().step()
            self.pc = self.j if self.pc == here + 3 else here + 3
            return
        super().step()

    def write(self, a, v):
        super().write(a, v & 0x7F if a == self.fault and a >= 0x100 else v)


# faults in instructions the test loops themselves do not need
@pytest.mark.parametrize("op, step", [(0x12, "1 "), (0x33, "1 "), (0x4E, "2 "), (0x73, "2 "), (0x88, "3 "), (0x8B, "3 "),
                                      (0xF9, "5 "), (0xD6, "5 "), (0xEB, "5 ")])
def test_finds_a_wrong_instruction(op, step):
    s = Broken(EXERCISE.program.image())
    s.fault = op
    run(s, "6 MEMORY")
    bad = [x for x in s.out.split("\n") if "FAIL " in x]
    assert bad and bad[0].startswith(step), s.out


@pytest.mark.parametrize("address", [0xFF0 - 40, 0xEA0 - 1])
def test_finds_a_bad_byte(address):
    s = Broken(EXERCISE.program.image())
    s.fault = address
    run(s, "7 ESP")
    row = next(x for x in s.out.split("\n") if x.startswith("6 "))
    assert "X" in row and "FAIL 1" in row, row


def test_peek_poke_hex_asm():
    s = Sim(compile_basic("""10 POKE 3000, 200: POKE $BB9, 7
20 I = 3001: PRINT PEEK(3000); PEEK(I) + 1
30 POKE I + 1, PEEK(I) * 3: PRINT PEEK($0BBA); $FFFF
40 ASM "ldi a,9", "lwi m,V_Q+1", "str a"
50 PRINT Q
60 POKE $FF00, 42""").program.image())
    s.run()
    assert s.out == "2008\n21-1\n9\n*"
    for bad in ('10 ASM', '10 ASM "foo a"', "10 POKE 1", "10 A = PEEK 3", "10 A = $12345"):
        with pytest.raises(BasicError) as e:
            compile_basic("5 REM\n" + bad)
        assert "line 10" in str(e.value)
