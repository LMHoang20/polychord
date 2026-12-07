/* ============================================================
   index.js: every translated string on the site, looked up at build
   time. The strings are in locales/<lang>.json, one file per language,
   grouped by namespace:

     site             nav, footer, home, Projects and Donate pages; each
                      project's name, kicker, card blurb, subtitle and meta
                      description; tags, groups and instrument names
     modulation       the Modulation page
     harmony          the Harmony Checker page and its Results area
     harmonyMessages  the checker's rule messages, matched against the
                      English that checker.js writes (harmony/messages.js)

   English (en.json) has every key. Another language may leave keys out,
   or a whole namespace, and English is used in their place. A namespace
   that has no English (harmonyMessages: its English is checker.js's own
   wording) has no fallback.

   Plurals follow Intl.PluralRules: "key_one", "key_other" and so on.
   A language's plural comes as a whole from one language: its own forms,
   or English's (then marked "key@plural": "en", so English rules pick).

   Only build-time code imports this file. Browser code reads the
   strings a page embeds (runtimeJson) through scripts/shared/i18n.js.
   ============================================================ */
import { DEFAULT_LANG, LANGUAGES, isLanguage, localeUrl } from "./languages.js";
import en from "./locales/en.json" with { type: "json" };
import vi from "./locales/vi.json" with { type: "json" };
import zh from "./locales/zh.json" with { type: "json" };
import ja from "./locales/ja.json" with { type: "json" };
import ko from "./locales/ko.json" with { type: "json" };
import th from "./locales/th.json" with { type: "json" };
import fr from "./locales/fr.json" with { type: "json" };
import es from "./locales/es.json" with { type: "json" };
import ru from "./locales/ru.json" with { type: "json" };

export const LOCALES = { en, vi, zh, ja, ko, th, fr, es, ru };

const PLURAL = /^(.+)_(zero|one|two|few|many|other)$/;

// own over English. A plural the language has its own forms for keeps only
// those forms, so French "one" doesn't fall back to English "one"; one it
// doesn't have keeps English's forms and is marked to use English rules.
function overEnglish(english = {}, own = {}) {
  const out = { ...english };
  const ownPlurals = new Set(Object.keys(own).map(k => PLURAL.exec(k)?.[1]).filter(Boolean));
  for (const k of Object.keys(out)) {
    const base = PLURAL.exec(k)?.[1];
    if (!base) continue;
    if (ownPlurals.has(base)) delete out[k];
    else out[`${base}@plural`] = DEFAULT_LANG;
  }
  return Object.assign(out, own);
}

// Every string of the given namespaces in lang, as one flat object.
export function strings(lang, namespaces) {
  const own = LOCALES[lang] || {};
  return Object.assign({}, ...namespaces.map(ns => lang === DEFAULT_LANG ? en[ns] : overEnglish(en[ns], own[ns])));
}

// The form of key for the count n ("$1 errors"), with n filled in.
export function plural(dict, lang, key, n) {
  const rules = new Intl.PluralRules(dict[`${key}@plural`] || lang);
  const form = dict[`${key}_${rules.select(n)}`] ?? dict[`${key}_other`] ?? dict[key];
  return form === undefined ? undefined : form.replace("$1", n);
}

// t(key): the string in lang. A key English doesn't have is a typo: the build fails.
export function translator(lang, namespaces = ["site"]) {
  const dict = strings(lang, namespaces);
  const t = key => {
    if (typeof dict[key] !== "string") throw new Error(`i18n: no "${key}" in ${namespaces.join(", ")}`);
    return dict[key];
  };
  t.plural = (key, n) => plural(dict, lang, key, n);
  return t;
}

// For a component or page: its language (from the [...lang] route), t() and
// url(), which turns a language-neutral path into this language's URL.
export function pageI18n(astro, namespaces = ["site"]) {
  const lang = isLanguage(astro.params.lang) ? astro.params.lang : DEFAULT_LANG;
  return { lang, t: translator(lang, namespaces), url: path => localeUrl(lang, path) };
}

// The strings a page's scripts need at run time, as JSON that is safe inside <script>.
export function runtimeJson(lang, namespaces) {
  return JSON.stringify(strings(lang, namespaces)).replace(/</g, "\\u003c");
}

export { DEFAULT_LANG, LANGUAGES };
