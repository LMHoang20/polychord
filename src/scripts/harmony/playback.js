/* ============================================================
   playback.js: plays a score (or a note being written) on piano,
   through the shared audio engine (shared/audio.js: recordings
   with a synth fallback).
   ============================================================ */
import { noteMidi, VOICES } from "./theory.js";
import { TPQ, voiceEvents } from "./score.js";
import { getCtx, makeOutput, playVoice, setInstrument, stopAllAudio } from "../shared/audio.js";

const SCORE_LEVEL = 0.12;   // per note, four parts at once: leaves headroom
let playTimer = null;

export function stopScore() {
  clearTimeout(playTimer);
  stopAllAudio();
}

// Play every voice of a score. onEnd runs when it finishes (not when stopped early).
export async function playScore(score, bpm, onEnd) {
  stopScore();
  const ctx = getCtx();
  await setInstrument("piano");
  const out = makeOutput(ctx);
  const sec = 60 / bpm / TPQ;
  const t0 = ctx.currentTime + 0.08;
  let end = 0;
  VOICES.forEach(v => voiceEvents(score, v).forEach(e => {
    if (!e.ev.r) playVoice(ctx, noteMidi(e.ev.n), t0 + e.start * sec, e.ev.d * sec * 0.96, SCORE_LEVEL, out);
    end = Math.max(end, e.end * sec);
  }));
  playTimer = setTimeout(() => onEnd && onEnd(), (end + 0.5) * 1000);
}

// A single note or chord, as feedback while writing.
export function previewNotes(notes) {
  const ctx = getCtx();
  setInstrument("piano");
  const out = makeOutput(ctx);
  const level = Math.min(0.14, 0.5 / notes.length);
  notes.forEach(n => playVoice(ctx, noteMidi(n), ctx.currentTime + 0.02, 0.5, level, out));
}
