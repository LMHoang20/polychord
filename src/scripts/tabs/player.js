/* ============================================================
   player.js — the Tab Player page: load MusicXML or text tab,
   turn it into tab, and play it on the animated guitar.
   The page calls init().
   ============================================================ */
import { readMusicXml, defaultPartIndex, musicXmlText } from "./musicxml.js";
import { TUNINGS, pitchName, sameTuning, tuningKey, makeTimeline, tabulate, parseTextTab, toTextTab } from "./tab.js";
import { TabView, GuitarView } from "./guitar.js";
import { audioCtx, activeVoices, getCtx, stopAllAudio, makeOutput, playVoice, setInstrument } from "../shared/audio.js";
import { $, pulse } from "../shared/dom.js";

export const EXAMPLES={
  etude:{file:"/assets/tabs/etude-e-minor.musicxml",kind:"xml"},
  ode:{file:"/assets/tabs/ode-to-joy.txt",kind:"text"},
};

export let score=null;        // readMusicXml() result, when the source is MusicXML
export let sourceSong=null;   // the song before tabbing
export let tab=null;          // tabulate() result, with seconds filled in
export let totalSec=0;
export let tabView=null, guitarView=null;

export const player={
  playing:false, pos:0, speed:1,
  anchors:[],          // [{ctx, sec}]: audio-clock time where song time sec plays
  timer:null, nextNote:0, nextClick:0, endAt:null, out:null,
  clicks:[],           // metronome [{sec, accent}]
};


/* ---------- Loading ---------- */
export function setStatus(msg,isError){
  const el=$("loadStatus");
  el.textContent=msg||"";
  el.className="tp-status"+(isError?" tp-error":"");
}

export function loadXmlText(text){
  score=readMusicXml(text);
  const sel=$("optPart");
  sel.innerHTML="";
  score.parts.forEach((p,i)=>{
    const o=document.createElement("option");
    o.value=i; o.textContent=`${p.name} (${p.song.notes.length} notes)`;
    sel.appendChild(o);
  });
  sel.value=defaultPartIndex(score.parts);
  $("partField").hidden=score.parts.length<2;
  $("textOpts").hidden=true;
  $("xmlOpts").hidden=false;
  useSong(score.parts[+sel.value].song,true);
}

export function loadTabText(text){
  score=null;
  $("partField").hidden=true;
  $("textOpts").hidden=false;
  $("xmlOpts").hidden=true;
  const [beats,beatType]=$("optTime").value.split("/").map(Number);
  useSong(parseTextTab(text,{beats,beatType,tempo:+$("optTempo").value||90}),true);
}

// Start over with a new song: pick up its tuning, capo and tempo.
export function useSong(song,fresh){
  sourceSong=song;
  if(fresh){
    pause();
    player.pos=0;
    setTuningSelect(song.tuning);
    $("optCapo").value=String(song.capo||0);
    if(score) $("optTempo").value=Math.round(song.tempos[0].qpm);
  }
  retab();
}

export function setTuningSelect(tuning){
  const sel=$("optTuning");
  const old=sel.querySelector('option[value="file"]');
  if(old) old.remove();
  const key=tuning?tuningKey(tuning):"standard";
  if(key){ sel.value=key; return; }
  const o=document.createElement("option");
  o.value="file";
  o.textContent="From file ("+tuning.slice().reverse().map(m=>pitchName(m,false)).join(" ")+")";
  o.dataset.notes=JSON.stringify(tuning);
  sel.appendChild(o);
  sel.value="file";
}

export function chosenTuning(){
  const sel=$("optTuning");
  if(sel.value==="file") return JSON.parse(sel.selectedOptions[0].dataset.notes);
  return TUNINGS[sel.value].notes;
}

// Re-run the fret search with the current settings and redraw.
export function retab(){
  if(!sourceSong) return;
  const wasPlaying=player.playing;
  const at=player.pos;
  pause();
  const octave=$("optOctave").value;
  tab=tabulate(sourceSong,{
    tuning:chosenTuning(),
    capo:+$("optCapo").value||0,
    octave:octave==="auto"?"auto":+octave,
    useFileFrets:$("optFileFrets").checked,
  });
  // Tempo: the box sets the first tempo; later changes keep their ratio.
  const first=tab.tempos[0].qpm;
  const want=+$("optTempo").value||first;
  const tempos=tab.tempos.map(t=>({beat:t.beat,qpm:t.qpm*want/first}));
  const tl=makeTimeline(tempos);
  tab.timeline=tl;
  for(const n of tab.notes){ n.startSec=tl.beatToSec(n.start); n.endSec=tl.beatToSec(n.start+n.dur); }
  for(const g of tab.groups){
    g.startSec=tl.beatToSec(g.start);
    const own=g.notes.map(i=>tab.notes[i]);
    const fretted=own.filter(n=>n.fret>0);
    g.pos=fretted.length?fretted[0].pos:null;
  }
  const last=tab.measures[tab.measures.length-1];
  totalSec=last?tl.beatToSec(last.start+last.length):0;
  player.clicks=metronomeClicks(tab,tl);

  $("songTitle").textContent=tab.title||"Untitled";
  const bits=[];
  if(tab.composer) bits.push(tab.composer);
  bits.push(`${tab.measures.length} bar${tab.measures.length===1?"":"s"}`);
  bits.push(`${tab.notes.length} notes`);
  bits.push(formatTime(totalSec));
  $("songMeta").textContent=bits.join(" · ");
  const w=$("warnings");
  w.innerHTML="";
  const msgs=tab.notes.length?tab.warnings:[...tab.warnings,"This part has no notes to play. Try another part."];
  for(const msg of msgs){
    const li=document.createElement("li");
    li.textContent=msg;
    w.appendChild(li);
  }
  $("player").classList.add("loaded");
  $("loopTo").max=$("loopFrom").max=tab.measures.length;
  if(!+$("loopTo").value||+$("loopTo").value>tab.measures.length) $("loopTo").value=tab.measures.length;
  if(+$("loopFrom").value>tab.measures.length) $("loopFrom").value=1;

  tabView.render(tab);
  guitarView.setTab(tab);
  updateLoop();
  player.pos=Math.min(at,totalSec);
  render();
  if(wasPlaying) play();
}

export function metronomeClicks(tb,tl){
  const out=[];
  for(const m of tb.measures){
    const compound=m.beatType===8&&m.beats%3===0&&m.beats>3;
    const unit=compound?1.5:4/m.beatType;
    for(let b=0,k=0;b<m.length-1e-6;b+=unit,k++) out.push({sec:tl.beatToSec(m.start+b),accent:k===0});
  }
  return out;
}

export async function loadFile(file){
  try{
    setStatus(`Opening ${file.name}…`);
    if(/\.(gp|gp3|gp4|gp5|gpx|gp7|ptb)$/i.test(file.name)){
      throw new Error("Guitar Pro files can't be opened directly. In Guitar Pro, TuxGuitar or MuseScore, use File → Export → MusicXML.");
    }
    const bytes=new Uint8Array(await file.arrayBuffer());
    const text=/\.txt$/i.test(file.name)?new TextDecoder().decode(bytes):await musicXmlText(bytes);
    if(/^\s*</.test(text)){ $("srcText").value=""; loadXmlText(text); }
    else{ $("srcText").value=text; loadTabText(text); }
    setStatus(`Loaded ${file.name}.`);
  }catch(err){
    console.error(err);
    setStatus(err.message||String(err),true);
  }
}

export function loadPasted(){
  const text=$("srcText").value;
  if(!text.trim()){ setStatus("Paste MusicXML or text tab into the box first.",true); return; }
  try{
    if(/^\s*</.test(text)) loadXmlText(text); else loadTabText(text);
    setStatus("Loaded.");
  }catch(err){
    console.error(err);
    setStatus(err.message||String(err),true);
  }
}

export async function loadExample(key){
  const ex=EXAMPLES[key];
  try{
    const r=await fetch(ex.file);
    if(!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    const text=await r.text();
    if(ex.kind==="xml"){ $("srcText").value=""; loadXmlText(text); }
    else{ $("srcText").value=text; $("optTempo").value=96; loadTabText(text); }
    setStatus("");
  }catch(err){
    setStatus(`Couldn't load the example (${err.message}). Serve the site over http, e.g. npm run dev.`,true);
  }
}

/* ---------- Playback ---------- */
export function loopRange(){
  if(!tab||!$("optLoop").checked) return null;
  const n=tab.measures.length;
  let a=Math.max(1,Math.min(n,+$("loopFrom").value||1));
  let b=Math.max(1,Math.min(n,+$("loopTo").value||n));
  if(b<a) [a,b]=[b,a];
  const ma=tab.measures[a-1], mb=tab.measures[b-1];
  return {bars:[a-1,b-1],from:tab.timeline.beatToSec(ma.start),to:tab.timeline.beatToSec(mb.start+mb.length)};
}

export function updateLoop(){
  const lr=loopRange();
  tabView.setLoop(lr?lr.bars:null);
  $("loopBars").classList.toggle("off",!lr);
}

// First item at or after sec in a list sorted by item[key].
export function firstIndexAt(list,sec,key="startSec"){
  let lo=0, hi=list.length;
  while(lo<hi){ const mid=(lo+hi)>>1; if(list[mid][key]<sec-1e-6) lo=mid+1; else hi=mid; }
  return lo;
}

export function play(){
  if(!tab||!tab.notes.length) return;
  const ctx=getCtx();
  player.out=makeOutput(ctx);
  const lr=loopRange();
  let start=player.pos;
  if(start>=totalSec-1e-3) start=0;
  if(lr&&(start<lr.from-1e-6||start>=lr.to-1e-3)) start=lr.from;
  player.playing=true;
  player.speed=+$("optSpeed").value||1;
  player.anchors=[{ctx:ctx.currentTime+0.08,sec:start}];
  player.nextNote=firstIndexAt(tab.notes,start);
  player.nextClick=firstIndexAt(player.clicks,start,"sec");
  player.endAt=null;
  clearInterval(player.timer);
  player.timer=setInterval(schedule,25);
  schedule();
  $("playBtn").textContent="⏸";
  $("playBtn").setAttribute("aria-label","Pause");
  requestAnimationFrame(frame);
}

export function pause(){
  if(!player.playing) return;
  player.pos=currentSec();
  player.playing=false;
  clearInterval(player.timer);
  stopAllAudio();
  $("playBtn").textContent="▶";
  $("playBtn").setAttribute("aria-label","Play");
  render();
}

export function togglePlay(){ if(player.playing) pause(); else play(); }

export function stopToStart(){
  pause();
  const lr=loopRange();
  player.pos=lr?lr.from:0;
  render();
}

export function seek(sec){
  const was=player.playing;
  pause();
  player.pos=Math.max(0,Math.min(totalSec,sec));
  render();
  if(was) play();
}

// Song seconds now, from the audio clock.
export function currentSec(){
  if(!player.playing||!audioCtx) return player.pos;
  const now=audioCtx.currentTime;
  let a=player.anchors[0];
  for(const x of player.anchors) if(x.ctx<=now) a=x;
  return Math.max(0,a.sec+Math.max(0,now-a.ctx)*player.speed);
}

export function schedule(){
  const ctx=getCtx();
  const horizon=ctx.currentTime+0.25;
  const metro=$("optMetro").checked;
  for(let guard=0;guard<8;guard++){
    const a=player.anchors[player.anchors.length-1];
    const lr=loopRange();
    const end=lr?lr.to:totalSec;
    const upTo=Math.min(end,a.sec+(horizon-a.ctx)*player.speed);
    const notes=tab.notes;
    while(player.nextNote<notes.length&&notes[player.nextNote].startSec<upTo-1e-6){
      const n=notes[player.nextNote++];
      if(n.startSec<a.sec-1e-6) continue;
      const when=a.ctx+(n.startSec-a.sec)/player.speed;
      const size=tab.groups[n.group]?tab.groups[n.group].notes.length:1;
      const dur=Math.max(0.12,Math.min(n.endSec,end)-n.startSec)/player.speed;
      playVoice(ctx,n.midi,Math.max(when,ctx.currentTime),dur,0.15/Math.sqrt(size),player.out);
    }
    const clicks=player.clicks;
    while(player.nextClick<clicks.length&&clicks[player.nextClick].sec<upTo-1e-6){
      const k=clicks[player.nextClick++];
      if(metro&&k.sec>=a.sec-1e-6) click(ctx,a.ctx+(k.sec-a.sec)/player.speed,k.accent);
    }
    if(upTo<end-1e-6) break;
    const tEnd=a.ctx+(end-a.sec)/player.speed;
    if(lr){
      if(player.anchors.length>4) player.anchors.splice(0,player.anchors.length-4);
      player.anchors.push({ctx:tEnd,sec:lr.from});
      player.nextNote=firstIndexAt(notes,lr.from);
      player.nextClick=firstIndexAt(clicks,lr.from,"sec");
      continue;
    }
    player.endAt=tEnd;
    break;
  }
}

export function click(ctx,when,accent){
  const osc=ctx.createOscillator(), gain=ctx.createGain();
  osc.frequency.value=accent?1760:1175;
  gain.gain.setValueAtTime(0.0001,when);
  gain.gain.exponentialRampToValueAtTime(accent?0.35:0.2,when+0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001,when+0.05);
  osc.connect(gain); gain.connect(player.out.master);
  osc.start(when); osc.stop(when+0.06);
  const voice={sources:[osc],gain};
  activeVoices.push(voice);
  osc.onended=()=>{ const i=activeVoices.indexOf(voice); if(i>=0) activeVoices.splice(i,1); };
}

export function frame(){
  if(!player.playing) return;
  if(player.endAt!=null&&audioCtx.currentTime>=player.endAt+0.05){
    pause();
    player.pos=0;
    render();
    return;
  }
  render();
  requestAnimationFrame(frame);
}

// Draw everything at the current position.
export function render(){
  if(!tab) return;
  const sec=currentSec();
  if(!player.playing) player.pos=sec;
  const beat=tab.timeline.secToBeat(sec);
  const on=[];
  tab.groups.forEach((g,i)=>{
    const end=Math.max(...g.notes.map(k=>tab.notes[k].endSec));
    if(g.startSec<=sec+1e-4&&end>sec) on.push(i);
  });
  tabView.update(beat,on);
  guitarView.draw(sec,player.speed,player.playing);
  settleUntil=performance.now()+1200;
  const M=tabView.measureAt(beat);
  const bar=M?tabView.measures.indexOf(M)+1:1;
  $("posLabel").textContent=`Bar ${bar}/${tab.measures.length} · ${formatTime(sec)} / ${formatTime(totalSec)}`;
  $("seekBar").value=totalSec?Math.round(sec/totalSec*1000):0;
}

// For a moment after a pause or a seek, keep drawing so the strings
// settle and the hands glide into place.
export let settleUntil=0;
export function idleLoop(){
  if(!player.playing&&tab&&performance.now()<settleUntil) guitarView.draw(player.pos,player.speed,false);
  requestAnimationFrame(idleLoop);
}

// Step to the previous/next note and let it sound.
export function step(dir){
  if(!tab||!tab.groups.length) return;
  pause();
  const sec=player.pos;
  let i;
  if(dir>0) i=tab.groups.findIndex(g=>g.startSec>sec+1e-4);
  else{ i=-1; tab.groups.forEach((g,k)=>{ if(g.startSec<sec-1e-4) i=k; }); }
  if(i<0) return;
  const g=tab.groups[i];
  player.pos=g.startSec;
  const ctx=getCtx(), out=makeOutput(ctx);
  g.notes.forEach(k=>playVoice(ctx,tab.notes[k].midi,ctx.currentTime+0.02,0.9,0.15/Math.sqrt(g.notes.length),out));
  render();
}

export function formatTime(s){
  s=Math.max(0,s);
  return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
}

export async function copyTab(e){
  if(!tab) return;
  const text=toTextTab(tab);
  try{
    await navigator.clipboard.writeText(text);
    setCopyLabel("✓ Copied");
  }catch(err){
    $("srcText").value=text;
    $("srcText").select();
    setCopyLabel("Text tab is in the box");
  }
  pulse(e);
}
export function setCopyLabel(t){
  const b=$("copyBtn");
  b.textContent=t;
  setTimeout(()=>{ b.textContent="Copy as text tab"; },1600);
}

/* ---------- Wiring ---------- */
export function init(){
  setInstrument("guitar");
  const tuningSel=$("optTuning");
  for(const [k,t] of Object.entries(TUNINGS)){
    const o=document.createElement("option");
    o.value=k; o.textContent=t.name;
    tuningSel.appendChild(o);
  }
  const capo=$("optCapo");
  for(let c=0;c<=9;c++){
    const o=document.createElement("option");
    o.value=c; o.textContent=c?`Capo ${c}`:"No capo";
    capo.appendChild(o);
  }
  tabView=new TabView($("tabView"),(beat,e)=>{
    if(e&&e.shiftKey&&tab){
      // Shift-click: loop this bar
      const i=tabView.measures.indexOf(tabView.measureAt(beat))+1;
      $("optLoop").checked=true; $("loopFrom").value=i; $("loopTo").value=i;
      updateLoop();
    }
    seek(tab.timeline.beatToSec(beat));
  });
  guitarView=new GuitarView($("guitar"));
  document.addEventListener("themechange",()=>{ guitarView.resize(); settleUntil=performance.now()+200; });

  $("srcFile").addEventListener("change",e=>{ const f=e.target.files[0]; if(f) loadFile(f); e.target.value=""; });
  const drop=$("dropZone");
  ["dragenter","dragover"].forEach(ev=>drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave","drop"].forEach(ev=>drop.addEventListener(ev,e=>{ e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop",e=>{ const f=e.dataTransfer.files[0]; if(f) loadFile(f); });
  $("loadTextBtn").addEventListener("click",loadPasted);
  document.querySelectorAll("[data-example]").forEach(b=>b.addEventListener("click",()=>loadExample(b.dataset.example)));

  $("optPart").addEventListener("change",e=>{ if(score) useSong(score.parts[+e.target.value].song,true); });
  ["optTuning","optCapo","optOctave","optFileFrets"].forEach(id=>$(id).addEventListener("change",retab));
  $("optTempo").addEventListener("change",()=>{
    if(score) retab();
    else if(sourceSong){ sourceSong.tempos=[{beat:0,qpm:+$("optTempo").value||90}]; retab(); }
  });
  $("optTime").addEventListener("change",()=>{ if(!score&&$("srcText").value.trim()) loadTabText($("srcText").value); });

  $("playBtn").addEventListener("click",togglePlay);
  $("stopBtn").addEventListener("click",stopToStart);
  $("prevBtn").addEventListener("click",()=>step(-1));
  $("nextBtn").addEventListener("click",()=>step(1));
  $("optSpeed").addEventListener("change",()=>{ if(player.playing){ pause(); play(); } else player.speed=+$("optSpeed").value||1; });
  ["optLoop","loopFrom","loopTo"].forEach(id=>$(id).addEventListener("change",()=>{
    updateLoop();
    if(player.playing){ pause(); play(); }
  }));
  $("optMetro").addEventListener("change",()=>{ if(player.playing){ pause(); play(); } });
  $("seekBar").addEventListener("input",e=>seek(+e.target.value/1000*totalSec));
  $("copyBtn").addEventListener("click",copyTab);

  document.addEventListener("keydown",e=>{
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.code==="Space"){ e.preventDefault(); togglePlay(); }
    else if(e.key==="ArrowRight"){ e.preventDefault(); step(1); }
    else if(e.key==="ArrowLeft"){ e.preventDefault(); step(-1); }
  });

  requestAnimationFrame(idleLoop);
  loadExample("etude");
}
