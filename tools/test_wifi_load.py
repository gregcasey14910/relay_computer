"""Test wifi_load.py on this PC against the boards' real update code (common/wifi_update_core.h). Touches no board.

  python test_wifi_load.py <c++ compiler ...>      for example: python test_wifi_load.py C:/zig/zig.exe c++

Needs the programs: pio run -e cyd_wifi in Master, -e rc_reg_bc in RC_Reg."""
import contextlib, hashlib, hmac, io, socket, subprocess, sys, tarfile, tempfile, time
from pathlib import Path
import wifi_load as wl

OLD, HERE, bad = "0123456789abcdef", Path(__file__).parent, 0
real_sleep = time.sleep
wl.time.sleep = lambda s: real_sleep(min(s, 0.05))


def check(name, ok, more=""):
    global bad
    bad += not ok
    print("PASS " if ok else "FAIL ", name, more if not ok else "")


def tool(*args):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = wl.main(list(map(str, args)))
    return code, out.getvalue()


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def raw(port, text, body=b"", key=None, nonce=None, cut=False):
    """A client that does wrong things."""
    s = socket.create_connection(("127.0.0.1", port), 5)
    s.settimeout(15)
    f = s.makefile("rb")
    greeting = f.readline().decode().split()
    n = nonce or greeting[5]
    s.sendall(f"{hmac.new(key or wl.key(), f'{n} {text}'.encode(), hashlib.sha256).hexdigest()} {text}\n".encode())
    a = f.readline().decode().strip()
    if a.startswith("OK send"):
        s.sendall(body)
        if cut:
            s.shutdown(socket.SHUT_WR)
        a = f.readline().decode().strip()
    f.close(); s.close()
    return a


class Board:
    def __init__(self, exe, d, name, chip, running=0, starts=1, card=None):
        self.port, self.id, self.flash = free_port(), d / f"{name}{running}{starts}.id", d / f"{name}{running}{starts}.bin"
        self.id.write_text(OLD)
        self.p = subprocess.Popen([str(exe), name, str(self.port), str(chip), str(self.id), str(self.flash), str(running), str(starts)]
                                  + ([str(card.id)] if card else []))

    def reset(self):
        self.id.write_text(OLD)
        self.flash.unlink(missing_ok=True)


def test_memory_swap(d):
    """The UNO Q's change-over script in a make-believe home folder, with a make-believe arduino-app-cli."""
    sh = Path(r"C:/Program Files/Git/bin/bash.exe")
    sh = str(sh) if sh.exists() else "bash"
    files, base = wl.app_files()
    pack = io.BytesIO()
    with tarfile.open(fileobj=pack, mode="w") as t:
        for f in files:
            t.add(f, f.relative_to(base).as_posix())
    for starts in (1, 0):
        home = d / f"home{starts}"
        app = home / "ArduinoApps" / wl.APP
        (app / "python").mkdir(parents=True)
        (app / "sketch").mkdir()
        (app / ".cache").mkdir()
        old = {"app.yaml": "old", "python/main.py": "old", "python/gone.py": "old", "sketch/sketch.ino": "old", ".cache/keep": "keep"}
        for n, text in old.items():
            (app / n).write_text(text)
        # "start" works, or only for the old program
        cli = f'arduino-app-cli() {{ echo "$2" >> ~/calls; [ "$2" != start ] || [ {starts} = 1 ] || grep -q old ~/ArduinoApps/{wl.APP}/app.yaml; }}\n'
        r = subprocess.run([sh, "-c", f'export HOME="$(cygpath -u "$0" 2>/dev/null || echo "$0")"\n{cli}{wl.swap_script()}', str(home)],
                           input=pack.getvalue(), capture_output=True, timeout=60)
        now = {f.relative_to(app).as_posix(): f.read_bytes() for f in app.rglob("*") if f.is_file()}
        calls = (home / "calls").read_text().split() if (home / "calls").exists() else []
        if starts:
            want = {f.relative_to(base).as_posix(): f.read_bytes() for f in files} | {".cache/keep": b"keep"}
            check("memory: new files in place, old ones gone, started", r.returncode == 0 and now == want and calls == ["stop", "start"], (r, calls))
        else:
            want = {n: x.encode() for n, x in old.items()}
            check("memory: does not start -> old program put back and started", r.returncode == 3 and now == want and calls == ["stop", "start", "start"], (r, calls))


def main():
    cc = sys.argv[1:] or ["g++"]
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        d = Path(t)
        test_memory_swap(d)
        exe = d / "test_board.exe"
        subprocess.run([*cc, "-std=c++17", "-O1", "-o", str(exe), str(HERE / "test_wifi_load_board.cpp"), "-lws2_32"], check=True)
        cyd_p, m_p = wl.program("Master", "cyd_wifi", False), wl.program("RC_Reg", "rc_reg_bc", False)
        card, dead = Board(exe, d, "rc-bd46d4", 5), Board(exe, d, "rc-bd46d4", 5, starts=0)
        cyd, busy = Board(exe, d, "etc9000", 0, card=card), Board(exe, d, "etc9000", 0, running=1)
        revert = Board(exe, d, "etc9000", 0, starts=0, card=dead)
        real_sleep(0.7)
        H = ("--host", "127.0.0.1")
        try:
            c, o = tool("cyd", *H, "--port", cyd.port, "--check")
            check("CYD --check: key accepted, nothing loaded", c == 0 and "key accepted" in o and not cyd.flash.exists(), o)
            c, o = tool("cyd", *H, "--port", cyd.port)
            check("CYD: loaded, every byte the same, new program seen", c == 0 and cyd.flash.read_bytes() == cyd_p.data, o)
            c, o = tool("cyd", *H, "--port", busy.port)
            check("CYD: refused while a program runs", c == 1 and "stop it first" in o and not busy.flash.exists(), o)
            c, o = tool("cyd", *H, "--port", busy.port, "--running")
            check("CYD: --running loads all the same", c == 0 and busy.flash.read_bytes() == cyd_p.data, o)
            c, o = tool("cyd", *H, "--port", revert.port)
            check("CYD: a program that does not start is noticed", c == 1 and "the old one is back" in o, o)

            via = (*H, "--port", cyd.port, "--card", "127.0.0.1")
            c, o = tool("slot3", *via, "--card-port", card.port, "--check")
            check("slot 3 --check: nothing loaded", c == 0 and "nothing loaded" in o and not card.flash.exists(), o)
            c, o = tool("slot3", *via, "--card-port", card.port)
            check("slot 3: loaded, every byte the same, new program seen", c == 0 and card.flash.read_bytes() == m_p.data, o)
            c, o = tool("slot3", *H, "--port", revert.port, "--card", "127.0.0.1", "--card-port", dead.port)
            check("slot 3: a program that does not start is noticed", c == 1 and "the old one is back" in o, o)
            c, o = tool("slot1", *via, "--env", "rc_reg_bc", "--card-port", card.port)
            check("slot 1 is empty: refused", c == 1 and "no relay board in slot 1" in o, o)

            card.reset()
            b, load = m_p.data, f"LOAD 5 {len(m_p.data)} {m_p.sha}"
            for what, want, args in [
                ("wrong key", "wrong key", dict(text=load, body=b, key=b"guess")),
                ("answer to an older greeting", "wrong key", dict(text=load, body=b, nonce="0" * 32)),
                ("one byte damaged", "damaged", dict(text=load, body=b[:5000] + bytes([b[5000] ^ 1]) + b[5001:])),
                ("connection breaks off half way", "broke off", dict(text=load, body=b[:len(b) // 2], cut=True)),
                ("program for the CYD", "another chip", dict(text=f"LOAD 0 {len(cyd_p.data)} {cyd_p.sha}")),
                ("program for the CYD, chip number faked", "not a program", dict(text=f"LOAD 5 2048 {hashlib.sha256(cyd_p.data[:2048]).hexdigest()}", body=cyd_p.data[:2048])),
                ("too big", "too big", dict(text=f"LOAD 5 1310721 {m_p.sha}")),
                ("unknown command", "unknown", dict(text="ERASE")),
                ("CARD sent to a relay board", "not the CYD", dict(text="CARD 3"))]:
                a = raw(card.port, **args)
                check("refused: " + what, a.startswith("ERR") and want in a and not card.flash.exists(), a)
            s = socket.create_connection(("127.0.0.1", card.port)); s.sendall(b"x" * 5000 + b"\n"); s.close()
            c, o = tool("slot3", *via, "--card-port", card.port)
            check("a good load still works after all that", c == 0 and card.flash.read_bytes() == b, o)
        finally:
            for x in (card, dead, cyd, busy, revert):
                x.p.kill()
                x.p.wait()
    print("\nall passed" if not bad else f"\n{bad} FAILED")
    return bad


if __name__ == "__main__":
    sys.exit(main())
