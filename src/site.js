// The site's name and its projects: the one list the nav menu, the home
// page, the Projects page and each project page's <head> are built from.

export const SITE = {
  name: "TonyPoly",
  url: "https://tonypoly.vercel.app",
  description: "Free, open-source music tools that run in your browser: jazz harmony, ear training, 4-part harmony checking and an animated guitar tab player.",
  repo: "https://github.com/LMHoang20/polychord",
  email: "ntony0783@gmail.com",
};

export const GROUPS = [
  { id: "jazz", name: "Jazz harmony & ear training" },
  { id: "classical", name: "Classical harmony" },
  { id: "guitar", name: "Guitar" },
];

// slug: the URL (/projects/<slug>) and the page's file name.
// icon: a name from src/icons.js.
// i18n: the key of the project's name in the nav translations (shared/i18n.js).
export const PROJECTS = [
  {
    slug: "polychord", group: "jazz", icon: "piano", i18n: "poly",
    name: "Polychord Analyzer", short: "Polychord",
    kicker: "Upper structures, named and split",
    blurb: "Type two stacked chords, some notes or a chord name. It names the chord (D over C7 is C13(#11)), splits it into an upper structure over a lower chord, and plays it. Pitch-class sets, scale hints and readings from other roots.",
    tags: ["Jazz harmony", "Web Audio"],
  },
  {
    slug: "modulation", group: "jazz", icon: "modulation", i18n: "mod",
    name: "Modulation", short: "Modulation",
    kicker: "Ear training for key changes",
    blurb: "Transcribe an 8- or 16-chord progression that moves through two or three keys, with or without a melody, then check your answer. Enharmonics and quality spellings are accepted.",
    tags: ["Ear training", "12 instruments"],
  },
  {
    slug: "multinotes", group: "jazz", icon: "multinotes", i18n: "multi",
    name: "Multinotes", short: "Multinotes",
    kicker: "How many of each note?",
    blurb: "Hear up to ten notes at once between C3 and C6 and count how many of each note name you heard, whatever the octave.",
    tags: ["Ear training"],
  },
  {
    slug: "randomizer", group: "jazz", icon: "randomizer", i18n: "rand",
    name: "Randomizer", short: "Randomizer",
    kicker: "Practice prompts on demand",
    blurb: "Random notes, scales, frets or any list of your own. The whole setup lives in the URL, so a bookmark or a shared link brings it back.",
    tags: ["Practice"],
  },
  {
    slug: "harmony", group: "classical", icon: "harmony", i18n: "harmony",
    name: "Harmony Checker", short: "Harmony Checker",
    kicker: "Four-part SATB voice leading",
    blurb: "Write four-part harmony on a grand staff and every broken rule is marked as you go: parallel 5ths and octaves, missing chord tones, spacing, crossing, unresolved tendency tones. Or give a melody or bass and get several correct harmonizations.",
    tags: ["Voice leading", "Music engraving", "Search"],
    featured: true,
  },
  {
    slug: "tabs", group: "guitar", icon: "tabs", i18n: "tabs",
    name: "Tab Player", short: "Tab Player",
    kicker: "MusicXML to guitar tab, played",
    blurb: "Open a MusicXML score. It's turned into guitar tab, with strings, frets and fingers chosen by a search, and played on an animated guitar with looping and slow-down.",
    tags: ["MusicXML", "Canvas animation", "Search"],
    featured: true,
  },
];

// The Projects menu: featured projects first, then the rest in order.
export const MENU = [...PROJECTS.filter(p => p.featured), ...PROJECTS.filter(p => !p.featured)];

export const projectUrl = slug => `/projects/${slug}`;
export const project = slug => PROJECTS.find(p => p.slug === slug);
