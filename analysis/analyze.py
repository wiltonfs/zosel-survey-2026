"""Turn the saved answers into a page of charts.

Usage: python analysis/analyze.py [data folder] [output folder]     (defaults: data, analysis/out)
Reads answers.csv and raw/family_answers.csv. Writes index.html, similarity.csv and pca_overall.csv.

What the page may show: tastes by name. For answers about family members it shows averages and overall
patterns only, never who ranked whom. That is what respondents were told, so keep it that way.
"""
import colorsys, html, io, json, re, sys, unicodedata
from pathlib import Path
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
import numpy as np, pandas as pd
from scipy.cluster.hierarchy import dendrogram, linkage
from scipy.spatial.distance import squareform
from scipy.stats import spearmanr

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "analysis/out"
OUT.mkdir(parents=True, exist_ok=True)
load = lambda p: json.loads((ROOT / p).read_text("utf8"))
content, people = load("src/data/questions.json"), load("src/data/people.json")
bench, faces, bounds = load("analysis/benchmarks.json"), load("analysis/faces.json"), load("analysis/color_boundaries.json")
Q = {q["id"]: {**q, "section": s["id"]} for s in content["sections"] for q in s["questions"]}
SECTION = {s["id"]: s["name"] for s in content["sections"]}
NAME = {p["id"]: p["name"] for p in people}
INK, SOFT, GRID, BLUE, ORANGE, PALE = "#191919", "#666666", "#e4e4e4", "#257de0", "#f47230", "#b6d5f8"
SEQ = LinearSegmentedColormap.from_list("seq", ["#f4f9ff", "#9dc8f7", "#338ced", "#0e3d7e"])
plt.rcParams.update({"font.family": "Segoe UI" if sys.platform == "win32" else "sans-serif", "font.size": 11, "text.color": INK, "axes.labelcolor": SOFT, "xtick.color": SOFT, "ytick.color": INK,
                     "axes.edgecolor": GRID, "axes.spines.top": False, "axes.spines.right": False, "axes.titleweight": "bold", "axes.titlelocation": "left", "svg.fonttype": "path"})

read = lambda f: pd.read_csv(f, dtype={"value": str, "item": str}, keep_default_na=False)
df = pd.concat([read(DATA / "answers.csv"), read(DATA / "raw/family_answers.csv")], ignore_index=True)
df = df[df.question.isin(Q)]
times = df.drop_duplicates(["user", "question"])
df = df[df.value != "SKIPPED"]
users = [p["id"] for p in people if p["id"] in set(df.user)]
if len(users) < 3: sys.exit(f"Only {len(users)} people have answers so far. Need at least 3.")
status = df.drop_duplicates("user").set_index("user").status

# ---------- answers -> numbers between 0 and 1 ----------
def lab(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    x = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]) @ c / np.array([.9505, 1, 1.089])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])
def features(q, g):
    """One question's answers as {column: Series over users}."""
    p = g.pivot(index="user", columns="item", values="value"); t = q["type"]
    if t == "rank":
        p = p.astype(float); n = p.shape[1]; return 1 - (p - 1) / max(1, n - 1)
    if t == "slider":
        rows = {r["id"]: r for r in q["rows"]}
        return p.astype(float).apply(lambda c: (c - rows[c.name].get("min", 0)) / (rows[c.name].get("max", 100) - rows[c.name].get("min", 0)))
    if t == "gradient": return p[["t"]].astype(float)
    if t == "map": return p.astype(float) / 100
    if t == "rate": return (p.astype(float) - 1) / 6
    if t in ("wheel", "assign"):
        out = {}
        for c in (["hex"] if t == "wheel" else p.columns):
            L = p[c].dropna().map(lab)
            for k, ch in enumerate("Lab"): out[f"{c}.{ch}"] = L.map(lambda v: v[k] / 100 + (.5 if k else 0))
        return pd.DataFrame(out)
    return pd.get_dummies(p.stack().rename_axis(["user", "item"]).reset_index(name="v").assign(k=lambda d: d["item"] + "=" + d["v"]).set_index("user").k).astype(float).groupby(level=0).max().reindex(p.index)

blocks = {}
for qid, q in Q.items():
    g = df[df.question == qid]
    if q["id"] == "gear" or g.user.nunique() < 3: continue   # gear is equipment, not taste
    f = features(q, g).reindex(users)
    f = f.fillna(f.mean())                                    # a skipped question counts as average
    blocks[qid] = (f - f.mean()) / np.sqrt(f.shape[1])        # every question carries equal weight
def matrix(ids):
    """Join questions so each section carries equal weight, however many questions it has."""
    secs = {}
    for i in ids: secs.setdefault(Q[i]["section"], []).append(blocks[i].add_prefix(i + ":"))
    return pd.concat([b / np.sqrt(len(bs)) for bs in secs.values() for b in bs], axis=1)
def pca(X):
    U, S, V = np.linalg.svd(X.values, full_matrices=False)
    s = np.sign(V[np.arange(len(V)), np.abs(V).argmax(1)]); s[s == 0] = 1
    return U * S * s, V * s[:, None], S ** 2 / max(1e-12, (S ** 2).sum())
def similarity(X):
    """How alike two people are, 0 to 100, scaled between the most different and most alike pair."""
    D = np.sqrt(((X.values[:, None] - X.values[None]) ** 2).sum(-1)); off = D[~np.eye(len(D), dtype=bool)]
    return pd.DataFrame(np.where(np.eye(len(D)) == 1, np.nan, 100 * (off.max() - D) / max(1e-9, off.max() - off.min())), X.index, X.index), D

about_family = [i for i in blocks if Q[i].get("about") == "family"]
label = {}
for q in Q.values():
    src = q.get("items") or q.get("rows") or q.get("targets") or []
    for x in src if isinstance(src, list) else []:
        l = x.split(" | ")[0] if isinstance(x, str) else x.get("font") or x.get("label") or f"{x.get('left', '')} / {x.get('right', '')}"
        s = "".join(c for c in unicodedata.normalize("NFD", l) if not unicodedata.combining(c)).lower().replace("&", "and")
        label[x["id"] if isinstance(x, dict) and "id" in x else re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’.]", "", s)).strip("-")] = l if l != l.lower() else l.replace("-", " ").capitalize()
def pretty(col):
    qid, item = col.split(":", 1); base = item.split(".")[0].split("=")[0]
    what = NAME.get(base) or label.get(base) or base.replace("-", " ").capitalize()
    if "=" in item: v = item.split("=")[1]; what = NAME.get(v, v.replace("-", " ")) + ("" if base == "choice" else f" ({base.replace('-', ' ')})")
    return f"{what} · {Q[qid]['title'].rstrip('?…')}"

# ---------- drawing ----------
page = []
def add(title, text, fig=None, table=None):
    body = f"<h2>{html.escape(title)}</h2><p>{text}</p>"
    if fig is not None:
        b = io.StringIO(); fig.savefig(b, format="svg", bbox_inches="tight", facecolor="white"); plt.close(fig)
        body += f'<div class="fig" role="img" aria-label="{html.escape(title)}">{b.getvalue()[b.getvalue().index("<svg"):]}</div>'
    if table is not None: body += '<div class="scroll">' + table.to_html(border=0, index=True, na_rep="–", escape=True) + "</div>"
    page.append(f"<section>{body}</section>")
def dots(ax, xy, names, var, title, size=60, fs=11):
    """Named dots. Each name takes the nearest free spot, with a thin line back to its dot if it had to move away."""
    w, h = ax.get_window_extent().width / ax.figure.dpi * 72, ax.get_window_extent().height / ax.figure.dpi * 72
    lo, hi = np.minimum(xy.min(0), 0), np.maximum(xy.max(0), 0); span = np.maximum(hi - lo, 1e-9)
    ax.set_xlim(lo[0] - .12 * span[0], hi[0] + .3 * span[0]); ax.set_ylim(lo[1] - .16 * span[1], hi[1] + .16 * span[1])
    ax.axhline(0, color=GRID, lw=1, zorder=0); ax.axvline(0, color=GRID, lw=1, zorder=0)
    ax.scatter(xy[:, 0], xy[:, 1], s=size, color=BLUE, edgecolor="white", linewidth=1.5, zorder=3)
    x0, x1 = ax.get_xlim(); y0, y1 = ax.get_ylim()
    pt = np.c_[(xy[:, 0] - x0) / (x1 - x0) * w, (xy[:, 1] - y0) / (y1 - y0) * h]; r = np.sqrt(size) / 2 + 2
    boxes = [(p[0] - r, p[1] - r, p[0] + r, p[1] + r) for p in pt]; size_of = lambda n: (len(n) * fs * .56, fs * 1.15)
    hit = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
    for i in np.argsort(-pt[:, 0]):
        tw, th = size_of(names[i]); options = []
        for d in (0, 8, 16, 26, 38, 52, 68, 86):
            for ang in np.linspace(0, 2 * np.pi, 16, endpoint=False):
                cx, cy = pt[i, 0] + np.cos(ang) * (r + d + tw / 2 + 1), pt[i, 1] + np.sin(ang) * (r + d + th / 2)
                box = (cx - tw / 2, cy - th / 2, cx + tw / 2, cy + th / 2)
                out = box[0] < 0 or box[2] > w or box[1] < 0 or box[3] > h
                options.append((1000 * (sum(hit(box, o) for o in boxes) + out) + d, cx, cy, d, box))
        _, cx, cy, d, box = min(options, key=lambda o: o[0]); boxes.append(box)
        ax.annotate(names[i], (pt[i, 0] / w, pt[i, 1] / h), (cx / w, cy / h), "axes fraction", "axes fraction", fontsize=fs, ha="center", va="center", zorder=4,
                    arrowprops=dict(arrowstyle="-", color="#a8a8a8", lw=.8, shrinkA=0, shrinkB=np.sqrt(size) / 2 + 1) if d else None)
    ax.set_xticks([]); ax.set_yticks([]); ax.set_title(title, fontsize=fs + 1); ax.set_xlabel(f"PC1 · {var[0]:.0%}", fontsize=fs - 1); ax.set_ylabel(f"PC2 · {var[1]:.0%}", fontsize=fs - 1)
def ends(V, cols, k, n=5):
    """What pulls people to either end. Only ranked or slid tastes: an answer about a family member, next to a map
    of who sits where, would give away who said it."""
    ok = [i for i, c in enumerate(cols) if Q[c.split(":")[0]].get("about") != "family" and Q[c.split(":")[0]]["section"] != "crystal" and Q[c.split(":")[0]]["type"] in ("rank", "slider") and not Q[c.split(":")[0]].get("faces")]
    o = np.array(ok)[np.argsort(V[k][ok])]; return "; ".join(html.escape(pretty(cols[i])) for i in o[::-1][:n]), "; ".join(html.escape(pretty(cols[i])) for i in o[:n])
names = [NAME[u] for u in users]

# 1. Overall map
X = matrix(blocks); P, V, var = pca(X)
pd.DataFrame(P[:, :4], index=names, columns=["PC1", "PC2", "PC3", "PC4"]).round(4).to_csv(OUT / "pca_overall.csv")
fig, ax = plt.subplots(figsize=(8, 6.4)); dots(ax, P, names, var, "")
r1, l1 = ends(V, X.columns, 0); u2, d2 = ends(V, X.columns, 1)
add("Everyone, on one map", f"All {len(blocks)} questions squeezed into two directions. People close together answered alike. These two directions hold {var[0] + var[1]:.0%} of all the differences between you, so the map shows only part of the picture."
    f"<br><b>Right side leans:</b> {r1}.<br><b>Left:</b> {l1}.<br><b>Top:</b> {u2}.<br><b>Bottom:</b> {d2}.", fig)

# 2. Who is like whom
taste = [i for i in blocks if i not in about_family]
sim, D = similarity(matrix(taste)); sim.index = sim.columns = names; sim.round(1).to_csv(OUT / "similarity.csv")
Z = linkage(squareform(D, checks=False), "average"); order = dendrogram(Z, no_plot=True)["leaves"]
fig, (a, b) = plt.subplots(1, 2, figsize=(12, 5.6), gridspec_kw={"width_ratios": [1.5, 1], "wspace": .35})
M = sim.values[np.ix_(order, order)]; a.imshow(np.nan_to_num(M, nan=0), cmap=SEQ, vmin=0, vmax=100)
for i in range(len(order)):
    for j in range(len(order)):
        if i == j: a.add_patch(plt.Rectangle((j - .5, i - .5), 1, 1, color="#f1f1f1"))
        else: a.text(j, i, f"{M[i, j]:.0f}", ha="center", va="center", fontsize=9.5, color="white" if M[i, j] > 52 else INK)
a.set_xticks(range(len(order)), [names[i] for i in order], rotation=40, ha="right", color=INK); a.set_yticks(range(len(order)), [names[i] for i in order]); a.set_title("Similarity (100 = the closest pair)")
a.tick_params(length=0); [s.set_visible(False) for s in a.spines.values()]
dendrogram(Z, labels=names, orientation="left", ax=b, color_threshold=0, above_threshold_color=SOFT); b.set_title("Family tree, by taste"); b.set_xticks([]); b.spines["bottom"].set_visible(False)
best = sim.idxmax()
guess = df[(df.question == "twin")].set_index("user").value.map(NAME)
tw = pd.DataFrame({"Closest match": best, "They guessed": [guess.get(u) for u in users]}, index=names)
tw["Right?"] = ["yes" if x == y else "" for x, y in zip(tw["Closest match"], tw["They guessed"])]
pair = sim.stack().idxmax(); far = sim.stack().idxmin(); odd = sim.mean().idxmin()
add("Taste twins", f"<b>{pair[0]} and {pair[1]}</b> are the closest pair. <b>{far[0]} and {far[1]}</b> are the furthest apart. The most unusual taste overall belongs to <b>{odd}</b>. Tastes only; answers about family members aren’t counted here.", fig, tw)

# 3. A map per section
secs = [s for s in SECTION if s != "crystal" and sum(Q[i]["section"] == s for i in blocks) >= 2]
fig, axs = plt.subplots(int(np.ceil(len(secs) / 3)), 3, figsize=(13, 4.3 * np.ceil(len(secs) / 3)), gridspec_kw={"hspace": .28, "wspace": .12}); rows = {}
for ax in axs.flat: ax.set_visible(False)
for ax, s in zip(axs.flat, secs):
    Xs = matrix([i for i in blocks if Q[i]["section"] == s]); p, _, v = pca(Xs); ax.set_visible(True)
    dots(ax, p, names, v, "Family Perspective" if s == "family" else SECTION[s], 34, 9)
    rows["Family Perspective" if s == "family" else SECTION[s]] = names[int(np.argmax((Xs.values ** 2).sum(1)))]
add("The same map, section by section", "Family Perspective shows who sees the family in a similar way. It doesn’t show who ranked whom.", fig, pd.DataFrame({"Biggest outlier": rows}))

# 4. Self vs family
MIN_RATERS = 5   # with fewer people, an "average" starts to give away individual answers
enough = lambda i: df[df.question == i].user.nunique() >= MIN_RATERS
rank_family = [i for i in about_family if Q[i]["type"] == "rank" and enough(i)]
if rank_family:
    self_, fam = pd.DataFrame(index=users, columns=rank_family, dtype=float), pd.DataFrame(index=[p["id"] for p in people], columns=rank_family, dtype=float)
    for i in rank_family:
        g = df[df.question == i].assign(value=lambda d: d.value.astype(float))
        fam[i] = g[g.user != g["item"]].groupby("item").value.mean(); self_[i] = g[g.user == g["item"]].set_index("user").value
    fig, axs = plt.subplots(3, 3, figsize=(13, 12.5), sharex=True, gridspec_kw={"hspace": .22, "wspace": .1}); short = [Q[i]["id"].replace("-", " ") for i in rank_family]
    for k, (ax, p) in enumerate(zip(axs.flat, people)):
        y = np.arange(len(rank_family)); f = fam.loc[p["id"]]; ax.set_title(p["name"]); ax.set_ylim(len(y) - .5, -.5); ax.set_xlim(9.4, .6)
        ax.hlines(y, 1, 9, color=GRID, lw=1); ax.set_yticks(y, short if k % 3 == 0 else []); ax.set_xticks([1, 5, 9], ["1st", "5th", "9th"]); ax.tick_params(length=0)
        if p["id"] in users: ax.hlines(y, f, self_.loc[p["id"]], color=PALE, lw=4); ax.scatter(self_.loc[p["id"]], y, s=52, color=ORANGE, edgecolor="white", zorder=4, label="Own ranking")
        ax.scatter(f, y, s=52, color=BLUE, edgecolor="white", zorder=3, label="Everyone else’s average")
    h, l = axs.flat[users and [p["id"] for p in people].index(users[0])].get_legend_handles_labels(); fig.legend(h, l, loc="upper left", bbox_to_anchor=(.12, .935), ncol=2, frameon=False)
    gap = (fam.loc[users] - self_.loc[users]).stack().rename("gap").reset_index(); gap.columns = ["user", "q", "gap"]
    hi, lo = gap.loc[gap.gap.idxmax()], gap.loc[gap.gap.idxmin()]; t = lambda r: f"<b>{NAME[r.user]}</b> on “{Q[r.q]['title']}”, by {abs(r.gap):.1f} places"
    add("How you see yourself vs. how the family sees you", f"Further right means ranked higher. Rated themselves highest compared with the family: {t(hi)}. Most modest: {t(lo)}.", fig)
    F = fam.dropna(); Y = F - F.mean(); p, v, r = pca(-Y); L = [short[i] for i in np.argsort(-np.abs(v[0]))[:3]]
    fig, ax = plt.subplots(figsize=(8, 6.4)); dots(ax, p, [NAME[i] for i in F.index], r, "")
    add("The nine of you, as the family sees you", f"Built only from average rankings, leaving out what each person said about themselves. The left–right spread is mostly about {', '.join(L)}.", fig)
    top = pd.DataFrame({"Family’s pick": {Q[i]["title"]: NAME[fam[i].idxmin()] for i in rank_family}, "Average place": {Q[i]["title"]: round(fam[i].min(), 1) for i in rank_family}})
    add("The family’s top pick for each trait", "Highest average rank, not counting votes for yourself.", None, top)

maps = [i for i in about_family if Q[i]["type"] == "map" and enough(i)]
if maps:
    fig, axs = plt.subplots(1, len(maps), figsize=(4.6 * len(maps), 4.6), squeeze=False, gridspec_kw={"wspace": .22})
    for ax, i in zip(axs[0], maps):
        g = df[df.question == i].assign(value=lambda d: d.value.astype(float)); m = g.groupby("item").value.mean(); xy = np.array([[m[f"{p['id']}.x"], m[f"{p['id']}.y"]] for p in people])
        dots(ax, xy - 50, [p["name"] for p in people], [0, 0], Q[i]["title"].split(": ")[1].capitalize(), 40, 9)
        ax.set_xlabel(f"{Q[i]['x'][0]}  ↔  {Q[i]['x'][1]}"); ax.set_ylabel(f"{Q[i]['y'][0]}  ↔  {Q[i]['y'][1]}")
    add("The family maps, averaged", "Zoomed in to fit, so compare people with each other, not with the edges.", fig)
votes = df[df.question.isin([i for i in ("likely", "oddball", "slowest") if enough(i)])]
if len(votes):
    v = votes.assign(k=[r["item"].replace("-", " ").capitalize() if r.question == "likely" else Q[r.question]["title"] for _, r in votes.iterrows()]).groupby("k").value.agg(lambda s: ", ".join(NAME[x] for x in s.mode()))
    add("Most likely to…", "Whoever got the most votes. Ties are shared.", None, v.rename("Winner").rename_axis(None).to_frame())
if enough("paint-family"):
    g = df[df.question == "paint-family"]; fig, ax = plt.subplots(figsize=(9, 4)); ax.axis("off")
    for y, p in enumerate(people):
        ax.text(-.3, y, p["name"], ha="right", va="center")
        for x, c in enumerate(sorted(g[g["item"] == p["id"]].value, key=lambda h: colorsys.rgb_to_hls(*[int(h[j:j + 2], 16) / 255 for j in (1, 3, 5)]))): ax.add_patch(plt.Rectangle((x, y - .42), .94, .84, facecolor=c, edgecolor=GRID))
    ax.set_xlim(-2, 9.2); ax.set_ylim(8.6, -.6); add("Everyone’s colors", "Every color the family gave each person, sorted by hue, so position doesn’t reveal who picked what.", fig)

# 5. Family vs the average person
def wide(qid): return df[df.question == qid].assign(value=lambda d: d.value.astype(float)).pivot(index="user", columns="item", values="value")
refs = {k: v["values"] for k, v in bench["ranks"].items()}
refs |= {q["id"]: {f: m["mean"] for f, m in faces[q["faces"]]["faces"].items()} for q in Q.values() if q["id"].startswith("face-")}
groups = {"Faces": [i for i in refs if i.startswith("face-")], "Candy": ["chocolate", "fruity"], "Chords and intervals": ["chords", "jazz-chords", "intervals"], "Happiest tune": ["tune-mood"]}
agree = pd.DataFrame(index=users, columns=groups, dtype=float)
for gname, ids in groups.items():
    rs = {u: [] for u in users}
    for i in ids:
        if i not in blocks: continue
        for u, r in wide(i).iterrows(): rs[u].append(spearmanr(-r, [refs[i][c] for c in r.index]).statistic)
    agree[gname] = pd.Series({u: np.mean(v) for u, v in rs.items() if v})
fig, axs = plt.subplots(1, len(groups), figsize=(13, 4.4), sharex=True, gridspec_kw={"wspace": .5})
for ax, g in zip(axs, groups):
    s = agree[g].dropna().sort_values(); ax.axvline(0, color=SOFT, lw=1); ax.hlines(range(len(s)), 0, s, color=PALE, lw=3); ax.scatter(s, range(len(s)), s=46, color=BLUE, zorder=3)
    ax.set_yticks(range(len(s)), [NAME[u] for u in s.index]); ax.set_title(g); ax.set_xlim(-1.08, 1.08); ax.set_xticks([-1, 0, 1], ["opposite", "0", "same"]); ax.tick_params(length=0); ax.spines["left"].set_visible(False)
add("How average are you?", "Agreement between your ranking and published averages: 2,513 people rating the same faces, FiveThirtyEight’s candy vote, and listening studies.", fig)

grad = [i for i in bounds if i in blocks]
if grad:
    fig, axs = plt.subplots(len(grad), 1, figsize=(11, 2 * len(grad)), gridspec_kw={"hspace": .75})
    for ax, i in zip(np.atleast_1d(axs), grad):
        a, b = Q[i]["stops"]; n = 300
        im = [colorsys.hls_to_rgb(((a[0] + (b[0] - a[0]) * t) % 360) / 360, (a[2] + (b[2] - a[2]) * t) / 100, (a[1] + (b[1] - a[1]) * t) / 100) for t in np.linspace(0, 1, n)]
        ax.imshow([im], aspect="auto", extent=(0, 1, 0, 1)); ax.set_xlim(0, 1); ax.set_ylim(-.25, 2.5); lanes = [-1.0] * 4
        t = df[(df.question == i) & (df["item"] == "t")].set_index("user").value.astype(float).sort_values()
        for u, x in t.items():
            half = len(NAME[u]) * .0036 + .004; lane = next((k for k, end in enumerate(lanes) if x - half > end), int(np.argmin(lanes))); lanes[lane] = x + half; y = 1.12 + .42 * lane
            ax.plot([x, x], [0, y], color="white", lw=2.6, zorder=2); ax.plot([x, x], [0, y], color=INK, lw=1, zorder=2)
            ax.text(x, y, NAME[u], ha="center", va="bottom", fontsize=9, zorder=5, bbox=dict(facecolor="white", edgecolor="none", pad=.6))
        ax.plot([bounds[i]["t"]] * 2, [-.25, 1], color="white", lw=5, zorder=3); ax.plot([bounds[i]["t"]] * 2, [-.25, 1], color=INK, lw=2.5, ls=(0, (2, 1.2)), zorder=4)
        ax.set_yticks([]); ax.set_xticks([bounds[i]["t"]], ["most people"], color=INK); ax.tick_params(length=0); [s.set_visible(False) for s in ax.spines.values()]; ax.set_title(f"{Q[i]['left']} → {Q[i]['right']}" + (" (dark)" if "dark" in i else ""), fontsize=11, pad=8)
    add("Where does green become blue?", "Each line is where someone drew the border. The dashed line is where the xkcd color survey flips from one name to the other (2.2 million answers).", fig)

rates = [i for i in ("rate-f", "rate-m") if i in blocks]
if rates:
    mine = pd.concat([wide(i) for i in rates], axis=1).mean(axis=1); ref = np.mean([m["mean"] for i in rates for m in faces[i]["faces"].values()]); s = mine.sort_values()
    fig, ax = plt.subplots(figsize=(9, 3.8)); y = range(len(s)); ax.hlines(y, ref, s, color=PALE, lw=4); ax.scatter(s, y, s=64, color=BLUE, zorder=3)
    ax.axvline(ref, color=SOFT, lw=1); ax.text(ref, len(s) - .3, f"original raters: {ref:.1f}", ha="center", va="bottom", fontsize=10, color=SOFT)
    ax.set_yticks(y, [NAME[u] for u in s.index]); ax.set_xlim(1, 7); ax.set_ylim(-.6, len(s) - .4); ax.set_xticks([1, 4, 7]); ax.tick_params(length=0); ax.spines["left"].set_visible(False)
    for k, x in enumerate(s): ax.text(x + (.12 if x >= ref else -.12), k, f"{x:.1f}", va="center", ha="left" if x >= ref else "right", fontsize=10)
    add("How high each person scored the faces", "Average score each person gave to the same 12 strangers, from 1 to 7.", fig)

if {"tipi-a", "tipi-b"} <= set(blocks):
    t = wide("tipi-a").join(wide("tipi-b"), how="inner"); r = lambda c: 8 - t[c]; m, sd = bench["tipi"]["mean"], bench["tipi"]["sd"]
    big = pd.DataFrame({"Extraversion": (t.e1 + r("e2r")) / 2, "Agreeableness": (t.a2 + r("a1r")) / 2, "Conscientiousness": (t.c1 + r("c2r")) / 2, "Emotional stability": (t.s2 + r("s1r")) / 2, "Openness": (t.o1 + r("o2r")) / 2})
    fig, axs = plt.subplots(1, 5, figsize=(14, 4.2), sharey=False, gridspec_kw={"wspace": .5})
    for ax, c in zip(axs, big):
        s = big[c].sort_values(); ax.axvspan(m[c] - sd[c], m[c] + sd[c], color="#f1f1f1"); ax.axvline(m[c], color=SOFT, lw=1); ax.scatter(s, range(len(s)), s=46, color=BLUE, zorder=3); ax.set_yticks(range(len(s)), [NAME[u] for u in s.index], fontsize=9.5)
        ax.set_xlim(.7, 7.3); ax.set_xticks([1, 4, 7]); ax.set_title(c, fontsize=11); ax.tick_params(length=0); ax.spines["left"].set_visible(False)
    add("Personality, very roughly", "A ten-item test, so take it lightly. The gray band is where about two thirds of the original sample landed; the line is its average.", fig)

if "highest-pitch" in blocks:
    g = df[df.question == "highest-pitch"].pivot(index="user", columns="item", values="value"); gear = df[df.question == "gear"].set_index("user").value
    top = g.apply(lambda r: max([int(c[1:]) for c in r.index if c[0] == "k" and r[c] == "i-hear-it"], default=0), axis=1)
    add("Highest pitch heard", "Headphones and phones cut off high notes differently, so compare within the same gear.", None, pd.DataFrame({"Highest (kHz)": top, "Heard the silent one?": g["silent"].eq("i-hear-it").map({True: "yes", False: ""}), "Listening on": gear.reindex(g.index).str.replace("-", " ")}).rename(index=NAME).rename_axis(None).sort_values("Highest (kHz)", ascending=False))

# 6. Where the family disagrees and agrees
W = {}
for i in blocks:
    if Q[i]["type"] == "rank" and Q[i].get("about") != "family":
        w = wide(i).dropna(); m, n = w.shape; W[i] = 12 * ((w.sum() - m * (n + 1) / 2) ** 2).sum() / (m ** 2 * (n ** 3 - n))
W = pd.Series(W).sort_values()
def line(i):
    w = wide(i); L = lambda c: label.get(c) or c.replace("-", " ").capitalize() if not Q[i].get("faces") else "–"; s = w.std(); c = s.idxmax()
    return {"Agreement": f"{W[i]:.0%}", "Family favorite": L(w.mean().idxmin()), "Most divisive": L(c), "Ranked it highest": ", ".join(NAME[u] for u in w.index[w[c] == w[c].min()]), "Ranked it lowest": ", ".join(NAME[u] for u in w.index[w[c] == w[c].max()])}
name = lambda i: Q[i]["title"] + (" (" + i + ")" if i.startswith("face-") else "")
add("Least agreement", "The questions you agreed on least. 0% is total disorder, 100% is identical rankings.", None, pd.DataFrame({name(i): line(i) for i in W.index[:10]}).T)
add("Most agreement", "The questions you agreed on most.", None, pd.DataFrame({name(i): line(i) for i in W.index[::-1][:6]}).T)
tm = times.assign(s=times.seconds.astype(float)).groupby("user").s.agg(["sum", "median"]); agon = times.assign(s=times.seconds.astype(float)).sort_values("s").groupby("user").tail(1).set_index("user").question
add("Speed", "", None, pd.DataFrame({"Total minutes": (tm["sum"] / 60).round(0).astype(int), "Typical seconds per question": tm["median"].round(1), "Spent longest on": agon.map(lambda i: Q[i]["title"])}).rename(index=NAME).rename_axis(None).sort_values("Total minutes"))

# 7. Crystal Ball: predictions vs. results
cry = {}
one = lambda q: df[df.question == q].set_index("user").value
if "skittles" in blocks and len(one("family-skittle")):
    crown = wide("skittles").mean().idxmin(); cry[f"Top Skittle (it was {label.get(crown, crown).lower()})"] = one("family-skittle").map(lambda v: label.get(v, v) + (" ✓" if v == crown else ""))
if rank_family and "silly" in fam and len(one("my-silliness")):
    place = fam["silly"].rank(method="min"); cry["Own silliness: guess → actual"] = pd.Series({u: f"{float(v):.0f} → {place[u]:.0f}" for u, v in one("my-silliness").items()})
if cry:
    said = lambda q: ", ".join(NAME[x] for x in one(q).mode()); slow = NAME[tm["sum"].idxmax()]; bits = []
    if len(one("oddball")) >= MIN_RATERS: bits.append(f"Most unusual taste: the family guessed <b>{said('oddball')}</b>, the data says <b>{odd}</b>.")
    if len(one("slowest")) >= MIN_RATERS: bits.append(f"Slowest: the family guessed <b>{said('slowest')}</b>, the timing says <b>{slow}</b>.")
    add("Crystal Ball results", " ".join(bits), None, pd.DataFrame(cry).reindex(users).rename(index=NAME))

missing = [p["name"] for p in people if p["id"] not in users or status.get(p["id"]) != "complete"]
note = f"<p class='note'>Not finished yet: {', '.join(missing)}.</p>" if missing else ""
(OUT / "index.html").write_text(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Zosel Survey Results</title>
<style>body{{font:16px/1.55 system-ui,sans-serif;color:{INK};background:#f3f3f5;margin:0}}main{{max-width:1040px;margin:auto;padding:32px 18px}}h1{{font-size:38px;margin:0 0 8px}}section{{background:#fff;border-radius:18px;padding:22px 24px;margin:20px 0}}h2{{margin:0 0 6px;font-size:23px}}p{{margin:0 0 14px;max-width:75ch;color:#444}}.fig svg{{width:100%;height:auto}}.scroll{{overflow-x:auto}}table{{border-collapse:collapse;font-size:15px}}th,td{{text-align:left;padding:7px 16px 7px 0;border-bottom:1px solid {GRID};vertical-align:top}}.note{{background:#fff4d6;padding:10px 14px;border-radius:10px}}</style>
<main><h1>The Great Zosel Survey</h1><p>{len(users)} people, {len(blocks)} questions. Nine people is a tiny sample, so treat all of this as conversation starters.</p>{note}{''.join(page)}</main></html>""", "utf8")
print(f"{len(users)} people, {len(blocks)} questions, {X.shape[1]} numbers each -> {OUT / 'index.html'}")
