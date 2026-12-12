// Indicazioni vocali in italiano (expo-speech, sintesi vocale del telefono: niente internet).
import * as Speech from 'expo-speech';

let enabled = true;
let rate = 1.0;
let lastText = '';
let speakingUntil = 0; // fino a quando ignorare il microfono (l'app non deve "sentire" la propria voce)

export function setVoiceEnabled(v:boolean) { enabled = !!v; if (!v) Speech.stop(); }
export function setVoiceRate(r:number) { rate = Math.max(0.6, Math.min(1.6, Number(r) || 1)); }

const doneSpeaking = () => { speakingUntil = Date.now() + 700; };

/** force: parla anche con le indicazioni vocali spente (risposte a un comando vocale). */
export function say(text:string, force = false) {
  if ((!enabled && !force) || !text) return;
  lastText = text;
  // stima prudente della durata finché non arriva onDone
  speakingUntil = Date.now() + 1500 + text.length * 90 / rate;
  try { Speech.stop(); Speech.speak(text, {language:'it-IT', rate, pitch:1.0, onDone:doneSpeaking, onStopped:doneSpeaking, onError:doneSpeaking}); } catch {}
}

export function stopSpeaking() { try { Speech.stop(); } catch {} doneSpeaking(); }
export function repeatLast() { if (lastText) say(lastText, true); }
export function isSpeaking() { return Date.now() < speakingUntil; }

/** "45 chili per 10" / "1 minuto e 30" ecc. */
export function spokenSet(x:any, mode:string) {
  const n = (v:any) => String(v ?? '').replace('.', ',');
  if (!x) return '';
  if (mode === 'weight_reps') {
    const kg = x.weightKg || x.hintWeight, reps = x.reps || x.hintReps;
    return [kg ? `${n(kg)} chili` : '', reps ? `per ${n(reps)}` : ''].filter(Boolean).join(' ');
  }
  if (mode === 'reps') return x.reps || x.hintReps ? `${n(x.reps || x.hintReps)} ripetizioni` : '';
  const d = String(x.durationSec || x.hintDuration || '');
  return d ? `durata ${d.replace(':', ' minuti e ')}` : '';
}
