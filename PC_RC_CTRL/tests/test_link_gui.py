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
