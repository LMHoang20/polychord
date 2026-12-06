import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { loadScripts } from "./load.js";

const core = () => loadScripts(["musicxml.js", "tab.js"], {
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
test("xml: reads attributes, entities, CDATA, and skips comments and DOCTYPE", () => {
  const c = core();
  c.get("(x)=>{ globalThis.__x=parseXml(x); }")(
    `<?xml version="1.0"?><!DOCTYPE a [ <!ENTITY e "v"> ]><!-- note > here --><a t="1 > 0" u='&amp;&#65;'><b>A &lt; B</b><c/><d><![CDATA[<raw>&]]></d></a>`);
  assert.equal(c.get("__x.children[0].name"), "a");
  assert.equal(c.get("__x.children[0].attrs.t"), "1 > 0");
  assert.equal(c.get("__x.children[0].attrs.u"), "&A");
  assert.equal(c.get("xmlText(__x,'a/b')"), "A < B");
  assert.equal(c.get("xmlFirst(__x,'a/c').children.length"), 0);
  assert.equal(c.get("xmlText(__x,'a/d')"), "<raw>&");
});

test("xml: broken documents and non-scores give clear errors", () => {
  const c = core();
  assert.throws(() => c.get("parseXml")("<a><b></a>"), /closes <a> but <b> is open/);
  assert.throws(() => c.get("parseXml")("<a>"), /before <a> is closed/);
  assert.throws(() => c.get("readMusicXml")("<html><body/></html>"), /isn't a MusicXML score/);
});

/* ---------- MusicXML ---------- */
test("musicxml: the étude example unrolls its repeat and reads tempo and voices", () => {
  const c = core();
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

test("musicxml: chords, backup, ties across the bar, grace notes and a pickup bar", () => {
  const c = core();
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

test("musicxml: repeats with 1st and 2nd endings play in order", () => {
  const c = core();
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

test("musicxml: notation + TAB staves keep the TAB, with its tuning and capo", () => {
  const c = core();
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

test("musicxml: a TAB tuning written an octave off is corrected; contradicting frets are re-tabbed", () => {
  const c = core();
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

test("musicxml: the default part is the guitar, even when another part has TAB", () => {
  const c = core();
  const parts = [["Banjo", true], ["Classical Guitar", false], ["Violin", false]];
  const list = parts.map(([name, hasTab]) => ({ name, guitar: false, song: { hasTab, notes: [{}] } }));
  assert.equal(c.get("defaultPartIndex")(list), 1);
  assert.equal(c.get("defaultPartIndex")([{ name: "Banjo", song: { hasTab: true, notes: [{}] } }, { name: "Violin", song: { hasTab: false, notes: [{}] } }]), 0);
  assert.equal(c.get("defaultPartIndex")([{ name: "Empty", song: { hasTab: false, notes: [] } }, { name: "Flute", song: { hasTab: false, notes: [{}] } }]), 1);
});

test("musicxml: transposition, the guitar-octave guess, and the Octave option", () => {
  const c = core();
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

test("musicxml: a timewise score reads like a partwise one", () => {
  const c = core();
  const s = song(c, `<score-timewise><part-list><score-part id="P1"><part-name>Gtr</part-name></score-part></part-list>
    <measure number="1"><part id="P1"><attributes><divisions>2</divisions></attributes>${note("A3", 8)}</part></measure>
    <measure number="2"><part id="P1">${note("B3", 8)}</part></measure></score-timewise>`);
  assert.deepEqual(s.notes.map(n => [n.start, n.midi]), [[0, 57], [4, 59]]);
});

test("musicxml: opens zipped .mxl files through META-INF/container.xml", async () => {
  const c = core();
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

test("tab: the examples come out playable, without warnings", () => {
  const c = core();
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
  const o = c.data(`tabulate(parseTextTab(${JSON.stringify(publicFile("assets/tabs/ode-to-joy.txt"))}),{})`);
  assert.deepEqual(o.warnings, []);
  assertPlayable(o, "ode");
});

test("tab: random two-voice music is always playable, and quick", () => {
  const c = core();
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

test("tab: string and fingering hints from the score are followed", () => {
  const c = core();
  const tech = inner => `<notations><technical>${inner}</technical></notations>`;
  const first = notes => c.data(`tabulate(readMusicXml(${JSON.stringify(score([notes]))}).parts[0].song,{})`).notes[0];
  const e = first(note("E4", 4, tech("<string>3</string>")));
  assert.deepEqual([e.string, e.fret], [3, 9]);
  const b = first(note("B3", 4, tech("<fingering>0</fingering>")));
  assert.deepEqual([b.string, b.fret, b.finger], [2, 0, 0]);
  const a = first(note("A4", 4, tech("<fingering>4</fingering>")));
  assert.deepEqual([a.string, a.fret, a.finger, a.pos], [1, 5, 4, 2]);
});

test("tab: out-of-range notes move by octaves, crowded chords lose middle notes", () => {
  const c = core();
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

test("tab: a capo moves everything up and frets count from the capo", () => {
  const c = core();
  const s = { title: "x", measures: [{ start: 0, length: 1, beats: 4, beatType: 4, number: "1" }], tempos: [{ beat: 0, qpm: 90 }], tuning: null, capo: 0, warnings: [], notes: [{ start: 0, dur: 1, midi: 42 }] };
  const t = c.data(`tabulate(${JSON.stringify(s)},{capo:2})`);
  assert.deepEqual([t.notes[0].string, t.notes[0].fret], [6, 0]);
  assertPlayable(t);
});

/* ---------- Text tab ---------- */
test("text tab: spacing becomes rhythm inside each bar", () => {
  const c = core();
  const s = c.data(`parseTextTab(${JSON.stringify(publicFile("assets/tabs/ode-to-joy.txt"))})`);
  assert.equal(s.title, "Ode to Joy (Beethoven) — melody with bass");
  assert.equal(s.measures.length, 8);
  assert.deepEqual(s.tuning, [64, 59, 55, 50, 45, 40]);
  const bar1 = s.notes.filter(n => n.start < 4).map(n => [n.start, n.string, n.fret]);
  assert.deepEqual(bar1, [[0, 1, 0], [0, 5, 3], [1, 1, 0], [2, 1, 1], [3, 1, 3]]);
  // Bar 4: dotted quarter, eighth, half
  assert.deepEqual(s.notes.filter(n => n.start >= 12 && n.start < 16 && n.string < 5).map(n => n.start), [12, 13.5, 14]);
});

test("text tab: tunings from string names, bass and 7-string tabs", () => {
  const c = core();
  const parse = t => c.data(`parseTextTab(${JSON.stringify(t)})`);
  const lines = names => names.map((n, i) => `${n}|--${i}--|`).join("\n");
  assert.deepEqual(parse(lines(["e", "B", "G", "D", "A", "D"])).tuning, [64, 59, 55, 50, 45, 38]);
  assert.deepEqual(parse(lines(["D", "A", "G", "D", "A", "D"])).tuning, [62, 57, 55, 50, 45, 38]);
  assert.deepEqual(parse(lines(["G", "D", "A", "E"])).tuning, [43, 38, 33, 28]);
  assert.deepEqual(parse(lines(["e", "B", "G", "D", "A", "E", "B"])).tuning, [64, 59, 55, 50, 45, 40, 35]);
  // Not a preset: built upward from the lowest string
  assert.deepEqual(parse(lines(["e", "B", "G", "D", "G", "C"])).tuning, [64, 59, 55, 50, 43, 36]);
  // No names: standard tuning
  assert.deepEqual(parse("|--0--|\n|--1--|\n|--0--|\n|--2--|\n|--3--|\n|-----|").tuning, [64, 59, 55, 50, 45, 40]);
});

test("text tab: two-digit frets, bends, rules and missing bar lines", () => {
  const c = core();
  const parse = t => c.data(`parseTextTab(${JSON.stringify(t)})`);
  const s = parse("e|--12b14--10--|\nB|-------------|\nG|-------------|\nD|-------------|\nA|-------------|\nE|-------------|");
  assert.deepEqual(s.notes.map(n => n.fret), [12, 10]);
  const ruled = parse("-------------------\ne|--0--|\nB|-----|\nG|-----|\nD|-----|\nA|-----|\nE|-----|\n-------------------");
  assert.equal(ruled.notes.length, 1);
  const free = parse("e-0-1-3-1-0---\nB-------------\nG-------------\nD-------------\nA-------------\nE-------------");
  assert.deepEqual(free.notes.map(n => n.start), [0, 0.5, 1, 1.5, 2]);
  assert.throws(() => c.get("parseTextTab")("just some words\nand chords: Am C G"), /No tab found/);
});

test("text tab: what toTextTab writes reads back the same", () => {
  const c = core();
  c.get("(x)=>{ globalThis.__t=tabulate(readMusicXml(x).parts[0].song,{}); }")(publicFile("assets/tabs/etude-e-minor.musicxml"));
  const text = c.get("toTextTab(__t)");
  assert.match(text, /^Étude in E minor — TonyPoly example\nTuning: E A D G B e\n/);
  const back = c.data(`parseTextTab(${JSON.stringify(text)},{beats:3,beatType:4})`);
  const key = n => `${n.start}:${n.string}:${n.fret}`;
  assert.deepEqual(back.notes.map(key).sort(), c.data("__t.notes").map(key).sort());
  assert.equal(back.title, "Étude in E minor — TonyPoly example");
});

/* ---------- Time ---------- */
test("timeline: converts beats and seconds across tempo changes", () => {
  const c = core();
  c.get("(t)=>{ globalThis.__tl=makeTimeline(t); }")([{ beat: 0, qpm: 60 }, { beat: 4, qpm: 120 }]);
  assert.equal(c.get("__tl.beatToSec(2)"), 2);
  assert.equal(c.get("__tl.beatToSec(6)"), 5);
  assert.equal(c.get("__tl.secToBeat(5)"), 6);
  assert.equal(c.get("__tl.qpmAt(5)"), 120);
});

/* ---------- Page ---------- */
test("tabs page: loads its scripts in order and every page links to it", () => {
  const html = publicFile("tabs.html");
  const scripts = [...html.matchAll(/<script src="js\/([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(scripts, ["theory.js", "audio.js", "musicxml.js", "tab.js", "guitar.js", "tabplayer.js", "i18n.js"]);
  assert.match(html, /<input type="hidden" id="optInstrument" value="guitar">/);
  for (const page of ["index.html", "multinotes.html", "modulation.html", "polychord.html", "randomizer.html", "donate.html", "404.html", "tabs.html"]) {
    assert.match(publicFile(page), /<a href="\/?tabs\.html"[^>]*data-i18n="tabs"/, page);
  }
});
