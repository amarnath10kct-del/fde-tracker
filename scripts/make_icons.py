"""Draw the app icons (progress ring + check) as PNG/SVG with no third-party deps.

Usage: python scripts/make_icons.py   -> writes public/icon-192.png, icon-512.png, apple-touch-icon.png, icon.svg
"""
import math
import struct
import zlib
from pathlib import Path

PUBLIC = Path(__file__).resolve().parent.parent / "public"
BG = (11, 15, 20)
TRACK = (38, 48, 59)
ACCENT = (16, 185, 129)
ARC = 0.72  # fraction of ring filled


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def color_at(x, y):
    """x, y in 0..1 icon space."""
    cx, cy = x - 0.5, y - 0.5
    r = math.hypot(cx, cy)
    # check mark
    if min(seg_dist(x, y, 0.36, 0.51, 0.46, 0.61), seg_dist(x, y, 0.46, 0.61, 0.65, 0.40)) < 0.035:
        return ACCENT
    # ring
    if 0.26 <= r <= 0.33:
        ang = (math.atan2(cx, -cy) / (2 * math.pi)) % 1.0  # 0 at top, clockwise
        return ACCENT if ang <= ARC else TRACK
    return BG


def render(size, ss=3):
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    c = color_at((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size)
                    acc[0] += c[0]
                    acc[1] += c[1]
                    acc[2] += c[2]
            n = ss * ss
            row += bytes((acc[0] // n, acc[1] // n, acc[2] // n))
        rows.append(bytes(row))
    return b"".join(rows)


def write_png(path, size):
    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = render(size)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)
    print("wrote", path.name)


def write_svg(path):
    r = 0.295 * 512
    circ = 2 * math.pi * r
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="112" fill="#0b0f14"/>
<circle cx="256" cy="256" r="{r:.1f}" fill="none" stroke="#26303b" stroke-width="36"/>
<circle cx="256" cy="256" r="{r:.1f}" fill="none" stroke="#10b981" stroke-width="36"
  stroke-dasharray="{circ * ARC:.1f} {circ:.1f}" transform="rotate(-90 256 256)"/>
<path d="M184 261 L236 312 L333 205" fill="none" stroke="#10b981" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
"""
    path.write_text(svg, encoding="utf-8")
    print("wrote", path.name)


if __name__ == "__main__":
    PUBLIC.mkdir(exist_ok=True)
    write_png(PUBLIC / "icon-192.png", 192)
    write_png(PUBLIC / "icon-512.png", 512)
    write_png(PUBLIC / "apple-touch-icon.png", 180)
    write_svg(PUBLIC / "icon.svg")
