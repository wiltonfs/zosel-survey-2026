"""Add how men and women rated each face to analysis/faces.json.

Usage: python scripts/face_benchmark.py <london_faces_ratings.csv>
Source: DeBruine & Jones (2017), https://doi.org/10.6084/m9.figshare.5047666 (CC BY 4.0)
Run it again after build_faces.py, which rewrites that file.
"""
import json, sys
from pathlib import Path
import pandas as pd

file = Path(__file__).resolve().parent.parent / "analysis/faces.json"
sets, ratings = json.loads(file.read_text("utf8")), pd.read_csv(sys.argv[1])
by = {s: ratings[ratings.rater_sex == s] for s in ("male", "female")}
for s in sets.values():
    for face, v in s["faces"].items():
        col = "X" + face[1:]
        assert abs(ratings[col].mean() - v["mean"]) < .001, f"{face} doesn't match this file"
        v |= {"men": round(by["male"][col].mean(), 3), "women": round(by["female"][col].mean(), 3)}
file.write_text(json.dumps(sets, indent=1), "utf8")
print({k: len(v) for k, v in by.items()}, "raters")
