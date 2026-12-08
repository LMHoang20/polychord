/* ============================================================
   languages.js: the site's languages and their URLs. No strings, so
   browser code can import it without pulling in every dictionary.

   English is the default and has no prefix (/projects/harmony);
   every other language lives under its code (/vi/projects/harmony).
   ============================================================ */

export const DEFAULT_LANG = "en";

export const LANGUAGES = {
  en: "English", vi: "Tiếng Việt", zh: "中文", ja: "日本語", ko: "한국어",
  th: "ไทย", fr: "Français", es: "Español", ru: "Русский",
};

export const isLanguage = lang => Object.hasOwn(LANGUAGES, lang);

// The URL of a language-neutral path ("/", "/donate", "/projects/tabs") in lang.
export function localeUrl(lang, path = "/") {
  if (!isLanguage(lang) || lang === DEFAULT_LANG) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}

// "/vi/projects/tabs" → { lang: "vi", path: "/projects/tabs" }; "/donate" → { lang: "en", path: "/donate" }.
export function splitLocale(pathname) {
  const m = /^\/([a-z]{2})(?=\/|$)(.*)$/.exec(pathname);
  if (m && isLanguage(m[1]) && m[1] !== DEFAULT_LANG) return { lang: m[1], path: m[2] || "/" };
  return { lang: DEFAULT_LANG, path: pathname || "/" };
}

// getStaticPaths for a page under src/pages/[...lang]/: one copy per language.
export function languagePaths() {
  return Object.keys(LANGUAGES).map(lang => ({ params: { lang: lang === DEFAULT_LANG ? undefined : lang } }));
}
