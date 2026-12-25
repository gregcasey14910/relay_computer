"""The picture on the CYD's display: 240 x 320 pixels, sent in tiles (Master/cyd_mirror.cpp)."""

from __future__ import annotations

import base64

W, H = 240, 320
TILE_W, TILE_H = 16, 8
ACROSS = W // TILE_W
TILES = ACROSS * (H // TILE_H)


def rgb(c: int) -> bytes:
    """RGB565 -> three bytes."""
    r, g, b = c >> 11, c >> 5 & 63, c & 31
    return bytes((r << 3 | r >> 2, g << 2 | g >> 4, b << 3 | b >> 2))


class Screen:
    """What the PC knows of the picture."""

    def __init__(self) -> None:
        self.pixels = bytearray(W * H * 3)

    def tiles(self, data: bytes) -> None:
        """One message. Raises ValueError or IndexError if it makes no sense."""
        at = 0
        while at < len(data):
            tile, n = data[at] << 8 | data[at + 1], data[at + 2]
            at += 3
            count = 1
            if n == 0:
                count, n = data[at], 1
                at += 1
            colours = [rgb(data[at + 2 * i] << 8 | data[at + 2 * i + 1]) for i in range(n)]
            at += 2 * n
            if tile + count > TILES or n > 16:
                raise ValueError("no such tile")
            if n == 1:
                row = colours[0] * TILE_W
                for t in range(tile, tile + count):
                    self._put(t, [row] * TILE_H)
                continue
            bits = 1 if n == 2 else 2 if n <= 4 else 4
            size = TILE_W * bits // 8
            lines = []
            for _ in range(TILE_H):
                v = int.from_bytes(data[at:at + size], "big")
                at += size
                lines.append(b"".join(colours[v >> bits * (TILE_W - 1 - x) & (1 << bits) - 1] for x in range(TILE_W)))
            self._put(tile, lines)

    def _put(self, tile: int, lines: list[bytes]) -> None:
        start = (tile // ACROSS * TILE_H * W + tile % ACROSS * TILE_W) * 3
        for i, line in enumerate(lines):
            a = start + i * W * 3
            self.pixels[a:a + len(line)] = line


# --- for the simulated CYD: draws text as the CYD does, and packs tiles the same way ---------------
# The 5 x 7 font of the Adafruit GFX library (BSD licence), characters 32 to 126, a byte per column
FONT = base64.b64decode(
    "AAAAAAAAAF8AAAAHAAcAFH8UfxQkKn8qEiMTCGRiNklWIFAACAcDAAAcIkEAAEEiHAAqHH8cKggIPggIAIBwMAAICAgI"
    "CAAAYGAAIBAIBAI+UUlFPgBCf0AAcklJSUYhQUlNMxgUEn8QJ0VFRTk8SklJMUEhEQkHNklJSTZGSUkpHgAAFAAAAEA0"
    "AAAACBQiQRQUFBQUAEEiFAgCAVkJBj5BXVlOfBIREnx/SUlJNj5BQUEif0FBQT5/SUlJQX8JCQkBPkFBUXN/CAgIfwBB"
    "f0EAIEBBPwF/CBQiQX9AQEBAfwIcAn9/BAgQfz5BQUE+fwkJCQY+QVEhXn8JGSlGJklJSTIDAX8BAz9AQEA/HyBAIB8/"
    "QDhAP2MUCBRjAwR4BANhWUlNQwB/QUFBAgQIECAAQUFBfwQCAQIEQEBAQEAAAwcIACBUVHhAfyhERDg4REREKDhERCh/"
    "OFRUVBgACH4JAhikpJx4fwgEBHgARH1AACBAQD0AfxAoRAAAQX9AAHwEeAR4fAgEBHg4REREOPwYJCQYGCQkGPx8CAQE"
    "CEhUVFQkBAQ/RCQ8QEAgfBwgQCAcPEAwQDxEKBAoREyQkJB8RGRUTEQACDZBAAAAdwAAAEE2CAACAQIEAg==")


class Drawing:
    def __init__(self) -> None:
        self.px = [[0] * W for _ in range(H)]
        self.sent: list = [None] * TILES

    def rect(self, x: int, y: int, w: int, h: int, c: int) -> None:
        for row in self.px[max(0, y):y + h]:
            row[x:min(W, x + w)] = [c] * (min(W, x + w) - x)

    def text(self, x: int, y: int, text: str, c: int, size: int = 1) -> None:
        for ch in text:
            if x + 6 * size > W:
                return
            for col in range(6):
                bits = FONT[(ord(ch) - 32) * 5 + col] if col < 5 else 0
                for row in range(8):
                    self.rect(x + col * size, y + row * size, size, size, c if bits >> row & 1 else 0)
            x += 6 * size

    def changes(self) -> list[bytes]:
        """Messages for every tile that is not what was sent last."""
        out, now = [], b""
        for t in range(TILES):
            x, y = t % ACROSS * TILE_W, t // ACROSS * TILE_H
            block = [v for row in self.px[y:y + TILE_H] for v in row[x:x + TILE_W]]
            if block == self.sent[t]:
                continue
            self.sent[t] = block
            colours = list(dict.fromkeys(block))
            n = len(colours)
            data = t.to_bytes(2, "big") + (bytes((0, 1)) if n == 1 else bytes((n,)))
            data += b"".join(c.to_bytes(2, "big") for c in colours)
            if n > 1:
                bits = 1 if n == 2 else 2 if n <= 4 else 4
                v = 0
                for p in block:
                    v = v << bits | colours.index(p)
                data += v.to_bytes(TILE_W * TILE_H * bits // 8, "big")
            if len(now) + len(data) > 114:
                out.append(now)
                now = b""
            now += data
        return out + ([now] if now else [])
