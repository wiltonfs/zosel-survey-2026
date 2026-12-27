# Zosel Family Survey 2026
A 125-question quiz for the family, and the analysis that turns the answers into charts.

## Run it on your computer
Needs [Node](https://nodejs.org) 22.12 or newer.

```
npm install
npm start
```

Open http://localhost:8787. Answers are saved in `data/`, which is never committed.
Use `npm run dev` instead while editing: the page reloads as you change it.

## Put it online
GitHub Pages serves the quiz, and a Google Sheet collects the answers.

**1. Google Sheet**
1. Create a new Google Sheet. Keep it private: it will hold everyone's answers with names.
2. Open Extensions > Apps Script, replace what's there with [server/google-sheet.gs](server/google-sheet.gs), and save.
3. Choose Deploy > New deployment > Web app. Set "Execute as" to yourself and "Who has access" to "Anyone".
4. Approve the permissions and copy the web app URL. It ends in `/exec`.

If you change the script later, use Deploy > Manage deployments > Edit > New version, which keeps the same URL.

**2. GitHub**
1. In Settings > Pages, set the source to "GitHub Actions".
2. In Settings > Secrets and variables > Actions > Variables, add `ANSWERS_URL` with the web app URL.
3. In the Actions tab, run "Deploy to GitHub Pages". Run it again whenever you want to publish changes.

**3. Check it**
Open `https://<account>.github.io/<repo>/?user=felix`, answer a question, then submit from the question menu.
A row should appear in the Sheet's "Answers" tab. Delete that row, and clear the site's data in your browser to reset the quiz.

Personal links end in `?user=` and a name from [people.json](src/data/people.json). They are not passwords.
The web app URL is visible in the site's code. A stranger could use it to add rows, but not to read or change any.

## Make the charts
Needs Python 3.

```
pip install -r requirements.txt
npm run import -- data/sheet.csv
npm run results
```

First save the Sheet's "Answers" tab with File > Download > Comma-separated values, as `data/sheet.csv` (make the folder if it isn't there).
Don't name it `answers.csv`: the import writes its own file with that name.
Importing again is safe: the newest answer to each question wins. Skip the import if the answers were collected on your computer.
Then open `analysis/out/index.html`.

## Tests
`npm run build`, then `npm test`. Needs Chrome and the Python packages above.

## Rebuilding pictures and sounds
Not needed to run the quiz. The scripts in `scripts/` made everything in `public/`, and each explains its usage at the top.
`make_audio.py` also needs ffmpeg.

## Credits
- Faces: Face Research Lab London Set, DeBruine & Jones (2017), https://doi.org/10.6084/m9.figshare.5047666, CC BY 4.0. Cropped and resized.
- Other pictures: sources are listed in [scripts/media.json](scripts/media.json), and authors and licenses, where recorded, in [credits.json](public/media/credits.json).
  Movie posters, book covers and album covers belong to their owners.
- Song previews stream from Apple.
