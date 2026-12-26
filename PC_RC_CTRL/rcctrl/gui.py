"""The PC_RC_CTRL window: BASIC source, machine code, registers, signals, console."""

from __future__ import annotations

import queue
import threading
import time
import tkinter as tk
from pathlib import Path
from tkinter import filedialog, messagebox, ttk

from .asm import AsmError, disassemble, length
from .basic import BasicError, Compiled, build
from .fakecyd import FakeCyd
from .link import Link, LinkError, Snapshot, ports
from .panel import Panel

SIMULATOR = "Simulator (no CYD)"
SPEEDS = ["FAST", "10 Hz", "2 Hz", "1 Hz", "MAX"]
MAX = 4
PROGRAMS = Path(__file__).resolve().parents[1] / "programs"
TYPES = [("Relay computer programs", "*.bas *.asm"), ("BASIC", "*.bas"), ("Assembly", "*.asm")]
MONO = ("Consolas", 11)
BG, PANEL, FG, DIM = "#1e1f22", "#2b2d31", "#e6e6e6", "#8a8d93"
LIT, SELECT, LOAD, HERE = "#ffb000", "#3fc7e8", "#ffd84a", "#5a4300"
BEHIND = 40                                          # so many snapshots waiting: skip to the newest
HANDS_OFF = 5.0                                      # s without following after a key or click in the editor
TINTS = ("#26282c", "#2d3540")                       # BASIC lines, alternating, in both panes
GROUPS = [
    ("Registers", "RLA RSA RLB RSB RLC RSC RLD RSD"),
    ("M, X, Y", "LM1 SM1 LM2 SM2 SEM LDX SEX LDY SEY LXY SXY"),
    ("J, PC, IR", "LJ1 LJ2 SEJ LPC SPC LIN LIC SIC I2B"),
    ("Memory", "MER MEW"),
    ("ALU", "IALU CL ADD INC AND ORR XOR NOT SHL"),
    ("Length", "AT08 AT10 AT12 AT14"),
]
HELP = """\
Run (F5)       build, download, reset and GO
Build (F7)     only check and translate the program
GO / STOP      F8      Step instruction  F10
Step line      F9      Reset             (the program stays in memory)

BASIC:  LET  PRINT  INPUT  IF..THEN  GOTO  GOSUB  RETURN  FOR..TO..STEP  NEXT
        PAUSE (press GO)  STOP  END  REM        several statements: a colon
Numbers are whole, -32768 to 32767. Variables: A to Z, A0 to Z9.
SW is the value of the 16 front panel switches.
PEEK(address)   POKE address, value   $FF10 = hexadecimal   ASM "ldi a,5", "str a"

The CYD at the right shows what the real one shows. Its buttons work in both places. Hold RESET for 1 second; hold STEP to go state by state.

INPUT stops the computer. Type the number under the console and press Enter.

A .asm file is relay computer assembly, with the names of the CYD's DETAIL screen.

The program is in RAM: after a power cycle or RESET button on the CYD board,
press Run again. Nothing else can use the serial port while this is connected.
"""


class App:
    def __init__(self, root: tk.Tk, path: str | None = None) -> None:
        self.root = root
        self.link: Link | None = None
        self.compiled: Compiled | None = None
        self.built_from: str | None = None
        self.loaded = False                  # self.compiled is in the computer
        self.path: Path | None = None
        self.saved = ""
        self.snap: Snapshot | None = None
        self.waiting: list[Snapshot] = []    # below MAX speed they are shown one by one
        self.painted: dict[tk.Label, dict] = {}
        self.at = (-1, 0)                    # instruction count and address of the last fetch seen
        self.count_before = None             # the instruction count when the CYD stopped answering
        self.repaint_at = 0.0                # ask the CYD for its whole picture again at this time
        self.jobs: queue.Queue = queue.Queue()
        self.results: queue.Queue = queue.Queue()
        self.busy = False
        self.asking = False                  # halted at an INPUT
        self.line_step = False
        self.var_seen: int | None = None
        self.var_reading = False
        self.var_at = 0.0
        self.rows: dict[int, int] = {}       # address -> row of the code pane
        self.shown_here = (None, None)
        self.hands_off = 0.0                 # the user is in the editor: do not scroll it until then
        threading.Thread(target=self._worker, daemon=True).start()
        self._build_window()
        self.open(Path(path) if path else PROGRAMS / "squares.bas")
        root.protocol("WM_DELETE_WINDOW", self.quit)
        self._tick()

    # --- window -------------------------------------------------------------------
    def _build_window(self) -> None:
        root = self.root
        big = root.winfo_screenheight() >= 1000 and root.winfo_screenwidth() >= 1700
        self.scale = 1.5 if big else 1.0
        root.geometry("1800x900+20+20" if big else "1500x800+0+0")
        root.minsize(1200, 720)
        root.configure(background=BG)
        style = ttk.Style(root)
        style.theme_use("clam")
        style.configure(".", background=BG, foreground=FG, fieldbackground=PANEL, bordercolor="#44474d")
        style.configure("TButton", background=PANEL, padding=(9, 4))
        style.map("TButton", background=[("active", "#3a3d43")], foreground=[("disabled", "#666")])
        style.configure("Run.TButton", background="#2e6b3a")
        style.map("Run.TButton", background=[("disabled", PANEL), ("active", "#3a8549")])
        style.map("TCombobox", fieldbackground=[("readonly", PANEL)], foreground=[("readonly", FG)])

        menu = tk.Menu(root)
        file = tk.Menu(menu, tearoff=False)
        for text, key, cmd in (("New", "", self.new), ("Open...", "Ctrl+O", self.ask_open),
                               ("Save", "Ctrl+S", self.save), ("Save as...", "", self.save_as),
                               ("Save generated assembly...", "", self.save_asm), ("Exit", "", self.quit)):
            file.add_command(label=text, accelerator=key, command=cmd)
        menu.add_cascade(label="File", menu=file)
        menu.add_command(label="Help", command=lambda: messagebox.showinfo("PC_RC_CTRL", HELP))
        root.configure(menu=menu)

        bar = ttk.Frame(root, padding=6)
        bar.pack(fill="x")
        self.port = tk.StringVar()
        self.port_box = ttk.Combobox(bar, textvariable=self.port, width=26, state="readonly",
                                     postcommand=self.list_ports)
        self.port_box.pack(side="left")
        self.list_ports()
        self.connect_btn = ttk.Button(bar, text="Connect", command=self.toggle_connect)
        self.connect_btn.pack(side="left", padx=(4, 16))
        self.buttons: dict[str, ttk.Button] = {}
        for name, cmd in (("Build", self.build), ("Run", self.run), ("GO", self.go), ("STOP", self.stop),
                          ("Step line", self.step_line), ("Step instruction", self.step),
                          ("Step state", self.step_state), ("Reset", self.reset)):
            b = ttk.Button(bar, text=name, command=cmd, style="Run.TButton" if name == "Run" else "TButton")
            b.pack(side="left", padx=2)
            self.buttons[name] = b
        ttk.Label(bar, text="Speed").pack(side="left", padx=(16, 4))
        self.speed = tk.StringVar(value="FAST")
        box = ttk.Combobox(bar, textvariable=self.speed, values=SPEEDS, width=7, state="readonly")
        box.pack(side="left")
        box.bind("<<ComboboxSelected>>", lambda e: self.do(
            lambda link, n=SPEEDS.index(self.speed.get()): link.command("F", str(n))))
        ttk.Label(bar, text="Switches").pack(side="left", padx=(16, 4))
        self.switches = tk.StringVar(value="0000")
        entry = tk.Entry(bar, textvariable=self.switches, width=6, font=MONO, background=PANEL,
                         foreground=FG, insertbackground=FG)
        entry.pack(side="left")
        entry.bind("<Return>", lambda e: self.set_switches())

        self.status = tk.StringVar(value="Choose a port and Connect.")
        tk.Label(root, textvariable=self.status, anchor="w", background="#131416", foreground=FG,
                 font=("Segoe UI", 10), padx=8, pady=4).pack(side="bottom", fill="x")

        self.alarm = tk.Label(root, anchor="w", background="#b3261e", foreground="#ffffff",
                              font=("Segoe UI", 14, "bold"), padx=8, pady=6)      # shown by _set_alarm

        body = tk.PanedWindow(root, orient="horizontal", background=BG, sashwidth=6, borderwidth=0)
        body.pack(fill="both", expand=True, padx=6, pady=(0, 6))
        self.body = body
        left = tk.PanedWindow(body, orient="vertical", background=BG, sashwidth=6, borderwidth=0)
        body.add(left, width=560, stretch="always")
        self.source_title = tk.StringVar()
        self.editor = self._text(left, self.source_title, 440, undo=True)
        self.console = self._text(left, tk.StringVar(value="Console"), 220)
        self.console.configure(state="disabled", foreground="#9be59b", tabs=("90p", "180p", "270p"))
        ask = ttk.Frame(self.console.master)
        ask.pack(side="bottom", fill="x", before=self.console.master.winfo_children()[0])
        self.ask_label = ttk.Label(ask, text="INPUT")
        self.ask_label.pack(side="left", padx=4)
        self.reply = tk.Entry(ask, font=MONO, background=PANEL, foreground=FG, insertbackground=FG,
                              disabledbackground=BG, state="disabled")
        self.reply.pack(side="left", fill="x", expand=True)
        self.reply.bind("<Return>", lambda e: self.answer_input())
        ttk.Button(ask, text="Clear console", command=self.clear_console).pack(side="right", padx=2)

        self.code_title = tk.StringVar(value="Machine code")
        self.code = self._text(body, self.code_title, 380)
        self.code.configure(state="disabled")
        side = tk.Frame(body, background=BG)
        body.add(side, width=400, stretch="never")
        self._build_side(side)
        unit = tk.Frame(body, background=BG)
        self.panel = Panel(unit, self.panel_buttons, self.status.set, self.scale)
        self.panel.pack(anchor="n")
        body.add(unit, width=self.panel.winfo_reqwidth() + 4, stretch="never")
        for pane in (self.editor, self.code):
            for i, tint in enumerate(TINTS):
                pane.tag_configure(f"tint{i}", background=tint)
            pane.tag_configure("dim", foreground=DIM)
            pane.tag_configure("error", background="#7a2323")
            pane.tag_configure("here", background=HERE, foreground="#ffffff")
            pane.tag_raise("sel")

        for key, cmd in (("<F5>", self.run), ("<F7>", self.build), ("<F9>", self.step_line),
                         ("<F10>", self.step), ("<Control-s>", self.save), ("<Control-o>", self.ask_open)):
            root.bind(key, lambda e, c=cmd: (c(), "break")[1])
        root.bind("<F8>", lambda e: self.stop() if self.snap and self.snap.mode == "G" else self.go())
        self.editor.bind("<<Modified>>", self._edited)
        for widget in self.editor.master.winfo_children():        # the text and its scroll bar
            for event in ("<Key>", "<Button>", "<B1-Motion>", "<MouseWheel>"):
                widget.bind(event, self._touched, add="+")

    def _text(self, parent: tk.PanedWindow, title: tk.StringVar, size: int, undo: bool = False) -> tk.Text:
        frame = tk.Frame(parent, background=BG)
        text = tk.Text(frame, font=MONO, background=PANEL, foreground=FG, insertbackground=FG, wrap="none",
                       undo=undo, borderwidth=0, padx=6, pady=4, width=20, height=5)
        label = tk.Label(frame, textvariable=title, anchor="w", background=BG, foreground=DIM,
                         font=("Segoe UI", 10))
        label.pack(side="top", fill="x")
        scroll = ttk.Scrollbar(frame, command=text.yview)
        scroll.pack(side="right", fill="y")
        text.configure(yscrollcommand=scroll.set)
        text.pack(side="left", fill="both", expand=True)
        parent.add(frame, stretch="always", **{"width" if parent.cget("orient") == "horizontal" else "height": size})
        return text

    def _build_side(self, side: tk.Frame) -> None:
        def label(parent, text="", **kw):
            kw = {"background": BG, "foreground": FG, "font": MONO, "anchor": "w"} | kw
            return tk.Label(parent, text=text, **kw)

        def heading(text):
            label(side, text, foreground=DIM, font=("Segoe UI", 10)).pack(fill="x", pady=(6, 0))
        self.mode = label(side, "Not connected", font=("Segoe UI", 13, "bold"))
        self.mode.pack(fill="x")
        self.now = label(side, "", foreground=DIM)
        self.now.pack(fill="x")
        heading("Registers")
        grid = tk.Frame(side, background=BG)
        grid.pack(fill="x")
        self.reg: dict[str, tk.Label] = {}
        for i, name in enumerate(["A", "B", "C", "D", "M", "XY", "J", "PC", "INST", "INCR", "ADDR", "DATA"]):
            r, c = i % 4, i // 4 * 2
            label(grid, {"ADDR": "Addr bus", "DATA": "Data bus"}.get(name, name), foreground=DIM).grid(
                row=r, column=c, sticky="w", padx=(0 if c == 0 else 14, 6))
            self.reg[name] = label(grid, "--", font=("Consolas", 14, "bold"))
            self.reg[name].grid(row=r, column=c + 1, sticky="w")
        flags = tk.Frame(side, background=BG)
        flags.pack(fill="x", pady=(4, 0))
        self.flag: dict[int, tk.Label] = {}
        for bit, name in ((4, "Zero"), (2, "Carry"), (1, "Sign")):
            self.flag[bit] = label(flags, f" {name} ", background=PANEL, foreground=DIM)
            self.flag[bit].pack(side="left", padx=(0, 4))
        self.state = label(flags, "", foreground=DIM)
        self.state.pack(side="left", padx=10)
        heading("Control signals     blue = select (drives a bus), yellow = load")
        self.lamp: dict[str, tk.Label] = {}
        lamps = tk.Frame(side, background=BG)
        lamps.pack(fill="x")
        row = 0
        for group, names in GROUPS:
            label(lamps, group, foreground=DIM, font=("Segoe UI", 9)).grid(row=row, column=0, sticky="w")
            for i, name in enumerate(names.split()):
                if i and i % 7 == 0:
                    row += 1
                self.lamp[name] = label(lamps, name, background=PANEL, foreground="#6d7076",
                                        font=("Consolas", 9), width=5, anchor="center")
                self.lamp[name].grid(row=row, column=1 + i % 7, padx=1, pady=1)
            row += 1
        heading("Variables")
        self.vars = tk.Text(side, font=MONO, background=PANEL, foreground=FG, borderwidth=0, height=6,
                            width=20, padx=6, pady=4, state="disabled", tabs=("50p", "120p"))
        self.vars.pack(fill="both", expand=True)

    # --- files ---------------------------------------------------------------------
    def source(self) -> str:
        return self.editor.get("1.0", "end-1c")

    def is_basic(self) -> bool:
        return self.path is None or self.path.suffix.lower() != ".asm"

    def _title(self) -> None:
        name = self.path.name if self.path else "new program"
        star = " *" if self.source() != self.saved else ""
        self.root.title(f"{name}{star} - PC_RC_CTRL")
        self.source_title.set(f"{'BASIC' if self.is_basic() else 'Assembly'}:  {name}{star}")

    def _touched(self, event) -> None:
        if event.keysym not in ("F5", "F7", "F8", "F9", "F10"):
            self.hands_off = time.monotonic() + HANDS_OFF

    def _edited(self, _=None) -> None:
        self.editor.edit_modified(False)
        self.editor.tag_remove("error", "1.0", "end")
        self._title()

    def may_drop(self) -> bool:
        if self.source() == self.saved:
            return True
        answer = messagebox.askyesnocancel("PC_RC_CTRL", "Save the changes to this program first?")
        return False if answer is None else self.save() if answer else True

    def _set_source(self, text: str, path: Path | None) -> None:
        self.path, self.saved = path, text
        self.editor.delete("1.0", "end")
        self.editor.insert("1.0", text)
        self.editor.edit_reset()
        self.compiled, self.built_from, self.loaded = None, None, False
        self._show_code()
        self._title()

    def new(self) -> None:
        if self.may_drop():
            self._set_source("", None)

    def ask_open(self) -> None:
        name = filedialog.askopenfilename(initialdir=self.path.parent if self.path else PROGRAMS, filetypes=TYPES)
        if name and self.may_drop():
            self.open(Path(name))

    def open(self, path: Path) -> None:
        try:
            self._set_source(path.read_text(encoding="utf-8").rstrip("\n"), path)
        except (OSError, UnicodeDecodeError) as exc:
            messagebox.showerror("PC_RC_CTRL", str(exc))

    def save(self) -> bool:
        if self.path is None:
            return self.save_as()
        text = self.source()
        try:
            self.path.write_text(text + "\n", encoding="utf-8")
        except OSError as exc:
            messagebox.showerror("PC_RC_CTRL", str(exc))
            return False
        self.saved = text
        self._title()
        return True

    def save_as(self) -> bool:
        name = filedialog.asksaveasfilename(initialdir=self.path.parent if self.path else PROGRAMS,
                                            defaultextension=".bas", filetypes=TYPES)
        if not name:
            return False
        self.path = Path(name)
        return self.save()

    def save_asm(self) -> None:
        if not self.build():
            return
        name = filedialog.asksaveasfilename(initialdir=PROGRAMS, defaultextension=".asm", filetypes=TYPES[2:])
        if name:
            Path(name).write_text(self.compiled.source, encoding="utf-8")

    def quit(self) -> None:
        if self.may_drop():
            if self.link:
                self.link.close()
            self.root.destroy()

    # --- building --------------------------------------------------------------------
    def build(self) -> bool:
        text = self.source()
        self.editor.tag_remove("error", "1.0", "end")
        if self.compiled and self.built_from == text:
            return True
        try:
            compiled = build(text, self.is_basic())
        except (BasicError, AsmError) as exc:
            self.status.set(f"Not built: {exc}")
            rows = text.splitlines()
            if isinstance(exc, AsmError):
                row = exc.line_no
            else:
                row = next((i for i, r in enumerate(rows, 1) if exc.line and r.split()[:1]
                            and r.strip().startswith(exc.line)), 0)
            if row:
                self.editor.tag_add("error", f"{row}.0", f"{row}.end+1c")
                self.editor.see(f"{row}.0")
            return False
        self.compiled, self.built_from, self.loaded = compiled, text, False
        self._show_code()
        self.status.set(f"Built: {compiled.program.end} bytes.")
        return True

    def _show_code(self) -> None:
        """The machine code, each BASIC line in the tint it has in the editor."""
        code, c = self.code, self.compiled
        code.configure(state="normal")
        code.delete("1.0", "end")
        self.rows, self.shown_here = {}, (None, None)
        for i in range(2):
            self.editor.tag_remove(f"tint{i}", "1.0", "end")
        self.code_title.set("Machine code" + (f":  {c.program.end} bytes" if c else ""))
        if c:
            self.tint = {n: i % 2 for i, n in enumerate(sorted(c.line_addresses))}
            for n, i in self.tint.items():
                row = self._editor_row(n)
                if row:
                    self.editor.tag_add(f"tint{i}", f"{row}.0", f"{row}.end+1c")
            data, names = c.program.data, {}
            for name, a in c.program.symbols.items():
                if name not in ("VARS", "VEND") and not name.startswith("K_"):
                    names.setdefault(a, name)
            starts = {a: n for n, a in c.line_addresses.items()}
            row, a = 1, 0
            while a < c.program.end:
                line = c.line_at(a)
                tag = f"tint{self.tint[line]}" if line is not None else ""
                size = length(data[a]) if a in c.program.code else 1
                if a in c.program.code:
                    text = disassemble(*(data.get(a + k, 0) for k in range(size)))
                    if data[a] >= 0xE0 and names.get(data[a + 1] << 8 | data[a + 2], "")[:2] not in ("", "Z_"):
                        text += f"  {names[data[a + 1] << 8 | data[a + 2]]}"
                else:                                    # data: up to 8 bytes in a row
                    while (size < 8 and a + size < c.program.end and a + size not in c.program.code
                           and a + size not in names and a + size not in starts):
                        size += 1
                    raw = bytes(data.get(a + k, 0) for k in range(size))
                    text = '"' + "".join(chr(b) if 32 <= b < 127 else "." for b in raw) + '"' if any(raw) else "0"
                name = str(starts[a]) if a in starts else names.get(a, "")
                name = "" if name[:2] == "Z_" else name
                shown = " ".join(f"{data.get(a + k, 0):02X}" for k in range(min(size, 3)))
                code.insert("end", f"{name[:7]:<8}", ("dim", tag))
                code.insert("end", f"{a:04X}  {shown:<9} {text}\n", (tag,))
                self.rows[a] = row
                row, a = row + 1, a + size
        code.configure(state="disabled")

    def _editor_row(self, number: int) -> int | None:
        for i, text in enumerate(self.source().splitlines(), 1):
            digits = text.strip()
            digits = digits[:len(digits) - len(digits.lstrip("0123456789"))]
            if digits and int(digits) == number:
                return i
        return None

    # --- the link: one worker thread, so the window never waits -------------------------
    def _worker(self) -> None:
        while True:
            fn, done, link = self.jobs.get()
            try:
                self.results.put((done, fn(link), None, link))
            except Exception as exc:
                self.results.put((done, None, exc, link))

    def do(self, fn, done=None) -> None:
        if self.link:
            self.jobs.put((fn, done, self.link))
        else:
            self.status.set("Not connected: choose a port and Connect.")

    def list_ports(self) -> None:
        found = [f"{p}  {d}" for p, d in ports() if "Bluetooth" not in d]
        self.port_box.configure(values=[*found, SIMULATOR])
        if not self.port.get():
            self.port.set(next((f for f in found if f.startswith("COM28 ")), SIMULATOR))

    def toggle_connect(self) -> None:
        if self.link:
            self.disconnect("Disconnected. The serial port is free.")
        else:
            self.connect()

    def connect(self) -> None:
        name = self.port.get()
        self.status.set(f"Connecting to {name}...")
        self.root.update_idletasks()
        try:
            self.link = Link("the simulator", FakeCyd()) if name == SIMULATOR else Link(name.split()[0])
        except LinkError as exc:
            self.status.set(str(exc).splitlines()[0])
            messagebox.showerror("PC_RC_CTRL", str(exc))
            return
        self.connect_btn.configure(text="Disconnect")
        self.loaded = False
        speed = str(SPEEDS.index(self.speed.get()))

        def start(link):
            link.hello()
            link.command("F", speed)
            try:
                link.command("M", timeout=4)         # the picture on its display
            except LinkError as exc:
                return str(exc)
            return ""

        def ready(problem):
            self.status.set(f"Connected to {self.link.port}: {self.link.mem_size} bytes of memory. {problem}")
        self.do(start, ready)

    def disconnect(self, why: str) -> None:
        link, self.link, self.snap = self.link, None, None
        self.waiting, self.at, self.count_before = [], (-1, 0), None
        self._set_alarm("")
        if link:
            threading.Thread(target=link.close, daemon=True).start()
        self.busy = self.asking = self.loaded = self.var_reading = False
        self.connect_btn.configure(text="Connect")
        self.mode.configure(text="Not connected", foreground=FG)
        self.now.configure(text="")
        self.panel.show(None)
        self.status.set(why)

    # --- commands ------------------------------------------------------------------------
    def download(self, then) -> None:
        """Make sure the program on the screen is in the computer, then go on."""
        if not self.build() or self.busy:
            return
        if not self.link:
            self.connect()
            if not self.link:
                return
        self.busy, self.line_step, compiled = True, False, self.compiled
        image = compiled.program.image()
        t0 = time.monotonic()

        def done(_):
            self.loaded = self.compiled is compiled
            self.var_seen = None
            self._events()                       # the last characters of the previous program
            del self.waiting[:-1]
            self.clear_console()
            self.status.set(f"Downloaded {len(image)} bytes in {time.monotonic() - t0:.1f} s, "
                            "read back and compared: correct.")
            then()
        self.do(lambda link: link.download(image, lambda d, n: self.results.put(
            (lambda v: self.status.set(f"Downloading: {v} of {n} bytes"), d, None, link))), done)

    def run(self) -> None:
        self.clear_console()
        self.download(self.go)

    def go(self) -> None:
        self.line_step = False
        self.do(lambda link: link.command("G"))

    def stop(self) -> None:
        self.line_step = False
        self.do(lambda link: link.command("S"))

    def step(self) -> None:
        self.line_step = False
        if self._ready_to_step():
            self.do(lambda link: link.command("I"))

    def step_state(self) -> None:
        self.line_step = False
        if self._ready_to_step():
            self.do(lambda link: link.command("T"))

    def _ready_to_step(self) -> bool:
        """The first step of a new or changed program downloads it."""
        if self.loaded and self.built_from == self.source():
            return True
        self.clear_console()
        self.download(lambda: self.status.set("Downloaded. Step again to begin."))
        return False

    def step_line(self) -> None:
        if not self._ready_to_step() or not self.snap:
            return
        if not self.compiled.line_addresses:
            self.step()
            return
        self.line_step = True
        self._line_step_go()

    def _line_step_go(self) -> None:
        c, pc = self.compiled, self.snap.regs["PC"]
        starts = sorted(c.line_addresses.values())
        lo = max((a for a in starts if a <= pc), default=0)
        hi = min((a for a in starts if a > lo), default=c.code_end)
        if pc < starts[0]:                            # the code before the first line
            lo, hi = 0, starts[0]
        self.do(lambda link: link.command("L", f"{lo:X}", f"{hi:X}", f"{c.code_end:X}"))

    def reset(self) -> None:
        self.line_step = False
        self.clear_console()

        def both(link):
            link.command("S")
            link.command("R", timeout=8)
        self.do(both)

    def panel_buttons(self, held: int) -> None:
        """Buttons pressed on the drawn panel: the CYD treats them as its own."""
        if self.link:
            self.line_step = False
            self.do(lambda link: link.command("B", f"{held:X}"))

    def set_switches(self) -> None:
        try:
            value = int(self.switches.get(), 16)
            if not 0 <= value <= 0xFFFF:
                raise ValueError
        except ValueError:
            self.status.set("Switches: 4 hexadecimal digits, 0000 to FFFF.")
            return
        self.do(lambda link: link.command("X", f"{value:X}"))
        self.status.set(f"Switches = {value:04X}")

    def answer_input(self) -> None:
        if not self.asking:
            return
        text = self.reply.get().strip()
        try:
            value = int(text)
            if not -32768 <= value <= 32767:
                raise ValueError
        except ValueError:
            self.status.set("INPUT needs a whole number, -32768 to 32767.")
            return
        self.reply.delete(0, "end")
        self._set_asking(False)
        self.print(f"{value}\n")
        self.switches.set(f"{value & 0xFFFF:04X}")
        self.do(lambda link: link.command("X", f"{value & 0xFFFF:X}"))
        self.snap.regs["INST"] = 0                    # until the next snapshot: not halted here any more
        if self.line_step:
            self._line_step_go()
        else:
            self.do(lambda link: link.command("G"))

    # --- showing -----------------------------------------------------------------------------
    def print(self, text: str) -> None:
        self.console.configure(state="normal")
        self.console.insert("end", text)
        self.console.see("end")
        self.console.configure(state="disabled")

    def clear_console(self) -> None:
        self.console.configure(state="normal")
        self.console.delete("1.0", "end")
        self.console.configure(state="disabled")

    def _tick(self) -> None:
        try:
            self._results()
            self._events()
        finally:
            self.root.after(5 if self.waiting else 30, self._tick)

    def _results(self) -> None:
        while not self.results.empty():
            done, value, error, link = self.results.get()
            if link is not self.link:
                continue
            if error:
                self.busy = self.var_reading = False
                self.status.set(str(error))
            elif done:
                if done.__name__ == "done":
                    self.busy = False
                done(value)

    def _events(self) -> None:
        if not self.link:
            return
        text = ""
        while self.link and not self.link.events.empty():
            kind, value = self.link.events.get()
            if kind == "char":
                text += value
            elif kind == "snap":
                self.waiting.append(value)
            elif kind == "tiles":
                try:
                    self.panel.tiles(value)
                except (ValueError, IndexError):
                    kind = "torn"
            if kind == "torn" and not self.repaint_at:
                self.repaint_at = time.monotonic() + 1
            elif kind == "text" and "MASTER BOOTING" in value:
                self.loaded = False
                self.status.set("The CYD restarted: press Run to download the program again.")
                self.repaint_at = time.monotonic() + 0.5
            elif kind == "silent":
                self.count_before = self.snap.instructions if self.snap else 0
                self.mode.configure(text="No answer from the CYD", foreground="#ff7b6b")
                self.status.set("The CYD does not answer. Trying again until it does...")
            elif kind == "back":
                self.status.set("The CYD answers again.")
                self.repaint_at = time.monotonic() + 0.2
            elif kind == "lost":
                self.disconnect(f"The connection was lost: {value}")
                return
        self.panel.draw()
        if self.repaint_at and time.monotonic() > self.repaint_at:
            self.repaint_at = 0.0
            self.do(lambda link: link.command("M", timeout=4))
        if text:
            self.print(text)
        t0 = time.monotonic()
        while self.waiting and time.monotonic() - t0 < 0.03:
            self._show(self._next_snapshot())
            if 0 < len(self.waiting) < 5:                 # paint this one before the next, unless they come
                self.root.update_idletasks()              # faster than a screen can show
        self._read_variables()

    def _next_snapshot(self) -> Snapshot:
        """At MAX speed the newest. Else the next one: the CYD sends one for every instruction. Those in the
        middle of an instruction are passed over when more are waiting."""
        q = self.waiting
        if q[-1].speed == MAX or len(q) > BEHIND:
            del q[:-1]
        while len(q) > 1 and q[0].state > 0 and q[0].mode == "G":
            del q[0]
        return q.pop(0)

    def _paint(self, lab: tk.Label, **look) -> None:
        if self.painted.get(lab) != look:                 # most stay as they are
            self.painted[lab] = look
            lab.configure(**look)

    def _set_alarm(self, text: str) -> None:
        if text == self.alarm["text"]:
            return
        self.alarm.configure(text=text)
        if text:
            self.alarm.pack(fill="x", padx=6, pady=(0, 6), before=self.body)
        else:
            self.alarm.pack_forget()

    def _show(self, s: Snapshot) -> None:
        if self.count_before is not None:                 # the first one after a silence
            if s.instructions < self.count_before and self.loaded:
                self.loaded = False
                self.status.set("The CYD was restarted: press Run to download the program again.")
            self.count_before = None
        self._set_alarm(s.alarm)
        old, self.snap = self.snap, s
        self.panel.show(s)
        r = s.regs
        for name, lab in self.reg.items():
            value = f"{r[name]:0{4 if name in ('M', 'XY', 'J', 'PC', 'INCR', 'ADDR') else 2}X}"
            changed = old is not None and old.regs[name] != r[name]
            self._paint(lab, text=value, foreground=LIT if changed else FG)
        for bit, lab in self.flag.items():
            on = r["FLAGS"] & bit
            self._paint(lab, background=LIT if on else PANEL, foreground="#000" if on else DIM)
        self.state.configure(text=f"state {s.state if s.state >= 0 else '-'}")
        for name, lab in self.lamp.items():
            on = name in s.signals
            color = LOAD if name[0] == "L" or name[:2] == "RL" or name == "MEW" else SELECT
            self._paint(lab, background=color if on else PANEL, foreground="#000" if on else "#6d7076")
        if old and old.speed != s.speed:
            self.speed.set(SPEEDS[s.speed])               # also when changed on the panel
        c, pc = self.compiled, r["PC"]
        halted = s.mode == "H" and r["INST"] in (0xAE, 0xAF)
        ended = bool(c and self.loaded and halted and pc == c.program.symbols.get("FINISH", -9) + 1)
        self._set_asking(bool(c and self.loaded and halted and pc in c.inputs))
        text, color = {"G": ("Running", "#6fdc7f"), "I": ("Stepping", SELECT),
                       "T": ("CYD shows Time and Temp: press its button 7", LIT)}.get(s.mode, ("Stopped", "#ff7b6b"))
        if ended:
            text = "Program ended"
        elif self.asking:
            text, color = "Waiting for INPUT", LIT
        elif halted:
            text = "HALT: press GO to go on"
        self.mode.configure(text=text, foreground=color)
        address = pc if self.rows.get(pc) else pc - 1
        if s.state == 0:
            self.at = (s.instructions, pc)
        elif s.state > 0 and self.at[0] == s.instructions:
            address = self.at[1]                          # PC has moved on, but this one is still being carried out
        line = self._line(address, r) if c and self.loaded else None
        self.now.configure(text=(f"line {line}" if line is not None else "").ljust(12)
                           + f"{s.instructions} instructions")
        self._mark(self.rows.get(address) if self.loaded else None, line)

    def _line(self, address: int, regs: dict) -> int | None:
        """The BASIC line at work, also while a run-time routine works for it."""
        c, symbols = self.compiled, self.compiled.program.symbols
        line = c.line_at(address)
        if line is not None or not c.line_addresses:
            return line
        if symbols.get("PRSTR", 1 << 16) <= address <= symbols.get("PS1", -1):
            return c.line_at(regs["XY"] - 1)              # XY walks through the text in that line
        if address < c.code_end or address in (symbols["FINISH"], symbols["FINISH"] + 1):
            return None
        return self.shown_here[1]                         # XY is in use there: keep the last line

    def _mark(self, row: int | None, line: int | None) -> None:
        if (row, line) == self.shown_here:
            return
        self.shown_here = (row, line)
        self.code.tag_remove("here", "1.0", "end")
        self.editor.tag_remove("here", "1.0", "end")
        if row:
            self.code.tag_add("here", f"{row}.0", f"{row}.end+1c")
            self.code.see(f"{row}.0")
        if line is not None and (erow := self._editor_row(line)):
            self.editor.tag_add("here", f"{erow}.0", f"{erow}.end+1c")
            if time.monotonic() > self.hands_off:
                self.editor.see(f"{erow}.0")

    def _set_asking(self, on: bool) -> None:
        if on == self.asking:
            return
        self.asking = on
        self.reply.configure(state="normal" if on else "disabled")
        self.ask_label.configure(foreground=LIT if on else FG)
        if on:
            self.reply.focus_set()

    def _read_variables(self) -> None:
        c = self.compiled
        if (not self.snap or not self.loaded or not c or self.busy or self.var_reading or not c.variables
                or self.snap.memory == self.var_seen or time.monotonic() - self.var_at < 0.25):
            if self.vars.get("1.0", "end-1c") and not (c and c.variables):
                self._set_vars("")
            return
        self.var_reading, self.var_at, seen = True, time.monotonic(), self.snap.memory
        first = min(c.variables.values())
        size = max(c.variables.values()) + 2 - first

        def show(data: bytes) -> None:
            self.var_reading, self.var_seen = False, seen
            out = []
            for name, a in c.variables.items():
                v = data[a - first] << 8 | data[a - first + 1]
                out.append(f"{name}\t{v - 65536 if v > 32767 else v}\t{v:04X}")
            self._set_vars("\n".join(out))
        self.do(lambda link: link.read(first, size), show)

    def _set_vars(self, text: str) -> None:
        self.vars.configure(state="normal")
        self.vars.delete("1.0", "end")
        self.vars.insert("1.0", text)
        self.vars.configure(state="disabled")


def main(path: str | None = None) -> None:
    import ctypes
    try:
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except (AttributeError, OSError):
        pass
    root = tk.Tk()
    App(root, path)
    root.mainloop()
