
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Image, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';

type Tab = 'home' | 'schede' | 'live' | 'calendar' | 'progress' | 'tools';
const VERSION = 'v10.0 structured data';
const STORE_KEY = 'AI_GYM_COACH_MARCO_V6';

const EMPTY_REQUEST = {
  schema: 'ai_gym_coach_request_v4',
  createdAt: '',
  purpose: 'Brief per ChatGPT Coach. Genera una scheda JSON v4 con metriche strutturate e almeno 3 alternative per ogni esercizio principale.',
  coachInstructions: {
    role: 'Agisci come coach palestra personale.',
    firstStep: 'Fai domande su obiettivo, peso, altezza, età, livello, giorni disponibili, tempo seduta, problemi fisici, attrezzi, preferenze, esercizi da evitare.',
    secondStep: 'Quando hai abbastanza dati, genera SOLO un JSON valido ai_gym_coach_bundle_v4. Ogni esercizio deve dichiarare tracking.mode e almeno 3 alternatives equivalenti e realistiche.',
    safety: 'Evita carichi massimali e tecniche complesse non supervisionate. Progressione graduale.'
  },
  athleteQuestions: [
    'Qual è il tuo obiettivo principale?',
    'Età, altezza e peso attuale?',
    'Livello reale in palestra?',
    'Quanti giorni a settimana puoi allenarti?',
    'Quanto tempo hai per ogni seduta?',
    'Hai dolori, infortuni, operazioni recenti, limitazioni o esercizi da evitare?',
    'Preferisci macchine guidate, pesi liberi, corpo libero o mix?',
    'Che attrezzi sono presenti nella palestra?',
    'Vuoi anche una scheda tipo CrossFit/corpo libero oltre alla sala attrezzi?',
    'Vuoi progressione carichi automatica prudente?'
  ],
  athlete: {
    name: 'Marco',
    age: '',
    heightCm: '',
    weightKg: '',
    goal: '',
    level: '',
    availableDaysPerWeek: '',
    sessionMinutes: '',
    constraints: '',
    preferences: '',
    notes: ''
  },
  gym: {
    name: '',
    availableEquipment: '',
    equipmentBrands: '',
    missingEquipment: '',
    notes: ''
  },
  requestedPrograms: {
    strengthRoom: true,
    crossfitStyle: true,
    bodyweight: true,
    mobility: true,
    warmup: true,
    cooldown: true
  },
  appReadableSchema: {
    schema: 'ai_gym_coach_bundle_v4',
    rootFields: ['schema', 'createdAt', 'athlete', 'programs'],
    programFields: ['id', 'title', 'durationWeeks', 'goal', 'style', 'days'],
    dayFields: ['name', 'blocks'],
    exerciseBlockFields: ['type','id','exerciseName','equipmentName','brand','line','imageUrl','localImageUri','imageLabel','targetMuscles','sets','reps','targetWeight','targetDurationSec','targetDistanceKm','targetRounds','restSeconds','execution','notes','supersetGroup','tracking','alternatives','circuit'],
    supportedTypes: ['strength','bodyweight','amrap','emom','for_time','mobility','warmup','cooldown','circuit'],
    rules: [
      'programs deve essere un array',
      'days deve essere un array',
      'blocks deve essere un array di esercizi',
      'ogni esercizio deve avere id univoco',
      'sets deve essere numero',
      'restSeconds deve essere numero in secondi',
      'targetMuscles deve essere array di stringhe',
      'circuit deve essere array, anche vuoto',
      'imageUrl e localImageUri possono restare vuoti',
      'tracking.mode deve essere uno tra weight_reps, reps, duration, distance_time, rounds_time',
      'i valori numerici reali vengono registrati separatamente: peso in kg, ripetizioni, secondi, km o round',
      'targetWeight può essere testo descrittivo ma deve contenere solo il riferimento di programmazione, non note operative',
      'ogni esercizio principale deve avere almeno 3 alternatives',
      'ogni alternativa deve indicare id, exerciseName, equipmentName, targetMuscles, sets, reps, restSeconds, tracking e reason',
      'le alternative devono allenare lo stesso pattern/muscolo e poter essere usate se attrezzo occupato o non disponibile',
      'reps può restare un range di programmazione tipo 8-10, ma il live workout registra un numero effettivo separato'
    ],
    importableExample: {
      schema: 'ai_gym_coach_bundle_v4',
      createdAt: '2026-06-11T00:00:00.000Z',
      athlete: { name: 'Marco', goal: 'ricomposizione corporea', level: 'base/intermedio', notes: '' },
      programs: [{
        id: 'sala-attrezzi-3g',
        title: 'Sala attrezzi — 3 giorni',
        durationWeeks: 6,
        goal: 'dimagrimento progressivo, forza generale, tono muscolare',
        style: 'strength_machines',
        days: [{
          name: 'Giorno 1 — Push',
          blocks: [{
            type: 'strength',
            id: 'push-chest-press',
            exerciseName: 'Chest Press Machine',
            equipmentName: 'macchina chest press',
            brand: '',
            line: '',
            imageUrl: '',
            localImageUri: '',
            imageLabel: 'CP',
            targetMuscles: ['Petto','Tricipiti','Spalle'],
            sets: 4,
            reps: '8-10',
            targetWeight: '40',
            targetDurationSec: 0,
            targetDistanceKm: 0,
            targetRounds: 0,
            restSeconds: 90,
            tracking: { mode:'weight_reps', weightUnit:'kg', repsUnit:'reps', durationUnit:'sec', distanceUnit:'km', roundsUnit:'round' },
            execution: 'Schiena aderente, scapole stabili, spingi senza bloccare completamente i gomiti.',
            notes: 'RPE 7, lascia 2 ripetizioni di margine.',
            supersetGroup: '',
            alternatives: [
              { id:'push-chest-press-panatta', exerciseName:'Chest Press Panatta', equipmentName:'Chest Press Panatta', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'8-10', targetWeight:'', restSeconds:90, tracking:{mode:'weight_reps'}, reason:'Usa se la macchina principale è occupata.' },
              { id:'push-dumbbell-press', exerciseName:'Distensioni manubri su panca', equipmentName:'Panca + manubri', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'8-10', targetWeight:'', restSeconds:90, tracking:{mode:'weight_reps'}, reason:'Alternativa a pesi liberi con stesso pattern di spinta.' },
              { id:'push-pushup', exerciseName:'Push-up', equipmentName:'Corpo libero', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'10-15', targetWeight:'corpo libero', restSeconds:60, tracking:{mode:'reps'}, reason:'Usa se non sono disponibili macchine o panche.' }
            ],
            circuit: []
          }]
        }]
      }]
    }
  },
  outputRequired: 'Genera SOLO JSON valido ai_gym_coach_bundle_v4 importabile nell’app. Nessun markdown, nessun commento fuori dal JSON. Ogni esercizio principale deve avere almeno 3 alternatives e tracking.mode esplicito.'
};

const BUILTIN_EXERCISES = [
  {type:'bodyweight',id:'builtin-squat',exerciseName:'Squat a corpo libero',equipmentName:'Corpo libero',imageLabel:'SQ',targetMuscles:['Gambe','Glutei'],sets:3,reps:'12-15',targetWeight:'corpo libero',restSeconds:60,execution:'Piedi stabili, ginocchia in linea, scendi controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-lunge',exerciseName:'Affondi alternati',equipmentName:'Corpo libero',imageLabel:'AF',targetMuscles:['Gambe','Glutei'],sets:3,reps:'10 per lato',targetWeight:'corpo libero',restSeconds:60,execution:'Passo stabile e busto controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-pushup',exerciseName:'Push-up',equipmentName:'Corpo libero',imageLabel:'PU',targetMuscles:['Petto','Tricipiti','Spalle'],sets:3,reps:'8-15',targetWeight:'corpo libero',restSeconds:60,execution:'Corpo in linea e discesa controllata.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-plank',exerciseName:'Plank',equipmentName:'Corpo libero',imageLabel:'PL',targetMuscles:['Core'],sets:3,reps:'30-45 sec',targetWeight:'corpo libero',restSeconds:45,execution:'Bacino neutro e addome attivo.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-bridge',exerciseName:'Glute bridge',equipmentName:'Corpo libero',imageLabel:'GB',targetMuscles:['Glutei','Core'],sets:3,reps:'12-15',targetWeight:'corpo libero',restSeconds:45,execution:'Spingi dai talloni e contrai i glutei.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-mountain',exerciseName:'Mountain climber',equipmentName:'Corpo libero',imageLabel:'MC',targetMuscles:['Core','Cardio'],sets:3,reps:'30 sec',targetWeight:'corpo libero',restSeconds:45,execution:'Spalle sopra i polsi e ritmo controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-chestpress',exerciseName:'Chest Press Machine',equipmentName:'Macchina Chest Press',imageLabel:'CP',targetMuscles:['Petto','Tricipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Scapole stabili e movimento controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-lat',exerciseName:'Lat Machine',equipmentName:'Macchina Lat Machine',imageLabel:'LAT',targetMuscles:['Dorso','Bicipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Tira al petto senza slanci.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-row',exerciseName:'Row Machine',equipmentName:'Macchina Row',imageLabel:'ROW',targetMuscles:['Dorso','Bicipiti'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:90,execution:'Petto stabile e gomiti indietro.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legpress',exerciseName:'Leg Press',equipmentName:'Macchina Leg Press',imageLabel:'LP',targetMuscles:['Gambe','Glutei'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena aderente e ginocchia controllate.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legcurl',exerciseName:'Leg Curl',equipmentName:'Macchina Leg Curl',imageLabel:'LC',targetMuscles:['Femorali'],sets:3,reps:'10-15',targetWeight:'da impostare',restSeconds:75,execution:'Movimento completo senza slancio.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legext',exerciseName:'Leg Extension',equipmentName:'Macchina Leg Extension',imageLabel:'LE',targetMuscles:['Quadricipiti'],sets:3,reps:'10-15',targetWeight:'da impostare',restSeconds:75,execution:'Estendi controllando il ritorno.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-shoulder',exerciseName:'Shoulder Press Machine',equipmentName:'Macchina Shoulder Press',imageLabel:'SP',targetMuscles:['Spalle','Tricipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena aderente e traiettoria controllata.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-curl',exerciseName:'Curl manubri',equipmentName:'Manubri',imageLabel:'CU',targetMuscles:['Bicipiti'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:60,execution:'Gomiti fermi e niente slanci.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-rdl',exerciseName:'Stacco rumeno con manubri',equipmentName:'Manubri',imageLabel:'RDL',targetMuscles:['Femorali','Glutei'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena neutra e anca indietro.',notes:'',supersetGroup:'',circuit:[]}
];

function toArray(v:any) { return Array.isArray(v) ? v : []; }
function txt(v:any, fallback='') { return String(v ?? fallback); }
function num(v:any, fallback=0) { const n = Number(v); return Number.isFinite(n) ? n : fallback; }

function looksLikeExercise(o:any) {
  if (!o || typeof o !== 'object') return false;
  return !!(o.exerciseName || o.name || o.title || o.equipmentName || o.equipment || o.sets || o.reps || o.targetMuscles || o.muscles);
}

function inferTracking(b:any, circuitLength:number = 0) {
  const explicit = txt(b?.tracking?.mode || b?.trackingMode || b?.metricMode).toLowerCase();
  const allowed = ['weight_reps','reps','duration','distance_time','rounds_time'];
  if (allowed.includes(explicit)) {
    return {
      mode: explicit,
      weightUnit: txt(b?.tracking?.weightUnit,'kg'),
      repsUnit: txt(b?.tracking?.repsUnit,'reps'),
      durationUnit: txt(b?.tracking?.durationUnit,'sec'),
      distanceUnit: txt(b?.tracking?.distanceUnit,'km'),
      roundsUnit: txt(b?.tracking?.roundsUnit,'round')
    };
  }
  const type = txt(b?.type || b?.category).toLowerCase();
  const equipment = txt(b?.equipmentName || b?.equipment || b?.machine || b?.tool || b?.attrezzo).toLowerCase();
  const repsText = txt(b?.reps || b?.ripetizioni || b?.duration || b?.time).toLowerCase();
  if (circuitLength || type.includes('circuit')) return {mode:'rounds_time',weightUnit:'kg',repsUnit:'reps',durationUnit:'sec',distanceUnit:'km',roundsUnit:'round'};
  if (type.includes('cardio') || /tapis|treadmill|bike|cyclette|rower|vogatore|ellittica/.test(equipment) || b?.distance || b?.distanceKm) return {mode:'distance_time',weightUnit:'kg',repsUnit:'reps',durationUnit:'sec',distanceUnit:'km',roundsUnit:'round'};
  if (b?.duration || b?.time || /sec|min|second|minut/.test(repsText)) return {mode:'duration',weightUnit:'kg',repsUnit:'reps',durationUnit:'sec',distanceUnit:'km',roundsUnit:'round'};
  if (type.includes('body') || /corpo libero/.test(equipment)) return {mode:'reps',weightUnit:'kg',repsUnit:'reps',durationUnit:'sec',distanceUnit:'km',roundsUnit:'round'};
  return {mode:'weight_reps',weightUnit:'kg',repsUnit:'reps',durationUnit:'sec',distanceUnit:'km',roundsUnit:'round'};
}

function normalizeExerciseCore(b:any, pathId:string, includeAlternatives:boolean) {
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
    targetMuscles: toArray(b?.targetMuscles || b?.muscles || b?.muscoli).map((x:any)=>txt(x)),
    sets: num(b?.sets || b?.series || b?.serie, circuit.length ? 1 : 3),
    reps: txt(b?.reps || b?.ripetizioni || b?.duration || b?.time, circuit.length ? 'round' : '8-12'),
    targetWeight: txt(b?.targetWeight || b?.weight || b?.peso, type === 'bodyweight' ? 'corpo libero' : ''),
    targetDurationSec: num(b?.targetDurationSec || b?.durationSec, 0),
    targetDistanceKm: Number(b?.targetDistanceKm || b?.distanceKm || 0) || 0,
    targetRounds: num(b?.targetRounds || b?.rounds, 0),
    restSeconds: num(b?.restSeconds || b?.rest || b?.recuperoSecondi || b?.recupero, 60),
    execution: txt(b?.execution || b?.instructions || b?.howTo || b?.description),
    notes: txt(b?.notes || b?.note),
    supersetGroup: txt(b?.supersetGroup),
    tracking,
    alternatives,
    circuit
  };
}

function normalizeExercise(b:any, pathId:string) {
  return normalizeExerciseCore(b, pathId, true);
}

function extractBlocks(day:any, base:string) {
  const raw = day?.blocks || day?.exercises || day?.items || day?.workout || day?.exerciseList || day?.allenamento;
  if (Array.isArray(raw) && raw.length) return raw.map((b:any, i:number)=>normalizeExercise(b, `${base}-ex-${i+1}`));
  if (Array.isArray(day?.circuit) && day.circuit.length) return [normalizeExercise(day, `${base}-circuit`)];
  const values = Object.values(day || {});
  for (let i=0; i<values.length; i++) {
    const v:any = values[i];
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
      const days = w?.days || w?.workouts || w?.sessions || [];
      toArray(days).forEach((d:any, di:number)=>out.push({...d, name: d?.name || d?.title || `Settimana ${wi+1} - Giorno ${di+1}`}));
    });
    if (out.length) return out;
  }
  const values = Object.values(program || {});
  for (let i=0; i<values.length; i++) {
    const v:any = values[i];
    if (Array.isArray(v) && v.some((x:any)=>Array.isArray(x?.blocks) || Array.isArray(x?.exercises) || Array.isArray(x?.circuit))) return v;
  }
  return [];
}

function normalizeBundle(input:any) {
  if (!input || typeof input !== 'object') throw new Error('JSON vuoto o non leggibile.');
  if (input.schema && !['ai_gym_coach_bundle_v3','ai_gym_coach_bundle_v4','ai_gym_backup_v1','ai_gym_backup_v2'].includes(input.schema)) {
    throw new Error('Schema JSON non compatibile.');
  }

  if ((input.schema === 'ai_gym_backup_v1' || input.schema === 'ai_gym_backup_v2') && input.bundle) return normalizeBundle(input.bundle);

  const rawPrograms = input.programs || input.schede || input.plans || input.workoutPrograms || input.trainingPrograms;
  let sourcePrograms = Array.isArray(rawPrograms) ? rawPrograms : [];

  if (!sourcePrograms.length && (input.days || input.workouts || input.sessions || input.weeks)) {
    sourcePrograms = [{ id:'program-1', title: input.title || input.name || 'Scheda 1', ...input }];
  }

  if (!sourcePrograms.length) throw new Error('Non trovo programmi/schede nel JSON.');

  const programs = sourcePrograms.map((p:any, pi:number) => {
    const rawDays = extractDays(p);
    const days = rawDays.map((d:any, di:number) => {
      const blocks = extractBlocks(d, `p${pi+1}-d${di+1}`);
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

  return {
    schema: 'ai_gym_coach_bundle_v4',
    createdAt: txt(input.createdAt, new Date().toISOString()),
    athlete: input.athlete || {},
    programs
  };
}

function parseWeight(v:any) { const m = String(v ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : null; }
function numericString(v:any) { const n=parseWeight(v); return n===null ? '' : String(n); }
function parseDurationTarget(v:any) {
  if (typeof v === 'number') return Math.max(0,Math.round(v));
  const t=txt(v).toLowerCase();
  const min=t.match(/(\d+(?:[.,]\d+)?)\s*(?:min|minuti|minute)/);
  const sec=t.match(/(\d+(?:[.,]\d+)?)\s*(?:s|sec|secondi|second)/);
  if(min || sec) return Math.round((min?Number(min[1].replace(',','.'))*60:0)+(sec?Number(sec[1].replace(',','.')):0));
  const n=parseWeight(t); return n===null?0:Math.round(n);
}
function setWeightValue(x:any){ return parseWeight(x?.weightKg ?? x?.kg) || 0; }
function setRepsValue(x:any){ return parseWeight(x?.reps ?? x?.repsDone) || 0; }
function setDurationValue(x:any){ return parseWeight(x?.durationSec) || 0; }
function setDistanceValue(x:any){ return parseWeight(x?.distanceKm) || 0; }
function setRoundsValue(x:any){ return parseWeight(x?.rounds) || 0; }
function serializeSet(x:any, tracking:any) {
  return {
    set:Number(x?.set)||0,
    setType:txt(x?.setType,'work'),
    done:!!x?.done,
    weightKg:setWeightValue(x) || null,
    reps:setRepsValue(x) || null,
    durationSec:setDurationValue(x) || null,
    distanceKm:setDistanceValue(x) || null,
    rounds:setRoundsValue(x) || null,
    rpe:parseWeight(x?.rpe) || null,
    note:txt(x?.note ?? x?.fatigue),
    trackingMode:txt(tracking?.mode,'weight_reps')
  };
}
function fmt(seconds:number) { return String(Math.floor(seconds/60)).padStart(2,'0') + ':' + String(seconds%60).padStart(2,'0'); }
function todayKey() { return new Date().toISOString().slice(0,10); }

function computeRecord(ex:any, previous:any = null) {
  const done = toArray(ex.log).filter((x:any)=>x.done);
  const weights=done.map(setWeightValue).filter(Boolean);
  const reps=done.map(setRepsValue).filter(Boolean);
  const durations=done.map(setDurationValue).filter(Boolean);
  const distances=done.map(setDistanceValue).filter(Boolean);
  const rounds=done.map(setRoundsValue).filter(Boolean);
  const pairs=done.map((x:any)=>({w:setWeightValue(x),r:setRepsValue(x)})).filter((x:any)=>x.w>0&&x.r>0);
  const bestWeight=pairs.reduce((m:number,x:any)=>Math.max(m,x.w),0);
  const bestVolumeSet=pairs.reduce((m:number,x:any)=>Math.max(m,x.w*x.r),0);
  const estimated1RM=pairs.reduce((m:number,x:any)=>Math.max(m,estimate1RM(x.w,x.r)),0);
  const mode=txt(ex?.tracking?.mode,'weight_reps');
  const w=weights.length?weights[weights.length-1]:parseWeight(ex.targetWeight);
  const failed=done.some((x:any)=>txt(x.note ?? x.fatigue).toLowerCase().includes('fall')||x.setType==='failure'||Number(x.rpe)>=10);
  let next= w ? String(w) : '';
  let reason='mantieni';
  if(mode==='weight_reps' && w && failed){next=String(Math.round(w*0.95*2)/2);reason='fallito: scala leggermente';}
  else if(mode==='weight_reps' && w && reps.length){next=String(Math.round(w*1.025*2)/2);reason='progressione prudente';}
  else if(mode!=='weight_reps') reason='migliora la metrica principale';
  const prs={
    weight:bestWeight>(Number(previous?.bestWeight)||0),
    oneRM:estimated1RM>(Number(previous?.estimated1RM)||0),
    setVolume:bestVolumeSet>(Number(previous?.bestVolumeSet)||0),
    reps:(reps.length?Math.max(...reps):0)>(Number(previous?.bestReps)||0)
  };
  return {
    trackingMode:mode,
    lastWeight:weights.length?weights[weights.length-1]:null,
    lastReps:reps.length?reps[reps.length-1]:null,
    lastDurationSec:durations.length?durations[durations.length-1]:null,
    lastDistanceKm:distances.length?distances[distances.length-1]:null,
    lastRounds:rounds.length?rounds[rounds.length-1]:null,
    bestWeight,bestReps:reps.length?Math.max(...reps):0,bestDurationSec:durations.length?Math.max(...durations):0,
    bestDistanceKm:distances.length?Math.max(...distances):0,bestRounds:rounds.length?Math.max(...rounds):0,
    bestVolumeSet,estimated1RM,nextSuggestedWeight:next,reason,prs,updatedAt:new Date().toISOString()
  };
}

function suggestedWeightFor(block:any, records:any) {
  const rec=records?.[exerciseKey(block)];
  return numericString(rec?.nextSuggestedWeight ?? rec?.lastWeight ?? block?.targetWeight);
}
function targetRepsInput(block:any) {
  const t=txt(block?.reps).trim();
  return /^\d+$/.test(t) ? t : '';
}
function defaultLogFor(block:any, records:any) {
  const mode=txt(block?.tracking?.mode,'weight_reps');
  const weight=mode==='weight_reps'?suggestedWeightFor(block,records):'';
  const reps=(mode==='weight_reps'||mode==='reps')?targetRepsInput(block):'';
  const duration=(mode==='duration'||mode==='distance_time'||mode==='rounds_time') ? String(block?.targetDurationSec||parseDurationTarget(block?.reps)||'') : '';
  return Array.from({length:Number(block?.sets)||1},(_,i)=>({
    set:i+1,
    weightKg:weight,
    reps,
    durationSec:duration,
    distanceKm:block?.targetDistanceKm?String(block.targetDistanceKm):'',
    rounds:block?.targetRounds?String(block.targetRounds):'',
    note:'',
    rpe:'',
    setType:'work',
    done:false
  }));
}

function flattenBlocks(program:any) {
  return toArray(program?.days).reduce((acc:any[], d:any)=>acc.concat(toArray(d.blocks)), []);
}

function exerciseKey(ex:any) { return txt(ex?.baseExerciseId || ex?.id); }
function estimate1RM(weight:any, reps:any) {
  const w = parseWeight(weight); const r = parseWeight(reps);
  if (!w || !r || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round((w * (1 + r / 30)) * 10) / 10;
}
function mondayKey(dateInput:any) {
  const d = new Date(dateInput);
  const day = (d.getDay() + 6) % 7;
  d.setHours(0,0,0,0);
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0,10);
}

function trackingLabel(ex:any) {
  const mode=txt(ex?.tracking?.mode,'weight_reps');
  if(mode==='weight_reps') return 'Peso (kg) + ripetizioni';
  if(mode==='reps') return 'Ripetizioni';
  if(mode==='duration') return 'Tempo (secondi)';
  if(mode==='distance_time') return 'Distanza (km) + tempo';
  if(mode==='rounds_time') return 'Round + tempo';
  return mode;
}

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [bundle, setBundle] = useState<any|null>(null);
  const [programIndex, setProgramIndex] = useState(0);
  const [dayIndex, setDayIndex] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeWorkout, setActiveWorkout] = useState<any|null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [records, setRecords] = useState<any>({});
  const [calendar, setCalendar] = useState<any>({});
  const [request, setRequest] = useState<any>(EMPTY_REQUEST);
  const [rest, setRest] = useState(0);
  const [restEndAt, setRestEndAt] = useState<number | null>(null);
  const [workWeight, setWorkWeight] = useState('100');
  const [barWeight, setBarWeight] = useState('20');
  const [editMode, setEditMode] = useState(false);
  const [livePickerOpen, setLivePickerOpen] = useState(false);
  const [liveTypeFilter, setLiveTypeFilter] = useState('Tutti');
  const [finishReviewOpen, setFinishReviewOpen] = useState(false);
  const [workoutNote, setWorkoutNote] = useState('');
  const [settings, setSettings] = useState<any>({weeklyGoal:3, autoRest:true, timerHaptics:true, confirmFinish:true, defaultRestSeconds:90});
  const [bodyMetrics, setBodyMetrics] = useState<any[]>([]);
  const [metricDraft, setMetricDraft] = useState<any>({weight:'',waist:'',chest:'',arm:'',note:''});
  const [progressPhotos, setProgressPhotos] = useState<any[]>([]);
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [exerciseFilter, setExerciseFilter] = useState('Tutti');
  const [livePickerAction, setLivePickerAction] = useState<'replace'|'add'>('replace');
  const [exerciseHistoryOpen, setExerciseHistoryOpen] = useState(false);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [editingWorkoutId, setEditingWorkoutId] = useState<string|null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [backupDirectoryUri, setBackupDirectoryUri] = useState('');
  const [backupFileUri, setBackupFileUri] = useState('');
  const [lastExternalBackupAt, setLastExternalBackupAt] = useState('');
  const [manualWorkoutDraft, setManualWorkoutDraft] = useState<any>({date:todayKey(),name:'Allenamento passato',duration:'60',note:''});
  const timerRef = useRef<any>(null);
  const timerNotifiedRef = useRef(false);

  const program = bundle?.programs?.[programIndex] ?? null;
  const day = program?.days?.[dayIndex] ?? null;
  const blocks = toArray(day?.blocks);
  const allBlocks = flattenBlocks(program);
  const allLibraryBlocks = useMemo(() => {
    const fromPrograms = toArray(bundle?.programs).reduce((acc:any[], p:any)=>acc.concat(flattenBlocks(p)), []);
    return [...fromPrograms, ...BUILTIN_EXERCISES.map((x:any)=>normalizeExercise(x, x.id))];
  }, [bundle]);
  const liveReplacementCandidates = useMemo(() => {
    if (!activeWorkout) return [];
    const seen = new Set<string>();
    return allLibraryBlocks.filter((b:any)=>{
      const key = txt(b.exerciseName).toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      if (liveTypeFilter === 'Tutti') return true;
      const type = txt(b.type).toLowerCase();
      const equipment = txt(b.equipmentName).toLowerCase();
      if (liveTypeFilter === 'Corpo libero') return type.includes('body') || equipment.includes('corpo libero') || equipment === '';
      if (liveTypeFilter === 'Macchine') return equipment.includes('machine') || equipment.includes('macchina') || equipment.includes('press') || equipment.includes('lat') || equipment.includes('leg');
      if (liveTypeFilter === 'Pesi liberi') return equipment.includes('manub') || equipment.includes('bilanc') || equipment.includes('kettlebell');
      return true;
    });
  }, [allLibraryBlocks, activeWorkout, liveTypeFilter]);

  const libraryCandidates = useMemo(() => {
    const seen = new Set<string>();
    const q = exerciseSearch.trim().toLowerCase();
    return allLibraryBlocks.filter((b:any)=>{
      const key = exerciseKey(b) || txt(b.exerciseName).toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      const hay = [b.exerciseName,b.equipmentName,b.type,...toArray(b.targetMuscles)].join(' ').toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (exerciseFilter === 'Tutti') return true;
      if (exerciseFilter === 'Corpo libero') return txt(b.type).toLowerCase().includes('body') || txt(b.equipmentName).toLowerCase().includes('corpo libero');
      if (exerciseFilter === 'Macchine') return /machine|macchina|press|lat|leg|row/.test(txt(b.equipmentName).toLowerCase());
      if (exerciseFilter === 'Pesi liberi') return /manub|bilanc|kettlebell/.test(txt(b.equipmentName).toLowerCase());
      return toArray(b.targetMuscles).some((m:any)=>txt(m).toLowerCase().includes(exerciseFilter.toLowerCase()));
    });
  }, [allLibraryBlocks, exerciseSearch, exerciseFilter]);

  const completedWorkouts = useMemo(() => history.filter((h:any)=>h.kind === 'workout' || h.exercises), [history]);
  const weeklyCount = useMemo(() => {
    const wk = mondayKey(new Date());
    return completedWorkouts.filter((h:any)=>mondayKey(h.date) === wk).length;
  }, [completedWorkouts]);
  const goalStreak = useMemo(() => {
    const goal = Math.max(1, Number(settings.weeklyGoal)||3);
    const counts:any = {};
    completedWorkouts.forEach((h:any)=>{ const k=mondayKey(h.date); counts[k]=(counts[k]||0)+1; });
    const cursor = new Date(); cursor.setHours(0,0,0,0); cursor.setDate(cursor.getDate()-((cursor.getDay()+6)%7));
    let streak=0;
    for(let i=0;i<52;i++){
      const key=cursor.toISOString().slice(0,10);
      if ((counts[key]||0) >= goal) streak++; else if(i>0 || (counts[key]||0)>0) break;
      cursor.setDate(cursor.getDate()-7);
    }
    return streak;
  }, [completedWorkouts, settings.weeklyGoal]);

  const monthlyReport = useMemo(() => {
    const cutoff=Date.now()-30*24*60*60*1000;
    const workouts=completedWorkouts.filter((h:any)=>new Date(h.date).getTime()>=cutoff);
    const exerciseLogs=history.filter((h:any)=>h.kind==='exercise' && new Date(h.date).getTime()>=cutoff);
    const sets=exerciseLogs.reduce((n:number,h:any)=>n+toArray(h.log).filter((x:any)=>x.done).length,0);
    const volume=exerciseLogs.reduce((sum:number,h:any)=>sum+toArray(h.log).filter((x:any)=>x.done).reduce((a:number,x:any)=>a+setWeightValue(x)*setRepsValue(x),0),0);
    const prs=workouts.reduce((n:number,h:any)=>n+toArray(h.prs).length,0);
    const minutes=workouts.reduce((n:number,h:any)=>n+(Number(h.durationMinutes)||0),0);
    return {workouts:workouts.length,sets,volume:Math.round(volume),prs,minutes};
  }, [completedWorkouts,history]);

  const weeklyMuscleSets = useMemo(() => {
    const cutoff=Date.now()-7*24*60*60*1000;
    const counts:any={};
    history.filter((h:any)=>h.kind==='exercise' && new Date(h.date).getTime()>=cutoff).forEach((h:any)=>{
      const done=toArray(h.log).filter((x:any)=>x.done && x.setType!=='warmup').length;
      toArray(h.muscles).forEach((m:any)=>{ const key=txt(m)||'Altro'; counts[key]=(counts[key]||0)+done; });
    });
    return Object.entries(counts).sort((a:any,b:any)=>b[1]-a[1]).slice(0,12);
  },[history]);

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then(raw => {
      if (!raw) return;
      try {
        const saved = JSON.parse(raw);
        setBundle(saved.bundle ? normalizeBundle(saved.bundle) : null);
        setProgramIndex(saved.programIndex || 0);
        setDayIndex(saved.dayIndex || 0);
        setHistory(toArray(saved.history));
        setRecords(saved.records || {});
        setCalendar(saved.calendar || {});
        setRequest(saved.request || EMPTY_REQUEST);
        setActiveWorkout(saved.activeWorkout || null);
        setCurrentIndex(Number.isFinite(saved.currentIndex) ? saved.currentIndex : 0);
        setWorkoutNote(saved.workoutNote || '');
        setSettings({...{weeklyGoal:3,autoRest:true,timerHaptics:true,confirmFinish:true,defaultRestSeconds:90},...(saved.settings||{})});
        setBodyMetrics(toArray(saved.bodyMetrics));
        setProgressPhotos(toArray(saved.progressPhotos));
        setEditingWorkoutId(saved.editingWorkoutId || null);
        setBackupDirectoryUri(saved.backupDirectoryUri || '');
        setBackupFileUri(saved.backupFileUri || '');
        setLastExternalBackupAt(saved.lastExternalBackupAt || '');
        if (Number.isFinite(saved.restEndAt)) {
          const remaining=Math.max(0,Math.ceil((saved.restEndAt-Date.now())/1000));
          setRestEndAt(remaining>0?saved.restEndAt:null);
          setRest(remaining);
        }
      } catch {}
    }).finally(()=>setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORE_KEY, JSON.stringify({
      bundle,programIndex,dayIndex,history,records,calendar,request,activeWorkout,currentIndex,restEndAt,workoutNote,
      settings,bodyMetrics,progressPhotos,editingWorkoutId,backupDirectoryUri,backupFileUri,lastExternalBackupAt
    })).catch(()=>null);
  }, [hydrated,bundle,programIndex,dayIndex,history,records,calendar,request,activeWorkout,currentIndex,restEndAt,workoutNote,settings,bodyMetrics,progressPhotos,editingWorkoutId,backupDirectoryUri,backupFileUri,lastExternalBackupAt]);

  useEffect(() => {
    if (!hydrated || !backupDirectoryUri) return;
    const t=setTimeout(()=>{ writeExternalBackup(true).catch(()=>null); },1200);
    return ()=>clearTimeout(t);
  }, [hydrated,backupDirectoryUri,bundle,history,records,calendar,request,settings,bodyMetrics,activeWorkout]);

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (!restEndAt) return;

    const syncTimer = () => {
      const remaining = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000));
      setRest(remaining);
      if (remaining <= 0) {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRestEndAt(null);
        if (!timerNotifiedRef.current) {
          timerNotifiedRef.current = true;
          if (settings.timerHaptics) {
            Vibration.vibrate([250, 100, 250]);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
          }
          Alert.alert('Timer finito', 'Recupero terminato.');
        }
      }
    };

    syncTimer();
    timerRef.current = setInterval(syncTimer, 250);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [restEndAt]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && restEndAt) {
        const remaining = Math.max(0, Math.ceil((restEndAt - Date.now()) / 1000));
        setRest(remaining);
        if (remaining <= 0) {
          setRestEndAt(null);
          if (!timerNotifiedRef.current) {
            timerNotifiedRef.current = true;
            if (settings.timerHaptics) {
              Vibration.vibrate([250, 100, 250]);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
            }
            Alert.alert('Timer finito', 'Recupero terminato.');
          }
        }
      }
    });
    return () => sub.remove();
  }, [restEndAt]);

  const stats = useMemo(() => {
    const programs = bundle?.programs?.length || 0;
    const days = toArray(program?.days).length;
    const exercises = allBlocks.length;
    const planned = Object.values(calendar).reduce((a:number, v:any)=>a+(Array.isArray(v)?v.length:0),0);
    const volume = history.reduce((sum:number,h:any)=>sum+toArray(h.log).reduce((acc:number,x:any)=>acc+setWeightValue(x)*setRepsValue(x),0),0);
    return { programs, days, exercises, planned, logs: history.length, volume: Math.round(volume) };
  }, [bundle, program, history, calendar]);

  function buildBackupPayload() {
    return {
      schema:'ai_gym_backup_v2',
      appVersion:VERSION,
      exportedAt:new Date().toISOString(),
      bundle,history,records,calendar,request,settings,bodyMetrics,
      activeWorkout,currentIndex,workoutNote
    };
  }

  function applyBackupData(data:any) {
    const normalized=data?.bundle ? normalizeBundle(data.bundle) : bundle;
    if (data?.bundle) setBundle(normalized);
    setHistory(toArray(data?.history));
    setRecords(data?.records || {});
    setCalendar(data?.calendar || {});
    setRequest(data?.request || EMPTY_REQUEST);
    setSettings({...settings,...(data?.settings||{})});
    setBodyMetrics(toArray(data?.bodyMetrics));
    setActiveWorkout(data?.activeWorkout || null);
    setCurrentIndex(Number.isFinite(data?.currentIndex)?data.currentIndex:0);
    setWorkoutNote(data?.workoutNote || '');
    setProgramIndex(0); setDayIndex(0);
  }

  function mergeHistoryBundle(data:any) {
    const incoming=[...toArray(data?.workouts),...toArray(data?.exerciseLogs),...toArray(data?.history)];
    setHistory((current:any[])=>{
      const map=new Map<string,any>();
      [...incoming,...current].forEach((x:any,i:number)=>{
        const key=txt(x?.id || `${x?.kind||'log'}-${x?.date||i}-${x?.exercise||x?.dayName||''}`);
        if(!map.has(key)) map.set(key,x);
      });
      return Array.from(map.values()).sort((a:any,b:any)=>new Date(b.date||0).getTime()-new Date(a.date||0).getTime());
    });
    setRecords((r:any)=>({...r,...(data?.records||{})}));
    setBodyMetrics((m:any[])=>{
      const map=new Map<string,any>();
      [...toArray(data?.bodyMetrics),...m].forEach((x:any,i:number)=>map.set(txt(x?.id||`metric-${x?.date||i}`),x));
      return Array.from(map.values()).sort((a:any,b:any)=>new Date(b.date||0).getTime()-new Date(a.date||0).getTime());
    });
    if(data?.settings) setSettings((x:any)=>({...x,...data.settings}));
  }

  async function importJson() {
    try {
      const res=await DocumentPicker.getDocumentAsync({type:'application/json',copyToCacheDirectory:true});
      if(res.canceled) return;
      const uri=res.assets?.[0]?.uri;
      if(!uri) throw new Error('File non selezionato.');
      const text=await FileSystem.readAsStringAsync(uri,{encoding:FileSystem.EncodingType.UTF8});
      const data=JSON.parse(text);
      if(['ai_gym_backup_v1','ai_gym_backup_v2'].includes(data.schema)){
        applyBackupData(data);
        setTab('home');
        Alert.alert('Backup ripristinato',`${toArray(data.history).filter((x:any)=>x.kind==='workout'||x.exercises).length} allenamenti caricati.`);
        return;
      }
      if(data.schema==='ai_gym_history_bundle_v2'){
        mergeHistoryBundle(data);
        setTab('progress');
        Alert.alert('Storico importato','Allenamenti, record e misure sono stati uniti ai dati presenti.');
        return;
      }
      const normalized=normalizeBundle(data);
      setBundle(normalized); setProgramIndex(0); setDayIndex(0); setTab('schede');
      Alert.alert('Scheda importata',`Schede caricate: ${normalized.programs.length}.`);
    } catch(e:any){ Alert.alert('Errore import',String(e?.message||e)); }
  }

  async function shareJson(filename:string,data:any) {
    try {
      const path=FileSystem.documentDirectory+filename;
      await FileSystem.writeAsStringAsync(path,JSON.stringify(data,null,2));
      if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert('File creato',path);
    } catch(e:any){ Alert.alert('Errore export',String(e?.message||e)); }
  }

  async function findOrCreateBackupFile(dirUri:string) {
    const SAF=FileSystem.StorageAccessFramework;
    const files=await SAF.readDirectoryAsync(dirUri);
    const found=files.find((u:string)=>decodeURIComponent(u).toLowerCase().includes('gymcoachmarco_backup_latest'));
    if(found) return found;
    return await SAF.createFileAsync(dirUri,'GymCoachMarco_backup_latest','application/json');
  }

  async function writeExternalBackup(silent:boolean=false) {
    if(!backupDirectoryUri) {
      if(!silent) Alert.alert('Cartella non collegata','Scegli prima la cartella dati.');
      return;
    }
    try {
      const fileUri=backupFileUri || await findOrCreateBackupFile(backupDirectoryUri);
      await FileSystem.writeAsStringAsync(fileUri,JSON.stringify(buildBackupPayload(),null,2),{encoding:FileSystem.EncodingType.UTF8});
      if(fileUri!==backupFileUri) setBackupFileUri(fileUri);
      const now=new Date().toISOString(); setLastExternalBackupAt(now);
      if(!silent) Alert.alert('Backup salvato','Dati aggiornati nella cartella esterna.');
    } catch(e:any) {
      if(!silent) Alert.alert('Errore backup',String(e?.message||e));
    }
  }

  async function connectDataFolder() {
    try {
      const SAF=FileSystem.StorageAccessFramework;
      const p=await SAF.requestDirectoryPermissionsAsync();
      if(!p.granted) return;
      setBackupDirectoryUri(p.directoryUri); setBackupFileUri('');
      const fileUri=await findOrCreateBackupFile(p.directoryUri);
      setBackupFileUri(fileUri);
      await FileSystem.writeAsStringAsync(fileUri,JSON.stringify(buildBackupPayload(),null,2),{encoding:FileSystem.EncodingType.UTF8});
      setLastExternalBackupAt(new Date().toISOString());
      Alert.alert('Cartella dati collegata','Da ora l’app aggiorna automaticamente il backup JSON in questa cartella.');
    } catch(e:any){ Alert.alert('Errore cartella',String(e?.message||e)); }
  }

  async function restoreFromDataFolder() {
    try {
      const SAF=FileSystem.StorageAccessFramework;
      let dir=backupDirectoryUri;
      if(!dir){
        const p=await SAF.requestDirectoryPermissionsAsync();
        if(!p.granted) return;
        dir=p.directoryUri; setBackupDirectoryUri(dir);
      }
      const files=await SAF.readDirectoryAsync(dir);
      const fileUri=files.find((u:string)=>decodeURIComponent(u).toLowerCase().includes('gymcoachmarco_backup_latest'));
      if(!fileUri) return Alert.alert('Backup non trovato','Nella cartella scelta non trovo GymCoachMarco_backup_latest.json.');
      const raw=await FileSystem.readAsStringAsync(fileUri,{encoding:FileSystem.EncodingType.UTF8});
      const data=JSON.parse(raw);
      if(!['ai_gym_backup_v1','ai_gym_backup_v2'].includes(data.schema)) throw new Error('File backup non compatibile.');
      applyBackupData(data);
      setBackupFileUri(fileUri); setLastExternalBackupAt(data.exportedAt||new Date().toISOString()); setTab('home');
      Alert.alert('Dati ripristinati','Storico, record, misure e schede sono stati recuperati.');
    } catch(e:any){ Alert.alert('Errore ripristino',String(e?.message||e)); }
  }

  function exportRequest(){ shareJson('richiesta_scheda_gym_coach_v4.json',{...request,schema:'ai_gym_coach_request_v4',createdAt:new Date().toISOString()}); }
  function exportBackup(){ shareJson('backup_ai_gym_marco_v2.json',buildBackupPayload()); }
  function exportHistory(){ shareJson('storico_ai_gym_marco_v2.json',{
    schema:'ai_gym_history_bundle_v2',exportedAt:new Date().toISOString(),
    workouts:history.filter((x:any)=>x.kind==='workout'||x.exercises),
    exerciseLogs:history.filter((x:any)=>x.kind==='exercise'),records,bodyMetrics,settings
  }); }

  async function resetAll() {
    setBackupDirectoryUri(''); setBackupFileUri('');
    await AsyncStorage.removeItem(STORE_KEY);
    setBundle(null);setProgramIndex(0);setDayIndex(0);setActiveWorkout(null);setHistory([]);setRecords({});setCalendar({});
    setRequest(EMPTY_REQUEST);setBodyMetrics([]);setProgressPhotos([]);setSettings({weeklyGoal:3,autoRest:true,timerHaptics:true,confirmFinish:true,defaultRestSeconds:90});setTab('home');
  }

  function selectProgram(i:number) { setProgramIndex(i); setDayIndex(0); setActiveWorkout(null); }
  function selectDay(i:number) { setDayIndex(i); setActiveWorkout(null); }

  function previousExerciseLog(exerciseId:string) {
    return history.find((h:any)=>h.kind === 'exercise' && h.exerciseId === exerciseId && toArray(h.log).length)?.log || [];
  }

  function exerciseHistoryFor(exerciseId:string) {
    return history.filter((h:any)=>h.kind === 'exercise' && h.exerciseId === exerciseId).slice(0,8);
  }

  function activeWorkoutStats() {
    if (!activeWorkout) return {doneSets:0,totalSets:0,volume:0,doneExercises:0,totalExercises:0,durationMin:0};
    const allSets = toArray(activeWorkout.blocks).flatMap((b:any)=>toArray(b.log));
    const doneSets = allSets.filter((x:any)=>x.done);
    const volume = doneSets.reduce((sum:number,x:any)=>sum + setWeightValue(x)*setRepsValue(x),0);
    const doneExercises = toArray(activeWorkout.blocks).filter((b:any)=>toArray(b.log).some((x:any)=>x.done)).length;
    const durationMin = Math.max(0, Math.round((Date.now() - new Date(activeWorkout.startedAt).getTime())/60000));
    return {doneSets:doneSets.length,totalSets:allSets.length,volume:Math.round(volume),doneExercises,totalExercises:activeWorkout.blocks.length,durationMin};
  }

  function cycleSetType(setIndex:number) {
    if (!activeWorkout) return;
    const order = ['warmup','work','drop','failure'];
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    if (!ex.log) ex.log = defaultLogFor(ex, records);
    const current = ex.log[setIndex]?.setType || 'work';
    const next = order[(Math.max(0, order.indexOf(current)) + 1) % order.length];
    ex.log[setIndex] = {...ex.log[setIndex], setType:next};
    setActiveWorkout(copy);
  }

  function setTypeLabel(v:string) {
    if (v === 'warmup') return 'Risc.';
    if (v === 'drop') return 'Drop';
    if (v === 'failure') return 'Ced.';
    return 'Lavoro';
  }

  function startWorkout() {
    if (!program) return Alert.alert('Nessuna scheda', 'Importa prima un JSON.');
    if (!day || !blocks.length) return Alert.alert('Giorno vuoto', 'Questo giorno non ha esercizi leggibili.');
    const sessionId = `workout-${Date.now()}`;
    setCurrentIndex(0);
    setActiveWorkout({
      id: sessionId,
      programTitle: program.title,
      dayName: day.name,
      startedAt: new Date().toISOString(),
      blocks: JSON.parse(JSON.stringify(blocks)).map((b:any)=>({...b, log: defaultLogFor(b, records)}))
    });
    setLivePickerOpen(false);
    setFinishReviewOpen(false);
    setWorkoutNote('');
    setEditingWorkoutId(null);
    setTab('live');
  }

  function activeExercise() {
    return activeWorkout?.blocks?.[currentIndex] || null;
  }

  function startTimer(seconds:number) {
    const duration = Math.max(0, num(seconds, 60));
    timerNotifiedRef.current = false;
    if (duration <= 0) {
      setRest(0);
      setRestEndAt(null);
      return;
    }
    const endAt = Date.now() + duration * 1000;
    setRest(duration);
    setRestEndAt(endAt);
  }

  function addRestTime(seconds:number) {
    const base = restEndAt && restEndAt > Date.now() ? restEndAt : Date.now();
    const endAt = base + seconds * 1000;
    timerNotifiedRef.current = false;
    setRestEndAt(endAt);
    setRest(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
  }

  function clearRestTimer() {
    timerNotifiedRef.current = false;
    setRest(0);
    setRestEndAt(null);
  }

  function updateWorkoutSet(setIndex:number, key:string, value:string) {
    if (!activeWorkout) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    if (!ex.log) ex.log = defaultLogFor(ex, records);
    ex.log[setIndex] = { ...ex.log[setIndex], [key]: value };
    setActiveWorkout(copy);
  }

  function adjustWorkoutNumeric(setIndex:number,key:string,delta:number,min:number=0,max:number=9999) {
    if(!activeWorkout) return;
    const copy=JSON.parse(JSON.stringify(activeWorkout));
    const ex=copy.blocks?.[currentIndex];
    if(!ex) return;
    if(!ex.log) ex.log=defaultLogFor(ex,records);
    const current=parseWeight(ex.log[setIndex]?.[key]) || 0;
    const decimals=Math.abs(delta)<1 ? 1 : (Math.abs(delta)%1 ? 1 : 0);
    const next=Math.max(min,Math.min(max,current+delta));
    ex.log[setIndex]={...ex.log[setIndex],[key]:String(Number(next.toFixed(decimals)))};
    setActiveWorkout(copy);
  }

  function previousSetSummary(ex:any,index:number) {
    const p=previousExerciseLog(exerciseKey(ex))?.[index];
    if(!p) return 'Prima: —';
    const mode=txt(ex?.tracking?.mode || p?.trackingMode,'weight_reps');
    if(mode==='weight_reps') return `Prima: ${setWeightValue(p)||'-'} kg × ${setRepsValue(p)||'-'} rip.`;
    if(mode==='reps') return `Prima: ${setRepsValue(p)||'-'} rip.`;
    if(mode==='duration') return `Prima: ${setDurationValue(p)||'-'} sec`;
    if(mode==='distance_time') return `Prima: ${setDistanceValue(p)||'-'} km · ${setDurationValue(p)||'-'} sec`;
    if(mode==='rounds_time') return `Prima: ${setRoundsValue(p)||'-'} round · ${setDurationValue(p)||'-'} sec`;
    return 'Prima: —';
  }

  function toggleSet(setIndex:number) {
    if (!activeWorkout) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    if (!ex.log) ex.log = defaultLogFor(ex, records);
    const nextDone = !ex.log[setIndex]?.done;
    ex.log[setIndex] = { ...ex.log[setIndex], done: nextDone };
    setActiveWorkout(copy);
    if (nextDone && settings.autoRest) startTimer(num(ex.restSeconds, settings.defaultRestSeconds || 90));
  }

  function goToExercise(index:number) {
    if (!activeWorkout?.blocks?.length) return;
    const safe = Math.max(0, Math.min(index, activeWorkout.blocks.length - 1));
    setCurrentIndex(safe);
    clearRestTimer();
    setLivePickerOpen(false);
  }

  function previousExercise() {
    if (currentIndex > 0) goToExercise(currentIndex - 1);
  }

  function nextExercise() {
    if (!activeWorkout) return;
    if (currentIndex + 1 < activeWorkout.blocks.length) goToExercise(currentIndex + 1);
  }

  function adjustLiveSets(delta:number) {
    if (!activeWorkout) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    const nextSets = Math.max(1, num(ex.sets, 1) + delta);
    ex.sets = nextSets;
    const current = toArray(ex.log);
    if (current.length < nextSets) {
      const base = defaultLogFor({...ex, sets:nextSets}, records);
      ex.log = Array.from({length:nextSets}, (_,i)=>current[i] || base[i]);
    } else ex.log = current.slice(0, nextSets);
    setActiveWorkout(copy);
  }

  function adjustLiveRest(delta:number) {
    if (!activeWorkout) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    ex.restSeconds = Math.max(0, num(ex.restSeconds,60) + delta);
    setActiveWorkout(copy);
  }

  function replaceLiveExercise(source:any) {
    if (!activeWorkout || !source) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const replacement = JSON.parse(JSON.stringify(source));
    replacement.baseExerciseId = exerciseKey(source);
    replacement.id = `${exerciseKey(source) || 'exercise'}-session-${Date.now()}`;
    replacement.log = defaultLogFor({...replacement,id:replacement.baseExerciseId}, records);
    copy.blocks[currentIndex] = replacement;
    setActiveWorkout(copy);
    setLivePickerOpen(false);
    clearRestTimer();
  }

  function addLiveExercise(source:any) {
    if (!activeWorkout || !source) return;
    const copy = JSON.parse(JSON.stringify(activeWorkout));
    const item = JSON.parse(JSON.stringify(source));
    item.baseExerciseId = exerciseKey(source);
    item.id = `${exerciseKey(source) || 'exercise'}-session-${Date.now()}`;
    item.log = defaultLogFor({...item,id:item.baseExerciseId}, records);
    copy.blocks.push(item);
    setActiveWorkout(copy);
    setCurrentIndex(copy.blocks.length - 1);
    setLivePickerOpen(false);
    setExerciseHistoryOpen(false);
    setWarmupOpen(false);
  }

  function removeLiveExercise(index:number) {
    if (!activeWorkout) return;
    if (activeWorkout.blocks.length <= 1) {
      return Alert.alert('Ultimo esercizio', 'Per una sessione vuota usa Abbandona allenamento.');
    }
    Alert.alert('Rimuovere esercizio?', activeWorkout.blocks[index]?.exerciseName || '', [
      {text:'Annulla',style:'cancel'},
      {text:'Rimuovi',style:'destructive',onPress:()=>{
        const copy=JSON.parse(JSON.stringify(activeWorkout));
        copy.blocks.splice(index,1);
        setActiveWorkout(copy);
        setCurrentIndex(Math.max(0, Math.min(index, copy.blocks.length-1)));
      }}
    ]);
  }

  function moveLiveExercise(index:number, direction:number) {
    if (!activeWorkout) return;
    const target=index+direction;
    if(target<0 || target>=activeWorkout.blocks.length) return;
    const copy=JSON.parse(JSON.stringify(activeWorkout));
    const item=copy.blocks.splice(index,1)[0];
    copy.blocks.splice(target,0,item);
    setActiveWorkout(copy);
    setCurrentIndex(target);
  }

  function addWarmupSets() {
    if(!activeWorkout) return;
    const copy=JSON.parse(JSON.stringify(activeWorkout));
    const ex=copy.blocks?.[currentIndex];
    if(!ex) return;
    if(txt(ex?.tracking?.mode)!=='weight_reps') return Alert.alert('Warm-up non applicabile','Le serie automatiche sono disponibili per esercizi peso + ripetizioni.');
    if(toArray(ex.log).some((x:any)=>x.setType==='warmup')) return Alert.alert('Riscaldamento già presente','Ci sono già serie di riscaldamento.');
    const workKg=setWeightValue(ex.log?.find((x:any)=>x.setType!=='warmup')) || parseWeight(suggestedWeightFor({...ex,id:exerciseKey(ex)},records));
    if(!workKg) return Alert.alert('Peso non disponibile','Inserisci prima il peso di lavoro.');
    const warmups=[
      {set:0,weightKg:String(Math.round(workKg*0.4*2)/2),reps:'10',durationSec:'',distanceKm:'',rounds:'',note:'',rpe:'',setType:'warmup',done:false},
      {set:0,weightKg:String(Math.round(workKg*0.6*2)/2),reps:'5',durationSec:'',distanceKm:'',rounds:'',note:'',rpe:'',setType:'warmup',done:false},
      {set:0,weightKg:String(Math.round(workKg*0.75*2)/2),reps:'3',durationSec:'',distanceKm:'',rounds:'',note:'',rpe:'',setType:'warmup',done:false}
    ];
    ex.log=[...warmups,...toArray(ex.log)].map((x:any,i:number)=>({...x,set:i+1}));
    ex.sets=ex.log.length;
    setActiveWorkout(copy);
    setWarmupOpen(false);
  }

  function startEmptyWorkout() {
    const sessionId=`workout-${Date.now()}`;
    setActiveWorkout({id:sessionId,programTitle:'Allenamento libero',dayName:'Workout libero',startedAt:new Date().toISOString(),blocks:[]});
    setCurrentIndex(0); setEditingWorkoutId(null); setWorkoutNote(''); setLivePickerAction('add'); setLivePickerOpen(true); setTab('live');
  }

  function startManualPastWorkout() {
    const date=txt(manualWorkoutDraft.date).trim();
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Alert.alert('Data non valida','Usa il formato AAAA-MM-GG, ad esempio 2026-11-01.');
    const iso=`${date}T12:00:00`;
    setActiveWorkout({
      id:`manual-workout-${Date.now()}`,
      programTitle:'Storico manuale',
      dayName:txt(manualWorkoutDraft.name,'Allenamento passato'),
      startedAt:iso,
      sessionDate:iso,
      durationMinutesOverride:Math.max(0,num(manualWorkoutDraft.duration,60)),
      manualEntry:true,
      blocks:[]
    });
    setCurrentIndex(0);
    setWorkoutNote(manualWorkoutDraft.note || '');
    setEditingWorkoutId(null);
    setFinishReviewOpen(false);
    setLivePickerAction('add');
    setLivePickerOpen(true);
    setTab('live');
  }

  function editSavedWorkout(item:any) {
    if (!item?.exercises?.length) return;
    setActiveWorkout({
      id:item.id,
      programTitle:item.programTitle,
      dayName:item.dayName,
      startedAt:item.startedAt || item.date,
      blocks:JSON.parse(JSON.stringify(item.exercises))
    });
    setCurrentIndex(0);
    setWorkoutNote(item.note || '');
    setEditingWorkoutId(item.id);
    setFinishReviewOpen(false);
    setTab('live');
  }

  function saveBodyMetric() {
    const entry={id:`metric-${Date.now()}`,date:new Date().toISOString(),...metricDraft};
    if(!parseWeight(entry.weight) && !parseWeight(entry.waist) && !parseWeight(entry.chest) && !parseWeight(entry.arm)) {
      return Alert.alert('Inserisci almeno una misura', 'Peso, vita, torace o braccio.');
    }
    setBodyMetrics((x:any[])=>[entry,...x]);
    setMetricDraft({weight:'',waist:'',chest:'',arm:'',note:''});
  }

  async function addProgressPhoto() {
    const res=await ImagePicker.launchImageLibraryAsync({mediaTypes:ImagePicker.MediaTypeOptions.Images,quality:0.8});
    if(res.canceled || !res.assets?.[0]?.uri) return;
    const id=`photo-${Date.now()}`;
    let uri=res.assets[0].uri;
    try {
      const dest=`${FileSystem.documentDirectory}${id}.jpg`;
      await FileSystem.copyAsync({from:uri,to:dest});
      uri=dest;
    } catch {}
    setProgressPhotos((x:any[])=>[{id,date:new Date().toISOString(),uri},...x]);
  }

  function deleteBodyMetric(id:string) {
    setBodyMetrics((x:any[])=>x.filter((m:any)=>m.id!==id));
  }

  async function deleteProgressPhoto(item:any) {
    setProgressPhotos((x:any[])=>x.filter((p:any)=>p.id!==item.id));
    try { if(txt(item?.uri).startsWith(FileSystem.documentDirectory || '')) await FileSystem.deleteAsync(item.uri,{idempotent:true}); } catch {}
  }

  function finishWorkout() {
    if (!activeWorkout) return;
    const completed = toArray(activeWorkout.blocks).filter((e:any)=>toArray(e.log).some((x:any)=>x.done));
    if (!completed.length) {
      return Alert.alert('Nessun esercizio completato', 'Segna almeno un set come fatto prima di salvare.');
    }
    const date = activeWorkout.sessionDate || new Date().toISOString();
    const workoutId = activeWorkout.id || `workout-${Date.now()}`;
    const completedWithRecords = completed.map((e:any)=>{
      const key=exerciseKey(e);
      const normalizedLog=toArray(e.log).map((x:any)=>serializeSet(x,e.tracking));
      const normalizedExercise={...e,log:normalizedLog};
      return {...normalizedExercise,record:computeRecord(normalizedExercise,records[key]),completedAt:date};
    });
    const workoutLog = {
      id: workoutId,
      kind:'workout',
      date,
      startedAt: activeWorkout.startedAt,
      programTitle: activeWorkout.programTitle,
      dayName: activeWorkout.dayName,
      exercises: completedWithRecords,
      summary: `${completedWithRecords.length}/${activeWorkout.blocks.length} esercizi completati`,
      note: workoutNote.trim(),
      durationMinutes: Number(activeWorkout.durationMinutesOverride) || Math.max(0, Math.round((Date.now() - new Date(activeWorkout.startedAt).getTime())/60000)),
      prs: completedWithRecords.flatMap((e:any)=>{
        const p=e.record?.prs||{}; const out:any[]=[];
        if(p.weight) out.push({exercise:e.exerciseName,type:'Peso',value:e.record.bestWeight});
        if(p.oneRM) out.push({exercise:e.exerciseName,type:'1RM stimato',value:e.record.estimated1RM});
        if(p.setVolume) out.push({exercise:e.exerciseName,type:'Volume serie',value:e.record.bestVolumeSet});
        if(p.reps) out.push({exercise:e.exerciseName,type:'Ripetizioni',value:e.record.bestReps});
        return out;
      })
    };
    const exerciseLogs = completedWithRecords.map((e:any)=>({
      id:`${workoutId}-${e.id}`,
      kind:'exercise',
      workoutId,
      date,
      programTitle:activeWorkout.programTitle,
      dayName:activeWorkout.dayName,
      exercise:e.exerciseName,
      exerciseId:exerciseKey(e),
      equipment:e.equipmentName,
      type:e.type,
      muscles:e.targetMuscles,
      log:e.log || [],
      record:e.record
    }));
    const recordUpdates:any = {};
    completedWithRecords.forEach((e:any)=>{ recordUpdates[exerciseKey(e)] = e.record; });
    setRecords((r:any)=>({...r, ...recordUpdates}));
    setHistory(h=>{
      const base = editingWorkoutId ? h.filter((x:any)=>x.id !== editingWorkoutId && x.workoutId !== editingWorkoutId) : h;
      return [workoutLog, ...exerciseLogs, ...base];
    });
    setActiveWorkout(null);
    setCurrentIndex(0);
    clearRestTimer();
    setLivePickerOpen(false);
    setFinishReviewOpen(false);
    setWorkoutNote('');
    setEditingWorkoutId(null);
    setTab('progress');
    const prCount=toArray(workoutLog.prs).length;
    Alert.alert(editingWorkoutId ? 'Allenamento aggiornato' : 'Allenamento salvato', prCount ? `${workoutLog.summary}\n🏆 ${prCount} nuovi record` : workoutLog.summary);
  }

  function deleteSavedWorkout(item:any) {
    const workoutId = item?.id || item?.workoutId;
    Alert.alert('Eliminare allenamento?', 'Verranno eliminati anche i relativi dettagli dallo storico.', [
      {text:'Annulla', style:'cancel'},
      {text:'Elimina', style:'destructive', onPress:()=>{
        setHistory((h:any[])=>{
          const remaining = h.filter((x:any)=>{
            if (workoutId) return x.id !== workoutId && x.workoutId !== workoutId;
            const sameLegacy = x.date === item.date && x.programTitle === item.programTitle && x.dayName === item.dayName;
            return !sameLegacy;
          });
          const rebuilt:any = {};
          remaining.forEach((x:any)=>{
            if (x.kind === 'exercise' && x.exerciseId && x.record && !rebuilt[x.exerciseId]) rebuilt[x.exerciseId] = x.record;
          });
          const removedIds = new Set(toArray(item?.exercises).map((e:any)=>e?.id).filter(Boolean));
          setRecords((current:any)=>{
            const next = {...current};
            removedIds.forEach((id:any)=>delete next[id]);
            Object.assign(next, rebuilt);
            return next;
          });
          return remaining;
        });
      }}
    ]);
  }

  function discardActiveWorkout() {
    if (!activeWorkout) return;
    Alert.alert('Abbandonare allenamento?', 'I dati non ancora salvati verranno persi.', [
      {text:'Annulla', style:'cancel'},
      {text:'Abbandona', style:'destructive', onPress:()=>{ setActiveWorkout(null); setCurrentIndex(0); clearRestTimer(); setLivePickerOpen(false); setTab('schede'); }}
    ]);
  }

  function addExerciseFromLibrary(source:any) {
    if (!bundle || !program || !day || !source) return;
    const copy=JSON.parse(JSON.stringify(bundle));
    const item=JSON.parse(JSON.stringify(source));
    item.id=`${exerciseKey(source) || 'exercise'}-custom-${Date.now()}`;
    item.baseExerciseId=exerciseKey(source);
    copy.programs[programIndex].days[dayIndex].blocks.push(item);
    setBundle(copy);
  }

  function updateExercise(index:number, key:string, value:any) {
    if (!bundle || !program || !day) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const ex = copy.programs[programIndex].days[dayIndex].blocks[index];
    if (key === 'sets' || key === 'restSeconds') ex[key] = num(value, key === 'sets' ? 1 : 60);
    else if (key === 'targetMuscles') ex[key] = String(value).split(',').map(x=>x.trim()).filter(Boolean);
    else if (key === 'trackingMode') ex.tracking = {...(ex.tracking||{}),mode:value};
    else ex[key] = value;
    setBundle(copy);
  }

  function addExercise() {
    if (!bundle || !program || !day) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex].days[dayIndex].blocks.push(normalizeExercise({ exerciseName:'Nuovo esercizio', equipmentName:'Attrezzo', imageLabel:'NEW', sets:3, reps:'8-12', restSeconds:90 }, `custom-${Date.now()}`));
    setBundle(copy);
  }

  function deleteExercise(index:number) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex].days[dayIndex].blocks.splice(index,1);
    setBundle(copy);
  }

  function updateProgramField(key:string, value:any) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex][key] = key === 'durationWeeks' ? num(value, 4) : value;
    setBundle(copy);
  }

  function updateDayName(value:string) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex].days[dayIndex].name = value;
    setBundle(copy);
  }

  function addProgram() {
    const copy = bundle ? JSON.parse(JSON.stringify(bundle)) : { schema:'ai_gym_coach_bundle_v4', createdAt:new Date().toISOString(), athlete:{name:'Marco'}, programs:[] };
    copy.programs.push({
      id:`program-${Date.now()}`,
      title:'Nuova scheda',
      durationWeeks:4,
      goal:'',
      style:'custom',
      days:[{name:'Giorno 1', blocks:[]}]
    });
    setBundle(copy);
    setProgramIndex(copy.programs.length - 1);
    setDayIndex(0);
  }

  function duplicateProgram() {
    if (!bundle || !program) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const p = JSON.parse(JSON.stringify(program));
    p.id = `program-${Date.now()}`;
    p.title = `${p.title} - copia`;
    copy.programs.push(p);
    setBundle(copy);
    setProgramIndex(copy.programs.length - 1);
    setDayIndex(0);
  }

  function deleteProgram() {
    if (!bundle || !bundle.programs?.length) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs.splice(programIndex, 1);
    if (!copy.programs.length) copy.programs.push({id:`program-${Date.now()}`, title:'Nuova scheda', durationWeeks:4, goal:'', style:'custom', days:[{name:'Giorno 1', blocks:[]}]});
    setBundle(copy);
    setProgramIndex(0);
    setDayIndex(0);
  }

  function addDay() {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex].days.push({ name:`Giorno ${copy.programs[programIndex].days.length + 1}`, blocks:[] });
    setBundle(copy);
    setDayIndex(copy.programs[programIndex].days.length - 1);
  }

  function duplicateDay() {
    if (!bundle || !day) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const d = JSON.parse(JSON.stringify(day));
    d.name = `${d.name} - copia`;
    d.blocks = toArray(d.blocks).map((b:any, i:number)=>({...b, id:`${b.id}-copy-${Date.now()}-${i}`}));
    copy.programs[programIndex].days.push(d);
    setBundle(copy);
    setDayIndex(copy.programs[programIndex].days.length - 1);
  }

  function deleteDay() {
    if (!bundle || !program?.days?.length) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[programIndex].days.splice(dayIndex, 1);
    if (!copy.programs[programIndex].days.length) copy.programs[programIndex].days.push({name:'Giorno 1', blocks:[]});
    setBundle(copy);
    setDayIndex(0);
  }

  function duplicateExercise(index:number) {
    if (!bundle || !day?.blocks?.[index]) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const b = JSON.parse(JSON.stringify(copy.programs[programIndex].days[dayIndex].blocks[index]));
    b.id = `${b.id}-copy-${Date.now()}`;
    b.exerciseName = `${b.exerciseName} - copia`;
    copy.programs[programIndex].days[dayIndex].blocks.splice(index + 1, 0, b);
    setBundle(copy);
  }

  function moveExercise(index:number, direction:number) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const list = copy.programs[programIndex].days[dayIndex].blocks;
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const item = list.splice(index, 1)[0];
    list.splice(target, 0, item);
    setBundle(copy);
  }

  function updateCircuitItem(exIndex:number, circuitIndex:number, key:string, value:string) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const b = copy.programs[programIndex].days[dayIndex].blocks[exIndex];
    if (!Array.isArray(b.circuit)) b.circuit = [];
    b.circuit[circuitIndex] = { ...b.circuit[circuitIndex], [key]: value };
    setBundle(copy);
  }

  function addCircuitItem(exIndex:number) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const b = copy.programs[programIndex].days[dayIndex].blocks[exIndex];
    if (!Array.isArray(b.circuit)) b.circuit = [];
    b.circuit.push({exerciseName:'Nuovo esercizio circuito', reps:'10'});
    setBundle(copy);
  }

  function deleteCircuitItem(exIndex:number, circuitIndex:number) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const b = copy.programs[programIndex].days[dayIndex].blocks[exIndex];
    if (!Array.isArray(b.circuit)) b.circuit = [];
    b.circuit.splice(circuitIndex, 1);
    setBundle(copy);
  }

  async function setExercisePhoto(index:number, camera:boolean) {
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return Alert.alert('Permesso negato', 'Fotocamera non autorizzata.');
        const r = await ImagePicker.launchCameraAsync({ quality:0.75 });
        if (!r.canceled) updateExercise(index, 'localImageUri', r.assets[0].uri);
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return Alert.alert('Permesso negato', 'Galleria non autorizzata.');
        const r = await ImagePicker.launchImageLibraryAsync({ quality:0.75, mediaTypes: ImagePicker.MediaTypeOptions.Images });
        if (!r.canceled) updateExercise(index, 'localImageUri', r.assets[0].uri);
      }
    } catch(e:any) { Alert.alert('Errore foto', String(e?.message || e)); }
  }

  function planToday() {
    if (!program || !day) return Alert.alert('Nessuna scheda', 'Seleziona scheda e giorno.');
    const k = todayKey();
    setCalendar((c:any)=>({...c, [k]: [...toArray(c[k]), { programTitle:program.title, dayName:day.name, done:false }]}));
    Alert.alert('Pianificato', `${program.title} · ${day.name}`);
  }

  function markCalendar(date:string, index:number, done:boolean) {
    setCalendar((c:any)=>{
      const list = [...toArray(c[date])];
      list[index] = {...list[index], done};
      return {...c, [date]: list};
    });
  }

  function removeCalendar(date:string, index:number) {
    setCalendar((c:any)=>{
      const list = [...toArray(c[date])];
      list.splice(index,1);
      return {...c, [date]: list};
    });
  }

  function setReq(path:string, value:string) {
    const copy = JSON.parse(JSON.stringify(request));
    const [a,b] = path.split('.');
    copy[a][b] = value;
    setRequest(copy);
  }

  function warmupList() {
    const w = parseWeight(workWeight) || 0;
    if (!w) return ['Inserisci peso lavoro'];
    return [`${Math.round(w*0.4/2.5)*2.5} kg x 8`, `${Math.round(w*0.55/2.5)*2.5} kg x 5`, `${Math.round(w*0.7/2.5)*2.5} kg x 3`, `${Math.round(w*0.85/2.5)*2.5} kg x 1`, `${w} kg lavoro`];
  }

  function plateList() {
    const total = parseWeight(workWeight) || 0;
    const bar = parseWeight(barWeight) || 20;
    if (total <= bar) return ['Peso totale deve superare il bilanciere'];
    let side = (total - bar) / 2;
    const plates = [25,20,15,10,5,2.5,1.25];
    const out:string[] = [];
    plates.forEach(p=>{ const n = Math.floor(side/p); if (n) { out.push(`${n} x ${p} kg per lato`); side -= n*p; } });
    if (side > 0.01) out.push(`Residuo ${side.toFixed(2)} kg per lato`);
    return out;
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View style={styles.logo}><Text style={styles.logoText}>AI</Text></View>
        <View style={{flex:1}}>
          <Text style={styles.title}>Gym Coach Marco</Text>
          <Text style={styles.sub}>{VERSION} · {program ? program.title : 'nessuna scheda caricata'}</Text>
        </View>
      </View>

      <ScrollView style={{flex:1}} contentContainerStyle={styles.content}>
        {tab === 'home' && (
          <View>
            {activeWorkout ? (
              <Card title={editingWorkoutId ? "Modifica allenamento" : "Allenamento in corso"}>
                <Text style={styles.homeMain}>{activeWorkout.dayName}</Text>
                <Text style={styles.muted}>{activeWorkout.programTitle}</Text>
                <Text style={styles.homeProgress}>{activeWorkoutStats().doneExercises}/{activeWorkoutStats().totalExercises} esercizi · {activeWorkoutStats().doneSets}/{activeWorkoutStats().totalSets} serie · {activeWorkoutStats().durationMin} min</Text>
                <Btn text="Riprendi allenamento" onPress={()=>setTab('live')} />
              </Card>
            ) : (
              <Card title="Allenati">
                {bundle && <>
                  <Text style={styles.homeMain}>{day?.name || 'Scegli una giornata'}</Text>
                  <Text style={styles.muted}>{program?.title} · {blocks.length} esercizi</Text>
                </>}
                {!bundle && <Text style={styles.muted}>Puoi iniziare un workout libero oppure importare una scheda da Tool.</Text>}
                <View style={styles.row}>
                  {bundle && <Btn text="Inizia scheda" onPress={startWorkout} />}
                  <Btn text="Workout libero" secondary onPress={startEmptyWorkout} />
                  {bundle && <Btn text="Cambia giornata" secondary onPress={()=>setTab('schede')} />}
                </View>
              </Card>
            )}

            <Card title="Questa settimana">
              <View style={styles.goalRow}>
                <View><Text style={styles.goalBig}>{weeklyCount}/{settings.weeklyGoal}</Text><Text style={styles.muted}>allenamenti</Text></View>
                <View><Text style={styles.goalBig}>{goalStreak}</Text><Text style={styles.muted}>settimane in obiettivo</Text></View>
              </View>
              <View style={styles.goalTrack}><View style={[styles.goalFill,{width:`${Math.min(100,(weeklyCount/Math.max(1,settings.weeklyGoal))*100)}%`}]} /></View>
            </Card>

            <View style={styles.kpis}>
              <Kpi label="sessioni" value={completedWorkouts.length} />
              <Kpi label="volume" value={stats.volume} />
              <Kpi label="esercizi PR" value={Object.values(records).filter((r:any)=>r.bestWeight||r.estimated1RM).length} />
            </View>

            <Card title="Ultima sessione">
              {(() => {
                const last = completedWorkouts[0];
                if (!last) return <Text style={styles.muted}>Ancora nessun allenamento salvato.</Text>;
                return <View>
                  <Text style={styles.itemTitle}>{last.dayName}</Text>
                  <Text style={styles.muted}>{new Date(last.date).toLocaleDateString()} · {last.summary || ''} · {last.durationMinutes || '-'} min</Text>
                  {!!toArray(last.prs).length && <Text style={styles.prText}>🏆 {last.prs.length} record</Text>}
                  {!!last.note && <Text style={styles.execSmall}>“{last.note}”</Text>}
                  <Btn text="Apri progressi" secondary onPress={()=>setTab('progress')} />
                </View>;
              })()}
            </Card>
          </View>
        )}

        {tab === 'schede' && (
          <View>
            <Card title="Schede">
              {!bundle && <Text style={styles.muted}>Nessuna scheda caricata. Importa un JSON dalla Home.</Text>}
              {toArray(bundle?.programs).map((p:any, i:number)=>(
                <TouchableOpacity key={p.id} style={[styles.listItem, i===programIndex && styles.active]} onPress={()=>selectProgram(i)}>
                  <Text style={styles.itemTitle}>{i===programIndex ? '✓ ' : ''}{p.title}</Text>
                  <Text style={styles.muted}>{toArray(p.days).length} giorni · {flattenBlocks(p).length} esercizi · {p.style}</Text>
                </TouchableOpacity>
              ))}
            </Card>

            {program && (
              <Card title="Giorni">
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {toArray(program.days).map((d:any, i:number)=>(
                    <TouchableOpacity key={i} style={[styles.pill, i===dayIndex && styles.pillActive]} onPress={()=>selectDay(i)}>
                      <Text style={[styles.pillText, i===dayIndex && styles.pillTextActive]}>{d.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
                <Text style={styles.sectionSub}>{day?.name || 'Nessun giorno'} · {blocks.length} esercizi</Text>

                {editMode && (
                  <View style={styles.editPanel}>
                    <Text style={styles.itemTitle}>Modifica scheda</Text>
                    <Field label="Titolo scheda" value={program.title} onChange={(v:string)=>updateProgramField('title', v)} />
                    <Field label="Obiettivo scheda" value={program.goal} onChange={(v:string)=>updateProgramField('goal', v)} multi />
                    <Field label="Stile" value={program.style} onChange={(v:string)=>updateProgramField('style', v)} />
                    <Field label="Durata settimane" value={String(program.durationWeeks)} onChange={(v:string)=>updateProgramField('durationWeeks', v)} />
                    <Field label="Nome giorno" value={day?.name || ''} onChange={updateDayName} />
                    <View style={styles.rowSmall}>
                      <Small text="Nuova scheda" onPress={addProgram} />
                      <Small text="Duplica scheda" onPress={duplicateProgram} />
                      <Small text="Elimina scheda" danger onPress={()=>Alert.alert('Eliminare scheda?', 'Confermi?', [{text:'No'}, {text:'Sì', onPress:deleteProgram}])} />
                      <Small text="Nuovo giorno" onPress={addDay} />
                      <Small text="Duplica giorno" onPress={duplicateDay} />
                      <Small text="Elimina giorno" danger onPress={()=>Alert.alert('Eliminare giorno?', 'Confermi?', [{text:'No'}, {text:'Sì', onPress:deleteDay}])} />
                    </View>
                  </View>
                )}

                <View style={styles.row}>
                  <Btn text="Inizia allenamento" onPress={startWorkout} />
                  <Btn text="Pianifica oggi" secondary onPress={planToday} />
                  <Btn text={editMode ? 'Chiudi modifica' : 'Modifica tutto'} secondary onPress={()=>setEditMode(!editMode)} />
                  <Btn text="Aggiungi esercizio" secondary onPress={addExercise} />
                </View>
                {!blocks.length && <Warn text="La scheda è caricata, ma questo giorno non ha esercizi leggibili. Puoi aggiungere esercizi manualmente." />}
                {blocks.map((b:any, i:number)=>(
                  <ExerciseCard key={b.id} block={b} index={i} edit={editMode} record={records[exerciseKey(b)]} onUpdate={updateExercise} onDelete={deleteExercise} onDuplicate={duplicateExercise} onMove={moveExercise} onGallery={()=>setExercisePhoto(i,false)} onCamera={()=>setExercisePhoto(i,true)} onCircuitUpdate={updateCircuitItem} onCircuitAdd={addCircuitItem} onCircuitDelete={deleteCircuitItem} />
                ))}
              </Card>
            )}

            <Card title="Libreria esercizi">
              <TextInput style={styles.input} value={exerciseSearch} placeholder="Cerca esercizio, muscolo o attrezzo" placeholderTextColor="#7f8da8" onChangeText={setExerciseSearch} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:8}}>
                {['Tutti','Macchine','Corpo libero','Pesi liberi','Petto','Dorso','Gambe','Spalle','Bicipiti','Tricipiti','Core'].map(x=>(
                  <TouchableOpacity key={x} style={[styles.pill,exerciseFilter===x&&styles.pillActive]} onPress={()=>setExerciseFilter(x)}>
                    <Text style={[styles.pillText,exerciseFilter===x&&styles.pillTextActive]}>{x}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              {libraryCandidates.slice(0,40).map((b:any,i:number)=>(
                <View key={(exerciseKey(b)||b.exerciseName)+'-lib-'+i} style={styles.libraryRow}>
                  <View style={{flex:1}}>
                    <Text style={styles.itemTitle}>{b.exerciseName}</Text>
                    <Text style={styles.muted}>{b.equipmentName || 'Corpo libero'} · {toArray(b.targetMuscles).join(', ') || 'muscoli non indicati'}</Text>
                  </View>
                  {day && <Small text="+ Giorno" onPress={()=>addExerciseFromLibrary(b)} />}
                </View>
              ))}
            </Card>
          </View>
        )}

        {tab === 'live' && (
          <Card title={editingWorkoutId ? "Modifica allenamento salvato" : "Allenamento live"}>
            {!activeWorkout && (
              <View>
                <Text style={styles.muted}>Nessun allenamento attivo.</Text>
                <View style={styles.row}>
                  {bundle && <Btn text="Inizia scheda" onPress={startWorkout} />}
                  <Btn text="Workout libero" secondary onPress={startEmptyWorkout} />
                </View>
              </View>
            )}

            {activeWorkout && !activeExercise() && (
              <View>
                <Text style={styles.homeMain}>Workout libero</Text>
                <Text style={styles.muted}>Aggiungi il primo esercizio dalla libreria.</Text>
                <TextInput style={styles.input} value={exerciseSearch} placeholder="Cerca esercizio" placeholderTextColor="#7f8da8" onChangeText={setExerciseSearch} />
                {libraryCandidates.slice(0,30).map((b:any,i:number)=>(
                  <TouchableOpacity key={(exerciseKey(b)||b.exerciseName)+'-empty-'+i} style={styles.altExercise} onPress={()=>addLiveExercise(b)}>
                    <Text style={styles.itemTitle}>{b.exerciseName}</Text><Text style={styles.muted}>{b.equipmentName || 'Corpo libero'}</Text>
                  </TouchableOpacity>
                ))}
                <Btn text="Abbandona" danger onPress={discardActiveWorkout} />
              </View>
            )}

            {activeWorkout && activeExercise() && (
              <View>
                <View style={styles.liveSummary}>
                  <View><Text style={styles.liveSummaryBig}>{activeWorkoutStats().durationMin} min</Text><Text style={styles.liveSummaryLabel}>durata</Text></View>
                  <View><Text style={styles.liveSummaryBig}>{activeWorkoutStats().doneSets}/{activeWorkoutStats().totalSets}</Text><Text style={styles.liveSummaryLabel}>serie</Text></View>
                  <View><Text style={styles.liveSummaryBig}>{activeWorkoutStats().volume}</Text><Text style={styles.liveSummaryLabel}>volume</Text></View>
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:10}}>
                  {activeWorkout.blocks.map((b:any,i:number)=>(
                    <TouchableOpacity key={b.id+'-'+i} onPress={()=>goToExercise(i)} style={[styles.exerciseJump,i===currentIndex&&styles.exerciseJumpActive]}>
                      <Text style={[styles.exerciseJumpText,i===currentIndex&&styles.exerciseJumpTextActive]}>{i+1}. {b.exerciseName}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                <BigExercise block={activeExercise()} />
                <Text style={styles.liveTitle}>{activeExercise().exerciseName}</Text>
                <Text style={styles.muted}>{activeExercise().equipmentName || 'Nessun attrezzo'} · {toArray(activeExercise().targetMuscles).join(', ')}</Text>
                {!!activeExercise().supersetGroup && <Text style={styles.supersetTag}>Superset {activeExercise().supersetGroup}</Text>}

                <View style={styles.targetBox}>
                  <Text style={styles.metricModeBadge}>{trackingLabel(activeExercise())}</Text>
                  <Text style={styles.targetText}>Target: {activeExercise().sets} serie · {activeExercise().reps || 'libero'} · Recupero {activeExercise().restSeconds}s</Text>
                  {activeExercise().tracking?.mode==='weight_reps' && <Text style={styles.targetText}>Ultimo: {records[exerciseKey(activeExercise())]?.lastWeight ?? '-'} kg × {records[exerciseKey(activeExercise())]?.lastReps ?? '-'} rip. · Suggerito: {suggestedWeightFor(activeExercise(), records) || '-' } kg</Text>}
                  {!!records[exerciseKey(activeExercise())]?.estimated1RM && <Text style={styles.targetText}>1RM stimato: {records[exerciseKey(activeExercise())].estimated1RM} kg</Text>}
                </View>

                <View style={styles.rowSmall}>
                  <Small text="− Serie" onPress={()=>adjustLiveSets(-1)} />
                  <Small text="+ Serie" onPress={()=>adjustLiveSets(1)} />
                  <Small text="Warm-up +" onPress={addWarmupSets} />
                  <Small text="Storico" onPress={()=>setExerciseHistoryOpen(!exerciseHistoryOpen)} />
                  <Small text="↑" onPress={()=>moveLiveExercise(currentIndex,-1)} />
                  <Small text="↓" onPress={()=>moveLiveExercise(currentIndex,1)} />
                  <Small text={`Alternative (${toArray(activeExercise().alternatives).length || 0})`} onPress={()=>{setLivePickerAction('replace');setLivePickerOpen(true);}} />
                  <Small text="+ Esercizio" onPress={()=>{setLivePickerAction('add');setLivePickerOpen(true);}} />
                  <Small text="Rimuovi" danger onPress={()=>removeLiveExercise(currentIndex)} />
                </View>

                {exerciseHistoryOpen && (
                  <View style={styles.historyPanel}>
                    <Text style={styles.itemTitle}>Storico esercizio</Text>
                    {exerciseHistoryFor(exerciseKey(activeExercise())).length===0 && <Text style={styles.muted}>Nessun allenamento precedente.</Text>}
                    {exerciseHistoryFor(exerciseKey(activeExercise())).map((h:any,i:number)=>(
                      <View key={(h.id||h.date)+'-eh-'+i} style={styles.historyLine}>
                        <Text style={styles.muted}>{new Date(h.date).toLocaleDateString()}</Text>
                        <Text style={styles.itemTitle}>{h.record?.lastWeight || '-'} × {h.record?.lastReps || '-'} · 1RM {h.record?.estimated1RM || '-'}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {livePickerOpen && (
                  <View style={styles.livePicker}>
                    <Text style={styles.itemTitle}>{livePickerAction==='add' ? 'Aggiungi esercizio' : 'Sostituisci esercizio'}</Text>
                    {livePickerAction==='replace' && toArray(activeExercise().alternatives).length>0 && (
                      <View style={styles.plannedAlternatives}>
                        <Text style={styles.sectionSub}>Alternative previste dalla scheda</Text>
                        {toArray(activeExercise().alternatives).slice(0,6).map((b:any,i:number)=>(
                          <TouchableOpacity key={(exerciseKey(b)||b.exerciseName)+'-planned-'+i} style={styles.plannedAlt} onPress={()=>replaceLiveExercise(b)}>
                            <View style={{flex:1}}>
                              <Text style={styles.itemTitle}>{i+1}. {b.exerciseName}</Text>
                              <Text style={styles.muted}>{b.equipmentName || 'Corpo libero'} · {trackingLabel(b)}</Text>
                              {!!b.reason && <Text style={styles.altReason}>{b.reason}</Text>}
                            </View>
                            <Text style={styles.altChoose}>Usa</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                    <Text style={styles.sectionSub}>{livePickerAction==='replace' ? 'Altre alternative dalla libreria' : 'Libreria esercizi'}</Text>
                    <TextInput style={styles.input} value={exerciseSearch} placeholder="Cerca esercizio, muscolo o attrezzo" placeholderTextColor="#7f8da8" onChangeText={setExerciseSearch} />
                    <View style={styles.rowSmall}>
                      {['Tutti','Macchine','Corpo libero','Pesi liberi'].map(x=><Small key={x} text={x} onPress={()=>setLiveTypeFilter(x)} />)}
                      <Small text="Chiudi" onPress={()=>setLivePickerOpen(false)} />
                    </View>
                    {liveReplacementCandidates.filter((b:any)=>{
                      const q=exerciseSearch.trim().toLowerCase();
                      return !q || [b.exerciseName,b.equipmentName,...toArray(b.targetMuscles)].join(' ').toLowerCase().includes(q);
                    }).slice(0,40).map((b:any,i:number)=>(
                      <TouchableOpacity key={(exerciseKey(b)||b.exerciseName)+'-alt-'+i} style={styles.altExercise} onPress={()=>livePickerAction==='add'?addLiveExercise(b):replaceLiveExercise(b)}>
                        <Text style={styles.itemTitle}>{b.exerciseName}</Text>
                        <Text style={styles.muted}>{b.equipmentName || 'Corpo libero'} · {b.sets} x {b.reps} · {b.restSeconds}s</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {!!activeExercise().execution && <Text style={styles.exec}>{activeExercise().execution}</Text>}
                {!!activeExercise().notes && <Text style={styles.exerciseNote}>Nota: {activeExercise().notes}</Text>}

                {toArray(activeExercise().log).map((log:any,i:number)=>(
                  <View key={i} style={[styles.setRow,log.done&&styles.setRowDone]}>
                    <View style={styles.setTopLine}>
                      <TouchableOpacity onPress={()=>cycleSetType(i)} style={styles.setTypePill}><Text style={styles.setTypeText}>{setTypeLabel(log.setType)}</Text></TouchableOpacity>
                      <Text style={styles.setNumber}>Serie {i+1}</Text>
                      <Text style={styles.previousMini}>{previousSetSummary(activeExercise(),i)}</Text>
                    </View>
                    <SetMetricInputs
                      tracking={activeExercise().tracking}
                      log={log}
                      onUpdate={(key:string,value:string)=>updateWorkoutSet(i,key,value)}
                      onAdjust={(key:string,delta:number,min?:number,max?:number)=>adjustWorkoutNumeric(i,key,delta,min,max)}
                    />
                    <View style={styles.setBottomRow}>
                      <View style={{flex:1}}>
                        <Text style={styles.compactLabel}>RPE 1–10</Text>
                        <View style={styles.rpeRow}>
                          <Small text="−" onPress={()=>adjustWorkoutNumeric(i,'rpe',-1,0,10)} />
                          <TextInput selectTextOnFocus keyboardType="number-pad" maxLength={2} style={styles.rpeInput} value={txt(log.rpe)} placeholder="-" placeholderTextColor="#7f8da8" onChangeText={v=>updateWorkoutSet(i,'rpe',v)} />
                          <Small text="+" onPress={()=>adjustWorkoutNumeric(i,'rpe',1,0,10)} />
                        </View>
                      </View>
                      <TouchableOpacity onPress={()=>toggleSet(i)} style={[styles.checkSet,log.done&&styles.checkSetDone]}><Text style={styles.checkSetText}>{log.done?'✓':'○'}</Text></TouchableOpacity>
                    </View>
                    <TextInput style={styles.noteInline} value={txt(log.note ?? log.fatigue)} placeholder="Nota serie (facoltativa, non influenza i calcoli)" placeholderTextColor="#7f8da8" onChangeText={v=>updateWorkoutSet(i,'note',v)} />
                  </View>
                ))}

                <Text style={styles.timer}>{fmt(rest)}</Text>
                <View style={styles.rowSmall}>
                  <Small text="Timer" onPress={()=>startTimer(num(activeExercise().restSeconds,settings.defaultRestSeconds||90))} />
                  <Small text="+30 sec" onPress={()=>addRestTime(30)} />
                  <Small text="Azzera" onPress={clearRestTimer} />
                  <Small text="−15s" onPress={()=>adjustLiveRest(-15)} />
                  <Small text="+15s" onPress={()=>adjustLiveRest(15)} />
                </View>

                <View style={styles.row}>
                  <Btn text="← Precedente" secondary onPress={previousExercise} />
                  <Btn text="Successivo →" secondary onPress={nextExercise} />
                  <Btn text="Riepilogo" onPress={()=>setFinishReviewOpen(true)} />
                  <Btn text="Abbandona" danger onPress={discardActiveWorkout} />
                </View>

                {finishReviewOpen && (
                  <View style={styles.finishReview}>
                    <Text style={styles.cardTitle}>{editingWorkoutId ? 'Riepilogo modifica' : 'Riepilogo prima di salvare'}</Text>
                    <Text style={styles.homeProgress}>{activeWorkoutStats().doneExercises}/{activeWorkoutStats().totalExercises} esercizi · {activeWorkoutStats().doneSets}/{activeWorkoutStats().totalSets} serie · {activeWorkoutStats().durationMin} min · volume {activeWorkoutStats().volume}</Text>
                    {activeWorkoutStats().doneExercises < activeWorkoutStats().totalExercises && <Warn text="Ci sono esercizi non completati. Puoi tornare alla sessione oppure salvare comunque." />}
                    <Field label="Nota allenamento" value={workoutNote} onChange={setWorkoutNote} multi />
                    <View style={styles.row}>
                      <Btn text="Continua" secondary onPress={()=>setFinishReviewOpen(false)} />
                      <Btn text={editingWorkoutId ? "Aggiorna allenamento" : "Salva allenamento"} onPress={()=>{
                        if(settings.confirmFinish) Alert.alert(editingWorkoutId?'Aggiornare allenamento?':'Salvare allenamento?', 'La sessione verrà chiusa e registrata nello storico.', [{text:'Annulla',style:'cancel'},{text:editingWorkoutId?'Aggiorna':'Salva',onPress:finishWorkout}]);
                        else finishWorkout();
                      }} />
                    </View>
                  </View>
                )}
              </View>
            )}
          </Card>
        )}

        {tab === 'calendar' && (
          <Card title="Calendario">
            <Text style={styles.muted}>Tocca “Pianifica oggi” dalla scheda. Qui segni fatto/saltato.</Text>
            {Object.keys(calendar).length === 0 && <Text style={styles.muted}>Nessun allenamento pianificato.</Text>}
            {Object.entries(calendar).map(([date, list]:any)=>(
              <View key={date} style={styles.listItem}>
                <Text style={styles.itemTitle}>{date}</Text>
                {toArray(list).map((it:any, i:number)=>(
                  <View key={i} style={styles.calendarRow}>
                    <Text style={styles.muted}>{it.done ? '✓' : '○'} {it.programTitle} · {it.dayName}</Text>
                    <View style={styles.rowSmall}>
                      <Small text="Fatto" onPress={()=>markCalendar(date,i,true)} />
                      <Small text="Saltato" onPress={()=>markCalendar(date,i,false)} />
                      <Small text="Elimina" danger onPress={()=>removeCalendar(date,i)} />
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </Card>
        )}

        {tab === 'progress' && (
          <View>
            <Card title="Progressi">
              <View style={styles.goalRow}>
                <View><Text style={styles.goalBig}>{weeklyCount}/{settings.weeklyGoal}</Text><Text style={styles.muted}>questa settimana</Text></View>
                <View><Text style={styles.goalBig}>{goalStreak}</Text><Text style={styles.muted}>streak obiettivo</Text></View>
                <View><Text style={styles.goalBig}>{stats.volume}</Text><Text style={styles.muted}>volume totale</Text></View>
              </View>
              <VolumeBars history={history} />
            </Card>

            <Card title="Report ultimi 30 giorni">
              <View style={styles.reportGrid}>
                <Kpi label="workout" value={monthlyReport.workouts} />
                <Kpi label="serie" value={monthlyReport.sets} />
                <Kpi label="minuti" value={monthlyReport.minutes} />
                <Kpi label="volume" value={monthlyReport.volume} />
                <Kpi label="PR" value={monthlyReport.prs} />
              </View>
            </Card>

            <Card title="Serie per gruppo muscolare · 7 giorni">
              {!weeklyMuscleSets.length && <Text style={styles.muted}>I dati compariranno dopo gli allenamenti.</Text>}
              {weeklyMuscleSets.map(([m,n]:any)=>{
                const max=Math.max(1,...weeklyMuscleSets.map((x:any)=>Number(x[1])||0));
                return <View key={m} style={styles.muscleRow}>
                  <Text style={styles.muscleName}>{m}</Text>
                  <View style={styles.muscleTrack}><View style={[styles.muscleFill,{width:`${Math.max(4,(Number(n)/max)*100)}%`}]} /></View>
                  <Text style={styles.muscleCount}>{n}</Text>
                </View>;
              })}
            </Card>

            <Card title="Record personali">
              {Object.keys(records).length===0 && <Text style={styles.muted}>I record compariranno dopo i primi allenamenti.</Text>}
              {Object.entries(records).sort((a:any,b:any)=>(b[1]?.estimated1RM||0)-(a[1]?.estimated1RM||0)).slice(0,20).map(([id,r]:any)=> {
                const ex=allLibraryBlocks.find((b:any)=>exerciseKey(b)===id);
                return <View key={id} style={styles.recordRow}>
                  <View style={{flex:1}}><Text style={styles.itemTitle}>{ex?.exerciseName || id}</Text><Text style={styles.muted}>Miglior peso {r.bestWeight||'-'} kg · 1RM stimato {r.estimated1RM||'-'} kg</Text></View>
                  <Text style={styles.prBadge}>PR</Text>
                </View>;
              })}
            </Card>

            <Card title="Corpo">
              {bodyMetrics[0] && (
                <View style={styles.bodyLatest}>
                  <Text style={styles.itemTitle}>Ultima rilevazione · {new Date(bodyMetrics[0].date).toLocaleDateString()}</Text>
                  <Text style={styles.muted}>Peso {bodyMetrics[0].weight||'-'} kg · Vita {bodyMetrics[0].waist||'-'} cm · Torace {bodyMetrics[0].chest||'-'} cm · Braccio {bodyMetrics[0].arm||'-'} cm</Text>
                </View>
              )}
              <View style={styles.metricGrid}>
                <View style={styles.metricField}><Text style={styles.label}>Peso kg</Text><TextInput keyboardType="decimal-pad" style={styles.input} value={metricDraft.weight} onChangeText={v=>setMetricDraft({...metricDraft,weight:v})} /></View>
                <View style={styles.metricField}><Text style={styles.label}>Vita cm</Text><TextInput keyboardType="decimal-pad" style={styles.input} value={metricDraft.waist} onChangeText={v=>setMetricDraft({...metricDraft,waist:v})} /></View>
                <View style={styles.metricField}><Text style={styles.label}>Torace cm</Text><TextInput keyboardType="decimal-pad" style={styles.input} value={metricDraft.chest} onChangeText={v=>setMetricDraft({...metricDraft,chest:v})} /></View>
                <View style={styles.metricField}><Text style={styles.label}>Braccio cm</Text><TextInput keyboardType="decimal-pad" style={styles.input} value={metricDraft.arm} onChangeText={v=>setMetricDraft({...metricDraft,arm:v})} /></View>
              </View>
              <Field label="Nota" value={metricDraft.note} onChange={(v:string)=>setMetricDraft({...metricDraft,note:v})} />
              <Btn text="Salva misure" onPress={saveBodyMetric} />
              {bodyMetrics.slice(0,8).map((m:any)=>(
                <View key={m.id} style={styles.historyLine}>
                  <View style={{flex:1}}><Text style={styles.itemTitle}>{new Date(m.date).toLocaleDateString()}</Text><Text style={styles.muted}>{m.weight?m.weight+' kg ':''}{m.waist?'· vita '+m.waist+' cm ':''}{m.note?'· '+m.note:''}</Text></View>
                  <Small text="Elimina" danger onPress={()=>deleteBodyMetric(m.id)} />
                </View>
              ))}
            </Card>

            <Card title="Foto progressi">
              <Btn text="+ Aggiungi foto" secondary onPress={addProgressPhoto} />
              {!progressPhotos.length && <Text style={styles.muted}>Le foto restano salvate localmente sul telefono.</Text>}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:10}}>
                {progressPhotos.map((p:any)=>(
                  <View key={p.id} style={styles.photoCard}>
                    <Image source={{uri:p.uri}} style={styles.progressPhoto} />
                    <Text style={styles.photoDate}>{new Date(p.date).toLocaleDateString()}</Text>
                    <Small text="Elimina" danger onPress={()=>deleteProgressPhoto(p)} />
                  </View>
                ))}
              </ScrollView>
            </Card>

            <Card title="Aggiungi allenamento passato">
              <Text style={styles.muted}>Inserimento manuale completo: data e durata qui, poi esercizi e serie nel Live.</Text>
              <Field label="Data (AAAA-MM-GG)" value={manualWorkoutDraft.date} onChange={(v:string)=>setManualWorkoutDraft({...manualWorkoutDraft,date:v})} />
              <Field label="Nome allenamento" value={manualWorkoutDraft.name} onChange={(v:string)=>setManualWorkoutDraft({...manualWorkoutDraft,name:v})} />
              <Field label="Durata minuti" value={manualWorkoutDraft.duration} onChange={(v:string)=>setManualWorkoutDraft({...manualWorkoutDraft,duration:v})} />
              <Field label="Nota" value={manualWorkoutDraft.note} onChange={(v:string)=>setManualWorkoutDraft({...manualWorkoutDraft,note:v})} multi />
              <Btn text="Inserisci esercizi e serie" onPress={startManualPastWorkout} />
            </Card>

            <Card title="Storico allenamenti">
              {!completedWorkouts.length && <Text style={styles.muted}>Nessun allenamento salvato.</Text>}
              {completedWorkouts.slice(0,40).map((h:any)=>(
                <View key={h.id||h.date} style={styles.listItem}>
                  <View style={styles.historyTitleRow}>
                    <View style={{flex:1}}>
                      <Text style={styles.itemTitle}>{h.dayName || 'Allenamento'}</Text>
                      <Text style={styles.muted}>{new Date(h.date).toLocaleString()} · {h.programTitle} · {h.durationMinutes||'-'} min</Text>
                    </View>
                    {!!toArray(h.prs).length && <Text style={styles.prBadge}>🏆 {h.prs.length}</Text>}
                  </View>
                  {!!h.summary && <Text style={styles.muted}>{h.summary}</Text>}
                  {!!h.note && <Text style={styles.execSmall}>Nota: {h.note}</Text>}
                  <View style={styles.rowSmall}>
                    <Small text="Modifica" onPress={()=>editSavedWorkout(h)} />
                    <Small text="Elimina" danger onPress={()=>deleteSavedWorkout(h)} />
                  </View>
                </View>
              ))}
            </Card>
          </View>
        )}

        {tab === 'tools' && (
          <View>
            <Card title="Impostazioni allenamento">
              <SettingToggle label="Timer automatico dopo ogni serie" value={settings.autoRest} onPress={()=>setSettings({...settings,autoRest:!settings.autoRest})} />
              <SettingToggle label="Vibrazione a fine recupero" value={settings.timerHaptics} onPress={()=>setSettings({...settings,timerHaptics:!settings.timerHaptics})} />
              <SettingToggle label="Conferma prima di chiudere la sessione" value={settings.confirmFinish} onPress={()=>setSettings({...settings,confirmFinish:!settings.confirmFinish})} />
              <Field label="Obiettivo allenamenti / settimana" value={String(settings.weeklyGoal)} onChange={(v:string)=>setSettings({...settings,weeklyGoal:Math.max(1,num(v,3))})} />
              <Field label="Recupero predefinito (secondi)" value={String(settings.defaultRestSeconds)} onChange={(v:string)=>setSettings({...settings,defaultRestSeconds:Math.max(0,num(v,90))})} />
            </Card>

            <Card title="Coach / profilo">
              <Field label="Età" value={request.athlete.age} onChange={(v:string)=>setReq('athlete.age', v)} />
              <Field label="Altezza cm" value={request.athlete.heightCm} onChange={(v:string)=>setReq('athlete.heightCm', v)} />
              <Field label="Peso kg" value={request.athlete.weightKg} onChange={(v:string)=>setReq('athlete.weightKg', v)} />
              <Field label="Obiettivo personale" value={request.athlete.goal} onChange={(v:string)=>setReq('athlete.goal', v)} />
              <Field label="Livello" value={request.athlete.level} onChange={(v:string)=>setReq('athlete.level', v)} />
              <Field label="Giorni disponibili" value={request.athlete.availableDaysPerWeek} onChange={(v:string)=>setReq('athlete.availableDaysPerWeek', v)} />
              <Field label="Minuti seduta" value={request.athlete.sessionMinutes} onChange={(v:string)=>setReq('athlete.sessionMinutes', v)} />
              <Field label="Problemi fisici / esercizi da evitare" value={request.athlete.constraints} onChange={(v:string)=>setReq('athlete.constraints', v)} multi />
              <Field label="Preferenze allenamento" value={request.athlete.preferences} onChange={(v:string)=>setReq('athlete.preferences', v)} multi />
              <Field label="Attrezzi disponibili" value={request.gym.availableEquipment} onChange={(v:string)=>setReq('gym.availableEquipment', v)} multi />
              <Field label="Brand / note palestra" value={request.gym.equipmentBrands} onChange={(v:string)=>setReq('gym.equipmentBrands', v)} multi />
              <Btn text="Export richiesta Coach" onPress={exportRequest} />
            </Card>

            <Card title="Calcolatori">
              <Field label="Peso lavoro / totale kg" value={workWeight} onChange={setWorkWeight} />
              <Field label="Bilanciere kg" value={barWeight} onChange={setBarWeight} />
              <Text style={styles.itemTitle}>Warm-up</Text>
              {warmupList().map((x,i)=><Text key={i} style={styles.muted}>• {x}</Text>)}
              <Text style={styles.itemTitle}>Dischi per lato</Text>
              {plateList().map((x,i)=><Text key={i} style={styles.muted}>• {x}</Text>)}
            </Card>

            <Card title="Dati e backup">
              <Text style={styles.hero}>Collega una cartella stabile del telefono, ad esempio Download/GymCoachMarco. L’app mantiene lì un JSON aggiornato automaticamente.</Text>
              <Text style={styles.muted}>{backupDirectoryUri ? '✓ Cartella esterna collegata' : '⚠ Nessuna cartella esterna collegata'}</Text>
              {!!lastExternalBackupAt && <Text style={styles.muted}>Ultimo backup: {new Date(lastExternalBackupAt).toLocaleString()}</Text>}
              <View style={styles.row}>
                <Btn text="Collega cartella dati" onPress={connectDataFolder} />
                <Btn text="Salva backup ora" secondary onPress={()=>writeExternalBackup(false)} />
                <Btn text="Ripristina dalla cartella" secondary onPress={restoreFromDataFolder} />
                <Btn text="Import JSON/Backup" secondary onPress={importJson} />
                <Btn text="Esporta backup manuale" secondary onPress={exportBackup} />
                <Btn text="Esporta storico JSON" secondary onPress={exportHistory} />
                <Btn text="Reset app" danger onPress={()=>Alert.alert('Reset completo?', 'Cancella tutti i dati locali dell’app. Il backup esterno già creato non viene cancellato.', [{text:'Annulla',style:'cancel'},{text:'Reset',style:'destructive',onPress:resetAll}])} />
              </View>
            </Card>
          </View>
        )}
      </ScrollView>

      <View style={styles.nav}>
        <TabBtn label="Home" active={tab==='home'} onPress={()=>setTab('home')} />
        <TabBtn label="Schede" active={tab==='schede'} onPress={()=>setTab('schede')} />
        <TabBtn label="Live" active={tab==='live'} onPress={()=>setTab('live')} />
        <TabBtn label="Cal" active={tab==='calendar'} onPress={()=>setTab('calendar')} />
        <TabBtn label="Progressi" active={tab==='progress'} onPress={()=>setTab('progress')} />
        <TabBtn label="Tool" active={tab==='tools'} onPress={()=>setTab('tools')} />
      </View>
    </SafeAreaView>
  );
}

function Card({title, children}:any) { return <View style={styles.card}><Text style={styles.cardTitle}>{title}</Text>{children}</View>; }
function Btn({text,onPress,secondary,danger}:any) { return <TouchableOpacity onPress={onPress} style={[styles.btn, secondary&&styles.btnSecondary, danger&&styles.btnDanger]}><Text style={[styles.btnText,(secondary||danger)&&styles.btnTextLight]}>{text}</Text></TouchableOpacity>; }
function Small({text,onPress,danger}:any) { return <TouchableOpacity onPress={onPress} style={[styles.small, danger&&styles.smallDanger]}><Text style={styles.smallText}>{text}</Text></TouchableOpacity>; }
function Kpi({label,value}:any) { return <View style={styles.kpi}><Text style={styles.kpiValue}>{value}</Text><Text style={styles.kpiLabel}>{label}</Text></View>; }
function TabBtn({label,active,onPress}:any) { return <TouchableOpacity style={[styles.tab, active&&styles.tabActive]} onPress={onPress}><Text style={[styles.tabText, active&&styles.tabTextActive]}>{label}</Text></TouchableOpacity>; }
function Warn({text}:any) { return <View style={styles.warn}><Text style={styles.warnText}>{text}</Text></View>; }
function Field({label,value,onChange,multi}:any) { return <View style={{marginTop:8}}><Text style={styles.label}>{label}</Text><TextInput style={[styles.input, multi&&styles.multi]} value={txt(value)} onChangeText={onChange} multiline={!!multi} placeholderTextColor="#7f8da8" /></View>; }
function SettingToggle({label,value,onPress}:any) {
  return <TouchableOpacity onPress={onPress} style={styles.settingRow}>
    <Text style={styles.settingLabel}>{label}</Text>
    <View style={[styles.toggle,value&&styles.toggleOn]}><View style={[styles.toggleDot,value&&styles.toggleDotOn]} /></View>
  </TouchableOpacity>;
}
function MetricBox({label,unit,value,placeholder,onChange,onMinus,onPlus,stepLabel}:any) {
  return <View style={styles.metricBox}>
    <Text style={styles.metricLabel}>{label}</Text>
    <View style={styles.metricValueRow}>
      <TouchableOpacity onPress={onMinus} style={styles.metricStep}><Text style={styles.metricStepText}>−</Text></TouchableOpacity>
      <TextInput selectTextOnFocus keyboardType="decimal-pad" style={styles.metricInput} value={txt(value)} placeholder={placeholder||'0'} placeholderTextColor="#64748b" onChangeText={onChange} />
      <TouchableOpacity onPress={onPlus} style={styles.metricStep}><Text style={styles.metricStepText}>+</Text></TouchableOpacity>
    </View>
    <Text style={styles.metricUnit}>{unit}{stepLabel ? ` · ${stepLabel}` : ''}</Text>
  </View>;
}

function SetMetricInputs({tracking,log,onUpdate,onAdjust}:any) {
  const mode=txt(tracking?.mode,'weight_reps');
  return <View style={styles.metricGridLive}>
    {mode==='weight_reps' && <>
      <MetricBox label="PESO" unit="kg" value={log.weightKg ?? log.kg} placeholder="kg" stepLabel="±2,5" onChange={(v:string)=>onUpdate('weightKg',v)} onMinus={()=>onAdjust('weightKg',-2.5)} onPlus={()=>onAdjust('weightKg',2.5)} />
      <MetricBox label="RIPETIZIONI" unit="rip." value={log.reps ?? log.repsDone} placeholder="rip." stepLabel="±1" onChange={(v:string)=>onUpdate('reps',v)} onMinus={()=>onAdjust('reps',-1)} onPlus={()=>onAdjust('reps',1)} />
    </>}
    {mode==='reps' && <MetricBox label="RIPETIZIONI" unit="rip." value={log.reps ?? log.repsDone} placeholder="rip." stepLabel="±1" onChange={(v:string)=>onUpdate('reps',v)} onMinus={()=>onAdjust('reps',-1)} onPlus={()=>onAdjust('reps',1)} />}
    {mode==='duration' && <MetricBox label="TEMPO" unit="secondi" value={log.durationSec} placeholder="sec" stepLabel="±15" onChange={(v:string)=>onUpdate('durationSec',v)} onMinus={()=>onAdjust('durationSec',-15)} onPlus={()=>onAdjust('durationSec',15)} />}
    {mode==='distance_time' && <>
      <MetricBox label="DISTANZA" unit="km" value={log.distanceKm} placeholder="km" stepLabel="±0,1" onChange={(v:string)=>onUpdate('distanceKm',v)} onMinus={()=>onAdjust('distanceKm',-0.1)} onPlus={()=>onAdjust('distanceKm',0.1)} />
      <MetricBox label="TEMPO" unit="secondi" value={log.durationSec} placeholder="sec" stepLabel="±30" onChange={(v:string)=>onUpdate('durationSec',v)} onMinus={()=>onAdjust('durationSec',-30)} onPlus={()=>onAdjust('durationSec',30)} />
    </>}
    {mode==='rounds_time' && <>
      <MetricBox label="ROUND" unit="round" value={log.rounds} placeholder="round" stepLabel="±1" onChange={(v:string)=>onUpdate('rounds',v)} onMinus={()=>onAdjust('rounds',-1)} onPlus={()=>onAdjust('rounds',1)} />
      <MetricBox label="TEMPO" unit="secondi" value={log.durationSec} placeholder="sec" stepLabel="±30" onChange={(v:string)=>onUpdate('durationSec',v)} onMinus={()=>onAdjust('durationSec',-30)} onPlus={()=>onAdjust('durationSec',30)} />
    </>}
  </View>;
}


function ExerciseImage({block,big}:any) {
  const uri = block.localImageUri || block.imageUrl;
  if (uri) return <Image source={{uri}} style={big ? styles.bigImage : styles.exImage} resizeMode="cover" />;
  return <View style={big ? styles.bigPlaceholder : styles.exPlaceholder}><Text style={big ? styles.bigLabel : styles.exLabel}>{block.imageLabel || 'EX'}</Text></View>;
}

function BigExercise({block}:any) {
  return <View><ExerciseImage block={block} big /></View>;
}

function ExerciseCard({block,index,edit,record,onUpdate,onDelete,onDuplicate,onMove,onGallery,onCamera,onCircuitUpdate,onCircuitAdd,onCircuitDelete}:any) {
  return (
    <View style={styles.exerciseCard}>
      <ExerciseImage block={block} />
      <View style={{flex:1}}>
        <Text style={styles.itemTitle}>{block.exerciseName}</Text>
        <Text style={styles.muted}>{block.equipmentName || 'Attrezzo non indicato'}</Text>
        <Text style={styles.muted}>{block.sets} x {block.reps} · {trackingLabel(block)} · {block.restSeconds}s</Text>
        <Text style={styles.muted}>{toArray(block.alternatives).length} alternative collegate</Text>
        <Text style={styles.muted}>Ultimo: {record?.lastWeight || '-'} · Suggerito: {record?.nextSuggestedWeight || block.targetWeight}</Text>
        {!!block.targetMuscles?.length && <View style={styles.chips}>{block.targetMuscles.map((m:string)=><Text key={m} style={styles.chip}>{m}</Text>)}</View>}
        {!!block.execution && <Text style={styles.execSmall}>{block.execution}</Text>}
        {edit && (
          <View style={styles.editBox}>
            <Field label="Tipo" value={block.type} onChange={(v:string)=>onUpdate(index,'type',v)} />
            <Field label="Nome" value={block.exerciseName} onChange={(v:string)=>onUpdate(index,'exerciseName',v)} />
            <Field label="Attrezzo" value={block.equipmentName} onChange={(v:string)=>onUpdate(index,'equipmentName',v)} />
            <Field label="Brand" value={block.brand} onChange={(v:string)=>onUpdate(index,'brand',v)} />
            <Field label="Linea / zona palestra" value={block.line} onChange={(v:string)=>onUpdate(index,'line',v)} />
            <Field label="Serie" value={String(block.sets)} onChange={(v:string)=>onUpdate(index,'sets',v)} />
            <Field label="Reps / durata / round" value={block.reps} onChange={(v:string)=>onUpdate(index,'reps',v)} />
            <Field label="Tracking (weight_reps / reps / duration / distance_time / rounds_time)" value={block.tracking?.mode || 'weight_reps'} onChange={(v:string)=>onUpdate(index,'trackingMode',v)} />
            <Field label="Peso target" value={block.targetWeight} onChange={(v:string)=>onUpdate(index,'targetWeight',v)} />
            <Field label="Recupero sec" value={String(block.restSeconds)} onChange={(v:string)=>onUpdate(index,'restSeconds',v)} />
            <Field label="Muscoli" value={toArray(block.targetMuscles).join(', ')} onChange={(v:string)=>onUpdate(index,'targetMuscles',v)} />
            <Field label="Istruzioni esecuzione" value={block.execution} onChange={(v:string)=>onUpdate(index,'execution',v)} multi />
            <Field label="Note" value={block.notes} onChange={(v:string)=>onUpdate(index,'notes',v)} multi />
            <Field label="Gruppo superset" value={block.supersetGroup} onChange={(v:string)=>onUpdate(index,'supersetGroup',v)} />
            <Field label="URL immagine" value={block.imageUrl} onChange={(v:string)=>onUpdate(index,'imageUrl',v)} />

            <Text style={styles.itemTitle}>Circuito / blocco interno</Text>
            {toArray(block.circuit).map((c:any, ci:number)=>(
              <View key={ci} style={styles.circuitEdit}>
                <Field label="Esercizio circuito" value={c.exerciseName} onChange={(v:string)=>onCircuitUpdate(index, ci, 'exerciseName', v)} />
                <Field label="Reps / durata" value={c.reps} onChange={(v:string)=>onCircuitUpdate(index, ci, 'reps', v)} />
                <Small text="Elimina riga circuito" danger onPress={()=>onCircuitDelete(index, ci)} />
              </View>
            ))}
            <View style={styles.rowSmall}>
              <Small text="Aggiungi circuito" onPress={()=>onCircuitAdd(index)} />
              <Small text="↑" onPress={()=>onMove(index, -1)} />
              <Small text="↓" onPress={()=>onMove(index, 1)} />
              <Small text="Duplica" onPress={()=>onDuplicate(index)} />
              <Small text="Galleria" onPress={onGallery} />
              <Small text="Camera" onPress={onCamera} />
              <Small text="Elimina" danger onPress={()=>onDelete(index)} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function VolumeBars({history}:any) {
  const values = toArray(history).filter((h:any)=>h.log).slice(0,8).reverse().map((h:any)=>toArray(h.log).reduce((sum:number,x:any)=>sum+setWeightValue(x)*setRepsValue(x),0));
  const max = Math.max(1, ...values);
  if (!values.length) return <Text style={styles.muted}>Nessun dato volume.</Text>;
  return <View style={{marginTop:10}}>{values.map((v:number,i:number)=><View key={i} style={styles.barRow}><View style={[styles.bar,{width:`${Math.max(4, v/max*100)}%`}]} /><Text style={styles.barText}>{Math.round(v)}</Text></View>)}</View>;
}

const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:'#07101e'},
  header:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingTop:12,paddingBottom:12,borderBottomWidth:1,borderBottomColor:'#23314f'},
  logo:{width:54,height:54,borderRadius:18,backgroundColor:'#5eead4',alignItems:'center',justifyContent:'center'},
  logoText:{fontSize:22,fontWeight:'900',color:'#03141c'},
  title:{fontSize:23,fontWeight:'900',color:'#f8fbff'},
  sub:{fontSize:12,color:'#9ca9c2',marginTop:2},
  content:{padding:14,paddingBottom:110},
  card:{backgroundColor:'#101827',borderWidth:1,borderColor:'#2d3a58',borderRadius:22,padding:16,marginBottom:12},
  cardTitle:{fontSize:22,fontWeight:'900',color:'#f8fbff',marginBottom:10},
  hero:{fontSize:15,lineHeight:22,color:'#cbd5e1'},
  muted:{fontSize:13,lineHeight:19,color:'#9ca9c2',marginTop:3},
  label:{fontSize:12,color:'#cbd5e1',fontWeight:'800',marginBottom:4},
  row:{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:10},
  rowSmall:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8},
  btn:{backgroundColor:'#5eead4',borderRadius:16,padding:13,minWidth:'47%',alignItems:'center'},
  btnSecondary:{backgroundColor:'#1d2b48',borderWidth:1,borderColor:'#2d3a58'},
  btnDanger:{backgroundColor:'#641522',borderWidth:1,borderColor:'#8b1d2c'},
  btnText:{fontWeight:'900',color:'#03141c'},
  btnTextLight:{color:'#f8fbff'},
  small:{backgroundColor:'#1d2b48',borderWidth:1,borderColor:'#2d3a58',borderRadius:12,paddingHorizontal:10,paddingVertical:7},
  smallDanger:{backgroundColor:'#641522',borderColor:'#8b1d2c'},
  smallText:{fontSize:12,fontWeight:'800',color:'#f8fbff'},
  kpis:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12},
  kpi:{width:'31%',backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:12},
  kpiValue:{fontSize:22,fontWeight:'900',color:'#f8fbff'},
  kpiLabel:{fontSize:11,color:'#9ca9c2'},
  listItem:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:12,marginBottom:8},
  active:{borderColor:'#5eead4',borderWidth:2},
  itemTitle:{fontSize:16,fontWeight:'900',color:'#f8fbff'},
  sectionSub:{fontSize:14,fontWeight:'800',color:'#dbeafe',marginVertical:10},
  pill:{backgroundColor:'#1d2b48',borderWidth:1,borderColor:'#2d3a58',borderRadius:999,paddingHorizontal:14,paddingVertical:9,marginRight:8},
  pillActive:{backgroundColor:'#5eead4'},
  pillText:{color:'#dbeafe',fontWeight:'800'},
  pillTextActive:{color:'#03141c'},
  exerciseCard:{flexDirection:'row',gap:12,backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:20,padding:12,marginBottom:10},
  exPlaceholder:{width:64,height:64,borderRadius:18,backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58',alignItems:'center',justifyContent:'center'},
  exImage:{width:64,height:64,borderRadius:18,backgroundColor:'#17233a'},
  exLabel:{fontSize:18,fontWeight:'900',color:'#5eead4'},
  chips:{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:6},
  chip:{fontSize:10,color:'#dbeafe',backgroundColor:'#21304d',paddingVertical:3,paddingHorizontal:7,borderRadius:999},
  execSmall:{fontSize:12,lineHeight:17,color:'#cbd5e1',marginTop:7},
  editBox:{borderTopWidth:1,borderTopColor:'#2d3a58',marginTop:10,paddingTop:8},editPanel:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:12,marginTop:10,marginBottom:10},circuitEdit:{backgroundColor:'#111b2f',borderWidth:1,borderColor:'#2d3a58',borderRadius:14,padding:10,marginTop:8},
  input:{borderWidth:1,borderColor:'#2d3a58',borderRadius:14,padding:10,color:'#f8fbff',backgroundColor:'#0b1222'},
  multi:{minHeight:80,textAlignVertical:'top'},
  bigPlaceholder:{height:230,borderRadius:24,backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58',alignItems:'center',justifyContent:'center',marginBottom:12},
  bigImage:{height:230,width:'100%',borderRadius:24,backgroundColor:'#17233a',marginBottom:12},
  bigLabel:{fontSize:60,fontWeight:'900',color:'#5eead4'},
  liveTitle:{fontSize:23,fontWeight:'900',color:'#f8fbff'},
  exec:{fontSize:14,lineHeight:20,color:'#dbeafe',marginVertical:8},
  circuit:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:14,padding:10,marginVertical:8},
  setBox:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:10,marginTop:10,gap:8},
  timer:{fontSize:58,fontWeight:'900',color:'#5eead4',textAlign:'center',marginVertical:12},
  targetBox:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:14,padding:10,marginTop:8,marginBottom:6},
  targetText:{fontSize:13,lineHeight:19,color:'#dbeafe',fontWeight:'800'},
  calendarRow:{borderTopWidth:1,borderTopColor:'#2d3a58',paddingTop:8,marginTop:8},
  warn:{backgroundColor:'#3b2412',borderWidth:1,borderColor:'#9a5b12',borderRadius:14,padding:10,marginVertical:10},
  warnText:{color:'#fed7aa',fontSize:13,lineHeight:18},
  barRow:{height:28,backgroundColor:'#0b1222',borderRadius:10,overflow:'hidden',marginBottom:8,borderWidth:1,borderColor:'#2d3a58'},
  bar:{height:'100%',backgroundColor:'#5eead4'},
  barText:{position:'absolute',right:8,top:5,color:'#f8fbff',fontSize:12,fontWeight:'800'},
  exerciseJump:{backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58',borderRadius:12,paddingHorizontal:10,paddingVertical:8,marginRight:7,maxWidth:190},
  exerciseJumpActive:{backgroundColor:'#5eead4',borderColor:'#5eead4'},
  exerciseJumpText:{fontSize:11,color:'#dbeafe',fontWeight:'800'},
  exerciseJumpTextActive:{color:'#03141c'},
  livePicker:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:12,marginTop:10,marginBottom:10},
  altExercise:{backgroundColor:'#111b2f',borderWidth:1,borderColor:'#2d3a58',borderRadius:14,padding:10,marginTop:8},
  homeMain:{fontSize:28,fontWeight:'900',color:'#f8fbff',marginBottom:2},
  homeProgress:{fontSize:14,fontWeight:'800',color:'#5eead4',marginTop:8},
  liveSummary:{flexDirection:'row',justifyContent:'space-between',backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:12,marginBottom:10},
  liveSummaryBig:{fontSize:18,fontWeight:'900',color:'#f8fbff',textAlign:'center'},
  liveSummaryLabel:{fontSize:10,color:'#9ca9c2',textAlign:'center',marginTop:2},
  setRow:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:16,padding:10,marginTop:8},
  setRowDone:{borderColor:'#5eead4',backgroundColor:'#0d2230'},
  setTopLine:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  setTypePill:{backgroundColor:'#1d2b48',borderRadius:999,paddingHorizontal:9,paddingVertical:5},
  setTypeText:{fontSize:10,fontWeight:'900',color:'#dbeafe'},
  setNumber:{fontSize:13,fontWeight:'900',color:'#f8fbff'},
  previousMini:{fontSize:11,color:'#9ca9c2',marginLeft:'auto'},
  compactInputs:{flexDirection:'row',alignItems:'flex-end',gap:7},
  compactField:{flex:1},
  compactLabel:{fontSize:9,fontWeight:'900',color:'#9ca9c2',marginBottom:3},
  compactInput:{borderWidth:1,borderColor:'#2d3a58',borderRadius:11,paddingHorizontal:8,paddingVertical:10,color:'#f8fbff',backgroundColor:'#111b2f',fontSize:16,fontWeight:'900',textAlign:'center'},
  checkSet:{width:48,height:48,borderRadius:14,backgroundColor:'#1d2b48',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#2d3a58'},
  checkSetDone:{backgroundColor:'#5eead4',borderColor:'#5eead4'},
  checkSetText:{fontSize:24,fontWeight:'900',color:'#03141c'},
  noteInline:{marginTop:8,borderTopWidth:1,borderTopColor:'#23314f',paddingTop:8,color:'#cbd5e1',fontSize:12},
  finishReview:{backgroundColor:'#0b1222',borderWidth:2,borderColor:'#5eead4',borderRadius:22,padding:14,marginTop:14},
  goalRow:{flexDirection:'row',justifyContent:'space-between',gap:12,alignItems:'center'},
  goalBig:{fontSize:28,fontWeight:'900',color:'#f8fbff'},
  goalTrack:{height:10,borderRadius:999,backgroundColor:'#1d2b48',overflow:'hidden',marginTop:12},
  goalFill:{height:'100%',backgroundColor:'#5eead4'},
  prText:{color:'#facc15',fontWeight:'900',marginTop:6},
  prBadge:{backgroundColor:'#3b2d08',color:'#fde68a',fontWeight:'900',paddingHorizontal:8,paddingVertical:5,borderRadius:999,alignSelf:'flex-start'},
  libraryRow:{flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#23314f',paddingVertical:10},
  historyPanel:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:16,padding:10,marginTop:10},
  historyLine:{flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#23314f',paddingVertical:9},
  exerciseNote:{backgroundColor:'#182237',borderRadius:12,padding:9,color:'#dbeafe',fontSize:12,marginVertical:7},
  recordRow:{flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderBottomColor:'#23314f',paddingVertical:10},
  bodyLatest:{backgroundColor:'#0b1222',borderRadius:14,padding:10,marginBottom:8},
  metricGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  metricField:{width:'48%'},
  photoCard:{width:150,marginRight:10,backgroundColor:'#0b1222',borderRadius:16,padding:8,borderWidth:1,borderColor:'#2d3a58'},
  progressPhoto:{width:132,height:180,borderRadius:12,backgroundColor:'#17233a'},
  photoDate:{fontSize:11,color:'#cbd5e1',marginVertical:6,textAlign:'center'},
  historyTitleRow:{flexDirection:'row',gap:8,alignItems:'flex-start'},
  settingRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:12,borderBottomWidth:1,borderBottomColor:'#23314f'},
  settingLabel:{flex:1,fontSize:14,fontWeight:'800',color:'#e5edf9',paddingRight:12},
  toggle:{width:48,height:28,borderRadius:999,backgroundColor:'#23314f',padding:3},
  toggleOn:{backgroundColor:'#5eead4'},
  toggleDot:{width:22,height:22,borderRadius:11,backgroundColor:'#94a3b8'},
  toggleDotOn:{backgroundColor:'#03141c',marginLeft:20},
  supersetTag:{alignSelf:'flex-start',backgroundColor:'#312e81',color:'#e0e7ff',fontWeight:'900',fontSize:11,paddingHorizontal:8,paddingVertical:5,borderRadius:999,marginTop:6},
  reportGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
  muscleRow:{flexDirection:'row',alignItems:'center',gap:8,marginVertical:6},
  muscleName:{width:80,fontSize:11,color:'#dbeafe',fontWeight:'800'},
  muscleTrack:{flex:1,height:10,borderRadius:999,backgroundColor:'#1d2b48',overflow:'hidden'},
  muscleFill:{height:'100%',backgroundColor:'#5eead4'},
  muscleCount:{width:24,textAlign:'right',color:'#f8fbff',fontWeight:'900'},
  metricModeBadge:{alignSelf:'flex-start',backgroundColor:'#123044',color:'#5eead4',fontSize:11,fontWeight:'900',paddingHorizontal:8,paddingVertical:5,borderRadius:999,marginBottom:6},
  plannedAlternatives:{backgroundColor:'#0c1a2b',borderRadius:14,padding:9,marginTop:8,marginBottom:8},
  plannedAlt:{flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:1,borderBottomColor:'#23314f',paddingVertical:10},
  altReason:{fontSize:11,color:'#cbd5e1',marginTop:3,lineHeight:15},
  altChoose:{color:'#5eead4',fontWeight:'900'},
  metricGridLive:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:4},
  metricBox:{width:'48%',backgroundColor:'#111b2f',borderRadius:14,padding:8,borderWidth:1,borderColor:'#2d3a58'},
  metricLabel:{fontSize:10,fontWeight:'900',color:'#cbd5e1',marginBottom:6},
  metricValueRow:{flexDirection:'row',alignItems:'center',gap:5},
  metricStep:{width:34,height:42,borderRadius:10,backgroundColor:'#1d2b48',alignItems:'center',justifyContent:'center'},
  metricStepText:{fontSize:20,fontWeight:'900',color:'#f8fbff'},
  metricInput:{flex:1,minWidth:52,height:42,borderRadius:10,backgroundColor:'#07101e',color:'#f8fbff',fontSize:18,fontWeight:'900',textAlign:'center',borderWidth:1,borderColor:'#334155'},
  metricUnit:{fontSize:9,color:'#94a3b8',textAlign:'center',marginTop:5},
  setBottomRow:{flexDirection:'row',alignItems:'flex-end',gap:10,marginTop:9},
  rpeRow:{flexDirection:'row',alignItems:'center',gap:5},
  rpeInput:{width:54,height:38,borderRadius:10,backgroundColor:'#111b2f',color:'#f8fbff',fontWeight:'900',fontSize:16,textAlign:'center',borderWidth:1,borderColor:'#2d3a58'},
  nav:{backgroundColor:'#07101e',borderTopWidth:1,borderTopColor:'#23314f',paddingTop:8,paddingBottom:64,paddingHorizontal:6,flexDirection:'row',minHeight:116},
  tab:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:12,borderRadius:14,minHeight:46},
  tabActive:{backgroundColor:'#5eead4'},
  tabText:{fontSize:10,color:'#9ca9c2',fontWeight:'900'},
  tabTextActive:{color:'#03141c'}
});
