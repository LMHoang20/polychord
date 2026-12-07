/* ============================================================
   tab.js — turns a song (see musicxml.js) into guitar tab: which
   string and fret each note is played on, with left-hand fingers
   and right-hand plucks. Also reads and writes plain-text tab.
   No DOM, so it runs in tests too.
   ============================================================ */

// Open-string MIDI notes, string 1 (highest) first.
export const TUNINGS={
  standard:{name:"Standard (E A D G B E)",notes:[64,59,55,50,45,40]},
  dropD:{name:"Drop D (D A D G B E)",notes:[64,59,55,50,45,38]},
  halfDown:{name:"Half step down (E♭ A♭ D♭ G♭ B♭ E♭)",notes:[63,58,54,49,44,39]},
  dadgad:{name:"DADGAD",notes:[62,57,55,50,45,38]},
  openG:{name:"Open G (D G D G B D)",notes:[62,59,55,50,43,38]},
  openD:{name:"Open D (D A D F♯ A D)",notes:[62,57,54,50,45,38]},
  sevenString:{name:"7-string (B E A D G B E)",notes:[64,59,55,50,45,40,35]},
  bass:{name:"Bass (E A D G)",notes:[43,38,33,28]},
};
export const TAB_MAX_FRET=19;
export const TAB_MAX_SPAN=4;     // frets between index and pinky, with a stretch
export const PITCH_NAMES=["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
export const PITCH_CLASS={C:0,D:2,E:4,F:5,G:7,A:9,B:11};

export function pitchName(midi,withOctave=true){
  return PITCH_NAMES[((midi%12)+12)%12]+(withOctave?Math.floor(midi/12)-1:"");
}

export function sameTuning(a,b){
  return !!a&&!!b&&a.length===b.length&&a.every((m,i)=>m===b[i]);
}

// Which preset a tuning is, or null.
export function tuningKey(notes){
  return Object.keys(TUNINGS).find(k=>sameTuning(TUNINGS[k].notes,notes))||null;
}

/* ---------- Time ---------- */
// Beats <-> seconds through a tempo map [{beat,qpm}] (sorted, first at 0).
export function makeTimeline(tempos){
  const segs=[];
  let sec=0;
  const list=tempos&&tempos.length?tempos:[{beat:0,qpm:90}];
  list.forEach((t,i)=>{
    if(i>0) sec+=(t.beat-list[i-1].beat)*60/list[i-1].qpm;
    segs.push({beat:t.beat,sec,qpm:t.qpm});
  });
  const find=(key,v)=>{
    let s=segs[0];
    for(const x of segs) if(x[key]<=v+1e-9) s=x;
    return s;
  };
  return {
    beatToSec:b=>{ const s=find("beat",b); return s.sec+(b-s.beat)*60/s.qpm; },
    secToBeat:t=>{ const s=find("sec",t); return s.beat+(t-s.sec)*s.qpm/60; },
    qpmAt:b=>find("beat",b).qpm,
  };
}

/* ---------- Fret assignment ---------- */
// opts: { tuning, capo, octave: "auto" | semitones, useFileFrets, maxFret }
// Returns { ...song, tuning, capo, notes (with string, fret, finger, pluck,
// group), groups: [{start, notes:[index]}], warnings }.
export function tabulate(song,opts={}){
  const tuning=opts.tuning||song.tuning||TUNINGS.standard.notes;
  const capo=opts.capo!=null?opts.capo:(song.capo||0);
  const maxFret=opts.maxFret||TAB_MAX_FRET;
  const strings=tuning.length;
  const open=tuning.map(m=>m+capo);
  const lowest=Math.min(...open), highest=Math.max(...open)+maxFret;
  const warnings=[...(song.warnings||[])];
  // The file's string/fret are kept when we play it in the file's tuning.
  const fileFrets=opts.useFileFrets!==false&&(sameTuning(tuning,song.tuning||TUNINGS.standard.notes)||!song.tuning&&!opts.tuning);

  const notes=[];
  let free=[];
  for(const src of song.notes){
    const n={start:src.start,dur:src.dur,midi:src.midi,voice:src.voice||"1",
      hintString:null,hintFinger:src.finger!=null?src.finger:null,fixed:null};
    const hasTab=src.string>=1&&src.string<=strings&&src.fret!=null&&src.fret>=0;
    // A file's string/fret is kept unless it contradicts the written pitch.
    const agrees=hasTab&&(src.midi==null||open[src.string-1]+src.fret===src.midi);
    if(src.midi==null||(agrees&&fileFrets)){
      if(!hasTab) continue;
      n.fixed={s:src.string,f:src.fret};
      n.midi=open[src.string-1]+src.fret;
    }else{
      if(src.string>=1&&src.string<=strings) n.hintString=src.string;
      free.push(n);
    }
    notes.push(n);
  }

  // Octave: guitar music is written an octave above how it sounds.
  let shift=0;
  if(opts.octave==="auto"||opts.octave==null){
    if(song.octaveHint&&free.length&&Math.min(...free.map(n=>n.midi))-12>=lowest) shift=-12;
  }else shift=+opts.octave||0;
  let moved=0;
  for(const n of free){
    n.midi+=shift;
    const before=n.midi;
    while(n.midi<lowest) n.midi+=12;
    while(n.midi>highest) n.midi-=12;
    if(n.midi!==before) moved++;
  }
  if(moved) warnings.push(`${moved} note${moved>1?"s were":" was"} out of the guitar's range and moved by an octave.`);

  notes.sort((a,b)=>a.start-b.start||b.midi-a.midi);
  const groups=groupNotes(notes,strings,warnings);
  const states=searchFrets(groups,notes,open,maxFret);
  applyPath(groups,notes,states);
  assignPlucks(groups,notes,strings);

  const kept=[], remap=new Map();
  notes.forEach((n,i)=>{ if(n.string){ remap.set(i,kept.length); kept.push(n); } });
  const dropped=notes.length-kept.length;
  if(dropped) warnings.push(`${dropped} note${dropped>1?"s":""} couldn't be fitted on the strings and ${dropped>1?"were":"was"} left out.`);
  const outGroups=groups.map(g=>({start:g.start,notes:g.own.filter(i=>remap.has(i)).map(i=>remap.get(i))}))
    .filter(g=>g.notes.length);
  outGroups.forEach((g,gi)=>g.notes.forEach(i=>{ kept[i].group=gi; }));
  for(const n of kept){ delete n.hintString; delete n.hintFinger; delete n.fixed; }
  return {...song,tuning,capo,shift,notes:kept,groups:outGroups,warnings};
}

// Notes that start together form a group. held = notes from earlier
// groups still ringing when this one starts.
export function groupNotes(notes,strings,warnings){
  const groups=[];
  notes.forEach((n,i)=>{
    const g=groups[groups.length-1];
    if(g&&Math.abs(g.start-n.start)<1e-6){
      // Same pitch twice at once (two voices in unison): play it once.
      const twin=g.own.find(j=>notes[j].midi===n.midi);
      if(twin!=null&&!notes[twin].fixed&&!n.fixed){ notes[twin].dur=Math.max(notes[twin].dur,n.dur); n.dropped=true; return; }
      g.own.push(i);
    }else groups.push({start:n.start,own:[i],held:[]});
  });
  let crowded=0;
  for(const g of groups){
    // More notes than strings: keep the top and bottom ones.
    while(g.own.length>strings){
      g.own.sort((a,b)=>notes[b].midi-notes[a].midi);
      g.own.splice(Math.floor(g.own.length/2),1);
      crowded++;
    }
  }
  if(crowded) warnings.push(`${crowded} note${crowded>1?"s":""} left out of chords with more notes than strings.`);
  for(let k=1;k<groups.length;k++){
    const t=groups[k].start, prev=groups[k-1];
    groups[k].held=[...prev.held,...prev.own].filter(i=>notes[i].start+notes[i].dur>t+1e-6);
  }
  return groups;
}

// Viterbi search over each group's possible fingerings. A state is one
// placement of every sounding note (held notes keep their place or are
// let go); the cost favours staying in one hand position, few shifts,
// open strings and lower frets.
export function searchFrets(groups,notes,open,maxFret){
  const layers=[];
  let prev=null;
  for(const g of groups){
    let cands=candidates(g,notes,open,maxFret,prev,true);
    if(!cands.length) cands=candidates(g,notes,open,maxFret,prev,false);
    if(!cands.length){
      // Still impossible (e.g. two fixed notes on one string): drop notes
      // from the middle of the chord until it fits.
      const own=g.own.slice().sort((a,b)=>notes[b].midi-notes[a].midi);
      while(own.length&&!cands.length){
        own.splice(Math.floor(own.length/2),1);
        g.own=g.own.filter(i=>own.includes(i));
        cands=candidates(g,notes,open,maxFret,prev,false);
      }
    }
    for(const c of cands){
      if(!prev){ c.total=c.cost; c.back=-1; c.pos=c.win?c.win[0]:null; continue; }
      let best=Infinity, back=0, pos=null;
      prev.forEach((p,pi)=>{
        const t=transition(p,c,g);
        if(p.total+t.cost<best){ best=p.total+t.cost; back=pi; pos=t.pos; }
      });
      c.total=best+c.cost; c.back=back; c.pos=pos;
    }
    layers.push(cands);
    prev=cands;
  }
  // Walk back from the cheapest final state. (Every layer has at least one
  // state: with all its notes dropped, "let everything go" is left.)
  const path=new Array(layers.length);
  if(!layers.length) return path;
  const last=layers[layers.length-1];
  let idx=last.reduce((b,c,i)=>c.total<last[b].total?i:b,0);
  for(let k=layers.length-1;k>=0;k--){
    path[k]=layers[k][idx];
    idx=path[k].back;
  }
  return path;
}

export const MAX_CANDIDATES=60;

export function candidates(g,notes,open,maxFret,prev,useHints){
  const members=[...g.held,...g.own];
  const options=members.map(i=>{
    const n=notes[i];
    if(g.held.includes(i)){
      // Keep it where the previous group had it, or let it go.
      const seen=new Map();
      for(const p of prev||[]){
        const a=p.assign.get(i);
        if(a) seen.set(a.s*100+a.f,a);
      }
      return [null,...seen.values()];
    }
    if(n.fixed) return [n.fixed];
    const opts=[];
    open.forEach((o,si)=>{
      const f=n.midi-o;
      if(f>=0&&f<=maxFret) opts.push({s:si+1,f});
    });
    if(useHints&&n.hintString){
      const only=opts.filter(o=>o.s===n.hintString);
      if(only.length) return only;
    }
    return opts;
  });
  const out=[];
  const assign=new Map();
  const used=new Set();
  let budget=4000;
  (function dfs(k,lo,hi){
    if(budget<=0) return;
    if(k===members.length){
      budget--;
      if(fingersNeeded(assign)<=4) out.push(makeState(new Map(assign),g,notes,lo,hi));
      return;
    }
    for(const o of options[k]){
      if(o===null){ assign.set(members[k],null); dfs(k+1,lo,hi); continue; }
      if(used.has(o.s)) continue;
      let nlo=lo, nhi=hi;
      if(o.f>0){ nlo=Math.min(lo,o.f); nhi=Math.max(hi,o.f); if(nhi-nlo>TAB_MAX_SPAN) continue; }
      used.add(o.s); assign.set(members[k],o);
      dfs(k+1,nlo,nhi);
      used.delete(o.s); assign.delete(members[k]);
    }
  })(0,Infinity,-Infinity);
  out.sort((a,b)=>a.cost-b.cost);
  return out.slice(0,MAX_CANDIDATES);
}

// Fretted notes need a finger each, except that the index finger can bar
// every note on the lowest fret.
export function fingersNeeded(assign){
  const frets=[];
  for(const a of assign.values()) if(a&&a.f>0) frets.push(a.f);
  if(!frets.length) return 0;
  const low=Math.min(...frets);
  return frets.length-frets.filter(f=>f===low).length+1;
}

export function makeState(assign,g,notes,lo,hi){
  let cost=0;
  for(const i of g.own){
    const a=assign.get(i), n=notes[i];
    if(a.f>0){
      cost+=0.2+0.03*a.f;
      if(a.f>12) cost+=0.15*(a.f-12);
    }
    if(n.hintFinger===0&&a.f>0) cost+=2;
    if(n.hintFinger>0&&a.f===0) cost+=1;
  }
  const span=hi-lo;
  if(span>=4) cost+=3; else if(span===3) cost+=0.8;
  // Hand window: where the index finger can be to reach every fretted note.
  const win=hi>=lo?[Math.max(1,Math.min(lo,hi-3)),lo]:null;
  // A fingering hint pins the hand: finger k on fret f means index at f-k+1.
  let pin=null;
  for(const i of g.own){
    const a=assign.get(i), n=notes[i];
    if(n.hintFinger>0&&a.f>0) pin=a.f-n.hintFinger+1;
  }
  if(win&&pin!=null){
    if(pin<win[0]||pin>win[1]) cost+=1.5; else { win[0]=pin; win[1]=pin; }
  }
  return {assign,cost,win};
}

export function transition(p,c,g){
  let cost=0;
  for(const i of g.held){
    const was=p.assign.get(i), now=c.assign.get(i);
    if(now){ if(!was||was.s!==now.s||was.f!==now.f) return {cost:1e6,pos:p.pos}; }
    else if(was) cost+=was.f>0?1.2:2;   // cutting a note short; open strings would have rung on
  }
  let pos=p.pos;
  if(c.win){
    if(pos==null) pos=c.win[0];
    const np=Math.min(c.win[1],Math.max(c.win[0],pos));
    if(np!==pos) cost+=1+0.6*Math.abs(np-pos);
    pos=np;
  }
  return {cost,pos};
}

export function applyPath(groups,notes,path){
  groups.forEach((g,k)=>{
    const st=path[k];
    if(!st){ g.own.forEach(i=>{ notes[i].string=null; }); return; }
    for(const i of g.held){
      if(st.assign.get(i)===null&&notes[i].string){
        // Let go here: the note stops when this group starts.
        notes[i].dur=Math.min(notes[i].dur,g.start-notes[i].start);
      }
    }
    const pos=st.pos||1;
    g.pos=st.win?pos:null;
    for(const i of g.own){
      const a=st.assign.get(i), n=notes[i];
      if(!a||n.dropped){ n.string=null; continue; }
      n.string=a.s; n.fret=a.f; n.pos=pos;
      if(a.f===0) n.finger=0;
    }
    assignFingers(g,notes,st,pos);
  });
}

// Left-hand fingers. Finger k naturally plays fret pos+k-1; the fingers
// on a chord must be different and rise with the fret (the index finger
// may bar several strings on the lowest fret), notes still held keep
// their fingers, and the score's fingering wins where it can.
export function assignFingers(g,notes,st,pos){
  const held=[];
  for(const i of g.held){
    const a=st.assign.get(i), n=notes[i];
    if(a&&a.f>0&&n.finger>0) held.push({fret:a.f,finger:n.finger});
  }
  const own=g.own.filter(i=>notes[i].string&&notes[i].fret>0)
    .sort((x,y)=>notes[x].fret-notes[y].fret||notes[y].string-notes[x].string);
  if(!own.length) return;
  const natural=n=>Math.min(4,Math.max(1,n.fret-pos+1));
  const low=Math.min(...own.map(i=>notes[i].fret),...held.map(h=>h.fret));
  const valid=(list,strictOrder)=>{
    for(let x=0;x<list.length;x++) for(let y=x+1;y<list.length;y++){
      const A=list[x], B=list[y];
      if(A.finger===B.finger){
        if(!(A.finger===1&&A.fret===low&&B.fret===low)) return false;
      }else if(strictOrder&&A.fret!==B.fret&&(A.finger-B.finger)*(A.fret-B.fret)<0) return false;
    }
    return true;
  };
  let best=null, bestCost=Infinity;
  const pick=new Array(own.length);
  const search=(k,strict,withHeld)=>{
    if(k===own.length){
      const list=own.map((i,j)=>({fret:notes[i].fret,finger:pick[j]})).concat(withHeld?held:[]);
      if(!valid(list,strict)) return;
      let cost=0;
      own.forEach((i,j)=>{
        const n=notes[i];
        cost+=Math.abs(pick[j]-natural(n));
        if(n.hintFinger>0&&pick[j]!==n.hintFinger) cost+=3;
      });
      if(cost<bestCost){ bestCost=cost; best=pick.slice(); }
      return;
    }
    for(let f=1;f<=4;f++){ pick[k]=f; search(k+1,strict,withHeld); }
  };
  search(0,true,true);
  if(!best) search(0,true,false);
  if(!best) search(0,false,false);
  own.forEach((i,j)=>{ notes[i].finger=best?best[j]:natural(notes[i]); });
}

// Classical right hand: thumb (p) on the bass strings, i m a on the
// treble strings; single treble notes alternate i and m.
export function assignPlucks(groups,notes,strings){
  let alt=0;
  const bass=strings>=7?5:strings>=6?4:1;   // first string the thumb plays
  for(const g of groups){
    const own=g.own.filter(i=>notes[i].string);
    const treble=own.filter(i=>notes[i].string<bass);
    for(const i of own){
      const n=notes[i];
      if(n.string>=bass) n.pluck="p";
      else if(treble.length===1){ n.pluck=alt%2?"m":"i"; alt++; }
      else n.pluck=["a","m","i"][Math.min(2,n.string-1)];
    }
  }
}

/* ---------- Plain-text tab in ---------- */
// Parses tab like
//   e|-----0---|
//   B|---1-----|
//   ...
// Dashes set the rhythm: notes are spaced in time like they're spaced
// in the text, within each bar (opts.beats / opts.beatType per bar).
export function parseTextTab(text,opts={}){
  const beats=opts.beats||4, beatType=opts.beatType||4;
  const barLen=beats*4/beatType;
  const warnings=[];
  const lines=String(text).replace(/\t/g,"    ").split(/\r?\n/);

  // Group consecutive tab lines into systems.
  const systems=[];
  let cur=[], title=null;
  for(const line of lines){
    const parsed=tabLine(line);
    if(parsed) cur.push(parsed);
    else{
      if(cur.length){ systems.push(cur); cur=[]; }
      // The first line of words before any tab names the piece.
      if(!systems.length&&title===null&&line.trim()&&line.trim().length<=80) title=line.trim();
    }
  }
  if(cur.length) systems.push(cur);
  if(!systems.length) throw new Error("No tab found. Each string should be a line like  e|---0---3---|");

  const count=mode(systems.map(s=>s.length));
  const used=systems.filter(s=>s.length===count);
  if(used.length<systems.length) warnings.push(`${systems.length-used.length} block${systems.length-used.length>1?"s":""} with a different number of strings ${systems.length-used.length>1?"were":"was"} skipped.`);
  const tuning=inferTuning(used[0].map(l=>l.name));

  const notes=[], measures=[];
  let t=0;
  for(const sys of used){
    const width=Math.max(...sys.map(l=>l.body.length));
    const body=sys.map(l=>l.body.padEnd(width,"-"));
    // Bar lines: columns where most strings have '|'.
    const bars=[];
    for(let c=0;c<width;c++){
      if(body.filter(b=>b[c]==="|").length*2>=body.length) bars.push(c);
    }
    // Notes: runs of digits, with what follows a bend (b) or release (r) skipped.
    const events=[];   // {col, string, fret}
    body.forEach((b,si)=>{
      for(let c=0;c<b.length;c++){
        if(!/\d/.test(b[c])) continue;
        let e=c;
        while(e+1<b.length&&/\d/.test(b[e+1])&&e-c<1) e++;
        const fret=parseInt(b.slice(c,e+1),10);
        if(!(c>0&&/[br]/i.test(b[c-1]))) events.push({col:c,string:si+1,fret});
        c=e;
      }
    });
    if(!events.length) continue;
    const segs=[];
    const edges=bars.length?bars:[];
    if(!edges.length||edges[0]>Math.min(...events.map(e=>e.col))) edges.unshift(-1);
    if(edges[edges.length-1]<Math.max(...events.map(e=>e.col))) edges.push(width);
    for(let k=0;k+1<edges.length;k++){
      const a=edges[k]+1, b=edges[k+1];
      if(b-a<1) continue;
      segs.push({a,b,events:events.filter(e=>e.col>=a&&e.col<b)});
    }
    const noBars=bars.length===0;
    for(const seg of segs){
      if(noBars){
        placeUnbarred(seg,t,notes,barLen,measures,beats,beatType);
        t=measures.length?measures[measures.length-1].start+measures[measures.length-1].length:t;
        continue;
      }
      const cols=[...new Set(seg.events.map(e=>e.col))].sort((x,y)=>x-y);
      let a=seg.a, w=seg.b-seg.a;
      const lead=cols.length?cols[0]-a:0;
      if(lead>=1&&lead<=2){ a+=lead; w-=lead; }
      const q=0.25;
      for(const e of seg.events){
        const at=Math.min(barLen-q,Math.round((e.col-a)/w*barLen/q)*q);
        notes.push({start:t+Math.max(0,at),dur:0,string:e.string,fret:e.fret,midi:null});
      }
      measures.push({start:t,length:barLen,beats,beatType,number:String(measures.length+1)});
      t+=barLen;
    }
  }
  if(!notes.length) throw new Error("The tab has no fret numbers in it.");
  ringOn(notes,t);
  notes.sort((a,b)=>a.start-b.start||a.string-b.string);
  return {title:opts.title||title||"Text tab",composer:"",partName:"Guitar",measures,notes,
    tempos:[{beat:0,qpm:opts.tempo||90}],tuning,capo:0,octaveHint:false,hasTab:true,warnings};
}

// No bar lines: the most common gap between notes is an eighth note.
export function placeUnbarred(seg,t0,notes,barLen,measures,beats,beatType){
  const cols=[...new Set(seg.events.map(e=>e.col))].sort((x,y)=>x-y);
  const gaps=cols.slice(1).map((c,i)=>c-cols[i]);
  const unit=mode(gaps)||2;
  const first=cols[0];
  let end=t0;
  for(const e of seg.events){
    const at=t0+Math.round((e.col-first)/unit)*0.5;
    notes.push({start:at,dur:0,string:e.string,fret:e.fret,midi:null});
    end=Math.max(end,at+0.5);
  }
  for(let s=t0;s<end-1e-6;s+=barLen) measures.push({start:s,length:barLen,beats,beatType,number:String(measures.length+1)});
}

// A plucked note rings until the next note on its string (at most 4 beats).
export function ringOn(notes,end){
  const byString={};
  for(const n of notes) (byString[n.string]=byString[n.string]||[]).push(n);
  for(const list of Object.values(byString)){
    list.sort((a,b)=>a.start-b.start);
    list.forEach((n,i)=>{
      const next=i+1<list.length?list[i+1].start:end;
      n.dur=Math.max(0.25,Math.min(4,next-n.start));
    });
  }
}

export function mode(list){
  const counts=new Map();
  let best=null, bestN=0;
  for(const x of list){
    const k=(counts.get(x)||0)+1;
    counts.set(x,k);
    if(k>bestN||(k===bestN&&x<best)){ best=x; bestN=k; }
  }
  return best;
}

// A tab line: optional string name, then mostly dashes, digits and bars.
export function tabLine(line){
  const m=/^\s*([A-Ga-g][#b♯♭]?)?\s*(\|\|?|:|\[)?(.*)$/.exec(line);
  if(!m) return null;
  let body=(m[2]==="||"?"|":m[2]==="["?"":(m[2]||""))+m[3];
  body=body.replace(/\s+$/,"");
  const dashes=(body.match(/-/g)||[]).length;
  const tabby=(body.match(/[-0-9|]/g)||[]).length;
  if(dashes<4||tabby<body.length*0.6) return null;
  if(!m[1]&&!/[|\d]/.test(body)) return null;   // a plain ----- rule
  return {name:m[1]||null,body:body.replace(/[:]/g,"|").replace(/\s/g,"-")};
}

// Tuning from string names like e B G D A E (top line = string 1).
export function inferTuning(names){
  if(names.some(n=>!n)) return defaultTuning(names.length);
  const pcs=names.map(n=>{
    let pc=PITCH_CLASS[n[0].toUpperCase()];
    if(n[1]==="#"||n[1]==="♯") pc++;
    if(n[1]==="b"||n[1]==="♭") pc--;
    return (pc+12)%12;
  });
  const preset=Object.values(TUNINGS).find(t=>t.notes.length===pcs.length&&t.notes.every((m,i)=>m%12===pcs[i]));
  if(preset) return preset.notes.slice();
  // Build up from the lowest string, each string a little above the last.
  const bass=pcs.length<=4;
  const out=[];
  let low=pcs[pcs.length-1];
  let m=(bass?24:36)+low;
  if(m<(bass?26:35)) m+=12;
  out.unshift(m);
  for(let i=pcs.length-2;i>=0;i--){
    m=out[0]+1;
    while(m%12!==pcs[i]) m++;
    out.unshift(m);
  }
  return out;
}

export function defaultTuning(count){
  if(count===4) return TUNINGS.bass.notes.slice();
  if(count===7) return TUNINGS.sevenString.notes.slice();
  return TUNINGS.standard.notes.slice();
}

/* ---------- Plain-text tab out ---------- */
// One column per 16th note, bars of the song's measures, ~76 chars a line.
export function toTextTab(tab,width=76){
  const names=tab.tuning.map(m=>pitchName(m,false).replace("♯","#").replace("♭","b"));
  names[0]=names[0].toLowerCase();
  const pad=Math.max(...names.map(n=>n.length));
  const bars=tab.measures.map(m=>{
    const slots=Math.max(1,Math.round(m.length/0.25));
    const cells=tab.tuning.map(()=>new Array(slots).fill("--"));
    for(const n of tab.notes){
      if(n.start<m.start-1e-6||n.start>=m.start+m.length-1e-6) continue;
      const k=Math.min(slots-1,Math.round((n.start-m.start)/0.25));
      cells[n.string-1][k]=String(n.fret).padEnd(2,"-");
    }
    return cells.map(row=>row.join(""));
  });
  const out=[];
  let line=null;
  const flush=()=>{ if(line){ out.push(line.join("\n"),""); line=null; } };
  for(const bar of bars){
    if(line&&line[0].length+bar[0].length+1>width) flush();
    if(!line) line=names.map(n=>n.padEnd(pad)+"|");
    line=line.map((l,i)=>l+bar[i]+"|");
  }
  flush();
  const head=[`${tab.title||"Untitled"}${tab.composer?" — "+tab.composer:""}`,
    `Tuning: ${names.slice().reverse().join(" ")}${tab.capo?` · Capo ${tab.capo}`:""}`,""];
  return head.concat(out).join("\n").replace(/\n+$/,"\n");
}
