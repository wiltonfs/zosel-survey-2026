# Zosel Family Survey 2026
A game-like quiz (125 questions, 10 sections) for 9 adult family members, then playful analysis: PCA,
clustering, outliers, self vs. family, family vs. published averages.
Aim: spark debate and capture variety. Gut reactions, affectionate tone, never mean. American spelling.

People: Katarina, Felix, Andy, Renea, Seth, Elizabeth, Jonathan, Zariah, Ania (in Poland).
The quiz is closed (December 2026). The website now shows the results to anyone with the family's link.

## Rules that matter
- All answers are saved with names. Answers about family members (`"about": "family"`) go to `data/raw/` and
  feed the PCAs. Anything shown to the group uses averages and patterns, never who ranked whom.
  The one exception is where people put themselves.
- No default answers. Rankings start empty, sliders need a touch, item order is shuffled and recorded.
- Never ask people to compare faces across ethnic groups.
- Instant transitions on phones. Dragging must not fight scrolling.
- Keep committed repo size below GitHub.com limits. The repo is meant to be public: never commit answers (`data/`, `analysis/out/`).

## Layout
- `src/data/questions.json`: all content. Item ids come from labels, so renaming a label orphans saved answers.
- `src/data/people.json`: add `"photo": "andy.jpg"` with the file in `public/media/people/`. Photos there become public with the site and repo.
- `src/components/questions/`: one component per question type. `src/utils/submit.ts`: the only place that knows where answers go.
- GitHub Pages: `.github/workflows/deploy.yml`, started by hand, builds the results site (`vite.site.config.ts`, `site/`, `src/site/`) into `dist-site/`. The quiz only runs locally.
- `scripts/publish.mjs`: packs `results.json` and the headshots into `public/results.bin`, encrypted. Only fields listed in its `trim` reach the website. The key is in `data/site-key.txt` and in the family's link: never commit, print or log it anywhere public.
- `src/utils/address.ts`: the key and the place on the page share the part after `#`. Build every link with `hashFor`, or it loses the key.
- `src/site/`: one card per question, made for phones. It reuses `Chip` and `Thing` from `src/results/parts.tsx`; class names start with `s-`.
- While the quiz ran, the site was built with `VITE_ANSWERS_URL`, and answers went to a Google Sheet through `server/google-sheet.gs`. Never set that URL in local builds: tests would write to the real Sheet.
- Corrections to answers go through the local server's `/api/submit` with a new `at`, so a later import can't undo them.
- `server/google-sheet.gs`: pasted into Apps Script by hand; its list of people must match `people.json`. Setup steps are in `README.md`.
- `server/server.mjs`: local version. Serves the quiz, saves one JSON per person in `data/`, rebuilds the CSVs, imports the Sheet. Newest answer wins; a skip never replaces an answer.
- `scripts/`: builders for media, audio and face sets. Their output in `public/` is in git, so a clone runs without them.
- `analysis/analyze.py`: answers to `analysis/out/results.json`, the only thing the slideshow reads. `benchmarks.json`, `faces.json`, `color_boundaries.json`: published averages. `scripts/face_benchmark.py` adds the men's and women's averages to `faces.json`.
- `results.html`, `src/results/`: the results slideshow, on a 1600 x 900 stage. `vite.results.config.ts` runs it locally with plain results; the website has it with the encrypted ones. The quiz build must not include it.
- `data/show.json`: couples, parents, ages, slides to hide, and `faces`: which picture in `data/people/` is whose (`"andy": 4` is `4.jpg`). Those photos are only published encrypted, and the full family photo never. Never show or export exact ages, only their order. The repo is public, so findings and family facts go there or in `results.json`, never in slide code.
- "Taste" similarity: every question weighs the same; family, Crystal Ball, gear and hearing questions are left out.
- Groups on the maps: the best split into three over all the answers (not the dots), with at most one person alone.
- Slides never show the name of a color, only the chip.

## Commands
- `npm run dev`: live-reloading quiz. `npm start`: build and serve at http://localhost:8787
- `npm run check`: validate the question file. `npm test`: server, analysis and full browser runs in Chrome (needs a fresh `npm run build` and `npm run build-site`).
- `npm run show`: work out the numbers and open the slideshow at http://localhost:8790/results.html. `npm run results`: only the numbers.
- `npm run publish-results`: work out the numbers, encrypt them for the website and print the link. `npm run site`: build the website and serve it at http://localhost:8792.
- `node tests/site.mjs analysis/out/results.json data shots`: check the website with the real results, with pictures in `tests/out/site`.
- `node tests/deck.mjs shots`: walk through every slide, with pictures in `tests/out/deck`. `npm run csv`: rebuild the CSVs.
- `npm run import -- <file.csv>`: add the Google Sheet's CSV download to `data/`. Safe to repeat.
