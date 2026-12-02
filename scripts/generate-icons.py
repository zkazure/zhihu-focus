#!/usr/bin/env python3
"""Generate anti-aliased PNG icons for Zhihu Focus using Python stdlib only."""

from __future__ import annotations

import math
import os
import struct
import zlib

SIZES = (16, 32, 48, 96, 128)
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons")


def clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return low if value < low else high if value > high else value


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = clamp((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def rounded_box_sdf(px: float, py: float, half_size: float, radius: float) -> float:
    qx = abs(px) - (half_size - radius)
    qy = abs(py) - (half_size - radius)
    dx = max(qx, 0.0)
    dy = max(qy, 0.0)
    return math.hypot(dx, dy) + min(max(qx, qy), 0.0) - radius


def blend_rgba(
    dst_r: float,
    dst_g: float,
    dst_b: float,
    dst_a: float,
    src_r: float,
    src_g: float,
    src_b: float,
    src_a: float,
) -> tuple[float, float, float, float]:
    out_a = src_a + dst_a * (1.0 - src_a)
    if out_a <= 1e-9:
        return (0.0, 0.0, 0.0, 0.0)
    out_r = (src_r * src_a + dst_r * dst_a * (1.0 - src_a)) / out_a
    out_g = (src_g * src_a + dst_g * dst_a * (1.0 - src_a)) / out_a
    out_b = (src_b * src_a + dst_b * dst_a * (1.0 - src_a)) / out_a
    return (out_r, out_g, out_b, out_a)


def render_icon(size: int) -> bytes:
    """Render a size x size RGBA icon using 4x4 supersampling."""
    samples = 4
    inv_samples = 1.0 / (samples * samples)
    aa_px = 1.0 / size  # 1 pixel in normalized [0, 1] coordinates

    rows: list[bytes] = []
    for y in range(size):
        row = bytearray(1 + size * 4)
        row[0] = 0  # PNG filter type None
        for x in range(size):
            acc_r = 0.0
            acc_g = 0.0
            acc_b = 0.0
            acc_a = 0.0

            for sy in range(samples):
                ny = (y + (sy + 0.5) / samples) / size
                py = ny - 0.5
                for sx in range(samples):
                    nx = (x + (sx + 0.5) / samples) / size
                    px = nx - 0.5

                    # Outer squircle background: half-size 0.453, radius 0.219
                    box_dist = rounded_box_sdf(px, py, 0.453125, 0.21875)
                    bg_alpha = 1.0 - smoothstep(-aa_px * 0.75, aa_px * 0.75, box_dist)
                    if bg_alpha <= 0.0:
                        continue

                    # Diagonal slate-to-indigo gradient
                    grad_t = clamp((nx + ny) * 0.5)
                    r = lerp(30.0, 55.0, grad_t)
                    g = lerp(41.0, 48.0, grad_t)
                    b = lerp(59.0, 163.0, grad_t)
                    a = bg_alpha

                    # Subtle top-left highlight border inside squircle
                    inner_edge = abs(box_dist + aa_px * 0.9) - aa_px * 0.75
                    highlight_alpha = (1.0 - smoothstep(-aa_px * 0.6, aa_px * 0.6, inner_edge)) * 0.14 * bg_alpha
                    if highlight_alpha > 0.0:
                        r, g, b, a = blend_rgba(r, g, b, a, 224.0, 231.0, 255.0, highlight_alpha)

                    dist_center = math.hypot(px, py)

                    # Outer concentric focus ring: r = 0.265625, stroke = 0.0625
                    ring_dist = abs(dist_center - 0.265625) - 0.03125
                    ring_alpha = (1.0 - smoothstep(-aa_px * 0.75, aa_px * 0.75, ring_dist)) * 0.92 * bg_alpha
                    if ring_alpha > 0.0:
                        r, g, b, a = blend_rgba(r, g, b, a, 224.0, 231.0, 255.0, ring_alpha)

                    # Calm cyan-blue center dot: r = 0.09375
                    dot_dist = dist_center - 0.09375
                    dot_alpha = (1.0 - smoothstep(-aa_px * 0.75, aa_px * 0.75, dot_dist)) * bg_alpha
                    if dot_alpha > 0.0:
                        r, g, b, a = blend_rgba(r, g, b, a, 56.0, 189.0, 248.0, dot_alpha)

                    acc_r += r * a
                    acc_g += g * a
                    acc_b += b * a
                    acc_a += a

            avg_a = acc_a * inv_samples
            offset = 1 + x * 4
            if avg_a > 1e-6:
                row[offset] = int(clamp(round((acc_r * inv_samples) / avg_a), 0, 255))
                row[offset + 1] = int(clamp(round((acc_g * inv_samples) / avg_a), 0, 255))
                row[offset + 2] = int(clamp(round((acc_b * inv_samples) / avg_a), 0, 255))
                row[offset + 3] = int(clamp(round(avg_a * 255.0), 0, 255))
            else:
                row[offset : offset + 4] = b"\x00\x00\x00\x00"
        rows.append(bytes(row))

    return encode_png(size, size, b"".join(rows))


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def encode_png(width: int, height: int, raw_scanlines: bytes) -> bytes:
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw_scanlines, level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", idat)
        + png_chunk(b"IEND", b"")
    )


def main() -> None:
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    for size in SIZES:
        out_path = os.path.join(OUTPUT_DIR, f"icon-{size}.png")
        with open(out_path, "wb") as fp:
            fp.write(render_icon(size))
        print(f"Generated {out_path}")


if __name__ == "__main__":
    main()
