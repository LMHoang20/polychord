import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { load } from "./load.js";

const core = () => load(["tabs/musicxml.js", "tabs/tab.js", "tabs/export.js"], {
  globals: { TextDecoder, DecompressionStream, Blob, Response },
});
const publicFile = path => readFileSync(new URL(`../public/${path}`, import.meta.url), "utf8");

// A one-part score. measures: inner XML of each <measure>.
function score(measures, { attrs = "<divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>", partName = "Guitar" } = {}) {
  const body = measures.map((m, i) => `<measure number="${i + 1}">${i === 0 ? `<attributes>${attrs}</attributes>` : ""}${m}</measure>`).join("");
  return `<?xml version="1.0"?><score-partwise><part-list><score-part id="P1"><part-name>${partName}</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`;
}
// <note> for e.g. "F#4", duration in divisions
function note(name, dur, extra = "") {
  const [, step, acc, oct] = /^([A-G])(#|b)?(\d)$/.exec(name);
  const alter = acc === "#" ? "<alter>1</alter>" : acc === "b" ? "<alter>-1</alter>" : "";
  return `<note>${extra.includes("<chord/>") ? "<chord/>" : ""}<pitch><step>${step}</step>${alter}<octave>${oct}</octave></pitch><duration>${dur}</duration>${extra.replace("<chord/>", "")}</note>`;
}
const rest = dur => `<note><rest/><duration>${dur}</duration></note>`;

// Read a score and return its first part's song as plain data.
function song(c, xml) {
  c.get("(x)=>{ globalThis.__score=readMusicXml(x); }")(xml);
  return c.data("__score.parts[0].song");
}

/* ---------- XML reader ---------- */
test("xml: reads attributes, entities, CDATA, and skips comments and DOCTYPE", async () => {
  const c = await core();
  c.get("(x)=>{ globalThis.__x=parseXml(x); }")(
    `<?xml version="1.0"?><!DOCTYPE a [ <!ENTITY e "v"> ]><!-- note > here --><a t="1 > 0" u='&amp;&#65;'><b>A &lt; B</b><c/><d><![CDATA[<raw>&]]></d></a>`);
  assert.equal(c.get("__x.children[0].name"), "a");
  assert.equal(c.get("__x.children[0].attrs.t"), "1 > 0");
  assert.equal(c.get("__x.children[0].attrs.u"), "&A");
  assert.equal(c.get("xmlText(__x,'a/b')"), "A < B");
  assert.equal(c.get("xmlFirst(__x,'a/c').children.length"), 0);
  assert.equal(c.get("xmlText(__x,'a/d')"), "<raw>&");
});

test("xml: broken documents and non-scores give clear errors", async () => {
  const c = await core();
  assert.throws(() => c.get("parseXml")("<a><b></a>"), /closes <a> but <b> is open/);
  assert.throws(() => c.get("parseXml")("<a>"), /before <a> is closed/);
  assert.throws(() => c.get("readMusicXml")("<html><body/></html>"), /isn't a MusicXML score/);
});

/* ---------- MusicXML ---------- */
test("musicxml: the étude example unrolls its repeat and reads tempo and voices", async () => {
  const c = await core();
  const s = song(c, publicFile("assets/tabs/etude-e-minor.musicxml"));
  assert.equal(c.get("__score.title"), "Étude in E minor");
  assert.deepEqual(s.measures.map(m => m.number), ["1", "2", "3", "4", "1", "2", "3", "4", "5", "6", "7", "8"]);
  assert.deepEqual(s.measures.map(m => m.length), new Array(12).fill(3));
  assert.deepEqual(s.tempos, [{ beat: 0, qpm: 84 }]);
  assert.equal(s.octaveHint, false);   // treble 8vb clef: already at sounding pitch
  const first = s.notes.filter(n => n.start === 0).map(n => n.midi).sort();
  assert.deepEqual(first, [40, 55]);   // E2 bass, G3
  assert.equal(s.notes.find(n => n.midi === 40).dur, 3);
  assert.equal(c.get("defaultPartIndex(__score.parts)"), 0);
});

test("musicxml: chords, backup, ties across the bar, grace notes and a pickup bar", async () => {
  const c = await core();
  const s = song(c, score([
    note("E4", 1),                                              // pickup: one beat
    rest(2) + note("C4", 2) + note("E4", 2, "<chord/>") + note("G4", 2, '<chord/><tie type="start"/>') +
      `<backup><duration>4</duration></backup>` + note("C3", 4, "<voice>2</voice>"),
    `<note><grace/><pitch><step>A</step><octave>4</octave></pitch><type>eighth</type></note>` +
      note("G4", 2, '<tie type="stop"/>') + note("F4", 2),
  ]));
  assert.deepEqual(s.measures.map(m => [m.start, m.length]), [[0, 1], [1, 4], [5, 4]]);
  const at = t => s.notes.filter(n => n.start === t).map(n => n.midi).sort((a, b) => a - b);
  assert.deepEqual(at(1), [48]);
  assert.deepEqual(at(3), [60, 64, 67]);
  const g = s.notes.find(n => n.midi === 67);
  assert.equal(g.dur, 4, "tied G4 lasts 2 + 2 beats, across the bar line");
  assert.equal(s.notes.filter(n => n.midi === 67).length, 1);
  assert.deepEqual(at(7), [65]);
  assert.match(s.warnings.join(" "), /1 grace note was left out/);
});

test("musicxml: repeats with 1st and 2nd endings play in order", async () => {
  const c = await core();
  const s = song(c, score([
    `<barline location="left"><repeat direction="forward"/></barline>` + note("C4", 4),
    note("D4", 4),
    `<barline location="left"><ending number="1" type="start"/></barline>` + note("E4", 4) +
      `<barline location="right"><ending number="1" type="stop"/><repeat direction="backward"/></barline>`,
    `<barline location="left"><ending number="2" type="start"/></barline>` + note("F4", 4) +
      `<barline location="right"><ending number="2" type="discontinue"/></barline>`,
    `<barline location="left"><repeat direction="forward"/></barline>` + note("G4", 4) +
      `<barline location="right"><repeat direction="backward" times="3"/></barline>`,
  ]));
  assert.deepEqual(s.measures.map(m => m.number), ["1", "2", "3", "1", "2", "4", "5", "5", "5"]);
  assert.deepEqual(s.notes.map(n => n.midi), [60, 62, 64, 60, 62, 65, 67, 67, 67]);
});

test("musicxml: notation + TAB staves keep the TAB, with its tuning and capo", async () => {
  const c = await core();
  const attrs = `<divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves>
    <clef number="1"><sign>G</sign><line>2</line><clef-octave-change>-1</clef-octave-change></clef>
    <clef number="2"><sign>TAB</sign><line>5</line></clef>
    <staff-details number="2"><staff-lines>6</staff-lines>
      <staff-tuning line="1"><tuning-step>D</tuning-step><tuning-octave>2</tuning-octave></staff-tuning>
      <staff-tuning line="2"><tuning-step>A</tuning-step><tuning-octave>2</tuning-octave></staff-tuning>
      <staff-tuning line="3"><tuning-step>D</tuning-step><tuning-octave>3</tuning-octave></staff-tuning>
      <staff-tuning line="4"><tuning-step>G</tuning-step><tuning-octave>3</tuning-octave></staff-tuning>
      <staff-tuning line="5"><tuning-step>B</tuning-step><tuning-octave>3</tuning-octave></staff-tuning>
      <staff-tuning line="6"><tuning-step>E</tuning-step><tuning-octave>4</tuning-octave></staff-tuning>
      <capo>2</capo></staff-details>`;
  const tabNote = (name, s, f) => note(name, 4, `<staff>2</staff><notations><technical><string>${s}</string><fret>${f}</fret></technical></notations>`);
  const s = song(c, score([
    note("E2", 4, "<staff>1</staff>") + `<backup><duration>4</duration></backup>` + tabNote("E2", 6, 0),
  ], { attrs }));
  assert.equal(s.notes.length, 1, "the notation staff's copy is dropped");
  assert.deepEqual(s.tuning, [64, 59, 55, 50, 45, 38]);
  assert.equal(s.capo, 2);
  assert.equal(c.get("__score.parts[0].guitar"), true);
  // Played as the file says: string 6, fret 0 (capo 2 on drop D sounds E2)
  const t = c.data("tabulate(__score.parts[0].song,{})");
  assert.deepEqual([t.notes[0].string, t.notes[0].fret, t.notes[0].midi], [6, 0, 40]);
  // In standard tuning without capo the pitch is re-tabbed instead
  const u = c.data("tabulate(__score.parts[0].song,{tuning:TUNINGS.standard.notes,capo:0})");
  assert.deepEqual([u.notes[0].string, u.notes[0].fret], [6, 0]);
});

test("musicxml: a TAB tuning written an octave off is corrected; contradicting frets are re-tabbed", async () => {
  const c = await core();
  const tuning = oct => ["E", "A", "D", "G", "B", "E"].map((st, k) =>
    `<staff-tuning line="${k + 1}"><tuning-step>${st}</tuning-step><tuning-octave>${[2, 2, 3, 3, 3, 4][k] + oct}</tuning-octave></staff-tuning>`).join("");
  const attrs = oct => `<divisions>1</divisions><clef><sign>TAB</sign><line>5</line></clef><staff-details><staff-lines>6</staff-lines>${tuning(oct)}</staff-details>`;
  const tabNote = (name, st, f) => note(name, 1, `<notations><technical><string>${st}</string><fret>${f}</fret></technical></notations>`);
  // Every note says E2 on string 6 fret 0 etc., but the tuning is an octave up
  const s = song(c, score([tabNote("E2", 6, 0) + tabNote("A2", 5, 0) + tabNote("G4", 1, 3)], { attrs: attrs(1) }));
  assert.deepEqual(s.tuning, [64, 59, 55, 50, 45, 40]);
  // One note's fret contradicts its pitch: the pitch wins, on its string if possible
  const t = c.data(`tabulate(readMusicXml(${JSON.stringify(score([tabNote("E2", 6, 0) + tabNote("C3", 6, 5)], { attrs: attrs(0) }))}).parts[0].song,{})`);
  assert.deepEqual(t.notes.map(n => [n.midi, n.string, n.fret]), [[40, 6, 0], [48, 6, 8]]);
});

test("musicxml: the default part is the guitar, even when another part has TAB", async () => {
  const c = await core();
  const parts = [["Banjo", true], ["Classical Guitar", false], ["Violin", false]];
  const list = parts.map(([name, hasTab]) => ({ name, guitar: false, song: { hasTab, notes: [{}] } }));
  assert.equal(c.get("defaultPartIndex")(list), 1);
  assert.equal(c.get("defaultPartIndex")([{ name: "Banjo", song: { hasTab: true, notes: [{}] } }, { name: "Violin", song: { hasTab: false, notes: [{}] } }]), 0);
  assert.equal(c.get("defaultPartIndex")([{ name: "Empty", song: { hasTab: false, notes: [] } }, { name: "Flute", song: { hasTab: false, notes: [{}] } }]), 1);
});

test("musicxml: transposition, the guitar-octave guess, and the Octave option", async () => {
  const c = await core();
  const plain = "<divisions>1</divisions><clef><sign>G</sign><line>2</line></clef>";
  const s = song(c, score([note("E5", 4)], { attrs: plain }));
  assert.equal(s.notes[0].midi, 76);
  assert.equal(s.octaveHint, true);
  assert.equal(c.get("tabulate(__score.parts[0].song,{}).notes[0].midi"), 64);
  assert.equal(c.get("tabulate(__score.parts[0].song,{octave:0}).notes[0].midi"), 76);
  assert.equal(c.get("tabulate(__score.parts[0].song,{octave:-12}).notes[0].midi"), 64);
  const t = song(c, score([note("E5", 4)], { attrs: plain + "<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>" }));
  assert.equal(t.notes[0].midi, 64);
  assert.equal(t.octaveHint, false);
});

test("musicxml: a timewise score reads like a partwise one", async () => {
  const c = await core();
  const s = song(c, `<score-timewise><part-list><score-part id="P1"><part-name>Gtr</part-name></score-part></part-list>
    <measure number="1"><part id="P1"><attributes><divisions>2</divisions></attributes>${note("A3", 8)}</part></measure>
    <measure number="2"><part id="P1">${note("B3", 8)}</part></measure></score-timewise>`);
  assert.deepEqual(s.notes.map(n => [n.start, n.midi]), [[0, 57], [4, 59]]);
});

test("musicxml: opens zipped .mxl files through META-INF/container.xml", async () => {
  const c = await core();
  const xml = score([note("G3", 4)]);
  const zip = makeZip({
    "mimetype": ["application/vnd.recordare.musicxml", 0],
    "META-INF/container.xml": [`<?xml version="1.0"?><container><rootfiles><rootfile full-path="scores/piece.musicxml"/></rootfiles></container>`, 8],
    "scores/piece.musicxml": [xml, 8],
  });
  const text = await c.get("musicXmlText")(zip);
  assert.equal(text, xml);
  // Plain files pass straight through, UTF-16 included.
  assert.equal(await c.get("musicXmlText")(new TextEncoder().encode(xml)), xml);
  const utf16 = Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(xml, "utf16le")]);
  assert.equal(await c.get("musicXmlText")(new Uint8Array(utf16)), xml);
});

// Builds a zip: name -> [content, method (0 stored, 8 deflated)].
function makeZip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, [content, method]] of Object.entries(files)) {
    const raw = Buffer.from(content, "utf8");
    const data = method === 8 ? deflateRawSync(raw) : raw;
    const nameBuf = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(method, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(method, 10);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, cd, end]));
}

/* ---------- Fret assignment ---------- */
// Everything a guitarist could actually play.
function assertPlayable(t, label = "") {
  const open = t.tuning.map(m => m + t.capo);
  for (const n of t.notes) {
    assert.ok(n.string >= 1 && n.string <= open.length, `${label} string ${n.string}`);
    assert.ok(n.fret >= 0 && n.fret <= 19, `${label} fret ${n.fret}`);
    assert.equal(open[n.string - 1] + n.fret, n.midi, `${label} pitch matches string+fret`);
    assert.ok(n.fret === 0 ? n.finger === 0 : n.finger >= 1 && n.finger <= 4, `${label} finger ${n.finger}`);
    assert.ok(["p", "i", "m", "a"].includes(n.pluck), `${label} pluck ${n.pluck}`);
  }
  // Notes that sound at the same time never share a string.
  const byString = {};
  for (const n of t.notes) (byString[n.string] ||= []).push(n);
  for (const list of Object.values(byString)) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      assert.ok(list[i - 1].start + list[i - 1].dur <= list[i].start + 1e-6, `${label} overlap on string ${list[i].string} at ${list[i].start}`);
    }
  }
  for (const g of t.groups) {
    const frets = g.notes.map(i => t.notes[i].fret).filter(f => f > 0);
    if (frets.length) assert.ok(Math.max(...frets) - Math.min(...frets) <= 4, `${label} span at ${g.start}`);
    // Two pressed notes share a finger only as an index-finger barre.
    const seen = new Map();
    for (const i of g.notes) {
      const n = t.notes[i];
      if (!n.fret) continue;
      if (seen.has(n.finger)) assert.ok(n.finger === 1 && seen.get(n.finger) === n.fret, `${label} finger ${n.finger} twice at ${g.start}`);
      seen.set(n.finger, n.fret);
    }
  }
}

test("tab: the examples come out playable, without warnings", async () => {
  const c = await core();
  c.get("(x)=>{ globalThis.__score=readMusicXml(x); }")(publicFile("assets/tabs/etude-e-minor.musicxml"));
  const t = c.data("tabulate(__score.parts[0].song,{})");
  assert.equal(t.notes.length, 81);
  assert.deepEqual(t.warnings, []);
  assertPlayable(t, "étude");
  // B7 bar: B on the A string and A on the G string, both at fret 2, need two
  // different fingers, the lower one on the lower string.
  const [a3, b2] = t.notes.filter(n => n.start === 6).sort((x, y) => x.string - y.string);
  assert.deepEqual([a3.string, a3.fret, b2.string, b2.fret], [3, 2, 5, 2]);
  assert.ok(b2.finger < a3.finger);
  const o = c.data(`tabulate(readMusicXml(${JSON.stringify(publicFile("assets/tabs/ode-to-joy.musicxml"))}).parts[0].song,{})`);
  assert.equal(o.notes.length, 38);
  assert.deepEqual(o.warnings, []);
  assertPlayable(o, "ode");
});

test("tab: random two-voice music is always playable, and quick", async () => {
  const c = await core();
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let run = 0; run < 6; run++) {
    const notes = [];
    let t = 0;
    for (let k = 0; k < 400; k++) {
      if (k % 4 === 0) notes.push({ start: t, dur: 2, midi: 40 + rnd(12), voice: "2" });   // held bass
      const size = 1 + rnd(3);
      for (let j = 0; j < size; j++) notes.push({ start: t, dur: 0.5, midi: 55 + rnd(24), voice: "1" });
      t += 0.5;
    }
    const s = { title: "r", measures: [{ start: 0, length: t, beats: 4, beatType: 4, number: "1" }], notes, tempos: [{ beat: 0, qpm: 90 }], tuning: null, capo: 0, warnings: [] };
    const started = Date.now();
    const out = c.data(`tabulate(${JSON.stringify(s)},{})`);
    assert.ok(Date.now() - started < 3000, "tabulates 1000+ notes in under 3 s");
    assertPlayable(out, `run ${run}`);
  }
});

test("tab: string and fingering hints from the score are followed", async () => {
  const c = await core();
  const tech = inner => `<notations><technical>${inner}</technical></notations>`;
  const first = notes => c.data(`tabulate(readMusicXml(${JSON.stringify(score([notes]))}).parts[0].song,{})`).notes[0];
  const e = first(note("E4", 4, tech("<string>3</string>")));
  assert.deepEqual([e.string, e.fret], [3, 9]);
  const b = first(note("B3", 4, tech("<fingering>0</fingering>")));
  assert.deepEqual([b.string, b.fret, b.finger], [2, 0, 0]);
  const a = first(note("A4", 4, tech("<fingering>4</fingering>")));
  assert.deepEqual([a.string, a.fret, a.finger, a.pos], [1, 5, 4, 2]);
});

test("tab: out-of-range notes move by octaves, crowded chords lose middle notes", async () => {
  const c = await core();
  const base = { title: "x", measures: [{ start: 0, length: 4, beats: 4, beatType: 4, number: "1" }], tempos: [{ beat: 0, qpm: 90 }], tuning: null, capo: 0, warnings: [] };
  const low = c.data(`tabulate(${JSON.stringify({ ...base, notes: [{ start: 0, dur: 1, midi: 28 }, { start: 1, dur: 1, midi: 100 }] })},{})`);
  assert.deepEqual(low.notes.map(n => n.midi), [40, 76]);
  assert.match(low.warnings.join(" "), /2 notes were out of the guitar's range/);
  const chord = [40, 45, 50, 55, 59, 64, 67].map(midi => ({ start: 0, dur: 1, midi }));
  const big = c.data(`tabulate(${JSON.stringify({ ...base, notes: chord })},{})`);
  assert.equal(big.notes.length, 6);
  assert.ok(big.notes.some(n => n.midi === 40) && big.notes.some(n => n.midi === 67), "keeps the outer notes");
  assert.match(big.warnings.join(" "), /left out of chords/);
  assertPlayable(big);
});

test("tab: a capo moves everything up and frets count from the capo", async () => {
  const c = await core();
  const s = { title: "x", measures: [{ start: 0, length: 1, beats: 4, beatType: 4, number: "1" }], tempos: [{ beat: 0, qpm: 90 }], tuning: null, capo: 0, warnings: [], notes: [{ start: 0, dur: 1, midi: 42 }] };
  const t = c.data(`tabulate(${JSON.stringify(s)},{capo:2})`);
  assert.deepEqual([t.notes[0].string, t.notes[0].fret], [6, 0]);
  assertPlayable(t);
});

/* ---------- MusicXML out ---------- */
// Tab a song, write it as MusicXML, read that back and tab it again.
async function roundTrip(c, song, opts = {}) {
  c.get("(s,o)=>{ globalThis.__a=tabulate(s,o); globalThis.__x=toMusicXml(__a,o); globalThis.__b=tabulate(readMusicXml(__x).parts[0].song,{}); }")(song, opts);
  return { a: c.data("__a"), b: c.data("__b"), xml: c.get("__x") };
}
const r6 = x => Math.round(x * 1e6) / 1e6;   // triplets: 1/3 + 1/3 isn't quite 2/3 in floating point
const noteKey = n => `${r6(n.start)}:${r6(n.dur)}:${n.midi}:${n.string}:${n.fret}:${n.finger}`;
const barKey = m => `${m.start}:${m.length}:${m.beats}/${m.beatType}`;

test("MusicXML out: the étude reads back the same, note for note", async () => {
  const c = await core();
  const song = c.data(`readMusicXml(${JSON.stringify(publicFile("assets/tabs/etude-e-minor.musicxml"))}).parts[0].song`);
  const { a, b, xml } = await roundTrip(c, song);
  assert.deepEqual(b.notes.map(noteKey), a.notes.map(noteKey));
  assert.deepEqual(b.measures.map(barKey), a.measures.map(barKey));
  assert.deepEqual(b.tempos, [{ beat: 0, qpm: 84 }]);
  assert.deepEqual(b.tuning, a.tuning);
  assert.equal(b.title, "Étude in E minor");
  assert.equal(b.composer, "TonyPoly example");
  // A notation staff and a TAB staff, the TAB with the tuning
  assert.match(xml, /<staves>2<\/staves>/);
  assert.match(xml, /<clef number="2"><sign>TAB<\/sign>/);
  assert.match(xml, /<staff-tuning line="1"><tuning-step>E<\/tuning-step><tuning-octave>2<\/tuning-octave>/);
});

test("MusicXML out: pickups, time changes, ties over the bar, triplets, voices, capo, tuning", async () => {
  const c = await core();
  const dropD = [64, 59, 55, 50, 45, 38];
  const song = {
    title: "Odd <&> bits", composer: "", tuning: dropD, capo: 2, tempos: [{ beat: 0, qpm: 72 }, { beat: 7, qpm: 90 }], warnings: [],
    measures: [
      { start: 0, length: 1, beats: 3, beatType: 4, number: "0" },      // pickup
      { start: 1, length: 3, beats: 3, beatType: 4, number: "1" },
      { start: 4, length: 3, beats: 3, beatType: 4, number: "2" },
      { start: 7, length: 3, beats: 6, beatType: 8, number: "3" },
      { start: 10, length: 2, beats: 2, beatType: 4, number: "4" },
    ],
    notes: [
      { start: 0.5, dur: 0.5, midi: 69 },
      { start: 1, dur: 3, midi: 40 },                                       // held bass under…
      { start: 1, dur: 1 / 3, midi: 64 }, { start: 4 / 3, dur: 1 / 3, midi: 66 }, { start: 5 / 3, dur: 1 / 3, midi: 67 },   // …a triplet
      { start: 2.25, dur: 1.25, midi: 71 },                                 // 16th rest, then a tied length
      { start: 6, dur: 2.5, midi: 62 },                                     // tied over the bar line
      { start: 7, dur: 1.5, midi: 57 }, { start: 7, dur: 1.5, midi: 61 },   // a chord
      { start: 11.5, dur: 0.5, midi: 66 },
    ],
  };
  const { a, b, xml } = await roundTrip(c, song);
  assert.deepEqual(b.notes.map(noteKey), a.notes.map(noteKey));
  assert.deepEqual(b.measures.map(barKey), a.measures.map(barKey));
  assert.deepEqual(b.tempos, [{ beat: 0, qpm: 72 }, { beat: 7, qpm: 90 }]);
  assert.deepEqual(b.tuning, dropD);
  assert.equal(b.capo, 2);
  assert.equal(b.title, "Odd <&> bits");
  assert.match(xml, /<measure number="0" implicit="yes">/);
  assert.match(xml, /<time-modification><actual-notes>3<\/actual-notes>/);
  assert.match(xml, /<tie type="start"\/>/);
  assert.match(xml, /<capo>2<\/capo>/);
  // The tempo box scales every tempo
  const fast = await roundTrip(c, song, { tempo: 144 });
  assert.deepEqual(fast.b.tempos, [{ beat: 0, qpm: 144 }, { beat: 7, qpm: 180 }]);
});

test("MusicXML out: a downloaded file can be edited to fix frets and fingers", async () => {
  const c = await core();
  const song = c.data(`readMusicXml(${JSON.stringify(publicFile("assets/tabs/etude-e-minor.musicxml"))}).parts[0].song`);
  const { xml } = await roundTrip(c, song);
  // The A at beat 5 is on string 3, fret 2, finger 2 (on the TAB staff, staff 2)
  const isFretted = n => /<staff>2<\/staff>/.test(n) && /<fret>[1-9]/.test(n);
  const orig = xml.match(/<note>(?:(?!<\/note>)[^])*<\/note>/g).filter(isFretted)[3];
  // Edit that one note (the same text can appear earlier in the file)
  const swap = edited => { let i = -1; return xml.replace(/<note>(?:(?!<\/note>)[^])*<\/note>/g, n => isFretted(n) && ++i === 3 ? edited : n); };
  assert.match(orig, /<pitch><step>A<\/step><octave>3<\/octave><\/pitch>.*<fingering>2<\/fingering><pluck>\w<\/pluck><string>3<\/string><fret>2<\/fret>/);
  const reload = edited => c.data(`tabulate(readMusicXml(${JSON.stringify(swap(edited))}).parts[0].song,{})`);
  const at5 = t => t.notes.filter(n => n.start === 5 && n.midi === 57).map(n => [n.string, n.fret, n.finger])[0];
  assert.deepEqual(at5(reload(orig.replace("<fingering>2", "<fingering>1"))), [3, 2, 1]);
  assert.deepEqual(at5(reload(orig.replace("<string>3</string><fret>2", "<string>4</string><fret>7"))), [4, 7, 2]);
  // Right-hand plucks are read back too
  const pluck = orig.match(/<pluck>(\w)<\/pluck>/)[1], other = pluck === "a" ? "m" : "a";
  const plucked = reload(orig.replace(`<pluck>${pluck}</pluck>`, `<pluck>${other}</pluck>`));
  assert.equal(plucked.notes.find(n => n.start === 5 && n.midi === 57).pluck, other);
  assert.equal(c.get("readPluck")(" P "), "p");
  assert.equal(c.get("readPluck")("x"), null);
  // A fret that doesn't match the pitch: the pitch wins, with a warning
  const bad = reload(orig.replace("<fret>2", "<fret>4"));
  assert.deepEqual(at5(bad).slice(0, 2), [3, 2]);
  assert.match(bad.warnings.join(" "), /1 note's string and fret didn't match its pitch/);
});

test("MusicXML out: durations, divisions and file names", async () => {
  const c = await core();
  const spell = d => c.get("spellDuration")(d).map(p => p.type + ".".repeat(p.dots) + (p.triplet ? "3" : ""));
  assert.deepEqual(spell(1.5), ["quarter."]);
  assert.deepEqual(spell(1 / 3), ["eighth3"]);
  assert.deepEqual(spell(1.25), ["quarter", "16th"]);
  assert.deepEqual(spell(5), ["whole", "quarter"]);
  assert.equal(c.get("chooseDivisions")([1, 0.5, 0.25]), 4);
  assert.equal(c.get("chooseDivisions")([1 / 3, 0.5]), 6);
  assert.equal(c.get("fileName")("Étude in E minor"), "Etude-in-E-minor.musicxml");
  assert.equal(c.get("fileName")(""), "tab.musicxml");
});

/* ---------- Time ---------- */
test("timeline: converts beats and seconds across tempo changes", async () => {
  const c = await core();
  c.get("(t)=>{ globalThis.__tl=makeTimeline(t); }")([{ beat: 0, qpm: 60 }, { beat: 4, qpm: 120 }]);
  assert.equal(c.get("__tl.beatToSec(2)"), 2);
  assert.equal(c.get("__tl.beatToSec(6)"), 5);
  assert.equal(c.get("__tl.secToBeat(5)"), 6);
  assert.equal(c.get("__tl.qpmAt(5)"), 120);
});
