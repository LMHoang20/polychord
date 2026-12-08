/* ============================================================
   musicxml.js — reads MusicXML (.musicxml / .xml, and zipped .mxl)
   into a plain song model. No DOM, so it runs in tests too.

   Song model (times in quarter-note beats):
     { title, composer, partName,
       measures: [{ start, length, beats, beatType, number }],
       notes:    [{ start, dur, midi, string, fret, finger, voice }],
       tempos:   [{ beat, qpm }],
       tuning:   [midi of string 1 (highest), string 2, ...] or null,
       capo, octaveHint, warnings: [] }
   string/fret come from a TAB staff or <technical> marks; finger is the
   left-hand fingering (0 = open). octaveHint is true when the part looks
   like guitar music written an octave above how it sounds.
   ============================================================ */

/* ---------- A small XML reader ---------- */
// Elements, attributes and text: all MusicXML needs. Nodes are
// { name, attrs, children, text }.
export function parseXml(text){
  const root={name:"#document",attrs:{},children:[],text:""};
  const stack=[root];
  const n=text.length;
  let i=text.charCodeAt(0)===0xFEFF?1:0;
  const top=()=>stack[stack.length-1];
  while(i<n){
    const lt=text.indexOf("<",i);
    if(lt<0){ top().text+=decodeEntities(text.slice(i)); break; }
    if(lt>i) top().text+=decodeEntities(text.slice(i,lt));
    if(text.startsWith("<!--",lt)){
      const e=text.indexOf("-->",lt+4);
      if(e<0) throw new Error("The XML has an unclosed comment.");
      i=e+3; continue;
    }
    if(text.startsWith("<![CDATA[",lt)){
      const e=text.indexOf("]]>",lt+9);
      if(e<0) throw new Error("The XML has an unclosed CDATA section.");
      top().text+=text.slice(lt+9,e);
      i=e+3; continue;
    }
    if(text.startsWith("<?",lt)){
      const e=text.indexOf("?>",lt+2);
      i=e<0?n:e+2; continue;
    }
    if(text.startsWith("<!",lt)){
      // <!DOCTYPE ...>, possibly with quoted ids and an [internal subset]
      let j=lt+2, depth=0, quote=null;
      for(;j<n;j++){
        const c=text[j];
        if(quote){ if(c===quote) quote=null; }
        else if(c==='"'||c==="'") quote=c;
        else if(c==="[") depth++;
        else if(c==="]") depth--;
        else if(c===">"&&depth<=0) break;
      }
      i=j+1; continue;
    }
    // Find the end of the tag, skipping '>' inside quoted attribute values.
    let j=lt+1, quote=null;
    for(;j<n;j++){
      const c=text[j];
      if(quote){ if(c===quote) quote=null; }
      else if(c==='"'||c==="'") quote=c;
      else if(c===">") break;
    }
    if(j>=n) throw new Error("The XML ends in the middle of a tag.");
    const raw=text.slice(lt+1,j);
    i=j+1;
    if(raw[0]==="/"){
      const name=raw.slice(1).trim();
      const open=stack.pop();
      if(!open||open.name!==name) throw new Error(`The XML closes <${name}> but <${open?open.name:"?"}> is open.`);
      continue;
    }
    const selfClose=raw.endsWith("/");
    const body=selfClose?raw.slice(0,-1):raw;
    const name=(/^[^\s/>]+/.exec(body)||[""])[0];
    if(!name) throw new Error("The XML has an empty tag.");
    const attrs={};
    const re=/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m;
    const rest=body.slice(name.length);
    while((m=re.exec(rest))) attrs[m[1]]=decodeEntities(m[2]!==undefined?m[2]:m[3]);
    const node={name,attrs,children:[],text:""};
    top().children.push(node);
    if(!selfClose) stack.push(node);
  }
  if(stack.length>1) throw new Error(`The XML ends before <${top().name}> is closed.`);
  return root;
}

export function decodeEntities(s){
  if(s.indexOf("&")<0) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,(_,e)=>{
    if(e[0]==="#") return String.fromCodePoint(e[1]==="x"?parseInt(e.slice(2),16):parseInt(e.slice(1),10));
    return {amp:"&",lt:"<",gt:">",quot:'"',apos:"'"}[e];
  });
}

// Node helpers. path is "a/b/c".
export function xmlFirst(node,path){
  let cur=node;
  for(const part of path.split("/")){
    if(!cur) return null;
    cur=cur.children.find(c=>c.name===part)||null;
  }
  return cur;
}
export function xmlAll(node,name){ return node?node.children.filter(c=>c.name===name):[]; }
export function xmlText(node,path,dflt=""){
  const el=xmlFirst(node,path);
  return el?el.text.trim():dflt;
}
export function xmlNum(node,path,dflt=0){
  const t=xmlText(node,path,"");
  const v=parseFloat(t);
  return Number.isFinite(v)?v:dflt;
}

/* ---------- MusicXML → song ---------- */
export const STEP_PC={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
export const GUITAR_NAME=/guitar|gtr|guitarra|gitarre|guitare|chitarra|gitara/i;

export function pitchToMidi(step,alter,octave){
  return (octave+1)*12+STEP_PC[step]+Math.round(alter||0);
}

// Reads a whole MusicXML document. Returns { title, composer, parts },
// each part { id, name, guitar, song }.
export function readMusicXml(text){
  const doc=parseXml(text);
  let score=xmlFirst(doc,"score-partwise");
  if(!score){
    const timewise=xmlFirst(doc,"score-timewise");
    if(!timewise) throw new Error("This isn't a MusicXML score: there's no <score-partwise> or <score-timewise>.");
    score=timewiseToPartwise(timewise);
  }
  const title=xmlText(score,"work/work-title")||xmlText(score,"movement-title")||"Untitled";
  const composer=(xmlAll(xmlFirst(score,"identification"),"creator").find(c=>c.attrs.type==="composer")||{text:""}).text.trim();

  const info={};
  for(const sp of xmlAll(xmlFirst(score,"part-list"),"score-part")){
    const names=[xmlText(sp,"part-name"),xmlText(sp,"part-abbreviation"),
      ...xmlAll(sp,"score-instrument").map(si=>xmlText(si,"instrument-name"))];
    const programs=xmlAll(sp,"midi-instrument").map(mi=>xmlNum(mi,"midi-program",0));
    info[sp.attrs.id]={
      name:names[0]||sp.attrs.id,
      // General MIDI programs 25–32 are guitars
      guitar:names.some(s=>GUITAR_NAME.test(s))||programs.some(p=>p>=25&&p<=32),
    };
  }
  const parts=xmlAll(score,"part").map((p,idx)=>{
    const meta=info[p.attrs.id]||{name:`Part ${idx+1}`,guitar:false};
    const song=readPart(p);
    song.title=title; song.composer=composer; song.partName=meta.name;
    return {id:p.attrs.id,name:meta.name,guitar:meta.guitar||song.hasTab,song};
  });
  if(!parts.length) throw new Error("The score has no parts.");
  return {title,composer,parts};
}

// The part a guitarist most likely wants: a guitar part (with TAB if
// there is one), then any TAB part, else the first part that has notes.
export function defaultPartIndex(parts){
  const named=p=>GUITAR_NAME.test(p.name);
  let i=parts.findIndex(p=>named(p)&&p.song.hasTab&&p.song.notes.length);
  if(i<0) i=parts.findIndex(p=>named(p)&&p.song.notes.length);
  if(i<0) i=parts.findIndex(p=>p.song.hasTab&&p.song.notes.length);
  if(i<0) i=parts.findIndex(p=>p.guitar&&p.song.notes.length);
  if(i<0) i=parts.findIndex(p=>p.song.notes.length);
  return Math.max(0,i);
}

export function timewiseToPartwise(tw){
  const parts=new Map();
  for(const m of xmlAll(tw,"measure")){
    for(const p of xmlAll(m,"part")){
      if(!parts.has(p.attrs.id)) parts.set(p.attrs.id,{name:"part",attrs:{id:p.attrs.id},children:[],text:""});
      parts.get(p.attrs.id).children.push({name:"measure",attrs:m.attrs,children:p.children,text:""});
    }
  }
  return {name:"score-partwise",attrs:{},text:"",
    children:[...tw.children.filter(c=>c.name!=="measure"),...parts.values()]};
}

export function parseEndingNumbers(s){
  const out=[];
  for(const part of String(s||"").split(/[,\s]+/)){
    const r=/^(\d+)-(\d+)$/.exec(part);
    if(r) for(let k=+r[1];k<=+r[2];k++) out.push(k);
    else if(/^\d+$/.test(part)) out.push(+part);
  }
  return out.length?out:[1];
}

export function readPart(part){
  const warnings=[];
  let divisions=1, beats=4, beatType=4, transpose=0;
  const staves={};   // staff number -> {tab, tuning:{line:midi}, lines, capo, clefSign, clefOctave}
  const staff=k=>staves[k]||(staves[k]={tab:false,tuning:{},lines:6,capo:0,clefSign:"G",clefOctave:0});
  let graceSkipped=0;
  let ending=null;
  const measures=[];

  for(const [mi,m] of xmlAll(part,"measure").entries()){
    const meas={number:m.attrs.number||String(mi+1),notes:[],tempos:[],forward:false,backward:0,ending};
    let cursor=0, maxCursor=0, lastStart=0;
    for(const el of m.children){
      if(el.name==="attributes"){
        const d=xmlNum(el,"divisions",0);
        if(d>0) divisions=d;
        const time=xmlFirst(el,"time");
        if(time&&xmlFirst(time,"beats")){
          beats=xmlText(time,"beats").split("+").reduce((a,b)=>a+(parseFloat(b)||0),0)||4;
          beatType=xmlNum(time,"beat-type",4)||4;
        }
        const tr=xmlFirst(el,"transpose");
        if(tr) transpose=xmlNum(tr,"chromatic",0)+12*xmlNum(tr,"octave-change",0);
        for(const c of xmlAll(el,"clef")){
          const s=staff(+(c.attrs.number||1));
          s.clefSign=xmlText(c,"sign","G");
          s.clefOctave=xmlNum(c,"clef-octave-change",0);
          if(s.clefSign==="TAB") s.tab=true;
        }
        for(const sd of xmlAll(el,"staff-details")){
          const s=staff(+(sd.attrs.number||1));
          s.lines=xmlNum(sd,"staff-lines",s.lines)||s.lines;
          for(const st of xmlAll(sd,"staff-tuning")){
            s.tuning[+(st.attrs.line||1)]=pitchToMidi(xmlText(st,"tuning-step","E"),xmlNum(st,"tuning-alter",0),xmlNum(st,"tuning-octave",4));
          }
          if(xmlFirst(sd,"capo")) s.capo=xmlNum(sd,"capo",0);
        }
      }else if(el.name==="note"){
        const dur=xmlNum(el,"duration",0)/divisions;
        const chord=!!xmlFirst(el,"chord");
        if(xmlFirst(el,"grace")){ graceSkipped++; continue; }
        const start=chord?lastStart:cursor;
        if(!chord){ lastStart=cursor; cursor+=dur; maxCursor=Math.max(maxCursor,cursor); }
        if(xmlFirst(el,"rest")||xmlFirst(el,"cue")) continue;
        const p=xmlFirst(el,"pitch");
        if(!p) continue;   // unpitched (percussion)
        const tech=xmlFirst(el,"notations/technical");
        const ties=[...xmlAll(el,"tie"),...xmlAll(xmlFirst(el,"notations"),"tied")].map(t=>t.attrs.type);
        const fingerText=tech?xmlText(tech,"fingering",""):"";
        meas.notes.push({
          start,dur,
          midi:pitchToMidi(xmlText(p,"step","C"),xmlNum(p,"alter",0),xmlNum(p,"octave",4))+transpose,
          staff:xmlNum(el,"staff",1),
          voice:xmlText(el,"voice","1"),
          string:tech&&xmlFirst(tech,"string")?xmlNum(tech,"string",0)||null:null,
          fret:tech&&xmlFirst(tech,"fret")?xmlNum(tech,"fret",0):null,
          finger:/^[0-4]$/.test(fingerText)?+fingerText:null,
          pluck:tech?readPluck(xmlText(tech,"pluck","")):null,
          tieStart:ties.includes("start")||ties.includes("continue"),
          tieStop:ties.includes("stop")||ties.includes("continue"),
        });
      }else if(el.name==="backup"){
        cursor=Math.max(0,cursor-xmlNum(el,"duration",0)/divisions);
      }else if(el.name==="forward"){
        cursor+=xmlNum(el,"duration",0)/divisions;
        maxCursor=Math.max(maxCursor,cursor);
      }else if(el.name==="direction"||el.name==="sound"){
        const at=cursor+xmlNum(el,"offset",0)/divisions;
        const qpm=readTempo(el);
        if(qpm) meas.tempos.push({at,qpm});
      }else if(el.name==="barline"){
        const rep=xmlFirst(el,"repeat");
        if(rep&&rep.attrs.direction==="forward") meas.forward=true;
        if(rep&&rep.attrs.direction==="backward") meas.backward=Math.max(2,parseInt(rep.attrs.times,10)||2);
        const end=xmlFirst(el,"ending");
        if(end){
          const nums=parseEndingNumbers(end.attrs.number);
          if(end.attrs.type==="start"){ ending=nums; meas.ending=nums; }
          else{ meas.ending=meas.ending||nums; ending=null; }
        }
      }
    }
    const nominal=beats*4/beatType;
    const pickup=(m.attrs.implicit==="yes"||mi===0)&&maxCursor>0&&maxCursor<nominal-1e-6;
    meas.length=pickup?maxCursor:Math.max(nominal,maxCursor);
    meas.beats=beats; meas.beatType=beatType;
    measures.push(meas);
  }

  // A part written as notation + TAB staff has every note twice: keep the TAB.
  const tabStaff=Object.keys(staves).map(Number).find(k=>staves[k].tab&&measures.some(me=>me.notes.some(no=>no.staff===k)));
  const keep=tabStaff!=null?(no=>no.staff===tabStaff):(()=>true);
  const tuningStaff=tabStaff!=null?staves[tabStaff]:Object.values(staves).find(s=>Object.keys(s.tuning).length);
  let tuning=null;
  if(tuningStaff&&Object.keys(tuningStaff.tuning).length){
    // MusicXML counts staff lines from the bottom (lowest string = line 1).
    const lines=Math.max(tuningStaff.lines,...Object.keys(tuningStaff.tuning).map(Number));
    const t=[];
    for(let line=lines;line>=1;line--) if(tuningStaff.tuning[line]!=null) t.push(tuningStaff.tuning[line]);
    if(t.length>=4) tuning=t;
  }
  // Some files give the tuning an octave off from the notes' pitches; if the
  // TAB notes all disagree by the same whole octaves, trust the pitches.
  if(tuning&&tabStaff!=null){
    const capo=tuningStaff.capo||0;
    const diffs=[];
    for(const me of measures) for(const no of me.notes){
      if(no.staff===tabStaff&&no.string>=1&&no.string<=tuning.length&&no.fret!=null) diffs.push(no.midi-(tuning[no.string-1]+capo+no.fret));
    }
    const counts=new Map();
    diffs.forEach(d=>counts.set(d,(counts.get(d)||0)+1));
    let common=0, most=0;
    counts.forEach((k,d)=>{ if(k>most){ most=k; common=d; } });
    if(common!==0&&common%12===0&&most===diffs.length) tuning=tuning.map(m=>m+common);
  }
  const firstStaff=staves[1]||staff(1);
  const octaveHint=tabStaff==null&&transpose===0&&firstStaff.clefSign==="G"&&firstStaff.clefOctave===0;

  if(graceSkipped) warnings.push(`${graceSkipped} grace note${graceSkipped>1?"s were":" was"} left out.`);
  const song=unrollRepeats(measures,keep);
  return Object.assign(song,{tuning,capo:tuningStaff?tuningStaff.capo:0,octaveHint,hasTab:tabStaff!=null,warnings});
}

// Right-hand finger: p i m a (thumb, index, middle, ring), as written in <pluck>.
export function readPluck(text){
  const t=String(text||"").trim().toLowerCase();
  return /^[pima]$/.test(t)?t:null;
}

export function readTempo(el){
  const snd=el.name==="sound"?el:xmlFirst(el,"sound");
  if(snd&&parseFloat(snd.attrs.tempo)>0) return parseFloat(snd.attrs.tempo);
  const met=xmlFirst(el,"direction-type/metronome");
  if(met&&xmlFirst(met,"per-minute")){
    const per=parseFloat(xmlText(met,"per-minute"));
    const unit={whole:4,half:2,quarter:1,eighth:0.5,"16th":0.25}[xmlText(met,"beat-unit","quarter")]||1;
    const dotted=!!xmlFirst(met,"beat-unit-dot");
    if(per>0) return per*unit*(dotted?1.5:1);
  }
  return 0;
}

// Plays repeats and 1st/2nd endings in order, and joins tied notes.
export function unrollRepeats(measures,keep){
  const order=[];
  let i=0, repeatStart=0, pass=1;
  const limit=measures.length*8+16;
  while(i<measures.length&&order.length<limit){
    const m=measures[i];
    if(m.forward&&repeatStart!==i){ repeatStart=i; pass=1; }
    if(m.ending&&!m.ending.includes(pass)){ i++; continue; }   // not this time round
    order.push(i);
    if(m.backward){
      if(pass<m.backward){ pass++; i=repeatStart; continue; }
      pass=1; repeatStart=i+1;
    }else if(m.ending&&!(measures[i+1]&&measures[i+1].ending)){
      // The last ending is done: the next repeat starts fresh from here.
      pass=1; repeatStart=i+1;
    }
    i++;
  }

  const outMeasures=[], notes=[], tempos=[];
  const pending=new Map();   // midi -> note waiting for its tie to finish
  let t=0;
  for(const idx of order){
    const m=measures[idx];
    outMeasures.push({start:t,length:m.length,beats:m.beats,beatType:m.beatType,number:m.number});
    for(const tp of m.tempos){
      const last=tempos[tempos.length-1];
      if(!last||Math.abs(last.qpm-tp.qpm)>1e-6) tempos.push({beat:t+tp.at,qpm:tp.qpm});
    }
    const local=m.notes.filter(keep).slice().sort((a,b)=>a.start-b.start||b.midi-a.midi);
    for(const n of local){
      const start=t+n.start;
      const prev=n.tieStop&&pending.get(n.midi);
      if(prev&&Math.abs(prev.start+prev.dur-start)<1e-3){
        prev.dur=start+n.dur-prev.start;
        if(!n.tieStart) pending.delete(n.midi);
        continue;
      }
      const note={start,dur:n.dur,midi:n.midi,string:n.string,fret:n.fret,finger:n.finger,pluck:n.pluck,voice:n.voice};
      notes.push(note);
      if(n.tieStart) pending.set(n.midi,note); else pending.delete(n.midi);
    }
    t+=m.length;
  }
  tempos.sort((a,b)=>a.beat-b.beat);
  if(!tempos.length||tempos[0].beat>0) tempos.unshift({beat:0,qpm:tempos.length?tempos[0].qpm:90});
  notes.sort((a,b)=>a.start-b.start||b.midi-a.midi);
  return {measures:outMeasures,notes,tempos};
}

/* ---------- Files: .musicxml / .xml / .mxl ---------- */
export function decodeXmlBytes(bytes){
  if(bytes[0]===0xFF&&bytes[1]===0xFE) return new TextDecoder("utf-16le").decode(bytes);
  if(bytes[0]===0xFE&&bytes[1]===0xFF) return new TextDecoder("utf-16be").decode(bytes);
  return new TextDecoder("utf-8").decode(bytes);
}

export async function inflateRaw(data){
  if(typeof DecompressionStream!=="function") throw new Error("This browser can't open .mxl files. Export as uncompressed MusicXML instead.");
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Reads the entries of a zip file: name -> async () => Uint8Array.
export function readZip(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let eocd=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--){
    if(view.getUint32(p,true)===0x06054b50){ eocd=p; break; }
  }
  if(eocd<0) throw new Error("This .mxl file isn't a valid zip archive.");
  const count=view.getUint16(eocd+10,true);
  let p=view.getUint32(eocd+16,true);
  const entries={};
  for(let k=0;k<count;k++){
    if(view.getUint32(p,true)!==0x02014b50) throw new Error("This .mxl file's zip directory is damaged.");
    const method=view.getUint16(p+10,true);
    const size=view.getUint32(p+20,true);
    const nameLen=view.getUint16(p+28,true), extraLen=view.getUint16(p+30,true), commentLen=view.getUint16(p+32,true);
    const local=view.getUint32(p+42,true);
    const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nameLen));
    entries[name]=async()=>{
      const dataStart=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
      const data=bytes.subarray(dataStart,dataStart+size);
      if(method===0) return data;
      if(method===8) return inflateRaw(data);
      throw new Error(`This .mxl file uses an unsupported compression (method ${method}).`);
    };
    p+=46+nameLen+extraLen+commentLen;
  }
  return entries;
}

// Any MusicXML file's bytes -> its XML text. Zipped .mxl files are opened
// via META-INF/container.xml.
export async function musicXmlText(bytes){
  if(!(bytes[0]===0x50&&bytes[1]===0x4B&&bytes[2]===0x03&&bytes[3]===0x04)) return decodeXmlBytes(bytes);
  const zip=readZip(bytes);
  let path=null;
  if(zip["META-INF/container.xml"]){
    const container=parseXml(decodeXmlBytes(await zip["META-INF/container.xml"]()));
    const rf=xmlFirst(container,"container/rootfiles/rootfile");
    if(rf) path=rf.attrs["full-path"];
  }
  if(!path||!zip[path]) path=Object.keys(zip).find(n=>!n.startsWith("META-INF/")&&/\.(musicxml|xml)$/i.test(n));
  if(!path) throw new Error("This .mxl file has no MusicXML score inside.");
  return decodeXmlBytes(await zip[path]());
}
