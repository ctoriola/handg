"""Trace the Hare & Grouse logo into clean vector paths.
Usage: python3 trace.py <logo-original.png> <outdir>
Writes monogram.svg and wordmark.svg (single-colour, tight bounds, black fill)."""
import sys, subprocess, re
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGB")).astype(float)
bg, gold = np.array([249, 246, 242.]), np.array([205, 154, 73.])
# coverage 0..1 = how far each pixel is from background towards gold (keeps anti-aliasing)
cov = np.clip(((im - bg) @ (gold - bg)) / ((gold - bg) @ (gold - bg)), 0, 1)

SCALE = 6
parts = {"monogram": (199 - 8, 584), "wordmark": (650, 762 + 8)}
for name, (y0, y1) in parts.items():
    band = (cov[y0:y1] * 255).astype(np.uint8)
    big = Image.fromarray(band).resize((band.shape[1] * SCALE, band.shape[0] * SCALE), Image.LANCZOS)
    bw = Image.fromarray(((np.asarray(big) < 128) * 255).astype(np.uint8)).convert("1")  # potrace traces black
    pbm = f"{out}/{name}.pbm"; bw.save(pbm)
    svg = f"{out}/{name}.svg"
    subprocess.run(["potrace", pbm, "-s", "--tight", "-t", "40", "-a", "1.0", "-O", "0.4", "-u", "10", "-o", svg], check=True)
    s = open(svg).read()
    w, h = re.search(r'width="([\d.]+)pt" height="([\d.]+)pt"', s).groups()
    print(name, w, h)
