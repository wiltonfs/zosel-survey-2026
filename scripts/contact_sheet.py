"""Make a labelled contact sheet of a media folder, for checking pictures by eye.
Usage: python scripts/contact_sheet.py <out.png> <folder> [folder ...]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw
files = [f for d in sys.argv[2:] for f in sorted(Path(d).glob("*.webp"))]
W, H, C = 170, 190, 9
sheet = Image.new("RGB", (W * C, H * ((len(files) + C - 1) // C)), "white")
d = ImageDraw.Draw(sheet)
for k, f in enumerate(files):
    im = Image.open(f).convert("RGB"); im.thumbnail((W - 6, H - 24))
    x, y = k % C * W, k // C * H
    sheet.paste(im, (x + 3, y + 3)); d.text((x + 4, y + H - 18), f"{f.parent.name[:4]}/{f.stem}"[:28], fill="black")
sheet.save(sys.argv[1]); print(len(files), "images")
