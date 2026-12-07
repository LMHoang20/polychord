/* ============================================================
   modulation.js — Modulation ear-training exercise.
   Generates a modulating 8- or 16-chord progression, plays it, and
   grades the user's transcription. The page calls init().
   ============================================================ */
import { NOTE_MAP, NOTE_NAMES, CHORD_QUALITIES } from "./theory.js";
import { getCtx, stopAllAudio, setInstrument, playMidiNotes, playChordSequence } from "../shared/audio.js";
import { $, pulse, bindActions } from "../shared/dom.js";
import { addTranslations } from "../shared/i18n.js";

// Modulation's strings for the language picker (English is in the page).
export const MOD_I18N={
  vi:{
    modTitle:"Chuyển điệu", modSub:"Luyện tai nghe chuyển giọng — nghe một chuỗi 8 hoặc 16 hợp âm chuyển giọng và chép lại.",
    exercise:"Bài tập", modHint:"Tạo một chuỗi hợp âm đi qua 2–3 giọng (2 giọng = 8 hợp âm, 3 giọng = 16 hợp âm), rồi chép từng hợp âm bên dưới. Nhấn <b>Phát</b> để nghe (trình duyệt cần một cú nhấp để bắt đầu phát âm thanh).",
    keys:"Giọng", mode:"Chế độ", tempo:"Tốc độ", instrument:"Nhạc cụ", newEx:"🎲 Bài mới", play:"▶ Phát",
    transcription:"Bài chép của bạn", transHint:"Gõ từng hợp âm bạn nghe được — ví dụ <b>C</b>, <b>Am</b>, <b>G7</b>, <b>Bdim</b>. Chấp nhận đồng âm khác tên (C# = Db) và cách viết khác (m = min). Dùng ▶ ở mỗi ô để nghe lại một hợp âm; nhấn Enter để sang ô tiếp theo.",
    check:"Kiểm tra", reveal:"Hiện đáp án"
  },
  zh:{
    modTitle:"转调", modSub:"转调听音训练——聆听包含 8 或 16 个和弦的转调进行并记谱。",
    exercise:"练习", modHint:"生成一个经过 2–3 个调的和弦进行（2 个调 = 8 个和弦，3 个调 = 16 个和弦），然后在下方写出每个和弦。点击<b>播放</b>聆听（浏览器需要先点击才能播放音频）。",
    keys:"调数", mode:"模式", tempo:"速度", instrument:"乐器", newEx:"🎲 新练习", play:"▶ 播放",
    transcription:"你的记谱", transHint:"输入你听到的每个和弦——例如 <b>C</b>、<b>Am</b>、<b>G7</b>、<b>Bdim</b>。可接受等音写法（C# = Db）和不同的性质写法（m = min）。点击每格的 ▶ 可重听单个和弦；按 Enter 跳到下一格。",
    check:"检查答案", reveal:"显示答案"
  },
  ja:{
    modTitle:"転調", modSub:"転調の聴音トレーニング — 8 または 16 コードの転調進行を聴いて書き取ります。",
    exercise:"練習", modHint:"2〜3 つの調を通るコード進行を作成し（2 調 = 8 コード、3 調 = 16 コード）、下に各コードを書き取ります。<b>再生</b>を押すと聴けます（ブラウザは音声の開始にクリックが必要です）。",
    keys:"調の数", mode:"モード", tempo:"テンポ", instrument:"楽器", newEx:"🎲 新しい問題", play:"▶ 再生",
    transcription:"あなたの書き取り", transHint:"聴こえた各コードを入力します — 例: <b>C</b>、<b>Am</b>、<b>G7</b>、<b>Bdim</b>。異名同音 (C# = Db) や表記の違い (m = min) も使えます。各欄の ▶ で 1 つのコードを再生、Enter で次の欄へ移動します。",
    check:"答え合わせ", reveal:"答えを見る"
  },
  ko:{
    modTitle:"전조", modSub:"전조 청음 훈련 — 8개 또는 16개 코드의 전조 진행을 듣고 받아 적어 보세요.",
    exercise:"연습", modHint:"2–3개 조를 지나는 코드 진행을 만든 뒤(2개 조 = 코드 8개, 3개 조 = 코드 16개) 아래에 각 코드를 적으세요. <b>재생</b>을 눌러 들어 보세요(브라우저는 클릭해야 오디오가 시작됩니다).",
    keys:"조 개수", mode:"모드", tempo:"템포", instrument:"악기", newEx:"🎲 새 문제", play:"▶ 재생",
    transcription:"내 받아쓰기", transHint:"들리는 코드를 각각 입력하세요 — 예: <b>C</b>, <b>Am</b>, <b>G7</b>, <b>Bdim</b>. 이명동음(C# = Db)과 표기 차이(m = min)도 인정됩니다. 각 칸의 ▶로 코드 하나를 다시 듣고, Enter로 다음 칸으로 이동합니다.",
    check:"정답 확인", reveal:"정답 보기"
  },
  fr:{
    modTitle:"Modulation", modSub:"Travail de l'oreille sur les changements de tonalité — écoutez une progression modulante de 8 ou 16 accords et transcrivez-la.",
    exercise:"Exercice", modHint:"Générez une progression qui traverse 2 à 3 tonalités (2 tonalités = 8 accords, 3 tonalités = 16 accords), puis transcrivez chaque accord ci-dessous. Appuyez sur <b>Lecture</b> pour écouter (le navigateur exige un clic pour lancer le son).",
    keys:"Tonalités", mode:"Mode", tempo:"Tempo", instrument:"Instrument", newEx:"🎲 Nouvel exercice", play:"▶ Lecture",
    transcription:"Votre transcription", transHint:"Saisissez chaque accord entendu — p. ex. <b>C</b>, <b>Am</b>, <b>G7</b>, <b>Bdim</b>. Les enharmoniques (C# = Db) et les graphies de qualité (m = min) sont acceptés. Utilisez ▶ sur une case pour réécouter un accord ; Entrée passe à la suivante.",
    check:"Vérifier", reveal:"Révéler"
  },
  es:{
    modTitle:"Modulación", modSub:"Entrenamiento auditivo para cambios de tonalidad: escucha una progresión modulante de 8 o 16 acordes y transcríbela.",
    exercise:"Ejercicio", modHint:"Genera una progresión que pasa por 2–3 tonalidades (2 tonalidades = 8 acordes, 3 tonalidades = 16 acordes) y transcribe cada acorde abajo. Pulsa <b>Reproducir</b> para escuchar (el navegador necesita un clic para iniciar el audio).",
    keys:"Tonalidades", mode:"Modo", tempo:"Tempo", instrument:"Instrumento", newEx:"🎲 Nuevo ejercicio", play:"▶ Reproducir",
    transcription:"Tu transcripción", transHint:"Escribe cada acorde que oigas, p. ej. <b>C</b>, <b>Am</b>, <b>G7</b>, <b>Bdim</b>. Se aceptan enarmónicos (C# = Db) y variantes de calidad (m = min). Usa ▶ en una casilla para repetir un acorde; Enter pasa a la siguiente.",
    check:"Comprobar", reveal:"Mostrar"
  },
  ru:{
    modTitle:"Модуляция", modSub:"Тренировка слуха на смену тональности — прослушайте модулирующую последовательность из 8 или 16 аккордов и запишите её.",
    exercise:"Упражнение", modHint:"Создайте последовательность, проходящую через 2–3 тональности (2 тональности = 8 аккордов, 3 = 16 аккордов), затем запишите каждый аккорд ниже. Нажмите <b>Играть</b>, чтобы послушать (браузеру нужен щелчок для запуска звука).",
    keys:"Тональности", mode:"Режим", tempo:"Темп", instrument:"Инструмент", newEx:"🎲 Новое упражнение", play:"▶ Играть",
    transcription:"Ваша запись", transHint:"Вводите каждый услышанный аккорд — например, <b>C</b>, <b>Am</b>, <b>G7</b>, <b>Bdim</b>. Допускаются энгармонизмы (C# = Db) и разные написания (m = min). ▶ в ячейке повторяет один аккорд; Enter переходит к следующей.",
    check:"Проверить", reveal:"Показать"
  },
};

export const PROG_BASE_MIDI=48;                 // MIDI of C for the progression register (C3)
export const MELODY_LOW=72, MELODY_HIGH=88;     // melody register (C5..E6)
export const MELODY_NOTES=2;                    // melody notes per chord

// Major-key diatonic chords:  I   ii   iii  IV   V7  vi   vii°  (V is a dominant 7th)
export const MAJOR_OFFSETS       =[0,2,4,5,7,9,11];
export const MAJOR_DEGREE_QUALITY=["","m","m","","7","m","dim"];
export const ROMAN=["I","ii","iii","IV","V","vi","vii°"];

// Modulation distances (semitones) that actually change the scale:
// up-2nd, up-4th, up-5th, down-2nd, up-min3rd, down-min3rd.
export const MOD_INTERVALS=[2,5,7,10,3,9];

// Short diatonic progression templates per segment length (scale degrees 1..7).
export const TEMPLATES={
  2:[[1,5],[2,5],[4,5],[5,1],[1,4],[6,2]],
  3:[[1,4,5],[2,5,1],[1,5,6],[6,4,5],[1,6,4],[4,5,1],[2,5,6]],
  4:[[1,5,6,4],[1,4,5,1],[2,5,1,6],[6,4,1,5],[1,6,4,5],[1,6,2,5],[4,5,1,6]],
  5:[[1,5,6,4,5],[1,4,2,5,1],[6,4,1,5,1],[1,6,4,2,5],[2,5,1,6,4]],
  6:[[1,6,2,5,1,4],[1,4,5,1,6,5],[2,5,1,6,4,5],[1,5,6,3,4,5],[6,2,5,1,4,5]]
};

// Segment-length splits per key count: 2 keys = 8 chords, 3 keys = 16 chords.
export const SPLITS={
  2:[[4,4],[5,3],[3,5]],
  3:[[5,5,6],[6,5,5],[5,6,5],[6,6,4],[4,6,6],[6,4,6]]
};

export let currentExercise=null;   // { chords:[{rootPC,quality,keyRoot,degree}], keys:[pc...], lengths:[...] }
export let scored=false;           // has this exercise been counted in the tally yet?
export let totalCorrect=0, totalQuestions=0;

/* ---------- helpers ---------- */
export function randInt(n){ return Math.floor(Math.random()*n); }
export function pick(arr){ return arr[randInt(arr.length)]; }

// A generated chord's display name, e.g. {rootPC:11,quality:"dim"} -> "Bdim".
export function chordName(c){ return NOTE_NAMES[c.rootPC]+c.quality; }

// Roman-numeral + key label, e.g. "V / C".
export function chordRoman(c){ return ROMAN[c.degree-1]+" / "+NOTE_NAMES[c.keyRoot]; }

// MIDI notes for a generated chord in the progression register.
export function chordMidi(c){
  const ints=CHORD_QUALITIES[c.quality]||[0,4,7];
  return ints.map(i=>PROG_BASE_MIDI+c.rootPC+i);
}

// Give each chord a short melody made only of its own notes.
export function addMelody(chords){
  let prev=79;
  chords.forEach(c=>{
    const pcs=chordMidi(c).map(m=>m%12);
    const cands=[];
    for(let m=MELODY_LOW;m<=MELODY_HIGH;m++) if(pcs.includes(m%12)) cands.push(m);
    c.melody=[];
    for(let i=0;i<MELODY_NOTES;i++){
      const near=cands.slice().sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev)).slice(0,3);
      prev=pick(near);
      c.melody.push(prev);
    }
  });
}

/* ---------- exercise generation ---------- */
export function generateExercise(keyCount,withMelody){
  const lengths=pick(SPLITS[keyCount]);

  // Pick keys: each modulation moves by a scale-changing interval, never repeating the previous key.
  const keys=[randInt(12)];
  for(let i=1;i<keyCount;i++){
    let next;
    do{ next=(keys[i-1]+pick(MOD_INTERVALS))%12; }while(next===keys[i-1]);
    keys.push(next);
  }

  const chords=[];
  keys.forEach((keyRoot,ki)=>{
    pick(TEMPLATES[lengths[ki]]).forEach(deg=>{
      chords.push({
        rootPC:(keyRoot+MAJOR_OFFSETS[deg-1])%12,
        quality:MAJOR_DEGREE_QUALITY[deg-1],
        keyRoot, degree:deg
      });
    });
  });
  if(withMelody) addMelody(chords);
  return { chords, keys, lengths };
}

/* ---------- answer parsing / checking ---------- */
// Normalize any quality spelling to a canonical token (or null if unrecognized).
export function canonQuality(q){
  switch((q||"").trim()){
    case "": case "maj": case "M": case "major": return "maj";
    case "m": case "min": case "-": case "minor": return "min";
    case "dim": case "o": case "°": return "dim";
    case "aug": case "+": return "aug";
    case "7": return "7";
    case "maj7": case "M7": return "maj7";
    case "m7": case "min7": case "-7": return "m7";
    default: return null;
  }
}

// "Bb m" / "A#min" / "Db" -> { rootPC, quality }, or null if unparseable.
export function parseUserChord(text){
  const m=(text||"").trim().match(/^([A-Ga-g])([#b♯♭]?)\s*(.*)$/);
  if(!m) return null;
  const root=m[1].toUpperCase()+m[2].replace("♯","#").replace("♭","b");
  if(NOTE_MAP[root]===undefined) return null;
  const quality=canonQuality(m[3]);
  if(quality===null) return null;
  return { rootPC:NOTE_MAP[root], quality };
}

// Does the user's text match a generated chord? (enharmonic + spelling tolerant)
export function isChordCorrect(text,answer){
  const p=parseUserChord(text);
  return !!p && p.rootPC===answer.rootPC && p.quality===canonQuality(answer.quality);
}

/* ---------- DOM rendering ---------- */
export function renderSlots(){
  let html="";
  for(let i=0;i<currentExercise.chords.length;i++){
    html+=`
    <div class="slot" id="wrap${i}">
      <div class="slot-head">
        <span class="slot-num">${i+1}</span>
        <button class="play-btn slot-play" data-click="playSlot" data-i="${i}" title="Play chord ${i+1}" aria-label="Play chord ${i+1}">▶</button>
      </div>
      <input id="slot${i}" class="slot-input" placeholder="?" autocomplete="off" spellcheck="false" data-keydown="slotKey" data-i="${i}">
      <div class="slot-mark" id="mark${i}"></div>
    </div>`;
  }
  document.getElementById("slots").innerHTML=html;
}

export function resetUI(){
  for(let i=0;i<currentExercise.chords.length;i++){
    document.getElementById("slot"+i).value="";
    document.getElementById("wrap"+i).classList.remove("correct","wrong","revealed");
    const mark=document.getElementById("mark"+i);
    mark.className="slot-mark"; mark.textContent="";
  }
  const score=document.getElementById("score");
  score.textContent=""; score.className="score";
  document.getElementById("keyplan").innerHTML="";
}

export function showKeyPlan(){
  const keys=currentExercise.keys.map(k=>NOTE_NAMES[k]+" major").join("&nbsp;&nbsp;→&nbsp;&nbsp;");
  document.getElementById("keyplan").innerHTML=
    `<span class="k">Key plan</span><span class="v">${keys}</span>`;
}

/* ---------- actions ---------- */
export function buildExercise(){
  const opt=document.getElementById("optKeys").value;
  const keyCount=opt==="random"?pick([2,2,3]):parseInt(opt,10);
  currentExercise=generateExercise(keyCount,document.getElementById("optMode").value==="melody");
  scored=false;
  renderSlots();
  resetUI();
}

// Generate a fresh progression and play it (the click is the audio gesture).
export function newExercise(e){
  buildExercise();
  document.getElementById("slot0").focus();
  playExercise(e);
}

export function playExercise(e){
  if(e) pulse(e);
  if(!currentExercise) return;
  stopAllAudio();   // cut off anything still playing before starting
  getCtx();         // start audio now, while the click still counts
  // Wait for the chosen instrument's recordings, so a just-changed choice is heard right away.
  setInstrument(document.getElementById("optInstrument").value).then(()=>{
    stopAllAudio();
    const dur=parseFloat(document.getElementById("optTempo").value)||0.85;
    playChordSequence(currentExercise.chords.map(chordMidi),{chordDur:dur,melody:currentExercise.chords.map(c=>c.melody)});
  });
}

export function playSlot(i,e){
  if(e) pulse(e);
  if(!currentExercise) return;
  stopAllAudio();   // interrupt the progression (or another slot) first
  getCtx();
  setInstrument(document.getElementById("optInstrument").value).then(()=>{
    stopAllAudio();
    const c=currentExercise.chords[i];
    playMidiNotes(chordMidi(c).concat(c.melody||[]),{dur:0.95,roll:0.02});
  });
}

// Enter moves to the next slot; Enter on the last slot checks.
export function slotKey(e,i){
  if(e.key!=="Enter") return;
  if(i<currentExercise.chords.length-1) document.getElementById("slot"+(i+1)).focus();
  else checkAnswers();
}

// Count each exercise once: the first Check (or Reveal) adds it to the total.
export function updateTally(allCorrect){
  if(scored) return;
  scored=true;
  totalQuestions++;
  if(allCorrect) totalCorrect++;
  document.getElementById("tally").textContent=`${totalCorrect} / ${totalQuestions} questions correct`;
}

export function checkAnswers(){
  if(!currentExercise) return;
  let correct=0;
  currentExercise.chords.forEach((ans,i)=>{
    const ok=isChordCorrect(document.getElementById("slot"+i).value,ans);
    const wrap=document.getElementById("wrap"+i);
    const mark=document.getElementById("mark"+i);
    wrap.classList.remove("correct","wrong","revealed");
    if(ok){ correct++; wrap.classList.add("correct"); mark.className="slot-mark ok"; mark.textContent="✓"; }
    else  { wrap.classList.add("wrong");   mark.className="slot-mark no"; mark.textContent="✗"; }
  });
  const total=currentExercise.chords.length;
  const score=document.getElementById("score");
  score.textContent=`${correct} / ${total} correct`;
  score.className="score"+(correct===total?" score-perfect":"");
  updateTally(correct===total);
}

// Fill in the correct chords + Roman numerals and reveal the key plan.
export function revealAnswers(){
  if(!currentExercise) return;
  updateTally(false);
  currentExercise.chords.forEach((ans,i)=>{
    document.getElementById("slot"+i).value=chordName(ans);
    const wrap=document.getElementById("wrap"+i);
    wrap.classList.remove("correct","wrong"); wrap.classList.add("revealed");
    const mark=document.getElementById("mark"+i);
    mark.className="slot-mark reveal"; mark.textContent=chordRoman(ans);
  });
  showKeyPlan();
}

/* ---------- init ---------- */
export function init(){
  addTranslations(MOD_I18N);
  bindActions({
    setInstrument: el=>setInstrument(el.value),
    newExercise: (el,e)=>newExercise(e),
    playExercise: (el,e)=>playExercise(e),
    playSlot: (el,e)=>playSlot(+el.dataset.i,e),
    slotKey: (el,e)=>slotKey(e,+el.dataset.i),
    checkAnswers: ()=>checkAnswers(),
    revealAnswers: ()=>revealAnswers(),
  });
  setInstrument($("optInstrument").value);
  buildExercise();   // generate + show '?' slots (no autoplay — audio needs a click)
}
