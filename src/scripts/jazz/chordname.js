/* ============================================================
   chordname.js — chord names from notes and back, without loss:
   parseChordName(nameChord(root, notes)) gives the same notes for
   every set of pitch classes. And polychords: which two chords
   (lower on the root, any upper) make up a set of notes.
   No DOM, no audio.
   ============================================================ */
import { NOTE_MAP, NOTE_NAMES, CHORD_QUALITIES, intervalName } from "./theory.js";

// Written in this order inside the parentheses.
const ORDER = ["b5", "#5", "b6", "6", "b9", "9", "add9", "#9", "11", "add11", "#11", "b13", "13", "b7", "maj7", "no3", "no5"];

/* ---------- Notes -> name ---------- */
// root: pitch class of the root; pcs: pitch classes (the root is added if missing).
export function nameChord(root, pcs) {
  const R = new Set([...pcs].map(p => ((p - root) % 12 + 12) % 12));
  R.add(0);
  const has = i => R.has(i);
  const used = new Set([0]);
  const use = (...xs) => xs.forEach(x => used.add(x));

  // Third, or a suspension in its place
  let third = has(4) ? 4 : has(3) ? 3 : null, sus = "";
  if (third !== null) use(third);
  else if (has(5)) { sus = "sus4"; use(5); }
  else if (has(2)) { sus = "sus2"; use(2); }

  // Fifth: perfect; else diminished under a minor third, augmented over a major one
  let fifth = null;
  if (has(7)) fifth = 7;
  else if (third === 3 && has(6)) fifth = 6;
  else if (third === 4 && has(8) && !has(10) && !has(11)) fifth = 8;
  if (fifth !== null) use(fifth);

  // Seventh (a diminished seventh only on a diminished triad)
  let seventh = has(11) ? 11 : has(10) ? 10 : null;
  let dim7 = false;
  if (seventh === null && third === 3 && fifth === 6 && has(9)) { dim7 = true; use(9); }
  if (seventh !== null) use(seventh);

  // Core
  let core;
  if (third === null && !sus && fifth === 7 && R.size === 2) return NOTE_NAMES[root] + "5";   // power chord
  if (dim7) core = "dim7";
  else if (third === 3 && fifth === 6 && seventh === null) core = "dim";
  else if (third === 3 && fifth === 6 && seventh === 10) core = "m7b5";
  else if (third === 4 && fifth === 8) core = "aug";
  else {
    core = third === 3 ? "m" : "";
    if (seventh === 11) core += third === 3 ? "Maj7" : "maj7";
    else if (seventh === 10) core += "7";
  }

  // What's left is tensions
  const alts = [];
  if (fifth === 6 && !/dim|m7b5/.test(core)) alts.push("b5");   // CmMaj7(b5)
  const seventhChord = seventh !== null;
  for (let i = 1; i < 12; i++) {
    if (used.has(i) || !has(i)) continue;
    let t;
    switch (i) {
      case 1: t = "b9"; break;
      case 2: t = seventhChord ? "9" : "add9"; break;
      case 3: t = "#9"; break;
      case 4: t = "11"; break;                                  // can't happen: 4 is always the third
      case 5: t = seventhChord ? "11" : "add11"; break;
      case 6: t = fifth === null ? "b5" : "#11"; break;
      case 7: t = "5"; break;                                   // can't happen
      case 8: t = fifth === null && third === 4 ? "#5" : seventhChord || dim7 ? "b13" : "b6"; break;
      case 9: t = seventhChord ? "13" : "6"; break;
      case 10: t = "b7"; break;                                 // only next to a major seventh
      case 11: t = "maj7"; break;                               // can't happen
    }
    alts.push(t);
  }
  if (third === null && !sus) alts.push("no3");
  if (fifth === null && !alts.includes("b5") && !alts.includes("#5")) alts.push("no5");
  const take = t => { const k = alts.indexOf(t); if (k < 0) return false; alts.splice(k, 1); return true; };

  // Extensions: 9, 11, 13 replace the 7 (13 = 9 + 13, 11 = 9 + 11)
  if (seventhChord && /7/.test(core)) {
    let ext = null;
    if (alts.includes("9") && alts.includes("13")) { ext = "13"; take("9"); take("13"); }
    else if (alts.includes("9") && alts.includes("11")) { ext = "11"; take("9"); take("11"); }
    else if (take("9")) ext = "9";
    if (ext) core = core.replace("7", ext);
  }
  // Sixths: C6, Cm6, C6/9
  if (!seventhChord && (core === "" || core === "m") && alts.includes("6")) {
    take("6");
    core += take("add9") ? "6/9" : "6";
  }
  core += sus;

  alts.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  let tail = "";
  if (alts.length === 1 && /^add/.test(alts[0]) && (core === "" || /^sus/.test(core))) tail = alts[0];   // Cadd9, Csus4add9
  else if (alts.length) tail = `(${alts.join(",")})`;
  return NOTE_NAMES[root] + core + tail;
}

/* ---------- Name -> notes ---------- */
const TOKENS = [
  ["add13", [9]], ["add11", [5]], ["add9", [2]], ["addb9", [1]], ["add#9", [3]], ["add#11", [6]],
  ["maj7", [11], true], ["b13", [8]], ["#11", [6]], ["13", [9]], ["11", [5]], ["#9", [3]], ["b9", [1]], ["9", [2]],
  ["b6", [8]], ["6", [9]], ["b7", [10]], ["b5", [6], "five"], ["#5", [8], "five"], ["+5", [8], "five"],
  ["no3", [], "no3"], ["no5", [], "no5"], ["alt", [1, 3, 6, 8], "five"],
];

// "Cmaj13(#11)" -> { root: 0, pcs: [0, 2, 4, 6, 7, 9, 11] }, or null.
export function parseChordName(text) {
  const t = String(text || "").trim().replace(/♯/g, "#").replace(/♭/g, "b").replace(/Δ/g, "maj").replace(/\s+/g, "");
  const m = /^([A-G][#b]?)(.*)$/.exec(t);
  if (!m || NOTE_MAP[m[1]] === undefined) return null;
  const root = NOTE_MAP[m[1]];
  let s = m[2];
  const take = re => { const mm = re.exec(s); if (mm) s = s.slice(mm[0].length); return mm; };
  const R = new Set([0]);
  const add = (...xs) => xs.forEach(x => R.add(x));

  if (take(/^(dim7|°7|o7)/)) add(3, 6, 9);
  else if (take(/^(m7b5|min7b5|-7b5|ø7?)/)) add(3, 6, 10);
  else if (take(/^(dim|°|o)(?![a-z])/)) add(3, 6);
  else if (take(/^(aug|\+)(?![0-9])/)) add(4, 8);
  else if (s === "5") { s = ""; add(7); }              // power chord
  else {
    const minor = take(/^(m(?!aj)|min|-)/);
    const maj = take(/^(maj|Maj|M|ma)(?![a-z])/);
    const num = take(/^(6\/9|69|13|11|9|7|6)/);
    const sus = take(/^sus(2|4)?/);
    if (sus) add(sus[1] === "2" ? 2 : 5); else add(minor ? 3 : 4);
    add(7);
    const n = num && num[1];
    if (n === "7" || n === "9" || n === "11" || n === "13") add(maj ? 11 : 10);
    else if (maj && !n) add(11);                         // "CM", "Cmaj": the major-seventh chord
    if (n === "9" || n === "11" || n === "13") add(2);
    if (n === "11") add(5);
    if (n === "13") add(9);
    if (n === "6") add(9);
    if (n === "6/9" || n === "69") add(9, 2);
    // A trailing sus after the number: C7sus4, C13sus4
    const sus2 = !sus && take(/^sus(2|4)?/);
    if (sus2) { R.delete(3); R.delete(4); add(sus2[1] === "2" ? 2 : 5); }
  }

  // Tensions and alterations: "(b9,#11)", "#11", "add9", "(no5)"…
  s = s.replace(/[(),/]/g, "");
  while (s) {
    const tok = TOKENS.find(([k]) => s.startsWith(k));
    if (!tok) return null;
    s = s.slice(tok[0].length);
    const [, pcs, kind] = tok;
    if (kind === "five") R.delete(7);
    if (kind === "no3") { R.delete(3); R.delete(4); }
    if (kind === "no5") R.delete(7);
    add(...pcs);
  }
  return { root, pcs: [...R].map(i => (i + root) % 12).sort((a, b) => a - b) };
}

/* ---------- Polychords ---------- */
const QUALITY_RANK = ["", "m", "sus4", "sus2", "aug", "dim", "7", "m7", "maj7", "m7b5", "dim7", "mMaj7"];
const CHORDS = (() => {
  const out = [];
  for (const q of Object.keys(CHORD_QUALITIES)) {
    for (let r = 0; r < 12; r++) out.push({ root: r, quality: q, pcs: CHORD_QUALITIES[q].map(i => (i + r) % 12) });
  }
  return out;
})();

// Two chords (lower on root, upper anywhere) whose notes together are exactly pcs.
// Prefers a plain chord in the bass (major, minor, 7, maj7, m7), a major or
// minor triad on top, then little overlap, fewer notes. Null if none.
export function findPolychord(root, pcs) {
  const S = new Set(pcs.map(p => ((p % 12) + 12) % 12));
  S.add(root);
  const within = c => c.pcs.every(p => S.has(p));
  const lowers = CHORDS.filter(c => c.root === root && within(c));
  const uppers = CHORDS.filter(within);
  let best = null, bestKey = null;
  for (const lo of lowers) {
    for (const up of uppers) {
      const union = new Set([...lo.pcs, ...up.pcs]);
      if (union.size !== S.size) continue;
      const overlap = up.pcs.filter(p => lo.pcs.includes(p)).length;
      const key = [PLAIN.includes(lo.quality) ? 0 : 1, up.quality === "" || up.quality === "m" ? 0 : 1, overlap, up.pcs.length, rank(up.quality), lo.pcs.length, rank(lo.quality), (up.root - root + 12) % 12];
      if (!bestKey || less(key, bestKey)) { best = { lower: lo, upper: up }; bestKey = key; }
    }
  }
  return best && { lower: chordSymbol(best.lower), upper: chordSymbol(best.upper), lowerChord: best.lower, upperChord: best.upper };
}
const PLAIN = ["", "m", "7", "maj7", "m7"];
const rank = q => { const k = QUALITY_RANK.indexOf(q); return k < 0 ? 99 : k; };
const less = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
export const chordSymbol = c => NOTE_NAMES[c.root] + c.quality;

// Roman numeral of the upper chord over the lower root: "II", "bIII", "iii", "#iv°".
const NUMERALS = ["I", "bII", "II", "bIII", "III", "IV", "#IV", "V", "bVI", "VI", "bVII", "VII"];
export function upperStructureLabel(lowerRoot, upperRoot, upperQuality) {
  let n = NUMERALS[((upperRoot - lowerRoot) % 12 + 12) % 12];
  const minor = /^m(?!aj)|^dim|^m7b5/.test(upperQuality);
  if (minor) n = n.replace(/[IV]+/, x => x.toLowerCase());
  if (/^dim/.test(upperQuality) || upperQuality === "m7b5") n += "°";
  if (upperQuality === "aug") n += "+";
  const seventh = { "7": "7", maj7: "maj7", m7: "7", m7b5: "7", dim7: "7", mMaj7: "maj7" }[upperQuality] || "";
  return n + seventh;
}

/* ---------- The same notes from another root ---------- */
// A rough score for how well root works as the root of notes (a third and a
// seventh count most), with the chord named from that root.
export function analyzeRoot(root, notes) {
  const rel = notes.map(n => (n - root + 12) % 12).sort((a, b) => a - b);
  const points = { 4: 40, 3: 35, 10: 35, 11: 35, 2: 15, 6: 20, 9: 15, 7: 10 };
  const score = rel.reduce((sum, i) => sum + (points[i] || 0), 0);
  return { root, name: nameChord(root, notes), score, intervals: rel.map(intervalName).join(" ") };
}
