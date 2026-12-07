/* ============================================================
   export.js — a tabulated song out as MusicXML: one guitar part
   with a notation staff (treble clef, an octave down) and a TAB
   staff carrying each note's string and fret, the tuning and the
   capo. Opens in MuseScore, Guitar Pro, TuxGuitar…, and reads back
   here exactly (readMusicXml keeps the TAB staff).
   ============================================================ */

// Sharps for C♯ F♯ G♯, flats for E♭ B♭: the usual guitar spellings.
const SPELL = [["C", 0], ["C", 1], ["D", 0], ["E", -1], ["E", 0], ["F", 0], ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["B", -1], ["B", 0]];
const TYPES = [[4, "whole"], [2, "half"], [1, "quarter"], [0.5, "eighth"], [0.25, "16th"], [0.125, "32nd"], [0.0625, "64th"]];
const EPS = 1e-6;

export function midiPitch(midi) {
  const [step, alter] = SPELL[((midi % 12) + 12) % 12];
  return { step, alter, octave: Math.floor(midi / 12) - 1 };
}

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Note values a duration (in quarter notes) can be written as, longest first:
// plain, dotted, double-dotted, and triplets (3 in the time of 2).
const VALUES = (() => {
  const out = [];
  for (const [v, type] of TYPES) {
    out.push({ dur: v, type, dots: 0 }, { dur: v * 1.5, type, dots: 1 }, { dur: v * 1.75, type, dots: 2 }, { dur: v * 2 / 3, type, dots: 0, triplet: true });
  }
  return out.sort((a, b) => b.dur - a.dur);
})();

// A duration as tied pieces with real note values. Whatever can't be written
// (a 5th of a beat…) ends up in the last piece's <duration>, which is what counts.
export function spellDuration(dur) {
  const exact = VALUES.find(v => Math.abs(v.dur - dur) < EPS);
  if (exact) return [{ ...exact }];
  const out = [];
  let left = dur;
  while (left > EPS) {
    const v = VALUES.find(x => x.dur <= left + EPS && !x.triplet);
    if (!v) { if (out.length) out[out.length - 1].dur += left; else out.push({ dur: left, type: "64th", dots: 0 }); break; }
    out.push({ ...v });
    left -= v.dur;
  }
  return out;
}

// The smallest divisions per quarter that make every time a whole number.
export function chooseDivisions(times) {
  for (let d = 1; d <= 960; d++) {
    if (times.every(t => Math.abs(t * d - Math.round(t * d)) < 1e-4)) return d;
  }
  return 960;
}

// Notes of one bar in voices: chords (same start and end) go into the first
// voice that's free by then, so each voice is one line of chords and rests.
export function barVoices(notes, start, end) {
  const pieces = [];
  for (const n of notes) {
    const a = Math.max(n.start, start), b = Math.min(n.start + n.dur, end);
    if (b - a < EPS) continue;
    pieces.push({ n, start: a - start, dur: b - a, tieIn: n.start < start - EPS, tieOut: n.start + n.dur > end + EPS });
  }
  const chords = new Map();
  for (const p of pieces) {
    const k = `${p.start.toFixed(6)}:${p.dur.toFixed(6)}`;
    if (!chords.has(k)) chords.set(k, { start: p.start, dur: p.dur, notes: [] });
    chords.get(k).notes.push(p);
  }
  const voices = [];
  for (const c of [...chords.values()].sort((x, y) => x.start - y.start || y.dur - x.dur)) {
    c.notes.sort((x, y) => x.n.midi - y.n.midi);
    let v = voices.find(v => v.end <= c.start + EPS);
    if (!v) voices.push(v = { end: 0, chords: [] });
    v.chords.push(c);
    v.end = c.start + c.dur;
  }
  return voices;
}

export function toMusicXml(tab, opts = {}) {
  const tuning = tab.tuning;
  const capo = tab.capo || 0;
  const measures = tab.measures;
  // Tempo: the player's tempo box sets the first, later changes keep their ratio.
  const first = tab.tempos && tab.tempos[0] ? tab.tempos[0].qpm : 90;
  const scale = opts.tempo ? opts.tempo / first : 1;
  const tempos = (tab.tempos && tab.tempos.length ? tab.tempos : [{ beat: 0, qpm: 90 }]).map(t => ({ beat: t.beat, qpm: t.qpm * scale }));

  const layouts = measures.map(m => barVoices(tab.notes, m.start, m.start + m.length));
  const times = [];
  measures.forEach((m, i) => {
    times.push(m.length);
    for (const v of layouts[i]) for (const c of v.chords) { times.push(c.start, c.dur); for (const p of spellDuration(c.dur)) times.push(p.dur); }
  });
  for (const t of tempos) times.push(t.beat);
  const div = chooseDivisions(times);
  const D = q => Math.round(q * div);

  const out = [];
  const w = s => out.push(s);
  w(`<?xml version="1.0" encoding="UTF-8"?>`);
  w(`<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">`);
  w(`<score-partwise version="4.0">`);
  w(`  <work><work-title>${esc(tab.title || "Untitled")}</work-title></work>`);
  w(`  <identification>`);
  if (tab.composer) w(`    <creator type="composer">${esc(tab.composer)}</creator>`);
  w(`    <encoding><software>TonyPoly Tab Player</software></encoding>`);
  w(`  </identification>`);
  w(`  <part-list>`);
  w(`    <score-part id="P1"><part-name>${esc(tab.partName || "Guitar")}</part-name>`);
  w(`      <score-instrument id="P1-I1"><instrument-name>Guitar</instrument-name></score-instrument>`);
  w(`      <midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>25</midi-program></midi-instrument>`);
  w(`    </score-part>`);
  w(`  </part-list>`);
  w(`  <part id="P1">`);

  // A short first bar is a pickup: numbered 0, the next one is bar 1.
  const pickup = measures.length > 0 && measures[0].length < measures[0].beats * 4 / measures[0].beatType - EPS;
  let meter = null;
  measures.forEach((m, mi) => {
    w(`    <measure number="${pickup ? mi : mi + 1}"${pickup && mi === 0 ? ` implicit="yes"` : ""}>`);
    const attrs = [];
    if (mi === 0) attrs.push(`<divisions>${div}</divisions>`, `<key><fifths>0</fifths></key>`);
    if (meter !== `${m.beats}/${m.beatType}`) {
      meter = `${m.beats}/${m.beatType}`;
      attrs.push(`<time><beats>${m.beats}</beats><beat-type>${m.beatType}</beat-type></time>`);
    }
    if (mi === 0) {
      attrs.push(`<staves>2</staves>`,
        `<clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>`,
        `<clef number="2"><sign>TAB</sign><line>5</line></clef>`);
      // Staff lines count from the bottom: line 1 is the lowest string.
      const lines = tuning.slice().reverse().map((midi, i) => {
        const p = midiPitch(midi);
        return `<staff-tuning line="${i + 1}"><tuning-step>${p.step}</tuning-step>${p.alter ? `<tuning-alter>${p.alter}</tuning-alter>` : ""}<tuning-octave>${p.octave}</tuning-octave></staff-tuning>`;
      });
      attrs.push(`<staff-details number="2"><staff-lines>${tuning.length}</staff-lines>${lines.join("")}${capo ? `<capo>${capo}</capo>` : ""}</staff-details>`);
    }
    if (attrs.length) w(`      <attributes>${attrs.join("")}</attributes>`);

    for (const t of tempos) {
      if (t.beat < m.start - EPS || t.beat >= m.start + m.length - EPS) continue;
      const q = Math.round(t.qpm * 100) / 100;
      const offset = D(t.beat - m.start);
      w(`      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${q}</per-minute></metronome></direction-type>${offset ? `<offset>${offset}</offset>` : ""}<staff>1</staff><sound tempo="${q}"/></direction>`);
    }

    const voices = layouts[mi].length ? layouts[mi] : [{ chords: [] }];
    [1, 2].forEach((staff, si) => {
      if (si) w(`      <backup><duration>${D(m.length)}</duration></backup>`);
      voices.forEach((v, vi) => {
        if (vi) w(`      <backup><duration>${D(m.length)}</duration></backup>`);
        const voice = vi + 1 + si * 4;
        let cursor = 0;
        const rest = len => {
          if (len < EPS) return;
          if (!v.chords.length && vi === 0) { w(`      <note><rest measure="yes"/><duration>${D(len)}</duration><voice>${voice}</voice><staff>${staff}</staff></note>`); return; }
          for (const p of spellDuration(len)) w(`      <note><rest/><duration>${D(p.dur)}</duration><voice>${voice}</voice>${typeXml(p)}<staff>${staff}</staff></note>`);
        };
        for (const c of v.chords) {
          rest(c.start - cursor);
          const parts = spellDuration(c.dur);
          parts.forEach((p, pi) => {
            c.notes.forEach((piece, ni) => {
              const tieIn = pi > 0 || piece.tieIn, tieOut = pi < parts.length - 1 || piece.tieOut;
              w(`      ${noteXml(piece.n, p, { chord: ni > 0, voice, staff, tieIn, tieOut, D, tab: staff === 2, first: pi === 0 && !piece.tieIn })}`);
            });
          });
          cursor = c.start + c.dur;
        }
        rest(m.length - cursor);
      });
    });
    w(`    </measure>`);
  });
  w(`  </part>`);
  w(`</score-partwise>`);
  return out.join("\n") + "\n";
}

function typeXml(p) {
  return `<type>${p.type}</type>${"<dot/>".repeat(p.dots)}${p.triplet ? `<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>` : ""}`;
}

function noteXml(n, p, o) {
  const pitch = midiPitch(n.midi);
  const ties = (o.tieIn ? `<tie type="stop"/>` : "") + (o.tieOut ? `<tie type="start"/>` : "");
  const tied = (o.tieIn ? `<tied type="stop"/>` : "") + (o.tieOut ? `<tied type="start"/>` : "");
  const tech = [];
  if (o.tab) {
    if (o.first && n.finger != null) tech.push(`<fingering>${n.finger}</fingering>`);
    if (o.first && n.pluck) tech.push(`<pluck>${n.pluck}</pluck>`);
    tech.push(`<string>${n.string}</string>`, `<fret>${n.fret}</fret>`);
  }
  const notations = tied || tech.length ? `<notations>${tied}${tech.length ? `<technical>${tech.join("")}</technical>` : ""}</notations>` : "";
  return `<note>${o.chord ? "<chord/>" : ""}<pitch><step>${pitch.step}</step>${pitch.alter ? `<alter>${pitch.alter}</alter>` : ""}<octave>${pitch.octave}</octave></pitch>`
    + `<duration>${o.D(p.dur)}</duration>${ties}<voice>${o.voice}</voice>${typeXml(p)}<staff>${o.staff}</staff>${notations}</note>`;
}

// A file name from the title: "Étude in E minor" -> "Etude-in-E-minor.musicxml".
export function fileName(title) {
  const base = String(title || "tab").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return (base || "tab") + ".musicxml";
}
