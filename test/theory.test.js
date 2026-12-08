import { test } from "node:test";
import assert from "node:assert/strict";
import { load } from "./load.js";

const t = await load(["jazz/theory.js"]);
const call = (fn, ...args) => t.get(fn)(...args);

test("parseChord returns pitch classes for each quality", async () => {
  assert.deepEqual([...call("parseChord", "C")], [0, 4, 7]);
  assert.deepEqual([...call("parseChord", "Dm")], [2, 5, 9]);
  assert.deepEqual([...call("parseChord", "G7")], [7, 11, 2, 5]);
  assert.deepEqual([...call("parseChord", "Bbmaj7")], [10, 2, 5, 9]);
  assert.deepEqual([...call("parseChord", "F#dim")], [6, 9, 0]);
  assert.deepEqual([...call("parseChord", "x")], []);
});

test("enharmonic roots map to the same pitch class", async () => {
  assert.equal(call("getChordRoot", "C#"), call("getChordRoot", "Db"));
  assert.equal(call("getChordRoot", "A#m7"), call("getChordRoot", "Bbm7"));
  assert.equal(call("getChordRoot", "H"), null);
});

test("parseDirectNotes de-duplicates and skips unknown tokens", async () => {
  assert.deepEqual([...call("parseDirectNotes", "C E G C# Db zz")], [0, 4, 7, 1]);
});

test("analyzeRoot names and scores a C major 7", async () => {
  const c = await load(["jazz/theory.js", "jazz/chordname.js"]);
  const r = c.get("analyzeRoot")(0, [0, 4, 7, 11]);
  assert.equal(r.name, "Cmaj7");
  assert.equal(r.intervals, "1 3 5 7");
  assert.equal(r.score, 40 + 35 + 10);
});
