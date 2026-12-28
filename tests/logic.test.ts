import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fillFromHints, cleanNumber, extractTextAlternatives, nextWorkoutFor, stripUrls,
  normalizeBundle, computeRecord, rebuildRecords, defaultLogFor, repRange, localDateKey, mondayKey,
  logVolume, plateList, parseDurationTarget, inferTracking
} from '../src/logic.ts';

const set = (w:number, r:number, extra:any = {}) => ({weightKg:w, reps:r, done:true, setType:'work', ...extra});

test('repRange legge range e numeri', () => {
  assert.deepEqual(repRange('8-10'), {low:8, high:10});
  assert.deepEqual(repRange('12'), {low:12, high:12});
  assert.deepEqual(repRange('10 per lato'), {low:10, high:10});
  assert.equal(repRange('30-45 sec'), null);
});

test('date in ora locale e lunedì della settimana', () => {
  assert.equal(localDateKey(new Date(2026, 11, 5, 23, 30)), '2026-12-05');
  assert.equal(mondayKey(new Date(2026, 11, 6, 10)), '2026-11-30'); // domenica → lunedì precedente
  assert.equal(mondayKey(new Date(2026, 11, 7, 0, 30)), '2026-12-07');
});

test('il volume esclude il riscaldamento e le serie non fatte', () => {
  assert.equal(logVolume([set(20,10,{setType:'warmup'}), set(50,10), {weightKg:50, reps:10, done:false}]), 500);
});

test('record: best di sempre, non solo della sessione', () => {
  const first = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(60,8), set(60,8)]}, null);
  assert.equal(first.bestWeight, 60);
  assert.equal(first.prs.weight, false, 'la prima sessione non è un PR');
  const lighter = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(50,10)]}, first);
  assert.equal(lighter.bestWeight, 60);
  assert.equal(lighter.lastWeight, 50);
  const heavier = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(65,8)]}, lighter);
  assert.equal(heavier.prs.weight, true);
});

test('doppia progressione: aumenta solo al top del range', () => {
  const mid = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(40,10), set(40,9)]});
  assert.equal(mid.nextSuggestedWeight, '40');
  const top = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(40,10), set(40,10)]});
  assert.equal(top.nextSuggestedWeight, '41');
  const fail = computeRecord({tracking:{mode:'weight_reps'}, reps:'8-10', log:[set(40,6,{setType:'failure'})]});
  assert.equal(fail.nextSuggestedWeight, '38');
});

test('rebuildRecords ricostruisce in ordine cronologico', () => {
  const history = [
    {kind:'exercise', exerciseId:'a', date:'2026-12-03T10:00:00', targetReps:'8-10', log:[{...set(70,8), trackingMode:'weight_reps'}]},
    {kind:'workout', id:'w1', date:'2026-12-03T10:00:00'},
    {kind:'exercise', exerciseId:'a', date:'2026-12-01T10:00:00', targetReps:'8-10', log:[{...set(60,8), trackingMode:'weight_reps'}]}
  ];
  const r = rebuildRecords(history);
  assert.equal(r.a.bestWeight, 70);
  assert.equal(r.a.lastWeight, 70);
  assert.equal(r.a.sessions, 2);
  assert.equal(r.a.prs.weight, true);
});

test('serie nuove: campi vuoti, suggerimenti solo come hint', () => {
  const log = defaultLogFor({id:'x', sets:3, reps:'8-12', targetWeight:'40 kg', tracking:{mode:'weight_reps'}}, {});
  assert.equal(log.length, 3);
  assert.equal(log[0].weightKg, '');
  assert.equal(log[0].reps, '');
  assert.equal(log[0].hintWeight, '40');
  assert.equal(log[0].hintReps, '8');
  const done = fillFromHints({...log[0], reps:'10'});
  assert.equal(done.weightKg, '40');
  assert.equal(done.reps, '10', 'il valore scritto vince sul suggerimento');
});

test('normalizeBundle accetta v4 e rende univoci gli id duplicati', () => {
  const b = normalizeBundle({schema:'ai_gym_coach_bundle_v4', programs:[{title:'A', days:[{name:'G1', blocks:[{id:'x', exerciseName:'Panca'}, {id:'x', exerciseName:'Panca 2'}]}]}]});
  const ids = b.programs[0].days[0].blocks.map((x:any)=>x.id);
  assert.equal(new Set(ids).size, 2);
  assert.throws(() => normalizeBundle({schema:'altro'}));
});

test('tracking dedotto e durate', () => {
  assert.equal(inferTracking({reps:'30-45 sec'}).mode, 'duration');
  assert.equal(inferTracking({equipmentName:'Tapis roulant'}).mode, 'distance_time');
  assert.equal(parseDurationTarget('20 min'), 1200);
});

test('calcolo dischi', () => {
  assert.deepEqual(plateList(100, 20), ['1 × 25 kg', '1 × 15 kg']);
});

import { parseDurationInput, migrateState, mergeHistory } from '../src/logic.ts';

test('durata minuti:secondi', () => {
  assert.equal(parseDurationInput('1:30'), 90);
  assert.equal(parseDurationInput("2'05"), 125);
  assert.equal(parseDurationInput('90'), 90);
  assert.equal(parseDurationInput('2 min'), 120);
});

test('migrazione: i dati vecchi non si perdono', () => {
  const legacy = {
    bundle: {schema:'ai_gym_coach_bundle_v3', programs:[{title:'Vecchia', days:[{name:'G1', blocks:[{id:'cp', exerciseName:'Chest'}]}]}]},
    history: [
      {id:'w1', date:'2026-10-01T10:00:00', dayName:'G1', exercises:[{id:'cp', exerciseName:'Chest', tracking:{mode:'weight_reps'}, reps:'8-10', log:[{weightKg:40, reps:10, done:true}]}]}
    ],
    unknownField: 'resta'
  };
  const m = migrateState(legacy);
  assert.equal(m.dataVersion, DATA_VERSION);
  assert.equal(m.unknownField, 'resta');
  assert.equal(m.bundle.programs[0].title, 'Vecchia');
  assert.equal(m.history.filter((h:any)=>h.kind==='workout').length, 1);
  assert.equal(m.history.filter((h:any)=>h.kind==='exercise').length, 1, 'voce esercizio ricreata');
  assert.equal(migrateState(m).history.length, m.history.length, 'migrazione idempotente');
});

test('merge storico senza duplicati', () => {
  const a = [{id:'1', date:'2026-01-01'}];
  const b = [{id:'1', date:'2026-01-01'}, {id:'2', date:'2026-02-01'}];
  assert.deepEqual(mergeHistory(a, b).map((x:any)=>x.id), ['2','1']);
});

import { readFileSync } from 'node:fs';
test('il template schemas/ v4 si importa con alternative e tracking', () => {
  const tpl = JSON.parse(readFileSync(new URL('../schemas/ai_gym_coach_bundle_v4_template.json', import.meta.url), 'utf8'));
  const b = normalizeBundle(tpl);
  const ex = b.programs[0].days[0].blocks[0];
  assert.equal(ex.tracking.mode, 'weight_reps');
  assert.ok(ex.alternatives.length >= 3);
  assert.equal(ex.alternatives[2].tracking.mode, 'reps');
});

test('pulizia campi: niente testo nei numeri', () => {
  assert.equal(cleanNumber('51 kg'), '51');
  assert.equal(cleanNumber('12-15'), '');
  assert.equal(cleanNumber('da impostare'), '');
  assert.equal(cleanNumber('47,5'), '47.5');
});

test('migrazione v12 ripulisce l’allenamento in corso', () => {
  const m = migrateState({activeWorkout:{blocks:[{log:[{weightKg:'51 kg', reps:'12-15', done:false}, {weightKg:50, reps:15, done:true}]}]}});
  assert.equal(m.dataVersion, DATA_VERSION);
  assert.equal(m.activeWorkout.blocks[0].log[0].weightKg, '51');
  assert.equal(m.activeWorkout.blocks[0].log[0].reps, '');
  assert.equal(m.activeWorkout.blocks[0].log[1].reps, 15, 'le serie già fatte non si toccano');
});

test('alternative scritte nel testo della scheda vengono riconosciute', () => {
  const alts = extractTextAlternatives('RIR 2. Sostituzione se occupato: Croci ai cavi con carico leggero. Fonte foto: x');
  assert.deepEqual(alts.map((a:any)=>a.exerciseName), ['Croci ai cavi con carico leggero']);
  const b = normalizeBundle({programs:[{days:[{blocks:[{exerciseName:'Pectoral', execution:'Alternativa: Push-up oppure Chest press', alternatives:[]}]}]}]});
  assert.equal(b.programs[0].days[0].blocks[0].alternatives.length, 2);
  const s2 = normalizeBundle({programs:[{days:[{blocks:[{exerciseName:'Lat', alternatives:['Pulley', 'Trazioni assistite', 'Rematore']}]}]}]});
  assert.equal(s2.programs[0].days[0].blocks[0].alternatives[2].exerciseName, 'Rematore');
});

test('link video separati dal testo', () => {
  const b = normalizeBundle({programs:[{days:[{blocks:[{exerciseName:'X', execution:'Spingi. Guida video (ricerca): https://www.youtube.com/results?search_query=x'}]}]}]});
  assert.ok(b.programs[0].days[0].blocks[0].videoUrl.startsWith('https://www.youtube.com'));
  assert.equal(stripUrls('Spingi. Guida video (ricerca): https://youtu.be/x'), 'Spingi.');
});

test('prossimo allenamento = giorno dopo l’ultimo fatto', () => {
  const bundle = {programs:[{title:'A', days:[{name:'G1'},{name:'G2'},{name:'G3'}]}]};
  assert.equal(nextWorkoutFor(bundle, [{kind:'workout', date:'2026-12-01', programTitle:'A', dayName:'G1'}, {kind:'workout', date:'2026-12-03', programTitle:'A', dayName:'G2'}]).dayIndex, 2);
  assert.equal(nextWorkoutFor(bundle, [{kind:'workout', date:'2026-12-03', programTitle:'A', dayName:'G3'}]).dayIndex, 0);
  assert.equal(nextWorkoutFor(bundle, []).dayIndex, 0);
});

import { catalogImageFor } from '../src/equipment.ts';
test('scheda IperGym: importabile, 3+ alternative ovunque, foto ufficiali solo Technogym', () => {
  const raw = JSON.parse(readFileSync(new URL('../schede/IperGym_rotazione_5_giorni.json', import.meta.url), 'utf8'));
  const b = normalizeBundle(raw);
  const days = b.programs[0].days;
  assert.equal(days.length, 5);
  const blocks = days.flatMap((d:any)=>d.blocks);
  assert.equal(new Set(blocks.map((x:any)=>x.id)).size, blocks.length, 'id univoci');
  for (const x of blocks) {
    assert.ok(x.alternatives.length >= 3, `${x.exerciseName}: alternative`);
    assert.ok(['weight_reps','reps','duration','distance_time','rounds_time'].includes(x.tracking.mode));
    assert.ok(x.targetWeight === '' || /^\d+(\.\d+)?$/.test(x.targetWeight), `${x.exerciseName}: peso numerico`);
    assert.ok(x.execution && x.breathing && x.commonMistakes && x.progression, `${x.exerciseName}: scheda tecnica`);
    if (/technogym/i.test(x.brand)) assert.ok(x.imageUrl.startsWith('https://webapi-prod.technogym.com/'), `${x.exerciseName}: foto`);
  }
  assert.ok(!blocks.some((x:any)=>/kickback/i.test(x.exerciseName)), 'niente glute kickback');
});

test('catalogo foto: mai la foto di una macchina di un altro marchio', () => {
  assert.ok(catalogImageFor({equipmentName:'Technogym Selection Leg Press'}).includes('leg_press'));
  assert.equal(catalogImageFor({equipmentName:'Panatta Horizontal Leg Press'}), '');
  assert.equal(catalogImageFor({equipmentName:'Manubri + panca', exerciseName:'Chest press manubri'}), '');
});

import { demoIdFor } from '../src/demos.ts';
test('ogni esercizio della scheda ha una foto ufficiale o una dimostrazione', () => {
  const b = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/IperGym_rotazione_5_giorni.json', import.meta.url), 'utf8')));
  for (const d of b.programs[0].days) for (const x of d.blocks) {
    assert.ok(x.imageUrl || catalogImageFor(x) || demoIdFor(x), `${x.exerciseName}: nessuna immagine`);
    assert.ok(demoIdFor(x), `${x.exerciseName}: nessuna dimostrazione`);
  }
});

import { PATTERNS, frame, patternFor } from '../src/figure.ts';
test('omino animato: ogni schema produce coordinate valide', () => {
  for (const k of Object.keys(PATTERNS)) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const json = JSON.stringify(frame(k, t));
    assert.ok(!json.includes('null') && !json.includes('NaN'), `${k} @${t}`);
  }
});
test('omino animato: ogni esercizio e alternativa della scheda ha uno schema specifico', () => {
  const b = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/IperGym_rotazione_5_giorni.json', import.meta.url), 'utf8')));
  for (const d of b.programs[0].days) for (const x of d.blocks) for (const e of [x, ...x.alternatives]) {
    assert.notEqual(patternFor(e), 'generic', `${e.exerciseName}`);
  }
  assert.equal(patternFor({exerciseName:'Leg Press'}), 'leg_press');
  assert.equal(patternFor({exerciseName:'Calf su Leg Press'}), 'calf_press');
  assert.equal(patternFor({exerciseName:'Panca inclinata manubri'}), 'incline_press');
  assert.equal(patternFor({exerciseName:'Croci ai cavi'}), 'fly');
});

import { supersetStep } from '../src/logic.ts';
test('superset guidati: alterna A/B e recupera a fine giro', () => {
  const mk = (g:string, done:boolean[]) => ({supersetGroup:g, log:done.map(d=>({done:d}))});
  // A serie 1 fatta → vai a B senza recupero
  let blocks = [mk('', [true]), mk('A', [true,false,false]), mk('A', [false,false,false])];
  assert.deepEqual(supersetStep(blocks, 1), {group:'A', next:2, rest:false});
  // B serie 1 fatta → fine giro: recupero e torna ad A
  blocks = [mk('', [true]), mk('A', [true,false,false]), mk('A', [true,false,false])];
  assert.deepEqual(supersetStep(blocks, 2), {group:'A', next:1, rest:true});
  // tutto fatto → null
  blocks = [mk('A', [true]), mk('A', [true])];
  assert.equal(supersetStep(blocks, 1), null);
  assert.equal(supersetStep([mk('', [true])], 0), null);
});

import { weeklyReport } from '../src/logic.ts';
import { recordFor } from '../src/logic.ts';
test('scarico automatico dopo 3 sedute senza progressi, poi si riparte', () => {
  const s = (d:string, w:number, r:number) => ({kind:'exercise', exerciseId:'x', exercise:'Chest', date:d, targetReps:'8-10', trackingMode:'weight_reps', log:[{weightKg:w, reps:r, done:true, setType:'work'}]});
  const h = [s('2026-11-01',60,8), s('2026-11-04',60,7), s('2026-11-07',60,7), s('2026-11-10',60,6)];
  const r = rebuildRecords(h);
  assert.equal(recordFor({id:'x', exerciseName:'Chest', reps:'8-10'}, r).deload, true);
  assert.equal(recordFor({id:'x', exerciseName:'Chest', reps:'8-10'}, r).nextSuggestedWeight, '54');
  // dopo la seduta di scarico non scatta di nuovo
  const r2 = rebuildRecords([...h, s('2026-11-13',54,10)]);
  assert.ok(!recordFor({id:'x', exerciseName:'Chest', reps:'8-10'}, r2).deload);
  // chi progredisce non va in scarico
  const r3 = rebuildRecords([s('2026-11-01',60,8), s('2026-11-04',60,9), s('2026-11-07',62.5,8), s('2026-11-10',62.5,9)]);
  assert.ok(!recordFor({id:'x', exerciseName:'Chest', reps:'8-10'}, r3).deload);
});

test('report settimanale: confronto con la settimana prima', () => {
  const w = (d:string, vol:number) => ({kind:'workout', id:d, date:d, volume:vol, durationMinutes:50, prs:[{exercise:'Leg Press', type:'Peso', value:'120 kg'}]});
  const e = (d:string) => ({kind:'exercise', date:d, muscles:['Petto'], log:[{done:true, setType:'work'},{done:true, setType:'work'}]});
  const h = [w('2026-11-24T18:00:00', 1000), w('2026-11-26T18:00:00', 1000), w('2026-11-18T18:00:00', 1500), e('2026-11-24T18:00:00'), e('2026-11-18T18:00:00')];
  const r = weeklyReport(h, {}, new Date(2026, 10, 25), 3);
  assert.equal(r.weekKey, '2026-11-23');
  assert.equal(r.workouts, 2);
  assert.equal(r.volume, 2000);
  assert.equal(r.volumeDelta, 33);
  assert.equal(r.prs.length, 2);
  assert.deepEqual(r.muscles[0], {muscle:'Petto', sets:2, prev:2});
});

import { isAvailable, itemsFor, catalogMatches, gymSummary, searchCatalog, CATALOG, isOn, GYM_ITEMS } from '../src/gym.ts';
test('inventario palestra: alternative con attrezzi non disponibili vengono riconosciute', () => {
  const gym = {'pn-row':false, 'bench':false};
  assert.equal(isAvailable({exerciseName:'Rematore iso-laterale', equipmentName:'Panatta Row iso-laterale'}, gym), false);
  assert.equal(isAvailable({exerciseName:'Rematore manubrio su panca', equipmentName:'Manubrio + panca'}, gym), false, 'serve la panca');
  assert.equal(isAvailable({exerciseName:'Pulley basso', equipmentName:'Cavo basso'}, gym), true);
  assert.equal(isAvailable({exerciseName:'Esercizio sconosciuto', equipmentName:'Attrezzo strano'}, gym), true, 'non riconosciuto = disponibile');
  assert.deepEqual(catalogMatches({exerciseName:'Leg Press', equipmentName:'Technogym Selection Leg Press'}).map(i=>i.key), ['tg-leg-press']);
  assert.deepEqual(catalogMatches({exerciseName:'Leg Press orizzontale', equipmentName:'Panatta Horizontal Leg Press'}).map(i=>i.key), ['pn-leg-press']);
  assert.deepEqual(itemsFor({exerciseName:'Panca piana', equipmentName:'Bilanciere + panca'}).map(i=>i.key), ['barbell','bench']);
});

test('catalogo attrezzi: chiavi uniche, brand principali, ricerca e riconoscimento', () => {
  const keys = CATALOG.map(i=>i.key);
  assert.equal(new Set(keys).size, keys.length, 'chiavi duplicate');
  assert.ok(CATALOG.length >= 150);
  for (const b of ['Technogym','Panatta','Life Fitness','Hammer Strength','Matrix']) assert.ok(CATALOG.filter(i=>i.brand===b).length >= 10, b);
  assert.ok(searchCatalog('leg press').length >= 8);
  assert.ok(searchCatalog('', 'Panatta', 'Gambe').every(i=>i.brand==='Panatta' && i.category==='Gambe'));
  // la linea restringe: Pure Strength Leg Press non è la Selection
  assert.deepEqual(catalogMatches({exerciseName:'Leg Press', brand:'Technogym', line:'Pure Strength'}).map(i=>i.key), ['tg-pure-leg-press']);
  assert.deepEqual(catalogMatches({exerciseName:'Chest Press Machine', equipmentName:'macchina chest press'}), [], 'senza brand non è una macchina di catalogo');
  assert.deepEqual(catalogMatches({exerciseName:'Rematore', equipmentName:'Hammer Strength Iso-Lateral Row'}).map(i=>i.key), ['hs-row']);
});

test('checklist palestra: con macchine spuntate le altre marche non sono disponibili', () => {
  const gym = {'tg-leg-press':true, 'pn-hack':true};
  assert.equal(isAvailable({exerciseName:'Leg Press', equipmentName:'Technogym Selection 900 Leg Press'}, gym), true);
  assert.equal(isAvailable({exerciseName:'Leg Press', equipmentName:'Matrix Ultra Leg Press'}, gym), false);
  assert.equal(isAvailable({exerciseName:'Hack squat', brand:'Panatta', equipmentName:'Hack Squat'}, gym), true);
  assert.equal(isAvailable({exerciseName:'Leg press', equipmentName:'Macchina leg press'}, gym), true, 'generica senza brand: resta disponibile');
  assert.equal(isAvailable({exerciseName:'Leg Press', equipmentName:'Matrix Ultra Leg Press'}, {}), true, 'nessuna spunta: catalogo ignorato');
  const s = gymSummary(gym);
  assert.equal(s.brandMachinesCount, 2);
  assert.deepEqual(s.brandMachines.Gambe, ['Technogym Selection 900 Leg Press', 'Panatta Freeweight HP Hack Squat']);
  assert.match(s.rule, /brandMachines/);
  // attrezzi funzionali meno comuni: fuori dalla richiesta finché non vengono spuntati, ma non bloccano le schede esistenti
  const sled = GYM_ITEMS.find(i=>i.key==='sled');
  assert.equal(isOn(sled, {}), false);
  assert.ok(gymSummary({}).unavailable.includes('Funzionale Slitta'));
  assert.equal(isAvailable({exerciseName:'Spinta slitta', equipmentName:'Slitta'}, {}), true);
  assert.equal(isAvailable({exerciseName:'Spinta slitta', equipmentName:'Slitta'}, {sled:false}), false);
});

test('migrazione v15: le macchine Technogym/Panatta già presenti restano spuntate', () => {
  const m = migrateState({dataVersion:14, settings:{gymEquipment:{'pn-row':false, bench:false}}});
  assert.equal(m.settings.gymEquipment['tg-leg-press'], true);
  assert.equal(m.settings.gymEquipment['pn-row'], false, 'spenta a mano: resta spenta');
  assert.equal(m.settings.gymEquipment.bench, false);
  assert.equal(m.settings.gymEquipment['hs-row'], undefined, 'le nuove marche non vengono spuntate');
  const again = migrateState(m);
  assert.deepEqual(again.settings.gymEquipment, m.settings.gymEquipment);
  assert.equal(migrateState({dataVersion:15, settings:{gymEquipment:{}}}).settings.gymEquipment['tg-leg-press'], undefined);
});

import { DATA_VERSION, programProgress, wodClock, normalizeWod } from '../src/logic.ts';
test('più schede: ognuna ha la sua traccia e la scheda attiva decide il prossimo giorno', () => {
  const bundle = {programs:[{id:'sala', title:'Sala', days:[{name:'A'},{name:'B'}]}, {id:'fx', title:'Funzionale', days:[{name:'F1'},{name:'F2'},{name:'F3'}]}]};
  const h = [
    {kind:'workout', date:'2026-12-01', programId:'sala', programTitle:'Sala', dayName:'A'},
    {kind:'workout', date:'2026-12-02', programId:'fx', programTitle:'Funzionale', dayName:'F1'},
    {kind:'workout', date:'2026-12-03', programId:'fx', programTitle:'Funzionale', dayName:'F2'},
  ];
  assert.deepEqual([programProgress(bundle.programs[0], h).nextDayIndex, programProgress(bundle.programs[0], h).sessions], [1, 1]);
  assert.equal(programProgress(bundle.programs[1], h).nextDayIndex, 2);
  assert.equal(nextWorkoutFor(bundle, h, 'sala').programIndex, 0);
  assert.equal(nextWorkoutFor(bundle, h, 'sala').dayIndex, 1);
  assert.equal(nextWorkoutFor(bundle, h).programIndex, 1, 'senza scelta: l’ultima scheda usata');
  // le vecchie sessioni senza programId vengono collegate dalla migrazione
  const m = migrateState({bundle, history:[{kind:'workout', id:'w', date:'2026-11-01', programTitle:'Funzionale', dayName:'F1', exercises:[]}]});
  assert.equal(m.history.find((x:any)=>x.id==='w').programId, 'fx');
});

test('WOD: formati e timer', () => {
  const amrap = normalizeWod({type:'amrap', wod:{minutes:16}}, 'amrap');
  assert.equal(wodClock(amrap, 60).display, '15:00');
  assert.equal(wodClock(amrap, 16*60).finished, true);
  const emom = normalizeWod({wod:{format:'emom', minutes:20}}, 'circuit');
  const c = wodClock(emom, 125, 4);
  assert.equal(c.interval, 2); assert.equal(c.movement, 2); assert.equal(c.display, '00:55');
  const tab = normalizeWod({type:'tabata'}, 'tabata');
  assert.equal(wodClock(tab, 21, 1).phase, 'rest');
  assert.equal(wodClock(tab, 30, 1).interval, 1);
  assert.equal(normalizeWod({type:'strength'}, 'strength'), null);
});

test('For Time: il record è il tempo più basso', () => {
  const s = (d:string, sec:number) => ({kind:'exercise', exerciseId:'ft', exercise:'21-15-9', type:'for_time', date:d, trackingMode:'rounds_time', log:[{rounds:3, durationSec:sec, done:true, setType:'work'}]});
  const r = rebuildRecords([s('2026-11-01', 600), s('2026-11-05', 540), s('2026-11-09', 580)]);
  assert.equal(r.ft.bestDurationSec, 540);
  const r2 = rebuildRecords([s('2026-11-01', 600), s('2026-11-05', 540)]);
  assert.equal(r2.ft.prs.duration, true);
});

test('scheda Funzionale: WOD validi, alternative per blocchi e movimenti, omino per ogni movimento', () => {
  const b = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/Funzionale_CrossFit_4_giorni.json', import.meta.url), 'utf8')));
  const p = b.programs[0];
  assert.equal(p.days.length, 4);
  const blocks = p.days.flatMap((d:any)=>d.blocks);
  assert.equal(new Set(blocks.map((x:any)=>x.id)).size, blocks.length);
  const formats = new Set(blocks.filter((x:any)=>x.wod).map((x:any)=>x.wod.format));
  for (const f of ['amrap','emom','for_time','tabata','rounds']) assert.ok(formats.has(f), `manca ${f}`);
  for (const x of blocks) {
    assert.ok(x.alternatives.length >= 3, `${x.exerciseName}: alternative`);
    if (x.wod) {
      assert.ok(x.circuit.length >= 1, `${x.exerciseName}: movimenti`);
      for (const a of x.alternatives) assert.ok(a.wod && a.circuit.length, `${x.exerciseName} → ${a.exerciseName}: l’alternativa è un WOD completo`);
      for (const m of x.circuit) {
        assert.ok(m.alternatives.length >= 3, `${m.exerciseName}: alternative movimento`);
        assert.notEqual(patternFor(m), 'generic', `${m.exerciseName}: omino`);
      }
    } else {
      assert.notEqual(patternFor(x), 'generic', `${x.exerciseName}: omino`);
    }
  }
  assert.ok(!blocks.some((x:any)=>/box jump|corsa|kipping/i.test(JSON.stringify(x.circuit || []) + x.exerciseName)), 'versione scalata');
});

import { estimateDayMinutes } from '../src/logic.ts';
test('durata stimata dei giorni con WOD', () => {
  const b = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/Funzionale_CrossFit_4_giorni.json', import.meta.url), 'utf8')));
  for (const d of b.programs[0].days) { const m = estimateDayMinutes(d.blocks); assert.ok(m >= 40 && m <= 75, `${d.name}: ${m} min`); }
});

import { programEnv, historyForEnv } from '../src/logic.ts';
test('ambienti Palestra / CrossFit separati', () => {
  const sala = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/IperGym_rotazione_5_giorni.json', import.meta.url), 'utf8'))).programs[0];
  const fx = normalizeBundle(JSON.parse(readFileSync(new URL('../schede/Funzionale_CrossFit_4_giorni.json', import.meta.url), 'utf8'))).programs[0];
  assert.equal(programEnv(sala), 'palestra');
  assert.equal(programEnv(fx), 'crossfit');
  const bundle = {programs:[sala, fx]};
  const h = [
    {kind:'workout', id:'a', date:'2026-12-01', programId:sala.id, programTitle:sala.title, dayName:sala.days[0].name},
    {kind:'exercise', workoutId:'a', date:'2026-12-01', exerciseId:'chest-press', log:[]},
    {kind:'workout', id:'b', date:'2026-12-02', programId:fx.id, programTitle:fx.title, dayName:fx.days[0].name},
    {kind:'exercise', workoutId:'b', date:'2026-12-02', exerciseId:'f1-amrap', log:[]},
    {kind:'workout', id:'c', date:'2026-12-03', programTitle:'Allenamento libero', dayName:'Libero', exercises:[{wod:{format:'amrap'}}]},
  ];
  assert.deepEqual(historyForEnv(h, bundle, 'palestra').map((x:any)=>x.id || x.exerciseId), ['a','chest-press']);
  assert.deepEqual(historyForEnv(h, bundle, 'crossfit').map((x:any)=>x.id || x.exerciseId), ['b','f1-amrap','c']);
  const m = migrateState({bundle, history:h});
  assert.equal(m.history.find((x:any)=>x.id==='b').environment, 'crossfit');
  assert.equal(m.dataVersion, DATA_VERSION);
});

// ---------- v0.18: tempo, cronometro, esercizi saltati, peso suggerito, rotazione ----------
import { nextExerciseIndex, skippedBefore, setWeightHint, suggestedWeightFor, missingWeight, newSetClock, setClockView, pauseSetClock, resumeSetClock, workoutsOfProgram, cleanDuration } from '../src/logic.ts';

test('tempo: basta scrivere i secondi, accetta anche m:ss, m.ss e m,ss', () => {
  assert.equal(parseDurationInput('45'), 45);
  assert.equal(parseDurationInput('1.30'), 90);
  assert.equal(parseDurationInput('1,30'), 90);
  assert.equal(parseDurationInput('00:45'), 45);
  assert.equal(cleanDuration('45'), '00:45');
  assert.equal(cleanDuration('1,30'), '01:30');
});

const blk = (done:boolean[]) => ({log: done.map(d=>({done:d}))});
test('esercizi saltati: finito l’esercizio, "Succ." torna al primo saltato', () => {
  // 0 saltato, 1 saltato, 2 finito → torna a 0
  let b = [blk([false,false]), blk([false]), blk([true,true]), blk([false])];
  assert.deepEqual(skippedBefore(b, 2), [0, 1]);
  assert.equal(nextExerciseIndex(b, 2), 0);
  // finito anche lo 0 → va all'altro saltato (1)
  b = [blk([true,true]), blk([false]), blk([true,true]), blk([false])];
  assert.equal(nextExerciseIndex(b, 0), 1);
  // finito l'1 → nessun saltato prima, va al 3
  b = [blk([true,true]), blk([true]), blk([true,true]), blk([false])];
  assert.equal(nextExerciseIndex(b, 1), 3);
  // salto anche il corrente (non finito) → va avanti, non indietro
  b = [blk([false]), blk([false]), blk([false])];
  assert.equal(nextExerciseIndex(b, 1), 2);
  // ultimo esercizio, finito, con saltati → torna al saltato invece di "Termina"
  b = [blk([false]), blk([true])];
  assert.equal(nextExerciseIndex(b, 1), 0);
  // tutto fatto → -1 (Termina)
  b = [blk([true]), blk([true])];
  assert.equal(nextExerciseIndex(b, 1), -1);
  // esercizio iniziato a metà non è "saltato"
  b = [blk([true,false]), blk([true])];
  assert.deepEqual(skippedBefore(b, 1), []);
});

test('peso suggerito: la prima volta dalla scheda, poi sempre l’ultimo peso usato', () => {
  const block = {id:'lp', sets:3, reps:'8-10', targetWeight:'110', tracking:{mode:'weight_reps'}};
  assert.equal(suggestedWeightFor(block, {}), '110', 'prima volta: kg della scheda');
  assert.equal(defaultLogFor(block, {}, [])[0].hintWeight, '110');
  // dopo una seduta: l'ultimo peso, NON il peso di progressione
  const records = {lp:{lastWeight:120, nextSuggestedWeight:'123', deload:false}};
  assert.equal(suggestedWeightFor(block, records), '120');
  const prev = [set(115,10), set(120,9), set(120,8)];
  const log = defaultLogFor(block, records, prev);
  assert.deepEqual(log.map((x:any)=>x.hintWeight), ['115','120','120'], 'serie per serie come l’ultima volta');
  // più serie di prima: ripete l'ultima
  assert.equal(setWeightHint(block, records, prev, 5), '120');
  // seduta di scarico: vale il peso di scarico
  assert.equal(suggestedWeightFor(block, {lp:{lastWeight:120, nextSuggestedWeight:'108', deload:true}}), '108');
});

test('scheda senza kg di esempio viene segnalata', () => {
  assert.equal(missingWeight({tracking:{mode:'weight_reps'}, targetWeight:''}), true);
  assert.equal(missingWeight({tracking:{mode:'weight_reps'}, targetWeight:'40'}), false);
  assert.equal(missingWeight({tracking:{mode:'duration'}, targetWeight:''}), false);
});

test('cronometro serie: preparazione, conto alla rovescia, pausa', () => {
  const t0 = 1_000_000;
  const c = newSetClock(7, 0, 45, 'Plank', t0);
  assert.equal(setClockView(c, t0 + 1000).phase, 'prep');
  assert.equal(setClockView(c, t0 + 1000).seconds, 2);
  const v = setClockView(c, t0 + 3000 + 15000);
  assert.deepEqual([v.phase, v.seconds, v.elapsed], ['run', 30, 15]);
  // pausa di 10 secondi: il tempo non scorre
  const p = pauseSetClock(c, t0 + 3000 + 15000);
  assert.equal(setClockView(p, t0 + 60000).seconds, 30);
  const r = resumeSetClock(p, t0 + 3000 + 25000);
  assert.equal(setClockView(r, t0 + 3000 + 25000 + 30000).phase, 'done');
  // senza obiettivo conta in avanti
  const free = newSetClock(0, 0, 0, 'X', t0);
  assert.equal(setClockView(free, t0 + 3000 + 12000).seconds, 12);
});

test('rotazione: la scheda reimportata (id nuovo, stesso titolo) propone il giorno dopo l’ultimo fatto', () => {
  const bundle = {programs:[{id:'nuovo-id', title:'IperGym', days:[{name:'1'},{name:'2'},{name:'3'}]}]};
  const h = [{kind:'workout', date:'2026-12-09', programId:'vecchio-id', programTitle:'IperGym', dayName:'2'}];
  assert.equal(workoutsOfProgram(bundle.programs[0], h).length, 1);
  assert.equal(nextWorkoutFor(bundle, h).dayIndex, 2);
  // dopo l'ultimo giorno si ricomincia dal primo
  const h2 = [...h, {kind:'workout', date:'2026-12-10', programId:'nuovo-id', programTitle:'IperGym', dayName:'3'}];
  assert.equal(nextWorkoutFor(bundle, h2).dayIndex, 0);
});

import { parseVoiceCommand, normalizeSpoken, spokenSeconds } from '../src/logic.ts';
test('comandi vocali: navigazione, serie, timer e informazioni', () => {
  const p = (t:string) => parseVoiceCommand(t);
  assert.equal(p('Avanti').type, 'next');
  assert.equal(p('prossimo esercizio').type, 'next');
  assert.equal(p('salta').type, 'skip');
  assert.equal(p('torna indietro').type, 'prev');
  assert.deepEqual(p('fatto'), {type:'done'});
  assert.deepEqual(p('60 chili per 8'), {type:'done', weightKg:60, reps:8});
  assert.deepEqual(p('fatto 22,5 kg per dieci'), {type:'done', weightKg:22.5, reps:10});
  assert.deepEqual(p('fatto 12'), {type:'done', reps:12});
  assert.deepEqual(p('dodici ripetizioni'), {type:'done', reps:12});
  assert.deepEqual(p('avvia timer'), {type:'timerStart'});
  assert.deepEqual(p('recupero 2 minuti'), {type:'timerStart', seconds:120});
  assert.deepEqual(p('timer un minuto e mezzo'), {type:'timerStart', seconds:90});
  assert.deepEqual(p('timer 1 minuto e 15'), {type:'timerStart', seconds:75});
  assert.deepEqual(p('salta recupero'), {type:'timerStop'});
  assert.deepEqual(p('ferma il timer'), {type:'timerStop'});
  assert.deepEqual(p('più 30'), {type:'timerAdd', seconds:30});
  assert.deepEqual(p('meno quindici secondi'), {type:'timerAdd', seconds:-15});
  assert.equal(p('quanto manca?').type, 'timeLeft');
  assert.equal(p('avvia cronometro').type, 'clockStart');
  assert.equal(p('ferma cronometro').type, 'clockStop');
  assert.equal(p('aggiungi una serie').type, 'addSet');
  assert.equal(p('togli l’ultima serie').type, 'removeSet');
  assert.equal(p('che peso metto').type, 'weight');
  assert.equal(p('cosa manca').type, 'remaining');
  assert.equal(p('a che punto sono').type, 'status');
  assert.equal(p('ripeti').type, 'repeat');
  assert.equal(p('silenzio').type, 'silence');
  assert.equal(p('termina allenamento').type, 'finish');
  assert.equal(p('smetti di ascoltare').type, 'stopListening');
  assert.equal(p('quali comandi ci sono').type, 'help');
  assert.equal(p('Tempo!').type, 'unknown', 'la frase "Tempo!" detta dall’app non è un comando');
  assert.equal(normalizeSpoken('Tre serie, ventidue virgola'), '3 serie 22 virgola');
  assert.equal(spokenSeconds('2 minuti e 30'), 150);
});
test('numeri detti a parole', () => {
  assert.equal(normalizeSpoken('ventuno trentotto quarantadue centoventi sessanta'), '21 38 42 120 60');
});

import { historyForAI, shortSet, exerciseEntry } from '../src/logic.ts';
test('storico per AI: riassunto compatto con andamento per esercizio', () => {
  const mk = (id:string, date:string, kg:number, reps:number) => {
    const ex = {id:'cp', exerciseName:'Chest Press', equipmentName:'Technogym Chest Press', tracking:{mode:'weight_reps'}, targetMuscles:['Petto'], reps:'8-10',
      log:[{set:1, setType:'warmup', done:true, weightKg:20, reps:10}, {set:1, setType:'work', done:true, weightKg:kg, reps}, {set:2, setType:'work', done:false, weightKg:kg, reps}]};
    const w = {id, kind:'workout', date, programTitle:'Sala', dayName:'Giorno 1', durationMinutes:50, exercises:[ex], volume:kg*reps};
    return [w, exerciseEntry(w, ex)];
  };
  const h = [...mk('w1', '2026-11-30T10:00:00', 50, 10), ...mk('w2', '2026-12-07T10:00:00', 55, 10)];
  const r = historyForAI(h, {now:'2026-12-12T12:00:00', weeks:4});
  assert.equal(r.schema, 'ai_gym_coach_history_for_ai_v1');
  assert.equal(r.summary.sessions, 2);
  assert.equal(r.exercises.length, 1);
  assert.equal(r.exercises[0].recent[1].sets, '55x10', 'solo serie di lavoro fatte');
  assert.equal(r.exercises[0].e1RMChangePct, 9.9);
  assert.equal(r.recentSessions[0].date, '2026-12-07');
  assert.deepEqual(r.recentSessions[0].exercises, ['Chest Press: 55x10']);
  assert.equal(Object.keys(r.summary.sessionsPerWeek).length, 4);
  assert.equal(historyForAI(h, {now:'2027-06-01', weeks:4}).summary.sessions, 0, 'fuori periodo');
  assert.equal(shortSet({durationSec:'1:30', done:true}, 'duration'), '01:30');
});

import { sessionMinutes, isStaleWorkout, doneSetsCount, haversine, cleanTrack, kmSplits, bestEffort, runSummary, currentPace, formatPace, formatDuration, simplifyRoute, runWorkout, runStats, toGPX, historyForEnv as hfe, workoutEnv as wenv } from '../src/logic.ts';
test('durata sessione: un allenamento dimenticato aperto non dura 20 ore', () => {
  const start = Date.parse('2026-12-12T18:00:00Z');
  assert.equal(sessionMinutes({startedAt:new Date(start).toISOString()}, start + 50*60000), 50);
  assert.equal(sessionMinutes({startedAt:new Date(start).toISOString(), lastActivityAt:start + 40*60000}, start + 21*3600000), 45, 'finisce 5 min dopo l’ultima attività');
  assert.equal(sessionMinutes({startedAt:new Date(start).toISOString(), durationMinutesOverride:30}, start + 99*3600000), 30);
  assert.equal(isStaleWorkout({startedAt:new Date(start).toISOString()}, start + 21*3600000), true);
  assert.equal(isStaleWorkout({startedAt:new Date(start).toISOString()}, start + 30*60000), false);
  assert.equal(isStaleWorkout({startedAt:new Date(start).toISOString(), manualEntry:true}, start + 21*3600000), false);
  assert.equal(doneSetsCount({blocks:[{log:[{done:true},{done:false}]},{log:[{done:true}]}]}), 2);
});

// percorso finto: verso nord a 3 m/s (5:33/km), un punto ogni 2 s
function fakeRun(km:number, speed = 3, pauseAtKm = 0) {
  const pts:any[] = []; const t0 = Date.parse('2026-12-13T08:00:00Z'); const step = speed * 2; let seg = 0; let lat = 45; let mt = 0; let t = t0;
  for (let d = 0; d <= km*1000; d += step) {
    if (pauseAtKm && Math.abs(d - pauseAtKm*1000) < step/2) { seg++; t += 120000; }
    pts.push({t, lat, lon:9, alt:120 + d/100, acc:5, mt, seg});
    lat += step / 111195; t += 2000; mt += 2;
  }
  return pts;
}
test('corsa: distanza, km parziali, migliori prestazioni e passo', () => {
  assert.ok(Math.abs(haversine({lat:45, lon:9}, {lat:45.001, lon:9}) - 111.2) < 0.5);
  const pts = fakeRun(5.2);
  const s = runSummary(pts, pts[pts.length-1].mt);
  assert.ok(Math.abs(s.distanceKm - 5.2) < 0.02, String(s.distanceKm));
  assert.equal(s.splits.length, 5);
  assert.ok(s.splits.every((x:number)=>Math.abs(x - 333) <= 1), s.splits.join(','));
  assert.ok(Math.abs(s.best[1000] - 333) <= 1);
  assert.ok(Math.abs(s.best[5000] - 1667) <= 2);
  assert.equal(s.best[10000], undefined);
  assert.ok(Math.abs(s.paceSecPerKm - 333) <= 2);
  assert.ok(s.elevGainM >= 48 && s.elevGainM <= 52, String(s.elevGainM));
  assert.ok(Math.abs(currentPace(pts) - 333) < 5);
  assert.equal(formatPace(333), '5:33');
  assert.equal(formatDuration(3930), '1:05:30');
  assert.equal(formatDuration(1510), '25:10');
});
test('corsa: GPS impreciso e pause non falsano la distanza', () => {
  const pts = fakeRun(2, 3, 1);
  const noisy = [...pts.slice(0, 100), {...pts[100], lat:45.05, acc:5}, {...pts[101], acc:80}, ...pts.slice(102)];
  const s = runSummary(noisy, 667);
  assert.ok(Math.abs(s.distanceKm - 2) < 0.02, String(s.distanceKm));
  assert.equal(cleanTrack(noisy).length < noisy.length, true);
});
test('corsa: salvataggio nello storico, statistiche e GPX', () => {
  const pts = fakeRun(5.2);
  const sum = runSummary(pts, pts[pts.length-1].mt);
  const route = simplifyRoute(pts, 100);
  assert.ok(route.length <= 101);
  const [w, e] = runWorkout({...sum, startedAt:pts[0].t, route});
  assert.equal(w.environment, 'corsa');
  assert.equal(wenv({run:{}}), 'corsa');
  assert.equal(e.trackingMode, 'distance_time');
  assert.equal(hfe([w, e], null, 'corsa').length, 2);
  assert.equal(hfe([w, e], null, 'palestra').length, 0);
  const st = runStats([w, e], '2026-12-13T12:00:00');
  assert.equal(st.count, 1); assert.equal(st.weekKm, 5.2); assert.ok(st.best[5000].sec > 0); assert.equal(st.weeks.length, 8);
  const gpx = toGPX(w);
  assert.match(gpx, /<gpx version="1.1"/); assert.match(gpx, /<trkpt lat="45" lon="9">/); assert.equal((gpx.match(/<trkpt/g) || []).length, route.length);
});
test('migrazione v16: corsa in corso conservata, valori non validi scartati', () => {
  assert.equal(migrateState({activeRun:{startedAt:123, points:[{lat:1}]}}).activeRun.points.length, 1);
  assert.equal(migrateState({activeRun:{foo:1}}).activeRun, null);
});

// ---------- Circuiti guidati (v0.21) ----------
import { circuitPlan, circuitSteps, circuitStart, circuitAdvance, circuitSync, circuitView, circuitPause, circuitResume, circuitBack, circuitStationIssue, planWarnings, stationGuide, isGuidedCircuit, planStructure, stationSeconds } from '../src/circuit.ts';
import { normalizeBundle as nb21, defaultLogFor as dl21 } from '../src/logic.ts';

const circuitA = {type:'circuit', exerciseName:'Circuito A — forza metabolica', sets:1, reps:'4 round', restSeconds:90, tracking:{mode:'rounds_time'},
  circuit:[{exerciseName:'Kettlebell swing', reps:'15'}, {exerciseName:'Goblet squat', reps:'12'}, {exerciseName:'Plank con tocco spalla', reps:'20'}, {exerciseName:'Mountain climber', reps:'30 sec'}]};

test('circuito: round da "4 round", stazioni a tempo e a ripetizioni', () => {
  const p = circuitPlan(circuitA);
  assert.equal(p.rounds, 4);
  assert.equal(p.restRounds, 90);
  assert.equal(p.stations[3].kind, 'time');
  assert.equal(p.stations[3].seconds, 30);
  assert.equal(p.stations[0].kind, 'reps');
  assert.equal(circuitPlan({...circuitA, circuit:[{exerciseName:'Farmer walk', reps:'40 m'}]}).stations[0].kind, 'distance');
  assert.equal(stationSeconds('10 per gamba'), 0);
  assert.equal(stationSeconds('1:30'), 90);
  // 4 round × 4 stazioni + 3 recuperi tra round
  assert.equal(circuitSteps(p).length, 19);
  assert.equal(circuitSteps({...p, restStations:15}).length, 19 + 12);
});

test('circuito: "4 round" non diventa un tempo di 4 secondi', () => {
  const log = dl21(circuitA, {});
  assert.equal(log[0].hintDuration, '');
  assert.equal(log[0].hintRounds, '4');
});

test('circuito: avanzamento, recupero automatico, pausa e fine', () => {
  const p = circuitPlan(circuitA); const st = circuitSteps(p);
  let r:any = circuitStart(0, 5);
  assert.equal(circuitView(st, r, 1000).phase, 'pre');
  r = circuitSync(st, r, 5000);
  let v:any = circuitView(st, r, 5000);
  assert.equal(v.phase, 'work'); assert.equal(v.step.station, 0);
  r = circuitAdvance(st, r, 20000); r = circuitAdvance(st, r, 40000); r = circuitAdvance(st, r, 60000); // stazione 4: 30 sec
  v = circuitView(st, r, 70000); assert.equal(v.step.station, 3); assert.equal(Math.round(v.remaining), 20);
  r = circuitSync(st, r, 95000); // 30 s finiti → recupero 90 s, partito a 90000
  v = circuitView(st, r, 95000); assert.equal(v.phase, 'rest'); assert.equal(Math.round(v.remaining), 85); assert.equal(v.roundsDone, 1);
  r = circuitPause(r, 95000); r = circuitSync(st, r, 500000); assert.equal(circuitView(st, r, 500000).phase, 'rest');
  r = circuitResume(r, 500000); r = circuitSync(st, r, 500000 + 86000);
  v = circuitView(st, r, 500000 + 86000); assert.equal(v.phase, 'work'); assert.equal(v.step.round, 1);
  r = circuitBack(st, r, 600000); assert.equal(circuitView(st, r, 600000).phase, 'rest');
  for (let k = 0; k < 40 && !r.finished; k++) r = circuitAdvance(st, r, 700000 + k*1000);
  v = circuitView(st, r, 800000); assert.equal(v.phase, 'done'); assert.equal(v.roundsDone, 4);
});

test('circuito: le macchine e i cavi vengono segnalati con un sostituto', () => {
  assert.equal(circuitStationIssue('Rematore al cavo'), 'Rematore con manubrio');
  assert.equal(circuitStationIssue('Chest press'), 'Push-up');
  assert.equal(circuitStationIssue('Kettlebell swing'), '');
  assert.equal(circuitStationIssue('Goblet squat'), '');
  assert.equal(circuitStationIssue('Rematore con manubrio'), '');
  const w = planWarnings({programs:[{days:[{name:'5', blocks:[{...circuitA, circuit:[...circuitA.circuit, {exerciseName:'Rematore al cavo', reps:'12'}]}]}]}]});
  assert.equal(w.length, 1);
});

test('circuito: ogni stazione comune ha la spiegazione', () => {
  ['Camminata del contadino (farmer walk)', 'Affondi camminati', 'Plank con tocco spalla', 'Mountain climber', 'Kettlebell swing', 'Goblet squat', 'Push-up (mani rialzate se serve)', 'Burpee']
    .forEach(n => assert.ok(stationGuide(n).length > 40, n));
  assert.match(stationGuide('Plank con tocco spalla'), /spalla opposta/);
});

test('import: circuiti, superset e stazioni con nomi di campo diversi', () => {
  const b = nb21({programs:[{title:'X', days:[{name:'G1', blocks:[
    {type:'superset', sets:3, restSeconds:60, exercises:[{exerciseName:'Panca', reps:'10'}, {exerciseName:'Rematore', reps:'10'}]},
    {type:'circuit', name:'Finisher', rounds:3, stazioni:[{nome:'x', name:'Burpee', ripetizioni:10, execution:'Giù e su'}, {name:'Plank', durationSec:40}], recuperoTraEsercizi:15},
    {type:'circuit', exerciseName:'Circuito', sets:4, circuit:['Swing', 'Squat']}
  ]}]}]});
  const bl = b.programs[0].days[0].blocks;
  assert.equal(bl.length, 4);
  assert.equal(bl[0].supersetGroup, bl[1].supersetGroup); assert.ok(bl[0].supersetGroup);
  assert.equal(bl[0].sets, 3);
  assert.equal(bl[2].circuit.length, 2); assert.equal(bl[2].targetRounds, 3); assert.equal(bl[2].restBetweenStationsSec, 15);
  assert.equal(bl[2].circuit[0].execution, 'Giù e su'); assert.equal(bl[2].circuit[1].reps, '40 sec');
  assert.equal(bl[3].sets, 1); assert.equal(bl[3].targetRounds, 4);
  assert.ok(isGuidedCircuit(bl[2]));
  assert.match(planStructure(b), /2 circuiti guidati, 1 superset/);
});

test('import: un WOD AMRAP con movimenti resta un WOD, non un circuito guidato', () => {
  const b = nb21({programs:[{days:[{blocks:[{type:'amrap', wod:{minutes:12}, circuit:[{exerciseName:'Burpee', reps:'10'}]}]}]}]});
  assert.equal(isGuidedCircuit(b.programs[0].days[0].blocks[0]), false);
});

test('rematore con manubrio: animazione e foto del rematore a un braccio', () => {
  assert.equal(patternFor({exerciseName:'Rematore con manubrio'}), 'db_row');
  assert.equal(patternFor({exerciseName:'Rematore con manubrio (un braccio)'}), 'db_row');
  assert.equal(demoIdFor({exerciseName:'Rematore con manubrio'}), 'One-Arm_Dumbbell_Row');
});

// ---------- v0.22 ----------
import { removableSetIndex, replaceBlock, allSetsDone, upNext, isPastDateKey, weekStreak, replaceProgramsSameEnv } from '../src/logic.ts';

test('tempo: accetta anche ore:minuti:secondi', () => {
  assert.equal(parseDurationInput('1:05:30'), 3930);
  assert.equal(parseDurationInput('1.05.30'), 3930);
  assert.equal(parseDurationInput('28:30'), 1710);
  assert.equal(parseDurationInput('45'), 45);
});

test('− Serie toglie l’ultima non fatta, mai una già spuntata', () => {
  assert.equal(removableSetIndex([{done:true}, {done:false}, {done:false}]), 2);
  assert.equal(removableSetIndex([{done:false}, {done:true}]), 0);
  assert.equal(removableSetIndex([{done:true}, {done:true}]), -1);
  assert.equal(removableSetIndex([{done:false}]), -1);
});

test('sostituzione a metà esercizio: le serie fatte restano, il sostituto ha quelle mancanti', () => {
  const s = (done:boolean, setType = 'work') => ({done, setType});
  const old = {id:'a', supersetGroup:'A', log:[s(true,'warmup'), s(true), s(true), s(false), s(false)]};
  const repl = {id:'b', log:[s(false), s(false), s(false), s(false)], sets:4};
  const r = replaceBlock([old, {id:'z', log:[s(false)]}], 0, repl);
  assert.deepEqual(r.blocks.map((b:any)=>b.id), ['a','b','z']);
  assert.equal(r.index, 1);
  assert.equal(r.blocks[0].log.length, 3); assert.equal(r.blocks[0].sets, 2);
  assert.equal(r.blocks[1].log.length, 2); assert.equal(r.blocks[1].supersetGroup, 'A');
  const plain = replaceBlock([{...old, log:[s(false)]}], 0, repl);
  assert.equal(plain.blocks.length, 1); assert.equal(plain.blocks[0].id, 'b'); assert.equal(plain.blocks[0].supersetGroup, 'A');
});

test('fine allenamento e "cosa viene dopo"', () => {
  const w = {blocks:[
    {exerciseName:'Leg Press', tracking:{mode:'weight_reps'}, log:[{done:true}, {done:false, hintWeight:'110', hintReps:'8'}]},
    {exerciseName:'Plank', tracking:{mode:'duration'}, log:[{done:false, hintDuration:'00:45'}]}]};
  assert.equal(allSetsDone(w), false);
  assert.equal(allSetsDone({blocks:[]}), false);
  assert.equal(upNext(w.blocks, 0), 'Serie 2 di 2 · 110 kg × 8');
  w.blocks[0].log[1].done = true;
  assert.equal(upNext(w.blocks, 0), 'Plank · 00:45');
  w.blocks[1].log[0].done = true;
  assert.equal(allSetsDone(w), true);
  assert.equal(upNext(w.blocks, 1), '');
});

test('date a mano: esistenti e non future', () => {
  assert.equal(isPastDateKey('2026-12-20', '2026-12-21'), true);
  assert.equal(isPastDateKey('2026-12-22', '2026-12-21'), false);
  assert.equal(isPastDateKey('2026-02-31', '2026-12-21'), false);
  assert.equal(isPastDateKey('20/12/2026', '2026-12-21'), false);
});

test('settimane di fila: la settimana in corso non interrompe la serie', () => {
  const now = new Date(2026, 11, 21, 20); // lunedì
  const d = (day:number) => ({date:new Date(2026, 11, day, 10).toISOString()});
  assert.equal(weekStreak([d(14), d(16), d(7), d(9)], 2, now), 2);
  assert.equal(weekStreak([d(14), d(7), d(9)], 2, now), 0);
  assert.equal(weekStreak([], 3, now), 0);
});

test('import "Sostituisci": cambia solo le schede dello stesso ambiente', () => {
  const cur = {programs:[{id:'p1', environment:'palestra', days:[]}, {id:'c1', environment:'crossfit', days:[]}]};
  const r = replaceProgramsSameEnv(cur, {schema:'x', programs:[{id:'c1', environment:'palestra', days:[]}]});
  assert.equal(r.bundle.programs.length, 2);
  assert.equal(r.bundle.programs[0].id, 'c1'); assert.equal(r.bundle.programs[0].environment, 'crossfit');
  assert.notEqual(r.bundle.programs[1].id, 'c1'); assert.equal(r.index, 1); assert.equal(r.removed, 1);
  assert.equal(replaceProgramsSameEnv(null, {programs:[{id:'a', days:[]}]}).index, 0);
});

// ---------- Corsa guidata e WOD senza scheda ----------
import { RUN_PRESETS, advanceRun, describeWorkout, movedFrom, normalizeRunPlan, paceAdvice, parseRunImport, runPrs, runStepView, runSteps, skipRunStep, stoppedSince, workPace, workoutSteps } from '../src/runplan.ts';
import { BENCHMARKS, benchmarkBlock, parseMoves, roundTimes, schemeReps, timerBlock, wodBestText, wodCues, wodResult } from '../src/wod.ts';
import { prList as prl, serializeSet as ser, wodClock as wclk, formatPace as fpace, currentPace as cpace } from '../src/logic.ts';

test('allenamento di corsa: tratti, avanzamento esatto e recupero finale tolto', () => {
  const plan = {kind:'workout', workout:{name:'2 × 400', blocks:[{repeat:1, steps:[{kind:'warmup', sec:60}]}, {repeat:2, steps:[{kind:'work', m:400}, {kind:'rest', sec:30}]}, {repeat:1, steps:[{kind:'cooldown', sec:60}]}]}};
  const steps = runSteps(plan);
  assert.deepEqual(steps.map(s=>s.kind), ['warmup','work','rest','work','cooldown']);
  assert.equal(steps[1].label, 'Veloce 1 di 2');
  // 4 m/s, un punto ogni 7 s: il traguardo cade tra due punti
  let p:any = null; let prev:any;
  for (let t = 0; t <= 400; t += 7) { p = advanceRun(steps, p, t, t*4, prev); prev = {sec:t, m:t*4}; }
  assert.equal(p.i, 5);
  assert.deepEqual(p.laps.map((l:any)=>[l.sec, l.m]), [[60,240],[100,400],[30,120],[100,400],[60,240]]);
  assert.equal(fpace(workPace(p.laps)), '4:10');
  // un solo punto dopo molto tempo (schermo spento) attraversa più tratti
  assert.equal(advanceRun(steps, null, 200, 800, {sec:0, m:0}).i, 3);
  const sk = skipRunStep(steps, {i:1, t0:60, d0:200, laps:[]}, 80, 300);
  assert.equal(sk.i, 2); assert.equal(workPace(sk.laps), 0);
  assert.equal(runStepView(steps, null, 10, 40).leftText, '0:50');
});
test('corsa: allenamenti pronti validi, import AI tollerante, piani non validi scartati', () => {
  RUN_PRESETS.forEach(w=>{ assert.ok(workoutSteps(w).length); assert.ok(describeWorkout(w)); assert.equal(normalizeRunPlan({kind:'workout', workout:w}).workout!.blocks.length, w.blocks.length); });
  const l = parseRunImport({allenamenti:[{nome:'Prova', blocchi:[{ripeti:3, passi:[{tipo:'veloce', km:1, passo:'4:30'}, {tipo:'recupero', min:2}]}]}, {nome:'Vuoto'}]}, 1);
  assert.equal(l.length, 1); assert.equal(l[0].name, 'Prova');
  assert.deepEqual(l[0].blocks[0], {repeat:3, steps:[{kind:'work', m:1000, paceSec:270}, {kind:'rest', sec:120}]});
  assert.equal(normalizeRunPlan({kind:'workout'}).kind, 'free');
  assert.equal(normalizeRunPlan(null).kind, 'free');
});
test('corsa: pausa automatica, passo obiettivo e record', () => {
  const at = (t:number, m:number, acc = 6) => ({t:t*1000, lat:45 + m/111195, lon:9, acc});
  const still = [at(0,0), at(2,6), ...[4,6,8,10,12,14].map(t=>at(t, 12 + (t % 4)/4))];
  assert.equal(stoppedSince(still), 4000);
  assert.equal(stoppedSince(Array.from({length:10}, (_,i)=>at(i*2, i*2.4))), 0); // camminata
  assert.equal(stoppedSince(still.slice(0, 3)), 0); // segnale perso: non decide
  assert.equal(movedFrom(at(0,0), at(5,12)), true); assert.equal(movedFrom(at(0,0), at(5,4)), false);
  assert.equal(paceAdvice(280, 300), 'rallenta'); assert.equal(paceAdvice(310, 300), ''); assert.equal(paceAdvice(320, 300), 'accelera');
  const before = {best:{1000:{sec:300}}, longest:{km:5}};
  assert.deepEqual(runPrs({best:{1000:290, 5000:1600}, distanceKm:6}, before, [{m:1000,label:'1 km'},{m:5000,label:'5 km'}]).map(x=>x.type), ['1 km','Più lunga']);
  const pts = [{t:0,mt:0,lat:45,lon:9,seg:0},{t:1,mt:10,lat:45.0003,lon:9,seg:0}];
  assert.ok(cpace(pts, 30, 12) > 0); assert.equal(cpace(pts, 30, 40), 0);
});
test('EMOM ogni 2 minuti: conta gli intervalli giusti', () => {
  const wod = timerBlock('emom', {minutes:12, everySec:120}).wod;
  assert.equal(wclk(wod, 0).minuteLabel, 'Intervallo 1/6'); assert.equal(wclk(wod, 719).interval, 5); assert.equal(wclk(wod, 720).finished, true);
  assert.equal(wodResult(wod, {}, 720, true).rounds, 6); assert.equal(wodResult(wod, {}, 250, false).rounds, 2);
  assert.equal(normalizeBundle({programs:[{title:'x', days:[{name:'a', blocks:[{exerciseName:'E', type:'emom', wod}]}]}]}).programs[0].days[0].blocks[0].wod.every, 120);
  assert.equal(wodCues(wod, 0).length, 6); assert.equal(wodCues(timerBlock('tabata', {}).wod, 0).length, 1);
});
test('WOD: risultati, time cap e record', () => {
  const fran = benchmarkBlock(BENCHMARKS.find(b=>b.id === 'fran')!, 'rx');
  assert.equal(fran.id, 'wod-fran'); assert.equal(wodResult(fran.wod, {rounds:0}, 312, false).text, '05:12'); assert.equal(wodResult(fran.wod, {}, 312, false).rounds, 3);
  const cap = wodResult(fran.wod, {rounds:2, extra:4}, 720, true); assert.equal(cap.capped, true); assert.match(cap.text, /TIME CAP · 2 round \+ 4 rip/);
  const rec = (b:any, r:any, prev:any = null) => computeRecord({...b, log:[ser({set:1, done:true, rounds:String(r.rounds), durationSec:r.durationSec, extraReps:r.extra, capped:r.capped, note:r.text}, b.tracking)]}, prev);
  const r1 = rec(fran, cap); assert.equal(r1.bestDurationSec, 0);
  const r2 = rec(fran, wodResult(fran.wod, {}, 400, false), r1), r3 = rec(fran, wodResult(fran.wod, {}, 350, false), r2);
  assert.equal(r3.prs.duration, true); assert.equal(wodBestText(r3, 'for_time'), '05:50');
  const cindy = benchmarkBlock(BENCHMARKS.find(b=>b.id === 'cindy')!, 'scalato'); assert.equal(cindy.id, 'wod-cindy-scalato');
  const a1 = rec(cindy, wodResult(cindy.wod, {rounds:10, extra:3}, 600, false)), a2 = rec(cindy, wodResult(cindy.wod, {rounds:10, extra:8}, 1200, true), a1);
  assert.equal(a2.prs.rounds, true); assert.equal(a2.prs.duration, false); assert.deepEqual(prl('Cindy', a2).map((x:any)=>x.value), ['10 + 8 rip.']);
  const a3 = rec(cindy, wodResult(cindy.wod, {rounds:9, extra:20}, 1200, true), a2); assert.equal(a3.prs.rounds, false); assert.equal(wodBestText(a3, 'amrap'), '10 round + 8 rip.');
});
test('WOD: movimenti scritti a mano, schema 21-15-9, tempi dei round, ogni movimento spiegato', () => {
  assert.deepEqual(parseMoves('10 burpee\n200 m corsa\nplank').map(m=>[m.reps, m.exerciseName]), [['10','Burpee'],['200 m','Corsa'],['','Plank']]);
  assert.equal(schemeReps('21-15-9', '21-15-9', 1), '15'); assert.equal(schemeReps('21-15-9 cal', '21-15-9', 5), '9 cal'); assert.equal(schemeReps('10', '', 1), '10');
  assert.deepEqual(roundTimes([90, 185]), [90, 95]);
  assert.equal(timerBlock('amrap', {minutes:10}, '10 burpee').id, timerBlock('amrap', {minutes:10}, '10  Burpee').id);
  BENCHMARKS.forEach(b=>(['rx','scalato'] as const).forEach(l=>{ const x = benchmarkBlock(b, l); assert.equal(x.tracking.mode, 'rounds_time'); x.circuit.forEach((m:any)=>assert.ok(stationGuide(m.exerciseName), m.exerciseName)); }));
});

import { pickCommand, isEcho, retryPlan, shouldListen } from '../src/voicecontrol.ts';
test('comandi vocali: annulla, correggi, peso e forme abbreviate', () => {
  const p = (t:string) => parseVoiceCommand(t);
  assert.deepEqual(p('annulla'), {type:'undo'});
  assert.deepEqual(p('ho sbagliato'), {type:'undo'});
  assert.deepEqual(p('annulla il timer'), {type:'timerStop'});
  assert.deepEqual(p('correggi 62 chili per 8'), {type:'fix', weightKg:62, reps:8});
  assert.deepEqual(p('correggi dieci'), {type:'fix', reps:10});
  assert.deepEqual(p('sessanta per otto'), {type:'done', weightKg:60, reps:8});
  assert.deepEqual(p('60x8'), {type:'done', weightKg:60, reps:8});
  assert.deepEqual(p('fatto 60 kg x 8'), {type:'done', weightKg:60, reps:8});
  assert.deepEqual(p('più 5 chili'), {type:'weightAdd', kg:5});
  assert.deepEqual(p('togli 2,5 kg'), {type:'weightAdd', kg:-2.5});
  assert.deepEqual(p('più 30 secondi'), {type:'timerAdd', seconds:30});
  assert.equal(p('mi senti?').type, 'ping');
});
test('ascolto continuo: comandi, chiacchiere, frasi non capite', () => {
  const always = (...t:string[]) => pickCommand(t, {always:true});
  assert.equal(always('avanti').cmd.type, 'next');
  assert.equal(always('fatto sessanta chili per otto ripetizioni').verdict, 'command');
  // conversazione: contiene "vai" e "fatto" ma non è un comando
  assert.equal(always('dai vai a prendere la macchina che poi usciamo a cena').verdict, 'chatter');
  assert.equal(always('ieri ho fatto tardi al lavoro perché c’era traffico').verdict, 'chatter');
  // corta e sconosciuta: probabilmente un comando detto male
  assert.equal(always('pattume').verdict, 'unclear');
  // vale la prima alternativa che è un comando
  assert.equal(always('salda', 'salta').cmd.type, 'skip');
  // "coach" davanti: sempre rivolta all'app
  assert.deepEqual([always('coach avanti').cmd.type, always('coach avanti').called], ['next', true]);
  assert.equal(always('ehi coach').cmd.type, 'ping');
  const u = always('coach portami un caffè al tavolo grande in fondo alla sala');
  assert.deepEqual([u.verdict, u.called], ['unclear', true]);
  // microfono toccato a mano: si risponde sempre
  assert.equal(pickCommand(['una frase lunga che non vuol dire niente di niente']).verdict, 'unclear');
  assert.equal(pickCommand(['']).verdict, 'chatter');
});
test('ascolto continuo: la voce dell’app non è un comando', () => {
  const spoken = 'Serie 1 fatta: 60 chili per 8. Ne mancano 2.';
  assert.equal(isEcho('fatta 60 chili per 8', spoken), true);
  assert.equal(pickCommand(['fatta 60 chili per 8'], {always:true, speaking:spoken}).verdict, 'echo');
  assert.equal(pickCommand(['fatta 60 chili per 8'], {always:true, speaking:spoken, headset:true}).verdict, 'echo');
  // mentre l'app parla si può comunque dare un comando diverso
  assert.equal(pickCommand(['quanto manca'], {always:true, speaking:spoken}).cmd.type, 'timeLeft');
  // con gli auricolari una parola sola è dell'utente anche se l'app la sta dicendo
  assert.equal(pickCommand(['avanti'], {always:true, speaking:'Di’ avanti', headset:true}).cmd.type, 'next');
  assert.equal(pickCommand(['avanti'], {always:true, speaking:'Di’ avanti'}).verdict, 'echo');
});
test('ascolto continuo: riparte dopo gli errori, si ferma solo senza permesso o lingua', () => {
  assert.equal(retryPlan('no-speech', 0).giveUp, false);
  assert.ok(retryPlan('network', 5).waitMs > retryPlan('network', 1).waitMs);
  assert.equal(retryPlan('network', 50).giveUp, false);
  assert.equal(retryPlan('network', 2).notice, 'network');
  assert.equal(retryPlan('network', 3).notice, '', 'avvisa una volta sola');
  assert.equal(retryPlan('not-allowed', 1).giveUp, true);
  assert.equal(shouldListen('auricolari', true), true);
  assert.equal(shouldListen('auricolari', false), false);
  assert.equal(shouldListen('sempre', false), true);
  assert.equal(shouldListen('mai', true), false);
  assert.equal((migrateState({dataVersion:16, settings:{voiceHandsFree:true}}) as any).settings.voiceListen, 'sempre');
});

import { resolveCommand, type Scene } from '../src/voicecontrol.ts';
test('comandi vocali: avvio, pausa, sezioni, finestre', () => {
  const p = (t:string) => parseVoiceCommand(t);
  assert.deepEqual(p('inizia corsa'), {type:'start', what:'corsa'});
  assert.deepEqual(p('Inizia CrossFit'), {type:'start', what:'crossfit'});
  assert.deepEqual(p('via'), {type:'start', what:''});
  assert.deepEqual(p('inizia libero'), {type:'start', what:'libero'});
  assert.deepEqual(p('avvia il recupero'), {type:'timerStart'});
  assert.deepEqual(p('apri i progressi'), {type:'open', what:'progressi'});
  assert.deepEqual(p('apri WOD'), {type:'open', what:'wod'});
  assert.deepEqual(p('vai alle schede'), {type:'open', what:'schede'});
  assert.deepEqual(p('vai all’esercizio tre'), {type:'goto', n:3});
  assert.equal(p('vai avanti').type, 'next');
  assert.deepEqual(p('pausa'), {type:'pause'});
  assert.deepEqual(p('pausa 2 minuti'), {type:'timerStart', seconds:120});
  assert.deepEqual(p('più 5 ripetizioni'), {type:'extra', n:5});
  assert.deepEqual(p('togli round'), {type:'round', d:-1});
  assert.deepEqual(p('più 2,5 chili'), {type:'weightAdd', kg:2.5});
  assert.deepEqual(p('salta esercizio'), {type:'skip', exercise:true});
  assert.equal(p('salva').type, 'save'); assert.equal(p('chiudi').type, 'close'); assert.equal(p('termina allenamento').type, 'finish');
});
test('stesso comando, effetto diverso secondo la schermata', () => {
  const base:Scene = {workout:true, run:'', clock:'', rest:'', circuit:'', wod:'', sheet:''};
  const r = (t:string, s:Partial<Scene> = {}) => { const x:any = resolveCommand(parseVoiceCommand(t), {...base, ...s}); return 'act' in x ? x.act : x.cmd.type; };
  // recupero: "salta" chiude il recupero, non l'esercizio
  assert.equal(r('salta', {rest:'running'}), 'restSkip'); assert.equal(r('salta esercizio', {rest:'running'}), 'skip'); assert.equal(r('salta'), 'skip');
  assert.equal(r('più 15', {rest:'running'}), 'timerAdd'); assert.equal(r('ok', {rest:'done'}), 'restSkip');
  assert.equal(r('fatto', {rest:'running'}), 'done');
  // corsa
  const run:Partial<Scene> = {workout:false, run:'running'};
  assert.deepEqual(['pausa','riprendi','salta','fine corsa','quanto manca','60 chili per 8'].map(t=>r(t, run)), ['runPause','already','runSkip','runEnd','runStatus','notInRun']);
  assert.equal(r('riprendi', {...run, run:'paused'}), 'runResume'); assert.equal(r('salva corsa', {...run, run:'paused'}), 'runSave');
  // circuito e WOD
  assert.equal(r('via', {circuit:'ready'}), 'circuitStart'); assert.equal(r('avanti', {circuit:'running'}), 'done'); assert.equal(r('prossimo esercizio', {circuit:'running'}), 'next');
  assert.equal(r('salta recupero', {circuit:'rest'}), 'done'); assert.equal(r('indietro', {circuit:'running'}), 'circuitBack');
  assert.equal(r('via', {wod:'ready'}), 'wodStart'); assert.equal(r('round', {wod:'running', wodScored:true}), 'wodRound'); assert.equal(r('finito', {wod:'running', wodScored:true}), 'wodEnd');
  assert.equal(r('più 5', {wod:'running', wodScored:true}), 'wodExtra'); assert.equal(r('più 15', {wod:'paused', wodScored:true, rest:'running'}), 'timerAdd');
  // cronometro, finestre, nessun allenamento
  assert.equal(r('più 10', {clock:'running'}), 'clockAdd'); assert.equal(r('annulla', {clock:'running'}), 'clockCancel'); assert.equal(r('stop', {clock:'running'}), 'clockStop');
  assert.equal(r('salva'), 'finish'); assert.equal(r('salva', {sheet:'finish'}), 'workoutSave'); assert.equal(r('continua', {sheet:'finish'}), 'sheetClose');
  assert.equal(r('chiudi', {sheet:'voice'}), 'sheetClose'); assert.equal(r('fatto', {workout:false}), 'noWorkout');
  assert.equal(r('finito'), 'done'); assert.equal(r('pausa'), 'timerStart');
});

test('superset: un esercizio saltato non richiama indietro', () => {
  const b = (g:string, ...d:boolean[]) => ({supersetGroup:g, log:d.map(done=>({done}))});
  // saltato il primo, spunto una serie sul secondo: resto sul secondo, con il recupero
  assert.deepEqual(supersetStep([b('A', false, false, false), b('A', true, false, false)], 1), {group:'A', next:1, rest:true});
  // saltato a metà: 1 giro fatto insieme, poi due serie di fila sul secondo
  assert.equal(supersetStep([b('A', true, false, false), b('A', true, true, false)], 1)!.next, 1);
  // saltato il secondo e continuo il primo
  assert.deepEqual(supersetStep([b('A', true, true, false), b('A', false, false, false)], 0), {group:'A', next:0, rest:true});
  // tris con quello in mezzo saltato: si alternano gli altri due
  assert.equal(supersetStep([b('A', true, true), b('A', false, false), b('A', true, false)], 0)!.next, 2);
  // il giro normale resta com'era
  assert.deepEqual(supersetStep([b('A', true, false), b('A', false, false)], 0), {group:'A', next:1, rest:false});
  assert.deepEqual(supersetStep([b('A', true, false), b('A', true, false)], 1), {group:'A', next:0, rest:true});
  // finito il secondo, il saltato non viene riproposto da solo
  assert.equal(supersetStep([b('A', false, false), b('A', true, true)], 1), null);
});

test('microfono: se funzionava non si arrende mai, tranne senza permesso', () => {
  for (const code of ['service-not-allowed','language-not-supported','network','busy','client','audio-capture','no-speech','']) assert.equal(retryPlan(code, 50, true).giveUp, false, code);
  assert.equal(retryPlan('service-not-allowed', 3, false).giveUp, true);
  assert.equal(retryPlan('not-allowed', 1, true).giveUp, true);
});

import { PhraseTracker } from '../src/voicecontrol.ts';
test('frasi provvisorie: "fatto" parte senza aspettare la conferma, una volta sola', () => {
  const run = (steps:[number, string, boolean?][], end = 10000) => { // [ms, testo, definitivo]
    const t = new PhraseTracker(); const out:string[] = []; let k = 0;
    for (let now = 0; now <= end; now += 100) {
      while (k < steps.length && steps[k][0] <= now) { const [, text, fin] = steps[k++]; if (fin) out.push(...t.final([text]).list); else t.partial(text, now); }
      const d = t.due(now); if (d) out.push(d.text);
    }
    return out;
  };
  assert.deepEqual(run([[0, 'fatto']]), ['fatto'], 'mai dichiarata definitiva');
  assert.deepEqual(run([[0, 'fatto'], [3000, 'Fatto', true]]), ['fatto'], 'la conferma in ritardo non segna un’altra serie');
  assert.deepEqual(run([[0, 'fatto'], [300, 'fatto', true], [2000, 'fatto', true]]), ['fatto', 'fatto'], 'due frasi distinte');
  assert.deepEqual(run([[0, '60'], [500, '60 chili'], [1500, '60 chili per 8']]), ['60 chili per 8']);
  assert.deepEqual(run([[0, 'fatto'], [1500, 'fatto 12']]), ['fatto', 'correggi fatto 12']);
  assert.deepEqual(parseVoiceCommand('correggi fatto 12'), {type:'fix', reps:12});
  assert.deepEqual(run([[0, 'fatto'], [3000, 'fatto quanto manca']]), ['fatto', 'quanto manca']);
  assert.deepEqual(run([[0, 'fatto'], [2000, 'ho fatto', true]]), ['fatto'], 'riscritta dal telefono');
  assert.deepEqual(run([[0, 'che bella giornata'], [4000, 'che bella giornata fatto']]), ['che bella giornata', 'fatto'], 'dopo una chiacchiera');
  ['segna','spunta','ho fatto','fatti','patto','atto','Gatto','fato','fat','è fatto','serie fatta','serie completata'].forEach(x=>assert.equal(parseVoiceCommand(x).type, 'done', x));
  ['fa','tutto','salto','letto','basta','un patto chiaro','fritto'].forEach(x=>assert.notEqual(parseVoiceCommand(x).type, 'done', x));
});

import { autoTimedSet } from '../src/logic.ts';
test('serie a tempo in automatico: quale serie parte a fine recupero', () => {
  const b = (id:string, mode:string, done:boolean[], supersetGroup = '') => ({id, supersetGroup, tracking:{mode}, log:done.map(d=>({done:d}))});
  const plank = b('p','duration',[true,false,false]);
  assert.equal(autoTimedSet([plank], 'p', 0), 1);
  assert.equal(autoTimedSet([plank], '', 0), -1, 'senza il primo play non parte');
  assert.equal(autoTimedSet([b('p','duration',[true,true])], 'p', 0), -1, 'serie finite');
  assert.equal(autoTimedSet([plank, b('q','duration',[false])], 'p', 1), -1, 'un altro esercizio non parte da solo');
  assert.equal(autoTimedSet([b('p','duration',[true,false],'A'), b('q','duration',[false],'A')], 'p', 1), 0, 'stesso superset');
  assert.equal(autoTimedSet([b('p','duration',[true,false],'A'), b('q','weight_reps',[false],'A')], 'p', 1), -1, 'a ripetizioni');
});

import { circuitRoundsDone as sideRounds } from '../src/circuit.ts';
import { normalizeExercise as normEx, sideOf, goalText, swapReps, secondSide, clockResult } from '../src/logic.ts';
test('esercizi per lato: riconosciuti in ogni scheda, cronometro su due lati', () => {
  const yes:[any,string][] = [[{reps:'10 per lato'},'per lato'],[{reps:'8-10 per gamba'},'per gamba'],[{reps:'12 per braccio'},'per braccio'],[{reps:'30 sec/lato'},'per lato'],[{reps:'10 each side'},'per lato'],
    [{reps:'40 sec', exerciseName:'Plank laterale'},'per lato'],[{reps:'12', exerciseName:'Leg extension unilaterale'},'per lato'],
    [{reps:'12', execution:'Tutte le ripetizioni da un lato, poi l’altro.'},'per lato'],[{reps:'8-10', execution:'Discesa lenta. Ripetizioni per lato: registra il peso.'},'per lato']];
  yes.forEach(([b, w])=>assert.equal(sideOf(b), w, JSON.stringify(b)));
  [{reps:'12', exerciseName:'Chest Press'},{reps:'20 passi', exerciseName:'Affondi camminati'},{reps:'30 sec', exerciseName:'Plank'},{reps:'8-12', execution:'Porta un piede avanti, poi l’altro.'},{reps:'20 totali', exerciseName:'Plank laterale'},{reps:'8-10', targetWeight:'10 kg per braccio'}]
    .forEach(b=>assert.equal(sideOf(b), '', JSON.stringify(b)));
  const dur = {mode:'duration'};
  assert.equal(goalText({reps:'10 per lato', tracking:dur}), '10 sec per lato');
  assert.equal(goalText({reps:'40 sec', exerciseName:'Plank laterale', tracking:dur}), '40 sec per lato');
  assert.equal(goalText({reps:'6 min', tracking:dur}), '6 min');
  assert.equal(goalText({reps:'8-10', tracking:{mode:'weight_reps'}}), '8-10');
  // alternative
  const pallof = {reps:'10 per lato', tracking:{mode:'weight_reps'}};
  assert.equal(swapReps({exerciseName:'Plank laterale', reps:'10 per lato', tracking:dur}, pallof), '20 sec per lato');
  assert.equal(swapReps({exerciseName:'Bird dog', reps:'10 per lato', tracking:{mode:'reps'}}, pallof), '10 per lato');
  assert.equal(swapReps({exerciseName:'Dead bug', reps:'40 sec', tracking:{mode:'reps'}}, {reps:'40 sec', tracking:dur}), '10-12');
  assert.equal(swapReps({exerciseName:'Total Abdominal', reps:'10 per lato', tracking:{mode:'weight_reps'}}, pallof), '10');
  assert.equal(swapReps({exerciseName:'Plank', reps:'45 sec', tracking:dur}, pallof), '45 sec');
  const ex = normEx({exerciseName:'Pallof press', reps:'10 per lato', tracking:{mode:'weight_reps'}, alternatives:[{exerciseName:'Plank laterale', tracking:dur}]});
  assert.equal(ex.alternatives[0].reps, '20 sec per lato');
  // cronometro
  const c2 = secondSide({ex:0, set:1, target:20, name:'x'}, 20, 1000);
  assert.deepEqual([c2.side, c2.target, c2.startAt, clockResult(c2, 20), clockResult(c2, 12), clockResult(c2, 0), clockResult({side:0}, 9)], [2, 20, 6000, 20, 12, 20, 9]);
  assert.equal(secondSide({ex:0, set:0, target:0, name:'x'}, 17, 0).target, 17);
  // circuito
  const plan = circuitPlan({targetRounds:2, restBetweenRoundsSec:30, circuit:[{exerciseName:'Plank laterale', reps:'30 sec'}, {exerciseName:'Affondi', reps:'10 per gamba'}]});
  const st = circuitSteps(plan);
  assert.deepEqual(st.slice(0,5).map(x=>[x.kind, x.seconds, x.side || 0]), [['work',30,1],['rest',5,0],['work',30,2],['work',0,0],['rest',30,0]]);
  assert.equal(sideRounds(st, {started:true, i:4}), 1); assert.equal(sideRounds(st, {started:true, i:2}), 0);
});
