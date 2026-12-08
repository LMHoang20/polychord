import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { load } from "./load.js";
import { strings } from "../src/i18n/index.js";

/* ---------- Polychord ---------- */
const poly = fields => load(["shared/audio.js", "jazz/polychord.js"], { fields: { lower: "C7", upper: "D", ...fields } });

test("polychord: D over C7 reads as C13(#11), upper structure II", async () => {
  const p = await poly();
  assert.equal(p.get("current.name"), "C13(#11)");
  assert.match(p.el("reading").innerHTML, /C13\(#11\)/);
  assert.match(p.el("reading").innerHTML, /Upper structure II/);
  assert.match(p.el("result").innerHTML, /Other Roots/);
  assert.equal(p.el("inputMsg").hidden, true);
});

test("polychord: Em over C names Cmaj7 and switching tabs brings back Em over C", async () => {
  const p = await poly({ lower: "C", upper: "Em" });
  assert.equal(p.get("current.name"), "Cmaj7");
  p.get("setMode")("name");
  assert.equal(p.el("chordName").value, "Cmaj7");
  p.el("lower").value = p.el("upper").value = "";
  p.get("setMode")("chords");
  assert.equal(p.el("lower").value, "C");
  assert.equal(p.el("upper").value, "Em");
  assert.equal(p.get("current.name"), "Cmaj7");
});

test("polychord: a chord name splits into two chords; notes use the first as the root", async () => {
  const p = await poly();
  p.get("setMode")("name");
  p.el("chordName").value = "C7(#9,b13)";
  p.get("update")();
  assert.deepEqual(p.data("[current.split.upper, current.split.lower]"), ["Ab", "C7"]);
  p.get("setMode")("notes");
  assert.equal(p.el("notes").value, "C Eb E G Ab Bb");
  p.el("notes").value = "A C E G";
  p.get("update")();
  assert.equal(p.get("current.name"), "Am7");
  p.el("notes").value = "C G";
  p.get("update")();
  assert.equal(p.get("current.name"), "C5");
  assert.equal(p.get("current.split"), null);
  assert.match(p.el("reading").innerHTML, /don't split into two chords/);
});

test("polychord: input it can't read shows why and keeps the last result", async () => {
  const p = await poly({ upper: "Dsus9" });
  assert.equal(p.get("update")(), false);
  assert.equal(p.el("inputMsg").hidden, false);
  assert.match(p.el("inputMsg").textContent, /the upper chord/);
  assert.equal(p.el("upper").classList.contains("input-invalid"), true);
  p.get("setMode")("name");
  p.el("chordName").value = "Cmaj7(#4)";
  assert.equal(p.get("update")(), false);
  assert.match(p.el("inputMsg").textContent, /chord name/);
});

/* ---------- Modulation ---------- */
const mod = () => load(["shared/audio.js", "jazz/modulation.js"], { fields: { optKeys: "random" }, strings: strings("en", ["modulation"]) });

test("modulation: exercises have 8 diatonic chords across 2–3 distinct consecutive keys", async () => {
  const m = await mod();
  const gen = m.get("generateExercise");
  const OFFSETS = m.get("MAJOR_OFFSETS"), QUAL = m.get("MAJOR_DEGREE_QUALITY");
  for (let run = 0; run < 200; run++) {
    const keyCount = run % 2 ? 3 : 2;
    const ex = gen(keyCount);
    const total = keyCount === 3 ? 16 : 8;
    assert.equal(ex.chords.length, total);
    assert.equal(ex.keys.length, keyCount);
    assert.equal(ex.lengths.reduce((a, b) => a + b, 0), total);
    for (let i = 1; i < ex.keys.length; i++) assert.notEqual(ex.keys[i], ex.keys[i - 1]);
    for (const c of ex.chords) {
      assert.equal(c.rootPC, (c.keyRoot + OFFSETS[c.degree - 1]) % 12);
      assert.equal(c.quality, QUAL[c.degree - 1]);
    }
  }
});

test("modulation: melody uses only notes of each chord", async () => {
  const m = await mod();
  const ex = m.get("generateExercise")(3, true);
  const midi = m.get("chordMidi");
  for (const c of ex.chords) {
    assert.ok(c.melody.length > 0);
    const pcs = midi(c).map(n => n % 12);
    for (const n of c.melody) assert.ok(pcs.includes(n % 12));
  }
  assert.equal(m.get("generateExercise")(2).chords[0].melody, undefined);
});

test("modulation: answer checking tolerates enharmonics and quality spellings", async () => {
  const ok = (await mod()).get("isChordCorrect");
  const Bbm = { rootPC: 10, quality: "m" }, Bdim = { rootPC: 11, quality: "dim" }, C = { rootPC: 0, quality: "" };
  for (const s of ["Bbm", "A#min", "bb -", "B♭ minor", "A♯m"]) assert.equal(ok(s, Bbm), true, s);
  for (const s of ["Bdim", "Bo", "B°", "Cb dim"]) assert.equal(ok(s, Bdim), true, s);
  for (const s of ["G7", "g 7"]) assert.equal(ok(s, { rootPC: 7, quality: "7" }), true, s);
  assert.equal(ok("G", { rootPC: 7, quality: "7" }), false);
  assert.equal(ok("Cb", { rootPC: 11, quality: "" }), true);
  for (const s of ["C", "Cmaj", "CM", "c major"]) assert.equal(ok(s, C), true, s);
  for (const s of ["", "Cm", "D", "C7", "Csus4"]) assert.equal(ok(s, C), false, s);
});

test("modulation: tally counts each question once and only full marks as correct", async () => {
  const m = await mod();
  const n = () => m.data("currentExercise.chords.length");
  const answer = () => { for (let i = 0; i < n(); i++) m.el("slot" + i).value = m.data(`chordName(currentExercise.chords[${i}])`); };
  answer();
  m.get("checkAnswers")();
  m.get("checkAnswers")();   // checking again must not count twice
  assert.equal(m.el("tally").textContent, "1 / 1 questions correct");
  m.get("buildExercise")();
  m.get("checkAnswers")();   // blank answers: wrong
  assert.equal(m.el("tally").textContent, "1 / 2 questions correct");
  m.get("buildExercise")();
  m.get("revealAnswers")();
  assert.equal(m.el("tally").textContent, "1 / 3 questions correct");
});

test("modulation: changing the instrument returns a promise that settles", async () => {
  const m = await mod();
  await m.get("setInstrument")("organ");
  assert.equal(m.data("instrument"), "organ");
});

/* ---------- Multinotes ---------- */
const multi = () => load(["shared/audio.js", "jazz/multinotes.js"], { fields: { optCount: "random" } });

test("multinotes: generates different notes between C3 and C6", async () => {
  const gen = (await multi()).get("generateNotes");
  for (let run = 0; run < 200; run++) {
    const count = 1 + (run % 10);
    const notes = gen(count);
    assert.equal(notes.length, count);
    assert.equal(new Set(notes).size, count);
    for (const n of notes) assert.ok(n >= 48 && n <= 84);
  }
});

test("multinotes: counts notes by name, ignoring octave", async () => {
  const counts = (await multi()).data("countByName([60, 72, 64, 79])"); // C4, C5, E4, G5
  assert.deepEqual(counts, [2, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0]);
});

test("multinotes: answer checking treats blank as 0", async () => {
  const ok = (await multi()).get("isCountCorrect");
  assert.equal(ok("2", 2), true);
  assert.equal(ok(" 2 ", 2), true);
  assert.equal(ok("", 0), true);
  assert.equal(ok("0", 0), true);
  assert.equal(ok("1", 2), false);
  assert.equal(ok("", 1), false);
  assert.equal(ok("abc", 0), false);
});

test("multinotes: tally counts each question once and only full marks as correct", async () => {
  const m = await multi();
  const answer = () => m.data("countByName(currentNotes)").forEach((n, i) => { m.el("slot" + i).value = String(n); });
  answer();
  m.get("checkAnswers")();
  m.get("checkAnswers")();   // checking again must not count twice
  assert.equal(m.el("tally").textContent, "1 / 1 questions correct");
  m.get("buildExercise")();
  m.get("checkAnswers")();   // blank answers: wrong (at least one note always plays)
  assert.equal(m.el("tally").textContent, "1 / 2 questions correct");
  m.get("buildExercise")();
  m.get("revealAnswers")();
  assert.equal(m.el("tally").textContent, "1 / 3 questions correct");
});

/* ---------- Instruments (audio.js) ---------- */
const audio = () => load(["shared/audio.js"]);
const publicFile = path => new URL(`../public/${path}`, import.meta.url);

test("instruments: the picker has a label for every instrument audio.js has", async () => {
  const names = (await audio()).data("INSTRUMENTS");
  const en = strings("en", ["site"]);
  for (const name of names) assert.ok(en[`inst${name[0].toUpperCase()}${name.slice(1)}`], name);
  for (const page of ["polychord", "modulation", "multinotes"]) {
    assert.match(readFileSync(new URL(`../src/pages/[...lang]/projects/${page}.astro`, import.meta.url), "utf8"), /<InstrumentSelect\b/, page);
  }
});

test("instruments: every instrument has all its recordings", async () => {
  const a = await audio();
  const [low, high, step] = a.data("[SAMPLE_LOW,SAMPLE_HIGH,SAMPLE_STEP]");
  for (const name of a.data("INSTRUMENTS")) {
    for (let m = low; m <= high; m += step) {
      assert.ok(existsSync(publicFile(`assets/instruments/${name}/${m}.mp3`)), `${name}/${m}.mp3`);
    }
  }
});

test("instruments: each note plays the nearest recording at the right speed", async () => {
  const a = await audio();
  const near = m => a.data(`nearestSample(${m})`);
  assert.deepEqual(near(60), { midi: 60, rate: 1 });                 // recorded
  assert.equal(near(61).midi, 60);                                    // one up: speed up
  assert.ok(Math.abs(near(61).rate - 2 ** (1 / 12)) < 1e-12);
  assert.equal(near(62).midi, 63);                                    // one down: slow down
  assert.ok(Math.abs(near(62).rate - 2 ** (-1 / 12)) < 1e-12);
  assert.equal(near(20).midi, 36);                                    // below the range
  assert.equal(near(110).midi, 96);                                   // above the range
});

/* ---------- Randomizer ---------- */
const rnd = search => load(["jazz/randomizer.js"], { search });
const cfgParam = cfg => "?cfg=" + encodeURIComponent(JSON.stringify(cfg));

test("randomizer: no ?cfg falls back to the default note/scale setup", async () => {
  assert.deepEqual((await rnd("")).data("configs.map(c=>c.name)"), ["Note", "Scale / Quality"]);
});

test("randomizer: round-trips a shared config, including '%' in words", async () => {
  const cfg = [{ name: "Tempo", type: "word", min: 1, max: 12, words: "50%, 75%, 100%" }];
  const r = await rnd(cfgParam(cfg));
  assert.equal(r.get("configs[0].words"), "50%, 75%, 100%");
  assert.match(r.get("values[0]"), /^(50|75|100)%$/);
});

test("randomizer: malformed shared links don't break the page", async () => {
  assert.deepEqual((await rnd("?cfg=not-json")).data("configs.map(c=>c.name)"), ["Note", "Scale / Quality"]);
  assert.equal((await rnd(cfgParam({ a: 1 }))).get("configs.length"), 2);
  const r = await rnd(cfgParam([null, 7, { name: "Fret", type: "number", min: 0, max: 15 }]));
  assert.deepEqual(r.data("configs.map(c=>c.name)"), ["Fret"]);
  const v = r.get("values[0]");
  assert.ok(v >= 0 && v <= 15);
  const many = await rnd(cfgParam(Array.from({ length: 20 }, (_, i) => ({ name: "x" + i }))));
  assert.equal(many.get("configs.length"), many.get("MAX"));
});
