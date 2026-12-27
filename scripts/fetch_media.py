"""Download and shrink the pictures listed in scripts/media.json, and look up song previews.

Usage: python scripts/fetch_media.py pictures [cars/fiat ...]   fetch missing pictures, or refetch matching ones
       python scripts/fetch_media.py clips [toxic ...]          the same for song previews
Sources: wiki:<article>  commons:<file name>  isbn:<number>  album:<title>|<artist>  book:<title>|<author>
Pictures go to public/media. Song previews stream from Apple; their links go to src/data/clips.json.
"""
import io, json, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

root = Path(__file__).resolve().parent.parent
out = root / "public/media"
mode, again = sys.argv[1], sys.argv[2:]
sys.stdout.reconfigure(encoding="utf8", line_buffering=True)

def get(url, tries=4):
    for k in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "family-quiz-builder/1.0"}), timeout=45).read()
        except urllib.error.HTTPError as e:
            if k == tries - 1 or e.code not in (429, 503): raise
            time.sleep(min(40, int(e.headers.get("Retry-After") or 5 * (k + 1))))
def api(base, **q): return json.loads(get(base + "?" + urllib.parse.urlencode(q)))
WIKI = "https://en.wikipedia.org/w/api.php"

def batches(xs, n=40): return [xs[i:i + n] for i in range(0, len(xs), n)]
def page_images(titles):
    """Article title -> main picture's file name, many at a time to go easy on Wikipedia."""
    got = {}
    for b in batches(titles):
        q = api(WIKI, action="query", format="json", redirects=1, prop="pageimages", piprop="name", pilicense="any", pilimit=50, titles="|".join(b))["query"]
        alias = {x["from"]: x["to"] for k in ("normalized", "redirects") for x in q.get(k, [])}
        img = {p["title"]: p.get("pageimage") for p in q["pages"].values()}
        for t in b:
            end = t
            while end in alias: end = alias[end]
            got[t] = img.get(end)
    return got
def file_info(names):
    got = {}
    for b in batches(names):
        q = api(WIKI, action="query", format="json", prop="imageinfo", iiprop="url|extmetadata", iiurlwidth=960, titles="|".join("File:" + n for n in b))["query"]
        for p in q["pages"].values():
            if "imageinfo" not in p: continue
            i = p["imageinfo"][0]; m = i.get("extmetadata", {})
            text = lambda k: re.sub("<[^>]+>", "", m.get(k, {}).get("value", "")).strip()[:120]
            name = p["title"].split(":", 1)[1]
            got[name.replace(" ", "_")] = (i.get("thumburl") or i["url"], {"file": name, "by": text("Artist"), "licence": text("LicenseShortName")})
    return got
def find(src):
    kind, _, v = src.partition(":")
    if kind in ("wiki", "commons"): return files[(pages[v] if kind == "wiki" else v).replace(" ", "_")]
    if kind == "isbn": return f"https://covers.openlibrary.org/b/isbn/{v}-L.jpg", {"file": v, "by": "", "licence": "cover, private use"}
    title, who = v.split("|")
    if kind == "album":
        rs = api("https://itunes.apple.com/search", term=f"{title} {who}", entity="album", limit=10, country="US")["results"]
        r = next((r for r in rs if title.lower() in r["collectionName"].lower()), rs[0])
        return r["artworkUrl100"].replace("100x100", "600x600"), {"file": r["collectionName"], "by": r["artistName"], "licence": "artwork, private use"}
    r = next(d for d in api("https://openlibrary.org/search.json", title=title, author=who, fields="title,cover_i,edition_count", limit=5)["docs"] if d.get("cover_i"))
    return f"https://covers.openlibrary.org/b/id/{r['cover_i']}-L.jpg", {"file": r["title"], "by": who, "licence": "cover, private use"}

credits_file = out / "credits.json"
credits = json.loads(credits_file.read_text("utf8")) if credits_file.exists() else {}
manifest = json.loads((root / "scripts/media.json").read_text("utf8")) if mode == "pictures" else {}
wanted = lambda folder, key: not (out / folder / f"{key}.webp").exists() or any(a in f"{folder}/{key}" for a in again)
todo = [src for folder, items in manifest.items() for key, src in items.items() if wanted(folder, key)]
pages = page_images([s[5:] for s in todo if s.startswith("wiki:")])
files = file_info([n for n in pages.values() if n] + [s[8:] for s in todo if s.startswith("commons:")])
for folder, items in manifest.items():
    (out / folder).mkdir(parents=True, exist_ok=True)
    for key, src in items.items():
        f = out / folder / f"{key}.webp"; name = f"{folder}/{key}"
        if not wanted(folder, key): continue
        try:
            url, credit = find(src)
            im = ImageOps.exif_transpose(Image.open(io.BytesIO(get(url))))
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA"); bg = Image.new("RGBA", im.size, "white"); bg.alpha_composite(im); im = bg
            im = im.convert("RGB")
            size = {"landscapes": (560, 420), "houses": (560, 420), "cars": (560, 420), "movies": (360, 540)}.get(folder)
            if size: im = ImageOps.fit(im, size, Image.LANCZOS)
            elif folder == "books": im.thumbnail((260, 400), Image.LANCZOS)
            elif folder in ("candy", "chairs") and min(im.getpixel((3, 3)) + im.getpixel((im.width - 4, 3))) > 235: im = ImageOps.pad(im, (420, 420), Image.LANCZOS, color="white")
            else: im = ImageOps.fit(im, (420, 420), Image.LANCZOS, centering=(.5, .2 if folder == "celebs" else .5))
            im.save(f, quality=80, method=6); credits[name] = credit; print("ok ", name, "|", credit["file"])
        except Exception as e: print("BAD", name, src, repr(e))
        time.sleep(1.2)
        credits_file.write_text(json.dumps(credits, indent=1, ensure_ascii=False), "utf8")
if mode != "clips": sys.exit()

def slug(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).lower().replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’.]", "", s)).strip("-")
clips_file = root / "src/data/clips.json"
clips = json.loads(clips_file.read_text("utf8"))
plain = lambda s: re.sub(r"[^a-z0-9]", "", slug(s))
for s in json.loads((root / "src/data/questions.json").read_text("utf8"))["sections"]:
    for q in s["questions"]:
        for it in q["items"] if q.get("clips") else []:
            song, artist = it.split(" | "); k = slug(song)
            if k in clips and not any(a in f"clips/{k}" for a in again): continue
            rs = api("https://itunes.apple.com/search", term=f"{song} {artist}", entity="song", limit=25, country="US")["results"]
            good = [r for r in rs if r.get("previewUrl") and plain(artist)[:8] in plain(r["artistName"]) and plain(r["trackName"]).startswith(plain(song))]
            bad = re.compile("live|remix|karaoke|cover|demo|version|sped|instrumental", re.I)
            r = next((r for r in good if not bad.search(r["trackName"] + r["collectionName"])), good[0] if good else None)
            if r: clips[k] = r["previewUrl"]; print("ok  clip", k, "|", r["artistName"], "|", r["trackName"], "|", r["collectionName"])
            else: print("BAD clip", song)
            time.sleep(3)
clips_file.write_text(json.dumps(clips, indent=1), "utf8")
