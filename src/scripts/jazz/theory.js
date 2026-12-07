/* ============================================================
   theory.js — pitch-class music theory for the jazz tools
   (Polychord, Modulation, Multinotes): note names, chord symbols,
   scale hints. Chord naming lives in chordname.js. No DOM, no audio.
   ============================================================ */

export const NOTE_MAP={
  C:0,
  "C#":1,Db:1,
  D:2,
  "D#":3,Eb:3,
  E:4,
  F:5,
  "F#":6,Gb:6,
  G:7,
  "G#":8,Ab:8,
  A:9,
  "A#":10,Bb:10,
  B:11,Cb:11,"B#":0,"E#":5,Fb:4
};

export const NOTE_NAMES=[
  "C","C#","D","Eb","E","F",
  "F#","G","Ab","A","Bb","B"
];

export const CHORD_QUALITIES={
  "":[0,4,7],
  "m":[0,3,7],
  "dim":[0,3,6],
  "aug":[0,4,8],
  "7":[0,4,7,10],
  "maj7":[0,4,7,11],
  "m7":[0,3,7,10],
  "sus2":[0,2,7],
  "sus4":[0,5,7],
  "m7b5":[0,3,6,10],
  "dim7":[0,3,6,9],
  "mMaj7":[0,3,7,11]
};

/* ---------- Chord parsing ---------- */
export function getChordIntervals(chord){
  const m=chord.match(/^([A-G](#|b)?)/);
  if(!m) return null;
  const root=m[1];
  const rootPC=NOTE_MAP[root];
  const q=chord.substring(root.length);
  const ints=CHORD_QUALITIES[q]||[0,4,7];
  return { rootPC, ints };
}

export function parseChord(chord){
  const data=getChordIntervals(chord);
  if(!data) return [];
  return data.ints.map(i=>(i+data.rootPC)%12);
}

export function getChordRoot(chord){
  const m=chord.match(/^([A-G](#|b)?)/);
  if(!m) return null;
  return NOTE_MAP[m[1]];
}

export function parseDirectNotes(text){
  const notes=[];
  text.trim().split(/\s+/).forEach(n=>{
    if(NOTE_MAP[n]!==undefined) notes.push(NOTE_MAP[n]);
  });
  return [...new Set(notes)];
}

/* ---------- Analysis helpers ---------- */
export function intervalName(i){
  const map={0:"1",1:"b9",2:"9",3:"#9",4:"3",5:"11",6:"#11",7:"5",8:"#5",9:"13",10:"b7",11:"7"};
  return map[i]||i;
}

export function getScaleSuggestion(notes){
  const set=notes.join(",");
  if(set==="0,2,4,6,7,9") return "Lydian";
  if(set==="0,2,4,5,7,9,11") return "Major / Ionian";
  if(set==="0,2,3,5,7,8,10") return "Natural Minor";
  return "Unknown";
}

// MIDI notes of a chord symbol, with C at baseMidi (C3=48, C4=60).
export function chordToMidi(chord,baseMidi){
  const data=getChordIntervals(chord);
  if(!data) return [];
  return data.ints.map(i=>baseMidi+data.rootPC+i);
}
