"""Build-time museum art luminance normalization for BDonk's 40 collectible WebP plates.

Targets a cohesive dark-mode museum luminance band (mean linear L in [0.105, 0.155],
max(mean_L)/min(mean_L) <= 1.8x) while eliminating white-ground engraving glare
(e.g., James Clerk Maxwell) and lifting crushed dark oils (e.g., Galileo) with a
subtle radial vignette. Re-encodes WebPs under 900 KB total.
"""
from __future__ import annotations

import math
import os
import sys
from pathlib import Path
from typing import Tuple

import numpy as np
from PIL import Image

COLLECTIBLES_DIR = Path(__file__).resolve().parent.parent / "assets" / "collectibles"
TARGET_MIN_L = 0.105
TARGET_MAX_L = 0.155
TARGET_MID_L = 0.130
MAX_SPREAD = 1.80
MAX_TOTAL_BYTES = 900 * 1024


def srgb_to_linear(arr: np.ndarray) -> np.ndarray:
    x = np.clip(arr, 0.0, 1.0)
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(arr: np.ndarray) -> np.ndarray:
    x = np.clip(arr, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * (x ** (1.0 / 2.4)) - 0.055)


def luminance_stats(rgb_u8: np.ndarray) -> Tuple[float, float]:
    srgb = rgb_u8.astype(np.float32) / 255.0
    lin = srgb_to_linear(srgb)
    lum = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    y_prime = 0.299 * rgb_u8[..., 0] + 0.587 * rgb_u8[..., 1] + 0.114 * rgb_u8[..., 2]
    return float(lum.mean()), float(y_prime.std())


def radial_vignette(h: int, w: int, strength: float = 0.16) -> np.ndarray:
    yy, xx = np.mgrid[0:h, 0:w]
    ny = (yy - (h - 1) / 2.0) / (h / 2.0)
    nx = (xx - (w - 1) / 2.0) / (w / 2.0)
    r2 = nx * nx + ny * ny
    # Gentle edge falloff starting around r=0.55
    mask = 1.0 - strength * np.clip((r2 - 0.30) / 1.70, 0.0, 1.0)
    return mask[..., None].astype(np.float32)


def normalize_plate(img: Image.Image) -> Tuple[Image.Image, str, float, float, float]:
    rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)
    before_l, before_std = luminance_stats(rgb)
    srgb = rgb.astype(np.float32) / 255.0
    lin = srgb_to_linear(srgb)

    if before_l > 0.20:
        profile = "engraving-light"
        # Warm archival matte multiply to tame white-ground glare
        warm_tint = np.array([1.0, 0.96, 0.88], dtype=np.float32)
        lin = lin * warm_tint
        # Pull exposure down smoothly toward ~0.145
        target = 0.142
        lin = lin * (target / max(1e-4, float((0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]).mean())))
        # Very soft highlight rolloff so paper whites feel velvety
        lin = lin / (1.0 + 0.9 * lin) * 1.45
    elif before_l < 0.085:
        profile = "oil-dark"
        # Black-point lift (0 -> ~14/255 in sRGB) + gentle gamma lift
        srgb_lifted = (14.0 / 255.0) + srgb * ((255.0 - 14.0) / 255.0)
        lin = srgb_to_linear(srgb_lifted)
        cur_l = float((0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]).mean())
        gamma = math.log(0.115) / math.log(max(1e-4, min(0.95, cur_l)))
        gamma = float(np.clip(gamma, 0.55, 0.98))
        lin = np.power(np.clip(lin, 0.0, 1.0), gamma)
    elif before_std < 28.0:
        profile = "painting-flat"
        # Subtle S-curve contrast boost around mean
        mu = float(srgb.mean())
        srgb_c = np.clip((srgb - mu) * 1.18 + mu, 0.0, 1.0)
        lin = srgb_to_linear(srgb_c)
    else:
        profile = "balanced"

    # Subtle shared museum vignette
    h, w, _ = lin.shape
    lin = np.clip(lin * radial_vignette(h, w, strength=0.14), 0.0, 1.0)

    # Final bounded mean_L convergence into [0.110, 0.148]
    for _ in range(4):
        lum = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
        cur_l = float(lum.mean())
        if TARGET_MIN_L + 0.005 <= cur_l <= TARGET_MAX_L - 0.005:
            break
        desired = 0.115 if cur_l < TARGET_MIN_L + 0.005 else 0.145
        scale = desired / max(1e-4, cur_l)
        if scale > 1.0:
            # Lift gently with slight black floor bump to preserve dark detail
            srgb_tmp = linear_to_srgb(lin)
            srgb_tmp = np.clip(srgb_tmp * (scale ** 0.42) + 0.015, 0.0, 1.0)
            lin = srgb_to_linear(srgb_tmp)
        else:
            lin = np.clip(lin * scale, 0.0, 1.0)

    out_srgb = linear_to_srgb(lin)
    out_u8 = np.clip(np.round(out_srgb * 255.0), 0, 255).astype(np.uint8)
    after_l, _ = luminance_stats(out_u8)
    return Image.fromarray(out_u8, mode="RGB"), profile, before_l, after_l, before_std


def main() -> int:
    if not COLLECTIBLES_DIR.exists():
        print(f"Missing directory: {COLLECTIBLES_DIR}", file=sys.stderr)
        return 1

    files = sorted(COLLECTIBLES_DIR.glob("*.webp"))
    if not files:
        print("No WebP files found", file=sys.stderr)
        return 1

    print(f"Normalizing {len(files)} collectible WebPs in {COLLECTIBLES_DIR}")
    print(f"{'Card':<26} {'Profile':<16} {'Before L':>9} {'After L':>9} {'Std':>6} {'KB':>6}")
    print("-" * 78)

    after_ls = []
    before_ls = []
    total_bytes = 0
    quality = 72

    for fp in files:
        with Image.open(fp) as im:
            out_im, profile, b_l, a_l, b_std = normalize_plate(im)
        out_im.save(fp, format="WEBP", quality=quality, method=6)
        sz = os.path.getsize(fp)
        total_bytes += sz
        before_ls.append(b_l)
        after_ls.append(a_l)
        print(f"{fp.stem:<26} {profile:<16} {b_l:>9.4f} {a_l:>9.4f} {b_std:>6.1f} {sz/1024:>6.1f}")

    # Re-encode lower if over 900 KB budget
    if total_bytes > MAX_TOTAL_BYTES:
        print(f"\nTotal {total_bytes/1024:.1f} KB > 900 KB, re-encoding at q=64...")
        total_bytes = 0
        for fp in files:
            with Image.open(fp) as im:
                im.convert("RGB").save(fp, format="WEBP", quality=64, method=6)
            total_bytes += os.path.getsize(fp)

    b_spread = max(before_ls) / max(1e-6, min(before_ls))
    a_spread = max(after_ls) / max(1e-6, min(after_ls))
    print("-" * 78)
    print(f"Before L range: {min(before_ls):.4f} .. {max(before_ls):.4f} (spread {b_spread:.2f}x)")
    print(f"After  L range: {min(after_ls):.4f} .. {max(after_ls):.4f} (spread {a_spread:.2f}x)")
    print(f"Total WebP size: {total_bytes/1024:.1f} KB ({total_bytes} bytes)")

    if a_spread > MAX_SPREAD:
        print(f"FAIL: spread {a_spread:.2f}x > {MAX_SPREAD:.2f}x", file=sys.stderr)
        return 2
    if total_bytes > MAX_TOTAL_BYTES:
        print(f"FAIL: total size {total_bytes} > {MAX_TOTAL_BYTES}", file=sys.stderr)
        return 3
    print("PASS: museum luminance spread & byte budget met!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
