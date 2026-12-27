"""Tile the phone-test screenshots into sheets for review. Usage: python scripts/shots.py <out prefix> [per sheet]"""
import sys
from pathlib import Path
from PIL import Image
fs = sorted(Path("tests/out/phone").glob("*.jpg")); n = int(sys.argv[2]) if len(sys.argv) > 2 else 24
for k in range(0, len(fs), n):
    W, H, C = 293, 585, 8
    b = fs[k:k + n]; s = Image.new("RGB", (W * C, H * ((len(b) + C - 1) // C)), "#444")
    for i, f in enumerate(b): s.paste(Image.open(f).resize((W - 6, H - 6)), (i % C * W + 3, i // C * H + 3))
    s.save(f"{sys.argv[1]}{k // n:02d}.jpg", quality=80)
print(len(fs))
