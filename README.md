# Zosel Family Survey 2026
A 125-question quiz for the family, the analysis that turns the answers into charts, and the website that shows them.
The quiz is closed. The website now shows the results to anyone with the family's link.

## Run it on your computer
Needs [Node](https://nodejs.org) 22.12 or newer.

```
npm install
npm start
```

Open http://localhost:8787. Answers are saved in `data/`, which is never committed.
Use `npm run dev` instead while editing: the page reloads as you change it.

## Put the results online
GitHub Pages serves every question with its answers, a page per person, and the slideshow. The answers and photos are in one encrypted file, `public/results.bin`.
The key is part of the link, after the `#`. Browsers never send that part to a server, and it is never committed.

1. In the repository, choose Settings > Pages and set the source to "GitHub Actions". This is needed only once.
2. Run `npm run publish-results`. It works out the numbers, writes `public/results.bin` and prints the link.
3. Look at it on your computer with `npm run site` and the second link.
4. Commit and push, then run "Deploy to GitHub Pages" in the Actions tab.

Anyone with the link can see everything and pass it on. The link stays the same as long as `data/site-key.txt` does.
For a new link, delete that file and repeat the steps. Copies of the old encrypted file stay in the git history and still open with the old link.

## Back up the private data
`data/` is never committed, so keep a copy somewhere private: zip the folder and put it in Google Drive. It holds everyone's answers, corrections, ages, photos and the key.
To start again on a new computer, clone the repository, put `data/` back into it, then run `npm install`, `pip install -r requirements.txt` and `npm run show`.
If only the Google Sheet is left, `npm run import` brings back the original answers, without corrections made later.

## Collect answers
This is how the quiz was run: GitHub Pages served it, and a Google Sheet collected the answers.
To do it again, take `.github/workflows/deploy.yml` from commit `e053592`, which builds the quiz in place of the results.
To stop collecting, archive the web app in Apps Script under Deploy > Manage deployments.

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

## Show the results
Needs Python 3.

```
pip install -r requirements.txt
npm run import -- data/sheet.csv
npm run show
```

First save the Sheet's "Answers" tab with File > Download > Comma-separated values, as `data/sheet.csv` (make the folder if it isn't there).
Don't name it `answers.csv`: the import writes its own file with that name.
Importing again is safe: the newest answer to each question wins, and a skip never replaces an answer. Skip the import if the answers were collected on your computer.

`npm run show` works out the numbers and opens a slideshow at http://localhost:8790/results.html. It runs only on your computer.
Arrow keys or space move through it, up and down skip whole slides, F is full screen and M lists the slides.
On a video call, share the computer's sound too. Song clips need internet.

Optional: `data/show.json` names the couples, parents and children for the slides that compare them, and hides slides.
It can also hold everyone's `ages` (the slides only use their order) and `faces`: `{ "ana": 1 }` shows `data/people/1.jpg` instead of Ana's initials.
A slide's id is in the address bar after the `#`.

```json
{ "couples": [["ana", "ben"]], "parents": ["ana", "ben"], "children": ["cleo"], "joined": ["dan"], "hide": ["spice"] }
```

## Tests
`npm run build` and `npm run build-site`, then `npm test`. Needs Chrome and the Python packages above.

## Rebuilding pictures and sounds
Not needed to run the quiz. The scripts in `scripts/` made everything in `public/`, and each explains its usage at the top.
`make_audio.py` also needs ffmpeg.

## Credits
- Faces: Face Research Lab London Set, DeBruine & Jones (2017), https://doi.org/10.6084/m9.figshare.5047666, CC BY 4.0. Cropped and resized.
- Other pictures: sources are listed in [scripts/media.json](scripts/media.json), and authors and licenses, where recorded, in [credits.json](public/media/credits.json).
  Movie posters, book covers and album covers belong to their owners.
- Song previews stream from Apple.
