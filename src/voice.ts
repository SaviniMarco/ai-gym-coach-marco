// Indicazioni vocali in italiano (expo-speech, sintesi vocale del telefono: niente internet).
// Su Android parla il modulo nativo (src/headset.ts), che segue gli auricolari anche quando il loro microfono è in uso; expo-speech resta come riserva.
import * as Speech from 'expo-speech';
import { hasNativeVoice, nativeSpeak, nativeStopSpeaking, onSpeechEnd } from './headset';
import { parseDurationInput } from './logic';

let enabled = true;
let rate = 1.0;
let lastText = '';
let current = '';            // cosa sta dicendo (per riconoscere l'eco nel microfono)
let speakingUntil = 0;       // fino a quando l'app sta parlando
let lastId = 0;
let queueNextUntil = 0;      // dopo una conferma, l'annuncio che segue si accoda invece di coprirla

export function setVoiceEnabled(v:boolean) { enabled = !!v; if (!v) stopSpeaking(); }
export function setVoiceRate(r:number) { rate = Math.max(0.6, Math.min(1.6, Number(r) || 1)); }

const ended = (id:string) => { if (id === String(lastId)) speakingUntil = Date.now() + 700; };
onSpeechEnd(ended);

function stopEngines() { try { Speech.stop(); } catch {} nativeStopSpeaking(); }

function speak(text:string, queue:boolean) {
  const now = Date.now();
  const busy = now < speakingUntil;
  if (!queue || !busy) { stopEngines(); current = ''; }
  lastText = text;
  current = `${current} ${text}`.trim();
  // stima prudente della durata finché non arriva la fine vera
  speakingUntil = Math.max(now, queue && busy ? speakingUntil : now) + 1500 + text.length * 90 / rate;
  const id = String(++lastId);
  try {
    if (hasNativeVoice) nativeSpeak(id, text, rate);
    else Speech.speak(text, {language:'it-IT', rate, pitch:1.0, onDone:()=>ended(id), onStopped:()=>ended(id), onError:()=>ended(id)});
  } catch { ended(id); }
}

/** force: parla anche con le indicazioni vocali spente (risposte a un comando vocale). queue: non interrompe la frase in corso. */
export function say(text:string, force = false, queue = false) {
  if ((!enabled && !force) || !text) return;
  speak(text, queue || Date.now() < queueNextUntil);
}

/** Conferma di un comando: subito, e l'annuncio fatto dall'azione (prossimo esercizio, fine allenamento) viene dopo. */
export function sayConfirm(text:string) { if (!text) return; speak(text, false); queueNextUntil = Date.now() + 1000; }

export function stopSpeaking() { stopEngines(); current = ''; speakingUntil = Date.now() + 700; }
export function repeatLast() { if (lastText) say(lastText, true); }
export function isSpeaking() { return Date.now() < speakingUntil; }
/** Testo che l'app dice o ha appena detto (il riconoscimento arriva con un po' di ritardo), vuoto se tace. */
export function speakingText() { return Date.now() < speakingUntil + 1500 ? current : ''; }

/** "45 chili per 10" / "1 minuto e 30" ecc. */
/** Valori della serie; `side` ("per lato") si aggiunge a ripetizioni e tempo. */
export function spokenSet(x:any, mode:string, side = '') { const t = spokenValues(x, mode); return t && side ? `${t} ${side}` : t; }
function spokenValues(x:any, mode:string) {
  const n = (v:any) => String(v ?? '').replace('.', ',');
  if (!x) return '';
  if (mode === 'weight_reps') {
    const kg = x.weightKg || x.hintWeight, reps = x.reps || x.hintReps;
    return [kg ? `${n(kg)} chili` : '', reps ? `per ${n(reps)}` : ''].filter(Boolean).join(' ');
  }
  if (mode === 'reps') return x.reps || x.hintReps ? `${n(x.reps || x.hintReps)} ripetizioni` : '';
  const sec = parseDurationInput(x.durationSec) || parseDurationInput(x.hintDuration);
  const min = Math.floor(sec / 60), rest = sec % 60;
  return sec ? `durata ${[min ? (min === 1 ? '1 minuto' : `${min} minuti`) : '', rest ? `${rest} secondi` : ''].filter(Boolean).join(' e ')}` : '';
}
