"""The link and the window against a simulated CYD."""
import sys
import time
import tkinter as tk
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rcctrl import gui  # noqa: E402
from rcctrl.basic import compile_basic  # noqa: E402
from rcctrl.fakecyd import FakeCyd  # noqa: E402
from rcctrl.screen import Drawing, Screen, rgb  # noqa: E402
from rcctrl.link import Link, LinkError, frame, mem_sum, unframe  # noqa: E402


class Noisy(FakeCyd):
    """Loses every third command and damages every fourth."""
    n = 0

    def write(self, data):
        self.n += 1
        if self.n % 3 == 0:
            return
        super().write(data.replace(b",", b";", 1) if self.n % 4 == 0 else data)


def test_frame():
    assert unframe(frame("1,H").strip()) == "1,H"
    assert unframe("@1,\xf4H*00") is None             # damaged by noise or the wrong speed
    assert unframe("@1,H*00") is None and unframe("hello") is None and unframe("") is None


@pytest.mark.parametrize("device", [FakeCyd, Noisy])
def test_download(device):
    dev = device()
    link = Link("fake", dev)
    link.mem_size = 0
    real = link.command
    link.command = lambda *a, **k: real(*a, **(k | {"timeout": 0.1, "tries": 8}))
    link.hello()
    image = compile_basic((ROOT / "programs/squares.bas").read_text()).program.image()
    link.download(image)
    assert bytes(dev.sim.mem[:len(image)]) == image and mem_sum(dev.sim.mem) == int(link.command("C"), 16)
    assert link.read(5, 70) == image[5:75] and len(link.read(4090, 6)) == 6
    before = dev.sim.steps
    link.command("I")
    assert dev.sim.steps == before + 1               # repeated on the line, carried out once
    link.command("G")
    with pytest.raises(LinkError):
        link.download(bytes(5000))
    link.close()


@pytest.fixture(scope="module")
def app():
    root = tk.Tk()
    a = gui.App(root)
    a.port.set(gui.SIMULATOR)
    a.speed.set("MAX")
    a.connect()
    yield a
    a.saved = a.source()
    a.quit()


def wait(app, condition, seconds=20):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        app.root.update()
        if condition():
            return
        time.sleep(0.005)
    raise AssertionError(f"timeout: {app.mode['text']} / {app.status.get()}")


def shown(app):
    return app.console.get("1.0", "end-1c")


def test_gui_run_and_input(app):
    app._set_source('10 INPUT "N"; N\n20 PRINT N * N\n30 END', None)
    app.run()
    for n, want in ((-7, 49), (100, 10000)):
        wait(app, lambda: app.asking)
        app.reply.insert(0, str(n))
        app.answer_input()
        wait(app, lambda: app.mode["text"] == "Program ended")
        assert shown(app) == f"N? {n}\n{want}\n"
        wait(app, lambda: app.vars.get("1.0", "end").split()[:2] == ["N", str(n)])
        app.reset()
        wait(app, lambda: app.snap.regs["PC"] == 0)
        app.go()


def test_gui_step_line(app):
    app.stop()
    assert app.speed.get() == "MAX"
    app._set_source("10 FOR I = 1 TO 2\n20 GOSUB 50\n30 NEXT I\n40 END\n50 PRINT I\n60 RETURN", None)
    app.step_line()
    wait(app, lambda: app.loaded and app.snap.regs["PC"] == 0)
    seen = []
    for _ in range(14):
        n = app.snap.instructions
        app.step_line()
        wait(app, lambda: app.snap.instructions != n and app.snap.mode == "H")
        seen.append(app.now["text"][:12].replace("line ", "").strip())
    assert seen == "10 20 50 60 30 10 20 50 60 30 10 40".split() + ["", ""]
    assert shown(app).startswith("1\n2\n")


def here(app):
    """The BASIC line under the bar, and whether it is on the screen."""
    at = app.editor.tag_ranges("here")
    return (int(app.editor.get(at[0], f"{at[0]} lineend").split()[0]), bool(app.editor.bbox(at[0]))) if at else None


def test_gui_bar_follows_basic(app):
    app.stop()
    rest = "".join(f"{n} REM\n" for n in range(100, 300))
    app._set_source(f'10 A = 123\n{rest}300 PRINT "HELLO"\n310 PRINT A * A\n320 PRINT "BYE"\n330 END', None)
    app.step_line()
    wait(app, lambda: app.loaded and app.snap.regs["PC"] == 0)
    app.hands_off = 0.0
    seen, inside = [], 0
    symbols, end = app.compiled.program.symbols, app.compiled.code_end
    while app.mode["text"] != "Program ended":
        n = app.snap.instructions
        app.step()
        wait(app, lambda: app.snap.instructions != n and app.snap.mode == "H")
        now = here(app)
        inside += now is not None and app.snap.regs["PC"] >= end
        if now and now[0] >= 300:
            assert now[1], f"line {now[0]} is not on the screen"
            if seen[-1:] != [now[0]]:
                seen.append(now[0])
    assert seen == [300, 310, 320, 330] and inside > 100 and symbols["PRNUM"] >= end
    app.editor.see("1.0")                            # the user looks elsewhere: leave the pane there
    app.editor.event_generate("<Button-1>", x=5, y=5)
    app._mark(None, 330)
    app.root.update()
    assert here(app) == (330, False)
    app.hands_off = 0.0
    app._mark(None, 320)
    assert here(app) == (320, True)


def test_gui_shows_every_instruction_below_max(app):
    app.stop()
    app._set_source("10 FOR I = 1 TO 3\n20 A = I + 1\n30 PRINT A;\n40 NEXT I\n50 END", None)
    app.speed.set("FAST")
    app.do(lambda link: link.command("F", "0"))
    seen, counts, behind, show = [], [], [], app._show

    def spy(s):
        show(s)
        counts.append(s.instructions)
        behind.append(len(app.waiting))
        if (line := here(app)) and seen[-1:] != [line[0]]:
            seen.append(line[0])
    app._show = spy
    try:
        app.run()
        wait(app, lambda: app.loaded and app.mode["text"] == "Running")
        first = len(counts)
        wait(app, lambda: app.mode["text"] == "Program ended", 40)
    finally:
        app._show = show
        app.speed.set("MAX")
        app.do(lambda link: link.command("F", "4"))
    ran = counts[first:]
    skipped = [(a, b) for a, b in zip(ran, ran[1:]) if b - a > 1]
    assert not skipped and len(ran) > 100, max(behind)
    assert seen[seen.index(10):] == [10, 20, 30, 40] * 3 + [10, 50]      # one old snapshot may come first


def test_gui_no_relay_power(app):
    dev = app.link.dev
    dev.power = False
    press(app, 8)
    wait(app, lambda: "NO POWER" in app.alarm["text"])
    assert app.alarm.winfo_ismapped() and not dev.relay
    dev.power = True
    press(app, 8)
    wait(app, lambda: not app.alarm.winfo_ismapped())
    assert dev.relay
    press(app, 8)


class Forgetful(FakeCyd):
    """Hears and speaks at one speed only. forget() = the PC was silent too long, or it was restarted."""
    def __init__(self):
        super().__init__()
        self.mine, self.quiet, self.faster = 115200, False, False

    def write(self, data):
        if self.quiet or self.baudrate != self.mine:
            return
        super().write(data)
        self.faster = b",U," in data

    def read(self, size=1):
        data, mine = super().read(size), self.mine
        if self.faster and b"@R" in data:           # the answer still goes out at the old speed
            self.mine, self.faster = 460800, False
        return b"" if self.quiet else data if self.baudrate == mine else b"\x80" * (len(data) > 0)

    def forget(self):
        self.mine, self.live, self.last_seq = 115200, False, ""


@pytest.mark.parametrize("speed", ["drops to the first speed", "only busy"])
def test_link_recovers(speed):
    dev = Forgetful()
    link = Link("fake", dev)
    link.hello()
    assert dev.baudrate == dev.mine == 460800
    if speed == "only busy":
        dev.quiet = True
        time.sleep(9)
        dev.quiet = False
    else:
        dev.forget()
    kinds, end = [], time.monotonic() + 15
    while "back" not in kinds and time.monotonic() < end:
        time.sleep(0.05)
        while not link.events.empty():
            kinds.append(link.events.get()[0])
    assert "silent" in kinds and kinds[-1] in ("back", "snap")
    assert dev.baudrate == dev.mine == 460800 and link.command("P") == ""
    link.close()


def test_gui_error_is_marked(app):
    app._set_source("10 A = 1\n20 FOO", None)
    assert not app.build()
    assert "line 20" in app.status.get() and app.editor.tag_ranges("error")


def press(app, n, seconds=0.0):
    app.panel._down(n - 1)
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        app.root.update()
        time.sleep(0.01)
    app.panel._up()


def test_gui_panel(app):
    app._set_source("10 A = A + 1\n20 GOTO 10", None)
    app.run()
    wait(app, lambda: app.loaded and app.snap.leds & 0x10)
    cap = lambda n: app.panel.itemcget(app.panel.caps[n - 1], "fill")
    for n, led in ((1, 0x80), (2, 0x40), (8, 0x01), (5, 0x08)):
        dark = cap(n)
        press(app, n)
        wait(app, lambda: app.snap.leds & led)
        assert cap(n) != dark
    assert not app.snap.leds & 0x10                   # step mode: stopped
    n = app.snap.instructions
    press(app, 6)
    wait(app, lambda: app.snap.instructions == n + 1)
    press(app, 3)                                     # a short press does nothing
    assert app.snap.regs["PC"] != 0
    press(app, 3, 1.3)
    wait(app, lambda: app.snap.regs["PC"] == 0)
    press(app, 7)
    wait(app, lambda: app.snap.mode == "T" and not app.snap.leds & 2)
    press(app, 7)
    wait(app, lambda: app.snap.leds & 2)
    press(app, 4)
    wait(app, lambda: app.snap.mode == "G" and cap(4) == "#00c040")


def test_screen_tiles():
    """Packed and unpacked, a picture is the same; small changes are small messages."""
    d, s = Drawing(), Screen()
    d.text(3, 5, "Hello", 0xFFE0, 2)
    for i in range(16):
        d.rect(100 + i, 100, 1, 40, i * 4000)
    d.rect(200, 300, 40, 20, 0xF800)
    messages = d.changes()
    assert max(map(len, messages)) <= 114
    for m in messages:
        s.tiles(m)
    want = b"".join(rgb(c) for row in d.px for c in row)
    assert bytes(s.pixels) == want and d.changes() == []
    d.rect(0, 0, 1, 1, 0xFFFF)
    assert len(b"".join(d.changes())) < 60
    with pytest.raises((ValueError, IndexError)):
        s.tiles(b"\xff\xff\x00\x01\x00\x00")


def test_gui_picture(app):
    app._set_source("10 REM", None)
    app.stop()
    same = lambda: bytes(app.panel.picture.pixels) == b"".join(rgb(c) for r in app.link.dev.picture.px for c in r)
    wait(app, lambda: any(app.panel.picture.pixels) and same())
    app.panel.picture.pixels[:] = bytes(len(app.panel.picture.pixels))
    app.link.events.put(("torn", None))                # a damaged message: asked for again
    wait(app, lambda: any(app.panel.picture.pixels) and same())
