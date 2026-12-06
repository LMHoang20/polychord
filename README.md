# TonyPoly 🎹

A free, browser-based playground for jazz harmony (and a guitar tab player). No accounts, no tracking, no build step: plain HTML, CSS and JavaScript, with recorded classical instruments (piano, harpsichord, organ, harp, guitar, strings, violin, cello, flute, oboe, clarinet, French horn) played through the Web Audio API.

| Tool | What it does |
| --- | --- |
| **Polychord Analyzer** | Decodes two stacked chords into an upper structure (e.g. D over C → Cmaj13(#11)), or encodes an interpretation back into a polychord. Shows the pitch-class set, a scale hint and ranked chord interpretations, and plays everything back. |
| **Modulation** | Ear training for key changes. Generates a diatonic progression (8 chords for 2 keys, 16 for 3) that moves through 2–3 keys, optionally with a melody of chord tones, plays it, and grades your transcription. Enharmonic spellings and common quality spellings are accepted. |
| **Randomizer** | Random practice prompts (notes, scales, frets, or any custom list). The setup lives in the URL, so you can bookmark or share it. |
| **Tab Player** | Open a MusicXML score (`.musicxml`, `.xml` or zipped `.mxl`) or paste a plain-text tab. It's turned into guitar tab and played on an animated guitar neck: finger dots, the hand shifting position, strings vibrating, right-hand p-i-m-a plucks. Tuning, capo, tempo, speed, looping, metronome, note-by-note stepping, and "copy as text tab". |

## TonyMony (sister site)

`tonymony/` is a second site, deployed as its own Vercel project: a checker and helper for 4-part SATB harmony. Same approach: plain HTML, CSS and JavaScript, no build step.

| Section | What it does |
| --- | --- |
| **Check my work** | Write S/A on the treble staff and T/B on the bass staff (any key, scale, time signature, note values, rests, accidentals), put Roman numerals under the chords, and every broken rule is marked live: parallel/contrary 5ths and octaves, direct 5ths/octaves, missing or wrong chord tones, wrong bass for the inversion, bad doublings, spacing (S–A and A–T within an octave, T–B within two), crossing, overlap, augmented melodic intervals, cross relations, unresolved tendency tones, ranges and rhythm. |
| **Harmonize for me** | Give a melody or a bass and the chords (or leave some blank), and get several different correct 4-part realizations to compare, play back or open in the checker. |

Roman numerals cover triads and sevenths with figures (6, 64, 7, 65, 43, 42), °/ø/+, extensions and alterations (V9, V13, V7#11, V7b9), mixture (bVI, iv), secondary chords (V65/V, vii°7/ii), N6, It+6, Fr+6, Ger+6 and Cad64, in major, natural/harmonic/melodic minor, harmonic major and the church modes. In extended chords the 5th, 9th and 11th may be left out unless altered (V7#11 needs its 11th); the 13th is always needed. Extended chords are inverted with a dash and a figure (V11-6 has the 3rd in the bass, V11-64 the 5th, V9-42 the 7th). Letter-name symbols (C+, Cdim7, Dm7b5, E7#11, G13), with an optional slash bass note that is one of the chord's tones (C/E, G7/F), can be typed in place of a numeral.

```
tonymony/
  vercel.json      its own hosting config (output dir public/, CSP)
  public/
    index.html     the whole app (two tabs, light/dark)
    js/theory.js   spelled pitches, intervals, keys, scales, Roman numerals (no DOM)
    js/score.js    score model and timing (no DOM)
    js/checker.js  the voice-leading rules (no DOM)
    js/harmonizer.js  voicing search (no DOM)
    js/render.js   SVG engraving with the Bravura music font
    js/editor.js   the clickable staff, toolbar and keyboard input
    js/audio.js    piano playback
    js/app.js      page wiring
    js/i18n.js     language picker (en, vi, zh, th, fr, es, ru) for the menu, headings, Results (messages and counts) and Donate page
    donate.html    Donate page (bank details; QR image goes in assets/donate-qr.png)
  test/            node:test suites (run by npm test)
```

Run it with `npm run dev:mony`, or `python3 -m http.server -d tonymony/public 8000`.

## Running locally

Any static file server works. The site lives in `public/`:

```sh
npm run dev               # serves public/ at http://localhost:3000
# or
python3 -m http.server -d public 8000
```

Opening the HTML files directly via `file://` mostly works too. Only the Randomizer's URL persistence needs a server.

## Tests

The tests need Node 22 or later and have no dependencies:

```sh
npm test
```

They load the real browser scripts from `public/js/` into a sandbox with a minimal fake DOM, so they test what actually ships: the music-theory core, polychord decode/encode, modulation generation and answer checking, the Randomizer's handling of shared URL configs, and the Tab Player's MusicXML reader, fret search and text-tab parser.

## Project layout

```
public/            everything that gets deployed
  *.html           one page per tool, plus donate.html and 404.html
  css/styles.css   shared styles
  assets/instruments/<name>/<midi>.mp3
                   instrument recordings, one every 3 semitones from C2 to C7
  js/theory.js     music-theory core (no DOM, no audio)
  js/audio.js      Web Audio playback (instrument samples, synth fallback) and small DOM helpers
  js/<page>.js     page logic
  js/musicxml.js   MusicXML / .mxl reader: parts, voices, ties, repeats, tempo, TAB staves (no DOM)
  js/tab.js        fret assignment, fingering, text tab in/out, tempo timeline (no DOM)
  js/guitar.js     tab rendering (SVG) and the animated guitar (canvas)
  js/tabplayer.js  Tab Player page: loading, settings, playback scheduling
  assets/tabs/     Tab Player examples
test/              node:test suites + a script loader
vercel.json        hosting config: output dir and security headers (CSP etc.)
bot/               issue bot that runs in Docker with Claude Code (not deployed)
```

The scripts are classic `<script>` tags that share globals, in this load order: `theory.js` → `audio.js` → page script. The Tab Player adds `musicxml.js` → `tab.js` → `guitar.js` before its page script.

### How the Tab Player picks frets

When a file has its own tab (a TAB staff, or `<string>`/`<fret>` marks) and you keep its tuning, those positions are used as they are. Otherwise every note is placed by a search over all the ways to play each chord (a Viterbi search): notes that still ring keep their strings, a chord never needs more than four fingers (the index finger may bar the lowest fret), and the cost favours staying in one hand position, few and short shifts, open strings and lower frets. String numbers and fingerings written in the score are followed where possible. Guitar music written in a plain treble clef is assumed to sound an octave lower (change it with **Octave**), and notes outside the guitar's range move by octaves, with a warning.

Plain-text tabs get their rhythm from the spacing: inside each bar, notes are placed in time like they're spaced in the text (rounded to 16ths), using the time signature you choose. String names (`e B G D A E`, `D A D G B e`, 4-string bass, 7-string) set the tuning.

## Deployment

The site is hosted on Vercel as a static site. `vercel.json` serves `public/` as is and sets security headers. There is no build or install step.

```sh
vercel          # preview
vercel --prod   # production
```

Connecting the GitHub repo to the Vercel project gives a preview deploy for every pull request and a production deploy from `main`.

TonyMony is a second Vercel project on the same repo. In Vercel, choose **Add New → Project**, import this repository again, set **Root Directory** to `tonymony` and **Framework Preset** to *Other*, and leave the build and install commands empty. Its `tonymony/vercel.json` does the rest. The root `.vercelignore` keeps `tonymony/` out of TonyPoly's deploys. From the CLI: `cd tonymony && vercel --prod`.

## Issue bot

People on an allowlist can get changes made without writing code. A bot implements their request and opens a pull request that closes the issue. A maintainer still reviews and merges it.

The bot can run two ways. Turn on only one, or both will answer:

- **Docker + Claude Code** (`bot/`): runs on your own machine and polls GitHub. See [bot/README.md](bot/README.md).
- **GitHub Actions + Gemini** (`.github/workflows/issue-bot.yml`): runs on GitHub, set up below. Gemini's free tier allows only 20 requests a day, which isn't enough for one change, so it needs billing turned on. Turn it off with `gh workflow disable issue-bot.yml`.

Either way:

- **Ask:** open any issue (the *Change request* form helps, but a plain issue works too, e.g. from the mobile app), or comment `/bot <what you want>` on any issue. The repo owner can also comment `/bot` to hand an issue to the bot.
- **Check:** the bot replies with a link to the PR, where Vercel posts a preview link.
- **Revise:** comment `/bot <what to change>` on the bot's PR.

The AI only gets to read and edit files and run `npm test`. Only changes to `public/`, `test/` and `README.md` are kept (the Docker version also keeps `tonymony/public/` and `tonymony/test/`, so it can work on TonyMony too), and the AI never holds a GitHub token. Both versions read the allowlist from the `ISSUE_BOT_ALLOWLIST` repo variable.

GitHub Actions setup (once):

```sh
gh variable set ISSUE_BOT_ALLOWLIST --body '["some-login"]'   # JSON array of GitHub logins
gh secret set GEMINI_API_KEY                                  # key from aistudio.google.com/apikey
gh api -X PUT repos/{owner}/{repo}/actions/permissions/workflow \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
```

The last command lets Actions open pull requests. Optionally set the `GEMINI_MODEL` variable to choose a model. Vercel previews must be public for the requester to see them: in the Vercel project, open **Settings → Deployment Protection** and turn off **Vercel Authentication**.

## Contributing

Issues and pull requests are welcome. Please keep the zero-dependency, no-build approach, add tests for logic changes, and run `npm test` before opening a PR.

## License

Code: [MIT](LICENSE).

Instrument recordings in `public/assets/instruments/`: Fluid R3 GM soundfont by Frank Wen, rendered by [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). See [CREDITS.txt](public/assets/instruments/CREDITS.txt).
