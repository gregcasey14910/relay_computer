"""The whole CYD unit, drawn as on slide D8.2: its display with the live picture, and its lit buttons.

A mouse press is a button held down until it is let go, so RESET needs 1 s and STEP can be held.
"""

from __future__ import annotations

import tkinter as tk

from PIL import Image, ImageTk

from . import screen

NAMES = ["CONFIG", "DETAIL", "RESET", "GO/STOP", "RUN/ST", "STEP", "RC/TT", "RELAY"]
COLORS = ["#1f6bff", "#1f6bff", "#ffffff", "#00c040", "#ffb000", "#ffb000", "#ffffff", "#ff0000"]
DARK = ["#14264d", "#14264d", "#55585c", "#0b3a1b", "#4d380a", "#4d380a", "#55585c", "#4d0d0d"]
TIPS = ["CONFIG: the nine boards on the CYD's screen", "DETAIL: the current instruction on the CYD's screen",
        "RESET: hold for 1 second", "GO/STOP: run or halt",
        "RUN/ST: run mode or step mode (lit in step mode)",
        "STEP: one instruction; held: state by state; while running: changes the speed",
        "RC/TT: relay computer (lit) or Time and Temp", "RELAY: registers in the relays (lit), or emulated"]


class Panel(tk.Canvas):
    def __init__(self, parent: tk.Misc, send, tip, scale: float = 1.5) -> None:
        """send(mask) = the buttons held down, button 1 = bit 0; tip(text) explains one."""
        self.size = (round(screen.W * scale), round(screen.H * scale))
        u = scale / 1.5                                    # everything below is for a scale of 1.5

        def p(v: float) -> int:
            return round(v * u)
        width, height = self.size[0] + p(60), self.size[1] + p(284)
        super().__init__(parent, width=width, height=height, background="#2c5f2d", highlightthickness=1,
                         highlightbackground="#1a3a1a")
        self.send = send
        self.held = 0
        self.timer = None
        self.connected = False
        self.picture = screen.Screen()
        self.changed = True
        mid = width // 2

        # the CYD: yellow board, black glass, a hole in each corner
        x0, y0, x1, y1 = p(10), p(10), width - p(10), self.size[1] + p(66)
        self.create_rectangle(x0, y0, x1, y1, fill="#ffd700", outline="#b8860b", width=2)
        for x in (x0 + p(9), x1 - p(9)):
            for y in (y0 + p(11), y1 - p(11)):
                self.create_oval(x - p(5), y - p(5), x + p(5), y + p(5), fill="#f4f4f4", outline="#555555")
        self.create_rectangle(x0 + p(12), y0 + p(20), x1 - p(12), y1 - p(20), fill="#000000", outline="#222222")
        self.image = ImageTk.PhotoImage(Image.new("RGB", self.size), master=self)
        self.create_image(mid, (y0 + y1) // 2, image=self.image)
        self.note = self.create_text(mid, (y0 + y1) // 2, fill="#77797d", font=("Segoe UI", 12), justify="center")

        top = y1 + p(8)                                    # the ninth light: power
        self.power = self.create_oval(p(44), top + p(2), p(56), top + p(14))
        self.create_text(p(64), top + p(8), anchor="w", text="Echo Tribute Computer", fill="#ffffff", font=("Segoe UI", 9))
        size, pitch, left = p(66), p(84), mid - p(159)
        self.caps: list[int] = []
        self.frames: list[int] = []
        for i in range(8):
            x, y = left + i % 4 * pitch, top + p(22) + i // 4 * p(74)
            tag = f"b{i}"
            self.frames.append(self.create_rectangle(x, y, x + size, y + size, fill="#0a0a0a",
                                                     outline="#333333", width=2, tags=tag))
            self.caps.append(self.create_oval(x + p(9), y + p(9), x + size - p(9), y + size - p(9), width=2, tags=tag))
            self.tag_bind(tag, "<ButtonPress-1>", lambda e, n=i: self._down(n))
            self.tag_bind(tag, "<Enter>", lambda e, n=i: (self.configure(cursor="hand2"), tip(TIPS[n])))
            self.tag_bind(tag, "<Leave>", lambda e: self.configure(cursor=""))
        self.bind("<ButtonRelease-1>", lambda e: self._up())
        self.bind("<Unmap>", lambda e: self._up())
        tape = top + p(174)                                # the white label tape
        self.create_rectangle(left - p(24), tape, left + 4 * pitch + p(6), tape + p(34), fill="#ffffff", outline="#999999")
        for i, name in enumerate(NAMES):
            self.create_text(left + i % 4 * pitch, tape + p(9) + i // 4 * p(16), anchor="w", text=name,
                             fill="#000000", font=("Segoe UI", 9, "bold"))
        self.show(None)
        self.draw()

    def _down(self, n: int) -> None:
        if self.connected:
            self.held = 1 << n
            self._repeat()

    def _repeat(self) -> None:                # the CYD lets go of a button it no longer hears about
        self.send(self.held)
        self.timer = self.after(700, self._repeat)

    def _up(self) -> None:
        if self.timer:
            self.after_cancel(self.timer)
            self.timer = None
            self.held = 0
            self.send(0)

    def tiles(self, data: bytes) -> None:
        self.picture.tiles(data)
        self.changed = True

    def draw(self) -> None:
        """Show the picture if it changed; call often."""
        if self.changed:
            self.changed = False
            im = Image.frombytes("RGB", (screen.W, screen.H), bytes(self.picture.pixels))
            self.image.paste(im.resize(self.size, Image.Resampling.BICUBIC))

    def show(self, snap) -> None:
        """Lights and pressed buttons as the CYD reports them; None = not connected."""
        if bool(snap) != self.connected or not snap:
            self.itemconfigure(self.note, text="" if snap else "Not connected")
        self.connected = snap is not None
        if not snap:
            self._up()
            self.picture = screen.Screen()
            self.changed = True
        for i in range(8):
            on = bool(snap and snap.leds >> (7 - i) & 1)
            down = bool(snap and snap.buttons >> i & 1)
            self.itemconfigure(self.caps[i], fill=COLORS[i] if on else DARK[i],
                               outline="#ffffff" if on else "#26282b")
            self.itemconfigure(self.frames[i], outline="#ffe680" if down else "#333333", width=4 if down else 2)
        self.itemconfigure(self.power, fill="#ff0000" if snap else "#4d0d0d", outline="#a00000")
