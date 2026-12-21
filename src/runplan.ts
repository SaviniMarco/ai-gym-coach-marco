// Corsa guidata: obiettivo (km o tempo), allenamenti a tratti (ripetute, fartlek, progressivi), passo obiettivo, pausa automatica. Puro, testato.
import { formatDuration, formatPace, haversine, parseDurationInput, toArray, txt } from './logic.ts';

export type StepKind = 'warmup'|'work'|'rest'|'steady'|'cooldown'|'goal';
export type RunStep = {kind:StepKind, label:string, sec?:number, m?:number, paceSec?:number, rep?:number};
/** Allenamento di corsa: blocchi ripetuti N volte, ognuno con uno o più tratti a tempo (sec) o a distanza (m). */
export type RunWorkout = {id:string, name:string, info?:string, blocks:{repeat:number, steps:{kind:StepKind, sec?:number, m?:number, paceSec?:number}[]}[]};

export const STEP_KINDS:{value:StepKind,label:string}[] = [
  {value:'warmup', label:'Riscaldamento'}, {value:'work', label:'Veloce'}, {value:'rest', label:'Recupero'}, {value:'steady', label:'Ritmo costante'}, {value:'cooldown', label:'Defaticamento'}
];
export const stepLabel = (k:any) => k === 'goal' ? 'Obiettivo' : STEP_KINDS.find(x=>x.value === k)?.label || 'Corsa';
export const RUN_KINDS = [{value:'free', label:'Libera'}, {value:'distance', label:'Km'}, {value:'time', label:'Tempo'}, {value:'workout', label:'Allenamento'}];

const W = (m:number) => ({repeat:1, steps:[{kind:'warmup' as StepKind, sec:m * 60}]});
const D = (m:number) => ({repeat:1, steps:[{kind:'cooldown' as StepKind, sec:m * 60}]});
export const RUN_PRESETS:RunWorkout[] = [
  {id:'pre-400', name:'Ripetute 8 × 400 m', info:'Velocità. Forte ma uguale dalla prima all’ultima.', blocks:[W(12), {repeat:8, steps:[{kind:'work', m:400}, {kind:'rest', sec:90}]}, D(8)]},
  {id:'pre-1000', name:'Ripetute 5 × 1000 m', info:'Potenza aerobica: il ritmo che terresti in una gara di 5 km.', blocks:[W(12), {repeat:5, steps:[{kind:'work', m:1000}, {kind:'rest', sec:150}]}, D(8)]},
  {id:'pre-fartlek', name:'Fartlek 10 × 1′ / 1′', info:'Un minuto forte, uno piano. Va bene anche se riparti dopo una pausa.', blocks:[W(10), {repeat:10, steps:[{kind:'work', sec:60}, {kind:'rest', sec:60}]}, D(8)]},
  {id:'pre-salite', name:'Salite 8 × 45″', info:'Forza: 45 secondi in salita, recupero scendendo piano.', blocks:[W(15), {repeat:8, steps:[{kind:'work', sec:45}, {kind:'rest', sec:105}]}, D(8)]},
  {id:'pre-piramide', name:'Piramide 1-2-3-2-1 min', info:'Tratti veloci che si allungano e poi si accorciano.', blocks:[W(10), ...[60,120,180,120,60].map(x=>({repeat:1, steps:[{kind:'work' as StepKind, sec:x}, {kind:'rest' as StepKind, sec:Math.max(60, x / 2)}]})), D(8)]},
  {id:'pre-medio', name:'Medio 25 min', info:'Ritmo impegnativo ma controllato: riesci a dire solo frasi brevi.', blocks:[W(10), {repeat:1, steps:[{kind:'steady', sec:1500}]}, D(8)]},
  {id:'pre-progressivo', name:'Progressivo 3 × 10 min', info:'Ogni tratto più veloce del precedente: facile, medio, forte.', blocks:[{repeat:1, steps:[{kind:'warmup', sec:600}, {kind:'steady', sec:600}, {kind:'work', sec:600}]}, D(5)]},
  {id:'pre-lungo', name:'Lungo lento 12 km', info:'Ritmo facile, in cui riesci a parlare.', blocks:[{repeat:1, steps:[{kind:'steady', m:12000}]}]}
];
export const RUN_PLAN_DEFAULT:any = {kind:'free', km:5, min:30, paceSec:0, workout:null};

const between = (v:any, d:number, min:number, max:number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const cleanPace = (v:any) => { const x = Number(v) > 0 ? Number(v) : parseDurationInput(v); const n = x > 0 && x < 20 ? x * 60 : x; return n > 0 ? Math.round(between(n, 0, 150, 900)) : 0; };
const KIND_WORDS:[RegExp, StepKind][] = [[/warm|riscald/, 'warmup'], [/cool|defatic/, 'cooldown'], [/rest|recup|recover|walk|cammin|pausa/, 'rest'], [/steady|easy|costant|medio|lento|facile|tempo/, 'steady']];
/** Allenamento valido da dati salvati, importati o scritti da un'AI (campi alternativi compresi). null se non c'è nemmeno un tratto. */
export function normalizeRunWorkout(x:any, i = 0):RunWorkout|null {
  if (!x || typeof x !== 'object') return null;
  const step = (s:any) => {
    const k = txt(s?.kind || s?.type || s?.tipo || s?.label).toLowerCase();
    const kind:StepKind = STEP_KINDS.find(o=>o.value === k)?.value || KIND_WORDS.find(([re])=>re.test(k))?.[1] || 'work';
    const m = Number(s?.m ?? s?.meters ?? s?.distanceM ?? s?.metri) || Number(s?.km ?? s?.distanceKm) * 1000 || 0;
    const sec = Number(s?.sec ?? s?.seconds ?? s?.durationSec) || Number(s?.min ?? s?.minutes ?? s?.minuti) * 60 || 0;
    if (!(m > 0) && !(sec > 0)) return null;
    const pace = cleanPace(s?.paceSec ?? s?.pace ?? s?.passo);
    return {kind, ...(m > 0 ? {m:Math.round(between(m, 400, 50, 60000))} : {sec:Math.round(between(sec, 60, 5, 18000))}), ...(pace ? {paceSec:pace} : {})};
  };
  const src = toArray(x.blocks || x.blocchi); const list = src.length ? src : toArray(x.steps || x.passi);
  const blocks = list.slice(0, 40).map((b:any) => {
    const inner = toArray(b?.steps || b?.passi); const steps = (inner.length ? inner : [b]).map(step).filter(Boolean) as any[];
    return {repeat:Math.round(between(b?.repeat ?? b?.ripeti ?? b?.reps, 1, 1, 50)), steps};
  }).filter((b:any)=>b.steps.length);
  if (!blocks.length) return null;
  return {id:txt(x.id) || `rw-${Date.now()}-${i}`, name:txt(x.name || x.title || x.nome).trim() || 'Allenamento di corsa', ...(txt(x.info || x.notes || x.note) ? {info:txt(x.info || x.notes || x.note)} : {}), blocks};
}
/** File importato: {runWorkouts:[…]}, un elenco o un singolo allenamento. Id sempre nuovi: non sovrascrive quelli salvati. */
export function parseRunImport(j:any, stamp = Date.now()):RunWorkout[] {
  const l = Array.isArray(j) ? j : j?.runWorkouts || j?.workouts || j?.allenamenti || [j];
  return toArray(l).map((x:any, i:number)=>normalizeRunWorkout(x, i)).filter(Boolean).map((x:any, i:number)=>({...x, id:`rw-${stamp}-${i}`}));
}

/** Valori sempre validi (dati salvati, backup, impostazioni). */
export function normalizeRunPlan(p:any) {
  const d = RUN_PLAN_DEFAULT; const x = p && typeof p === 'object' ? p : {}; const workout = normalizeRunWorkout(x.workout);
  const kind = RUN_KINDS.some(k=>k.value === x.kind) ? x.kind : 'free';
  return {kind: kind === 'workout' && !workout ? 'free' : kind, km:between(x.km, d.km, 0.5, 100), min:between(x.min, d.min, 5, 600), paceSec:cleanPace(x.paceSec), workout};
}

export function workoutSteps(w:any):RunStep[] {
  const out:RunStep[] = []; const works = toArray(w?.blocks).reduce((a:number,b:any)=>a + b.repeat * toArray(b.steps).filter((s:any)=>s.kind === 'work').length, 0); let n = 0;
  toArray(w?.blocks).forEach((b:any)=>{ for (let i = 0; i < b.repeat; i++) toArray(b.steps).forEach((s:any)=>{
    if (s.kind === 'work') n++;
    out.push({...s, label: s.kind === 'work' && works > 1 ? `Veloce ${n} di ${works}` : stepLabel(s.kind), ...(s.kind === 'work' ? {rep:n} : {})});
  }); });
  // recupero subito prima del defaticamento, o alla fine: inutile
  return out.filter((s,i)=>!(s.kind === 'rest' && (i === out.length - 1 || out[i+1].kind === 'cooldown')));
}
export function runSteps(plan:any):RunStep[] {
  const p = normalizeRunPlan(plan);
  if (p.kind === 'distance') return [{kind:'goal', label:'Obiettivo', m:Math.round(p.km * 1000)}];
  if (p.kind === 'time') return [{kind:'goal', label:'Obiettivo', sec:p.min * 60}];
  return p.kind === 'workout' ? workoutSteps(p.workout) : [];
}
/** Durata e distanza stimate (i tratti senza passo contano a 6:00/km; veloce 5:00, recupero 7:30). */
export function workoutEstimate(w:any) {
  let sec = 0, m = 0; workoutSteps(w).forEach(s=>{ const pace = s.paceSec || (s.kind === 'work' ? 300 : s.kind === 'rest' ? 450 : 360); if (s.sec) { sec += s.sec; m += s.sec / pace * 1000; } else { m += s.m || 0; sec += (s.m || 0) / 1000 * pace; } });
  return {min:Math.round(sec / 60), km:Math.round(m / 100) / 10};
}
export const stepAmount = (s:any) => s.sec ? (s.sec % 60 ? (s.sec < 60 ? `${s.sec}″` : formatDuration(s.sec)) : `${s.sec / 60} min`) : s.m >= 1000 ? `${txt(s.m / 1000).replace('.', ',')} km` : `${s.m} m`;
export function describeWorkout(w:any) {
  return toArray(w?.blocks).map((b:any)=>{ const t = toArray(b.steps).map((s:any)=>`${stepAmount(s)} ${stepLabel(s.kind).toLowerCase()}${s.paceSec ? ` a ${formatPace(s.paceSec)}` : ''}`).join(' + '); return b.repeat > 1 ? `${b.repeat} × (${t})` : t; }).join(' · ');
}

export function runPlanLabel(plan:any) {
  const p = normalizeRunPlan(plan); const pace = p.paceSec ? ` a ${formatPace(p.paceSec)}/km` : '';
  if (p.kind === 'distance') return `${txt(p.km).replace('.', ',')} km${pace}`;
  if (p.kind === 'time') return `${p.min} minuti${pace}`;
  if (p.kind === 'workout') return p.workout!.name;
  return pace ? `Libera${pace}` : 'Corsa libera';
}
/** Passo medio dei tratti veloci (s/km): per confrontare lo stesso allenamento nel tempo. */
export function workPace(laps:any):number {
  const l = toArray(laps).filter((x:any)=>x.kind === 'work' && !x.skipped && x.m > 0); const m = l.reduce((a:number,x:any)=>a + x.m, 0);
  return m ? Math.round(l.reduce((a:number,x:any)=>a + x.sec, 0) / (m / 1000)) : 0;
}

/** Avanzamento: i = passo in corso, t0/d0 = secondi di movimento e metri a cui è iniziato, laps = passi finiti. */
export const RUN_PROGRESS = {i:0, t0:0, d0:0, laps:[] as any[]};
/** Porta avanti i passi fino a (sec, m). prev è il punto precedente: serve a trovare l'istante esatto del traguardo. */
export function advanceRun(steps:RunStep[], prog:any, sec:number, m:number, prev?:{sec:number, m:number}) {
  let p = {...RUN_PROGRESS, ...(prog || {})}; let from = prev || {sec:p.t0, m:p.d0};
  while (p.i < steps.length) {
    const s = steps[p.i]; let t = sec, d = m;
    if (s.sec) { const end = p.t0 + s.sec; if (sec < end) break; t = end; const f = sec > from.sec ? (end - from.sec) / (sec - from.sec) : 1; d = from.m + Math.min(1, Math.max(0, f)) * (m - from.m); }
    else { const end = p.d0 + (s.m || 0); if (m < end) break; d = end; const f = m > from.m ? (end - from.m) / (m - from.m) : 1; t = from.sec + Math.min(1, Math.max(0, f)) * (sec - from.sec); }
    d = Math.max(p.d0, d); t = Math.max(p.t0, t);
    p = {i:p.i + 1, t0:t, d0:d, laps:[...p.laps, {kind:s.kind, label:s.label, sec:Math.round(t - p.t0), m:Math.round(d - p.d0)}]};
    from = {sec:t, m:d};
  }
  return p;
}
/** "Salta": chiude il passo in corso dove sei. */
export function skipRunStep(steps:RunStep[], prog:any, sec:number, m:number) {
  const p = {...RUN_PROGRESS, ...(prog || {})}; const s = steps[p.i]; if (!s) return p;
  return {i:p.i + 1, t0:sec, d0:m, laps:[...p.laps, {kind:s.kind, label:s.label, sec:Math.round(sec - p.t0), m:Math.round(m - p.d0), skipped:true}]};
}
export function runStepView(steps:RunStep[], prog:any, sec:number, m:number) {
  const p = {...RUN_PROGRESS, ...(prog || {})}; const s = steps[p.i];
  if (!s) return {step:null, done:steps.length > 0, left:0, leftText:'', progress:1, next:null};
  const left = s.sec ? Math.max(0, p.t0 + s.sec - sec) : Math.max(0, p.d0 + (s.m || 0) - m); const full = s.sec || s.m || 1;
  return {step:s, done:false, left, leftText: s.sec ? formatDuration(Math.ceil(left)) : left >= 1000 ? `${(left/1000).toFixed(2).replace('.', ',')} km` : `${Math.ceil(left)} m`,
    progress:Math.min(1, Math.max(0, 1 - left / full)), next:steps[p.i + 1] || null};
}
export function spokenRunStep(s:RunStep|null|undefined) {
  if (!s) return '';
  const min = (x:number) => { const a = Math.floor(x/60), b = Math.round(x%60); return [a ? `${a} minut${a === 1 ? 'o' : 'i'}` : '', b ? `${b} secondi` : ''].filter(Boolean).join(' e '); };
  return `${s.label}, ${s.sec ? min(s.sec) : (s.m || 0) >= 1000 && (s.m || 0) % 1000 === 0 ? `${(s.m || 0)/1000} chilometr${s.m === 1000 ? 'o' : 'i'}` : `${s.m} metri`}${s.paceSec ? `, passo ${formatPace(s.paceSec).replace(':', ' e ')}` : ''}`;
}

/** Passo rispetto all'obiettivo, con 15 s/km di tolleranza. */
export function paceAdvice(cur:number, target:number, tol = 15):''|'rallenta'|'accelera' {
  if (!cur || !target) return '';
  return cur < target - tol ? 'rallenta' : cur > target + tol ? 'accelera' : '';
}

// ---------- Pausa automatica ----------
const good = (p:any) => Number.isFinite(p?.lat) && !(Number(p.acc) > 25);
/** Fermo da almeno 10 s: tutti i punti recenti entro 6 m. Restituisce l'istante in cui ti sei fermato, 0 se ti muovi. Senza segnale non decide. */
export function stoppedSince(fixes:any[], holdMs = 10000, radius = 6):number {
  const l = toArray(fixes).filter(good); const last = l[l.length-1]; if (!last || l.length < 4) return 0;
  let i = l.length - 1; while (i > 0 && haversine(l[i-1], last) <= radius) i--;
  return last.t - l[i].t >= holdMs ? l[i].t : 0;
}
/** Ripartito: più di 8 m dal punto in cui ti sei fermato. */
export function movedFrom(anchor:any, p:any, meters = 8) { return !!anchor && good(p) && haversine(anchor, p) > meters; }

// ---------- Record battuti ----------
/** Record battuti da una corsa rispetto alle statistiche precedenti (la prima misura non conta come record). */
export function runPrs(run:any, before:any, efforts:{m:number,label:string}[]) {
  const out:any[] = [];
  efforts.forEach(e=>{ const t = Number(run?.best?.[e.m]) || 0; const b = before?.best?.[e.m]?.sec; if (t && b && t < b) out.push({exercise:'Corsa', type:e.label, value:formatDuration(t)}); });
  if (before?.longest && run?.distanceKm > before.longest.km) out.push({exercise:'Corsa', type:'Più lunga', value:`${txt(run.distanceKm).replace('.', ',')} km`});
  return out;
}
