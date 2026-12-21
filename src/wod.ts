// CrossFit: WOD pronti, timer senza scheda, punteggi e avvisi. Puro, testato (nessun import React).
import { fmt, normalizeExercise, normalizeWod, toArray, txt } from './logic.ts';

export type WodLevel = 'rx' | 'scalato';
/** Movimento: [reps, nome, carico RX, nome scalato (se cambia), carico scalato]. */
type Move = [string, string, string?, string?, string?];
type Bench = {id:string, name:string, wod:any, gear:string, easyGear?:string, info:string, moves:Move[]};

/** WOD di riferimento: da rifare ogni 2-3 mesi per misurare i progressi. */
export const BENCHMARKS:Bench[] = [
  {id:'corpo-libero-12', name:'Corpo libero 12′', wod:{format:'amrap', minutes:12}, gear:'Nessun attrezzo', info:'Ovunque, anche in casa o in viaggio.',
    moves:[['10', 'Burpee', '', 'Burpee senza salto'], ['20', 'Air squat'], ['30', 'Mountain climber']]},
  {id:'cindy', name:'Cindy', wod:{format:'amrap', minutes:20}, gear:'Sbarra', info:'Resistenza a corpo libero, ritmo costante dall’inizio.',
    moves:[['5', 'Trazioni alla sbarra', '', 'Trazioni con elastico'], ['10', 'Push-up', '', 'Push-up sulle ginocchia'], ['15', 'Air squat']]},
  {id:'fran', name:'Fran', wod:{format:'for_time', rounds:3, scheme:'21-15-9', capMinutes:12}, gear:'Bilanciere, sbarra', easyGear:'Manubri, sbarra con elastico', info:'Corto e molto intenso.',
    moves:[['21-15-9', 'Thruster', '43 kg', 'Thruster con manubri', '2 × 10 kg'], ['21-15-9', 'Trazioni alla sbarra', '', 'Trazioni con elastico']]},
  {id:'helen', name:'Helen', wod:{format:'for_time', rounds:3, capMinutes:18}, gear:'Kettlebell, sbarra', info:'Corsa, kettlebell e trazioni.',
    moves:[['400 m', 'Corsa'], ['21', 'Kettlebell swing', '24 kg', '', '16 kg'], ['12', 'Trazioni alla sbarra', '', 'Trazioni con elastico']]},
  {id:'annie', name:'Annie', wod:{format:'for_time', rounds:5, scheme:'50-40-30-20-10', capMinutes:15}, gear:'Corda', info:'Coordinazione e addome.',
    moves:[['50-40-30-20-10', 'Double under (corda)', '', 'Salto con la corda'], ['50-40-30-20-10', 'Sit-up']]},
  {id:'grace', name:'Grace', wod:{format:'for_time', capMinutes:12}, gear:'Bilanciere', easyGear:'Manubri', info:'30 ripetizioni nel minor tempo.',
    moves:[['30', 'Clean & jerk', '61 kg', 'Clean & press con manubri', '2 × 12,5 kg']]},
  {id:'karen', name:'Karen', wod:{format:'for_time', capMinutes:20}, gear:'Palla medica', info:'Un solo movimento: gambe e fiato.',
    moves:[['150', 'Wall ball', '9 kg', '', '6 kg']]},
  {id:'dt', name:'DT', wod:{format:'for_time', rounds:5, capMinutes:20}, gear:'Bilanciere', easyGear:'Manubri', info:'Forza sotto fatica con un solo bilanciere.',
    moves:[['12', 'Stacco da terra', '70 kg', 'Stacco con manubri', '2 × 15 kg'], ['9', 'Hang power clean', '70 kg', 'Hang clean con manubri', '2 × 15 kg'], ['6', 'Push jerk', '70 kg', 'Push press con manubri', '2 × 15 kg']]},
  {id:'angie', name:'Angie', wod:{format:'for_time', capMinutes:35}, gear:'Sbarra', info:'Finisci tutte le ripetizioni di un movimento prima di passare al successivo.',
    moves:[['100', 'Trazioni alla sbarra', '', 'Trazioni con elastico'], ['100', 'Push-up', '', 'Push-up sulle ginocchia'], ['100', 'Sit-up'], ['100', 'Air squat']]},
  {id:'murph', name:'Murph', wod:{format:'for_time', capMinutes:75}, gear:'Sbarra, giubbotto 9 kg', easyGear:'Sbarra con elastico', info:'Lungo: le ripetizioni centrali si possono dividere come vuoi.',
    moves:[['1,6 km', 'Corsa'], ['100', 'Trazioni alla sbarra', '', 'Trazioni con elastico'], ['200', 'Push-up', '', 'Push-up sulle ginocchia'], ['300', 'Air squat'], ['1,6 km', 'Corsa']]}
];

/** Id stabile: RX e scalato hanno record separati, perché non sono confrontabili. */
export function benchmarkKey(id:string, level:WodLevel) { return `wod-${id}${level === 'scalato' ? '-scalato' : ''}`; }

export const benchmarkGear = (b:Bench, level:WodLevel) => (level === 'scalato' && b.easyGear) || b.gear;
export function benchmarkBlock(b:Bench, level:WodLevel = 'rx') {
  const sc = level === 'scalato'; const id = benchmarkKey(b.id, level);
  return normalizeExercise({id, exerciseName:`${b.name}${sc ? ' (scalato)' : ''}`, equipmentName:benchmarkGear(b, level), type:b.wod.format, wod:b.wod, sets:1, restSeconds:0,
    reps: b.wod.scheme || (b.wod.minutes ? `${b.wod.minutes} min` : b.wod.rounds ? `${b.wod.rounds} round` : 'a tempo'), targetMuscles:['Full body'], notes:b.info,
    circuit: b.moves.map(([reps, rx, kg, easy, easyKg])=>({reps, exerciseName: sc && easy ? easy : rx, weight: (sc && easyKg ? easyKg : kg) || ''}))}, id);
}

export const TIMER_FORMATS = [
  {value:'amrap', label:'AMRAP'}, {value:'emom', label:'EMOM'}, {value:'for_time', label:'For Time'}, {value:'tabata', label:'Tabata'}, {value:'intervals', label:'Intervalli'}
];
export const TIMER_DEFAULTS:any = {
  amrap:{minutes:12}, emom:{minutes:12, everySec:60}, for_time:{rounds:3, capMinutes:15}, tabata:{rounds:8, workSec:20, restSec:10}, intervals:{rounds:6, workSec:60, restSec:60}
};
/** Movimenti scritti a mano, uno per riga: "10 burpee" → reps 10, nome Burpee. */
export function parseMoves(text:string) {
  return txt(text).split(/\n|;/).map(l=>l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(\d+(?:[-/]\d+)*(?:[.,]\d+)?(?:\s*(?:m|km|cal|sec|min|″|′)(?=\s))?)\s*x?\s+(.+)$/i);
    const name = (m ? m[2] : l).trim();
    return {reps: m ? m[1].trim() : '', exerciseName: name.charAt(0).toUpperCase() + name.slice(1), weight:''};
  });
}
export function timerBlock(format:string, opts:any, movesText:string = '') {
  const wod:any = normalizeWod({wod:{...TIMER_DEFAULTS[format], ...opts, format}}, format);
  const label = TIMER_FORMATS.find(f=>f.value === format)?.label || 'WOD';
  const size = format === 'amrap' || format === 'emom' ? `${wod.minutes}′${format === 'emom' && wod.every !== 60 ? ` ogni ${wod.every}″` : ''}`
    : format === 'for_time' ? (wod.rounds ? `${wod.rounds} round` : '') : `${wod.rounds} × ${wod.workSec}″/${wod.restSec}″`;
  const circuit = parseMoves(movesText);
  // stesso timer e stessi movimenti = stesso record
  const slug = [format, size, ...circuit.map(c=>`${c.reps} ${c.exerciseName}`)].join(' ').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
  return normalizeExercise({id:`timer-${slug}`, exerciseName:`${label} ${size}`.trim(), type:format, wod:{...TIMER_DEFAULTS[format], ...opts, format}, sets:1, restSeconds:0, reps:size, targetMuscles:['Full body'], circuit}, `timer-${slug}`);
}

/** Numero di intervalli di un EMOM (anche "ogni 2 minuti"). */
export function emomCount(wod:any) { return Math.max(1, Math.floor(wod.minutes * 60 / (wod.every || 60))); }

/** Risultato da registrare alla fine: round, ripetizioni extra, tempo, testo. */
export function wodResult(wod:any, run:any, elapsed:number, auto:boolean) {
  const e = Math.max(0, elapsed); const rounds = Number(run?.rounds) || 0; const extra = Number(run?.extra) || 0;
  const count = `${rounds} round${extra ? ` + ${extra} rip.` : ''}`;
  if (wod.format === 'emom' || wod.format === 'tabata' || wod.format === 'intervals') {
    const n = wod.format === 'emom' ? emomCount(wod) : wod.rounds;
    const cycle = wod.format === 'emom' ? wod.every : wod.workSec + wod.restSec; const work = wod.format === 'emom' ? wod.every : wod.workSec;
    const total = wod.format === 'emom' ? n * wod.every : cycle * n - wod.restSec;
    const full = Math.floor(e / cycle); const done = auto ? n : Math.min(n, full + (e - full * cycle >= work ? 1 : 0));
    return {rounds:done, extra:0, durationSec:Math.round(auto ? total : e), capped:false, text:`${done}/${n} intervalli`};
  }
  if (wod.format === 'for_time') {
    if (auto) return {rounds, extra, durationSec:wod.capMinutes * 60, capped:true, text:`TIME CAP · ${count}`};
    return {rounds: wod.rounds || rounds, extra:0, durationSec:Math.round(e), capped:false, text:fmt(Math.round(e))};
  }
  if (wod.format === 'amrap') return {rounds, extra, durationSec:Math.round(auto ? wod.minutes * 60 : e), capped:false, text:count};
  return {rounds, extra, durationSec:Math.round(e), capped:false, text:`${count} in ${fmt(Math.round(e))}`};
}

/** Miglior risultato di sempre, leggibile. '' se non c'è. */
export function wodBestText(rec:any, format:string) {
  if (!rec) return '';
  if (format === 'for_time') return Number(rec.bestDurationSec) > 0 ? fmt(rec.bestDurationSec) : '';
  return Number(rec.bestRounds) > 0 || Number(rec.bestExtraReps) > 0 ? `${rec.bestRounds || 0} round${rec.bestExtraReps ? ` + ${rec.bestExtraReps} rip.` : ''}` : '';
}

/** Ripetizioni del round in corso per gli schemi "21-15-9": il movimento mostra 21, poi 15, poi 9. */
export function schemeReps(reps:any, scheme:any, roundsDone:number):string {
  const r = txt(reps).trim(), s = txt(scheme).trim(); const parts = s.split('-');
  if (parts.length < 2 || !r.startsWith(s)) return r;
  return `${parts[Math.min(parts.length - 1, Math.max(0, roundsDone))]}${r.slice(s.length)}`;
}

/** Tempo di ogni round, dai passaggi (secondi dall'inizio) registrati a ogni "+1". */
export function roundTimes(splits:any):number[] {
  const l = toArray(splits).map(Number); return l.map((x, i)=>Math.max(0, Math.round(x - (i ? l[i-1] : 0))));
}

/** Notifiche da programmare quando il WOD parte: servono a schermo spento, dove i timer dell'app si fermano. */
export function wodCues(wod:any, elapsed:number, moves:any[] = []):{seconds:number, title:string, body:string}[] {
  const out:any[] = []; const m = toArray(moves); const nameAt = (k:number) => { const x = m.length ? m[k % m.length] : null; return x ? `${x.reps ? x.reps + ' ' : ''}${x.exerciseName}` : ''; };
  const add = (at:number, title:string, body:string) => { const s = at - elapsed; if (s >= 5) out.push({seconds:s, title, body}); };
  if (wod.format === 'emom') { const n = emomCount(wod); for (let k = 1; k < n; k++) add(k * wod.every, `Intervallo ${k+1} di ${n}`, nameAt(k) || 'Via!'); add(n * wod.every, 'WOD finito', 'Tempo!'); }
  else if (wod.format === 'tabata' || wod.format === 'intervals') {
    const c = wod.workSec + wod.restSec;
    // con fasi brevissime (Tabata 20/10) le notifiche di Android arriverebbero in ritardo: solo la fine
    if (Math.min(wod.workSec, wod.restSec) >= 20) for (let k = 0; k < wod.rounds; k++) { if (k) add(k * c, `Via! ${k+1} di ${wod.rounds}`, nameAt(k) || 'Lavoro'); if (k < wod.rounds - 1) add(k * c + wod.workSec, 'Riposo', `${wod.restSec} secondi`); }
    add(c * wod.rounds - wod.restSec, 'WOD finito', 'Tempo!');
  }
  else if (wod.format === 'amrap') add(wod.minutes * 60, 'AMRAP finito', 'Tempo! Segna i round.');
  else if (wod.format === 'for_time' && wod.capMinutes) add(wod.capMinutes * 60, 'Time cap', 'Tempo massimo raggiunto.');
  return out.slice(0, 60);
}
