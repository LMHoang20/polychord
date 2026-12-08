# TonyPoly 🎹

Free music tools that run in the browser, gathered on one site: **[tonypoly.vercel.app](https://tonypoly.vercel.app)**. No accounts, no ads, no tracking. Playback uses recorded instruments (piano, harpsichord, organ, harp, guitar, strings, violin, cello, flute, oboe, clarinet, French horn) through the Web Audio API. Every page has a light and a dark theme and comes in nine languages, each at its own URL: English at `/projects/harmony`, the others under their code (`/vi`, `/zh`, `/ja`, `/ko`, `/th`, `/fr`, `/es`, `/ru`, e.g. `/vi/projects/harmony`). Text not yet translated into a language shows in English.

| Project | URL | What it does |
| --- | --- | --- |
| **Polychord Analyzer** | `/projects/polychord` | Type two stacked chords, a list of notes or a chord name; switching between them carries the chord over. It names the chord (D over C7 → C13(#11)), splits it into an upper structure over a lower chord, and plays it. Shows the pitch-class set, a scale hint and the same notes named from other roots. |
| **Modulation** | `/projects/modulation` | Ear training for key changes. Generates a diatonic progression (8 chords for 2 keys, 16 for 3) that moves through 2–3 keys, optionally with a melody of chord tones, plays it, and grades your transcription. Enharmonic spellings and common quality spellings are accepted. |
| **Multinotes** | `/projects/multinotes` | Plays up to 10 notes at once (C3–C6); you count how many of each note name you heard, whatever the octave. |
| **Randomizer** | `/projects/randomizer` | Random practice prompts (notes, scales, frets, or any custom list). The setup lives in the URL, so you can bookmark or share it. |
| **Harmony Checker** | `/projects/harmony` | A checker and helper for 4-part SATB harmony (details below). |
| **Tab Player** | `/projects/tabs` | Open a MusicXML score (`.musicxml`, `.xml` or zipped `.mxl`), or drop one on the page. It's turned into guitar tab and played on an animated guitar neck: finger dots, the hand shifting position, strings vibrating, right-hand p-i-m-a plucks. Tuning, capo, tempo, speed, looping, metronome, note-by-note stepping, and "Download MusicXML" (notation + TAB staff, opens in MuseScore or Guitar Pro). |

The old addresses (`/polychord.html`, `/tabs`, …) redirect to the new ones. The Harmony Checker used to be its own site, TonyMony, at tonymony.vercel.app; it now lives at `/projects/harmony`, and `tonymony/` (still that Vercel project's Root Directory) redirects every TonyMony address there.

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

The tests need no install and no build: Node imports the real modules from `src/scripts/` (with a minimal fake DOM where a page's code needs one), so they test what ships. They cover the music-theory cores, chord naming (every set of notes names and reads back exactly) and polychord splitting, modulation generation and answer checking, the Randomizer's handling of shared URL configs, the Tab Player's MusicXML reader and writer and its fret search, Harmony Checker's rules, harmonizer, engraving and message translations, the locale files (every language has the site's strings, no stray keys, no typos in the pages' keys) and language URLs, and the site structure (every project has a page, old URLs redirect, no inline handlers).

## How it's built

The site is built with [Astro](https://astro.build) into plain static files: one HTML page per route, with each page's scripts and styles bundled. There is no server code and no front-end framework at runtime; the tools are plain JavaScript.

```
src/
  site.js              the site's name and its projects: nav menu, home page and page titles are built from it
  i18n/                every translated string, and the language URLs
    locales/<lang>.json  one file per language, English (en.json) included, grouped by namespace
    languages.js       the languages, localeUrl() and splitLocale() (safe to import in browser code)
    index.js           build-time lookup: pageI18n(Astro) gives a page its language, t() and url()
  layouts/Base.astro   every page's frame: <head> (canonical, hreflang), nav, footer, theme and language scripts
  components/          Nav, Footer, PageHeader, ProjectCard/ProjectGrid, InstrumentSelect
  pages/[...lang]/     every page, built once per language: index (home), projects (all projects), donate
  pages/[...lang]/projects/  one page per project: polychord, modulation, multinotes, randomizer, harmony, tabs
  pages/404.astro      not found (English only)
  scripts/shared/      used by every project
    audio.js           Web Audio playback: recorded instruments, synth fallback, chords, sequences, stop
    i18n.js            language picker; t() / tn() for text a script writes at run time
    chrome.js          theme toggle and Projects menu (runs on every page)
    dom.js             $, val, pulse, esc, and bindActions (data-click / data-change / … instead of onclick)
    donate.js          Donate page
  scripts/jazz/        theory.js and chordname.js (pitch-class chords and chord names, no DOM), polychord.js, modulation.js, multinotes.js, randomizer.js
  scripts/harmony/     Harmony Checker: theory, score, checker, harmonizer (no DOM); render (SVG engraving), editor, playback, messages (rule messages in the page's language), app
  scripts/tabs/        musicxml.js, tab.js and export.js (no DOM), guitar.js (tab SVG and animated guitar canvas), player.js
  styles/global.css    theme tokens (light and dark) and the shared components
  styles/jazz.css, tabs.css, harmony.css   one per project family
public/                copied as is: favicons, manifest
  assets/instruments/<name>/<midi>.mp3   one recording every 3 semitones from C2 to C7
  assets/tabs/         Tab Player examples
  fonts/Bravura.woff2  music font for the Harmony Checker
test/                  node:test suites (the Harmony Checker's in test/harmony/)
vercel.json            hosting: build, clean URLs, redirects from old URLs, security headers (CSP etc.)
```

Conventions:

- **Modules.** Every script is an ES module with explicit imports. Logic modules don't touch the DOM, so tests import them directly. A project's page module exports `init()`, and its `.astro` page calls it from a bundled `<script>`.
- **Events.** No inline `onclick=` handlers. Markup names an action (`data-click="playCurrent"`, `data-change`, `data-input`, `data-keydown`) and the page maps names to functions with `bindActions()`, or wires elements with `addEventListener`.
- **Styles.** Colours come only from the tokens in `global.css`, which have light (sage, with warm cream for Play) and dark (violet) values, so every page follows the theme. Text uses `--text-strong`, `--text-primary`, `--text-secondary` and `--text-tertiary` (strongest to faintest), `--text-accent` / `--text-accent-2` / `--text-info` for coloured text, and `--text-on-accent` / `--text-on-play` on filled buttons; a test checks they stay readable in both themes. Gradients go through the `--fill-*` tokens and glows through `--shadow-accent` / `--play-glow`, so the nav's plain-look toggle (`data-look="plain"`, remembered like the theme) can flatten them all. The Harmony Checker's rules are scoped under `.hm`.
- **Strings.** Every translated string lives in `src/i18n/locales/<lang>.json`, English included, under a namespace (`site`, `modulation`, `harmony`, `harmonyMessages`). Pages are built already translated: a page or component calls `const { t, url } = pageI18n(Astro, ["site", "<namespace>"])` and writes `{t("key")}` (or `set:html={t("key")}` when the English has markup), and links with `url("/donate")`. A key English doesn't have fails the build. A language may leave keys or whole namespaces out; English fills in. Plurals are `key_one` / `key_other` etc., chosen by `Intl.PluralRules`. Text a script writes at run time uses `t()` / `tn()` from `scripts/shared/i18n.js`, which reads only the namespaces the page lists in Base's `strings` prop (embedded in the page, one language). The Harmony Checker's rule messages are the exception: `checker.js` writes them in English and `harmony/messages.js` matches them to the `harmonyMessages` templates. Text nobody has translated yet stays in the page; to translate it, give it a key in `en.json` and use `t()`.
- **Languages.** English has no URL prefix; the others are `/<code>/…`. Picking a language in the nav goes to the same page in that language and remembers it, and the English pages send a visitor with a saved choice to their language. Each page has a canonical URL and `hreflang` links to its other languages. Adding a language: add it to `LANGUAGES` in `src/i18n/languages.js`, add `locales/<code>.json` with at least the `site` strings, and import it in `src/i18n/index.js`.
- **A new project:** add an entry to `src/site.js` (it then appears in the nav menu and on the home page), create `src/pages/[...lang]/projects/<slug>.astro` (starting with `export const getStaticPaths = languagePaths;`) using `Base` with `project="<slug>"`, add the project's name under its `i18n` key to the `site` strings of every locale, and put its scripts in `src/scripts/<slug>/`.

### How the Tab Player picks frets

When a file has its own tab (a TAB staff, or `<string>`/`<fret>` marks) and you keep its tuning, those positions are used as they are. Otherwise every note is placed by a search over all the ways to play each chord (a Viterbi search): notes that still ring keep their strings, a chord never needs more than four fingers (the index finger may bar the lowest fret), and the cost favours staying in one hand position, few and short shifts, open strings and lower frets. String numbers and fingerings written in the score are followed where possible. Guitar music written in a plain treble clef is assumed to sound an octave lower (change it with **Octave**), and notes outside the guitar's range move by octaves, with a warning.

**Download MusicXML** writes what's on screen (tuning, capo, the chosen frets and fingers, the tempo) as one guitar part with a notation staff and a TAB staff. It reads back here note for note. Plain-text tab isn't supported: it has no standard way to write rhythm or note lengths.

## Deployment

The site is one Vercel project. Vercel runs `astro build` and serves `dist/` (see `vercel.json`). Connecting the GitHub repo gives a preview deploy for every pull request and a production deploy from `main`. From the CLI:

```sh
vercel          # preview
vercel --prod   # production
```

## Change requests

Not a coder? Open an issue describing what you'd like (the *Change request* form helps, but a plain issue works too, e.g. from the mobile app). If you're on the maintainer's list, a bot replies within a few minutes with a pull request and a preview link; comment `/bot <what to change>` on that pull request to revise it. A maintainer still reviews and merges every change.

## Contributing

Issues and pull requests are welcome. Please follow the conventions above, add tests for logic changes, and run `npm test` and `npm run build` before opening a PR.

## License

Code: [MIT](LICENSE).

Instrument recordings in `public/assets/instruments/`: Fluid R3 GM soundfont by Frank Wen, rendered by [midi-js-soundfonts](https://github.com/gleitz/midi-js-soundfonts), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). See [CREDITS.txt](public/assets/instruments/CREDITS.txt).

Music font in `public/fonts/`: [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg, [SIL Open Font License](public/fonts/OFL.txt).
