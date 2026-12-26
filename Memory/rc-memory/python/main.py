"""RC Memory: the relay computer's memory (Type 8) on the Arduino UNO Q, Linux side.

Port 5017, TCP. Every message is the 8-byte P2PMessage of common/P2P_Signals.h, one reply per request:
    MER (44)  read   data16 = address                 reply: value = the byte, data16 = address
    MEW (43)  write  data16 = address, value = byte   reply: value = the byte read back, data16 = address
    PING(201)                                         reply: value = version, data16 = memory size in bytes
    MEM_LOAD(205) around a program load, data16 = its size; value 1 begin, 2 all sent, 3 good, 4 bad
                                                      reply: same value; to 2: data16 = Fletcher-16 of that many bytes
              value 5: which start is this? reply data16 = a random number, new at every start (the memory is empty then)
FF00-FFFF is not memory (console and slot 1 card, both in the CYD): reads give 00, writes are lost.
The memory is EMPTY (all 00) when this program starts; a load from the CYD fills it. Nothing is kept on the disk.

LED array = a map of the memory (upright, NOT flipped for the mirror). The 104 LEDs divide the relay computer's memory
evenly: 39 or 40 of its 4096 bytes each. Low addresses are on the left, high addresses on the right: 0000 at the top
left, then down the column, then the next column to the right (315 bytes a column), 0FFF at the bottom right. The map follows the memory size that the CYD gives with a load.
    off              nothing loaded: all bytes are 00
    dim              loaded
    full brightness  read or written just now
A load that fails its check shows a cross for 4 s. Blinking corners: this program is not running (sketch.ino).
"""
import random
import selectors
import socket
import struct
import threading
import time

import numpy as np
from arduino.app_utils import App, Bridge, Frame

PORT = 5017
SIZE = 0xFF00
MSG = struct.Struct("<BBBBHBB")          # type, seq, signal, value, data16, src, dst
REQUEST, RESPONSE = 1, 2
MEW, MER, PING, MEM_LOAD = 43, 44, 201, 205
IDX_MEMORY = 8
VERSION = 4
START = random.randrange(1, 0x10000)

mem = bytearray(SIZE)
bad = clients = 0
load_done = 0                            # writes since the start of the load
load_time = 0.0
bad_load = -10.0                         # when a load failed its check

LEDS, OFF, HALF, FULL = 104, 0, 1, 7           # levels 0 to 7; 1 looks about half as bright as 3 (user, Dec 26)
shown = 4096                             # the memory the LEDs show: the size of the last load
touched = [-10.0] * LEDS                 # last access to the bytes of each LED


def fletcher16(size: int) -> int:
    a = b = 0
    for byte in mem[:size]:
        a = (a + byte) % 255
        b = (b + a) % 255
    return b << 8 | a


def load_step(step: int, size: int) -> int:
    global load_done, load_time, bad_load, shown
    now = time.monotonic()
    if step == 1:
        load_done, load_time = 0, now
        shown = max(1, min(size, SIZE))
    elif step == 2:
        size = fletcher16(size)
        print(f"load: {load_done} writes in {now - load_time:.1f} s, sum {size:04X}", flush=True)
    elif step in (3, 4):
        bad_load = -10.0 if step == 3 else now
        print("load:", "good" if step == 3 else "BAD", flush=True)
    elif step == 5:
        size = START
    return size


def handle(request: bytes):
    """One 8-byte request -> its reply, or None if it is not a valid request."""
    global bad, load_done
    kind, seq, signal, value, a, src, _ = MSG.unpack(request)
    if kind != REQUEST or signal not in (MER, MEW, PING, MEM_LOAD):
        bad += 1
        return None
    if signal == PING:
        return MSG.pack(RESPONSE, seq, PING, VERSION, SIZE, IDX_MEMORY, src)
    if signal == MEM_LOAD:
        return MSG.pack(RESPONSE, seq, signal, value, load_step(value, a), IDX_MEMORY, src)
    if signal == MEW and a < SIZE:
        mem[a] = value
        load_done += 1
    value = mem[a] if a < SIZE else 0
    if a < shown:
        touched[a * LEDS // shown] = time.monotonic()
    return MSG.pack(RESPONSE, seq, signal, value, a, IDX_MEMORY, src)


def serve():
    global clients, bad
    sel = selectors.DefaultSelector()
    server = socket.create_server(("0.0.0.0", PORT))
    server.setblocking(False)
    sel.register(server, selectors.EVENT_READ, None)
    print(f"memory: {SIZE} bytes on TCP port {PORT}", flush=True)
    while True:
        for key, _ in sel.select():
            if key.data is None:
                conn, who = server.accept()
                conn.settimeout(2)
                conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
                conn.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)     # a CYD that was switched off
                conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPIDLE, 10)
                conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL, 5)
                conn.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPCNT, 3)
                sel.register(conn, selectors.EVENT_READ, bytearray())
                clients += 1
                print("connected:", who[0], flush=True)
                continue
            conn, buf = key.fileobj, key.data
            try:
                chunk = conn.recv(4096)
                buf += chunk
                whole = len(buf) - len(buf) % 8
                replies = [handle(bytes(buf[i:i + 8])) for i in range(0, whole, 8)]
                del buf[:whole]
                if None in replies:
                    raise ValueError("not a request")     # out of step: the client must connect again
                if replies:
                    conn.sendall(b"".join(replies))
            except (OSError, ValueError) as exc:
                print("dropped:", exc, flush=True)
                chunk = b""
            if not chunk:
                sel.unregister(conn)
                conn.close()
                clients -= 1


CROSS = ("0011000001100", "0001100011000", "0000110110000", "0000011100000",
         "0000011100000", "0000110110000", "0001100011000", "0011000001100")


def picture() -> np.ndarray:
    now = time.monotonic()
    if now - bad_load < 4:
        return np.array([[FULL if c == "1" else OFF for c in line] for line in CROSS], dtype=np.uint8)
    f = np.zeros(LEDS, dtype=np.uint8)
    for i in range(LEDS):
        if now - touched[i] < 0.15:
            f[i] = FULL
        elif any(mem[-(-i * shown // LEDS):-(-(i + 1) * shown // LEDS)]):
            f[i] = HALF
    return f.reshape(13, 8).T             # column by column, low addresses on the left


def status():
    """20 times a second: a new picture. A slow display never stops the memory."""
    while True:
        time.sleep(0.05)
        try:
            Bridge.call("draw", Frame(picture()).to_board_bytes(), timeout=2)
        except Exception as exc:
            print("status:", exc, flush=True)
            time.sleep(1)


threading.Thread(target=serve, daemon=True).start()
threading.Thread(target=status, daemon=True).start()
App.run()
