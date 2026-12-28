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

const SUPERSET_TYPE = /superset|super set|super-set|biset|bi-set|triset|tri-set|giant|jumpset/;
/** Stazioni di un circuito, con i nomi di campo usati dalle varie AI. Un blocco superset NON è un circuito. */
function circuitSource(b:any):any[] {
  const direct = b?.circuit || b?.round || b?.items || b?.movements || b?.stations || b?.stazioni;
  if (Array.isArray(direct)) return direct;
  const nested = b?.exercises || b?.esercizi;
  if (Array.isArray(nested) && !SUPERSET_TYPE.test(txt(b?.type || b?.category).toLowerCase())) return nested;
  return [];
}
function circuitRoundsText(v:any) { const m = txt(v).toLowerCase().match(/(\d+)\s*(?:round|giri|giro)/) || txt(v).toLowerCase().match(/^\s*x\s*(\d+)\s*$/); return m ? Number(m[1]) : 0; }
function wodFormatOf(b:any, type:string) { const w = normalizeWod(b, type); return w && w.format !== 'rounds' ? w.format : ''; }

function normalizeExerciseCore(b:any, pathId:string, includeAlternatives:boolean):any {
  const circuit = toArray(circuitSource(b)).map((c:any) => typeof c === 'string' ? {exerciseName:c, reps:'', weight:'', notes:'', execution:'', alternatives:[]} : ({
    exerciseName: txt(c?.exerciseName || c?.name || c?.title || c?.esercizio),
    reps: txt(c?.reps ?? c?.ripetizioni ?? c?.duration ?? c?.time ?? c?.value ?? (c?.durationSec ? `${c.durationSec} sec` : '')),
    weight: txt(c?.weight || c?.targetWeight || c?.load || c?.peso || c?.equipmentName || c?.equipment),
    notes: txt(c?.notes || c?.note),
    execution: txt(c?.execution || c?.instructions || c?.howTo || c?.description || c?.esecuzione),
    alternatives: toArray(c?.alternatives || c?.scaling).map((a:any)=>typeof a === 'string' ? a : txt(a?.exerciseName || a?.name)).filter(Boolean)
  }));
  const type = txt(b?.type || b?.category || (circuit.length ? 'circuit' : 'strength'), 'strength');
  // circuito: i round stanno in targetRounds (anche se la scheda li scrive in reps "4 round" o in sets)
  const isCircuit = circuit.length > 0 && !wodFormatOf(b, type);
  const roundsTxt = circuitRoundsText(b?.reps ?? b?.ripetizioni);
  const explicitRounds = num(b?.targetRounds ?? b?.rounds ?? b?.giri, 0);
  const rawSets = num(b?.sets ?? b?.series ?? b?.serie, 0);
  const circuitRounds = isCircuit ? (explicitRounds || roundsTxt || (rawSets > 1 ? rawSets : 0)) : 0;
  const wod = normalizeWod(b, type);
  const labelSource = b?.imageLabel || b?.label || b?.exerciseName || b?.name || b?.title || 'EX';
  const tracking = inferTracking({...b,type}, circuit.length);
  const rawAlts = toArray(b?.alternatives || b?.alternativeExercises || b?.alternative_exercises || b?.substitutions || b?.alternative || b?.alternative_esercizi || b?.sostituzioni || b?.alternatives_list);
  const textAlts = !rawAlts.length ? extractTextAlternatives([b?.execution, b?.instructions, b?.notes, b?.note, b?.description].map((x:any)=>txt(x)).join('\n')) : [];
  const repsRaw = b?.reps ?? b?.ripetizioni ?? b?.duration ?? b?.time;
  const alternatives = includeAlternatives ? [...rawAlts, ...textAlts].slice(0,8).map((a0:any,i:number)=>{
    const a = typeof a0 === 'string' ? {exerciseName:a0} : a0;
    const alt = normalizeExerciseCore({sets:b?.sets, reps:b?.reps, restSeconds:b?.restSeconds, targetMuscles:b?.targetMuscles, tracking:b?.tracking, type:b?.type, ...a}, `${pathId}-alt-${i+1}`, false);
    return {...alt, reps:swapReps(alt, {reps:repsRaw, tracking}), reason:txt(a?.reason || a?.useWhen || a?.why || (a0?.fromText ? 'Indicata nelle note della scheda' : 'Alternativa equivalente'))};
  }) : [];
  const videoUrl = txt(b?.videoUrl || b?.video || b?.youtube || b?.videoLink) || extractUrls(txt(b?.execution) + ' ' + txt(b?.notes))[0] || '';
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
    sets: isCircuit ? 1 : Math.max(1, num(b?.sets ?? b?.series ?? b?.serie, circuit.length ? 1 : 3) || 1),
    reps: repsRaw === undefined || repsRaw === null || repsRaw === '' ? (circuitRounds ? `${circuitRounds} round` : circuit.length ? 'round' : '8-12') : txt(repsRaw),
    targetWeight: txt(b?.targetWeight ?? b?.weight ?? b?.peso, type === 'bodyweight' ? 'corpo libero' : ''),
    targetDurationSec: num(b?.targetDurationSec ?? b?.durationSec, 0),
    targetDistanceKm: Number(b?.targetDistanceKm ?? b?.distanceKm ?? 0) || 0,
    targetRounds: circuitRounds || num(b?.targetRounds ?? b?.rounds, 0),
    restBetweenStationsSec: num(b?.restBetweenStationsSec ?? b?.stationRestSec ?? b?.restBetweenExercisesSec ?? b?.recuperoTraEsercizi ?? b?.recuperoTraStazioni, 0),
    ...(b?.restBetweenRoundsSec != null || b?.recuperoTraRound != null ? {restBetweenRoundsSec: num(b?.restBetweenRoundsSec ?? b?.recuperoTraRound, 0)} : {}),
    stationWorkSec: num(b?.stationWorkSec ?? b?.workSec ?? b?.lavoroSecondi, 0),
    restSeconds: Math.max(0, num(b?.restSeconds ?? b?.rest ?? b?.recuperoSecondi ?? b?.recupero, 60)),
    execution: txt(b?.execution || b?.instructions || b?.howTo || b?.description),
    setup: txt(b?.setup || b?.regolazione || b?.adjustments),
    breathing: txt(b?.breathing || b?.respirazione),
    commonMistakes: Array.isArray(b?.commonMistakes || b?.errori) ? toArray(b?.commonMistakes || b?.errori).map((x:any)=>txt(x)).join(' · ') : txt(b?.commonMistakes || b?.errori || b?.mistakes),
    progression: txt(b?.progression || b?.progressione),
    model: txt(b?.model || b?.modello),
    secondaryMuscles: toArray(b?.secondaryMuscles || b?.muscoliSecondari).map((x:any)=>txt(x)).filter(Boolean),
    notes: txt(b?.notes || b?.note),
    supersetGroup: txt(b?.supersetGroup ?? b?.superset ?? b?.supersetId ?? b?.groupLabel ?? ''),
    wod,
    videoUrl,
    tracking,
    alternatives,
    circuit
  };
}

// ---------- WOD (allenamenti funzionali a tempo) ----------
export const WOD_FORMATS = ['amrap','emom','for_time','tabata','intervals','rounds'];
/** Formato WOD: dal campo wod o dal tipo del blocco. null per gli esercizi classici a serie. */
export function normalizeWod(b:any, type:string) {
  const w = b?.wod && typeof b.wod === 'object' ? b.wod : {};
  let format = txt(w.format || b?.wodFormat || '').toLowerCase().replace(/[\s-]/g,'_');
  const t = txt(type).toLowerCase().replace(/[\s-]/g,'_');
  if (!format && WOD_FORMATS.includes(t)) format = t;
  if (!format && t === 'circuit' && (b?.timeCapMin || b?.amrapMinutes)) format = b?.amrapMinutes ? 'amrap' : 'for_time';
  if (!WOD_FORMATS.includes(format)) return null;
  const n = (v:any, d:number) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : d; };
  return {
    format,
    minutes: n(w.minutes ?? b?.durationMin ?? b?.amrapMinutes ?? b?.emomMinutes, format === 'amrap' ? 12 : format === 'emom' ? 12 : 0),
    capMinutes: n(w.capMinutes ?? b?.timeCapMin, format === 'for_time' ? 20 : 0),
    rounds: n(w.rounds ?? b?.rounds, format === 'tabata' ? 8 : format === 'rounds' ? 3 : 0),
    workSec: n(w.workSec, format === 'tabata' ? 20 : 40),
    restSec: n(w.restSec, format === 'tabata' ? 10 : 20),
    every: n(w.everySec ?? w.every, 60),
    scheme: txt(w.scheme || b?.scheme)   // es. "21-15-9"
  };
}

/** Descrizione leggibile del WOD. */
export function wodLabel(wod:any) {
  if (!wod) return '';
  if (wod.format === 'amrap') return `AMRAP ${wod.minutes}′: più round possibili`;
  if (wod.format === 'emom') return `EMOM ${wod.minutes}′: ${!wod.every || wod.every === 60 ? 'ogni minuto' : `ogni ${wod.every % 60 ? `${wod.every}″` : `${wod.every/60} minuti`}`}, a rotazione`;
  if (wod.format === 'for_time') return `For Time${wod.scheme ? ` ${wod.scheme}` : ''}${wod.rounds && !wod.scheme ? ` · ${wod.rounds} round` : ''} · cap ${wod.capMinutes}′`;
  if (wod.format === 'tabata') return `Tabata: ${wod.rounds} × ${wod.workSec}″ lavoro / ${wod.restSec}″ pausa`;
  if (wod.format === 'intervals') return `Intervalli: ${wod.rounds} × ${wod.workSec}″ / ${wod.restSec}″`;
  return `${wod.rounds} round non a tempo`;
}

/** Stato del timer WOD all'istante elapsed (secondi). Puro: testato. */
export function wodClock(wod:any, elapsed:number, movements:number = 1) {
  const e = Math.max(0, elapsed);
  const m = Math.max(1, movements);
  if (wod?.format === 'amrap') { const total = wod.minutes*60; const left = Math.max(0, total - e); return {display:fmt(Math.ceil(left)), left, remaining:left, finished:e >= total, phase:'work', interval:0, movement:-1, total}; }
  if (wod?.format === 'emom') {
    // "ogni 2 minuti per 12 minuti" = 6 intervalli, non 12
    const every = wod.every || 60; const n = Math.max(1, Math.floor(wod.minutes*60 / every)); const total = n*every; const k = Math.min(Math.floor(e / every), n-1); const left = Math.max(0, (k+1)*every - e);
    return {display:fmt(Math.ceil(left)), left, remaining:Math.max(0,total-e), finished:e >= total, phase:'work', interval:k, movement:k % m, total, minuteLabel:`${every === 60 ? 'Minuto' : 'Intervallo'} ${k+1}/${n}`};
  }
  if (wod?.format === 'tabata' || wod?.format === 'intervals') {
    const cycle = wod.workSec + wod.restSec; const total = cycle*wod.rounds - wod.restSec;
    const k = Math.min(Math.floor(e / cycle), wod.rounds-1); const inC = e - k*cycle; const work = inC < wod.workSec;
    const left = Math.max(0, work ? wod.workSec - inC : cycle - inC);
    return {display:fmt(Math.ceil(left)), left, remaining:Math.max(0,total-e), finished:e >= total, phase: work ? 'work' : 'rest', interval:k, movement:k % m, total, minuteLabel:`Intervallo ${k+1}/${wod.rounds}`};
  }
  if (wod?.format === 'for_time') { const cap = (wod.capMinutes || 0)*60; return {display:fmt(e), left:cap ? Math.max(0, cap-e) : 0, remaining: cap ? Math.max(0, cap-e) : 0, finished: cap ? e >= cap : false, phase:'work', interval:0, movement:-1, total:cap}; }
  return {display:fmt(e), left:0, remaining:0, finished:false, phase:'work', interval:0, movement:-1, total:0};
}

export function normalizeExercise(b:any, pathId:string) { return normalizeExerciseCore(b, pathId, true); }

/** Blocchi superset annidati ({type:'superset', exercises:[…]}) → esercizi separati con lo stesso supersetGroup. */
export function expandSupersets(raw:any[]):any[] {
  const out:any[] = []; let g = 0;
  raw.forEach((b:any) => {
    const nested = b?.exercises || b?.esercizi || b?.items;
    if (Array.isArray(nested) && nested.length > 1 && SUPERSET_TYPE.test(txt(b?.type || b?.category || b?.name || b?.title).toLowerCase())) {
      const label = txt(b?.supersetGroup || b?.label || String.fromCharCode(65 + (g++ % 26)));
      const sets = b?.sets ?? b?.rounds ?? b?.series; const rest = b?.restSeconds ?? b?.rest;
      nested.forEach((x:any) => out.push({...(sets != null ? {sets} : {}), ...(rest != null ? {restSeconds:rest} : {}), ...x, supersetGroup:label}));
    } else out.push(b);
  });
  return out;
}

function extractBlocks(day:any, base:string) {
  const raw = day?.blocks || day?.exercises || day?.items || day?.workout || day?.exerciseList || day?.allenamento;
  if (Array.isArray(raw) && raw.length) return expandSupersets(raw).map((b:any, i:number)=>normalizeExercise(b, `${base}-ex-${i+1}`));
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
      environment: programEnv({...p, days}),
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
// ---------- Esercizi contati per lato ----------
const SIDE_WORD = /(?:\b(?:per|ogni|x|a|each|per ogni)\s*|\/\s*)(lato|lati|fianco|parte|side|gamba|leg|braccio|arm)\b/;
const SIDE_NAME = /plank lateral|side plank|copenhagen|unilateral|monopodalic|single[- ](?:leg|arm)|\ba (?:un|una) (?:braccio|gamba|mano)\b/;
const SIDE_HOW = /(?:ripetizioni|secondi|sec) per (?:lato|braccio|gamba)|(?:un|una) (?:lato|braccio|gamba|fianco)[^.]{0,25}\b(?:poi|passa)\b|\bpoi (?:il |dal )?lato opposto|\bpoi (?:l.altro lato|l.altro braccio|l.altra gamba)/;
/** "per lato", "per gamba", "per braccio" se la serie va fatta su tutti e due i lati, altrimenti ''. Vale per qualsiasi scheda: guarda ripetizioni, nome ed esecuzione. */
export function sideOf(b:any):string {
  const m = txt(b?.reps).toLowerCase().match(SIDE_WORD);
  if (m) return /gamba|leg/.test(m[1]) ? 'per gamba' : /braccio|arm/.test(m[1]) ? 'per braccio' : 'per lato';
  if (/total|alternat/.test(txt(b?.reps).toLowerCase())) return '';
  const name = txt(b?.exerciseName || b?.name).toLowerCase();
  return (SIDE_NAME.test(name) && !/alternat/.test(name)) || SIDE_HOW.test(txt(b?.execution).toLowerCase()) ? 'per lato' : '';
}
const BOTH_SIDES = /abdominal|crunch|leg (?:press|curl|extension)|chest|lat machine|low row|pulley|traction|trazioni|push-?up|\bhack|^squat|goblet|panca piana|hip thrust|stacco rumeno|hollow|sit-?up/;
const TIME_UNIT = /\d\s*(?:s|sec|second[oi]|min|minut[oi]|"|'|″|′)(?![a-z])|\d:\d\d/i;
/** Obiettivo da mostrare: nelle serie a tempo dice che sono secondi ("10 per lato" → "10 sec per lato"), e aggiunge "per lato" se manca. */
export function goalText(b:any):string {
  let t = txt(b?.reps).trim(); if (!t) return '—';
  if (b?.tracking?.mode === 'duration' && !TIME_UNIT.test(t)) t = t.replace(/^(\d+(?:\s*[-–]\s*\d+)?)(?!\s*(?:km|m\b|round|gir))/, '$1 sec');
  const side = sideOf(b); return side && !SIDE_WORD.test(t.toLowerCase()) ? `${t} ${side}` : t;
}
/** Un'alternativa senza ripetizioni proprie eredita quelle dell'originale: tra tempo e ripetizioni non ha senso
 *  ("10 per lato" di un Pallof press diventava un plank di 10 secondi). */
export function swapReps(alt:any, original:any):string {
  const mine = txt(alt?.reps); if (mine.trim() !== txt(original?.reps).trim() || alt?.targetDurationSec || toArray(alt?.circuit).length) return mine;
  const mode = txt(alt?.tracking?.mode), from = txt(original?.tracking?.mode); const timed = TIME_UNIT.test(mine);
  if (mode === 'duration' && !timed && ['weight_reps','reps'].includes(from)) return sideOf({...alt, reps:''}) ? '20 sec per lato' : '30 sec';
  if (['weight_reps','reps'].includes(mode) && timed && from === 'duration') return '10-12';
  // "10 per lato" di un dead bug non vale per una macchina che lavora con entrambi i lati insieme
  if (SIDE_WORD.test(mine.toLowerCase()) && BOTH_SIDES.test(txt(alt?.exerciseName).toLowerCase()) && !sideOf({...alt, reps:''})) return mine.replace(/\s*(?:per|ogni|x|a|\/)\s*(?:ogni\s*)?(?:lato|lati|fianco|parte|gamba|braccio)\b/i, '').trim() || mine;
  return mine;
}
export function setWeightValue(x:any) { return parseWeight(x?.weightKg ?? x?.kg) || 0; }
export function setRepsValue(x:any) { return parseWeight(x?.reps ?? x?.repsDone) || 0; }
/** Durata da testo libero: "45" (secondi), "1:30", "1.30", "1,30", "1'30", "2 min" → secondi. */
export function parseDurationInput(v:any):number {
  if (typeof v === 'number') return Math.max(0, Math.round(v));
  const t = txt(v).trim();
  const hms = t.match(/^(\d+)\s*[:.]\s*(\d{1,2})\s*[:.]\s*(\d{1,2})$/); // corse oltre l'ora: 1:05:30
  if (hms) return Number(hms[1])*3600 + Number(hms[2])*60 + Number(hms[3]);
  const mmss = t.match(/^(\d+)\s*[:'.,]\s*(\d{1,2})$/);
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
    ...(Number(x?.extraReps) > 0 ? {extraReps:Number(x.extraReps)} : {}),
    ...(x?.capped ? {capped:true} : {}),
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

// ---------- Memoria degli esercizi ----------
/** Id assegnati in base alla posizione nella scheda ("p1-d1-ex-2-alt-1"): due schede diverse possono averli uguali per esercizi diversi. */
export function isPositionalId(id:any) { return /^p\d+-d\d+-/.test(txt(id)); }
/**
 * Chiave della memoria: lo stesso esercizio (stesso nome) ha un solo storico, in qualunque scheda, giorno
 * o alternativa si trovi. WOD e circuiti restano legati al loro id: "AMRAP 12" cambia contenuto da scheda a scheda.
 */
export function memoryKey(ex:any) {
  const mode = txt(ex?.tracking?.mode || ex?.trackingMode);
  const id = exerciseKey(ex);
  if (ex?.wod || mode === 'rounds_time') return id;
  const name = txt(ex?.exerciseName || ex?.exercise).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return name ? `n:${name}` : id;
}
const rangeKey = (reps:any) => { const r = repRange(reps); return r ? `${r.low}-${r.high}` : ''; };
const repsOf = (ex:any) => ex?.targetReps ?? ex?.reps;

/** Record di un esercizio: per nome; se è stato rinominato, per id (mai per id di posizione). */
export function recordFor(ex:any, records:any):any {
  if (!ex || !records) return null;
  const id = exerciseKey(ex);
  return records[memoryKey(ex)] || (id && !isPositionalId(id) ? records[id] || Object.values(records).find((r:any)=>toArray(r?.ids).includes(id)) : null) || null;
}
/** Voci di storico di un esercizio (stesso ordine dello storico: dalla più recente). */
export function entriesFor(ex:any, history:any[]):any[] {
  const list = toArray(history).filter((h:any)=>h?.kind === 'exercise' && toArray(h.log).length);
  const key = memoryKey(ex); const same = list.filter((h:any)=>memoryKey(h) === key);
  if (same.length) return same;
  const id = exerciseKey(ex);
  return id && !isPositionalId(id) ? list.filter((h:any)=>exerciseKey(h) === id) : [];
}
/** Serie dell'ultima volta: a parità di esercizio, prima quella con lo stesso range di ripetizioni (il giorno pesante non suggerisce i kg a quello leggero). */
export function previousLogOf(ex:any, history:any[]):any[] {
  const list = entriesFor(ex, history); const k = rangeKey(repsOf(ex));
  return ((k && list.find((h:any)=>rangeKey(h.targetReps) === k)) || list[0])?.log || [];
}
/** Parte del record che guida il peso suggerito: stesso range di ripetizioni se c'è, altrimenti l'ultima volta. */
function loadRecord(block:any, records:any) {
  const rec = recordFor(block, records); const k = rangeKey(repsOf(block));
  return (k && rec?.ranges?.[k]) || rec;
}
export function flattenBlocks(program:any):any[] { return toArray(program?.days).reduce((acc:any[], d:any)=>acc.concat(toArray(d.blocks)), []); }

function roundHalf(n:number) { return Math.round(n*2)/2; }

/** Serie chiusa dal time cap (anche nei dati salvati prima della v0.25, dove è scritto solo nella nota). */
export function isCapped(x:any) { return !!x?.capped || /^time cap/i.test(txt(x?.note)); }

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
  // For Time fermato dal time cap: non è un tempo valido
  const durations = work.filter((x:any)=>!isCapped(x)).map(setDurationValue).filter(Boolean);
  const distances = work.map(setDistanceValue).filter(Boolean);
  const rounds = work.map(setRoundsValue).filter(Boolean);
  const pairs = work.map((x:any)=>({w:setWeightValue(x), r:setRepsValue(x)})).filter((x:any)=>x.w>0 && x.r>0);
  const top = pairs.reduce((m:any,x:any)=>(!m || x.w>m.w || (x.w===m.w && x.r>m.r)) ? x : m, null);

  const sessionBestWeight = top ? top.w : 0;
  const sessionBestVolumeSet = pairs.reduce((m:number,x:any)=>Math.max(m,x.w*x.r),0);
  const session1RM = pairs.reduce((m:number,x:any)=>Math.max(m,estimate1RM(x.w,x.r)),0);
  const sessionBestReps = reps.length ? Math.max(...reps) : 0;
  const lowerBetter = txt(ex?.type).toLowerCase() === 'for_time' || ex?.wod?.format === 'for_time';
  const sessionBestDuration = durations.length ? (lowerBetter ? Math.min(...durations) : Math.max(...durations)) : 0;
  const sessionBestDistance = distances.length ? Math.max(...distances) : 0;
  const amrap = txt(ex?.type).toLowerCase() === 'amrap' || ex?.wod?.format === 'amrap';
  const scored = work.map((x:any)=>({r:setRoundsValue(x), e:Number(x?.extraReps) || 0})).reduce((m:any,x:any)=>x.r > m.r || (x.r === m.r && x.e > m.e) ? x : m, {r:0, e:0});
  const sessionBestRounds = scored.r;

  const prev = previous || {};
  const had = (k:string) => Number(prev[k]) > 0;
  const beatsRounds = sessionBestRounds > (Number(prev.bestRounds)||0) || (sessionBestRounds === (Number(prev.bestRounds)||0) && scored.e > (Number(prev.bestExtraReps)||0));
  const prs = {
    weight: had('bestWeight') && sessionBestWeight > Number(prev.bestWeight),
    oneRM: had('estimated1RM') && session1RM > Number(prev.estimated1RM),
    setVolume: had('bestVolumeSet') && sessionBestVolumeSet > Number(prev.bestVolumeSet),
    reps: mode !== 'weight_reps' && had('bestReps') && sessionBestReps > Number(prev.bestReps),
    rounds: amrap && (had('bestRounds') || had('bestExtraReps')) && beatsRounds,
    // nei WOD a round metterci più tempo non è un record
    duration: (mode !== 'rounds_time' || lowerBetter) && had('bestDurationSec') && sessionBestDuration > 0 && (lowerBetter ? sessionBestDuration < Number(prev.bestDurationSec) : sessionBestDuration > Number(prev.bestDurationSec)),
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
    bestDurationSec: lowerBetter ? (Number(prev.bestDurationSec) > 0 ? (sessionBestDuration > 0 ? Math.min(sessionBestDuration, Number(prev.bestDurationSec)) : Number(prev.bestDurationSec)) : sessionBestDuration) : Math.max(sessionBestDuration, Number(prev.bestDurationSec)||0),
    lowerIsBetter: lowerBetter,
    bestDistanceKm: Math.max(sessionBestDistance, Number(prev.bestDistanceKm)||0),
    bestRounds: Math.max(sessionBestRounds, Number(prev.bestRounds)||0),
    bestExtraReps: beatsRounds ? scored.e : Number(prev.bestExtraReps)||0,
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

/** 1RM stimato della serie migliore di una sessione (solo serie di lavoro). */
export function sessionE1RM(log:any[]) {
  return toArray(log).filter(isWorkSet).reduce((m:number,x:any)=>Math.max(m, estimate1RM(setWeightValue(x), setRepsValue(x))), 0);
}

/**
 * Ricostruisce tutti i record dallo storico (dal più vecchio al più recente). Fonte unica di verità.
 * Scarico automatico (solo peso + ripetizioni): se nelle ultime 3 sedute il 1RM stimato non è mai
 * salito sopra quello di 3 sedute prima ed è sceso, il prossimo peso suggerito è −10% (una seduta),
 * poi si riparte. Dopo uno scarico il conteggio ricomincia.
 */
export function rebuildRecords(history:any[]) {
  const out:any = {};
  const scores:any = {};
  const step = (h:any, prev:any, scoreKey:string) => {
    const mode = txt(h.trackingMode || h.log?.[0]?.trackingMode, 'weight_reps');
    const ex = {tracking:{mode}, type:h.type, wod:h.wod, log:h.log, reps:h.targetReps, targetWeight:'', exerciseName:h.exercise, date:h.date};
    const rec:any = computeRecord(ex, prev);
    if (mode === 'weight_reps') {
      const list = prev?.deload ? [] : (scores[scoreKey] || []); // la seduta di scarico azzera la finestra
      const sc = sessionE1RM(h.log);
      if (sc > 0 && !prev?.deload) list.push(sc);
      scores[scoreKey] = list;
      if (list.length >= 4) {
        const base = list[list.length-4], last3 = list.slice(-3);
        if (Math.max(...last3) <= base && last3[2] < base && rec.lastWeight) {
          rec.deload = true;
          rec.nextSuggestedWeight = String(Math.round(rec.lastWeight*0.9*2)/2);
          rec.reason = 'fermo da 3 sedute: scarico −10% per una seduta, poi riparti';
        }
      }
    }
    return rec;
  };
  toArray(history)
    .filter((h:any)=>h?.kind === 'exercise' && toArray(h.log).length)
    .sort((a:any,b:any)=>new Date(a.date||0).getTime() - new Date(b.date||0).getTime())
    .forEach((h:any)=>{
      const key = memoryKey(h);
      if (!key) return;
      const prev = out[key]; const rk = rangeKey(h.targetReps);
      const rec:any = step(h, prev, key);
      rec.ids = Array.from(new Set([...toArray(prev?.ids), exerciseKey(h)])).filter((x:any)=>x && !isPositionalId(x));
      rec.ranges = {...(prev?.ranges || {})};
      if (rk) {
        // carichi e scarico si valutano a parità di ripetizioni
        const r = step(h, prev?.ranges?.[rk], `${key}|${rk}`);
        rec.ranges[rk] = r;
        rec.deload = r.deload; rec.nextSuggestedWeight = r.nextSuggestedWeight; rec.reason = r.reason;
      }
      out[key] = rec;
    });
  return out;
}

// ---------- Report settimanale ----------
/** Report della settimana che inizia a weekStart (lunedì), confrontato con quella precedente. */
export function weeklyReport(history:any[], records:any, weekStart:any, goal:number = 3) {
  const start = mondayOf(weekStart); const end = addDays(start, 7); const prevStart = addDays(start, -7);
  const inRange = (d:any, a:Date, b:Date) => { const t = new Date(d).getTime(); return t >= a.getTime() && t < b.getTime(); };
  const hist = toArray(history);
  const wk = hist.filter((h:any)=>h.kind==='workout' && inRange(h.date, start, end));
  const pw = hist.filter((h:any)=>h.kind==='workout' && inRange(h.date, prevStart, start));
  const vol = (list:any[]) => Math.round(list.reduce((a:number,w:any)=>a + (Number(w.volume) || workoutVolume(w)), 0));
  const muscles = (a:Date, b:Date) => {
    const m:any = {};
    hist.filter((h:any)=>h.kind==='exercise' && inRange(h.date, a, b)).forEach((h:any)=>{
      const n = toArray(h.log).filter(isWorkSet).length;
      toArray(h.muscles).slice(0,1).forEach((x:any)=>{ const k = txt(x) || 'Altro'; m[k] = (m[k]||0) + n; });
    });
    return m;
  };
  const mNow = muscles(start, end), mPrev = muscles(prevStart, start);
  const volume = vol(wk), volumePrev = vol(pw);
  return {
    weekKey: localDateKey(start),
    label: `${formatDate(start).slice(4)} – ${formatDate(addDays(start, 6)).slice(4)}`,
    workouts: wk.length, workoutsPrev: pw.length, goal,
    minutes: wk.reduce((a:number,w:any)=>a+(Number(w.durationMinutes)||0),0),
    volume, volumePrev, volumeDelta: volumePrev ? Math.round((volume - volumePrev)/volumePrev*100) : null,
    muscles: Array.from(new Set([...Object.keys(mNow), ...Object.keys(mPrev)])).map(k=>({muscle:k, sets:mNow[k]||0, prev:mPrev[k]||0})).sort((a,b)=>b.sets-a.sets),
    prs: wk.flatMap((w:any)=>toArray(w.prs)),
    deload: Object.values(records || {}).filter((r:any)=>r?.deload).map((r:any)=>r.exerciseName)
  };
}

export function prList(exerciseName:string, rec:any) {
  const p = rec?.prs || {}; const out:any[] = [];
  if (p.weight) out.push({exercise:exerciseName, type:'Peso', value:`${rec.bestWeight} kg`});
  if (p.oneRM) out.push({exercise:exerciseName, type:'1RM stimato', value:`${rec.estimated1RM} kg`});
  if (p.setVolume && !p.weight) out.push({exercise:exerciseName, type:'Volume serie', value:`${rec.bestVolumeSet}`});
  if (p.reps) out.push({exercise:exerciseName, type:'Ripetizioni', value:`${rec.bestReps}`});
  if (p.rounds) out.push({exercise:exerciseName, type:'Round', value:`${rec.bestRounds}${rec.bestExtraReps ? ` + ${rec.bestExtraReps} rip.` : ''}`});
  if (p.duration) out.push({exercise:exerciseName, type:'Tempo', value:fmt(rec.bestDurationSec)});
  if (p.distance) out.push({exercise:exerciseName, type:'Distanza', value:`${rec.bestDistanceKm} km`});
  return out;
}

/**
 * Peso suggerito: la prima volta quello della scheda (targetWeight), poi sempre l'ultimo peso usato.
 * Eccezione: durante una seduta di scarico automatico vale il peso di scarico (−10%).
 */
export function suggestedWeightFor(block:any, records:any) {
  const rec = loadRecord(block, records);
  if (rec?.deload && rec?.nextSuggestedWeight) return numericString(rec.nextSuggestedWeight);
  return numericString(rec?.lastWeight || block?.targetWeight);
}
/** Esercizio peso + ripetizioni senza un peso di esempio in kg nella scheda. */
export function missingWeight(block:any) {
  return txt(block?.tracking?.mode, 'weight_reps') === 'weight_reps' && !block?.wod && !parseWeight(block?.targetWeight);
}
/** Peso della serie i: quello della stessa serie l'ultima volta, poi l'ultimo peso usato, poi la scheda. */
export function setWeightHint(block:any, records:any, previousLog:any[], i:number) {
  const rec = loadRecord(block, records);
  if (rec?.deload && rec?.nextSuggestedWeight) return numericString(rec.nextSuggestedWeight);
  const prevWork = toArray(previousLog).filter((x:any)=>x?.setType !== 'warmup' && setWeightValue(x) > 0);
  const p = prevWork[i] || prevWork[prevWork.length-1];
  return p ? String(setWeightValue(p)) : suggestedWeightFor(block, records);
}

/**
 * Serie nuove: i campi restano VUOTI; i suggerimenti (peso consigliato, ripetizioni, durata)
 * stanno in hint* e vengono mostrati come testo grigio. Quando spunti la serie,
 * i campi vuoti prendono il valore suggerito. Niente da cancellare a mano.
 */
export function defaultLogFor(block:any, records:any, previousLog:any[] = []) {
  const mode = txt(block?.tracking?.mode,'weight_reps');
  const range = repRange(block?.reps);
  const prevWork = toArray(previousLog).filter((x:any)=>x?.setType !== 'warmup');
  // "4 round" è il numero di giri, non 4 secondi
  const repsIsRounds = /round|giri|giro/i.test(txt(block?.reps));
  const durationSecs = (mode==='duration' || mode==='distance_time' || mode==='rounds_time') ? (Number(block?.targetDurationSec) || (repsIsRounds ? 0 : parseDurationTarget(block?.reps)) || 0) : 0;
  return Array.from({length: Math.max(1, Number(block?.sets)||1)}, (_,i)=>{
    const p = prevWork[i] || prevWork[prevWork.length-1];
    const hintWeight = mode === 'weight_reps' ? setWeightHint(block, records, previousLog, i) : '';
    const hintReps = (mode==='weight_reps' || mode==='reps') ? String(setRepsValue(p) || (range ? range.low : 0) || '') : '';
    return {
      set: i+1, setType: 'work', done: false,
      weightKg: '', reps: '', durationSec: '', distanceKm: '', rounds: '', rpe: '', note: '',
      hintWeight,
      hintReps,
      hintDuration: durationSecs ? fmt(durationSecs) : (setDurationValue(p) ? fmt(setDurationValue(p)) : ''),
      hintDistance: block?.targetDistanceKm ? String(block.targetDistanceKm) : (setDistanceValue(p) ? String(setDistanceValue(p)) : ''),
      hintRounds: block?.targetRounds ? String(block.targetRounds) : circuitRoundsText(block?.reps) ? String(circuitRoundsText(block?.reps)) : (setRoundsValue(p) ? String(setRoundsValue(p)) : '')
    };
  });
}

const HINT_OF:any = {weightKg:'hintWeight', reps:'hintReps', durationSec:'hintDuration', distanceKm:'hintDistance', rounds:'hintRounds'};
export function hintKey(field:string) { return HINT_OF[field]; }
/** Alla spunta: i campi vuoti prendono il suggerimento. */
export function fillFromHints(x:any) {
  const out = {...x};
  Object.keys(HINT_OF).forEach(k => { if (!txt(out[k]).trim() && txt(out[HINT_OF[k]]).trim()) out[k] = out[HINT_OF[k]]; });
  return out;
}
/** Valore numerico pulito o stringa vuota: "51 kg" → "51", "12-15" → "" (un range non è un valore eseguito). */
export function cleanNumber(v:any) {
  const t = txt(v).trim().replace(',', '.');
  if (!t) return '';
  const m = t.match(/^(\d+(?:\.\d+)?)\s*(kg|rip\.?|reps?|km|x)?$/i);
  return m ? String(Number(m[1])) : '';
}
export function cleanDuration(v:any) {
  const t = txt(v).trim();
  if (!t) return '';
  if (/^\d+\s*[:'.,]\s*\d{1,2}$/.test(t) || /^\d+$/.test(t)) return fmt(parseDurationInput(t));
  return '';
}
export function sanitizeLogEntry(x:any) {
  if (!x || typeof x !== 'object') return x;
  return {...x, weightKg:cleanNumber(x.weightKg ?? x.kg), reps:cleanNumber(x.reps ?? x.repsDone), distanceKm:cleanNumber(x.distanceKm), rounds:cleanNumber(x.rounds), rpe:cleanNumber(x.rpe), durationSec:cleanDuration(x.durationSec)};
}

// ---------- Testi della scheda ----------
export function extractUrls(text:string) { return (txt(text).match(/https?:\/\/[^\s)]+/g) || []); }
/** Testo senza link (i video diventano un pulsante a parte). */
export function stripUrls(text:string) { return txt(text).replace(/\s*(Guida video[^:]*:)?\s*https?:\/\/[^\s)]+/gi, '').replace(/\s{2,}/g, ' ').trim(); }
/** "Sostituzione se occupato: Croci ai cavi con carico leggero." → ["Croci ai cavi con carico leggero"] */
export function extractTextAlternatives(text:string) {
  const out:any[] = [];
  const re = /(?:sostituzion[ei]|alternativ[ae]|in alternativa|se (?:la macchina |l'attrezzo |l’attrezzo )?(?:è )?occupat[oa])[^:\n]{0,40}:\s*([^.\n]+)/gi;
  let m:any;
  while ((m = re.exec(txt(text)))) {
    m[1].split(/\s+oppure\s+|\s+o\s+|;|\/|,\s*(?=[A-ZÀ-Ý])/).map((x:string)=>x.trim()).filter((x:string)=>x.length > 2 && x.length < 80)
      .forEach((name:string)=>{ if (!out.some(o=>o.exerciseName.toLowerCase()===name.toLowerCase())) out.push({exerciseName:name, fromText:true}); });
  }
  return out;
}

// ---------- Superset guidati ----------
/**
 * Dopo una serie fatta nell'esercizio i (con supersetGroup): dove andare.
 * - next: indice dell'esercizio successivo del superset con serie ancora da fare
 * - rest: true se il giro è finito (si recupera prima di ripartire dal primo del gruppo)
 * Restituisce null se l'esercizio non è in un superset o il superset è finito.
 */
export function supersetStep(blocks:any[], i:number) {
  const g = txt(blocks?.[i]?.supersetGroup).trim();
  if (!g) return null;
  const members = toArray(blocks).map((b:any, k:number)=>({b, k})).filter(({b})=>txt(b?.supersetGroup).trim() === g).map(({k})=>k);
  if (members.length < 2) return null;
  const doneN = (k:number) => toArray(blocks[k]?.log).filter((x:any)=>x.done).length;
  // chi è rimasto indietro di un giro è stato saltato apposta: non ci si torna da soli
  const pending = (k:number) => toArray(blocks[k]?.log).some((x:any)=>!x.done) && (k === i || doneN(k) >= doneN(i) - (k > i ? 1 : 0));
  const pos = members.indexOf(i);
  const after = members.slice(pos+1).find(pending);
  if (after !== undefined) return {group:g, next:after, rest:false};
  const first = members.find(pending);
  if (first !== undefined) return {group:g, next:first, rest:true};
  return null;
}

// ---------- Cronometro serie a tempo ----------
export const SET_CLOCK_PREP_MS = 3000;
/** Nuovo cronometro: target in secondi (0 = cronometro libero che conta in avanti). Parte dopo 3″ di preparazione. */
export function newSetClock(ex:number, set:number, target:number, name:string, now:number = Date.now(), prepMs:number = SET_CLOCK_PREP_MS) {
  return {ex, set, target:Math.max(0, Math.round(target||0)), name, startAt:now + prepMs, pausedAt:null as number|null, pausedMs:0};
}
/** Secondi trascorsi (negativi durante la preparazione). */
export function setClockElapsed(c:any, now:number = Date.now()) {
  if (!c) return 0;
  return ((c.pausedAt || now) - c.startAt - (c.pausedMs || 0)) / 1000;
}
/** Stato da mostrare: preparazione, in corso o finito; secondi da mostrare e avanzamento 0-1. */
export function setClockView(c:any, now:number = Date.now()) {
  const e = setClockElapsed(c, now);
  if (e < 0) return {phase:'prep', seconds:Math.ceil(-e), elapsed:0, progress:0};
  if (c.target > 0) {
    const left = c.target - e;
    return {phase: left <= 0 ? 'done' : 'run', seconds:Math.max(0, Math.ceil(left)), elapsed:Math.min(c.target, Math.floor(e)), progress:Math.min(1, e / c.target)};
  }
  return {phase:'run', seconds:Math.floor(e), elapsed:Math.floor(e), progress:0};
}
export function pauseSetClock(c:any, now:number = Date.now()) { return c && !c.pausedAt ? {...c, pausedAt:now} : c; }
export function resumeSetClock(c:any, now:number = Date.now()) {
  if (!c || !c.pausedAt) return c;
  // in pausa durante la preparazione: si riparte con la preparazione rimanente
  return {...c, pausedMs:(c.pausedMs||0) + (now - c.pausedAt), pausedAt:null};
}

/** Serie a tempo per lato: finito il primo si cambia posizione (5″) e parte il secondo. Senza obiettivo il secondo dura quanto il primo. */
export const SIDE_SWITCH_MS = 5000;
export function secondSide(c:any, done:number, now:number = Date.now()) {
  return {...newSetClock(c.ex, c.set, c.target || done, c.name, now, SIDE_SWITCH_MS), side:2, first:done};
}
/** Tempo da registrare: per lato, il più corto dei due. */
export function clockResult(c:any, done:number) { return c?.side === 2 ? (done > 0 ? Math.min(c.first, done) : c.first) : done; }

/** Serie a tempo in automatico: indice della serie da far partire a fine recupero, -1 se nessuna.
 *  `armedId` è l'esercizio in cui è stato usato il cronometro: vale per le sue serie e per quelle a tempo dello stesso superset. */
export function autoTimedSet(blocks:any[], armedId:string, current:number):number {
  const list = toArray(blocks); const b = list[current]; const from = armedId ? list.find((x:any)=>x.id === armedId) : null;
  if (!b || !from || b.wod || toArray(b.circuit).length || !['duration','distance_time','rounds_time'].includes(txt(b.tracking?.mode))) return -1;
  const group = txt(b.supersetGroup).trim();
  if (b !== from && (!group || group !== txt(from.supersetGroup).trim())) return -1;
  return toArray(b.log).findIndex((x:any)=>!x.done);
}

// ---------- Esercizi saltati ----------
const hasSets = (b:any) => toArray(b?.log).length > 0;
const anyDone = (b:any) => toArray(b?.log).some((x:any)=>x.done);
const pendingEx = (b:any) => hasSets(b) && toArray(b.log).some((x:any)=>!x.done);
/** Esercizi prima di `current` lasciati senza nessuna serie fatta (es. macchina occupata). */
export function skippedBefore(blocks:any[], current:number) {
  return toArray(blocks).map((b:any,k:number)=>({b,k})).filter(({b,k})=>k < current && hasSets(b) && !anyDone(b)).map(({k})=>k);
}
/**
 * Dove porta "Succ.":
 * - esercizio corrente finito → torna al primo esercizio saltato; se non ce ne sono, il prossimo da fare;
 * - esercizio corrente non finito (lo stai saltando) → il prossimo da fare dopo di lui, poi i saltati.
 * Restituisce -1 se non resta niente da fare.
 */
export function nextExerciseIndex(blocks:any[], current:number) {
  const list = toArray(blocks);
  const curDone = hasSets(list[current]) && !pendingEx(list[current]);
  const skipped = skippedBefore(list, current);
  const after = list.findIndex((b:any,k:number)=>k > current && pendingEx(b));
  if (curDone && skipped.length) return skipped[0];
  if (after >= 0) return after;
  if (skipped.length) return skipped[0];
  const before = list.findIndex((b:any,k:number)=>k < current && pendingEx(b));
  return before;
}

// ---------- Modifiche alla sessione senza perdere serie fatte ----------
/** Indice della serie da togliere con "− Serie": l'ultima NON fatta. -1 se sono tutte fatte o ne resta una sola. */
export function removableSetIndex(log:any[]) {
  const l = toArray(log); if (l.length <= 1) return -1;
  for (let i = l.length - 1; i >= 0; i--) if (!l[i]?.done) return i;
  return -1;
}
/**
 * Sostituisce l'esercizio i con repl. Se nell'originale ci sono serie già fatte (macchina occupata a metà)
 * l'originale resta con quelle serie e il sostituto viene inserito dopo, con le serie mancanti.
 */
export function replaceBlock(blocks:any[], i:number, repl:any) {
  const list = [...toArray(blocks)]; const old = list[i];
  if (!old) return {blocks:list, index:i};
  const item = {...repl, supersetGroup: txt(repl?.supersetGroup).trim() || old.supersetGroup || ''};
  const done = toArray(old.log).filter((x:any)=>x?.done);
  if (!done.length) { list[i] = item; return {blocks:list, index:i}; }
  const workDone = done.filter((x:any)=>x.setType !== 'warmup').length;
  const left = Math.max(1, toArray(old.log).filter((x:any)=>x?.setType !== 'warmup').length - workDone);
  const log = toArray(item.log).slice(0, left);
  list[i] = {...old, log:done, sets:Math.max(1, workDone)};
  list.splice(i+1, 0, {...item, log, sets:log.length || item.sets});
  return {blocks:list, index:i+1};
}
/** True se la sessione ha esercizi e tutte le serie sono spuntate. */
export function allSetsDone(w:any) {
  const bl = toArray(w?.blocks);
  return bl.length > 0 && bl.every((b:any)=>toArray(b?.log).length > 0 && toArray(b.log).every((x:any)=>x.done));
}
/** Cosa viene dopo (barra del recupero): prossima serie dell'esercizio corrente, oppure il prossimo esercizio. */
export function upNext(blocks:any[], current:number):string {
  const list = toArray(blocks); let k = current;
  if (!pendingEx(list[k])) k = nextExerciseIndex(list, current);
  const b = list[k]; if (k < 0 || !b) return '';
  const i = toArray(b.log).findIndex((x:any)=>!x.done); const x = b.log[i] || {};
  const v = (key:string) => txt(x[key]).trim() || txt(x[HINT_OF[key]]).trim();
  const mode = txt(b.tracking?.mode, 'weight_reps');
  const goal = mode === 'weight_reps' ? [v('weightKg') && `${v('weightKg')} kg`, v('reps')].filter(Boolean).join(' × ')
    : mode === 'reps' ? (v('reps') && `${v('reps')} rip.`) : mode === 'distance_time' ? [v('distanceKm') && `${v('distanceKm')} km`, v('durationSec')].filter(Boolean).join(' · ') : mode === 'duration' ? v('durationSec') : '';
  const side = goal ? sideOf(b) : '';
  return [k === current ? `Serie ${i+1} di ${b.log.length}` : b.exerciseName, side ? `${goal} ${side}` : goal].filter(Boolean).join(' · ');
}

// ---------- Date scritte o scelte a mano ----------
/** Data AAAA-MM-GG realmente esistente (niente 31 febbraio) e non futura. */
export function isPastDateKey(key:any, today:string = todayKey()) {
  const t = txt(key).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(t) && localDateKey(dateFromKey(t)) === t && t <= today;
}

/** Settimane consecutive con obiettivo raggiunto. La settimana in corso conta se è già a posto, altrimenti non interrompe la serie. */
export function weekStreak(workouts:any[], goal:number, now:any = new Date()) {
  const g = Math.max(1, Number(goal) || 3); const counts:any = {};
  toArray(workouts).forEach((h:any)=>{ const k = mondayKey(h.date); counts[k] = (counts[k] || 0) + 1; });
  let n = 0; let cursor = mondayOf(now);
  for (let i = 0; i < 520; i++) {
    if ((counts[localDateKey(cursor)] || 0) >= g) n++; else if (i > 0) break;
    cursor = addDays(cursor, -7);
  }
  return n;
}

/** Import "Sostituisci": le schede nuove prendono il posto solo di quelle dello stesso ambiente (Palestra non tocca CrossFit). */
export function replaceProgramsSameEnv(current:any, incoming:any) {
  const envs = new Set(toArray(incoming?.programs).map(programEnv));
  const kept = toArray(current?.programs).filter((p:any)=>!envs.has(programEnv(p)));
  const used = new Set(kept.map((p:any)=>p.id));
  const fresh = toArray(incoming?.programs).map((p:any)=>used.has(p.id) ? {...p, id:`${p.id}-${Date.now().toString(36)}`} : p);
  return {bundle:{...incoming, programs:[...kept, ...fresh]}, index:kept.length, removed:toArray(current?.programs).length - kept.length};
}

// ---------- Prossimo allenamento ----------
/** Sessioni di una scheda: per id (dalla v0.16) o per titolo (sessioni precedenti). */
export function workoutsOfProgram(program:any, history:any[]) {
  // per id oppure per titolo: se la scheda viene reimportata (id nuovo, stesso titolo) la rotazione continua
  return toArray(history).filter((h:any)=>h?.kind==='workout' && ((!!h.programId && h.programId === program?.id) || (!!h.programTitle && h.programTitle === program?.title)))
    .sort((a:any,b:any)=>new Date(b.date).getTime()-new Date(a.date).getTime());
}
/** Traccia di una scheda: quante sessioni, l'ultima fatta, il prossimo giorno da fare. */
export function programProgress(program:any, history:any[]) {
  const days = toArray(program?.days);
  const list = workoutsOfProgram(program, history);
  const last = list.find((w:any)=>days.some((d:any)=>d.name === w.dayName)) || null;
  const lastIdx = last ? days.findIndex((d:any)=>d.name === last.dayName) : -1;
  return {sessions:list.length, last, lastDayIndex:lastIdx, nextDayIndex: days.length ? (lastIdx + 1) % days.length : 0};
}
/** Prossimo allenamento: della scheda attiva se scelta, altrimenti della scheda usata per ultima. */
export function nextWorkoutFor(bundle:any, history:any[], activeProgramId:string = '') {
  const programs = toArray(bundle?.programs);
  if (!programs.length) return null;
  let pIdx = activeProgramId ? programs.findIndex((p:any)=>p.id === activeProgramId) : -1;
  if (pIdx < 0) {
    const same = (w:any, p:any) => (!!w.programId && p.id === w.programId) || (!!w.programTitle && p.title === w.programTitle);
    const last = toArray(history).filter((h:any)=>h?.kind==='workout').sort((a:any,b:any)=>new Date(b.date).getTime()-new Date(a.date).getTime())
      .find((w:any)=>programs.some((p:any)=>same(w, p) && toArray(p.days).some((d:any)=>d.name === w.dayName)));
    pIdx = last ? programs.findIndex((p:any)=>same(last, p) && toArray(p.days).some((d:any)=>d.name === last.dayName)) : 0;
    if (pIdx < 0) pIdx = 0;
  }
  const pr = programProgress(programs[pIdx], history);
  return {programIndex:pIdx, dayIndex:pr.nextDayIndex, last:pr.last};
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
export const DATA_VERSION = 17;

/** Macchine Technogym/Panatta che fino alla v0.18 erano "presenti di default" (da v0.19 il catalogo è da spuntare). */
export const LEGACY_DEFAULT_ON = ['tg-chest-press','tg-chest-incline','tg-pectoral','tg-vertical-traction','tg-low-row','tg-upper-back','tg-shoulder-press','tg-delts','tg-arm-curl','tg-arm-extension','tg-leg-press','tg-leg-extension','tg-leg-curl','tg-multi-hip','tg-total-abdominal','pn-chest-press','pn-super-declined','pn-lat','pn-row','pn-tbar','pn-leg-press','pn-hyper','pn-abductor'];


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

  // v13: ogni sessione sa a quale scheda appartiene (programId), ricavato dal titolo se manca
  const programs = toArray(bundle?.programs);
  history.forEach((h:any) => {
    if (h?.kind === 'workout' && !h.programId) {
      const p = programs.find((x:any)=>x.title === h.programTitle);
      if (p?.id) h.programId = p.id;
    }
  });

  // v14: ogni sessione appartiene a un ambiente (palestra / crossfit)
  history.forEach((h:any) => { if (h?.kind === 'workout' && !h.environment) h.environment = workoutEnv(h, programs); });

  // Le voci "exercise" mancanti (backup parziali) vengono ricreate dagli allenamenti
  const exerciseIds = new Set(history.filter((h:any)=>h.kind==='exercise').map((h:any)=>h.workoutId));
  history.filter((h:any)=>h.kind==='workout' && !exerciseIds.has(h.id)).forEach((w:any) => {
    toArray(w.exercises).forEach((e:any) => history.push(exerciseEntry(w, e)));
  });

  // v12: l'allenamento in corso non deve contenere testo nei campi numerici ("51 kg", "12-15")
  let activeWorkout = s.activeWorkout && typeof s.activeWorkout === 'object' ? {...s.activeWorkout} : null;
  if (activeWorkout) {
    activeWorkout.blocks = toArray(activeWorkout.blocks).map((b:any)=>({...b, log: toArray(b.log).map((x:any)=>x?.done ? x : sanitizeLogEntry(x))}));
  }

  // v15: le macchine di marca diventano "da spuntare". Chi aveva già dati le teneva presenti di default:
  // restano presenti, tranne quelle spente a mano.
  let settings = s.settings;
  // v0.23: "ascolto continuo" sì/no è diventato la scelta di quando ascoltare
  if (settings && typeof settings === 'object' && settings.voiceHandsFree && !settings.voiceListen) settings = {...settings, voiceListen:'sempre'};
  if (settings && typeof settings === 'object' && Number(s.dataVersion || 0) < 15) {
    const gym = {...(settings.gymEquipment || {})};
    LEGACY_DEFAULT_ON.forEach(k => { if (gym[k] !== false) gym[k] = true; });
    settings = {...settings, gymEquipment: gym};
  }

  // v16: corsa all'aperto in corso (activeRun) valida o niente
  const ar = s.activeRun;
  const activeRun = ar && typeof ar === 'object' && Number.isFinite(Number(ar.startedAt)) ? {...ar, points: toArray(ar.points),
    // v17: allenamento guidato della corsa (obiettivo o ripetute)
    plan: ar.plan && typeof ar.plan === 'object' ? ar.plan : null, progress: ar.progress && Number.isFinite(Number(ar.progress.i)) ? {...ar.progress, laps: toArray(ar.progress.laps)} : null} : null;

  // v17: check del fisico. Id e data sempre presenti, ordine dal più recente, foto con la posa ('' = scattata prima)
  const bodyMetrics = sortByDateDesc(toArray(s.bodyMetrics).filter((m:any)=>m && typeof m === 'object').map((m:any,i:number)=>({
    ...m, id: txt(m.id) || `metric-${m.date || 'nodate'}-${i}`, date: Number.isFinite(new Date(m.date).getTime()) && m.date ? m.date : txt(s.savedAt) || new Date().toISOString()})));
  const progressPhotos = toArray(s.progressPhotos).filter((p:any)=>p && typeof p === 'object').map((p:any)=>({...p, pose: txt(p.pose)}));

  return {
    ...s,
    activeRun,
    ...(settings ? {settings} : {}),
    dataVersion: DATA_VERSION,
    activeWorkout,
    bundle,
    history: sortByDateDesc(history),
    calendar: s.calendar && typeof s.calendar === 'object' ? s.calendar : {},
    bodyMetrics,
    progressPhotos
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
    wod: e.wod || null,
    programId: workout.programId || '',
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

export function flattenBlocksAll(b:any) { return toArray(b?.programs).flatMap((p:any)=>flattenBlocks(p)); }

/** Durata stimata di un giorno di scheda (minuti), WOD compresi. */
export function estimateDayMinutes(blocks:any[]) {
  const sec = toArray(blocks).reduce((a:number, b:any) => {
    const w = b?.wod;
    if (w) {
      const work = w.format === 'amrap' || w.format === 'emom' ? w.minutes*60
        : w.format === 'for_time' ? (w.capMinutes || 15)*60*0.8
        : w.format === 'tabata' || w.format === 'intervals' ? w.rounds*(w.workSec + w.restSec)
        : (w.rounds || 1) * 150;
      return a + work + num(b.restSeconds, 0);
    }
    if (Number(b?.targetDurationSec) > 0 && Number(b?.sets) <= 1) return a + Number(b.targetDurationSec) + 60;
    return a + Math.max(1, num(b?.sets, 3)) * (45 + num(b?.restSeconds, 60));
  }, 0);
  return Math.round(sec / 60);
}

// ---------- Ambienti: Palestra / CrossFit ----------
export type Env = 'palestra' | 'crossfit' | 'corsa';
export const ENVS:Env[] = ['palestra', 'crossfit'];
/** Ambiente di una scheda: esplicito (environment) o dedotto da stile/titolo/WOD. */
export function programEnv(p:any):Env {
  const e = txt(p?.environment).toLowerCase();
  if (e === 'palestra' || e === 'crossfit') return e as Env;
  if (/funzional|crossfit|metcon|wod|hiit|functional/i.test(`${txt(p?.style)} ${txt(p?.title)}`)) return 'crossfit';
  const blocks = toArray(p?.days).flatMap((d:any)=>toArray(d?.blocks));
  const wods = blocks.filter((b:any)=>b?.wod || ['amrap','emom','for_time','tabata'].includes(txt(b?.type).toLowerCase())).length;
  return blocks.length && wods / blocks.length >= 0.25 ? 'crossfit' : 'palestra';
}
export function workoutEnv(w:any, programs:any[] = []):Env {
  const e = txt(w?.environment);
  if (e === 'palestra' || e === 'crossfit' || e === 'corsa') return e as Env;
  if (w?.run) return 'corsa';
  const p = toArray(programs).find((x:any)=>w?.programId ? x.id === w.programId : x.title === w?.programTitle);
  if (p) return programEnv(p);
  return toArray(w?.exercises).some((x:any)=>x?.wod) ? 'crossfit' : 'palestra';
}
/** Storico del solo ambiente scelto (sessioni + voci esercizio collegate). */
export function historyForEnv(history:any[], bundle:any, env:Env) {
  const programs = toArray(bundle?.programs);
  const envOf = new Map<string, Env>();
  toArray(history).forEach((h:any)=>{ if (h?.kind === 'workout') envOf.set(h.id, workoutEnv(h, programs)); });
  return toArray(history).filter((h:any)=>{
    if (h?.kind === 'workout') return envOf.get(h.id) === env;
    if (h?.kind === 'exercise') return (envOf.get(h.workoutId) ?? (h.wod ? 'crossfit' : 'palestra')) === env;
    return true;
  });
}

// =====================================================================
// Comandi vocali: dal testo riconosciuto (italiano) a un'azione. Puro, testato.
// =====================================================================
const NUM_WORDS:Record<string, number> = {zero:0, un:1, uno:1, una:1, due:2, tre:3, quattro:4, cinque:5, sei:6, sette:7, otto:8, nove:9, dieci:10,
  undici:11, dodici:12, tredici:13, quattordici:14, quindici:15, sedici:16, diciassette:17, diciotto:18, diciannove:19, venti:20,
  venticinque:25, trenta:30, quaranta:40, quarantacinque:45, cinquanta:50, sessanta:60, settanta:70, ottanta:80, novanta:90, cento:100, mezzo:0.5};

const TENS:Record<string, number> = {vent:20, trent:30, quarant:40, cinquant:50, sessant:60, settant:70, ottant:80, novant:90};
const UNITS:Record<string, number> = {uno:1, due:2, tre:3, quattro:4, cinque:5, sei:6, sette:7, otto:8, nove:9};
/** "ventidue" → 22, "trentotto" → 38, "centoventi" → 120; null se non è un numero. */
function wordNumber(w:string):number|null {
  if (w in NUM_WORDS) return NUM_WORDS[w];
  if (w.startsWith('cento') && w.length > 5) { const r = wordNumber(w.slice(5)); return r === null ? null : 100 + r; }
  for (const [stem, v] of Object.entries(TENS)) {
    if (!w.startsWith(stem)) continue;
    const rest = w.slice(stem.length).replace(/^[ia]/, '');
    if (!rest) return v;
    if (rest in UNITS) return v + UNITS[rest];
    if (('u' + rest) in UNITS || ('o' + rest) in UNITS) return v + (UNITS['u' + rest] ?? UNITS['o' + rest]);
  }
  return null;
}

/** Testo normalizzato: minuscolo, senza accenti/punteggiatura, numeri in parole → cifre, "7 e mezzo" → "7.5". */
export function normalizeSpoken(raw:string) {
  let t = String(raw ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/(\d),(\d)/g, '$1.$2').replace(/[^a-z0-9.\s]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.split(' ').map(w => { const n = wordNumber(w); return n === null ? w : String(n); }).join(' ');
  t = t.replace(/(\d+) (minut[oi] )?e 0\.5\b/g, (_m, a, u) => `${Number(a) + 0.5}${u ? ' minuti' : ''}`).replace(/\b0\.5 minut[oi]\b/g, '30 secondi');
  return t;
}

/** Secondi detti a voce: "90", "90 secondi", "2 minuti", "1 minuto e 30", "un minuto e mezzo". */
export function spokenSeconds(t:string):number {
  const m = t.match(/(\d+(?:\.\d+)?) ?(?:minut[oi]|min)(?: e (\d+)(?: ?second[oi])?)?/);
  if (m) return Math.round(Number(m[1]) * 60 + Number(m[2] || 0));
  const s = t.match(/(\d+) ?(?:second[oi]|sec)?\b/);
  return s ? Number(s[1]) : 0;
}

export type VoiceCommand =
  | {type:'next', exercise?:boolean} | {type:'skip', exercise?:boolean} | {type:'prev', exercise?:boolean} | {type:'done', weightKg?:number, reps?:number, durationSec?:number}
  | {type:'timerStart', seconds?:number} | {type:'timerStop'} | {type:'timerAdd', seconds:number} | {type:'timeLeft'}
  | {type:'clockStart'} | {type:'clockStop'} | {type:'status'} | {type:'weight'} | {type:'remaining'} | {type:'repeat'}
  | {type:'addSet'} | {type:'removeSet'} | {type:'finish'} | {type:'silence'} | {type:'help'} | {type:'stopListening'}
  | {type:'ping'} | {type:'weightAdd', kg:number} | {type:'undo'} | {type:'fix', weightKg?:number, reps?:number, durationSec?:number}
  // comandi il cui effetto dipende dalla schermata: li traduce resolveCommand (voicecontrol.ts)
  | {type:'start', what:string} | {type:'pause', stop?:boolean} | {type:'resume'} | {type:'end', soft?:boolean} | {type:'save'} | {type:'close'} | {type:'ok'}
  | {type:'open', what:string} | {type:'goto', n:number} | {type:'round', d:number} | {type:'extra', n:number} | {type:'suggested'} | {type:'unknown', text:string};

/** Sezioni e finestre che si aprono a voce, e ambienti da avviare. */
const VOICE_PLACES:[RegExp, string][] = [
  [/\b(home|menu)\b/, 'home'], [/\b(wod)\b/, 'wod'], [/\balternativ[ae]\b/, 'alternative'], [/\bopzioni\b/, 'opzioni'], [/\bcome si fa\b/, 'comesifa'],
  [/\bgrafic[io]\b/, 'grafici'], [/\brecord\b/, 'record'], [/\bstorico\b/, 'storico'], [/\bcorpo\b/, 'corpo'], [/\bprogressi\b/, 'progressi'],
  [/\bsched[ae]\b/, 'schede'], [/\b(altro|impostazioni)\b/, 'altro'], [/\bcross ?fit\b/, 'crossfit'], [/\bcorsa\b/, 'corsa'], [/\bpalestra\b/, 'palestra'], [/\b(allenamento|allenati)\b/, 'allenamento']
];
const voicePlace = (t:string) => VOICE_PLACES.find(([re])=>re.test(t))?.[1] || '';

/** Peso, ripetizioni o durata detti in una frase già normalizzata. */
function spokenValues(t:string):{weightKg?:number, reps?:number, durationSec?:number} {
  const pair = t.match(/^(?:\D*\s)?(\d+(?:\.\d+)?) ?(?:per|x) ?(\d+)$/); // "60 per 8", "60x8"
  if (pair) return {weightKg:Number(pair[1]), reps:Number(pair[2])};
  const out:any = {};
  const kg = t.match(/(\d+(?:\.\d+)?) ?(?:chili|chilo|kg|kili)\b/);
  if (kg) out.weightKg = Number(kg[1]);
  const reps = t.match(/\b(?:per|x) ?(\d+)\b/) || t.match(/(\d+) ?(?:ripetizioni|ripetizione|rip|reps|volte)\b/);
  if (reps) out.reps = Number(reps[1]);
  const dur = t.match(/(\d+(?:\.\d+)?) ?(?:minut[oi]|second[oi])/);
  if (dur && !kg && !reps) out.durationSec = spokenSeconds(t);
  if (!kg && !reps && !dur) { const n = t.match(/\b(\d+(?:\.\d+)?)\b/); if (n) out.reps = Number(n[1]); }
  return out;
}

/** "fatto" è una parola corta e il telefono la scrive spesso male: da sola vale anche se cambia una lettera (patto, atto, fato, fatti). */
function soundsDone(t:string) {
  const w = t.replace(/^(ho|o|e|a) /, ''); if (w === 'fatto fatto' || ['fat','facto','fatto tutto','completa','serie completa'].includes(w)) return true;
  if (w.includes(' ') || w.length < 4 || w.length > 6) return false;
  const a = 'fatto'; let i = 0; while (i < a.length && a[i] === w[i]) i++;
  return a.slice(i + 1) === w.slice(i + 1) || a.slice(i + 1) === w.slice(i) || a.slice(i) === w.slice(i + 1);
}

export function parseVoiceCommand(raw:string):VoiceCommand {
  const t = normalizeSpoken(raw);
  const has = (re:RegExp) => re.test(t);
  if (!t) return {type:'unknown', text:''};
  if (has(/\b(smetti di ascoltare|stop ascolto|basta comandi|fine comandi|spegni (il )?microfono)\b/)) return {type:'stopListening'};
  if (has(/\b(silenzio|zitto|zitta|stai zitt|basta parlare|stop voce)\b/)) return {type:'silence'};
  if (has(/\b(aiuto|comandi|cosa posso dire|che cosa posso dire)\b/)) return {type:'help'};
  if (has(/\b(termina|finisci|chiudi|concludi) (l )?allenamento\b/)) return {type:'finish'};
  // comandi validi in tutte le schermate
  if (has(/^(salva|registra)( (l |la |il )?(allenamento|corsa|tutto))?$/)) return {type:'save'};
  if (has(/^chiudi( tutto| (la |il )?(finestra|pagina|riepilogo))?$/)) return {type:'close'};
  if (has(/^(ok|okay)$/)) return {type:'ok'};
  if (has(/^(apri|mostra|mostrami|vai (a|in|al|alla|alle|allo|all|ai|su|nella|nelle|nei))\b/) || has(/^(alternative|opzioni|come si fa)$/)) {
    const n = t.match(/\besercizio (?:numero )?(\d+)$/); if (n) return {type:'goto', n:Number(n[1])};
    const what = voicePlace(t); if (what) return {type:'open', what};
  }
  const nEx = t.match(/^esercizio (?:numero )?(\d+)$/); if (nEx) return {type:'goto', n:Number(nEx[1])};
  if (has(/^(inizia|iniziamo|comincia|cominciamo|avvia|via|parti|partiamo|start)\b/) && !has(/\b(timer|cronometro|recupero|pausa)\b/)) return {type:'start', what: has(/\bliber[oa]\b/) && !has(/\bcorsa\b/) ? 'libero' : voicePlace(t)};
  if (has(/^(metti in )?pausa( (la )?corsa| (il )?(circuito|wod|cronometro))?$/)) return {type:'pause'};
  if (has(/^(stop|ferma|fermati|fermo)$/)) return {type:'pause', stop:true};
  if (has(/^(riprendi|riprendiamo|riparti|ripartiamo|continua)\b/)) return {type:'resume'};
  if (has(/^(finito|finita)$/)) return {type:'end', soft:true};
  if (has(/^(fine|termina|finisci)( (la |il )?(corsa|circuito|wod))?$/)) return {type:'end'};
  if (has(/\b(usa|metti)\b.*\bsuggerito\b/)) return {type:'suggested'};
  if (has(/^(un |1 )?(round|raund)$/) || has(/\b(piu|aggiungi|altro|fatto|finito|completato)\b.*\b(round|raund)\b/) || has(/\b(round|raund) (fatto|finito|completato)\b/)) return {type:'round', d:1};
  if (has(/\b(togli|meno|rimuovi)\b.*\b(round|raund)\b/)) return {type:'round', d:-1};
  const extra = t.match(/\b(?:piu|aggiungi) (\d+) (?:ripetizioni|ripetizione|rip|reps)\b/); if (extra) return {type:'extra', n:Number(extra[1])};
  if (has(/\b(mi senti|mi ascolti|ci sei|sei in ascolto|prova microfono)\b/)) return {type:'ping'};
  // timer di recupero
  if (has(/\b(ferma|stop|stoppa|annulla|salta|togli|basta)\b.*\b(timer|recupero|pausa)\b/)) return {type:'timerStop'};
  if (has(/\b(quanto manca|quanto recupero|tempo rimasto|quanti secondi|quanto tempo)\b/)) return {type:'timeLeft'};
  const dKg = t.match(/\b(aggiungi|piu|aumenta|alza|meno|togli|abbassa|scala)\b.*?(\d+(?:\.\d+)?) ?(?:chili|chilo|kg|kili)\b/);
  if (dKg) return {type:'weightAdd', kg:Number(dKg[2]) * (/meno|togli|abbassa|scala/.test(dKg[1]) ? -1 : 1)};
  if (has(/\b(aggiungi|piu|allunga)\b/) && has(/\d/) && !has(/\bserie\b/)) return {type:'timerAdd', seconds: spokenSeconds(t) || 30};
  if (has(/\b(meno|togli|accorcia)\b/) && has(/\d/) && !has(/\bserie\b/)) return {type:'timerAdd', seconds: -(spokenSeconds(t) || 15)};
  // cronometro delle serie a tempo
  if (has(/\b(cambi[ao]|altro) lato\b/)) return {type:'clockStop'};
  if (has(/\b(ferma|stop|stoppa)\b.*\bcronometro\b/)) return {type:'clockStop'};
  if (has(/\bcronometro\b/)) return {type:'clockStart'};
  if (has(/\b(timer|recupero|pausa)\b/)) { const s = spokenSeconds(t); return s ? {type:'timerStart', seconds:s} : {type:'timerStart'}; }
  // rimedio a un comando capito male: "annulla" toglie l'ultima serie segnata, "correggi 62 chili per 8" la riscrive
  if (has(/\b(annulla|cancella|correggi|correzione|sbagliato|errore)\b/)) {
    const v = spokenValues(t);
    return Object.keys(v).length ? {type:'fix', ...v} : {type:'undo'};
  }
  // serie
  if (has(/\b(aggiungi|metti)\b.*\bserie\b/)) return {type:'addSet'};
  if (has(/\b(togli|rimuovi|elimina)\b.*\bserie\b/)) return {type:'removeSet'};
  if (has(/\b(fatto|fatta|fatte|finito|finita|completat[ao]|serie ok|ok serie|registra|segna|spunta|flagga)\b/) || soundsDone(t) || has(/\d+(\.\d+)? (chili|chilo|kg|kili)\b/) || has(/\d+ (ripetizioni|ripetizione|rip|reps)\b/) || has(/^\d+(\.\d+)? ?(per|x) ?\d+$/)) {
    return {type:'done', ...spokenValues(t)};
  }
  // navigazione
  if (has(/\bsalta\b/)) return has(/\besercizio\b/) ? {type:'skip', exercise:true} : {type:'skip'};
  if (has(/\b(indietro|precedente|torna)\b/)) return has(/\besercizio\b/) ? {type:'prev', exercise:true} : {type:'prev'};
  if (has(/\b(avanti|prossimo|prossima|successivo|successiva|next|vai)\b/)) return has(/\besercizio\b/) ? {type:'next', exercise:true} : {type:'next'};
  // informazioni a richiesta
  if (has(/\b(peso|chili|carico|suggerimento|ultima volta)\b/)) return {type:'weight'};
  if (has(/\b(quanti esercizi|cosa manca|che manca|riepilogo)\b/)) return {type:'remaining'};
  if (has(/\b(ripeti|non ho capito|come scusa)\b/)) return {type:'repeat'};
  if (has(/\b(dove sono|che serie|a che punto|stato|cosa devo fare|che esercizio|quale esercizio)\b/)) return {type:'status'};
  return {type:'unknown', text:t};
}

export const VOICE_HELP = [
  {title:'In ogni schermata', items:[['apri schede / progressi / corsa / WOD…', 'va a quella sezione'], ['inizia palestra / CrossFit / corsa', 'fa partire l’allenamento'], ['inizia', 'fa partire quello che è pronto sullo schermo'], ['pausa / riprendi', 'corsa, WOD, circuito, cronometro'], ['chiudi', 'chiude la finestra aperta']]},
  {title:'Esercizi', items:[['avanti / prossimo', 'esercizio successivo (torna ai saltati)'], ['salta esercizio', 'passa oltre'], ['indietro', 'esercizio precedente'], ['esercizio 3', 'va al numero 3'], ['alternative / opzioni / come si fa', 'apre quella parte']]},
  {title:'Serie', items:[['fatto (o serie fatta, segna, spunta)', 'segna la serie con i valori proposti'], ['60 chili per 8', 'segna la serie con peso e ripetizioni'], ['fatto 10', 'segna la serie con 10 ripetizioni'], ['più 5 chili / meno 5 chili', 'cambia il peso delle serie da fare'], ['usa suggerito', 'mette il peso suggerito'], ['annulla', 'toglie l’ultima serie segnata'], ['correggi 62 chili per 8', 'riscrive l’ultima serie segnata'], ['aggiungi serie / togli serie', 'cambia il numero di serie']]},
  {title:'Timer', items:[['avvia timer / recupero', 'recupero previsto dalla scheda'], ['recupero 2 minuti', 'recupero di durata a scelta'], ['più 30 / meno 15', 'allunga o accorcia il recupero'], ['salta', 'durante il recupero: lo chiude'], ['ferma timer', 'chiude il recupero'], ['quanto manca', 'secondi rimasti'], ['cronometro / ferma cronometro', 'serie a tempo']]},
  {title:'WOD e circuiti', items:[['via', 'fa partire WOD o circuito'], ['round', 'segna un round (togli round per correggere)'], ['più 5', 'ripetizioni extra'], ['finito', 'ferma il WOD e salva il punteggio'], ['avanti / fatto', 'circuito: stazione successiva'], ['indietro', 'circuito: stazione precedente'], ['termina circuito', 'lo chiude con i round fatti']]},
  {title:'Corsa', items:[['pausa / riprendi', ''], ['salta', 'tratto successivo'], ['quanto manca', 'distanza, tempo, passo e fine del tratto'], ['fine corsa', 'mette in pausa e chiede conferma'], ['salva corsa', 'dopo “fine corsa”: la registra']]},
  {title:'Audio a richiesta', items:[['dove sono', 'esercizio, serie e obiettivo'], ['peso', 'peso suggerito e ultima volta'], ['cosa manca', 'esercizi e serie rimasti'], ['ripeti', 'ripete l’ultimo messaggio'], ['silenzio', 'interrompe la voce']]},
  {title:'Altro', items:[['mi senti?', 'risponde e dice quale microfono sta usando'], ['coach …', 'davanti a un comando: l’app ti risponde sempre, anche se non ha capito'], ['termina allenamento', 'apre il riepilogo'], ['salva', 'nel riepilogo: registra l’allenamento'], ['aiuto', 'elenco dei comandi'], ['smetti di ascoltare', 'spegne il microfono']]}
];

// =====================================================================
// Storico per l'AI: riassunto compatto da caricare su ChatGPT (analisi + nuova scheda). Puro, testato.
// =====================================================================
/** Serie di lavoro in forma breve: "60x8", "12 rip", "1:30", "2 km 10:00", "5 round". */
export function shortSet(x:any, mode:string) {
  const n = (v:number) => String(Math.round(v * 100) / 100);
  if (mode === 'weight_reps') return `${n(setWeightValue(x)) || 0}x${n(setRepsValue(x)) || 0}`;
  if (mode === 'reps') return `${n(setRepsValue(x))} rip`;
  if (mode === 'duration') return fmt(setDurationValue(x));
  if (mode === 'distance_time') return `${n(setDistanceValue(x))} km ${fmt(setDurationValue(x))}`;
  return `${isCapped(x) ? 'time cap, ' : ''}${n(setRoundsValue(x))} round${Number(x?.extraReps) ? `+${x.extraReps} rip` : ''}${setDurationValue(x) ? ' ' + fmt(setDurationValue(x)) : ''}`;
}

export function historyForAI(history:any[], opts:any = {}) {
  const now = opts.now ? new Date(opts.now) : new Date();
  const weeks = Number(opts.weeks) || 12;
  const from = addDays(mondayOf(now), -7 * (weeks - 1));
  const all = sortByDateDesc(toArray(history));
  const workouts = all.filter((h:any)=>h.kind === 'workout' && new Date(h.date).getTime() >= from.getTime());
  const entries = all.filter((h:any)=>h.kind === 'exercise' && new Date(h.date).getTime() >= from.getTime() && toArray(h.log).some(isWorkSet));
  const day = (d:any) => localDateKey(d);

  // frequenza settimanale
  const perWeek:any = {};
  for (let i = 0; i < weeks; i++) perWeek[localDateKey(addDays(from, 7 * i))] = 0;
  workouts.forEach((w:any)=>{ const k = mondayKey(w.date); if (k in perWeek) perWeek[k]++; });

  // andamento per esercizio (dal più vecchio al più recente)
  const byEx = new Map<string, any[]>();
  entries.forEach((e:any)=>{ const k = memoryKey(e); if (!byEx.has(k)) byEx.set(k, []); byEx.get(k)!.push(e); });
  const exercises = Array.from(byEx.values()).map((list:any[])=>{
    const chron = [...list].reverse();
    const mode = txt(chron[chron.length-1].trackingMode, 'weight_reps');
    const sessions = chron.map((e:any)=>{
      const work = toArray(e.log).filter(isWorkSet);
      const top = work.reduce((a:any,x:any)=>!a || setWeightValue(x) * (1 + setRepsValue(x)/30) > setWeightValue(a) * (1 + setRepsValue(a)/30) ? x : a, null);
      return {date: day(e.date), sets: work.map((x:any)=>shortSet(x, mode)).join(', '), ...(mode === 'weight_reps' ? {e1RM: estimate1RM(setWeightValue(top), setRepsValue(top)), volume: Math.round(logVolume(work))} : {})};
    });
    const first = sessions[0], last = sessions[sessions.length-1];
    const out:any = {exercise: txt(chron[chron.length-1].exercise), equipment: txt(chron[chron.length-1].equipment), muscles: toArray(chron[chron.length-1].muscles), trackingMode: mode,
      targetReps: txt(chron[chron.length-1].targetReps), sessionsCount: sessions.length, lastDate: last.date, recent: sessions.slice(-8)};
    if (mode === 'weight_reps' && first.e1RM && sessions.length > 1) out.e1RMChangePct = Math.round((last.e1RM - first.e1RM) / first.e1RM * 1000) / 10;
    if (mode === 'weight_reps') out.bestE1RM = Math.max(...sessions.map((s:any)=>s.e1RM || 0));
    return out;
  }).sort((a:any,b:any)=>b.sessionsCount - a.sessionsCount || a.exercise.localeCompare(b.exercise));

  // sedute recenti, compatte
  const recentSessions = workouts.slice(0, Number(opts.sessions) || 30).map((w:any)=>({
    date: day(w.date), program: txt(w.programTitle), day: txt(w.dayName), environment: txt(w.environment), minutes: Number(w.durationMinutes) || null,
    volumeKg: Number(w.volume) || Math.round(workoutVolume(w)),
    exercises: toArray(w.exercises).map((e:any)=>{ const mode = txt(e?.tracking?.mode || e?.log?.[0]?.trackingMode, 'weight_reps');
      return `${txt(e.exerciseName)}: ${toArray(e.log).filter(isWorkSet).map((x:any)=>shortSet(x, mode)).join(', ') || 'nessuna serie'}${txt(e.sessionNote) ? ` (nota: ${txt(e.sessionNote)})` : ''}`; }),
    ...(txt(w.note) ? {note: txt(w.note)} : {})
  }));

  const minutes = workouts.map((w:any)=>Number(w.durationMinutes) || 0).filter(Boolean);
  return {
    schema: 'ai_gym_coach_history_for_ai_v1',
    exportedAt: now.toISOString(),
    period: {from: localDateKey(from), to: localDateKey(now), weeks},
    summary: {
      sessions: workouts.length,
      avgPerWeek: Math.round(workouts.length / weeks * 10) / 10,
      avgMinutes: minutes.length ? Math.round(minutes.reduce((a:number,b:number)=>a+b, 0) / minutes.length) : null,
      totalVolumeKg: Math.round(workouts.reduce((a:number,w:any)=>a + (Number(w.volume) || workoutVolume(w)), 0)),
      sessionsPerWeek: perWeek
    },
    exercises,
    recentSessions,
    legend: 'Serie: "60x8" = 60 kg per 8 ripetizioni; solo serie di lavoro completate (niente riscaldamento). e1RM = massimale stimato (Epley). Date in formato AAAA-MM-GG.'
  };
}

// =====================================================================
// Durata reale della sessione: un allenamento dimenticato aperto non deve durare 20 ore. Puro, testato.
// =====================================================================
export const IDLE_LIMIT_MIN = 90;
/** Minuti della sessione: se dall'ultima attività sono passati più di 90 minuti, la sessione finisce lì (+5 min). */
export function sessionMinutes(w:any, now:number = Date.now()) {
  if (!w) return 0;
  if (w.durationMinutesOverride) return Number(w.durationMinutesOverride);
  const start = new Date(w.startedAt).getTime(); if (!Number.isFinite(start)) return 0;
  const last = Number(w.lastActivityAt) || start;
  const end = now - last > IDLE_LIMIT_MIN * 60000 ? last + 5 * 60000 : now;
  return Math.max(0, Math.round((end - start) / 60000));
}
/** Allenamento rimasto aperto: nessuna attività da più di 4 ore. */
export function isStaleWorkout(w:any, now:number = Date.now()) {
  if (!w || w.manualEntry || w.editingId) return false;
  const last = Number(w.lastActivityAt) || new Date(w.startedAt).getTime();
  return Number.isFinite(last) && now - last > 4 * 3600000;
}
export const doneSetsCount = (w:any) => toArray(w?.blocks).reduce((a:number,b:any)=>a + toArray(b?.log).filter((x:any)=>x?.done).length, 0);

// =====================================================================
// Corsa all'aperto (GPS): distanza, passo, km parziali, migliori prestazioni, GPX. Puro, testato.
// Un punto è {t: ms epoch, lat, lon, alt?, acc?, mt: secondi di movimento (pause escluse), seg: tratto (cambia dopo ogni pausa)}.
// =====================================================================
export function haversine(a:any, b:any) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat/2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon/2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Scarta i punti GPS imprecisi (> 35 m), i salti impossibili (> 11 m/s, cioè sotto 1:30/km) e il tremolio da fermo (< 2 m). */
export function cleanTrack(points:any[]) {
  const out:any[] = [];
  for (const p of toArray(points)) {
    if (!Number.isFinite(p?.lat) || !Number.isFinite(p?.lon)) continue;
    if (Number(p.acc) > 35) continue;
    const prev = out[out.length-1];
    if (prev && prev.seg === p.seg) {
      const d = haversine(prev, p); const dt = Math.max(0.001, (p.mt ?? p.t/1000) - (prev.mt ?? prev.t/1000));
      if (d < 2) continue;
      if (d / dt > 11) continue;
    }
    out.push(p);
  }
  return out;
}

/** Distanza cumulata (m) punto per punto; tra due tratti (pausa) la distanza non si somma. */
export function cumulative(points:any[]) {
  let d = 0; const out:number[] = [];
  points.forEach((p:any, i:number) => { if (i && points[i-1].seg === p.seg) d += haversine(points[i-1], p); out.push(d); });
  return out;
}

/** Tempo (s di movimento) per coprire `meters` nel tratto più veloce (finestra scorrevole). 0 se la corsa è più corta. */
export function bestEffort(points:any[], meters:number) {
  const c = cumulative(points); let best = 0; let j = 0;
  for (let i = 0; i < points.length; i++) {
    while (j < i && c[i] - c[j+1] >= meters) j++;
    if (c[i] - c[j] >= meters) {
      // interpolazione: tempo esatto per "meters" partendo da j
      const over = c[i] - c[j] - meters; const segLen = c[i] - c[i-1] || 1;
      const t = (points[i].mt - points[j].mt) - over / segLen * (points[i].mt - points[i-1].mt);
      if (!best || t < best) best = t;
    }
  }
  return Math.round(best);
}

/** Tempi dei singoli km (secondi), interpolati sul punto esatto del km. */
export function kmSplits(points:any[]) {
  const c = cumulative(points); const out:number[] = []; let mark = 1000; let lastT = points[0]?.mt || 0;
  for (let i = 1; i < points.length; i++) {
    while (c[i] >= mark) {
      const f = (mark - c[i-1]) / ((c[i] - c[i-1]) || 1);
      const t = points[i-1].mt + f * (points[i].mt - points[i-1].mt);
      out.push(Math.round(t - lastT)); lastT = t; mark += 1000;
    }
  }
  return out;
}

export function elevationGain(points:any[]) {
  let g = 0; let ref:number|null = null;
  for (const p of points) { if (!Number.isFinite(p.alt)) continue; if (ref === null) { ref = p.alt; continue; } const d = p.alt - ref; if (d > 3) { g += d; ref = p.alt; } else if (d < -3) ref = p.alt; }
  return Math.round(g);
}

/** Passo in s/km → "5:30". */
export function formatPace(sec:number) { if (!sec || !Number.isFinite(sec) || sec > 3600) return '--:--'; const s = Math.round(sec); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`; }
/** Durata lunga → "1:05:30" / "25:10". */
export function formatDuration(sec:number) { const s = Math.max(0, Math.round(sec)); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = s%60; return h ? `${h}:${String(m).padStart(2,'0')}:${String(x).padStart(2,'0')}` : `${m}:${String(x).padStart(2,'0')}`; }

/** Passo degli ultimi ~30 s di movimento (s/km). */
export function currentPace(points:any[], windowSec = 30, nowSec = 0) {
  const pts = cleanTrack(points); if (pts.length < 2) return 0;
  const last = pts[pts.length-1]; let d = 0; let i = pts.length - 1;
  if (nowSec && nowSec - last.mt > 12) return 0; // fermo o senza segnale: non mostrare il passo di prima
  while (i > 0 && last.mt - pts[i-1].mt <= windowSec && pts[i-1].seg === last.seg) { d += haversine(pts[i-1], pts[i]); i--; }
  const dt = last.mt - pts[i].mt;
  return d > 20 && dt > 0 ? dt / (d / 1000) : 0;
}

export const RUN_EFFORTS = [{m:1000, label:'1 km'}, {m:5000, label:'5 km'}, {m:10000, label:'10 km'}, {m:21097, label:'Mezza'}];

/** Riassunto di una corsa (movingSec = tempo di movimento dal cronometro, pause escluse). */
export function runSummary(points:any[], movingSec:number) {
  const pts = cleanTrack(points);
  const c = cumulative(pts); const distM = c[c.length-1] || 0;
  const best:any = {}; RUN_EFFORTS.forEach(e=>{ const t = distM >= e.m ? bestEffort(pts, e.m) : 0; if (t) best[e.m] = t; });
  return {distanceKm: Math.round(distM / 10) / 100, durationSec: Math.round(movingSec), paceSecPerKm: distM > 50 ? Math.round(movingSec / (distM / 1000)) : 0,
    splits: kmSplits(pts), elevGainM: elevationGain(pts), best};
}

/** Percorso ridotto per il salvataggio: al massimo maxN punti [lat, lon, secondi dall'inizio, quota]. */
export function simplifyRoute(points:any[], maxN = 600) {
  const pts = cleanTrack(points); if (!pts.length) return [];
  const step = Math.max(1, Math.ceil(pts.length / maxN)); const t0 = pts[0].t;
  const pick = pts.filter((_:any, i:number)=>i % step === 0 || i === pts.length - 1);
  return pick.map((p:any)=>[Math.round(p.lat*1e6)/1e6, Math.round(p.lon*1e6)/1e6, Math.round((p.t - t0)/1000), Number.isFinite(p.alt) ? Math.round(p.alt) : null, p.seg || 0]);
}

/** Voce di storico per una corsa: compatibile con record, grafici e storico (tracking distance_time). */
export function runWorkout(run:any) {
  const id = run.id || `run-${new Date(run.startedAt).getTime()}`;
  const ex = {id:'run-outdoor', exerciseName: run.manual ? 'Corsa (manuale)' : 'Corsa all’aperto', equipmentName:'Corsa', type:'cardio', targetMuscles:['Cardio','Gambe'], tracking:{mode:'distance_time'},
    log:[{set:1, setType:'work', done:true, distanceKm: run.distanceKm, durationSec: run.durationSec, trackingMode:'distance_time'}]};
  const w:any = {id, kind:'workout', date: new Date(run.startedAt).toISOString(), startedAt: new Date(run.startedAt).toISOString(), programTitle:'Corsa', dayName: run.title || 'Corsa all’aperto',
    environment:'corsa', exercises:[ex], durationMinutes: Math.max(1, Math.round(run.durationSec / 60)), volume:0, note: txt(run.note),
    run: {distanceKm: run.distanceKm, durationSec: run.durationSec, paceSecPerKm: run.paceSecPerKm, splits: toArray(run.splits), elevGainM: run.elevGainM || 0, best: run.best || {}, route: toArray(run.route), manual: !!run.manual,
      ...(run.planLabel ? {planLabel: run.planLabel} : {}), ...(run.planId ? {planId: run.planId} : {}), ...(toArray(run.laps).length ? {laps: run.laps} : {})}, ...(toArray(run.prs).length ? {prs: run.prs} : {})};
  return [w, exerciseEntry(w, ex)];
}

/** Statistiche delle corse salvate: settimana, mese, totale e migliori prestazioni di sempre. */
export function runStats(history:any[], now:any = new Date()) {
  const runs = sortByDateDesc(toArray(history).filter((h:any)=>h?.kind === 'workout' && h.run));
  const wk = mondayOf(now).getTime(); const n = new Date(now); const mo = new Date(n.getFullYear(), n.getMonth(), 1).getTime();
  const km = (l:any[]) => Math.round(l.reduce((a:number,r:any)=>a + (Number(r.run.distanceKm) || 0), 0) * 10) / 10;
  const best:any = {};
  runs.forEach((r:any)=>{ Object.entries(r.run.best || {}).forEach(([m, t]:any)=>{ if (t && (!best[m] || t < best[m].sec)) best[m] = {sec:t, date:r.date, id:r.id}; }); });
  const longest = runs.reduce((a:any,r:any)=>!a || r.run.distanceKm > a.run.distanceKm ? r : a, null);
  const weeks:any[] = [];
  for (let i = 7; i >= 0; i--) { const s = addDays(mondayOf(now), -7*i); const e = addDays(s, 7); weeks.push({label:`${s.getDate()}/${s.getMonth()+1}`, value: km(runs.filter((r:any)=>{ const t = new Date(r.date).getTime(); return t >= s.getTime() && t < e.getTime(); }))}); }
  return {runs, count: runs.length, weekKm: km(runs.filter((r:any)=>new Date(r.date).getTime() >= wk)), monthKm: km(runs.filter((r:any)=>new Date(r.date).getTime() >= mo)), totalKm: km(runs),
    best, longest: longest ? {km: longest.run.distanceKm, date: longest.date} : null, weeks};
}

/** GPX 1.1 da caricare su Strava, Garmin Connect o altre app (strava.com → Carica attività). */
export function toGPX(w:any) {
  const route = toArray(w?.run?.route); const t0 = new Date(w?.startedAt || w?.date).getTime();
  const esc = (x:string) => x.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const segs:any[][] = []; route.forEach((p:any)=>{ const k = p[4] || 0; (segs[k] = segs[k] || []).push(p); });
  const pts = (l:any[]) => l.map((p:any)=>`      <trkpt lat="${p[0]}" lon="${p[1]}">${p[3] != null ? `<ele>${p[3]}</ele>` : ''}<time>${new Date(t0 + p[2]*1000).toISOString()}</time></trkpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Gym Coach Marco" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><time>${new Date(t0).toISOString()}</time></metadata>
  <trk>
    <name>${esc(txt(w?.dayName, 'Corsa'))}</name>
    <type>running</type>
${segs.filter(Boolean).map(l=>`    <trkseg>\n${pts(l)}\n    </trkseg>`).join('\n')}
  </trk>
</gpx>
`;
}
