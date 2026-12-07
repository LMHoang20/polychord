# TonyPoly 🎹

Free music tools that run in the browser, gathered on one site: **[tonypoly.vercel.app](https://tonypoly.vercel.app)**. No accounts, no ads, no tracking. Playback uses recorded instruments (piano, harpsichord, organ, harp, guitar, strings, violin, cello, flute, oboe, clarinet, French horn) through the Web Audio API. Every page has a light and a dark theme and a language picker (English, Vietnamese, Chinese, Japanese, Korean, Thai, French, Spanish, Russian; a project not yet translated into a language shows in English).

| Project | URL | What it does |
| --- | --- | --- |
| **Polychord Analyzer** | `/projects/polychord` | Decodes two stacked chords into an upper structure (e.g. D over C → Cmaj13(#11)), or encodes an interpretation back into a polychord. Shows the pitch-class set, a scale hint and ranked chord interpretations, and plays everything back. |
| **Modulation** | `/projects/modulation` | Ear training for key changes. Generates a diatonic progression (8 chords for 2 keys, 16 for 3) that moves through 2–3 keys, optionally with a melody of chord tones, plays it, and grades your transcription. Enharmonic spellings and common quality spellings are accepted. |
| **Multinotes** | `/projects/multinotes` | Plays up to 10 notes at once (C3–C6); you count how many of each note name you heard, whatever the octave. |
| **Randomizer** | `/projects/randomizer` | Random practice prompts (notes, scales, frets, or any custom list). The setup lives in the URL, so you can bookmark or share it. |
| **Harmony Checker** | `/projects/harmony` | A checker and helper for 4-part SATB harmony (details below). |
| **Tab Player** | `/projects/tabs` | Open a MusicXML score (`.musicxml`, `.xml` or zipped `.mxl`), or drop one on the page. It's turned into guitar tab and played on an animated guitar neck: finger dots, the hand shifting position, strings vibrating, right-hand p-i-m-a plucks. Tuning, capo, tempo, speed, looping, metronome, note-by-note stepping, and "Download MusicXML" (notation + TAB staff, opens in MuseScore or Guitar Pro). |

The old addresses (`/polychord.html`, `/tabs`, …) redirect to the new ones. The Harmony Checker used to be its own site, TonyMony, at tonymony.vercel.app; it now lives at `/projects/harmony`.

### Harmony Checker

| Section | What it does |
| --- | --- |
| **Check my work** | Write S/A on the treble staff and T/B on the bass staff (any key, scale, time signature, note values, rests, accidentals), put Roman numerals under the chords, and every broken rule is marked live: parallel/contrary 5ths and octaves, direct 5ths/octaves, missing or wrong chord tones, wrong bass for the inversion, bad doublings, spacing (S–A and A–T within an octave, T–B within two), crossing, overlap, augmented melodic intervals, cross relations, unresolved tendency tones, ranges and rhythm. |
| **Harmonize for me** | Give a melody or a bass and the chords (or leave some blank), and get several different correct 4-part realizations to compare, play back or open in the checker. |

Roman numerals cover triads and sevenths with figures (6, 64, 7, 65, 43, 42), °/ø/+, extensions and alterations (V9, V13, V7#11, V7b9), mixture (bVI, iv), secondary chords (V65/V, vii°7/ii), N6, It+6, Fr+6, Ger+6 and Cad64, in major, natural/harmonic/melodic minor, harmonic major and the church modes. In extended chords the 5th, 9th and 11th may be left out unless altered (V7#11 needs its 11th); the 13th is always needed. Extended chords are inverted with a dash and a figure (V11-6 has the 3rd in the bass, V11-64 the 5th, V9-42 the 7th). Letter-name symbols (C+, Cdim7, Dm7b5, E7#11, G13), with an optional slash bass note that is one of the chord's tones (C/E, G7/F), can be typed in place of a numeral.

## Running locally

Node 22.23 or later:

```sh
npm install
npm run dev        # http://localhost:4321, reloads as you edit
npm run build      # the static site, in dist/
npm run preview    # serve dist/
```

## Tests

```sh
npm test
```

The tests need no install and no build: Node imports the real modules from `src/scripts/` (with a minimal fake DOM where a page's code needs one), so they test what ships. They cover the music-theory cores, polychord decode/encode, modulation generation and answer checking, the Randomizer's handling of shared URL configs, the Tab Player's MusicXML reader and writer and its fret search, Harmony Checker's rules, harmonizer, engraving and translations, the shared language picker, and the site structure (every project has a page, old URLs redirect, no inline handlers).

## How it's built

The site is built with [Astro](https://astro.build) into plain static files: one HTML page per route, with each page's scripts and styles bundled. There is no server code and no front-end framework at runtime; the tools are plain JavaScript.

```
src/
  site.js              the site's name and its projects: nav menu, home page and page titles are built from it
  layouts/Base.astro   every page's frame: <head>, nav, footer, theme and language scripts
  components/          Nav, Footer, PageHeader, ProjectCard/ProjectGrid, InstrumentSelect
  pages/               index (home), projects (all projects), donate, 404
  pages/projects/      one page per project: polychord, modulation, multinotes, randomizer, harmony, tabs
  scripts/shared/      used by every project
    audio.js           Web Audio playback: recorded instruments, synth fallback, chords, sequences, stop
    i18n.js            language picker; site strings; addTranslations() for a project's own
    chrome.js          theme toggle and Projects menu (runs on every page)
    dom.js             $, val, pulse, esc, and bindActions (data-click / data-change / … instead of onclick)
    donate.js          Donate page
  scripts/jazz/        theory.js (pitch-class chords, no DOM), polychord.js, modulation.js, multinotes.js, randomizer.js
  scripts/harmony/     Harmony Checker: theory, score, checker, harmonizer (no DOM); render (SVG engraving), editor, playback, i18n, app
  scripts/tabs/        musicxml.js, tab.js and export.js (no DOM), guitar.js (tab SVG and animated guitar canvas), player.js
  styles/global.css    theme tokens (light and dark) and the shared components
  styles/jazz.css, tabs.css, harmony.css   one per project family
public/                copied as is: favicons, manifest
  assets/instruments/<name>/<midi>.mp3   one recording every 3 semitones from C2 to C7
  assets/tabs/         Tab Player examples
  fonts/Bravura.woff2  music font for the Harmony Checker
test/                  node:test suites (the Harmony Checker's in test/harmony/)
vercel.json            hosting: build, clean URLs, redirects from old URLs, security headers (CSP etc.)
bot/                   issue bot that runs in Docker with Claude Code (not deployed)
```

Conventions:

- **Modules.** Every script is an ES module with explicit imports. Logic modules don't touch the DOM, so tests import them directly. A project's page module exports `init()`, and its `.astro` page calls it from a bundled `<script>`.
- **Events.** No inline `onclick=` handlers. Markup names an action (`data-click="decode"`, `data-change`, `data-input`, `data-keydown`) and the page maps names to functions with `bindActions()`, or wires elements with `addEventListener`.
- **Styles.** Colours come only from the tokens in `global.css`, which have light and dark values, so every page follows the theme. The Harmony Checker's rules are scoped under `.hm`.
- **Strings.** English is written in the page. Elements with `data-i18n="key"` are translated from the site's or the project's dictionary.
- **A new project:** add an entry to `src/site.js` (it then appears in the nav menu and on the home page), create `src/pages/projects/<slug>.astro` using `Base` with `project="<slug>"`, and put its scripts in `src/scripts/<slug>/`.

### How the Tab Player picks frets

When a file has its own tab (a TAB staff, or `<string>`/`<fret>` marks) and you keep its tuning, those positions are used as they are. Otherwise every note is placed by a search over all the ways to play each chord (a Viterbi search): notes that still ring keep their strings, a chord never needs more than four fingers (the index finger may bar the lowest fret), and the cost favours staying in one hand position, few and short shifts, open strings and lower frets. String numbers and fingerings written in the score are followed where possible. Guitar music written in a plain treble clef is assumed to sound an octave lower (change it with **Octave**), and notes outside the guitar's range move by octaves, with a warning.

**Download MusicXML** writes what's on screen (tuning, capo, the chosen frets and fingers, the tempo) as one guitar part with a notation staff and a TAB staff. It reads back here note for note. Plain-text tab isn't supported: it has no standard way to write rhythm or note lengths.

## Deployment

The site is one Vercel project. Vercel runs `astro build` and serves `dist/` (see `vercel.json`). Connecting the GitHub repo gives a preview deploy for every pull request and a production deploy from `main`. From the CLI:

```sh
vercel          # preview
vercel --prod   # production
```

## Issue bot

People on an allowlist can get changes made without writing code. A bot implements their request and opens a pull request that closes the issue. A maintainer still reviews and merges it.

The bot can run two ways. Turn on only one, or both will answer:

- **Docker + Claude Code** (`bot/`): runs on your own machine and polls GitHub. See [bot/README.md](bot/README.md).
- **GitHub Actions + Gemini** (`.github/workflows/issue-bot.yml`): runs on GitHub, set up below. Gemini's free tier allows only 20 requests a day, which isn't enough for one change, so it needs billing turned on. Turn it off with `gh workflow disable issue-bot.yml`.

Either way:

- **Ask:** open any issue (the *Change request* form helps, but a plain issue works too, e.g. from the mobile app), or comment `/bot <what you want>` on any issue. The repo owner can also comment `/bot` to hand an issue to the bot.
- **Check:** the bot replies with a link to the PR, where Vercel posts a preview link.
- **Revise:** comment `/bot <what to change>` on the bot's PR.

The AI only gets to read and edit files and run `npm test`. Only changes to `src/`, `public/`, `test/` and `README.md` are kept, and the AI never holds a GitHub token. The tests need no install, so the AI can run them; building the site is left to CI and the Vercel preview. Both versions read the allowlist from the `ISSUE_BOT_ALLOWLIST` repo variable.

GitHub Actions setup (once):

```sh
gh variable set ISSUE_BOT_ALLOWLIST --body '["some-login"]'   # JSON array of GitHub logins
gh secret set GEMINI_API_KEY                                  # key from aistudio.google.com/apikey
gh api -X PUT repos/{owner}/{repo}/actions/permissions/workflow \
  -f default_workflow_permissions=read -F can_approve_pull_request_reviews=true
```

The last command lets Actions open pull requests. Optionally set the `GEMINI_MODEL` variable to choose a model. Vercel previews must be public for the requester to see them: in the Vercel project, open **Settings → Deployment Protection** and turn off **Vercel Authentication**.

## Contributing

Issues and pull requests are welcome. Please follow the conventions above, add tests for logic changes, and run `npm test` and `npm run build` before opening a PR.

## License

Code: [MIT](LICENSE).

Instrument recordings in `public/assets/instruments/`: Fluid R3 GM soundfont by Frank Wen, rendered by [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). See [CREDITS.txt](public/assets/instruments/CREDITS.txt).

Music font in `public/fonts/`: [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg, [SIL Open Font License](public/fonts/OFL.txt).
