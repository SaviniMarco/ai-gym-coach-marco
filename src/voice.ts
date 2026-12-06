// Indicazioni vocali in italiano (expo-speech, sintesi vocale del telefono: niente internet).
import * as Speech from 'expo-speech';

let enabled = true;
export function setVoiceEnabled(v:boolean) { enabled = !!v; if (!v) Speech.stop(); }

export function say(text:string) {
  if (!enabled || !text) return;
  try { Speech.stop(); Speech.speak(text, {language:'it-IT', rate:1.0, pitch:1.0}); } catch {}
}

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
