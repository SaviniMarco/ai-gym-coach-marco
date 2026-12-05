// Logica pura (senza React): normalizzazione JSON, calcoli serie, record e date.
// Nessun import: il file è testabile con `npm test`.

export function toArray(v:any):any[] { return Array.isArray(v) ? v : []; }
export function txt(v:any, fallback='') { return String(v ?? fallback); }
export function num(v:any, fallback=0) { const n = Number(v); return Number.isFinite(n) ? n : fallback; }

// ---------- Date (sempre ora locale, mai UTC) ----------
export function localDateKey(dateInput:any = new Date()) {
  const d = new Date(dateInput);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function todayKey() { return localDateKey(new Date()); }
export function mondayOf(dateInput:any) {
  const d = new Date(dateInput);
  d.setHours(0,0,0,0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
export function mondayKey(dateInput:any) { return localDateKey(mondayOf(dateInput)); }
export function addDays(dateInput:any, days:number) { const d = new Date(dateInput); d.setDate(d.getDate()+days); return d; }
export function dateFromKey(key:string) { const [y,m,d] = key.split('-').map(Number); return new Date(y, (m||1)-1, d||1, 12, 0, 0); }
const WEEKDAYS = ['Dom','Lun','Mar','Mer','Gio','Ven','Sab'];
export function weekdayShort(dateInput:any) { return WEEKDAYS[new Date(dateInput).getDay()]; }
export function formatDate(dateInput:any) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '-';
  return `${weekdayShort(d)} ${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}
export function fmt(seconds:number) {
  const s = Math.max(0, Math.round(seconds));
  return String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
}

// ---------- Normalizzazione JSON importato ----------
export const TRACKING_ALLOWED = ['weight_reps','reps','duration','distance_time','rounds_time'];

function looksLikeExercise(o:any) {
  if (!o || typeof o !== 'object') return false;
  return !!(o.exerciseName || o.name || o.title || o.equipmentName || o.equipment || o.sets || o.reps || o.targetMuscles || o.muscles);
}

function trackingOf(mode:string, src:any = {}) {
  return {
    mode,
    weightUnit: txt(src?.weightUnit,'kg'),
    repsUnit: txt(src?.repsUnit,'reps'),
    durationUnit: txt(src?.durationUnit,'sec'),
    distanceUnit: txt(src?.distanceUnit,'km'),
    roundsUnit: txt(src?.roundsUnit,'round')
  };
}

export function inferTracking(b:any, circuitLength:number = 0) {
  const explicit = txt(b?.tracking?.mode || b?.trackingMode || b?.metricMode).toLowerCase();
  if (TRACKING_ALLOWED.includes(explicit)) return trackingOf(explicit, b?.tracking);
  const type = txt(b?.type || b?.category).toLowerCase();
  const equipment = txt(b?.equipmentName || b?.equipment || b?.machine || b?.tool || b?.attrezzo).toLowerCase();
  const repsText = txt(b?.reps || b?.ripetizioni || b?.duration || b?.time).toLowerCase();
  if (circuitLength || type.includes('circuit')) return trackingOf('rounds_time');
  if (type.includes('cardio') || /tapis|treadmill|bike|cyclette|rower|vogatore|ellittica/.test(equipment) || b?.distance || b?.distanceKm) return trackingOf('distance_time');
  if (b?.duration || b?.time || /\d\s*(sec|min|second|minut|")/.test(repsText)) return trackingOf('duration');
  if (type.includes('body') || /corpo libero/.test(equipment)) return trackingOf('reps');
  return trackingOf('weight_reps');
}

function normalizeExerciseCore(b:any, pathId:string, includeAlternatives:boolean):any {
  const circuit = toArray(b?.circuit || b?.round || b?.items).map((c:any) => ({
    exerciseName: txt(c?.exerciseName || c?.name || c?.title),
    reps: txt(c?.reps || c?.duration || c?.time || c?.value)
  }));
  const type = txt(b?.type || b?.category || (circuit.length ? 'circuit' : 'strength'), 'strength');
  const labelSource = b?.imageLabel || b?.label || b?.exerciseName || b?.name || b?.title || 'EX';
  const tracking = inferTracking({...b,type}, circuit.length);
  const alternatives = includeAlternatives ? toArray(b?.alternatives || b?.alternativeExercises || b?.substitutions || b?.alternative).slice(0,8).map((a:any,i:number)=>{
    const alt = normalizeExerciseCore(a, `${pathId}-alt-${i+1}`, false);
    return {...alt, reason:txt(a?.reason || a?.useWhen || a?.why || 'Alternativa equivalente')};
  }) : [];
  const repsRaw = b?.reps ?? b?.ripetizioni ?? b?.duration ?? b?.time;
  return {
    type,
    id: txt(b?.id || pathId),
    baseExerciseId: txt(b?.baseExerciseId),
    exerciseName: txt(b?.exerciseName || b?.name || b?.title, 'Esercizio'),
    equipmentName: txt(b?.equipmentName || b?.equipment || b?.machine || b?.tool || b?.attrezzo),
    brand: txt(b?.brand),
    line: txt(b?.line),
    imageUrl: txt(b?.imageUrl || b?.image || b?.photoUrl),
    localImageUri: txt(b?.localImageUri),
    imageLabel: txt(labelSource).replace(/[^A-Za-z0-9]/g,'').slice(0,4).toUpperCase() || 'EX',
    targetMuscles: toArray(b?.targetMuscles || b?.muscles || b?.muscoli).map((x:any)=>txt(x)).filter(Boolean),
    sets: Math.max(1, num(b?.sets ?? b?.series ?? b?.serie, circuit.length ? 1 : 3) || 1),
    reps: repsRaw === undefined || repsRaw === null || repsRaw === '' ? (circuit.length ? 'round' : '8-12') : txt(repsRaw),
    targetWeight: txt(b?.targetWeight ?? b?.weight ?? b?.peso, type === 'bodyweight' ? 'corpo libero' : ''),
    targetDurationSec: num(b?.targetDurationSec ?? b?.durationSec, 0),
    targetDistanceKm: Number(b?.targetDistanceKm ?? b?.distanceKm ?? 0) || 0,
    targetRounds: num(b?.targetRounds ?? b?.rounds, 0),
    restSeconds: Math.max(0, num(b?.restSeconds ?? b?.rest ?? b?.recuperoSecondi ?? b?.recupero, 60)),
    execution: txt(b?.execution || b?.instructions || b?.howTo || b?.description),
    notes: txt(b?.notes || b?.note),
    supersetGroup: txt(b?.supersetGroup),
    tracking,
    alternatives,
    circuit
  };
}

export function normalizeExercise(b:any, pathId:string) { return normalizeExerciseCore(b, pathId, true); }

function extractBlocks(day:any, base:string) {
  const raw = day?.blocks || day?.exercises || day?.items || day?.workout || day?.exerciseList || day?.allenamento;
  if (Array.isArray(raw) && raw.length) return raw.map((b:any, i:number)=>normalizeExercise(b, `${base}-ex-${i+1}`));
  if (Array.isArray(day?.circuit) && day.circuit.length) return [normalizeExercise(day, `${base}-circuit`)];
  for (const v of Object.values(day || {})) {
    if (Array.isArray(v) && v.some(looksLikeExercise)) return v.map((b:any, j:number)=>normalizeExercise(b, `${base}-auto-${j+1}`));
  }
  return [];
}

function extractDays(program:any) {
  const candidates = program?.days || program?.workouts || program?.sessions || program?.trainingDays || program?.giorni || program?.allenamenti;
  if (Array.isArray(candidates) && candidates.length) return candidates;
  if (Array.isArray(program?.weeks)) {
    const out:any[] = [];
    program.weeks.forEach((w:any, wi:number) => {
      toArray(w?.days || w?.workouts || w?.sessions).forEach((d:any, di:number)=>out.push({...d, name: d?.name || d?.title || `Settimana ${wi+1} - Giorno ${di+1}`}));
    });
    if (out.length) return out;
  }
  for (const v of Object.values(program || {})) {
    if (Array.isArray(v) && v.some((x:any)=>Array.isArray(x?.blocks) || Array.isArray(x?.exercises) || Array.isArray(x?.circuit))) return v;
  }
  return [];
}

export const BUNDLE_SCHEMAS = ['ai_gym_coach_bundle_v3','ai_gym_coach_bundle_v4','ai_gym_backup_v1','ai_gym_backup_v2'];

export function normalizeBundle(input:any):any {
  if (!input || typeof input !== 'object') throw new Error('JSON vuoto o non leggibile.');
  if (input.schema && !BUNDLE_SCHEMAS.includes(input.schema)) throw new Error(`Schema "${input.schema}" non compatibile.`);
  if ((input.schema === 'ai_gym_backup_v1' || input.schema === 'ai_gym_backup_v2') && input.bundle) return normalizeBundle(input.bundle);

  const rawPrograms = input.programs || input.schede || input.plans || input.workoutPrograms || input.trainingPrograms;
  let sourcePrograms = Array.isArray(rawPrograms) ? rawPrograms : [];
  if (!sourcePrograms.length && (input.days || input.workouts || input.sessions || input.weeks)) {
    sourcePrograms = [{ id:'program-1', title: input.title || input.name || 'Scheda 1', ...input }];
  }
  if (!sourcePrograms.length) throw new Error('Non trovo programmi/schede nel JSON.');

  const usedIds = new Set<string>();
  const programs = sourcePrograms.map((p:any, pi:number) => {
    const days = extractDays(p).map((d:any, di:number) => {
      const blocks = extractBlocks(d, `p${pi+1}-d${di+1}`).map((b:any, bi:number) => {
        // id duplicati rompono record e storico: li rendo univoci
        let id = b.id;
        if (usedIds.has(id)) id = `${id}-${pi+1}-${di+1}-${bi+1}`;
        usedIds.add(id);
        return {...b, id};
      });
      return { name: txt(d?.name || d?.title || d?.dayName, `Giorno ${di+1}`), blocks };
    });
    return {
      id: txt(p?.id, `program-${pi+1}`),
      title: txt(p?.title || p?.name, `Scheda ${pi+1}`),
      durationWeeks: num(p?.durationWeeks || p?.weeks, 4),
      goal: txt(p?.goal || p?.objective),
      style: txt(p?.style || p?.type, 'custom'),
      days
    };
  });

  return { schema: 'ai_gym_coach_bundle_v4', createdAt: txt(input.createdAt, new Date().toISOString()), athlete: input.athlete || {}, programs };
}

// ---------- Valori serie ----------
export function parseWeight(v:any):number|null { const m = String(v ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; }
export function numericString(v:any) { const n = parseWeight(v); return n === null ? '' : String(n); }
export function parseDurationTarget(v:any) {
  if (typeof v === 'number') return Math.max(0, Math.round(v));
  const t = txt(v).toLowerCase();
  const min = t.match(/(\d+(?:[.,]\d+)?)\s*(?:min|minuti|minute|')/);
  const sec = t.match(/(\d+(?:[.,]\d+)?)\s*(?:s|sec|secondi|second|")/);
  if (min || sec) return Math.round((min ? Number(min[1].replace(',','.'))*60 : 0) + (sec ? Number(sec[1].replace(',','.')) : 0));
  const n = parseWeight(t); return n === null ? 0 : Math.round(n);
}
/** Range di ripetizioni dal testo di programmazione: "8-10" → {low:8, high:10}; "12" → {12,12}. */
export function repRange(v:any) {
  const t = txt(v);
  if (/sec|min|"|'/.test(t.toLowerCase())) return null;
  const m = t.match(/(\d+)\s*(?:-|–|÷|a)\s*(\d+)/);
  if (m) return {low:Number(m[1]), high:Number(m[2])};
  const n = t.match(/\d+/);
  return n ? {low:Number(n[0]), high:Number(n[0])} : null;
}
export function setWeightValue(x:any) { return parseWeight(x?.weightKg ?? x?.kg) || 0; }
export function setRepsValue(x:any) { return parseWeight(x?.reps ?? x?.repsDone) || 0; }
/** Durata da testo libero: "90", "1:30", "1'30", "2 min" → secondi. */
export function parseDurationInput(v:any):number {
  if (typeof v === 'number') return Math.max(0, Math.round(v));
  const t = txt(v).trim();
  const mmss = t.match(/^(\d+)\s*[:'.]\s*(\d{1,2})$/);
  if (mmss) return Number(mmss[1])*60 + Number(mmss[2]);
  if (/min|sec|"/.test(t.toLowerCase())) return parseDurationTarget(t);
  return Math.max(0, Math.round(parseWeight(t) || 0));
}
export function setDurationValue(x:any) { return parseDurationInput(x?.durationSec); }
export function setDistanceValue(x:any) { return parseWeight(x?.distanceKm) || 0; }
export function setRoundsValue(x:any) { return parseWeight(x?.rounds) || 0; }
export function isWorkSet(x:any) { return !!x?.done && x?.setType !== 'warmup'; }
/** Volume (kg × rip.) delle sole serie di lavoro completate: il riscaldamento non conta. */
export function logVolume(log:any) { return toArray(log).filter(isWorkSet).reduce((a:number,x:any)=>a + setWeightValue(x)*setRepsValue(x), 0); }
export function workoutVolume(w:any) { return toArray(w?.exercises).reduce((a:number,e:any)=>a + logVolume(e?.log), 0); }

export function serializeSet(x:any, tracking:any) {
  return {
    set: Number(x?.set) || 0,
    setType: txt(x?.setType,'work'),
    done: !!x?.done,
    weightKg: setWeightValue(x) || null,
    reps: setRepsValue(x) || null,
    durationSec: setDurationValue(x) || null,
    distanceKm: setDistanceValue(x) || null,
    rounds: setRoundsValue(x) || null,
    rpe: parseWeight(x?.rpe) || null,
    note: txt(x?.note ?? x?.fatigue),
    trackingMode: txt(tracking?.mode,'weight_reps')
  };
}

export function estimate1RM(weight:any, reps:any) {
  const w = parseWeight(weight); const r = parseWeight(reps);
  if (!w || !r || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round((w * (1 + r / 30)) * 10) / 10;
}

export function exerciseKey(ex:any) { return txt(ex?.baseExerciseId || ex?.exerciseId || ex?.id); }
export function flattenBlocks(program:any):any[] { return toArray(program?.days).reduce((acc:any[], d:any)=>acc.concat(toArray(d.blocks)), []); }

function roundHalf(n:number) { return Math.round(n*2)/2; }

/**
 * Record per esercizio dopo una sessione.
 * - last*: valori della sessione (serie di lavoro)
 * - best*: massimi di sempre (sessione vs record precedente)
 * - nextSuggestedWeight: doppia progressione → aumenta solo se tutte le serie hanno raggiunto il top del range
 */
export function computeRecord(ex:any, previous:any = null) {
  const work = toArray(ex?.log).filter(isWorkSet);
  const mode = txt(ex?.tracking?.mode || work[0]?.trackingMode, 'weight_reps');
  const reps = work.map(setRepsValue).filter(Boolean);
  const durations = work.map(setDurationValue).filter(Boolean);
  const distances = work.map(setDistanceValue).filter(Boolean);
  const rounds = work.map(setRoundsValue).filter(Boolean);
  const pairs = work.map((x:any)=>({w:setWeightValue(x), r:setRepsValue(x)})).filter((x:any)=>x.w>0 && x.r>0);
  const top = pairs.reduce((m:any,x:any)=>(!m || x.w>m.w || (x.w===m.w && x.r>m.r)) ? x : m, null);

  const sessionBestWeight = top ? top.w : 0;
  const sessionBestVolumeSet = pairs.reduce((m:number,x:any)=>Math.max(m,x.w*x.r),0);
  const session1RM = pairs.reduce((m:number,x:any)=>Math.max(m,estimate1RM(x.w,x.r)),0);
  const sessionBestReps = reps.length ? Math.max(...reps) : 0;
  const sessionBestDuration = durations.length ? Math.max(...durations) : 0;
  const sessionBestDistance = distances.length ? Math.max(...distances) : 0;
  const sessionBestRounds = rounds.length ? Math.max(...rounds) : 0;

  const prev = previous || {};
  const had = (k:string) => Number(prev[k]) > 0;
  const prs = {
    weight: had('bestWeight') && sessionBestWeight > Number(prev.bestWeight),
    oneRM: had('estimated1RM') && session1RM > Number(prev.estimated1RM),
    setVolume: had('bestVolumeSet') && sessionBestVolumeSet > Number(prev.bestVolumeSet),
    reps: mode !== 'weight_reps' && had('bestReps') && sessionBestReps > Number(prev.bestReps),
    duration: had('bestDurationSec') && sessionBestDuration > Number(prev.bestDurationSec),
    distance: had('bestDistanceKm') && sessionBestDistance > Number(prev.bestDistanceKm)
  };

  const failed = work.some((x:any)=>txt(x.note ?? x.fatigue).toLowerCase().includes('fall') || x.setType==='failure' || Number(x.rpe)>=10);
  const range = repRange(ex?.reps ?? ex?.targetReps);
  const w = sessionBestWeight || parseWeight(ex?.targetWeight) || 0;
  let next = w ? String(w) : '';
  let reason = 'mantieni';
  if (mode === 'weight_reps' && w) {
    const topSets = pairs.filter((x:any)=>x.w === w);
    if (failed) { next = String(roundHalf(w*0.95)); reason = 'serie a cedimento/fallita: scala leggermente'; }
    else if (range && topSets.length && topSets.every((x:any)=>x.r >= range.high)) { next = String(roundHalf(Math.max(w+1, w*1.025))); reason = `top del range (${range.high}) raggiunto: aumenta`; }
    else if (range) { reason = `stesso peso, punta a ${range.high} rip. in tutte le serie`; }
    else if (reps.length) { next = String(roundHalf(Math.max(w+1, w*1.025))); reason = 'progressione prudente'; }
  } else if (mode !== 'weight_reps') reason = 'migliora la metrica principale';

  return {
    trackingMode: mode,
    lastWeight: top ? top.w : null,
    lastReps: top ? top.r : (reps.length ? reps[reps.length-1] : null),
    lastDurationSec: durations.length ? durations[durations.length-1] : null,
    lastDistanceKm: distances.length ? distances[distances.length-1] : null,
    lastRounds: rounds.length ? rounds[rounds.length-1] : null,
    bestWeight: Math.max(sessionBestWeight, Number(prev.bestWeight)||0),
    bestReps: Math.max(sessionBestReps, Number(prev.bestReps)||0),
    bestDurationSec: Math.max(sessionBestDuration, Number(prev.bestDurationSec)||0),
    bestDistanceKm: Math.max(sessionBestDistance, Number(prev.bestDistanceKm)||0),
    bestRounds: Math.max(sessionBestRounds, Number(prev.bestRounds)||0),
    bestVolumeSet: Math.max(sessionBestVolumeSet, Number(prev.bestVolumeSet)||0),
    estimated1RM: Math.max(session1RM, Number(prev.estimated1RM)||0),
    sessions: (Number(prev.sessions)||0) + 1,
    exerciseName: txt(ex?.exerciseName || ex?.exercise || prev.exerciseName),
    nextSuggestedWeight: next,
    reason,
    prs,
    updatedAt: txt(ex?.completedAt || ex?.date, new Date().toISOString())
  };
}

/** Ricostruisce tutti i record dallo storico (dal più vecchio al più recente). Fonte unica di verità. */
export function rebuildRecords(history:any[]) {
  const out:any = {};
  toArray(history)
    .filter((h:any)=>h?.kind === 'exercise' && toArray(h.log).length)
    .sort((a:any,b:any)=>new Date(a.date||0).getTime() - new Date(b.date||0).getTime())
    .forEach((h:any)=>{
      const key = exerciseKey(h);
      if (!key) return;
      const ex = {tracking:{mode: txt(h.trackingMode || h.log?.[0]?.trackingMode, 'weight_reps')}, log:h.log, reps:h.targetReps, targetWeight:'', exerciseName:h.exercise, date:h.date};
      out[key] = computeRecord(ex, out[key]);
    });
  return out;
}

export function prList(exerciseName:string, rec:any) {
  const p = rec?.prs || {}; const out:any[] = [];
  if (p.weight) out.push({exercise:exerciseName, type:'Peso', value:`${rec.bestWeight} kg`});
  if (p.oneRM) out.push({exercise:exerciseName, type:'1RM stimato', value:`${rec.estimated1RM} kg`});
  if (p.setVolume && !p.weight) out.push({exercise:exerciseName, type:'Volume serie', value:`${rec.bestVolumeSet}`});
  if (p.reps) out.push({exercise:exerciseName, type:'Ripetizioni', value:`${rec.bestReps}`});
  if (p.duration) out.push({exercise:exerciseName, type:'Tempo', value:fmt(rec.bestDurationSec)});
  if (p.distance) out.push({exercise:exerciseName, type:'Distanza', value:`${rec.bestDistanceKm} km`});
  return out;
}

export function suggestedWeightFor(block:any, records:any) {
  const rec = records?.[exerciseKey(block)];
  return numericString(rec?.nextSuggestedWeight || rec?.lastWeight || block?.targetWeight);
}

/** Serie precompilate: peso suggerito, ripetizioni = minimo del range (o valore della volta scorsa). */
export function defaultLogFor(block:any, records:any, previousLog:any[] = []) {
  const mode = txt(block?.tracking?.mode,'weight_reps');
  const weight = mode === 'weight_reps' ? suggestedWeightFor(block, records) : '';
  const range = repRange(block?.reps);
  const prevWork = toArray(previousLog).filter((x:any)=>x?.setType !== 'warmup');
  const durationSecs = (mode==='duration' || mode==='distance_time' || mode==='rounds_time') ? (Number(block?.targetDurationSec) || parseDurationTarget(block?.reps) || 0) : 0;
  const duration = durationSecs ? fmt(durationSecs) : '';
  return Array.from({length: Math.max(1, Number(block?.sets)||1)}, (_,i)=>{
    const prevReps = setRepsValue(prevWork[i]);
    const reps = (mode==='weight_reps' || mode==='reps') ? String(range ? range.low : (prevReps || '')) : '';
    return {
      set: i+1,
      weightKg: weight,
      reps: reps === '0' ? '' : reps,
      durationSec: duration,
      distanceKm: block?.targetDistanceKm ? String(block.targetDistanceKm) : '',
      rounds: block?.targetRounds ? String(block.targetRounds) : '',
      note: '',
      rpe: '',
      setType: 'work',
      done: false
    };
  });
}

export function trackingLabel(ex:any) {
  const mode = txt(ex?.tracking?.mode,'weight_reps');
  if (mode==='weight_reps') return 'Peso + ripetizioni';
  if (mode==='reps') return 'Ripetizioni';
  if (mode==='duration') return 'Tempo';
  if (mode==='distance_time') return 'Distanza + tempo';
  if (mode==='rounds_time') return 'Round + tempo';
  return mode;
}

/** Riassunto leggibile della serie migliore di un log, per storico e liste. */
export function bestSetSummary(log:any, mode:string = 'weight_reps') {
  const work = toArray(log).filter(isWorkSet);
  if (!work.length) return '-';
  const m = txt(mode || work[0]?.trackingMode, 'weight_reps');
  if (m === 'weight_reps') {
    const top = work.reduce((a:any,x:any)=>(!a || setWeightValue(x)>setWeightValue(a) || (setWeightValue(x)===setWeightValue(a) && setRepsValue(x)>setRepsValue(a))) ? x : a, null);
    return `${work.length} × · top ${setWeightValue(top)||'-'} kg × ${setRepsValue(top)||'-'}`;
  }
  if (m === 'reps') return `${work.length} × · max ${Math.max(...work.map(setRepsValue))} rip.`;
  if (m === 'duration') return `${work.length} × · max ${fmt(Math.max(...work.map(setDurationValue)))}`;
  if (m === 'distance_time') return `${Math.max(...work.map(setDistanceValue))} km · ${fmt(Math.max(...work.map(setDurationValue)))}`;
  if (m === 'rounds_time') return `${Math.max(...work.map(setRoundsValue))} round · ${fmt(Math.max(...work.map(setDurationValue)))}`;
  return `${work.length} serie`;
}

// ---------- Calcolatori ----------
export function warmupList(workWeight:any) {
  const w = parseWeight(workWeight) || 0;
  if (!w) return ['Inserisci il peso di lavoro'];
  const r = (p:number) => Math.round(w*p/2.5)*2.5;
  return [`${r(0.4)} kg × 8`, `${r(0.55)} kg × 5`, `${r(0.7)} kg × 3`, `${r(0.85)} kg × 1`, `${w} kg → lavoro`];
}
export function plateList(totalWeight:any, barWeight:any) {
  const total = parseWeight(totalWeight) || 0;
  const bar = parseWeight(barWeight) || 20;
  if (total <= bar) return ['Il peso totale deve superare il bilanciere'];
  let side = (total - bar) / 2;
  const out:string[] = [];
  [25,20,15,10,5,2.5,1.25].forEach(p=>{ const n = Math.floor((side+1e-9)/p); if (n) { out.push(`${n} × ${p} kg`); side -= n*p; } });
  if (side > 0.01) out.push(`Residuo ${side.toFixed(2)} kg per lato`);
  return out;
}

// ---------- Migrazione dati (v6 → v10 → v11) ----------
// Porta qualsiasi stato salvato alla struttura corrente. Regola: non cancella mai dati sconosciuti.
export const DATA_VERSION = 11;

export function migrateState(saved:any) {
  const s = saved && typeof saved === 'object' ? {...saved} : {};
  let bundle = null;
  try { bundle = s.bundle ? normalizeBundle(s.bundle) : null; } catch { bundle = s.bundle || null; }

  const history = toArray(s.history).map((h:any, i:number) => {
    if (!h || typeof h !== 'object') return h;
    const x = {...h};
    // v6: allenamenti senza "kind"
    if (!x.kind) x.kind = Array.isArray(x.exercises) ? 'workout' : (Array.isArray(x.log) ? 'exercise' : 'note');
    if (!x.id) x.id = `${x.kind}-${x.date || 'nodate'}-${i}`;
    if (x.kind === 'exercise') {
      if (!x.exerciseId) x.exerciseId = exerciseKey(x) || txt(x.exercise).toLowerCase();
      if (!x.trackingMode) x.trackingMode = txt(x.log?.[0]?.trackingMode || x.record?.trackingMode, 'weight_reps');
    }
    if (x.kind === 'workout') {
      x.exercises = toArray(x.exercises);
      // gli allenamenti modificati in v10 perdevano la data: niente da recuperare, ma garantiamo i campi
      if (!x.startedAt) x.startedAt = x.date;
    }
    return x;
  }).filter(Boolean);

  // Le voci "exercise" mancanti (backup parziali) vengono ricreate dagli allenamenti
  const exerciseIds = new Set(history.filter((h:any)=>h.kind==='exercise').map((h:any)=>h.workoutId));
  history.filter((h:any)=>h.kind==='workout' && !exerciseIds.has(h.id)).forEach((w:any) => {
    toArray(w.exercises).forEach((e:any) => history.push(exerciseEntry(w, e)));
  });

  return {
    ...s,
    dataVersion: DATA_VERSION,
    bundle,
    history: sortByDateDesc(history),
    calendar: s.calendar && typeof s.calendar === 'object' ? s.calendar : {},
    bodyMetrics: toArray(s.bodyMetrics),
    progressPhotos: toArray(s.progressPhotos)
  };
}

export function exerciseEntry(workout:any, e:any) {
  return {
    id: `${workout.id}-${e.id}`,
    kind: 'exercise',
    workoutId: workout.id,
    date: workout.date,
    programTitle: workout.programTitle,
    dayName: workout.dayName,
    exercise: e.exerciseName,
    exerciseId: exerciseKey(e),
    equipment: e.equipmentName,
    type: e.type,
    muscles: toArray(e.targetMuscles),
    trackingMode: txt(e?.tracking?.mode, 'weight_reps'),
    targetReps: txt(e?.reps),
    log: toArray(e.log)
  };
}

export function sortByDateDesc(list:any[]) {
  return [...list].sort((a:any,b:any)=>new Date(b?.date||0).getTime() - new Date(a?.date||0).getTime());
}

/** Unisce storici senza duplicati (stesso id = stessa voce; vince quella già presente). */
export function mergeHistory(current:any[], incoming:any[]) {
  const map = new Map<string, any>();
  [...toArray(current), ...toArray(incoming)].forEach((x:any, i:number) => {
    const key = txt(x?.id || `${x?.kind||'log'}-${x?.date||i}-${x?.exercise||x?.dayName||''}`);
    if (!map.has(key)) map.set(key, x);
  });
  return sortByDateDesc(Array.from(map.values()));
}
