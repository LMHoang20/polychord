/* ============================================================
   i18n.js: the language picker in the nav, and strings for page
   scripts. The words themselves are in src/i18n/locales/.

   Each language has its own URLs (/vi/projects/harmony), and pages are
   built already translated. Picking a language goes to the same page
   in that language and remembers the choice in localStorage ("lang"),
   so the English pages send a returning visitor to their language
   (an inline script in the Base layout).

   Text a script writes at run time comes from the strings the page
   embeds in <script id="i18n-strings"> (the Base layout's strings prop).
   ============================================================ */
import { DEFAULT_LANG, isLanguage, localeUrl, splitLocale } from "../../i18n/languages.js";

export const LANG_KEY = "lang";

export function pageLanguage() {
  const lang = document.documentElement.lang;
  return isLanguage(lang) ? lang : DEFAULT_LANG;
}

let cacheEl, cache = {};

// The page's strings (merged with English when the page was built).
export function strings() {
  const el = document.getElementById && document.getElementById("i18n-strings");
  if (el !== cacheEl) {
    cacheEl = el;
    try { cache = el ? JSON.parse(el.textContent) : {}; } catch (e) { cache = {}; }
  }
  return cache;
}

// The string for key. The page embeds English for anything untranslated,
// so a missing key is a typo and shows as itself.
export function t(key) {
  const s = strings()[key];
  return typeof s === "string" ? s : key;
}

// The form of key for the count n ("key_one", "key_other"…), with $1 filled in.
export function tn(key, n) {
  const dict = strings();
  const rules = new Intl.PluralRules(dict[`${key}@plural`] || pageLanguage());   // "@plural": English forms, English rules
  const form = dict[`${key}_${rules.select(n)}`] ?? dict[`${key}_other`] ?? key;
  return form.replace("$1", n);
}

// This page in lang, keeping the query and the hash.
export function languageUrl(lang, loc = location) {
  return localeUrl(lang, splitLocale(loc.pathname).path) + loc.search + loc.hash;
}

export function initLanguagePicker(select) {
  if (!select) return;
  select.value = pageLanguage();
  select.addEventListener("change", () => {
    try { localStorage.setItem(LANG_KEY, select.value); } catch (e) { /* private mode */ }
    location.assign(languageUrl(select.value));
  });
}
