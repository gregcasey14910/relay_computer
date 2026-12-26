"""Test the UNO Q memory from the PC:  python test_memory.py <address of the UNO Q> [--check | --quick]

Full test (about 1 minute; OVERWRITES the memory): every address written and read back with two patterns, each the
complement of the other, in shuffled order; the page FF00 must read 00; then the time of single accesses, one at a time,
as the relay computer makes them. --quick: only the times, reads only. --check: only read back what the last full test left.
"""
import random
import socket
import struct
import sys
import time

MSG = struct.Struct("<BBBBHBB")
MEW, MER, PING, SIZE = 43, 44, 201, 0xFF00
BATCH = 64


def pattern(a, inverted):
    v = (a * 167 + (a >> 8) * 59 + 13) & 0xFF       # differs between addresses one address bit apart
    return v ^ 0xFF if inverted else v


class Memory:
    def __init__(self, host):
        self.s = socket.create_connection((host, 5017), timeout=5)
        self.s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.seq = 0

    def ask(self, requests):
        """[(signal, address, value)] sent together -> the values; every field of every reply is checked."""
        out = b""
        first = self.seq
        for signal, a, v in requests:
            out += MSG.pack(1, self.seq & 0xFF, signal, v, a, 0, 8)
            self.seq += 1
        self.s.sendall(out)
        got = b""
        while len(got) < len(out):
            part = self.s.recv(65536)
            if not part:
                raise ConnectionError("the memory closed the connection")
            got += part
        values = []
        for i, (signal, a, v) in enumerate(requests):
            kind, seq, sig, value, a2, src, dst = MSG.unpack_from(got, 8 * i)
            assert (kind, seq, sig, src, dst) == (2, (first + i) & 0xFF, signal, 8, 0), "wrong reply"
            assert signal == PING or a2 == a, "reply for another address"
            values.append(a2 if signal == PING else value)
        return values


def sweep(m, inverted, write):
    order = list(range(SIZE))
    random.shuffle(order)
    wrong = 0
    for i in range(0, SIZE, BATCH):
        part = order[i:i + BATCH]
        want = [pattern(a, inverted) for a in part]
        got = m.ask([(MEW if write else MER, a, v if write else 0) for a, v in zip(part, want)])
        wrong += sum(g != w for g, w in zip(got, want))
    return wrong


def times(m, signal, seconds=6, gap=0.0):
    ms = []
    end = time.perf_counter() + seconds
    while time.perf_counter() < end:
        a = random.randrange(SIZE)
        t = time.perf_counter()
        m.ask([(signal, a, pattern(a, True))])
        ms.append((time.perf_counter() - t) * 1000)
        time.sleep(gap)
    ms.sort()
    n = len(ms)
    return f"{n:5} accesses: average {sum(ms) / n:6.1f} ms, middle {ms[n // 2]:6.1f}, 99% under {ms[n * 99 // 100]:6.1f}, worst {ms[-1]:6.1f}"


def main():
    m = Memory(sys.argv[1])
    print("size reported:", m.ask([(PING, 0, 0)])[0], "bytes")
    failed = 0
    if "--check" in sys.argv:
        failed = sweep(m, True, False)
        print("read back:", failed, "wrong of", SIZE)
        return failed
    if "--quick" not in sys.argv:
        for inverted in (False, True):
            t = time.perf_counter()
            w = sweep(m, inverted, True)
            r = sweep(m, inverted, False)
            failed += w + r
            print(f"pattern {inverted + 1}: {SIZE} addresses, wrong on write {w}, wrong on read {r}  ({time.perf_counter() - t:.1f} s)")
        m.ask([(MEW, a, 0xAA) for a in range(SIZE, 0x10000)])
        top = sum(v != 0 for v in m.ask([(MER, a, 0) for a in range(SIZE, 0x10000)]))
        failed += top
        print("page FF00: 256 addresses,", top, "do not read 00")
        print("write, one at a time ", times(m, MEW))
    print("read, one at a time  ", times(m, MER))
    print("read, 50 ms apart    ", times(m, MER, 6, 0.05))
    print("PASS" if not failed else "FAIL")
    return failed


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
