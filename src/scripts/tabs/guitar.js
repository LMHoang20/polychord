/* ============================================================
   guitar.js — draws the tab (SVG, with a moving playhead) and an
   animated guitar neck (canvas): fingers on the frets, the hand
   shifting position, strings vibrating, right-hand plucks.
   Depends on tab.js (pitchName). Times here are song seconds.
   ============================================================ */

import { pitchName } from "./tab.js";

export const SVG_NS="http://www.w3.org/2000/svg";
export const FINGER_COLORS=["#2dd4bf","#8b5cf6","#ec4899","#60a5fa","#f59e0b"];   // open, 1–4
// Colours for what's drawn on the page background rather than on the
// guitar itself, per site theme (see chrome.js).
export const PALETTES={
  dark:{ fret:"rgba(231,230,240,.85)", fretSoft:"rgba(160,159,184,.55)", name:"rgba(231,230,240,.7)", lit:"#5eead4",
         zone:"rgba(139,92,246,.13)", position:"rgba(196,181,253,.9)", skin:"244,206,176", skinMul:1, tipText:"rgba(255,255,255,.9)" },
  light:{ fret:"rgba(29,27,36,.8)", fretSoft:"rgba(107,103,121,.6)", name:"rgba(231,230,240,.7)", lit:"#5eead4",   // names sit on the dark headstock
          zone:"rgba(46,125,85,.11)", position:"rgba(35,103,63,.95)", skin:"196,132,92", skinMul:1.5, tipText:"rgba(255,255,255,.95)" },
};
export function palette(){
  return PALETTES[typeof document!=="undefined"&&document.documentElement.dataset.theme==="light"?"light":"dark"];
}
// Glow around ringing strings and played notes, except in the plain look (chrome.js).
function glow(c,color,blur){
  const plain=typeof document!=="undefined"&&document.documentElement.dataset.look==="plain";
  c.shadowColor=color; c.shadowBlur=plain?0:blur;
}

export const ROMAN=["","I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI","XVII","XVIII","XIX"];

export function svgEl(tag,attrs,parent){
  const el=document.createElementNS(SVG_NS,tag);
  for(const k in attrs) el.setAttribute(k,attrs[k]);
  if(parent) parent.appendChild(el);
  return el;
}

/* ============================================================
   Tab view
   ============================================================ */
export class TabView{
  constructor(container,onSeek){
    this.box=container;
    this.onSeek=onSeek;
    this.tab=null;
    this.loop=null;
    this.active=[];
    this.lastRow=-1;
    let timer=null;
    window.addEventListener("resize",()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{ if(this.tab&&this.box.clientWidth!==this.width) this.render(this.tab); },150);
    });
  }

  render(tab){
    this.tab=tab;
    this.width=this.box.clientWidth||900;
    this.box.innerHTML="";
    const n=tab.tuning.length;
    const GAP=13, TOP=30, BELOW=34, ROWGAP=16, LEFT=30;
    this.geo={GAP,TOP,n};
    const staffH=(n-1)*GAP;
    const rowH=TOP+staffH+BELOW+ROWGAP;

    // Horizontal spacing: the closest notes get ~26px.
    let minGap=1;
    tab.groups.forEach((g,i)=>{
      if(i>0){ const d=g.start-tab.groups[i-1].start; if(d>1e-6) minGap=Math.min(minGap,d); }
    });
    const pxPerBeat=Math.min(140,Math.max(44,26/minGap));
    const avail=this.width-LEFT-12;

    // Lay measures into rows.
    const rows=[];
    let row=null, prevSig="";
    tab.measures.forEach((m,i)=>{
      const sig=m.beats+"/"+m.beatType;
      const showSig=sig!==prevSig;
      prevSig=sig;
      const padL=14+(showSig?26:0);
      let w=padL+m.length*pxPerBeat+10;
      if(w>avail) w=avail;
      if(!row||row.w+w>avail){ row={measures:[],w:0}; rows.push(row); }
      row.measures.push({i,m,w,padL,showSig});
      row.w+=w;
    });
    // Stretch each row to the full width (except a short last row).
    this.measures=[];
    rows.forEach((r,ri)=>{
      const stretch=ri<rows.length-1||r.w>avail*0.7?avail/r.w:1;
      let x=LEFT;
      const y=ri*rowH;
      for(const it of r.measures){
        const w=it.w*stretch;
        const inner=w-it.padL-10*stretch;
        this.measures[it.i]={x,w,y,row:ri,padL:it.padL,scale:inner/it.m.length,start:it.m.start,length:it.m.length,showSig:it.showSig,m:it.m};
        x+=w;
      }
      r.x1=x;
    });
    this.rows=rows;
    this.rowH=rowH;
    const H=rows.length*rowH+4;
    const svg=svgEl("svg",{width:this.width,height:H,viewBox:`0 0 ${this.width} ${H}`,class:"tab-svg"},this.box);
    this.svg=svg;
    const lineY=(ri,s)=>ri*rowH+TOP+(s-1)*GAP;
    const names=tab.tuning.map(m=>pitchName(m,false));
    if(names.length>1&&names[0]===names[n-1]) names[0]=names[0].toLowerCase();

    this.loopRect=svgEl("g",{class:"tab-loop"},svg);
    // Staff lines, names, bar lines
    rows.forEach((r,ri)=>{
      for(let s=1;s<=n;s++){
        svgEl("line",{x1:LEFT,x2:r.x1,y1:lineY(ri,s),y2:lineY(ri,s),class:"tab-line"},svg);
        const t=svgEl("text",{x:LEFT-10,y:lineY(ri,s)+4,class:"tab-name"},svg);
        t.textContent=names[s-1];
      }
    });
    this.measures.forEach((M,i)=>{
      const top=lineY(M.row,1), bot=lineY(M.row,n);
      svgEl("line",{x1:M.x,x2:M.x,y1:top,y2:bot,class:"tab-bar"},svg);
      const num=svgEl("text",{x:M.x+3,y:top-9,class:"tab-num"},svg);
      num.textContent=i+1;
      if(M.showSig){
        const mid=(top+bot)/2;
        const a=svgEl("text",{x:M.x+18,y:mid-2,class:"tab-sig"},svg); a.textContent=M.m.beats;
        const b=svgEl("text",{x:M.x+18,y:mid+16,class:"tab-sig"},svg); b.textContent=M.m.beatType;
      }
      const last=i===this.measures.length-1||this.measures[i+1].row!==M.row;
      if(last) svgEl("line",{x1:M.x+M.w,x2:M.x+M.w,y1:top,y2:bot,class:i===this.measures.length-1?"tab-bar tab-end":"tab-bar"},svg);
    });

    // Notes
    this.groupEls=tab.groups.map(()=>[]);
    this.groupX=[];
    tab.groups.forEach((g,gi)=>{
      const M=this.measureAt(g.start);
      if(!M) return;
      const x=this.xAt(M,g.start);
      this.groupX[gi]={x,row:M.row};
      for(const ni of g.notes){
        const nt=tab.notes[ni];
        const y=lineY(M.row,nt.string);
        const label=String(nt.fret);
        const w=label.length*7+5;
        const el=svgEl("g",{class:"tn","data-group":gi},svg);
        svgEl("rect",{x:x-w/2,y:y-7,width:w,height:14,rx:4,class:"tn-bg"},el);
        const t=svgEl("text",{x,y:y+4.5,class:"tn-txt"},el);
        t.textContent=label;
        this.groupEls[gi].push(el);
      }
    });
    this.drawRhythm(svg,lineY);

    this.playhead=svgEl("rect",{x:0,y:0,width:2,height:staffH+16,rx:1,class:"tab-playhead"},svg);
    svg.addEventListener("click",e=>this.click(e));
    this.active=[];
    this.lastRow=-1;
    this.setLoop(this.loop);
  }

  // Stems and beams under the staff: each group lasts until the next one.
  drawRhythm(svg,lineY){
    const tab=this.tab, n=this.geo.n;
    const durs=tab.groups.map((g,i)=>{
      const M=this.measureAt(g.start);
      const end=M?M.start+M.length:g.start+1;
      const next=i+1<tab.groups.length?Math.min(tab.groups[i+1].start,end):end;
      return Math.max(0.125,next-g.start);
    });
    const kind=d=>{
      for(const [len,flags] of [[4,-2],[2,-1],[1,0],[0.5,1],[0.25,2],[0.125,3]]){
        if(d>=len*1.5-1e-6&&len<4) return {flags,dot:true,len};
        if(d>=len-1e-6) return {flags,dot:false,len};
      }
      return {flags:3,dot:false,len:0.125};
    };
    let beam=[];
    const flush=()=>{
      if(beam.length===1){
        const b=beam[0];
        for(let k=0;k<b.k.flags;k++) svgEl("path",{d:`M${b.x} ${b.y2-k*5} q 7 -3 8 -9`,class:"tab-stem"},svg);
      }else if(beam.length>1){
        const y=beam[0].y2;
        svgEl("line",{x1:beam[0].x,x2:beam[beam.length-1].x,y1:y,y2:y,class:"tab-beam"},svg);
        for(let k=1;k<3;k++){
          for(let j=0;j<beam.length;j++){
            if(beam[j].k.flags<=k) continue;
            const nb=beam[j+1]&&beam[j+1].k.flags>k?beam[j+1]:null;
            if(nb) svgEl("line",{x1:beam[j].x,x2:nb.x,y1:y-k*4,y2:y-k*4,class:"tab-beam"},svg);
            else if(!(beam[j-1]&&beam[j-1].k.flags>k)){
              const dir=j>0?-1:1;
              svgEl("line",{x1:beam[j].x,x2:beam[j].x+dir*6,y1:y-k*4,y2:y-k*4,class:"tab-beam"},svg);
            }
          }
        }
      }
      beam=[];
    };
    let beatKey=null;
    tab.groups.forEach((g,i)=>{
      const p=this.groupX[i];
      if(!p) return;
      const M=this.measureAt(g.start);
      const k=kind(durs[i]);
      const y1=lineY(p.row,n)+9, y2=y1+(k.flags<=-1?11:20);
      const unit=M.m.beatType===8&&M.m.beats%3===0?1.5:1;
      const key=M.row+":"+Math.floor((g.start-M.start)/unit+1e-6)+":"+M.start;
      if(key!==beatKey||k.flags<1) flush();
      beatKey=key;
      if(k.flags>-2) svgEl("line",{x1:p.x,x2:p.x,y1,y2,class:"tab-stem"},svg);
      if(k.dot) svgEl("circle",{cx:p.x+5,cy:y2-2,r:1.6,class:"tab-dot"},svg);
      if(k.flags>=1) beam.push({x:p.x,y2,k});
    });
    flush();
  }

  measureAt(beat){
    const ms=this.measures;
    if(!ms||!ms.length) return null;
    let lo=0, hi=ms.length-1;
    while(lo<hi){
      const mid=(lo+hi+1)>>1;
      if(ms[mid].start<=beat+1e-6) lo=mid; else hi=mid-1;
    }
    return ms[lo];
  }

  xAt(M,beat){ return M.x+M.padL+(beat-M.start)*M.scale; }

  click(e){
    const r=this.svg.getBoundingClientRect();
    const x=e.clientX-r.left, y=e.clientY-r.top;
    const row=Math.floor(y/this.rowH);
    const M=this.measures.find(m=>m.row===row&&x>=m.x&&x<m.x+m.w);
    if(!M) return;
    const beat=M.start+Math.max(0,(x-M.x-M.padL)/M.scale);
    // Snap to the nearest note in that bar, or the bar's start.
    let best=M.start, bd=Math.abs(beat-M.start);
    for(const g of this.tab.groups){
      if(g.start<M.start-1e-6||g.start>=M.start+M.length) continue;
      const d=Math.abs(g.start-beat);
      if(d<bd){ bd=d; best=g.start; }
    }
    this.onSeek(best,e);
  }

  // beat: playhead position; groups: indexes of groups sounding now.
  update(beat,groups){
    if(!this.tab||!this.measures.length) return;
    const M=this.measureAt(beat);
    const x=Math.min(M.x+M.w-2,this.xAt(M,Math.min(beat,M.start+M.length)));
    this.playhead.setAttribute("x",x-1);
    this.playhead.setAttribute("y",M.y+this.geo.TOP-8);
    const key=groups.join(",");
    if(key!==this.activeKey){
      this.active.forEach(gi=>(this.groupEls[gi]||[]).forEach(el=>el.classList.remove("on")));
      groups.forEach(gi=>(this.groupEls[gi]||[]).forEach(el=>el.classList.add("on")));
      this.active=groups;
      this.activeKey=key;
    }
    if(M.row!==this.lastRow){
      this.lastRow=M.row;
      const top=M.y, bottom=M.y+this.rowH;
      const box=this.box;
      if(top<box.scrollTop||bottom>box.scrollTop+box.clientHeight){
        box.scrollTo({top:Math.max(0,top-8),behavior:"smooth"});
      }
    }
  }

  // Shade bars [from, to] (0-based measure indexes), or clear with null.
  setLoop(loop){
    this.loop=loop;
    if(!this.loopRect) return;
    this.loopRect.innerHTML="";
    if(!loop||!this.measures) return;
    const {GAP,TOP,n}=this.geo;
    for(let i=loop[0];i<=loop[1]&&i<this.measures.length;i++){
      const M=this.measures[i];
      svgEl("rect",{x:M.x,y:M.y+TOP-14,width:M.w,height:(n-1)*GAP+28,class:"tab-loop-bar"},this.loopRect);
    }
  }
}

/* ============================================================
   Guitar neck
   ============================================================ */
export class GuitarView{
  constructor(canvas){
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");
    this.tab=null;
    this.tips=null;      // animated fingertip positions, left hand 1–4
    this.rh=null;        // right hand p i m a
    this.handPos=1;
    this.lastFrame=0;
    window.addEventListener("resize",()=>{ this.resize(); });
    this.resize();
  }

  setTab(tab){
    this.tab=tab;
    this.tips=null; this.rh=null;
    this.resize();
  }

  resize(){
    const wrap=this.canvas.parentElement;
    const W=Math.max(680,wrap?wrap.clientWidth:900), H=260;
    const dpr=window.devicePixelRatio||1;
    this.W=W; this.H=H;
    this.canvas.width=W*dpr; this.canvas.height=H*dpr;
    this.canvas.style.width=W+"px"; this.canvas.style.height=H+"px";
    this.ctx.setTransform(dpr,0,0,dpr,0,0);
    const n=this.tab?this.tab.tuning.length:6;
    this.n=n;
    this.xNut=58;
    this.L=W-this.xNut-26;
    this.yc=150;
    this.s0=n>6?14:n<5?22:17;
    this.s1=n>6?18:n<5?28:22;
    this.lastFret=19;
    this.drawStatic();
  }

  fx(f){ return this.xNut+this.L*(1-Math.pow(2,-f/12)); }
  // Where a finger presses: just behind fret f.
  dotX(f){ return f<=0?this.xNut-15:this.fx(f-1)+(this.fx(f)-this.fx(f-1))*0.62; }
  sy(s,x){
    const u=(x-this.xNut)/this.L;
    const sp=this.s0+(this.s1-this.s0)*Math.max(0,Math.min(1,u));
    return this.yc+(s-(this.n+1)/2)*sp;
  }
  edge(x,side){ return this.sy(side<0?1:this.n,x)+side*9; }

  drawStatic(){
    const W=this.W, H=this.H;
    const off=this.bg||(this.bg=document.createElement("canvas"));
    const dpr=window.devicePixelRatio||1;
    off.width=W*dpr; off.height=H*dpr;
    const c=off.getContext("2d");
    c.setTransform(dpr,0,0,dpr,0,0);
    c.clearRect(0,0,W,H);
    const fx=f=>this.fx(f);
    const xb=fx(12)+44;           // where the body starts
    const xHole=this.xNut+this.L*0.79, rHole=Math.min(this.L*0.062,74);
    const xBridge=this.xNut+this.L;
    this.xPluck=this.xNut+this.L*0.885;

    // Body
    c.save();
    const body=new Path2D();
    body.moveTo(xb,-60);
    body.bezierCurveTo(xb-70,H*0.25,xb-70,H*0.75,xb,H+60);
    body.lineTo(W+80,H+60); body.lineTo(W+80,-60); body.closePath();
    const top=c.createLinearGradient(0,0,0,H);
    top.addColorStop(0,"#caa36b"); top.addColorStop(0.5,"#dcb983"); top.addColorStop(1,"#b98f56");
    c.fillStyle=top; c.fill(body);
    c.clip(body);
    c.globalAlpha=0.08; c.strokeStyle="#5b3b18";
    for(let y=4;y<H;y+=7){ c.beginPath(); c.moveTo(xb-80,y); c.lineTo(W,y+Math.sin(y)*2); c.stroke(); }
    c.globalAlpha=1;
    c.restore();
    c.lineWidth=5; c.strokeStyle="#3a2412"; c.stroke(body);
    // Rosette and soundhole
    for(const [r,col] of [[rHole+16,"#5a3a1c"],[rHole+12,"#e6cf9f"],[rHole+9,"#2f6f5e"],[rHole+6,"#e6cf9f"],[rHole+3,"#5a3a1c"]]){
      c.beginPath(); c.arc(xHole,this.yc,r,0,Math.PI*2); c.fillStyle=col; c.fill();
    }
    const hole=c.createRadialGradient(xHole,this.yc,rHole*0.2,xHole,this.yc,rHole);
    hole.addColorStop(0,"#1a120b"); hole.addColorStop(1,"#070403");
    c.beginPath(); c.arc(xHole,this.yc,rHole,0,Math.PI*2); c.fillStyle=hole; c.fill();
    // Bridge and saddle
    const bt=this.edge(xBridge,-1)-14, bb=this.edge(xBridge,1)+14;
    c.fillStyle="#2a170c"; roundRect(c,xBridge-8,bt,30,bb-bt,6); c.fill();
    c.fillStyle="#efe6d2"; c.fillRect(xBridge-2,bt+8,3,bb-bt-16);

    // Neck behind the fretboard, headstock and nut
    const nt=this.edge(this.xNut,-1)-3, nb=this.edge(this.xNut,1)+3;
    const neck=c.createLinearGradient(0,nt,0,nb);
    neck.addColorStop(0,"#4a2c17"); neck.addColorStop(1,"#2c180b");
    c.fillStyle=neck;
    c.beginPath(); c.moveTo(0,nt-6); c.lineTo(xb,this.edge(xb,-1)-3); c.lineTo(xb,this.edge(xb,1)+3); c.lineTo(0,nb+6); c.closePath(); c.fill();
    c.fillStyle="#1d0f07"; roundRect(c,-12,nt-16,this.xNut-2,nb-nt+32,12); c.fill();

    // Fretboard
    const xEnd=fx(this.lastFret)+16;
    const fb=c.createLinearGradient(0,nt,0,nb);
    fb.addColorStop(0,"#3a2417"); fb.addColorStop(0.5,"#2b1a10"); fb.addColorStop(1,"#22140c");
    c.fillStyle=fb;
    c.beginPath();
    c.moveTo(this.xNut,this.edge(this.xNut,-1)); c.lineTo(xEnd,this.edge(xEnd,-1));
    c.lineTo(xEnd,this.edge(xEnd,1)); c.lineTo(this.xNut,this.edge(this.xNut,1)); c.closePath(); c.fill();
    // Position markers
    c.fillStyle="rgba(235,225,205,.28)";
    for(const f of [3,5,7,9,12,15,17,19]){
      const x=(fx(f-1)+fx(f))/2;
      const ys=f===12?[this.sy(2,x)+(this.sy(3,x)-this.sy(2,x))/2,this.sy(this.n-2,x)+(this.sy(this.n-1,x)-this.sy(this.n-2,x))/2]:[this.yc];
      for(const y of ys){ c.beginPath(); c.arc(x,y,4,0,Math.PI*2); c.fill(); }
    }
    // Frets
    for(let f=1;f<=this.lastFret;f++){
      const x=fx(f);
      c.strokeStyle="#9a9aa6"; c.lineWidth=2.4;
      c.beginPath(); c.moveTo(x,this.edge(x,-1)); c.lineTo(x,this.edge(x,1)); c.stroke();
      c.strokeStyle="rgba(255,255,255,.55)"; c.lineWidth=0.8;
      c.beginPath(); c.moveTo(x-0.6,this.edge(x,-1)); c.lineTo(x-0.6,this.edge(x,1)); c.stroke();
    }
    // Nut
    c.fillStyle="#efe6d2";
    c.fillRect(this.xNut-5,this.edge(this.xNut,-1)-1,5,this.edge(this.xNut,1)-this.edge(this.xNut,-1)+2);
    // Fret numbers
    const pal=palette();
    c.font="600 11px 'Space Grotesk',system-ui,sans-serif";
    c.textAlign="center";
    for(let f=1;f<=this.lastFret;f++){
      const x=(fx(f-1)+fx(f))/2;
      const onBody=x>xb-58;
      const strong=[3,5,7,9,12,15,17,19].includes(f);
      c.fillStyle=onBody?(strong?"rgba(58,36,18,.9)":"rgba(58,36,18,.5)"):(strong?pal.fret:pal.fretSoft);
      c.fillText(String(f),x,this.edge(x,1)+22);
    }
  }

  // t: song seconds now; speed: playback speed (vibrations run in real time).
  draw(t,speed,playing){
    const c=this.ctx, W=this.W, H=this.H, pal=palette();
    const now=performance.now();
    const dt=Math.min(0.1,(now-(this.lastFrame||now))/1000);
    this.lastFrame=now;
    c.clearRect(0,0,W,H);
    if(this.bg) c.drawImage(this.bg,0,0,W,H);
    const tab=this.tab;
    if(!tab) return;
    const capo=tab.capo||0;
    const n=this.n;
    const xBridge=this.xNut+this.L;
    const real=s=>s/(speed||1);

    // What's sounding, and what's next.
    const sounding=[], upcoming=[];
    let nextStart=Infinity;
    for(const nt of tab.notes){
      if(nt.startSec<=t+1e-4&&nt.endSec>t) sounding.push(nt);
      else if(nt.startSec>t+1e-4&&nt.startSec<nextStart) nextStart=nt.startSec;
    }
    if(nextStart<Infinity&&real(nextStart-t)<0.6) for(const nt of tab.notes) if(Math.abs(nt.startSec-nextStart)<1e-6) upcoming.push(nt);
    // Strings ringing (notes recently stopped still fade out)
    const ring={};
    for(const nt of tab.notes){
      if(nt.startSec>t+1e-4||t-nt.endSec>0.3*(speed||1)) continue;
      const cur=ring[nt.string];
      if(!cur||nt.startSec>cur.startSec) ring[nt.string]=nt;
    }

    // Hand position: the group now, sliding toward the next one.
    const groups=tab.groups;
    let gi=-1;
    for(let k=0;k<groups.length;k++){ if(groups[k].startSec<=t+1e-4) gi=k; else break; }
    let pos=null;
    for(let k=gi;k>=0;k--){ if(groups[k].pos){ pos=groups[k].pos; break; } }
    if(pos==null){ const f=groups.find(g=>g.pos); pos=f?f.pos:1; }
    const ng=groups.slice(gi+1).find(g=>g.pos);
    if(ng&&ng.pos!==pos){
      const lead=Math.min(0.25*(speed||1),(ng.startSec-(gi>=0?groups[gi].startSec:0))*0.5);
      const u=1-(ng.startSec-t)/lead;
      if(u>0) pos=pos+(ng.pos-pos)*easeInOut(Math.min(1,u));
    }
    this.handPos=pos;

    // Hand zone and position numeral
    const zx0=this.fx(capo+pos-1)+2, zx1=this.fx(Math.min(this.lastFret,capo+pos+3))-2;
    c.fillStyle=pal.zone;
    c.beginPath();
    c.moveTo(zx0,this.edge(zx0,-1)); c.lineTo(zx1,this.edge(zx1,-1)); c.lineTo(zx1,this.edge(zx1,1)); c.lineTo(zx0,this.edge(zx0,1)); c.closePath(); c.fill();
    c.font="700 12px 'Space Grotesk',system-ui,sans-serif"; c.textAlign="left";
    c.fillStyle=pal.position;
    const ri=Math.round(pos+capo);
    c.fillText(`Position ${ROMAN[ri]||ri}`,zx0,this.edge(zx0,1)+38);

    // Capo
    if(capo>0){
      const x=this.fx(capo)-7;
      c.fillStyle="#15151c"; roundRect(c,x-6,this.edge(x,-1)-6,12,this.edge(x,1)-this.edge(x,-1)+12,5); c.fill();
      c.fillStyle="#2a2a35"; roundRect(c,x-3,this.edge(x,-1)-4,6,this.edge(x,1)-this.edge(x,-1)+8,3); c.fill();
    }

    // Strings
    const wound=s=>n<=4?true:s>Math.ceil(n/2);
    for(let s=1;s<=n;s++){
      const w=0.9+(s-1)*(n>6?0.32:0.38);
      const nt=ring[s];
      const stopF=nt?capo+nt.fret:capo;
      const x0=this.xNut, xs=stopF>0?this.fx(stopF):this.xNut;
      c.lineCap="round";
      c.strokeStyle=wound(s)?"#cbb98f":"rgba(250,246,236,.92)";
      c.lineWidth=w;
      c.beginPath(); c.moveTo(x0,this.sy(s,x0)); c.lineTo(xs,this.sy(s,xs)); c.stroke();
      let amp=0, phase=0;
      if(nt){
        const age=real(t-nt.startSec);
        let env=Math.exp(-age/0.55);
        if(t>nt.endSec) env*=Math.exp(-real(t-nt.endSec)/0.07);
        amp=(1.6+0.35*s)*env*(playing?1:0.25);
        phase=age*2*Math.PI*(21+s*2.3);
      }
      if(amp>0.05){
        c.save();
        glow(c,"rgba(45,212,191,.9)",10*Math.min(1,amp/2));
        c.strokeStyle=wound(s)?"#e8ddb9":"#ffffff";
        c.beginPath();
        const steps=28;
        for(let k=0;k<=steps;k++){
          const u=k/steps, x=xs+(xBridge-xs)*u;
          const y=this.sy(s,x)+amp*Math.sin(Math.PI*u)*Math.sin(phase);
          if(k) c.lineTo(x,y); else c.moveTo(x,y);
        }
        c.stroke();
        c.restore();
      }else{
        c.beginPath(); c.moveTo(xs,this.sy(s,xs)); c.lineTo(xBridge,this.sy(s,xBridge)); c.stroke();
      }
    }

    // String names at the headstock, lit while they ring
    c.font="700 12px 'Space Grotesk',system-ui,sans-serif"; c.textAlign="center";
    for(let s=1;s<=n;s++){
      const y=this.sy(s,this.xNut);
      const lit=!!ring[s]&&t-ring[s].startSec<ring[s].endSec-ring[s].startSec+0.05;
      c.fillStyle=lit?pal.lit:pal.name;
      c.fillText(pitchName(tab.tuning[s-1]+capo,false),20,y+4);
    }

    // Left hand: fingertips glide to their notes; idle ones hover in position.
    const target=[null,null,null,null,null];
    for(const nt of sounding){ if(nt.fret>0&&nt.finger>=1) target[nt.finger]={x:this.dotX(capo+nt.fret),y:this.sy(nt.string,this.dotX(capo+nt.fret)),down:true}; }
    for(const nt of upcoming){
      if(nt.fret>0&&nt.finger>=1&&!target[nt.finger]){
        const x=this.dotX(capo+nt.fret);
        target[nt.finger]={x,y:this.sy(nt.string,x),down:false};
      }
    }
    const topEdge=x=>this.edge(x,-1);
    for(let f=1;f<=4;f++){
      if(!target[f]){
        const x=this.dotX(capo+Math.round(pos)+f-1);
        target[f]={x,y:topEdge(x)-12-(f===4?2:0),down:false};
      }
    }
    if(!this.tips) this.tips=target.map(p=>p&&{x:p.x,y:p.y});
    const k=1-Math.exp(-dt*(playing?20:30));
    for(let f=1;f<=4;f++){
      this.tips[f].x+=(target[f].x-this.tips[f].x)*k;
      this.tips[f].y+=(target[f].y-this.tips[f].y)*k;
    }
    // The hand: a soft palm above the neck, fingers reaching down to the tips.
    const kx=f=>this.dotX(capo+pos+f-1)+(f-2.5)*6;
    const ky=this.edge(this.dotX(capo+pos+1),-1)-56;
    const px=(kx(1)+kx(4))/2;
    c.save();
    const palm=c.createRadialGradient(px,ky-34,8,px,ky-34,100);
    palm.addColorStop(0,`rgba(${pal.skin},${.17*pal.skinMul})`); palm.addColorStop(1,`rgba(${pal.skin},0)`);
    c.fillStyle=palm;
    c.beginPath(); c.ellipse(px,ky-28,105,62,0,0,Math.PI*2); c.fill();
    c.lineCap="round";
    for(let f=1;f<=4;f++){
      const tip=this.tips[f];
      const g=c.createLinearGradient(kx(f),ky,tip.x,tip.y);
      g.addColorStop(0,`rgba(${pal.skin},${.10*pal.skinMul})`); g.addColorStop(1,`rgba(${pal.skin},${Math.min(1,.42*pal.skinMul)})`);
      c.strokeStyle=g; c.lineWidth=f===4?9:11;
      c.beginPath(); c.moveTo(kx(f),ky);
      c.quadraticCurveTo(kx(f)+(tip.x-kx(f))*0.5,ky+(tip.y-ky)*0.2-6,tip.x,tip.y-4);
      c.stroke();
      if(!target[f].down){
        // Fingertip waiting above the strings
        c.fillStyle=hexA(FINGER_COLORS[f],0.55);
        c.beginPath(); c.arc(tip.x,tip.y-4,6.5,0,Math.PI*2); c.fill();
        c.fillStyle=pal.tipText;
        c.font="700 9px 'Space Grotesk',system-ui,sans-serif"; c.textAlign="center";
        c.fillText(String(f),tip.x,tip.y-0.8);
      }
    }
    c.restore();

    // Ghosts of the next notes
    for(const nt of upcoming){
      const u=1-Math.min(1,real(nt.startSec-t)/0.6);
      const x=this.dotX(capo+nt.fret), y=this.sy(nt.string,x);
      c.lineWidth=2;
      c.strokeStyle=hexA(FINGER_COLORS[nt.fret>0?nt.finger:0],0.25+0.55*u);
      c.beginPath(); c.arc(x,y,9,0,Math.PI*2); c.stroke();
    }
    // Pressed notes
    for(const nt of sounding){
      const x=this.dotX(capo+nt.fret), y=this.sy(nt.string,x);
      const age=real(t-nt.startSec);
      const pop=1+0.35*Math.max(0,1-age/0.12);
      const col=FINGER_COLORS[nt.fret>0?nt.finger:0];
      c.save();
      glow(c,col,14);
      c.fillStyle=col;
      c.beginPath(); c.arc(x,y,9.5*pop,0,Math.PI*2); c.fill();
      c.restore();
      c.fillStyle=nt.fret>0?"#fff":"#04232a";
      c.font="700 11px 'Space Grotesk',system-ui,sans-serif"; c.textAlign="center";
      c.fillText(nt.fret>0?String(nt.finger):"0",x,y+4);
    }

    // Right hand: p i m a reach for their strings, flash on the pluck.
    const xp=this.xPluck;
    const rest={p:{s:n-1,dx:-30},i:{s:Math.min(3,n),dx:-4},m:{s:Math.min(2,n),dx:6},a:{s:1,dx:14}};
    const rtarget={};
    for(const f of ["p","i","m","a"]){
      const r=rest[f];
      rtarget[f]={x:xp+r.dx,y:this.sy(r.s,xp+r.dx)+(f==="p"?14:-14),hit:0};
    }
    for(const nt of tab.notes){
      const d=real(nt.startSec-t);
      if(!nt.pluck||d>0.15||d<-0.25) continue;
      const r=rest[nt.pluck];
      const hit=d>0?1-d/0.15:1+d/0.25;
      const x=xp+r.dx;
      rtarget[nt.pluck]={x,y:this.sy(nt.string,x),hit:Math.max(rtarget[nt.pluck].hit,hit),s:nt.string};
    }
    if(!this.rh) this.rh=Object.fromEntries(Object.entries(rtarget).map(([f,p])=>[f,{x:p.x,y:p.y}]));
    const k2=1-Math.exp(-dt*28);
    c.font="700 11px 'Space Grotesk',system-ui,sans-serif"; c.textAlign="center";
    for(const f of ["p","i","m","a"]){
      const p=this.rh[f], tg=rtarget[f];
      p.x+=(tg.x-p.x)*k2; p.y+=(tg.y-p.y)*k2;
      if(tg.hit>0.6){
        c.strokeStyle=`rgba(94,234,212,${(tg.hit-0.6)*2})`; c.lineWidth=2;
        c.beginPath(); c.arc(p.x,p.y,8+16*(1-tg.hit),0,Math.PI*2); c.stroke();
      }
      c.fillStyle=tg.hit>0.3?"rgba(45,212,191,.95)":`rgba(${pal.skin},${Math.min(1,.55*pal.skinMul)})`;
      c.beginPath(); c.arc(p.x,p.y,8,0,Math.PI*2); c.fill();
      c.fillStyle="#1a1426";
      c.fillText(f,p.x,p.y+3.5);
    }
  }
}

export function easeInOut(u){ return u<0.5?2*u*u:1-Math.pow(-2*u+2,2)/2; }

export function hexA(hex,a){
  const v=parseInt(hex.slice(1),16);
  return `rgba(${v>>16&255},${v>>8&255},${v&255},${a})`;
}

export function roundRect(c,x,y,w,h,r){
  c.beginPath();
  c.moveTo(x+r,y); c.lineTo(x+w-r,y); c.quadraticCurveTo(x+w,y,x+w,y+r);
  c.lineTo(x+w,y+h-r); c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  c.lineTo(x+r,y+h); c.quadraticCurveTo(x,y+h,x,y+h-r);
  c.lineTo(x,y+r); c.quadraticCurveTo(x,y,x+r,y);
  c.closePath();
}
