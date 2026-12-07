import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { LANGUAGES, DEFAULT_LANG, localeUrl, splitLocale, languagePaths } from "../src/i18n/languages.js";
import { LOCALES, strings, translator, runtimeJson } from "../src/i18n/index.js";
import { PROJECTS } from "../src/site.js";

const ROOT = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), "utf8");
const en = LOCALES.en;
const others = Object.keys(LANGUAGES).filter(l => l !== DEFAULT_LANG);

/* ---------- Languages and URLs ---------- */

test("i18n: English plus eight languages, each with a locale file", () => {
  assert.deepEqual(Object.keys(LANGUAGES), ["en", "vi", "zh", "ja", "ko", "th", "fr", "es", "ru"]);
  assert.deepEqual(Object.keys(LOCALES), Object.keys(LANGUAGES));
  const files = readdirSync(new URL("src/i18n/locales/", ROOT)).sort();
  assert.deepEqual(files, Object.keys(LANGUAGES).map(l => `${l}.json`).sort());
});

test("i18n: English keeps its URLs, other languages get a prefix", () => {
  assert.equal(localeUrl("en", "/"), "/");
  assert.equal(localeUrl("en", "/projects/tabs"), "/projects/tabs");
  assert.equal(localeUrl("vi", "/"), "/vi");
  assert.equal(localeUrl("vi", "/donate"), "/vi/donate");
  assert.equal(localeUrl("xx", "/donate"), "/donate");
  assert.deepEqual(splitLocale("/vi/projects/harmony"), { lang: "vi", path: "/projects/harmony" });
  assert.deepEqual(splitLocale("/vi"), { lang: "vi", path: "/" });
  assert.deepEqual(splitLocale("/projects"), { lang: "en", path: "/projects" });
  assert.deepEqual(splitLocale("/en/projects"), { lang: "en", path: "/en/projects" });   // English has no prefix
  assert.deepEqual(splitLocale("/"), { lang: "en", path: "/" });
  for (const lang of Object.keys(LANGUAGES)) for (const path of ["/", "/donate", "/projects/harmony"]) {
    assert.deepEqual(splitLocale(localeUrl(lang, path)), { lang, path });
  }
  assert.deepEqual(languagePaths().map(p => p.params.lang), [undefined, ...others]);
});

/* ---------- The locale files ---------- */

test("i18n: every language has all the site strings (nav, footer, Donate, project names)", () => {
  const keys = Object.keys(en.site).sort();
  for (const p of PROJECTS) assert.ok(en.site[p.i18n], `en has ${p.i18n}`);
  for (const lang of others) assert.deepEqual(Object.keys(LOCALES[lang].site).sort(), keys, lang);
});

test("i18n: other languages only use keys English has (harmonyMessages has no English)", () => {
  for (const lang of others) {
    for (const [ns, dict] of Object.entries(LOCALES[lang])) {
      if (ns === "harmonyMessages") continue;
      assert.ok(en[ns], `${lang}: namespace ${ns} has no English`);
      const plurals = new Set(Object.keys(en[ns]).map(k => k.replace(/_(one|other)$/, "")));
      for (const k of Object.keys(dict)) assert.ok(k in en[ns] || plurals.has(k.replace(/_\w+$/, "")), `${lang}.${ns}.${k}`);
    }
  }
});

test("i18n: a project's keys don't clash with the site's", () => {
  for (const ns of Object.keys(en).filter(n => n !== "site")) {
    for (const k of Object.keys(en[ns])) assert.ok(!(k in en.site), `${ns}.${k} is also a site key`);
  }
});

test("i18n: markup only in strings whose English has it (those pages render them as HTML)", () => {
  for (const lang of others) for (const [ns, dict] of Object.entries(LOCALES[lang])) {
    if (ns === "harmonyMessages") continue;
    for (const [k, v] of Object.entries(dict)) {
      if (/<[a-z]/i.test(v)) assert.match(en[ns][k], /<[a-z]/i, `${lang}.${ns}.${k} has markup, English doesn't`);
    }
  }
});

test("i18n: every t(\"key\") in the pages and components exists in English", () => {
  const flat = Object.assign({}, ...Object.values(en));
  const files = [];
  (function walk(dir) {
    for (const f of readdirSync(new URL(dir, ROOT), { withFileTypes: true })) {
      if (f.isDirectory()) walk(`${dir}${f.name}/`);
      else if (f.name.endsWith(".astro")) files.push(`${dir}${f.name}`);
    }
  })("src/");
  let used = 0;
  for (const f of files) for (const m of read(f).matchAll(/\bt\("(\w+)"\)/g)) { used++; assert.ok(m[1] in flat, `${f}: ${m[1]}`); }
  assert.ok(used > 40);
  for (const f of files) assert.doesNotMatch(read(f), /data-i18n/, `${f} still uses data-i18n`);
});

/* ---------- Lookup ---------- */

test("i18n: missing strings fall back to English; a typo fails the build", () => {
  assert.equal(translator("fr")("home"), "Accueil");
  // "xx": a language with no strings at all (every real one is complete), so all English
  assert.equal(translator("xx", ["site", "harmony"])("tabCheck"), "Check my work");
  assert.equal(translator("xx", ["site", "modulation"])("modTitle"), "Modulation");
  assert.throws(() => translator("vi")("hoem"), /no "hoem"/);
});

test("i18n: plurals use the language's own forms, never English's", () => {
  assert.equal(translator("en", ["harmony"]).plural("nErr", 1), "1 error");
  assert.equal(translator("en", ["harmony"]).plural("nErr", 3), "3 errors");
  assert.equal(translator("fr", ["harmony"]).plural("nErr", 1), "1 erreur");
  assert.equal(translator("fr", ["harmony"]).plural("nErr", 2), "2 erreurs");
  assert.equal(translator("ru", ["harmony"]).plural("nErr", 2), "2 ошибки");      // Russian "few"
  assert.equal(translator("ru", ["harmony"]).plural("nErr", 5), "5 ошибок");      // Russian "many"
  assert.equal(translator("ru", ["harmony"]).plural("nErr", 21), "21 ошибка");
  assert.equal(translator("vi", ["harmony"]).plural("nWarn", 2), "2 cảnh báo");   // one form only
  assert.equal(translator("xx", ["harmony"]).plural("nErr", 1), "1 error");       // untranslated: English, by English rules
  assert.equal(translator("xx", ["harmony"]).plural("nErr", 2), "2 errors");
  assert.ok(!("nErr_one" in strings("vi", ["harmony"])));                         // English "one" doesn't leak in
});

test("i18n: harmonyMessages has no English fallback", () => {
  assert.equal(strings("en", ["harmonyMessages"]).terms, undefined);
  assert.equal(strings("xx", ["harmonyMessages"]).terms, undefined);
  assert.ok(strings("vi", ["harmonyMessages"]).terms);
});

test("i18n: strings embedded for page scripts are safe inside <script>", () => {
  const json = runtimeJson("vi", ["harmony"]);
  assert.doesNotMatch(json, /</);
  assert.equal(JSON.parse(json).rulesErr, LOCALES.vi.harmony.rulesErr);
});

/* ---------- The browser side ---------- */

const CLIENT = new URL("../src/scripts/shared/i18n.js", import.meta.url).href;

async function client({ lang = "en", path = "/", search = "", hash = "", embedded } = {}) {
  const el = embedded && { textContent: JSON.stringify(embedded) };
  const store = {};
  let went = null;
  globalThis.document = { documentElement: { lang }, getElementById: id => (id === "i18n-strings" ? el : null) };
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  globalThis.location = { pathname: path, search, hash, assign: url => { went = url; } };
  const mod = await import(CLIENT);
  return { mod, store, went: () => went };
}

test("i18n: page scripts read the embedded strings, with plural forms", async () => {
  const { mod } = await client({ lang: "fr", embedded: strings("fr", ["site", "harmony"]) });
  assert.equal(mod.pageLanguage(), "fr");
  assert.equal(mod.t("copied"), "Copié ✓");
  assert.equal(mod.t("nope"), "nope");
  assert.equal(mod.tn("nErr", 2), "2 erreurs");
  await client({ lang: "en", embedded: strings("en", ["harmony"]) });
  assert.equal(mod.tn("nErr", 1), "1 error");
  assert.equal(mod.tn("nErr", 4), "4 errors");
  await client({ lang: "xx", embedded: strings("xx", ["harmony"]) });
  assert.equal(mod.tn("nErr", 1), "1 error");
});

test("i18n: the picker goes to this page in the chosen language and remembers it", async () => {
  const s = await client({ lang: "vi", path: "/vi/projects/randomizer", search: "?cfg=x", hash: "#top" });
  const select = { addEventListener(_e, f) { this.onchange = f; } };
  s.mod.initLanguagePicker(select);
  assert.equal(select.value, "vi");
  select.value = "en";
  select.onchange();
  assert.equal(s.went(), "/projects/randomizer?cfg=x#top");
  assert.equal(s.store.lang, "en");
  assert.equal(s.mod.languageUrl("ja", { pathname: "/", search: "", hash: "" }), "/ja");
});
