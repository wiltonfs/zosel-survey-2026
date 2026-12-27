"""Pick, crop and shrink the face sets from the Face Research Lab London Set.

Usage: python scripts/build_faces.py <folder with neutral.zip, smiling.zip, london_faces_info.csv, london_faces_ratings.csv>
Source: DeBruine & Jones (2017), https://doi.org/10.6084/m9.figshare.5047666 (CC BY 4.0)

Every set is one gender and one ethnic group, so nobody ranks across groups. Within a set we spread
the published average and favour faces the original raters disagreed about.
Writes public/media/faces/*.webp, src/data/faces.json (which faces are in which set, used by the quiz)
and analysis/faces.json (published averages, never shipped to respondents).
"""
import io, json, re, sys, zipfile
from pathlib import Path
import pandas as pd
from PIL import Image

src, root = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
info = pd.read_csv(src / "london_faces_info.csv", dtype={"face_id": str}).set_index("face_id")
ratings = pd.read_csv(src / "london_faces_ratings.csv")
info["mean"] = [ratings["X" + i].mean() for i in info.index]
info["sd"] = [ratings["X" + i].std() for i in info.index]

SETS = [  # name, ethnicity, gender, how many, photo type
    ("rank-wf", "white", "female", 6, "neutral"), ("rank-wm", "white", "male", 6, "neutral"),
    ("rank-bf", "black", "female", 5, "neutral"), ("rank-bm", "black", "male", 6, "neutral"),
    ("rank-ef", "east_asian", "female", 4, "neutral"), ("rank-em", "east_asian", "male", 5, "neutral"),
    ("rank-af", "west_asian", "female", 5, "neutral"), ("rank-am", "west_asian", "male", 5, "neutral"),
    ("rate-f", "white", "female", 6, "neutral"), ("rate-m", "white", "male", 6, "neutral"),
    ("trust", "white", "male", 6, "smiling"), ("charge", "white", "female", 6, "neutral"),
    ("roadtrip", "black", "male", 6, "smiling"),
]
used, sets = set(), {}
for name, eth, sex, n, photo in SETS:
    pool = info[(info.face_eth == eth) & (info.face_gender == sex)]
    pool = pool[~pool.index.isin(used)] if len(pool[~pool.index.isin(used)]) >= n else pool
    pool = pool.sort_values("mean")
    # Split the pool into n bands by average rating, then take the most disputed face from each.
    picks = [pool.iloc[round(k * len(pool) / n): round((k + 1) * len(pool) / n)]["sd"].idxmax() for k in range(n)]
    used |= set(picks)
    sets[name] = {"photo": photo, "faces": picks}

out = root / "public/media/faces"
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("*.webp"): old.unlink()
for photo, z in (("neutral", "neutral.zip"), ("smiling", "smiling.zip")):
    with zipfile.ZipFile(src / z) as zf:
        names = {re.search(r"(\d{3})_", Path(n).name).group(1): n for n in zf.namelist()
                 if n.lower().endswith(".jpg") and "__MACOSX" not in n and re.match(r"\d{3}_", Path(n).name)}
        for i in sorted({f for s in sets.values() if s["photo"] == photo for f in s["faces"]}):
            im = Image.open(io.BytesIO(zf.read(names[i]))).convert("RGB")
            w, h = im.size
            im = im.crop((int(w * .14), int(h * .10), int(w * .86), int(h * .82))).resize((420, 420), Image.LANCZOS)
            im.save(out / f"{photo[0]}{i}.webp", quality=80, method=6)
for s in sets.values():
    s["faces"] = {f"{s['photo'][0]}{i}": {"mean": round(info.loc[i, "mean"], 3), "sd": round(info.loc[i, "sd"], 3)} for i in s["faces"]}
json.dump(sets, open(root / "analysis/faces.json", "w"), indent=1)
json.dump({k: list(s["faces"]) for k, s in sets.items()}, open(root / "src/data/faces.json", "w"), indent=1)
for k, s in sets.items(): print(k, list(s["faces"]), [v["mean"] for v in s["faces"].values()])
