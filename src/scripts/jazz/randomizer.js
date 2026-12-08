/* ============================================================
   randomizer.js — configurable practice randomizer.
   Up to MAX containers, each a number range or a word list.
   State is persisted in the URL (?cfg=...). The page calls init().
   ============================================================ */
import { bindActions, esc } from "../shared/dom.js";
import { iconSvg } from "../../icons.js";

export const MAX=6;
export let configs=[];
export let values=[];

// Music/guitar-friendly starting setup (used when there's no ?cfg in the URL).
export function defaultConfigs(){
  return [
    { name:"Note", type:"word", min:1, max:12,
      words:"C, C#, D, D#, E, F, F#, G, G#, A, A#, B" },
    { name:"Scale / Quality", type:"word", min:1, max:12,
      words:"major, minor, dorian, mixolydian, pentatonic, blues" }
  ];
}

export function randomFromConfig(cfg){
  if(cfg.type==="number"){
    const min=Number(cfg.min), max=Number(cfg.max);
    if(Number.isNaN(min)||Number.isNaN(max)||max<min) return "—";
    return Math.floor(Math.random()*(max-min+1))+min;
  }
  const words=(cfg.words||"").split(",").map(w=>w.trim()).filter(Boolean);
  return words.length ? words[Math.floor(Math.random()*words.length)] : "—";
}

export function render(){
  const containersEl=document.getElementById("containers");
  const configsEl=document.getElementById("configs");
  containersEl.innerHTML="";
  configsEl.innerHTML="";

  configs.forEach((cfg,i)=>{
    const card=document.createElement("div");
    card.className="rnd-card";
    card.innerHTML=`
      <div class="rnd-name">${esc(cfg.name)}</div>
      <div class="rnd-value">${esc(values[i])}</div>
      <button class="btn btn-primary rnd-roll" data-click="randomizeOne" data-i="${i}">Randomize</button>`;
    containersEl.appendChild(card);

    const conf=document.createElement("div");
    conf.className="rnd-config";
    conf.innerHTML=`
      <button class="rnd-del" data-click="deleteContainer" data-i="${i}" title="Delete" aria-label="Delete">${iconSvg("close",{size:18})}</button>
      <label>Name</label>
      <input value="${esc(cfg.name)}" data-change="updateCfg" data-i="${i}" data-key="name">
      <label>Type</label>
      <select data-change="updateCfg" data-i="${i}" data-key="type">
        <option value="number" ${cfg.type==="number"?"selected":""}>Number</option>
        <option value="word" ${cfg.type==="word"?"selected":""}>Words</option>
      </select>
      <div class="rnd-fields">${cfg.type==="number"
        ? `<div class="rnd-range">${rangeFields(cfg,i)}</div>`
        // Words: the box is as tall as Min + Max would be, so every card is the
        // same height. An invisible copy of those fields sets that height.
        : `<div class="rnd-range rnd-ghost" aria-hidden="true" inert>${rangeFields(cfg,i)}</div>
           <div class="rnd-words">
             <label>Words (comma-separated)</label>
             <textarea data-change="updateCfg" data-i="${i}" data-key="words">${esc(cfg.words)}</textarea>
           </div>`
      }</div>`;
    configsEl.appendChild(conf);
  });

  document.getElementById("addBtn").disabled=configs.length>=MAX;
}

export function randomizeOne(i){ values[i]=randomFromConfig(configs[i]); render(); }
export function randomizeAll(){ values=configs.map(randomFromConfig); render(); }

export function updateCfg(i,key,value){ configs[i][key]=value; updateURL(); render(); }

export function deleteContainer(i){
  configs.splice(i,1); values.splice(i,1); updateURL(); render();
}

function rangeFields(cfg,i){
  return `<label>Min</label>
    <input type="number" value="${esc(cfg.min)}" data-change="updateCfg" data-i="${i}" data-key="min">
    <label>Max</label>
    <input type="number" value="${esc(cfg.max)}" data-change="updateCfg" data-i="${i}" data-key="max">`;
}

export function addContainer(){
  if(configs.length>=MAX) return;
  configs.push({ name:`Item ${configs.length+1}`, type:"number", min:1, max:12, words:"C, D, E, F, G, A, B" });
  values.push(randomFromConfig(configs[configs.length-1]));
  updateURL(); render();
}

export function updateURL(){
  try{
    history.replaceState(null,"","?cfg="+encodeURIComponent(JSON.stringify(configs)));
  }catch(e){ /* file:// or restricted context — skip persistence */ }
}

// ?cfg comes from shared links, so coerce each entry into a well-formed config
// (drops non-objects, caps at MAX) instead of trusting its shape.
export function sanitizeConfigs(raw){
  if(!Array.isArray(raw)) return [];
  return raw.filter(c=>c&&typeof c==="object").slice(0,MAX).map((c,i)=>({
    name:String(c.name??`Item ${i+1}`),
    type:c.type==="number"?"number":"word",
    min:c.min??1,
    max:c.max??12,
    words:String(c.words??"")
  }));
}

export function loadFromURL(){
  const params=new URLSearchParams(window.location.search);
  if(params.has("cfg")){
    // URLSearchParams.get() already percent-decodes.
    try{ configs=sanitizeConfigs(JSON.parse(params.get("cfg"))); }
    catch(e){ configs=[]; }
  }
  if(configs.length===0) configs=defaultConfigs();
  values=configs.map(randomFromConfig);
}

export function init(){
  bindActions({
    randomizeAll: ()=>randomizeAll(),
    addContainer: ()=>addContainer(),
    randomizeOne: el=>randomizeOne(+el.dataset.i),
    deleteContainer: el=>deleteContainer(+el.dataset.i),
    updateCfg: el=>updateCfg(+el.dataset.i,el.dataset.key,el.value),
  });
  loadFromURL();
  render();
}
