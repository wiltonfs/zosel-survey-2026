"""Turn the saved answers into the numbers behind the results slideshow.

Usage: python analysis/analyze.py [data folder] [output folder]     (defaults: data, analysis/out)
Reads answers.csv, raw/family_answers.csv and, if it exists, show.json (couples, parents, ages, slides to hide).
Writes results.json, which src/results/ draws.

Privacy: tastes keep their names. Answers about family members leave this script only as averages and counts,
plus where people put themselves. That is what respondents were told, so keep it that way.
"""
import json, sys
from itertools import combinations, permutations
from pathlib import Path
import numpy as np, pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "analysis/out"
load = lambda p: json.loads((ROOT / p).read_text("utf8"))
content, people = load("src/data/questions.json"), [p["id"] for p in load("src/data/people.json")]
bench, faces, bounds = load("analysis/benchmarks.json"), load("analysis/faces.json"), load("analysis/color_boundaries.json")
Q = {q["id"]: {**q, "section": s["id"]} for s in content["sections"] for q in s["questions"]}
MIN_RATERS = 5   # with fewer people, a family "average" starts to give away individual answers

read = lambda f: pd.read_csv(f, dtype={"value": str, "item": str}, keep_default_na=False)
df = pd.concat([read(DATA / "answers.csv"), read(DATA / "raw/family_answers.csv")], ignore_index=True)
df = df[df.question.isin(Q)]
times = df.drop_duplicates(["user", "question"])
df = df[df.value != "SKIPPED"]
users = [p for p in people if p in set(df.user)]
if len(users) < 3: sys.exit(f"Only {len(users)} people have answers so far. Need at least 3.")
n = len(users); IU = np.triu_indices(n, 1)
is_family = lambda i: Q[i].get("about") == "family"

def wide(qid, numeric=True):
    p = df[df.question == qid].pivot(index="user", columns="item", values="value").reindex(users)
    return p.astype(float) if numeric else p

# ---------- answers -> numbers between 0 and 1 ----------
def lab(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    x = np.array([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]]) @ c / np.array([.9505, 1, 1.089])
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return 116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])
def features(q):
    """One question's answers as {column: Series over users}."""
    p, t = wide(q["id"], False), q["type"]
    if t == "rank": p = p.astype(float); return 1 - (p - 1) / max(1, p.shape[1] - 1)
    if t == "slider":
        rows = {r["id"]: r for r in q["rows"]}
        return p.astype(float).apply(lambda c: (c - rows[c.name].get("min", 0)) / (rows[c.name].get("max", 100) - rows[c.name].get("min", 0)))
    if t == "gradient": return p[["t"]].astype(float)
    if t == "rate": return (p.astype(float) - 1) / 6
    if t in ("wheel", "assign"):
        out = {}
        for c in (["hex"] if t == "wheel" else p.columns):
            L = p[c].dropna().map(lab)
            for k, ch in enumerate("Lab"): out[f"{c}.{ch}"] = L.map(lambda v: v[k] / 100 + (.5 if k else 0))
        return pd.DataFrame(out)
    s = p.stack().rename_axis(["user", "item"]).reset_index(name="v")
    return pd.get_dummies(s.assign(k=s["item"] + "=" + s.v).set_index("user").k).astype(float).groupby(level=0).max()

# "Taste" leaves out answers about the family, predictions, equipment and hearing.
TASTE = [i for i, q in Q.items() if not is_family(i) and q["section"] != "crystal" and i not in ("gear", "highest-pitch")
         and df[df.question == i].user.nunique() >= 3]
def even(frames):
    """Center each question and give it equal weight. A skipped question counts as average."""
    out = {}
    for i, f in frames.items():
        f = f.reindex(users).astype(float); f = (f.fillna(f.mean()) - f.mean()).add_prefix(i + ":")
        d2 = ((f.values[:, None] - f.values[None]) ** 2).sum(-1)[IU].mean()
        if d2 > 1e-9: out[i] = f / np.sqrt(d2)
    return out
blocks = even({i: features(Q[i]) for i in TASTE})

# ---------- maps and distances ----------
rng = np.random.default_rng(2026)
r3 = lambda x: round(float(x), 3)
pair = lambda k: [users[IU[0][k]], users[IU[1][k]]]
def pca(X):
    U, S, V = np.linalg.svd(X.values, full_matrices=False)
    s = np.sign(V[np.arange(len(V)), np.abs(V).argmax(1)]); s[s == 0] = 1
    return U * S * s, V * s[:, None], S ** 2 / max(1e-12, (S ** 2).sum())
def leans(v, cols, k=3):
    """The rankings that pull hardest toward each end of an axis, one per question. Only "which do you like" rankings
    with a name to show: no strangers' faces, no unnamed sounds, no "most annoying"."""
    ok = lambda q: q["type"] == "rank" and not q.get("faces") and not q.get("sounds") and q.get("ends", ["Best"])[0] in ("Best", "First pick", "Most likely")
    out = []
    for order in (np.argsort(-v), np.argsort(v)):
        seen = {}
        for j in order:
            qid, item = cols[j].split(":", 1)
            if ok(Q[qid]): seen.setdefault(qid, item)
            if len(seen) == k: break
        out.append([[q, i] for q, i in seen.items()])
    return out
def splits(k=3):
    """Every way to sort everyone into k groups with at most one person alone, and what each pair weighs in each."""
    def grow(row):
        if len(row) == n: yield row
        else:
            for c in range(min(max(row, default=-1) + 2, k)): yield from grow(row + [c])
    rows = np.array([r for r in grow([]) if max(r) == k - 1 and sum(r.count(c) == 1 for c in range(k)) < 2])
    if not len(rows): return rows, None
    size = np.stack([(rows == c).sum(1) for c in range(k)], 1); a, b = rows[:, IU[0]], rows[:, IU[1]]
    return rows, np.where(a == b, 1 / np.take_along_axis(size, a, 1), 0)
SPLITS, WEIGHTS = splits()
def group(D2):
    """The split into three with the least spread inside the groups (k-means' goal, but trying every split)."""
    return SPLITS[(WEIGHTS @ D2[IU]).argmin()]
def groups(D2, xy):
    """Three groups from all the answers, and who would switch if only the two directions of the map counted."""
    if WEIGHTS is None: return {"groups": [], "moved": []}
    full, flat = group(D2), group(((xy[:, None] - xy[None]) ** 2).sum(-1))
    moved = min(([u for k, u in enumerate(users) if p[flat[k]] != full[k]] for p in permutations(range(3))), key=len)
    return {"groups": [[u for k, u in enumerate(users) if full[k] == c] for c in range(3)], "moved": moved}
def alike(blocks, runs=2000, edges=True):
    """Who is close to whom over a set of questions, and how much of that survives re-drawing the questions."""
    ids = list(blocks); S = np.stack([((b.values[:, None] - b.values[None]) ** 2).sum(-1) for b in blocks.values()]); D = np.sqrt(S.mean(0)); m = D.sum(1) / (n - 1)
    X = pd.concat(blocks.values(), axis=1); P, V, var = pca(X)
    W = rng.multinomial(len(ids), np.full(len(ids), 1 / len(ids)), runs) / len(ids)
    B = np.sqrt(np.tensordot(W, S, 1)); odd_again = (B.sum(2).argmax(1) == m.argmax()).mean()
    B[:, np.arange(n), np.arange(n)] = np.inf; nearest = B.argmin(2)
    # Chance check: mix up who gave which answer sheet, separately for each question.
    p = np.argsort(rng.random((runs, len(ids), n)), 2); null = np.zeros((runs, n, n))
    for j in range(len(ids)): null += S[j][p[:, j, :, None], p[:, j, None, :]]
    null = np.sqrt(null / len(ids)); off = null[:, IU[0], IU[1]]; v = D[IU]; o = np.argsort(v)
    twins = {}
    for k, u in enumerate(users):
        order = [j for j in np.argsort(D[k]) if j != k]
        twins[u] = {"order": [users[j] for j in order], "sure": r3((nearest[:, k] == order[0]).mean())}
    return {"questions": len(ids), "xy": {u: [r3(P[k, 0]), r3(P[k, 1])] for k, u in enumerate(users)}, "share": [r3(x) for x in var[:2]],
            **({"leans": {"x": leans(V[0], X.columns), "y": leans(V[1], X.columns)}} if edges else {}),
            "d": {a: {b: r3(D[i, j]) for j, b in enumerate(users) if i != j} for i, a in enumerate(users)}, "twins": twins, **groups(S.mean(0), P[:, :2]),
            "pairs": [{"who": pair(k), "d": r3(v[k])} for k in o],
            "odd": {"order": [[users[k], r3(m[k])] for k in np.argsort(-m)], "sure": r3(odd_again), "chance": r3((null.sum(2).max(1) / (n - 1) >= m.max()).mean())},
            "chance": r3((off.std(1) >= v.std()).mean())}

# ---------- single questions ----------
def stats(i):
    q, w = Q[i], wide(i); done = w.dropna(); m, k = done.shape
    out = {"mean": {c: r3(x) for c, x in w.mean().items()}}
    if q["type"] == "rank":
        out |= {"first": {c: int((w[c] == 1).sum()) for c in w}, "last": {c: int((w[c] == k).sum()) for c in w},
                "agree": r3(12 * ((done.sum() - m * (k + 1) / 2) ** 2).sum() / (m ** 2 * (k ** 3 - k)))}   # Kendall's W: 0 to 1, about 1/people by chance
    return out
def lone(ids):
    """Rankings furthest from where everyone else put the same thing."""
    rows = []
    for i in ids:
        w = wide(i); k = w.shape[1]
        for u in users:
            for c in w:
                x, rest = w.loc[u, c], w[c].drop(u).dropna()
                if x == x and len(rest) > 1: rows.append({"user": u, "q": i, "item": c, "rank": int(x), "of": k, "others": r3(rest.mean()), "gap": r3(abs(x - rest.mean()) / (k - 1)), "nearest": int((rest - x).abs().min())})
    return sorted(rows, key=lambda r: (-r["gap"], -r["nearest"]))
def answers(i):
    t = Q[i]["type"]; w = wide(i, t in ("rank", "slider", "rate"))
    if t in ("gradient", "wheel"): w = w[["t" if t == "gradient" else "hex"]].rename(columns={"t": "value", "hex": "value"})
    return {u: {c: (float(x) if t in ("rank", "slider", "rate", "gradient") else x) for c, x in r.dropna().items()} for u, r in w.iterrows() if r.notna().any()}

sections = {}
for s in content["sections"]:
    ids = [i for i in blocks if Q[i]["section"] == s["id"]]
    if len(ids) < 2: continue
    ranked = [i for i in ids if Q[i]["type"] == "rank"]
    sections[s["id"]] = {**alike({i: blocks[i] for i in ids}), "agreement": sorted([[i, stats(i)["agree"]] for i in ranked], key=lambda x: -x[1]), "lone": lone(ranked)[:24]}
named = [i for i in Q if not is_family(i) and i in set(df.question)]

# ---------- answers about the family: averages, counts, and each person's own placement ----------
enough = lambda i: df[df.question == i].user.nunique() >= MIN_RATERS
family = {"traits": {}, "votes": {}, "colors": {}, "maps": {}}
for i, q in Q.items():
    if not is_family(i) or not enough(i): continue
    g = df[df.question == i]
    if q["type"] == "rank":
        v = g.assign(value=g.value.astype(float)); fam = v[v.user != v["item"]].groupby("item").value.mean()
        own = v[v.user == v["item"]].set_index("user").value
        family["traits"][i] = {"family": {p: r3(x) for p, x in fam.items()}, "place": {p: int(x) for p, x in fam.rank(method="min").items()}, "own": {p: int(x) for p, x in own.items()}}
    elif q["type"] in ("choice", "rapid"):
        family["votes"][i] = {c: {p: int(x) for p, x in s.value_counts().items()} for c, s in g.groupby("item").value}
    elif q["type"] == "assign":
        family["colors"] = {p: {"votes": {c: int(x) for c, x in s.value_counts().items()}, "own": next(iter(g[(g.user == p) & (g["item"] == p)].value), None)} for p, s in g.groupby("item").value}
    elif q["type"] == "map":
        v = g.assign(value=g.value.astype(float), who=g["item"].str[:-2], axis=g["item"].str[-1])
        avg, own = (v[c].pivot_table(index="who", columns="axis", values="value") for c in (v.user != v.who, v.user == v.who))
        family["maps"][i] = {"family": {p: [r3(r.x), r3(r.y)] for p, r in avg.iterrows()}, "own": {p: [r3(r.x), r3(r.y)] for p, r in own.iterrows()}}
gaps = [{"user": p, "q": i, "own": t["own"][p], "family": t["family"][p], "gap": r3(t["family"][p] - t["own"][p])} for i, t in family["traits"].items() for p in t["own"] if p in t["family"]]
family["gaps"] = sorted(gaps, key=lambda g: -g["gap"])            # positive: ranked themselves higher than the family did

# Three maps of the family: how the others see each person, how people see themselves, and who sees the others alike.
# The third one rests on who ranked whom, so only distances leave this script, never what lies behind them.
traits = list(family["traits"])
if len(traits) > 2 and len(users) == len(people):
    T = family["traits"]; others = lambda w: w.where([[u != c.split(".")[0] for c in w] for u in users])
    seen = {i: pd.DataFrame({"v": pd.Series(T[i]["family"])}) for i in traits}; own = {i: pd.DataFrame({"v": pd.Series(T[i]["own"], dtype=float)}) for i in traits}
    family["lenses"] = {k: alike(even(b), edges=False) for k, b in (("seen", seen), ("self", own), ("eyes", {i: others(wide(i)) for i in [*traits, *family["maps"]]}))}

def rho(a, b):
    a, b = a.align(b, join="inner"); ok = a.notna() & b.notna(); return r3(np.corrcoef(a[ok].rank(), b[ok].rank())[0, 1])

# ---------- faces: the family next to the people in the original study ----------
show = json.loads((DATA / "show.json").read_text("utf8")) if (DATA / "show.json").exists() else {}
face = {}
judged = [i for i in blocks if Q[i].get("faces") and (i.startswith("face-") or i.startswith("rate-"))]
if len(judged) > 2:
    STUDY = {"everyone": "mean", "men": "men", "women": "women"}
    ref = {i: pd.DataFrame({k: {f: v[c] for f, v in faces[Q[i]["faces"]]["faces"].items()} for k, c in STUDY.items()}).T for i in judged}   # rows: study groups, columns: faces
    parts, extra = [], []
    for i in judged:   # the study's averages, put on the same scale as an answer and then on the family's own map
        f = features(Q[i]).reindex(users); mid = f.mean(); f = f.fillna(mid)
        g = (ref[i].rank(axis=1) - 1) / (ref[i].shape[1] - 1) if Q[i]["type"] == "rank" else (ref[i] - 1) / 6
        w = np.sqrt((((f - mid).values[:, None] - (f - mid).values[None]) ** 2).sum(-1)[IU].mean())
        parts.append((f - mid) / w); extra.append((g[f.columns] - mid) / w)
    X, G = pd.concat(parts, axis=1), pd.concat(extra, axis=1); P, V, var = pca(X)
    ranked = [i for i in judged if Q[i]["type"] == "rank"]
    face["xy"] = {u: [r3(P[k, 0]), r3(P[k, 1])] for k, u in enumerate(users)} | {f"study-{k}": [r3(G.loc[k] @ V[0]), r3(G.loc[k] @ V[1])] for k in STUDY}
    face["share"] = [r3(x) for x in var[:2]]
    full = {u: [i for i in ranked if wide(i).loc[u].notna().all()] for u in users}   # nobody is compared on sets they haven't ranked
    face["agree"] = {u: {k: r3(np.mean([rho(-wide(i).loc[u], ref[i].loc[k]) for i in ids])) for k in STUDY} for u, ids in full.items() if ids}
    face["sets"] = sorted([[i, rho(-wide(i).mean(), ref[i].loc["everyone"])] for i in ranked], key=lambda x: -x[1])
    for i in ranked: bench["ranks"][i] = {"source": "DeBruine & Jones 2017", "values": ref[i].loc["everyone"].to_dict()}
    face["score"] = {i: {"people": {u: r3(x) for u, x in wide(i).mean(axis=1).dropna().items()}, "study": {k: r3(x) for k, x in ref[i].mean(axis=1).items()}} for i in judged if Q[i]["type"] == "rate"}
    men, women = ([u for u in show.get(k, []) if u in users] for k in ("men", "women"))
    if men and women:
        every = {i: wide(i) for i in blocks if Q[i]["section"] == "faces" and Q[i]["type"] == "rank"}; rows = []
        A = pd.concat([(w - w.mean()) / (w.shape[1] - 1) for w in every.values()], axis=1).fillna(0).values
        split = lambda m: np.abs(A[m].mean(0) - A[[k for k in range(n) if k not in m]].mean(0)).mean()
        for i, w in every.items():
            for c in w: rows.append({"q": i, "item": c, "men": r3(w.loc[men, c].mean()), "women": r3(w.loc[women, c].mean()), "of": w.shape[1]})
        real = split([users.index(u) for u in men]); every_split = [split(list(m)) for m in combinations(range(n), len(men))]
        face["gender"] = {"rows": sorted(rows, key=lambda r: -abs(r["men"] - r["women"]) / (r["of"] - 1))[:12], "chance": r3(np.mean([x >= real - 1e-12 for x in every_split]))}

# ---------- personality, hearing, time ----------
def tipi():
    t = wide("tipi-a").join(wide("tipi-b")); r = lambda c: 8 - t[c]
    return {"Outgoing": (t.e1 + r("e2r")) / 2, "Warm": (t.a2 + r("a1r")) / 2, "Disciplined": (t.c1 + r("c2r")) / 2, "Calm": (t.s2 + r("s1r")) / 2, "Open to new things": (t.o1 + r("o2r")) / 2}
big5 = {}
if {"tipi-a", "tipi-b"} <= set(blocks):
    big5 = {k: {"people": {u: float(x) for u, x in s.dropna().items()}, "mean": m, "sd": bench["tipi"]["sd"][b]} for (k, s), (b, m) in zip(tipi().items(), bench["tipi"]["mean"].items())}
slow = times.assign(s=times.seconds.astype(float)).sort_values("s").groupby("user").tail(1).set_index("user")

# ---------- couples, siblings, parents ----------
taste = alike(blocks)
if show.get("couples"):
    D = taste["d"]; order = [set(x["who"]) for x in taste["pairs"]]; both = lambda ps: [p for p in ps if all(x in users for x in p)]
    kids, parents, joined = show.get("children", []), show.get("parents", []), show.get("joined", [])
    groups = {"couples": show["couples"], "siblings": [[a, b] for k, a in enumerate(kids) for b in kids[k + 1:]], "parents": [[p, k] for p in parents for k in kids],
              "joined": [[a, b] for k, a in enumerate(joined) for b in joined[k + 1:]]}
    show["groups"] = {g: {"mean": r3(np.mean([D[a][b] for a, b in both(ps)])), "pairs": [{"who": p, "place": order.index(set(p)) + 1} for p in both(ps)]} for g, ps in groups.items() if both(ps)}
    show["groups"]["everyone"] = {"mean": r3(np.mean([x["d"] for x in taste["pairs"]]))}

# ---------- age: only the order of the ages leaves this script, never the ages ----------
ages, age = show.pop("ages", {}), {}
if n > 5 and all(u in ages for u in users):
    old = pd.Series({u: ages[u] for u in users}, dtype=float); cols = {}   # (question, item): answers from 0 to 1
    for i in blocks:
        if Q[i]["type"] in ("slider", "gradient") or Q[i]["type"] == "rank" and not Q[i].get("faces") and not Q[i].get("sounds"): cols |= {(i, c): s for c, s in features(Q[i]).items()}
    cols |= {(i, k): pd.Series({p: xy[j] / 100 for p, xy in m["family"].items()}) for i, m in family["maps"].items() for j, k in enumerate("xy")}
    cols = {k: s.reindex(users).astype(float) for k, s in cols.items()}; cols = {k: s for k, s in cols.items() if s.notna().sum() > n - 2 and s.nunique() > 2}
    unit = lambda s: (s.rank().fillna((s.count() + 1) / 2) - (s.count() + 1) / 2).pipe(lambda r: (r - r.mean()) / np.sqrt(((r - r.mean()) ** 2).sum())).values
    M, o, seen = np.array([unit(s) for s in cols.values()]), unit(old), {}; r = M @ o; keys = list(cols)
    for j in np.argsort(-np.abs(r)): seen.setdefault(keys[j][0], j)   # the strongest item of each question
    top = list(seen.values())[:6]; bar = abs(r[top[-1]]) - 1e-9
    luck = (np.abs(M @ np.array([rng.permutation(o) for _ in range(4000)]).T) >= bar).sum(0).mean()
    # Do people close in age answer alike? Compared with handing the ages out at random.
    far = pd.Series([x for x in (taste["d"][a][b] for a, b in map(pair, range(len(IU[0]))))]); near = lambda v: np.corrcoef(pd.Series(np.abs(v[IU[0]] - v[IU[1]])).rank(), far.rank())[0, 1]
    real = near(old.values)
    age = {"order": [u for u in old.sort_values(kind="stable").index], "top": [{"q": keys[j][0], "item": keys[j][1], "r": r3(r[j]), "at": {u: r3(x) for u, x in cols[keys[j]].dropna().items()}} for j in top],
           "strong": int((np.abs(r) >= bar).sum()), "luck": r3(luck), "checked": len(keys), "alike": r3(real), "chance": r3(np.mean([near(rng.permutation(old.values)) >= real for _ in range(1000)]))}

# ---------- the example that explains the maps ----------
toy = pd.DataFrame([[4, 1, 9, 2, 8], [6, 5, 8, 3, 9], [10, 10, 0, 10, 0], [1, 10, 0, 0, 2]], ["Cat", "Dog", "Shark", "Goldfish"], ["Big", "Likes water", "Fluffy", "Dangerous", "Cuddly"])
tp, tV, tv = pca((toy - toy.mean()) / 10)
links = [["Big", "Dangerous"], ["Fluffy", "Cuddly"], ["Fluffy", "Likes water"], ["Big", "Fluffy"]]   # two go together, one is opposite, one is not linked

sec = times.assign(s=times.seconds.astype(float)).groupby("user").s
OUT.mkdir(parents=True, exist_ok=True)
results = {"people": users, "taste": taste, "sections": sections, "answers": {i: answers(i) for i in named}, "stats": {i: stats(i) for i in named if Q[i]["type"] in ("rank", "slider", "rate")},
           "lone": lone([i for i in blocks if Q[i]["type"] == "rank"])[:60], "family": family, "faces": face, "big5": big5, "longest": {u: {"q": x.question, "seconds": float(x.s)} for u, x in slow.iterrows()}, "minutes": {u: round(x / 60, 1) for u, x in sec.sum().items()},
           "bench": bench, "age": age, "bounds": {k: b["t"] for k, b in bounds.items()}, "show": show,
           "toy": {"rows": list(toy.index), "cols": list(toy.columns), "values": toy.values.tolist(), "xy": [[r3(a), r3(b)] for a, b in tp[:, :2]], "share": r3(tv[:2].sum()),
                   "pull": [[r3(a), r3(b)] for a, b in tV[:2].T], "links": [{"x": a, "y": b, "r": r3(toy[a].corr(toy[b]))} for a, b in links]}}
(OUT / "results.json").write_text(json.dumps(results, ensure_ascii=False, allow_nan=False), "utf8")
print(f"{n} people, {len(blocks)} taste questions -> {OUT / 'results.json'}")
