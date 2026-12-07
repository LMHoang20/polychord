// The site's name and its projects: the one list the nav menu, the home
// page, the Projects page and each project page's <head> are built from.

export const SITE = {
  name: "TonyPoly",
  url: "https://tonypoly.vercel.app",
  repo: "https://github.com/LMHoang20/polychord",
  email: "ntony0783@gmail.com",
};

// i18n: the key of the group's name in the "site" strings (src/i18n/locales/).
export const GROUPS = [
  { id: "jazz", i18n: "groupJazz" },
  { id: "classical", i18n: "groupClassical" },
  { id: "guitar", i18n: "groupGuitar" },
];

// slug: the URL (/projects/<slug>) and the page's file name.
// icon: a name from src/icons.js.
// i18n: the key of the project's name in the "site" strings (src/i18n/locales/);
//   its one-line kicker, card blurb, page subtitle and meta description are
//   the same key plus Kicker, Blurb, Sub and Desc ("polyKicker"…).
// tags: keys of "site" strings too.
export const PROJECTS = [
  {
    slug: "polychord", group: "jazz", icon: "piano", i18n: "poly",
    tags: ["tagJazz", "tagWebAudio"],
  },
  {
    slug: "modulation", group: "jazz", icon: "modulation", i18n: "mod",
    tags: ["tagEar", "tagInstruments"],
  },
  {
    slug: "multinotes", group: "jazz", icon: "multinotes", i18n: "multi",
    tags: ["tagEar"],
  },
  {
    slug: "randomizer", group: "jazz", icon: "randomizer", i18n: "rand",
    tags: ["tagPractice"],
  },
  {
    slug: "harmony", group: "classical", icon: "harmony", i18n: "harmony",
    tags: ["tagVoiceLeading", "tagEngraving", "tagSearch"],
    featured: true,
  },
  {
    slug: "tabs", group: "guitar", icon: "tabs", i18n: "tabs",
    tags: ["tagMusicXML", "tagCanvas", "tagSearch"],
    featured: true,
  },
];

// The Projects menu: featured projects first, then the rest in order.
export const MENU = [...PROJECTS.filter(p => p.featured), ...PROJECTS.filter(p => !p.featured)];

// The language-neutral path; localeUrl() in src/i18n/languages.js gives a language's URL.
export const projectUrl = slug => `/projects/${slug}`;
export const project = slug => PROJECTS.find(p => p.slug === slug);
