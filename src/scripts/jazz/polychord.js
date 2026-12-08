/* ============================================================
   polychord.js — Polychord Analyzer page logic. One input, three
   ways to type it (two chords, notes, a chord name); everything
   updates as you type, and switching tabs carries the chord over.
   The page calls init() once its markup is in place.
   ============================================================ */
import { NOTE_MAP, NOTE_NAMES, CHORD_QUALITIES, chordToMidi, parseChord, getChordRoot, parseDirectNotes, getScaleSuggestion } from "./theory.js";
import { nameChord, parseChordName, findPolychord, upperStructureLabel, analyzeRoot } from "./chordname.js";
import { LOWER_OCTAVE_C, UPPER_OCTAVE_C, playMidiNotes, setInstrument } from "../shared/audio.js";
import { $, val, pulse, bindActions, esc } from "../shared/dom.js";

export const MODES = ["chords", "notes", "name"];
export let mode = "chords";
export let current = null;   // the last chord read: { root, pcs, name, split }

/* ---------- Reading the input ---------- */
// A chord for the two-chord input: a root (A–G, optional #/b) and a known quality.
export function isValidChord(chord) {
  const m = String(chord).trim().match(/^([A-G](#|b)?)(.*)$/);
  if (!m || NOTE_MAP[m[1]] === undefined) return false;
  return CHORD_QUALITIES[m[3]] !== undefined;
}
const tidy = s => String(s).trim();
const qualityOf = sym => tidy(sym).replace(/^[A-G](#|b)?/, "");

// What's typed in the current tab -> { ok, chord } or { ok:false, error, bad:[ids] }.
export function readInput(m = mode) {
  if (m === "chords") {
    const lower = tidy(val("lower")), upper = tidy(val("upper"));
    const bad = [];
    if (!isValidChord(lower)) bad.push("lower");
    if (!isValidChord(upper)) bad.push("upper");
    if (bad.length) {
      const which = bad.length === 2 ? "either chord" : `the ${bad[0]} chord`;
      return { ok: false, bad, error: `Can't read ${which}. Use a root (A–G, # or b) and a quality: m, dim, aug, 7, maj7, m7, m7b5, dim7, sus2, sus4, mMaj7.` };
    }
    const root = getChordRoot(lower);
    const pcs = [...new Set([...parseChord(lower), ...parseChord(upper)])];
    const upperRoot = getChordRoot(upper);
    const split = {
      lower, upper,
      lowerChord: { root, quality: qualityOf(lower), pcs: parseChord(lower) },
      upperChord: { root: upperRoot, quality: qualityOf(upper), pcs: parseChord(upper) },
    };
    return { ok: true, chord: make(root, pcs, split) };
  }
  if (m === "notes") {
    const text = tidy(val("notes"));
    const tokens = text.split(/\s+/).filter(Boolean);
    const unknown = tokens.filter(t => NOTE_MAP[t] === undefined);
    if (!tokens.length) return { ok: false, bad: ["notes"], error: "Type some notes, e.g. C E G Bb." };
    if (unknown.length) return { ok: false, bad: ["notes"], error: `Not a note: ${unknown.join(", ")}. Use A–G with an optional # or b.` };
    const pcs = parseDirectNotes(text);
    return { ok: true, chord: make(pcs[0], pcs, findPolychord(pcs[0], pcs)) };
  }
  const text = tidy(val("chordName"));
  if (!text) return { ok: false, bad: ["chordName"], error: "Type a chord name, e.g. Cmaj13(#11)." };
  const parsed = parseChordName(text);
  if (!parsed) return { ok: false, bad: ["chordName"], error: "Can't read that chord name. Try Cmaj7, G13, F7(b9,#11), Dm9 or Bbmaj7#11." };
  return { ok: true, chord: make(parsed.root, parsed.pcs, findPolychord(parsed.root, parsed.pcs)) };
}

function make(root, pcs, split) {
  // Notes in order up from the root
  const sorted = [...new Set(pcs)].sort((a, b) => ((a - root + 12) % 12) - ((b - root + 12) % 12));
  return { root, pcs: sorted, name: nameChord(root, sorted), split };
}

/* ---------- Update ---------- */
export function update() {
  const r = readInput();
  for (const id of ["lower", "upper", "notes", "chordName"]) $(id).classList.toggle("input-invalid", !r.ok && r.bad.includes(id));
  const msg = $("inputMsg");
  msg.hidden = r.ok;
  msg.textContent = r.ok ? "" : r.error;
  document.querySelector(".pc-layout")?.classList.toggle("stale", !r.ok);
  if (!r.ok) return false;
  current = r.chord;
  renderReading(current);
  renderAnalysis(current);
  return true;
}

// Switch tabs, carrying the current chord into the new tab's fields.
export function setMode(next) {
  if (!MODES.includes(next) || next === mode) return;
  const r = readInput();
  if (r.ok) fill(next, r.chord);
  mode = next;
  for (const m of MODES) {
    const tab = $(`tab-${m}`), on = m === mode;
    tab.setAttribute("aria-selected", String(on));
    tab.tabIndex = on ? 0 : -1;
    $(`mode-${m}`).hidden = !on;
  }
  update();
}

export function fill(m, chord) {
  if (m === "chords" && chord.split) { $("lower").value = chord.split.lower; $("upper").value = chord.split.upper; }
  if (m === "notes") $("notes").value = chord.pcs.map(p => NOTE_NAMES[p]).join(" ");
  if (m === "name") $("chordName").value = chord.name;
}

/* ---------- Output ---------- */
export function renderReading(c) {
  const chips = c.pcs.map(p =>
    `<button class="chip" data-click="playSingle" data-pc="${p}" title="Play ${NOTE_NAMES[p]}">${NOTE_NAMES[p]}</button>`).join("");
  let poly;
  if (c.split) {
    const label = upperStructureLabel(c.split.lowerChord.root, c.split.upperChord.root, c.split.upperChord.quality);
    poly = `
      <div class="poly-frac" aria-label="${esc(c.split.upper)} over ${esc(c.split.lower)}">
        <span>${esc(c.split.upper)}</span><span>${esc(c.split.lower)}</span>
      </div>
      <div class="pc-poly-text">
        <span class="badge">Upper structure ${esc(label)}</span>
        <p class="hint">${esc(c.split.upper)} on top of ${esc(c.split.lower)}.</p>
      </div>`;
  } else {
    poly = `<p class="hint">These notes don't split into two chords from the list (major, minor, dim, aug, sus and the 7ths).</p>`;
  }
  $("reading").innerHTML = `
    <h2>Chord</h2>
    <div class="pc-name">${esc(c.name)}</div>
    <div class="pc-poly">${poly}</div>
    <div class="chips">${chips}</div>`;
}

export function renderAnalysis(c) {
  const sortedPcs = [...c.pcs].sort((a, b) => a - b);
  const others = c.pcs.map(root => analyzeRoot(root, c.pcs)).sort((a, b) => b.score - a.score);
  const maxScore = others.length ? Math.max(1, others[0].score) : 1;
  const rows = others.map((o, idx) => `
    <tr>
      <td><span class="chord-name">${esc(o.name)}</span>${idx === 0 ? '<span class="best">Best</span>' : ""}</td>
      <td><div class="score-cell"><div class="score-bar"><div class="score-fill" style="width:${Math.round(o.score / maxScore * 100)}%"></div></div><span class="score-num">${o.score}</span></div></td>
      <td class="intervals">${o.intervals}</td>
    </tr>`).join("");
  $("result").innerHTML = `
  <div class="card">
    <h2>Pitch Class Set</h2>
    <div class="pcs">[${sortedPcs.join(", ")}]</div>
  </div>
  <div class="card">
    <h2>Scale Suggestion</h2>
    <div class="scale">${getScaleSuggestion(sortedPcs)}</div>
  </div>
  <div class="card span-2">
    <h2>Other Roots</h2>
    <p class="hint">The same notes named from each of them.</p>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Chord</th><th>Score</th><th>Intervals</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

/* ---------- Playback ---------- */
export function playLower(e) { pulse(e); if (isValidChord(val("lower"))) playMidiNotes(chordToMidi(tidy(val("lower")), LOWER_OCTAVE_C)); }
export function playUpper(e) { pulse(e); if (isValidChord(val("upper"))) playMidiNotes(chordToMidi(tidy(val("upper")), UPPER_OCTAVE_C)); }
export function playSingle(pc, e) { pulse(e); playMidiNotes([UPPER_OCTAVE_C + pc], { dur: 0.85, roll: 0 }); }
// The lower chord low and the upper chord above it; without a split, the notes up from the root.
export function voicing(c) {
  if (c.split) return [...chordToMidi(c.split.lower, LOWER_OCTAVE_C), ...chordToMidi(c.split.upper, UPPER_OCTAVE_C)];
  const base = LOWER_OCTAVE_C + c.root;
  return c.pcs.map(p => base + ((p - c.root + 12) % 12));
}
export function playCurrent(e) {
  pulse(e);
  if (update() && current) playMidiNotes(voicing(current), { roll: 0.03 });
}

/* ---------- Init ---------- */
const NAME_IDEAS = ["maj7", "7", "m7", "m7b5", "dim7", "maj9", "9", "m9", "11", "m11", "13", "maj13(#11)", "13(#11)", "maj7(#11)",
  "7(b9)", "7(#9)", "7(b9,#11)", "7(#9,b13)", "7(b9,13)", "7alt", "6/9", "7sus4", "9sus4", "mMaj7"];

export function init() {
  $("nameList").innerHTML = NOTE_NAMES.flatMap(n => NAME_IDEAS.map(s => `<option value="${n}${s}">`)).join("");
  ["lower", "upper", "notes", "chordName"].forEach(id => $(id).addEventListener("input", update));
  // Arrow keys move between the tabs
  document.querySelector(".segmented")?.addEventListener("keydown", e => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!k) return;
    const next = MODES[(MODES.indexOf(mode) + k + MODES.length) % MODES.length];
    setMode(next);
    $(`tab-${next}`).focus();
    e.preventDefault();
  });
  bindActions({
    setInstrument: el => setInstrument(el.value),
    setMode: el => setMode(el.dataset.mode),
    playLower: (el, e) => playLower(e),
    playUpper: (el, e) => playUpper(e),
    playCurrent: (el, e) => playCurrent(e),
    playSingle: (el, e) => playSingle(+el.dataset.pc, e),
  });
  setInstrument($("optInstrument").value);
  update();
}

