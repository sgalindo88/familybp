"""Writes the app icons: a white heart above the monitor's colour bar, on black."""
import struct, zlib, pathlib

COLOURS = [(139, 195, 74), (251, 192, 45), (251, 140, 0), (229, 57, 53)]

def pixel(u, v):
    x, y = (u - 0.5) / 0.23, (0.40 - v) / 0.23
    if (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0:
        return (255, 255, 255)
    if 0.69 <= v <= 0.79:
        for i, colour in enumerate(COLOURS):
            left = 0.23 + i * 0.14
            if left <= u <= left + 0.11:
                return colour
    return (0, 0, 0)

def png(size):
    rows = b"".join(
        b"\0" + b"".join(bytes(pixel((i + .5) / size, (j + .5) / size)) for i in range(size))
        for j in range(size))
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))

out = pathlib.Path(__file__).resolve().parent.parent / "public"
for name, size in [("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)]:
    (out / name).write_bytes(png(size))
