"""Where do most people switch color names? Works it out from the xkcd color survey (about 3 million answers).

Usage: python scripts/color_benchmark.py <mainsurvey_sqldump.txt>   (https://blog.xkcd.com/2010/05/03/color-survey-results/)
For each "where does X become Y" slider, take survey answers near each point on the strip, count names
containing X or Y (not both), and find where the split crosses 50%. Writes analysis/color_boundaries.json.
"""
import json, re, sys, colorsys
from pathlib import Path
import numpy as np
root = Path(__file__).resolve().parent.parent
row = re.compile(rb"INTO \"answers\" VALUES\(\d+,\d+,[\d.]+,(\d+),(\d+),(\d+),'(.*)'\);")
words = [b"red", b"orange", b"yellow", b"green", b"blue", b"purple", b"pink"]
alias = {b"purple": (b"purple", b"violet"), b"red": (b"red",)}
rgb, has = [], []
for line in open(sys.argv[1], "rb"):
    m = row.search(line)
    if not m: continue
    name = m[4].lower(); toks = set(re.findall(rb"[a-z]+", name))
    flags = [any(a in toks for a in alias.get(w, (w,))) for w in words]
    if sum(flags) == 1: rgb.append((int(m[1]), int(m[2]), int(m[3]))); has.append(flags.index(True))
rgb, has = np.array(rgb, np.int16), np.array(has, np.int8); print(len(rgb), "usable names")
out = {}
for s in json.loads((root / "src/data/questions.json").read_text("utf8"))["sections"]:
    for q in s["questions"]:
        if q.get("mode") != "boundary": continue
        a, b = (words.index(q[k].lower().encode()) for k in ("left", "right"))
        ab = np.isin(has, (a, b)); C, H = rgb[ab], has[ab]; ts = np.linspace(0, 1, 41); share, num = [], []
        for t in ts:
            h, sat, l = (q["stops"][0][i] + (q["stops"][1][i] - q["stops"][0][i]) * t for i in range(3))
            c = np.array(colorsys.hls_to_rgb(h % 360 / 360, l / 100, sat / 100)) * 255
            near = ((C - c) ** 2).sum(1) < 26 ** 2
            num.append(int(near.sum())); share.append(float((H[near] == b).mean()) if near.sum() > 20 else np.nan)
        share = np.array(share); k = next(i for i in range(1, 41) if share[i] >= .5 > share[i - 1])
        t = ts[k - 1] + (0.5 - share[k - 1]) / (share[k] - share[k - 1]) * (ts[k] - ts[k - 1])
        out[q["id"]] = {"t": round(float(t), 4), "answers_nearby": num[k], "share_right": [None if np.isnan(x) else round(x, 3) for x in share.tolist()]}
        print(q["id"], "t=%.3f" % t, "hue=%.0f" % (q["stops"][0][0] + (q["stops"][1][0] - q["stops"][0][0]) * t), "n=%d" % num[k], [round(x, 2) for x in share[::5]])
json.dump(out, open(root / "analysis/color_boundaries.json", "w"))
