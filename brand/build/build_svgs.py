"""Compose the traced parts into the four logo lockups in four colours.
Usage: python3 build_svgs.py <trace dir> <out dir>"""
import sys, re, os, json

tr, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def part(name):
    s = open(f"{tr}/{name}.svg").read()
    w, h = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', s).groups())
    g = re.search(r"(<g transform=.*?</g>)", s, re.S).group(1).replace('fill="#000000"', '')
    return {"w": w, "h": h, "g": g}

M, W = part("monogram"), part("wordmark")
U = 6  # traced units per original pixel

def place(p, x, y, s=1.0):
    return f'<svg x="{x:.2f}" y="{y:.2f}" width="{p["w"]*s:.2f}" height="{p["h"]*s:.2f}" viewBox="0 0 {p["w"]:.3f} {p["h"]:.3f}">{p["g"]}</svg>'

layouts = {}
# Primary: the original stacked lockup, spacing measured from the supplied artwork
mx, wy = (357 - 73) * U, (658 - 199) * U
layouts["Primary"] = (W["w"], wy + W["h"], place(M, mx, 0) + place(W, 0, wy))
# Horizontal: monogram left, wordmark right, wordmark at the same scale, centred vertically
gap = M["w"] * 0.24
layouts["Horizontal"] = (M["w"] + gap + W["w"], M["h"], place(M, 0, 0) + place(W, M["w"] + gap, (M["h"] - W["h"]) / 2))
layouts["Monogram"] = (M["w"], M["h"], place(M, 0, 0))
layouts["Wordmark"] = (W["w"], W["h"], place(W, 0, 0))

COLOURS = {"Gold": "#CD9A49", "Green": "#031706", "White": "#FFFFFF", "Black": "#000000"}
meta = {}
for lname, (w, h, body) in layouts.items():
    meta[lname] = {"ratio": w / h}
    for cname, hexv in COLOURS.items():
        svg = (f'<?xml version="1.0" encoding="UTF-8"?>\n'
               f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}" width="{w/U:.1f}" height="{h/U:.1f}">\n'
               f'<title>Hare &amp; Grouse</title>\n<g fill="{hexv}">{body}</g>\n</svg>\n')
        open(f"{out}/HG-{lname}-{cname}.svg", "w").write(svg)
json.dump(meta, open(f"{out}/meta.json", "w"))
print(json.dumps(meta))
