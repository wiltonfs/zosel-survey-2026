"""Generate every synthesized sound in the quiz into public/audio. Needs numpy and ffmpeg.
Usage: python scripts/make_audio.py

Chords and intervals use the exact frequencies from Bowling, Purves & Gill (2018), as shared in the
inconMore R package, so the family can be compared with the published ratings (analysis/benchmarks.json).
"""
import shutil, subprocess, wave
from pathlib import Path
import numpy as np

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "public/audio"
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(SR * d)) / SR
midi = lambda m: 440 * 2 ** ((m - 69) / 12)

def env(n, a=.008, r=.05):
    e = np.ones(n); A, R = max(1, int(a * SR)), max(1, int(r * SR))
    e[:A] = np.linspace(0, 1, A); e[-R:] *= np.linspace(1, 0, R) ** 1.5
    return e

def save(name, x, rms=.1, wav=False):
    """Even out loudness across clips, then encode. wav keeps the high tones MP3 would remove."""
    x = np.asarray(x, float)
    if np.abs(x).max() > 0 and rms:
        loud = np.abs(x) > np.abs(x).max() * .05
        x = x * rms / np.sqrt((x[loud] ** 2).mean())
    x = np.tanh(x * .9) / .9 if np.abs(x).max() > .9 else x
    if not wav: x = np.concatenate([np.zeros(int(.04 * SR)), x, np.zeros(int(.1 * SR))])
    p = OUT / f"{name}.wav"; p.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(p), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    if not wav:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", p, "-b:a", "96k", p.with_suffix(".mp3")], check=True); p.unlink()

def piano(f, d=2.4):
    t = T(d); x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.1 + .55 * k)) / k ** 1.25 for k in range(1, 9))
    return x * env(len(t), .005, .25)
def flute(f, d):
    t = T(d); v = 1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 3)
    ph = 2 * np.pi * np.cumsum(f * v) / SR
    return (np.sin(ph) + .16 * np.sin(2 * ph) + .05 * np.sin(3 * ph) + .012 * rng.standard_normal(len(t))) * env(len(t), .06, .08)
def clarinet(f, d):
    t = T(d); return sum(np.sin(2 * np.pi * f * k * t) * a for k, a in ((1, 1), (3, .55), (5, .28), (7, .14), (9, .07), (2, .05))) * env(len(t), .035, .06)
def pluck(f, d):
    n, N = int(SR * d), int(SR / f); buf = np.convolve(rng.uniform(-1, 1, N), np.ones(4) / 4, "same"); out = np.empty(n)
    for i in range(n): out[i] = buf[i % N]; buf[i % N] = .4985 * (buf[i % N] + buf[(i + 1) % N])
    return out * env(n, .002, .1)
def bell(f, d):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 2), (2.0, .6, 2.6), (2.76, .5, 3.6), (5.4, .25, 6), (8.93, .1, 9))) * env(len(t), .002, .15)
def saw(f, d):
    t = T(d); return sum(np.sin(2 * np.pi * f * dt * k * t + k) / k for dt in (.997, 1, 1.004) for k in range(1, 22)) * env(len(t), .01, .06)
def marimba(f, d):
    t = T(d); return (np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + .35 * np.sin(2 * np.pi * f * 3.9 * t) * np.exp(-t * 16)) * env(len(t), .002, .1)

def mix(events, d):
    x = np.zeros(int(SR * d) + SR)
    for at, s in events: i = int(at * SR); s = s[: len(x) - i]; x[i:i + len(s)] += s
    return x[: int(SR * d)] * env(int(SR * d), .001, .06)

CHORDS = {
    "major": (209.3, 261.63, 313.96), "minor": (212.13, 254.56, 318.2), "sus4": (204.75, 273.01, 307.13),
    "augmented": (203.87, 254.83, 326.19), "viennese": (226.41, 241.5, 316.97),
    "add9": (214.67, 241.5, 268.34, 322.01), "maj7": (186.05, 232.56, 279.07, 348.84), "min7": (190.28, 228.33, 285.41, 342.5),
    "dom7": (188.56, 235.7, 282.84, 339.41), "dim7": (198.71, 238.45, 278.19, 331.18),
}
DYADS = {"octave": (174.42, 348.84), "fifth": (209.3, 313.96), "major-third": (232.56, 290.7), "tritone": (218.03, 305.24), "minor-second": (253.19, 270.07)}
MODES = {"ionian": (0, 2, 4, 5, 7, 9, 11), "lydian": (0, 2, 4, 6, 7, 9, 11), "mixolydian": (0, 2, 4, 5, 7, 9, 10),
         "dorian": (0, 2, 3, 5, 7, 9, 10), "aeolian": (0, 2, 3, 5, 7, 8, 10), "phrygian": (0, 1, 3, 5, 7, 8, 10)}

def drums(kick, snare, hat, bpm, bars=2):
    step = 60 / bpm / 4; t = T(.32)
    k = np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 32)))) * np.exp(-t * 11) * 1.3
    s = (rng.standard_normal(len(t)) * np.exp(-t * 24) * .55 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 26) * .6)
    h = np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 75) * .16
    ev = [((b * len(kick) + i) * step, v) for b in range(bars) for pat, v in ((kick, k), (snare, s), (hat, h)) for i, c in enumerate(pat) if c == "x"]
    return mix(ev, bars * len(kick) * step + .25)

def shepard(pc, d=.55):
    """Octave-spaced tones under a fixed bell curve: the note is clear, the octave isn't (Deutsch's tritone paradox)."""
    t = T(d); x = np.zeros(len(t))
    for o in range(-1, 9):
        f = 32.703 * 2 ** (o + pc / 12); x += np.exp(-.5 * ((np.log2(f / 370)) / 1.05) ** 2) * np.sin(2 * np.pi * f * t)
    return x * env(len(t), .012, .03)

def main():
    shutil.rmtree(OUT, ignore_errors=True)
    phrase = [(0, 72), (.3, 76), (.6, 79), (.9, 84), (1.35, 79)]
    save("test", mix([(a, piano(midi(m), 1.5)) for a, m in phrase], 2.8))
    for k, fs in CHORDS.items(): save(f"chords/{k}", sum(piano(f) for f in fs))
    for k, fs in DYADS.items(): save(f"dyads/{k}", sum(piano(f) for f in fs))
    for k, m in (("c3", 48), ("c4", 60), ("c5", 72), ("c6", 84), ("c7", 96)):
        # Partly even out how loud the ear hears low and high notes.
        save(f"notes/{k}", np.sin(2 * np.pi * midi(m) * T(1.6)) * env(int(SR * 1.6), .04, .2), rms={48: .2, 60: .13, 72: .09, 84: .065, 96: .045}[m])
    tune = [(0, 0, 1), (1, 2, 1), (2, 4, 1.5), (3.5, 5, .5), (4, 4, 1), (5, 3, .5), (5.5, 2, .5), (6, 1, 1), (7, 2, 1), (8, 4, 1), (9, 6, 1), (10, 7, 1.5), (11.5, 6, .5), (12, 5, 1), (13, 1, 1), (14, 0, 2)]
    for k, sc in MODES.items():
        note = lambda deg: midi(62 + sc[deg % 7] + 12 * (deg // 7)); b = .4
        ev = [(at * b, piano(note(g), d * b + .7)) for at, g, d in tune]
        ev += [(at * b, .5 * piano(midi(50 + off), 2.2)) for at in (0, 4, 8, 12, 14) for off in (0, 7)]
        save(f"modes/{k}", mix(ev, 7.4))
    line = [(0, 67), (.35, 71), (.7, 74), (1.05, 79), (1.55, 74), (1.9, 71), (2.25, 67)]
    for k, f, l in (("flute", flute, .36), ("clarinet", clarinet, .36), ("harp", pluck, 1.2), ("bell", bell, 1.4), ("synth", saw, .36)):
        save(f"timbre/{k}", mix([(a, f(midi(m), l if a < 2.2 else max(l, .9))) for a, m in line], 3.4))
    H = "x.x.x.x.x.x.x.x."
    for k, (kick, snare, hat) in {
        "four-square": ("x...x...x...x...", "................", "x...x...x...x..."), "backbeat": ("x.......x.......", "....x.......x...", H),
        "funk": ("x..x..x...x..x..", "....x..x.x..x...", H), "clave": ("x..x..x...x.x...", "...x...x..x....x", "x..x..x..x..x.x."),
        "tangled": (".x....x..x.....x", "..x..x.....x..x.", ".x.x..x..x..x..x")}.items(): save(f"beats/{k}", drums(kick, snare, hat, 104))
    for b in (75, 95, 115, 135, 165): save(f"tempo/bpm-{b}", drums("x......xx.x.....", "....x.......x...", H, b, 1 if b < 90 else 2))
    t = T(2.4); beep = np.sign(np.sin(2 * np.pi * 2050 * t)) * ((t % .6 < .4) & (t % .1 < .055))
    save("annoying/alarm-clock", np.convolve(beep, np.ones(6) / 6, "same"), .07)
    w = 2 * np.pi * np.cumsum(620 + 45 * np.sin(2 * np.pi * .7 * t) + 14 * np.sin(2 * np.pi * 7 * t)) / SR
    save("annoying/mosquito", sum(np.sin(k * w) / k for k in range(1, 9)) * (.55 + .45 * np.sin(2 * np.pi * .45 * t)) * env(len(t), .3, .3), .07)
    save("annoying/feedback", np.sin(2 * np.pi * np.cumsum(2700 + 70 * np.tanh(t * 2)) / SR) * np.minimum(1, (t / 1.4) ** 2) * env(len(t), .1, .08) + .1 * np.sin(2 * np.pi * 1350 * t), .06)
    n = rng.standard_normal(len(t)); spec = np.fft.rfft(n); f = np.fft.rfftfreq(len(t), 1 / SR)
    spec *= sum(np.exp(-.5 * ((f - c) / s) ** 2) for c, s in ((2500, 60), (3300, 90), (4100, 70), (5200, 160)))
    save("annoying/scrape", np.fft.irfft(spec, len(t)) * (.35 + .65 * np.abs(np.sin(2 * np.pi * 19 * t + 5 * np.sin(2 * np.pi * 1.3 * t)))) * env(len(t), .1, .1), .07)
    save("annoying/buzzer", sum(np.sin(2 * np.pi * 118 * k * t) / k ** .5 for k in range(1, 26)) * env(len(t), .01, .03), .08)
    save("chimes/two-tone", mix([(0, bell(midi(81), 1)), (.16, bell(midi(76), 1.4))], 1.6))
    tb = T(.16); pop = lambda a, b: np.sin(2 * np.pi * np.cumsum(np.geomspace(a, b, len(tb))) / SR) * np.exp(-tb * 17) * env(len(tb), .004, .02)
    save("chimes/bubble", mix([(0, pop(320, 900)), (.15, pop(420, 1300))], .5))
    save("chimes/marimba", mix([(i * .11, marimba(midi(m), .8)) for i, m in enumerate((72, 76, 79, 84))], 1.3))
    save("chimes/sparkle", mix([(i * .055, .7 * bell(midi(m), 1)) for i, m in enumerate((84, 88, 91, 96, 100, 103))], 1.5), .08)
    save("chimes/gong", sum(a * np.sin(2 * np.pi * 98 * r * T(2.6)) * np.exp(-T(2.6) * k) for r, a, k in ((1, 1, 1.1), (1.48, .7, 1.4), (2.12, .6, 1.9), (2.9, .4, 2.6), (4.2, .25, 4))) * env(int(SR * 2.6), .01, .3), .13)
    for name, pc in (("c", 0), ("ds", 3), ("fs", 6), ("a", 9), ("e", 4), ("as", 10)): save(f"tritone/{name}", np.concatenate([shepard(pc), shepard((pc + 6) % 12)]))
    t = T(1.8)
    save("synesthesia/low-hum", sum(np.sin(2 * np.pi * 82 * k * t) / k ** 1.6 for k in range(1, 9)) * env(len(t), .25, .3), .15)
    save("synesthesia/bright-bell", bell(midi(93), 1.8), .08)
    save("synesthesia/mid-reed", clarinet(midi(62), 1.6))
    save("synesthesia/deep-drum", np.sin(2 * np.pi * (62 * t + 5 * (1 - np.exp(-t * 20)))) * np.exp(-t * 4.5) + .05 * rng.standard_normal(len(t)) * np.exp(-t * 60), .18)
    save("synesthesia/high-whistle", flute(midi(98), 1.4), .06)
    for k in (8, 10, 12, 13, 14, 15, 16, 17, 18): save(f"pitch/k{k}", .2 * np.sin(2 * np.pi * k * 1000 * T(1.8)) * env(int(SR * 1.8), .08, .08), rms=0, wav=True)
    save("pitch/silent", np.zeros(int(SR * 1.8)), rms=0, wav=True)
    print(sum(1 for _ in OUT.rglob("*.*")), "clips,", round(sum(f.stat().st_size for f in OUT.rglob("*.*")) / 1e6, 1), "MB")

main()
