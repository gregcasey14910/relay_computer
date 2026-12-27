"""Load a new program into a board of the relay computer over Wi-Fi.

  python wifi_load.py status                 how is every board? loads nothing
  python wifi_load.py slot3 --check          everything up to the load itself, loads nothing
  python wifi_load.py slot2                  relay board in slot 2 (A, D)
  python wifi_load.py slot3                  relay board in slot 3 (B, C)
  python wifi_load.py slot3 --env rc_reg_xy  the board in slot 3 gets another job (then the CYD must know that slot too)
  python wifi_load.py cyd                    the CYD; its relay computer must be halted, or --running
  python wifi_load.py memory                 the UNO Q: Memory/rc-memory, both its Linux and its microcontroller side

Build first (pio run -e ...), or add --build. The ESP32 boards need a program with Wi-Fi updates in them already: the first
load is by USB. Key: common/update_key.h. Conversation: common/wifi_update_core.h.
The relay boards normally use ESP-NOW only. The CYD sends one into its update mode; it then joins the Wi-Fi for the load."""
import argparse, hashlib, hmac, io, os, re, socket, struct, subprocess, sys, tarfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PORT = 5019
CYD, UNOQ = "etc9000.local", "gunoq.local"
SLOTS = {1: "rc_reg_m", 2: "rc_reg_ad", 3: "rc_reg_bc", 4: "rc_reg_xy"}
CHIPS = {0: "ESP32", 5: "ESP32-C3"}
UNOQ_KEY = Path.home() / ".ssh" / "id_ed25519_unoq"
APP = "rc-memory"


class Failed(Exception):
    pass


def key() -> bytes:
    f = ROOT / "common" / "update_key.h"
    if not f.exists():
        raise Failed(f"{f} is missing")
    return re.search(r'UPDATE_KEY\s+"([^"]+)"', f.read_text()).group(1).encode()


class Program:
    def __init__(self, path: Path):
        if not path.exists():
            raise Failed(f"{path} does not exist: build it first (--build)")
        self.path, self.data = path, path.read_bytes()
        d = self.data
        if len(d) < 1024 or d[0] != 0xE9 or struct.unpack_from("<I", d, 32)[0] != 0xABCD5432:
            raise Failed(f"{path} is not an ESP32 program")
        self.chip = struct.unpack_from("<H", d, 12)[0]
        self.id = d[32 + 144:32 + 152].hex()          # esp_app_desc_t.app_elf_sha256
        self.sha = hashlib.sha256(d).hexdigest()

    def __str__(self):
        age = time.strftime("%b %d %H:%M", time.localtime(self.path.stat().st_mtime))
        return f"{self.path.parent.name}, {len(self.data)} bytes, built {age}, id {self.id}, for {CHIPS.get(self.chip, self.chip)}"


class Board:
    """One connection: greeting, one signed command."""

    def __init__(self, host, port=PORT, timeout=5):
        for left in (2, 1, 0):                        # a .local name is not always found the first time
            try:
                self.s = socket.create_connection((host, port), timeout)
                break
            except socket.gaierror:
                if not left:
                    raise Failed(f"{host} not found on the network")
                time.sleep(1)
        self.s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        self.f = self.s.makefile("rb")
        w = self.line().split()
        if len(w) != 6 or w[0] != "RCUPDATE1":
            raise Failed(f"{host}: not a board of the relay computer")
        self.name, self.id, self.chip, self.room, self.nonce = w[1], w[2], int(w[3]), int(w[4]), w[5]

    def line(self) -> str:
        b = self.f.readline()
        if not b:
            raise Failed("the board closed the connection")
        return b.decode("ascii", "replace").strip()

    def command(self, text, timeout=15) -> str:
        self.s.settimeout(timeout)
        mac = hmac.new(key(), f"{self.nonce} {text}".encode(), hashlib.sha256).hexdigest()
        self.s.sendall(f"{mac} {text}\n".encode())
        a = self.line()
        if not a.startswith("OK"):
            raise Failed(f"{self.name} says: {a.removeprefix('ERR ')}")
        return a[2:].strip()

    def load(self, p: Program, running=False):
        self.command(f"{'LOADRUN' if running else 'LOAD'} {p.chip} {len(p.data)} {p.sha}")
        t0, block = time.time(), 4096
        self.s.settimeout(30)
        try:
            for at in range(0, len(p.data), block):
                self.s.sendall(p.data[at:at + block])
                if sys.stdout.isatty():
                    print(f"\r  {min(100, (at + block) * 100 // len(p.data))} %", end="", flush=True)
        except OSError:
            pass                                      # the board says why
        a = self.line()
        print(f"\r  sent in {time.time() - t0:.0f} s")
        if a != "DONE":
            raise Failed(f"{self.name} says: {a.removeprefix('ERR ')}. It keeps its old program")

    def close(self):
        self.f.close()
        self.s.close()


def once(host, text, port=PORT, timeout=15) -> str:
    b = Board(host, port)
    try:
        return b.command(text, timeout)
    finally:
        b.close()


def retry(what, seconds, why, pause=1.0):
    end = time.time() + seconds
    while True:
        try:
            return what()
        except (OSError, Failed) as e:
            if time.time() > end:
                raise Failed(f"{why} ({e})")
            time.sleep(pause)


def pio(project, env):
    exe = Path(sys.executable).parent / "Scripts" / "pio.exe"
    r = subprocess.run([str(exe) if exe.exists() else "pio", "run", "-e", env], cwd=ROOT / project,
                       env={**os.environ, "PLATFORMIO_CORE_DIR": os.environ.get("PLATFORMIO_CORE_DIR", r"D:\.platformio")},
                       capture_output=True, text=True, errors="replace")
    if r.returncode:
        raise Failed("the build failed:\n" + "\n".join((r.stdout + r.stderr).splitlines()[-15:]))
    print(f"built {project}/{env}")


def program(project, env, build) -> Program:
    if build:
        pio(project, env)
    return Program(ROOT / project / ".pio" / "build" / env / "firmware.bin")


def load_cyd(a):
    p = program("Master", a.env or "cyd_wifi", a.build)
    print("program:", p)
    b = Board(a.host or CYD, a.port)
    print(f"{b.name}: runs id {b.id}")
    if b.chip != p.chip or len(p.data) > b.room:
        raise Failed("this program does not fit this board")
    if a.check:
        print("key accepted; the relay computer is", b.command("HELLO"))
        return b.close()
    if b.id == p.id:
        print("(it runs this program already; loading it again)")
    b.load(p, a.running)
    b.close()
    time.sleep(4)

    def back():
        n = Board(a.host or CYD, a.port)
        n.close()
        return n
    n = retry(back, 60, "it did not come back on the Wi-Fi within a minute")
    if n.id == p.id:
        time.sleep(20)                                # after 20 s it calls itself good; before that a restart brings the old one back
        n = retry(back, 30, "it went away again")
    if n.id != p.id:
        raise Failed(f"it runs id {n.id}: the new program did not start, the old one is back")
    print("the new program runs")


def load_slot(a, slot):
    p = program("RC_Reg", a.env or SLOTS[slot], a.build)
    print("program:", p)
    cyd = a.host or CYD
    name, now, state = (once(cyd, f"SLOT {slot}", a.port) + " ").split(" ", 2)
    print(f"slot {slot}: {name}, runs id {now}..., {state.strip()}")
    if a.check:
        return print("key accepted; nothing loaded")
    if now == p.id[:4]:
        print("(it runs this program already; loading it again)")
    once(cyd, f"CARD {slot}", a.port)
    print(f"{name} joins the Wi-Fi ...")
    b = retry(lambda: Board(a.card or f"{name}.local", a.card_port), 45, f"{name} is not on the Wi-Fi; it goes back to work by itself")
    if b.name != name:
        raise Failed(f"that is {b.name}, not {name}")
    if b.chip != p.chip or len(p.data) > b.room:
        raise Failed("this program does not fit this board; it goes back to work by itself in 2 minutes")
    b.load(p)
    b.close()
    time.sleep(4)
    now = retry(lambda: once(cyd, f"SLOT {slot}", a.port), 60, "the CYD does not hear the board any more", 3).split()[1]
    if now != p.id[:4]:
        raise Failed(f"it runs id {now}...: the new program did not start, the old one is back")
    time.sleep(10)                                    # after 10 s it calls itself good; before that a restart brings the old one back
    if once(cyd, f"SLOT {slot}", a.port).split()[1] != p.id[:4]:
        raise Failed("the new program restarted: the old one is back")
    print(f"the new program runs in slot {slot}")


# ------------------------------------------------------------------ the UNO Q: SSH to its Linux side
def unoq(a, script, data=None, timeout=60) -> str:
    cmd = ["ssh", "-i", str(UNOQ_KEY), "-o", "BatchMode=yes", "-o", "IdentitiesOnly=yes", "-o", "ConnectTimeout=8",
           "-o", "StrictHostKeyChecking=accept-new", f"arduino@{a.host or UNOQ}", script]
    r = subprocess.run(cmd, input=data, capture_output=True, timeout=timeout)
    out, err = r.stdout.decode("utf8", "replace"), r.stderr.decode("utf8", "replace")
    if r.returncode == 255 and "ermission denied" in err:
        raise Failed("the UNO Q does not know our key yet: run  python wifi_load.py memory --setup  once, with its USB cable in")
    if r.returncode:
        raise Failed(f"UNO Q: {(err or out).strip()[-600:]}")
    return out


def app_files():
    base = ROOT / "Memory" / APP
    return sorted(f for f in base.rglob("*") if f.is_file() and not {"__pycache__", ".cache", "data"} & set(f.relative_to(base).parts)), base


def sums(files, base):
    return {f.relative_to(base).as_posix(): hashlib.sha256(f.read_bytes()).hexdigest() for f in files}


SUMS = f"cd ~/ArduinoApps/{APP} && find . -type f -not -path './.cache/*' -not -path './data/*' -not -path '*/__pycache__/*' -exec sha256sum {{}} +"


def there(text):
    return {n.strip().removeprefix("./"): h for h, n in (l.split(maxsplit=1) for l in text.splitlines() if l.strip())}


def swap_script() -> str:
    """Unpack next to the app, keep the old files, change over, start; if it does not start, put the old ones back."""
    return f"""set -e
cd ~/ArduinoApps
new=~/.{APP}.new; old=~/.{APP}.old
rm -rf $new; mkdir $new; tar xf - -C $new
test -f $new/app.yaml && test -f $new/python/main.py
rm -rf $old; mkdir $old
for f in app.yaml .gitignore python sketch; do if [ -e {APP}/$f ]; then cp -a {APP}/$f $old/; fi; done
put() {{ for f in app.yaml .gitignore python sketch; do rm -rf {APP}/$f; if [ -e $1/$f ]; then cp -a $1/$f {APP}/; fi; done; }}
arduino-app-cli app stop user:{APP} || true
put $new
if arduino-app-cli app start user:{APP}; then echo STARTED
else echo "did not start: old program put back"; put $old; arduino-app-cli app start user:{APP}; exit 3; fi"""


def load_memory(a):
    files, base = app_files()
    mine = sums(files, base)
    print(f"program: Memory/{APP}, {len(files)} files")
    if a.setup:
        return setup_unoq()
    now = there(unoq(a, SUMS))
    different = sorted(n for n in mine.keys() | now.keys() if mine.get(n) != now.get(n))
    print("different from the UNO Q:", ", ".join(different) or "nothing")
    if a.check:
        return print("SSH key accepted; nothing loaded")
    pack = io.BytesIO()
    with tarfile.open(fileobj=pack, mode="w") as t:
        for f in files:
            t.add(f, f.relative_to(base).as_posix())
    print("loading; the microcontroller is built and loaded too, this takes a few minutes ...")
    print(unoq(a, swap_script(), pack.getvalue(), timeout=600).strip()[-400:])
    if there(unoq(a, SUMS)) != mine:
        raise Failed("the files on the UNO Q are not the ones sent")
    retry(lambda: socket.create_connection((a.host or UNOQ, 5017), 3).close(), 60, "the memory program does not answer")
    print("the new program runs. The memory is EMPTY now: load the relay computer's program again (or nl on the CYD's serial port)")


def setup_unoq():
    """Once, over USB: make a key of its own on this PC and give the UNO Q the public half."""
    adbs = sorted((Path.home() / "AppData/Local/Arduino15/packages/arduino/tools/adb").glob("*/adb.exe"))
    if not adbs:
        raise Failed("adb.exe not found")
    if not UNOQ_KEY.exists():
        subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-C", "relay-computer", "-f", str(UNOQ_KEY)], check=True)
    pub = UNOQ_KEY.with_suffix(".pub").read_text().strip()
    script = (f"mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && "
              f"(grep -qxF '{pub}' ~/.ssh/authorized_keys || echo '{pub}' >> ~/.ssh/authorized_keys) && echo READY")
    r = subprocess.run([str(adbs[-1]), "shell", script], capture_output=True, text=True, timeout=30)
    if "READY" not in r.stdout:
        raise Failed("adb: " + (r.stderr or r.stdout).strip())
    print("the UNO Q knows our key now")


def status(a):
    def show(what, f):
        try:
            print(f"{what:8}", f())
        except (OSError, Failed, subprocess.TimeoutExpired) as e:
            print(f"{what:8} -- {e}")

    def cyd():
        b = Board(a.host or CYD, a.port)
        r = f"{b.name}, id {b.id}, room {b.room}, {b.command('HELLO')}"
        b.close()
        return r
    show("CYD", cyd)
    for n in SLOTS:
        show(f"slot {n}", lambda: once(a.host or CYD, f"SLOT {n}", a.port))
    a.host = None
    show("memory", lambda: "same files as here" if there(unoq(a, SUMS)) == sums(*app_files()) else "other files than here")


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("board", choices=["status", "cyd", "memory"] + [f"slot{n}" for n in SLOTS])
    p.add_argument("--check", action="store_true", help="load nothing")
    p.add_argument("--build", action="store_true", help="build the program first")
    p.add_argument("--env", help="another PlatformIO env than the usual one")
    p.add_argument("--running", action="store_true", help="cyd: also while a program is running")
    p.add_argument("--setup", action="store_true", help="memory: once, over USB: give the UNO Q our SSH key")
    p.add_argument("--host", help="address, when the name is not found")
    p.add_argument("--card", help=argparse.SUPPRESS)
    p.add_argument("--port", type=int, default=PORT, help=argparse.SUPPRESS)
    p.add_argument("--card-port", type=int, default=PORT, help=argparse.SUPPRESS)
    a = p.parse_args(argv)
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")      # the UNO Q sends characters that a Windows window may not have
    try:
        if a.board == "status":
            status(a)
        elif a.board == "cyd":
            load_cyd(a)
        elif a.board == "memory":
            load_memory(a)
        else:
            load_slot(a, int(a.board[4:]))
    except (Failed, OSError, subprocess.TimeoutExpired) as e:
        print("FAILED:", e)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
