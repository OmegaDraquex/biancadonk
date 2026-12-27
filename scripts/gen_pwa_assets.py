"""Generates PWA icons and copies the 15 mastered Lo-Fi Rhodes WAVs into public/."""
from __future__ import annotations

import shutil
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICON_SRC = ROOT / "assets" / "icon.png"
RAW_SFX_DIR = ROOT / "modules" / "biancadonk-sound" / "android" / "src" / "main" / "res" / "raw"
PUBLIC_DIR = ROOT / "public"
SFX_DST_DIR = PUBLIC_DIR / "sfx"


def main() -> None:
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    SFX_DST_DIR.mkdir(parents=True, exist_ok=True)

    with Image.open(ICON_SRC) as src:
        rgba = src.convert("RGBA")

        # 180x180 opaque apple-touch-icon (iOS dislikes transparent corners)
        bg = Image.new("RGB", (180, 180), (0x1E, 0x16, 0x0E))
        resized_180 = rgba.resize((180, 180), Image.Resampling.LANCZOS)
        bg.paste(resized_180, (0, 0), mask=resized_180.split()[3])
        bg.save(PUBLIC_DIR / "apple-touch-icon.png", format="PNG", optimize=True)

        # 192x192 & 512x512 manifest icons
        for size in (192, 512):
            out = rgba.resize((size, size), Image.Resampling.LANCZOS)
            out.save(PUBLIC_DIR / f"icon-{size}.png", format="PNG", optimize=True)

    wavs = sorted(RAW_SFX_DIR.glob("bd_*.wav"))
    if not wavs:
        raise RuntimeError(f"No bd_*.wav files found in {RAW_SFX_DIR}")
    for wav in wavs:
        shutil.copy2(wav, SFX_DST_DIR / wav.name)

    # Ensure GitHub Pages serves _expo/ directory verbatim
    (PUBLIC_DIR / ".nojekyll").write_text("", encoding="utf-8")

    print(f"Generated apple-touch-icon.png, icon-192.png, icon-512.png, .nojekyll")
    print(f"Copied {len(wavs)} WAV files -> {SFX_DST_DIR}")


if __name__ == "__main__":
    main()
