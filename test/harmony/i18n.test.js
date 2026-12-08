import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.js";
import { LOCALES, strings } from "../../src/i18n/index.js";
import { LANGUAGES } from "../../src/i18n/languages.js";
import { trMsg, trPos } from "../../src/scripts/harmony/messages.js";

// The strings the Harmony Checker page embeds for its scripts, in one language.
const dict = lang => strings(lang, ["harmony", "harmonyMessages"]);
const translated = Object.keys(LOCALES).filter(l => LOCALES[l].harmonyMessages);

test("i18n: Harmony Checker languages have the page and its messages, with the same keys", () => {
  assert.deepEqual(translated.sort(), ["es", "fr", "ja", "ko", "ru", "th", "vi", "zh"]);
  // Plural keys count once, whatever forms the language has ("nErr_one", "nErr_few"… are "nErr").
  const base = dict => [...new Set(Object.keys(dict).map(k => k.replace(/_(zero|one|two|few|many|other)$/, "")))].sort();
  const keys = ns => base(LOCALES.vi[ns]);
  for (const lang of Object.keys(LANGUAGES)) {
    const L = LOCALES[lang];
    assert.equal(Boolean(L.harmonyMessages), lang !== "en" && Boolean(L.harmony), `${lang}: page strings and messages go together`);
    if (!L.harmonyMessages) continue;
    assert.deepEqual(base(L.harmony), keys("harmony"), lang);
    assert.deepEqual(Object.keys(L.harmonyMessages).sort(), keys("harmonyMessages"), lang);
    assert.deepEqual(Object.keys(L.harmonyMessages.terms).sort(), Object.keys(LOCALES.vi.harmonyMessages.terms).sort(), lang);
  }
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
  for (const lang of translated) {
    for (const m of msgs) {
      const t = trMsg(m, dict(lang));
      assert.notEqual(t, m, `${lang}: ${m}`);
      assert.ok(!/\$\d|undefined/.test(t), `${lang}: ${t}`);
    }
  }
  assert.equal(trMsg("The Alto part is empty.", dict("vi")), "Bè Alto đang trống.");
  assert.equal(trPos("bar 2, beat 3", dict("vi")), "ô nhịp 2, phách 3");
});

test("i18n: English, and languages without Harmony Checker strings, leave results as written", () => {
  for (const lang of ["en", "xx"]) {   // "xx": a language with no strings at all
    assert.equal(trMsg("The Alto part is empty.", dict(lang)), "The Alto part is empty.");
    assert.equal(trPos("bar 2, beat 3", dict(lang)), "bar 2, beat 3");
  }
});
