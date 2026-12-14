#!/usr/bin/env python3
"""Draw the app icons (a smiley on a square) as PNG files and favicon.ico. Standard library only."""
import struct
import zlib
from pathlib import Path

ICONS = Path(__file__).resolve().parent.parent / "icons"
BG = (47, 111, 222)
FACE = (246, 201, 69)
INK = (60, 40, 20)
SS = 3  # supersampling factor for smooth edges


def color_at(x, y):
    """x, y in [0, 1]. Maskable-safe: the face stays inside the central 80% circle."""
    dx, dy = x - 0.5, y - 0.5
    r2 = dx * dx + dy * dy
    if r2 > 0.30 ** 2:
        return BG
    for ex in (0.40, 0.60):  # eyes
        if (x - ex) ** 2 / 0.035 ** 2 + (y - 0.42) ** 2 / 0.055 ** 2 <= 1:
            return INK
    # smile: lower part of a ring
    sr2 = dx * dx + (y - 0.50) ** 2
    if y > 0.53 and 0.15 ** 2 <= sr2 <= 0.185 ** 2:
        return INK
    return FACE


def png(size):
    raw = bytearray()
    for py in range(size):
        raw.append(0)
        for px in range(size):
            acc = [0, 0, 0]
            for sy in range(SS):
                for sx in range(SS):
                    c = color_at((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size)
                    acc = [a + b for a, b in zip(acc, c)]
            raw.extend(round(a / SS / SS) for a in acc)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def ico(sizes):
    """Multi-size .ico with embedded PNG images (supported by all current browsers and OSes)."""
    images = [png(s) for s in sizes]
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = len(header) + 16 * len(images)
    entries = b""
    for size, data in zip(sizes, images):
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(data), offset)
        offset += len(data)
    return header + entries + b"".join(images)


for size in (192, 512):
    (ICONS / f"icon-{size}.png").write_bytes(png(size))
    print(f"Wrote icons/icon-{size}.png")

(ICONS.parent / "favicon.ico").write_bytes(ico([16, 32, 48]))
print("Wrote favicon.ico")
