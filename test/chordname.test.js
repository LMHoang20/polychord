import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.js";

const c = await load(["jazz/theory.js", "jazz/chordname.js"]);
const get = c.get;
const nameChord = get("nameChord"), parseChordName = get("parseChordName"), findPolychord = get("findPolychord");
const parseChord = get("parseChord"), QUALITIES = Object.keys(get("CHORD_QUALITIES")), NOTE_NAMES = get("NOTE_NAMES");
const sorted = pcs => [...pcs].sort((a, b) => a - b);
const union = (...chords) => sorted(new Set(chords.flatMap(ch => parseChord(ch))));

test("chord names: every set of notes is named and read back exactly", () => {
  for (const root of [0, 3, 10]) {
    for (let mask = 0; mask < 2048; mask++) {
      const rel = [0];
      for (let i = 1; i < 12; i++) if (mask & (1 << (i - 1))) rel.push(i);
      const pcs = sorted(rel.map(i => (i + root) % 12));
      const name = nameChord(root, pcs);
      const back = parseChordName(name);
      assert.ok(back, `${name} parses`);
      assert.equal(back.root, root, name);
      assert.deepEqual(back.pcs, pcs, name);
    }
  }
});

test("chord names: polychords get their standard names", () => {
  const name = (upper, lower) => nameChord(parseChord(lower)[0], union(lower, upper));
  assert.equal(name("D", "C7"), "C13(#11)");
  assert.equal(name("Em", "C"), "Cmaj7");
  assert.equal(name("E", "C"), "Cmaj7(b13)");       // E G# B over C: the G# is a b13, not a #9
  assert.equal(name("D", "C"), "C6/9(#11)");        // no seventh, so not maj13
  assert.equal(name("D", "Cmaj7"), "Cmaj13(#11)");
  assert.equal(name("Eb", "C7"), "C7(#9)");
  assert.equal(name("F#", "C7"), "C7(b9,#11)");
  assert.equal(name("Ab", "C7"), "C7(#9,b13)");
  assert.equal(name("A", "C7"), "C7(b9,13)");
  assert.equal(name("E", "G7"), "G7(b9,13)");
  assert.equal(name("Bb", "C"), "C11");
  assert.equal(name("G", "C"), "Cmaj9");
  assert.equal(name("Gm", "C"), "C9");
  assert.equal(name("Ebaug", "Cm"), "CmMaj7");
});

test("chord names: common symbols are read", () => {
  const pcs = s => parseChordName(s).pcs;
  assert.deepEqual(pcs("Cmaj13(#11)"), [0, 2, 4, 6, 7, 9, 11]);
  assert.deepEqual(pcs("G13"), sorted([7, 11, 2, 5, 9, 4]));
  assert.deepEqual(pcs("Fmaj7#11"), sorted([5, 9, 0, 4, 11]));
  assert.deepEqual(pcs("C7alt"), [0, 1, 3, 4, 6, 8, 10]);
  assert.deepEqual(pcs("Cm7b5"), [0, 3, 6, 10]);
  assert.deepEqual(pcs("Cø"), [0, 3, 6, 10]);
  assert.deepEqual(pcs("Cdim7"), [0, 3, 6, 9]);
  assert.deepEqual(pcs("C6/9"), [0, 2, 4, 7, 9]);
  assert.deepEqual(pcs("Cm(maj7)"), [0, 3, 7, 11]);
  assert.deepEqual(pcs("C7sus4"), [0, 5, 7, 10]);
  assert.deepEqual(pcs("Cadd9"), [0, 2, 4, 7]);
  assert.deepEqual(pcs("Bb7(b9,#11)"), sorted([10, 2, 5, 8, 11, 4]));
  assert.deepEqual(pcs("C7b9#11"), [0, 1, 4, 6, 7, 10]);
  assert.deepEqual(pcs("C♯m7"), [1, 4, 8, 11]);
  assert.equal(parseChordName("H7"), null);
  assert.equal(parseChordName("Cmaj7(#4)"), null);
});

test("polychords: a name splits back into the two chords, for every pair of chords", () => {
  for (const lq of QUALITIES) {
    for (const uq of QUALITIES) {
      for (let up = 0; up < 12; up++) {
        const lower = "C" + lq, upper = NOTE_NAMES[up] + uq;
        const pcs = union(lower, upper);
        const name = nameChord(0, pcs);
        const split = findPolychord(0, parseChordName(name).pcs);
        assert.ok(split, `${upper}/${lower} = ${name} splits`);
        assert.deepEqual(union(split.lower, split.upper), pcs, `${upper}/${lower} = ${name} -> ${split.upper}/${split.lower}`);
        assert.equal(nameChord(0, union(split.lower, split.upper)), name);
      }
    }
  }
});

test("polychords: the usual split is chosen", () => {
  const split = name => { const p = parseChordName(name); const s = findPolychord(p.root, p.pcs); return s && `${s.upper}/${s.lower}`; };
  assert.equal(split("C13(#11)"), "D/C7");
  assert.equal(split("C7(#9,b13)"), "Ab/C7");
  assert.equal(split("C7(b9,#11)"), "F#/C");
  assert.equal(split("Cmaj7"), "Em/C");
  assert.equal(split("Cmaj13(#11)"), "D/Cmaj7");
  assert.equal(split("C9"), "Gm/C");
  assert.equal(split("Cm11"), "Bb/Cm");
  assert.equal(split("C5"), null);
});

test("polychords: upper structure numerals", () => {
  const label = get("upperStructureLabel");
  assert.equal(label(0, 2, ""), "II");
  assert.equal(label(0, 8, ""), "bVI");
  assert.equal(label(0, 4, "m"), "iii");
  assert.equal(label(0, 6, "dim"), "#iv°");
  assert.equal(label(0, 3, "aug"), "bIII+");
  assert.equal(label(0, 10, "maj7"), "bVIImaj7");
});
