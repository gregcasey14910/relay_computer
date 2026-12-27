"""Test the MiniZed as the relay computer's J register, from the PC:  python test_j.py [address] [GOTOs]
Load the bitstream and start the server first (sw/load_reg16.sh on the serial console). Without an address it is found
by broadcast. Every GOTO is three bus cycles: LJ1 (high byte from the data bus), LJ2 (low byte), SEJ (J onto the address
bus). The bus J must ignore carries a decoy; every reply is checked against J as it must be."""
import random
import socket
import statistics
import sys
import time

PORT = 5016
LJ2, LJ1, SEJ, LOOK = 0x02, 0x04, 0x08, 0xFF     # D_2_RL, D_2_RH, R_2_A, read only
TRIES, WAIT = 5, .15


class J:
    def __init__(self, address=None):
        self.s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        self.to, self.seq, self.again, self.ms = (address or "255.255.255.255", PORT), 0, 0, []
        self.to = self.cycle(LOOK)[2]

    def cycle(self, select, data=0, decoy=0):
        """One bus cycle -> J, the address bus, who answered. A message sent twice does no harm: it loads the same byte."""
        t0 = time.perf_counter()
        for attempt in range(TRIES):
            self.seq = (self.seq + 1) & 0xFF
            q = bytes((self.seq, select, decoy & 0xFF, decoy >> 8, data))
            self.s.sendto(q, self.to)
            end = time.perf_counter() + WAIT
            while (left := end - time.perf_counter()) > 0:
                self.s.settimeout(left)
                try:
                    r, who = self.s.recvfrom(64)
                except OSError:
                    break
                if len(r) == 13 and r[0] == q[0] and r[10:13] == q[2:5]:      # else a late reply to an earlier message
                    if r[3] != 0xA5 or r[5]:
                        raise SystemExit(f"no J register there: ID {r[3]:02X}, status {r[5]}")
                    self.again += attempt
                    self.ms.append((time.perf_counter() - t0) * 1000)
                    return r[1] | r[2] << 8, r[6] | r[7] << 8, who
        raise SystemExit("no answer from the MiniZed")


def main():
    address = sys.argv[1] if len(sys.argv) > 1 else None
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 1000
    j, wrong = J(address), 0
    print("J found at", j.to[0])
    j.ms.clear()
    want = j.cycle(LOOK)[0]
    values = [1 << b for b in range(16)] + [0, 0xFFFF] + [random.randrange(65536) for _ in range(count - 18)]
    t0 = time.perf_counter()
    for target in values:
        for select, data in ((LJ1, target >> 8), (LJ2, target & 0xFF), (SEJ, 0xFF)):
            if select == LJ1:
                want = want & 0x00FF | data << 8
            if select == LJ2:
                want = want & 0xFF00 | data
            got, bus, _ = j.cycle(select, data, want ^ 0xFFFF)
            if got != want or bus != (want if select == SEJ else 0):
                wrong += 1
                print(f"WRONG: select {select:02X} data {data:02X}: J {got:04X}, address bus {bus:04X}, should be {want:04X}")
    ms = sorted(j.ms)
    print(f"{len(values)} GOTOs, {len(ms)} bus cycles in {time.perf_counter() - t0:.1f} s: {wrong} wrong, {j.again} sent again; "
          f"average {statistics.mean(ms):.1f} ms, worst {ms[-1]:.1f} ms")
    print("FAIL" if wrong else "PASS")
    return bool(wrong)


if __name__ == "__main__":
    sys.exit(main())
