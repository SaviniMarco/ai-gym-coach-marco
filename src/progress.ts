// Miglioramenti nel tempo (forza, volume) e check del fisico. Funzioni pure, testate in tests/progress.test.ts.
import {
  addDays, dateFromKey, isCapped, isWorkSet, localDateKey, logVolume, memoryKey, mondayKey, mondayOf, parseWeight, sessionE1RM,
  setDistanceValue, setDurationValue, setRepsValue, setRoundsValue, setWeightValue, toArray, todayKey, txt, workoutVolume
} from './logic.ts';

const DAY = 86400000;
const time = (d:any) => new Date(d).getTime();
const r1 = (n:number) => Math.round(n * 10) / 10;
const avg = (l:number[]) => l.reduce((a,b)=>a+b, 0) / l.length;

export const PERIODS = [{weeks:4, label:'1 mese'}, {weeks:13, label:'3 mesi'}, {weeks:26, label:'6 mesi'}, {weeks:52, label:'1 anno'}, {weeks:0, label:'Tutto'}];
export function periodStart(weeks:number, now:any = new Date()) { return weeks ? addDays(now, -7 * weeks).getTime() : 0; }

/** Numero all'italiana: 82.5 → "82,5". */
export function it(n:any) { return n === null || n === undefined || !Number.isFinite(Number(n)) ? '-' : String(r1(Number(n))).replace('.', ','); }
export function signed(n:number, unit = '') { const v = r1(n); return `${v > 0 ? '+' : v < 0 ? '−' : ''}${it(Math.abs(v))}${unit}`; }

// ---------- Andamento per esercizio ----------
export type Point = {t:number, v:number};
export type Metric = {key:string, label:string, unit:string, lowerBetter?:boolean, isTime?:boolean};
const M:Record<string, Metric> = {
  e1rm: {key:'e1rm', label:'1RM stimato', unit:'kg'},
  weight: {key:'weight', label:'Peso massimo', unit:'kg'},
  volume: {key:'volume', label:'Volume', unit:'kg'},
  reps: {key:'reps', label:'Ripetizioni', unit:'rip.'},
  duration: {key:'duration', label:'Tempo', unit:'', isTime:true},
  faster: {key:'faster', label:'Tempo', unit:'', isTime:true, lowerBetter:true},
  distance: {key:'distance', label:'Distanza', unit:'km'},
  rounds: {key:'rounds', label:'Round', unit:'round'}
};
const top = (work:any[], f:(x:any)=>number) => Math.max(0, ...work.map(f));
const low = (work:any[], f:(x:any)=>number) => { const l = work.map(f).filter(x=>x > 0); return l.length ? Math.min(...l) : 0; };

function metricValue(key:string, log:any[]):number {
  const work = toArray(log).filter(isWorkSet);
  switch (key) {
    case 'e1rm': return sessionE1RM(log);
    case 'weight': return top(work, setWeightValue);
    case 'volume': return Math.round(logVolume(log));
    case 'reps': return top(work, setRepsValue);
    case 'duration': return top(work, setDurationValue);
    case 'faster': return low(work.filter((x:any)=>!isCapped(x)), setDurationValue);
    case 'distance': return top(work, setDistanceValue);
    case 'rounds': return top(work, setRoundsValue);
    default: return 0;
  }
}

/** Un punto per giorno (il valore migliore), dal più vecchio al più recente. */
export function seriesOf(entries:any[], metric:Metric):Point[] {
  const byDay = new Map<string, Point>();
  toArray(entries).forEach((h:any)=>{
    const v = metricValue(metric.key, h.log); const t = time(h.date);
    if (!(v > 0) || !Number.isFinite(t)) return;
    const k = localDateKey(h.date); const cur = byDay.get(k);
    if (!cur || (metric.lowerBetter ? v < cur.v : v > cur.v)) byDay.set(k, {t, v});
  });
  return Array.from(byDay.values()).sort((a,b)=>a.t - b.t);
}

const varies = (pts:Point[]) => new Set(pts.map(p=>p.v)).size > 1;
/** Metriche che hanno senso per l'esercizio, la prima è la principale. */
export function metricsFor(entries:any[]):Metric[] {
  const list = toArray(entries); const last = list.reduce((a:any,h:any)=>!a || time(h.date) > time(a.date) ? h : a, null);
  const mode = txt(last?.trackingMode, 'weight_reps');
  const forTime = last?.wod?.format === 'for_time' || txt(last?.type).toLowerCase() === 'for_time';
  const has = (m:Metric) => seriesOf(list, m).length > 0;
  let ms:Metric[];
  if (mode === 'weight_reps') ms = [M.e1rm, M.weight, M.volume];
  else if (mode === 'reps') ms = [M.reps];
  else if (forTime) ms = [M.faster];
  else if (mode === 'duration') ms = [M.duration];
  else {
    const main = mode === 'distance_time' ? M.distance : M.rounds;
    // stessi round (o stessi km) ogni volta: il miglioramento si vede nel tempo
    ms = varies(seriesOf(list, main)) || !has(M.faster) ? [main, M.faster] : [M.faster, main];
  }
  return ms.filter(has);
}

/** Partenza e adesso: con almeno 4 sedute media delle prime 2 e delle ultime 2, così una giornata storta non falsa il confronto. */
export function compare(points:Point[], lowerBetter = false) {
  if (points.length < 2) return null;
  const n = points.length >= 4 ? 2 : 1;
  const from = avg(points.slice(0, n).map(p=>p.v)), to = avg(points.slice(-n).map(p=>p.v));
  const pct = from ? (to - from) / from * 100 : 0;
  const gain = lowerBetter ? -pct : pct;
  return {from, to, pct: r1(pct), gain: r1(gain), status: gain >= 2 ? 'up' : gain <= -2 ? 'down' : 'flat'};
}

/** Riscaldamento, mobilità e defaticamento non sono esercizi su cui migliorare. */
const isPrep = (h:any) => /^(warmup|cooldown|mobility)$/i.test(txt(h?.type)) || /^(riscaldamento|defaticamento|mobilit|stretching)/i.test(txt(h?.exercise).trim());

export function exerciseTrends(history:any[], weeks:number, now:any = new Date()) {
  const from = periodStart(weeks, now);
  const groups = new Map<string, any[]>();
  toArray(history).forEach((h:any)=>{
    if (h?.kind !== 'exercise' || isPrep(h) || !toArray(h.log).some(isWorkSet) || time(h.date) < from) return;
    const k = memoryKey(h); if (!k) return;
    if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(h);
  });
  return Array.from(groups.entries()).map(([key, entries])=>{
    const metric = metricsFor(entries)[0]; if (!metric) return null;
    const points = seriesOf(entries, metric);
    const last = entries.reduce((a:any,h:any)=>!a || time(h.date) > time(a.date) ? h : a, null);
    return {key, name: txt(last.exercise), entry: last, metric, points, muscle: txt(toArray(last.muscles)[0]), sessions: points.length, change: compare(points, metric.lowerBetter)};
  }).filter(Boolean).sort((a:any,b:any)=>(b.change ? 1 : 0) - (a.change ? 1 : 0) || (b.change?.gain ?? 0) - (a.change?.gain ?? 0) || b.sessions - a.sessions) as any[];
}

/**
 * Indice della forza: 100 = inizio del periodo. Ogni settimana si muove della variazione media del 1RM stimato
 * degli esercizi già presenti la settimana prima: aggiungere o togliere esercizi non lo fa saltare.
 */
export function strengthIndex(history:any[], fromMs:number, now:any = new Date()) {
  const per = new Map<string, Map<string, number>>();
  toArray(history).forEach((h:any)=>{
    if (h?.kind !== 'exercise' || txt(h.trackingMode, 'weight_reps') !== 'weight_reps' || time(h.date) < fromMs || time(h.date) > time(now)) return;
    const v = sessionE1RM(h.log); if (!(v > 0)) return;
    const k = memoryKey(h), w = mondayKey(h.date);
    if (!per.has(k)) per.set(k, new Map());
    const m = per.get(k)!; m.set(w, Math.max(v, m.get(w) || 0));
  });
  const weeks = Array.from(new Set(Array.from(per.values()).flatMap(m=>Array.from(m.keys())))).sort();
  const tracked = Array.from(per.values()).filter(m=>m.size > 1);
  if (weeks.length < 2 || !tracked.length) return {points: [] as Point[], pct: null as number|null, exercises: tracked.length};
  const cur = new Map<any, number>(); let idx = 100; const points:Point[] = [];
  weeks.forEach((w, i)=>{
    const logs:number[] = [];
    tracked.forEach(m=>{
      const prev = cur.get(m), v = m.get(w);
      if (prev) logs.push(v ? Math.log(v / prev) : 0);
      if (v) cur.set(m, v);
    });
    if (i && logs.length) idx *= Math.exp(avg(logs));
    points.push({t: dateFromKey(w).getTime(), v: r1(idx)});
  });
  return {points, pct: r1(idx - 100), exercises: tracked.length};
}

/** Volume e sedute per settimana; le settimane vuote valgono 0, tranne quella in corso. */
export function weeklyVolume(history:any[], weeks:number, now:any = new Date()) {
  const ws = toArray(history).filter((h:any)=>h?.kind === 'workout' && time(h.date) >= periodStart(weeks, now) && time(h.date) <= time(now));
  if (!ws.length) return [];
  const by:any = {}; ws.forEach((w:any)=>{ const k = mondayKey(w.date); (by[k] = by[k] || {volume:0, sessions:0}); by[k].volume += Number(w.volume) || workoutVolume(w); by[k].sessions++; });
  const out:any[] = []; const end = mondayKey(now);
  for (let d = mondayOf(ws.reduce((a:any,w:any)=>time(w.date) < time(a.date) ? w : a).date); ; d = addDays(d, 7)) {
    const k = localDateKey(d); if (k > end || (k === end && !by[k])) break; // la settimana appena iniziata non è un calo
    out.push({t: dateFromKey(k).getTime(), v: Math.round(by[k]?.volume || 0), sessions: by[k]?.sessions || 0});
  }
  return out;
}

// ---------- Check del fisico ----------
export const BODY_FIELDS = [
  {key:'weight', label:'Peso', unit:'kg', min:30, max:300},
  {key:'waist', label:'Vita', unit:'cm', min:40, max:200, how:'all’altezza dell’ombelico, senza tirare la pancia'},
  {key:'fat', label:'Massa grassa', unit:'%', min:3, max:65, how:'dalla bilancia o dalla plicometria, sempre lo stesso strumento'},
  {key:'chest', label:'Torace', unit:'cm', min:50, max:200, how:'all’altezza dei capezzoli, a fine espirazione'},
  {key:'shoulders', label:'Spalle', unit:'cm', min:60, max:220, how:'nel punto più largo'},
  {key:'arm', label:'Braccio', unit:'cm', min:15, max:80, how:'contratto, sempre lo stesso braccio'},
  {key:'hips', label:'Fianchi', unit:'cm', min:50, max:220, how:'nel punto più largo dei glutei'},
  {key:'thigh', label:'Coscia', unit:'cm', min:25, max:120, how:'a metà coscia, sempre la stessa gamba'},
  {key:'calf', label:'Polpaccio', unit:'cm', min:15, max:80, how:'nel punto più largo'}
];
export const bodyField = (k:string) => BODY_FIELDS.find(f=>f.key === k)!;
export const POSES = [{value:'fronte', label:'Fronte'}, {value:'lato', label:'Lato'}, {value:'retro', label:'Retro'}];

/** Controlla una bozza: restituisce i valori puliti oppure il primo errore. */
export function parseCheck(draft:any):{values:any, error:string} {
  const values:any = {};
  for (const f of BODY_FIELDS) {
    const raw = txt(draft?.[f.key]).trim(); if (!raw) { values[f.key] = ''; continue; }
    const n = parseWeight(raw);
    if (n === null || n < f.min || n > f.max) return {values, error: `${f.label}: ${raw} ${f.unit} non è un valore plausibile (tra ${f.min} e ${f.max}).`};
    values[f.key] = String(r1(n));
  }
  if (!BODY_FIELDS.some(f=>values[f.key])) return {values, error:'Inserisci almeno una misura.'};
  return {values, error:''};
}

/** Salva un check: aggiorna quello modificato, oppure si unisce a quello dello stesso giorno (i campi vuoti non cancellano). */
export function upsertCheck(list:any[], check:any):any[] {
  const day = localDateKey(check.date); const l = toArray(list);
  const editing = l.find((m:any)=>m.id === check.id);
  const same = l.find((m:any)=>m.id !== check.id && localDateKey(m.date) === day);
  let next = check;
  if (editing) next = {...editing, ...check};
  if (same) { next = {...same}; Object.entries({...(editing || {}), ...check}).forEach(([k, v])=>{ if (k !== 'id' && k !== 'date' && v !== '' && v != null) next[k] = v; }); }
  return [next, ...l.filter((m:any)=>m.id !== check.id && m.id !== next.id)].sort((a:any,b:any)=>time(b.date) - time(a.date));
}

/** Evoluzione dal punto di partenza: per ogni misura partenza, adesso, differenza e serie per il grafico. */
export function bodyEvolution(metrics:any[], startId = '') {
  const all = toArray(metrics).filter((m:any)=>Number.isFinite(time(m?.date))).sort((a:any,b:any)=>time(a.date) - time(b.date));
  const start = all.find((m:any)=>m.id === startId) || all[0] || null;
  const list = start ? all.slice(all.indexOf(start)) : [];
  const last = list[list.length-1] || null;
  const fields = BODY_FIELDS.map(f=>{
    const points:Point[] = list.map((m:any)=>({t:time(m.date), v:parseWeight(m[f.key]) || 0})).filter(p=>p.v > 0);
    if (!points.length) return null;
    const a = points[0], b = points[points.length-1], p = points[points.length-2];
    return {...f, points, from:a.v, to:b.v, delta:r1(b.v - a.v), lastDelta: p ? r1(b.v - p.v) : null, fromDate:a.t, toDate:b.t};
  }).filter(Boolean) as any[];
  return {start, last, checks:list.length, days: start ? Math.round((time(last.date) - time(start.date)) / DAY) : 0, fields};
}

/** kg a settimana nelle ultime 6 settimane (retta dei minimi quadrati). Servono almeno 3 pesate su 14 giorni. */
export function weeklyRate(points:Point[]):number|null {
  if (!points.length) return null;
  const end = points[points.length-1].t; const l = points.filter(p=>p.t >= end - 42 * DAY);
  if (l.length < 3 || end - l[0].t < 14 * DAY) return null;
  const mx = avg(l.map(p=>p.t)), my = avg(l.map(p=>p.v));
  const den = l.reduce((a,p)=>a + (p.t - mx) ** 2, 0);
  return Math.round(l.reduce((a,p)=>a + (p.t - mx) * (p.v - my), 0) / den * 7 * DAY * 100) / 100;
}

/** Avanzamento verso il peso obiettivo; settimane stimate solo se il ritmo va nella direzione giusta. */
export function goalProgress(weight:any, goalRaw:any) {
  const goal = parseWeight(goalRaw); if (!weight || !goal || goal < 30 || goal > 300) return null;
  const missing = r1(goal - weight.to); const total = goal - weight.from;
  const reached = Math.abs(missing) < 0.05 || (total !== 0 && Math.sign(missing) !== Math.sign(total));
  const pct = reached ? 100 : total ? Math.max(0, Math.min(100, Math.round((weight.to - weight.from) / total * 100))) : 0;
  const rate = weeklyRate(weight.points);
  const weeks = !reached && rate && Math.abs(rate) >= 0.1 && Math.sign(rate) === Math.sign(missing) ? Math.ceil(missing / rate) : null;
  return {goal, missing, reached, pct, weeks: weeks && weeks <= 52 ? weeks : null};
}

/** Quando rifare il check. every = giorni tra un check e l'altro, 0 = nessun promemoria. */
export function checkDue(metrics:any[], every:number, today = todayKey()) {
  if (!every) return null;
  const last = toArray(metrics).reduce((a:any,m:any)=>!a || time(m.date) > time(a.date) ? m : a, null);
  if (!last) return {first:true, days:0, due:true};
  const days = Math.round((dateFromKey(today).getTime() - dateFromKey(localDateKey(last.date)).getTime()) / DAY);
  return {first:false, days, due: days >= every, inDays: Math.max(0, every - days)};
}

/** Lettura incrociata di peso, vita e forza dalla partenza. Solo dopo 14 giorni; niente se i dati non dicono nulla di chiaro. */
export function bodyInsights(evo:any, strengthPct:number|null):{tone:'good'|'warn', text:string}[] {
  if (!evo?.start || evo.days < 14) return [];
  const f = (k:string) => evo.fields.find((x:any)=>x.key === k && x.points.length > 1);
  const w = f('weight'), v = f('waist'); const out:any[] = [];
  const s = strengthPct; const sTxt = s === null ? '' : `forza ${signed(s, '%')}`;
  if (w && v && s !== null && w.delta <= -1 && v.delta <= -1 && s >= -2) out.push({tone:'good', text:`Peso ${signed(w.delta)} kg, vita ${signed(v.delta)} cm, ${sTxt}: stai perdendo soprattutto grasso e la forza tiene.`});
  else if (w && v && s !== null && Math.abs(w.delta) < 1 && v.delta <= -1 && s >= 2) out.push({tone:'good', text:`Peso quasi fermo ma vita ${signed(v.delta)} cm e ${sTxt}: è ricomposizione, la bilancia da sola non lo mostra.`});
  else if (w && s !== null && w.delta <= -1 && s <= -5) out.push({tone:'warn', text:`Peso ${signed(w.delta)} kg ma ${sTxt}: potresti perdere anche muscolo. Controlla proteine, calorie e recupero.`});
  else if (w && v && w.delta >= 1 && v.delta >= 2) out.push({tone:'warn', text:`Peso ${signed(w.delta)} kg e vita ${signed(v.delta)} cm: una parte dell’aumento è grasso.`});
  else if (w && v && w.delta >= 1 && v.delta <= 0.5) out.push({tone:'good', text:`Peso ${signed(w.delta)} kg con la vita ferma${s !== null && s > 0 ? ` e ${sTxt}` : ''}: aumento pulito.`});
  const rate = w ? weeklyRate(w.points) : null;
  if (w && rate !== null && rate < -w.to * 0.01) out.push({tone:'warn', text:`Stai scendendo di ${it(-rate)} kg a settimana, oltre l’1% del peso: rallentare aiuta a non perdere muscolo.`});
  return out;
}
