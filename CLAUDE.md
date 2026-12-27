# Zosel Family Survey 2026
A game-like quiz (125 questions, 10 sections) for 9 adult family members, then playful analysis: PCA,
clustering, outliers, self vs. family, family vs. published averages.
Aim: spark debate and capture variety. Gut reactions, affectionate tone, never mean. American spelling.

People: Katarina, Felix, Andy, Renea, Seth, Elizabeth, Jonathan, Zariah, Ania (in Poland).
Personal links: `?user=andy`. Links are not passwords.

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
- GitHub Pages: `.github/workflows/deploy.yml`, started by hand. It builds with `VITE_ANSWERS_URL` (repo variable `ANSWERS_URL`), so answers go to a Google Sheet through `server/google-sheet.gs`. Never set that URL in local builds: tests would write to the real Sheet.
- `server/google-sheet.gs`: pasted into Apps Script by hand; its list of people must match `people.json`. Setup steps are in `README.md`.
- `server/server.mjs`: local version. Serves the quiz, saves one JSON per person in `data/`, rebuilds the CSVs, imports the Sheet. Newest answer wins.
- `scripts/`: builders for media, audio and face sets. Their output in `public/` is in git, so a clone runs without them.
- `analysis/analyze.py`: the results page. `benchmarks.json`, `faces.json`, `color_boundaries.json`: published averages.

## Commands
- `npm run dev`: live-reloading quiz. `npm start`: build and serve at http://localhost:8787
- `npm run check`: validate the question file. `npm test`: server, analysis and full browser runs in Chrome (needs a fresh `npm run build`).
- `npm run results`: charts from `data/` into `analysis/out/index.html`. `npm run csv`: rebuild the CSVs.
- `npm run import -- <file.csv>`: add the Google Sheet's CSV download to `data/`. Safe to repeat.
