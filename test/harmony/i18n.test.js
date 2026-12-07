import { test } from "node:test";
import assert from "node:assert/strict";
import { load, setGlobals } from "./load.js";

// A one-element page, so the shared picker can switch languages.
const el = { dataset: { i18n: "tabCheck" }, innerHTML: "Check my work" };
setGlobals({ document: { documentElement: {}, querySelectorAll: () => [el] } });
const shared = await import("../../src/scripts/shared/i18n.js");
const mony = await import("../../src/scripts/harmony/i18n.js");
mony.registerTranslations();
const use = lang => shared.applyLanguage(lang);

test("i18n: every Harmony Checker language has the same keys as Vietnamese", () => {
  const keys = Object.keys(mony.I18N.vi).sort();
  for (const lang of Object.keys(mony.I18N)) assert.deepEqual(Object.keys(mony.I18N[lang]).sort(), keys, lang);
  for (const lang of Object.keys(mony.I18N_WORDS)) assert.ok(mony.I18N[lang], `${lang} has words but no strings`);
});

test("i18n: Harmony Checker's languages are offered by the site's picker", () => {
  for (const lang of Object.keys(mony.I18N)) assert.ok(shared.LANGUAGES[lang], lang);
  assert.deepEqual(Object.keys(mony.I18N).sort(), ["es", "fr", "ru", "th", "vi", "zh"]);
});

test("i18n: the page's strings switch with the site's picker", () => {
  use("fr");
  assert.equal(el.innerHTML, "Vérifier mon travail");
  use("ja");                                   // no Harmony Checker strings: English
  assert.equal(el.innerHTML, "Check my work");
  use("en");
  assert.equal(el.innerHTML, "Check my work");
});

test("i18n: every checker message is translated in every language", () => {
  // A score that trips most rules: crossing, spacing, range, parallels, wrong chords, short parts…
  const mess = load().get(`checkScore(scoreFromText({ key: "C", scale: "major",
    S: "E5 D5 G5 C5 G6/h", A: "G4 A4 E4 E4 F4", T: "C4 C4 D4 F3 B3 C4", B: "C3 G3 G3 B2 B3",
    numerals: ["I", "V", "IV", "Ger+6", "viiø7", "xyz"] })).issues`);
  const msgs = mess.map(x => x.msg);
  msgs.push("Add Roman numerals under the bass to check the chords too. For now only voice leading is checked.",
    "Parallel octaves between the Soprano and Bass (C5/C3 → D5/D3).",
    "Direct (hidden) 5ths in the outer voices: the Soprano leaps into a perfect 5th in similar motion with the Bass.",
    "All four parts move up together. Move at least one part the other way for independent lines.",
    "All four parts move down together. Move at least one part the other way for independent lines.");
  assert.ok(msgs.length > 5);
  for (const lang of Object.keys(mony.I18N)) {
    use(lang);
    for (const m of msgs) {
      const t = mony.trMsg(m);
      assert.notEqual(t, m, `${lang}: ${m}`);
      assert.ok(!/\$\d|undefined/.test(t), `${lang}: ${t}`);
    }
  }
  use("vi");
  assert.equal(mony.trMsg("The Alto part is empty."), "Bè Alto đang trống.");
  assert.equal(mony.trPos("bar 2, beat 3"), "ô nhịp 2, phách 3");
  use("en");
});

test("i18n: English, and languages without Harmony Checker strings, leave results as written", () => {
  for (const lang of ["en", "ja", "ko"]) {
    use(lang);
    assert.equal(mony.trMsg("The Alto part is empty."), "The Alto part is empty.");
    assert.equal(mony.trPos("bar 2, beat 3"), "bar 2, beat 3");
  }
  use("en");
});
