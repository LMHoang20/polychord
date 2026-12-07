import { test } from "node:test";
import assert from "node:assert/strict";

const I18N = new URL("../src/scripts/shared/i18n.js", import.meta.url).href;
let n = 0;

// A fresh i18n module against a tiny fake page: one translatable element and the nav's <select>.
async function setup(saved) {
  const el = { dataset: { i18n: "home" }, innerHTML: "Home" };
  const options = [];
  const select = { innerHTML: "", appendChild: o => options.push(o), addEventListener(_e, f) { this.onchange = f; } };
  const store = { lang: saved };
  globalThis.document = {
    documentElement: {},
    querySelectorAll: () => [el],
    createElement: () => ({}),
  };
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  const i18n = await import(`${I18N}?n=${n++}`);
  i18n.initLanguagePicker(select);
  return { i18n, el, select, options, store };
}

test("i18n: offers English plus eight languages, in the nav picker", async () => {
  const s = await setup();
  const codes = ["en", "vi", "zh", "ja", "ko", "th", "fr", "es", "ru"];
  assert.deepEqual(Object.keys(s.i18n.LANGUAGES), codes);
  assert.deepEqual(s.options.map(o => o.value), codes);
});

test("i18n: every language has the same site strings as Vietnamese", async () => {
  const { SITE_I18N, LANGUAGES } = (await setup()).i18n;
  const keys = Object.keys(SITE_I18N.vi).sort();
  for (const lang of Object.keys(LANGUAGES).filter(l => l !== "en")) {
    assert.deepEqual(Object.keys(SITE_I18N[lang]).sort(), keys, lang);
  }
});

test("i18n: saved language is applied on load, and English is restored", async () => {
  const s = await setup("fr");
  assert.equal(s.el.innerHTML, "Accueil");
  assert.equal(globalThis.document.documentElement.lang, "fr");
  assert.equal(s.select.value, "fr");
  s.select.value = "en";
  s.select.onchange();
  assert.equal(s.el.innerHTML, "Home");
  assert.equal(s.store.lang, "en");
});

test("i18n: unknown saved language falls back to English", async () => {
  assert.equal((await setup("xx")).el.innerHTML, "Home");
});

test("i18n: a project's strings are added, missing ones fall back to English, listeners hear changes", async () => {
  const s = await setup("ko");
  const heard = [];
  s.i18n.onLanguageChange(lang => heard.push(lang));
  s.i18n.addTranslations({ ko: { greeting: "안녕하세요" } });
  assert.equal(s.i18n.tr("greeting", "Hello"), "안녕하세요");
  assert.equal(s.i18n.tr("notTranslated", "Fallback"), "Fallback");
  s.select.value = "th";
  s.select.onchange();
  assert.equal(s.i18n.currentLanguage(), "th");
  assert.equal(s.i18n.tr("greeting", "Hello"), "Hello");
  assert.deepEqual(heard, ["ko", "th"]);   // addTranslations re-applies, then the change
});

test("i18n: Modulation's strings exist in the same keys for each of its languages", async () => {
  await setup();
  const { MOD_I18N } = await import("../src/scripts/jazz/modulation.js");
  const keys = Object.keys(MOD_I18N.vi).sort();
  for (const [lang, strings] of Object.entries(MOD_I18N)) assert.deepEqual(Object.keys(strings).sort(), keys, lang);
});
