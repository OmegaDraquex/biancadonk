"""Builds full-bleed 1024x1024 legacy, adaptive (bg/fg/monochrome), splash, and favicon icons."""
import os
from PIL import Image, ImageFilter

SRC = r"C:\Users\MonsterPC\.gemini\antigravity\brain\a2e64160-279c-4f0d-8fd7-8ab890134832\.user_uploaded\media_1798310875916_87c67c73.png"
OUT = r"C:\Users\MonsterPC\mathapp\assets"
os.makedirs(OUT, exist_ok=True)

src = Image.open(SRC).convert("RGBA")
w, h = src.size
print(f"Source size: {w}x{h}, mode={src.mode}")

# Sample edge colors to build a smooth vertical bronze-to-gold background
# Top edge center pixel and bottom edge center pixel
top_px = src.getpixel((w // 2, 10))[:3]
bot_px = src.getpixel((w // 2, h - 10))[:3]
mid_px = src.getpixel((w // 2, int(h * 0.62)))[:3]
print(f"Sampled top={top_px} mid={mid_px} bot={bot_px}")

# Build a 1024x1024 full-bleed seamless background by resizing the center crop & extending edge bands
full_bg = Image.new("RGB", (1024, 1024), top_px)
px = full_bg.load()
for y in range(1024):
    # Top 60% dark bronze matching upper rounded corners, lower 40% gold matching base
    if y < 600:
        t = y / 600.0
        r = int(top_px[0] * (1 - t) + top_px[0] * t)
        g = int(top_px[1] * (1 - t) + top_px[1] * t)
        b = int(top_px[2] * (1 - t) + top_px[2] * t)
    else:
        t = (y - 600) / 423.0
        r = int(bot_px[0] * (0.95 + 0.05 * t))
        g = int(bot_px[1] * (0.95 + 0.05 * t))
        b = int(bot_px[2] * (0.95 + 0.05 * t))
    row_col = (min(255, r), min(255, g), min(255, b))
    for x in range(1024):
        px[x, y] = row_col

# Smooth edge-extension: resize source to 1024x1024, fill transparent corners with nearest non-transparent row color
src_1024 = src.resize((1024, 1024), Image.Resampling.LANCZOS)
sp = src_1024.load()

bg_extended = full_bg.copy()
bp = bg_extended.load()
for y in range(1024):
    # Find leftmost and rightmost opaque pixels on this row
    left_x = None
    right_x = None
    for x in range(1024):
        if sp[x, y][3] > 200:
            left_x = x
            break
    for x in range(1023, -1, -1):
        if sp[x, y][3] > 200:
            right_x = x
            break
    if left_x is not None and right_x is not None:
        lc = sp[left_x, y][:3]
        rc = sp[right_x, y][:3]
        for x in range(0, left_x):
            bp[x, y] = lc
        for x in range(right_x + 1, 1024):
            bp[x, y] = rc

# Composite full-bleed icon.png (zero transparent corner wedges!)
icon_full = Image.alpha_composite(bg_extended.convert("RGBA"), src_1024).convert("RGB")
icon_full.save(os.path.join(OUT, "icon.png"), "PNG")

# Adaptive background (edge-extended dark bronze -> gold gradient matching artwork edges)
bg_extended.save(os.path.join(OUT, "android-icon-background.png"), "PNG")

# Adaptive foreground: gently crop inside original rounded box & scale to 84% inside 1024x1024
# composite cleanly with circular/squircle-safe inset so wings & gems never clip!
fg_canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
inner = src_1024.crop((40, 40, 984, 984)).resize((820, 820), Image.Resampling.LANCZOS)
# Better: keep full rounded art scaled to 860x860 centered on transparent?
# Wait: since bg_extended matches edge colors, using full-bleed icon inside a 108% zoom
# on foreground gives seamless edge-to-edge on ALL Android masks without double-rounded borders!
fg_inner = icon_full.resize((880, 880), Image.Resampling.LANCZOS)
# Soft feathered mask on outer edge so it blends seamlessly into android-icon-background
mask = Image.new("L", (880, 880), 255)
mp = mask.load()
fade = 28
for y in range(880):
    for x in range(880):
        d = min(x, y, 879 - x, 879 - y)
        if d < fade:
            mp[x, y] = int(255 * (d / fade))
mask = mask.filter(ImageFilter.GaussianBlur(radius=4))
fg_canvas.paste(fg_inner, (72, 72), mask)
fg_canvas.save(os.path.join(OUT, "android-icon-foreground.png"), "PNG")

# Splash icon (rounded art with transparency)
src_1024.save(os.path.join(OUT, "splash-icon.png"), "PNG")

# Favicon (48x48)
icon_full.resize((48, 48), Image.Resampling.LANCZOS).save(os.path.join(OUT, "favicon.png"), "PNG")

# Android 13+ monochrome themed icon (crisp white silhouette of bright emblems)
gray = icon_full.convert("L")
mono = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
gp = gray.load()
mop = mono.load()
for y in range(1024):
    for x in range(1024):
        lum = gp[x, y]
        if lum > 78:
            mop[x, y] = (255, 255, 255, min(255, int((lum - 78) * 3.0)))
# Scale to safe zone
mono_safe = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
mono_inner = mono.resize((740, 740), Image.Resampling.LANCZOS)
mono_safe.paste(mono_inner, (142, 142), mono_inner)
mono_safe.save(os.path.join(OUT, "android-icon-monochrome.png"), "PNG")

print("Generated all icons successfully!")
