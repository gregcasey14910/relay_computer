"""Relay_Tester PC logger: runs the ESP32 relay tester over serial and keeps
every 100-cycle result in records/relay_tests.csv for long-term comparison.

Relays are numbered 1, 2, 3, ... (Sharpie number on the bottom of each relay).

Commands (type, then Enter):
  <N> [note]   test relay N (100 cycles) and record it; text after N is saved as a note
  Enter / r    repeat the test on the current relay
  n            show the next unused relay number
  l            list every relay: latest result, number of tests
  h <N>        full history of relay N
  s            single cycle with full detail (shown, not recorded)
  e            coil on/off       m  live monitor (Enter stops it)
  q            quit
Anything else is sent to the tester as-is.
"""

import csv
import datetime as dt
import os
import queue
import sys
import threading
import time

import serial

PORT = sys.argv[1] if len(sys.argv) > 1 else "COM17"
HERE = os.path.dirname(os.path.abspath(__file__))
REC_DIR = os.path.normpath(os.path.join(HERE, "..", "records"))
CSV_PATH = os.path.join(REC_DIR, "relay_tests.csv")
RAW_DIR = os.path.join(REC_DIR, "raw")

POLE_FIELDS = ["op_min", "op_avg", "op_max", "rel_min", "rel_avg", "rel_max",
               "bounce_op", "bounce_rel", "hold_avg", "hold_max"]
FIELDS = (["timestamp", "relay", "result", "cycles", "passed"]
          + [f"{p}_{f}" for p in "AB" for f in POLE_FIELDS]
          + ["fail_reasons", "note"])

lines = queue.Queue()
stop = threading.Event()


def reader(ser):
    buf = b""
    while not stop.is_set():
        try:
            data = ser.read(256)
        except serial.SerialException as e:
            print(f"\n!! serial error: {e}")
            stop.set()
            return
        if not data:
            continue
        buf += data
        while b"\n" in buf:
            raw, buf = buf.split(b"\n", 1)
            text = raw.decode(errors="replace").rstrip("\r")
            if not text.startswith("DATA,"):
                print(text)
            lines.put(text)


def load():
    if not os.path.exists(CSV_PATH):
        return []
    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def save(row):
    os.makedirs(REC_DIR, exist_ok=True)
    new = not os.path.exists(CSV_PATH)
    with open(CSV_PATH, "a", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        if new:
            w.writeheader()
        w.writerow(row)


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def relay_ids(rows):
    return sorted({int(r["relay"]) for r in rows if r["relay"].isdigit()})


def next_id(rows):
    ids = relay_ids(rows)
    return (max(ids) + 1) if ids else 1


def fmt(v, unit=""):
    x = num(v)
    if x is None:
        return "  -  "
    return f"{x:5.2f}{unit}" if unit == "ms" else f"{x:4.0f}{unit}"


def show_row(r, prev=None):
    print(f"  {r['timestamp']}  relay {r['relay']}  {r['result']}  {r['passed']}/{r['cycles']}"
          + (f"   note: {r['note']}" if r.get("note") else ""))
    for p in "AB":
        line = (f"    pole {p}: operate avg {fmt(r[p+'_op_avg'],'ms')} ({fmt(r[p+'_op_min'],'ms')}..{fmt(r[p+'_op_max'],'ms')})"
                f"  release avg {fmt(r[p+'_rel_avg'],'ms')} ({fmt(r[p+'_rel_min'],'ms')}..{fmt(r[p+'_rel_max'],'ms')})"
                f"  hold {fmt(r[p+'_hold_avg'])}/{fmt(r[p+'_hold_max'])} mV"
                f"  bounce {r[p+'_bounce_op']}/{r[p+'_bounce_rel']}")
        print(line)
        if prev:
            d = []
            for key, label in (("_op_avg", "operate"), ("_rel_avg", "release")):
                a, b = num(r[p + key]), num(prev[p + key])
                if a is not None and b is not None and a >= 0 and b >= 0:
                    d.append(f"{label} {a - b:+.2f} ms")
            a, b = num(r[p + "_hold_max"]), num(prev[p + "_hold_max"])
            if a is not None and b is not None:
                d.append(f"hold max {a - b:+.0f} mV")
            if d:
                print(f"            vs {prev['timestamp']}: " + ", ".join(d))
    if r.get("fail_reasons"):
        print(f"    fail reasons: {r['fail_reasons']}")


def drain():
    while not lines.empty():
        lines.get_nowait()


def run_test(ser, relay, note):
    drain()
    started = dt.datetime.now()
    ser.write(b"r")
    captured, data, reasons = [], None, {}
    deadline = time.time() + 90
    while time.time() < deadline:
        try:
            text = lines.get(timeout=0.5)
        except queue.Empty:
            if stop.is_set():
                break
            continue
        captured.append(text)
        if text.startswith("DATA,"):
            data = text.split(",")
        elif "cycle" in text and "FAIL:" in text:
            for tok in text.split("FAIL:", 1)[1].split():
                key = tok.split("(")[0]
                reasons[key] = reasons.get(key, 0) + 1
        elif text.strip().startswith("RELAY "):
            break
    os.makedirs(RAW_DIR, exist_ok=True)
    stamp = started.strftime("%Y%m%d_%H%M%S")
    with open(os.path.join(RAW_DIR, f"relay_{relay}_{stamp}.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(captured) + "\n")
    if not data or len(data) != 5 + 2 * len(POLE_FIELDS):
        print("!! no DATA line from the tester (old firmware, or test aborted) - nothing recorded")
        return
    row = {"timestamp": started.strftime("%Y-%m-%d %H:%M:%S"), "relay": str(relay),
           "result": data[2], "cycles": data[3], "passed": data[4],
           "fail_reasons": " ".join(f"{k}x{v}" for k, v in sorted(reasons.items())),
           "note": note}
    vals = data[5:]
    for i, p in enumerate("AB"):
        for j, f in enumerate(POLE_FIELDS):
            row[f"{p}_{f}"] = vals[i * len(POLE_FIELDS) + j]
    history = [r for r in load() if r["relay"] == str(relay)]
    save(row)
    print(f"\n=== recorded: relay {relay}  ->  {CSV_PATH}")
    show_row(row, history[-1] if history else None)
    print(f"    (test #{len(history) + 1} for relay {relay})")


def list_all():
    rows = load()
    if not rows:
        print("  no records yet")
        return
    print("  relay  tests  latest              result  op A/B ms      rel A/B ms     hold max A/B mV")
    for rid in relay_ids(rows):
        hist = [r for r in rows if r["relay"] == str(rid)]
        r = hist[-1]
        print(f"  {rid:5d}  {len(hist):5d}  {r['timestamp']}  {r['result']:6s}"
              f"  {fmt(r['A_op_avg'],'ms')}/{fmt(r['B_op_avg'],'ms')}"
              f"  {fmt(r['A_rel_avg'],'ms')}/{fmt(r['B_rel_avg'],'ms')}"
              f"  {fmt(r['A_hold_max'])}/{fmt(r['B_hold_max'])}"
              + (f"   {r['note']}" if r.get("note") else ""))


def history(rid):
    hist = [r for r in load() if r["relay"] == str(rid)]
    if not hist:
        print(f"  no records for relay {rid}")
        return
    prev = None
    for r in hist:
        show_row(r, prev)
        prev = r


def main():
    print(__doc__)
    print(f"records: {CSV_PATH}")
    try:
        ser = serial.Serial()
        ser.port, ser.baudrate, ser.timeout = PORT, 115200, 0.1
        ser.rts = False
        ser.dtr = False
        ser.open()
    except serial.SerialException as e:
        print(f"!! cannot open {PORT}: {e}\n   (close any other serial monitor on {PORT})")
        input("Enter to exit")
        return
    threading.Thread(target=reader, args=(ser,), daemon=True).start()
    current = None
    list_all()
    while not stop.is_set():
        nxt = next_id(load())
        print("\n" + "-" * 78)
        if current is None:
            print(f"  NEXT:  type the relay's number + Enter to test it   (new relay -> {nxt})")
        else:
            print(f"  NEXT:  Enter = REPEAT relay {current}    or  type the NEXT relay's number + Enter"
                  f"   (new relay -> {nxt})")
        print("         l = list all   h N = history   s = single cycle   q = quit")
        try:
            prompt = f"Relay # to test [Enter = repeat {current}] > " if current else "Relay # to test > "
            cmd = input(prompt).strip()
        except (EOFError, KeyboardInterrupt):
            break
        word = cmd.split(" ", 1)
        if cmd == "":
            if current is None:
                print("  type the relay number first, e.g.  1")
            else:
                run_test(ser, current, "")
        elif cmd == "m":
            ser.write(b"m")
            input("  (live monitor running - press Enter to stop)\n")
            ser.write(b"\n")
            time.sleep(0.3)
        elif word[0].isdigit():
            current = int(word[0])
            run_test(ser, current, word[1].strip() if len(word) > 1 else "")
        elif cmd == "r":
            if current is None:
                print("  type the relay number first, e.g.  1")
            else:
                run_test(ser, current, "")
        elif cmd == "n":
            print(f"  next new relay number: {next_id(load())}")
        elif cmd == "l":
            list_all()
        elif word[0] == "h":
            rid = word[1].strip() if len(word) > 1 else (str(current) if current else "")
            if rid.isdigit():
                history(int(rid))
            else:
                print("  usage: h <relay number>")
        elif cmd == "q":
            break
        else:
            ser.write(cmd.encode())
            time.sleep(0.3)
    stop.set()
    ser.close()


if __name__ == "__main__":
    main()
