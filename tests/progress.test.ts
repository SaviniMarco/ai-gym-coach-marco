import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DATA_VERSION, defaultLogFor, entriesFor, historyForAI, memoryKey, migrateState, previousLogOf, rebuildRecords, recordFor, suggestedWeightFor } from '../src/logic.ts';
import { bodyEvolution, bodyInsights, checkDue, compare, exerciseTrends, goalProgress, metricsFor, parseCheck, seriesOf, signed, strengthIndex, upsertCheck, weeklyRate, weeklyVolume } from '../src/progress.ts';

const e = (id:string, name:string, d:string, w:number, r:number, reps = '8-10', extra:any = {}) => ({kind:'exercise', exerciseId:id, exercise:name, date:`${d}T18:00:00`, targetReps:reps, trackingMode:'weight_reps', muscles:['Petto'],
  log:[{weightKg:w, reps:r, done:true, setType:'work'}], ...extra});
const block = (id:string, name:string, reps = '8-10', extra:any = {}) => ({id, exerciseName:name, reps, sets:3, targetWeight:'40', tracking:{mode:'weight_reps'}, ...extra});

test('memoria: stesso esercizio in schede, giorni o alternative diverse = un solo storico', () => {
  const h = [e('leg-curl-b', 'Leg Curl Seduto', '2026-12-10', 47.5, 10), e('leg-curl-a', 'Leg curl seduto', '2026-12-01', 45, 10)];
  const b = block('p1-d1-ex-2-alt-1', 'Leg curl seduto');
  assert.equal(entriesFor(b, h).length, 2);
  const r = rebuildRecords(h);
  assert.equal(recordFor(b, r).sessions, 2);
  assert.equal(suggestedWeightFor(b, r), '47.5');
  assert.equal(defaultLogFor(b, r, previousLogOf(b, h))[0].hintWeight, '47.5');
});

test('memoria: due esercizi diversi con lo stesso id di posizione non si mescolano', () => {
  const h = [e('p1-d1-ex-2-alt-1', 'Leg Press', '2026-12-10', 140, 10)];
  const b = block('p1-d1-ex-2-alt-1', 'Curl manubri');
  assert.equal(entriesFor(b, h).length, 0);
  assert.equal(recordFor(b, rebuildRecords(h)), null);
  assert.equal(suggestedWeightFor(b, rebuildRecords(h)), '40');
});

test('memoria: esercizio rinominato ritrovato con il suo id; WOD e circuiti restano per id', () => {
  const h = [e('chest-press', 'Chest Press', '2026-12-10', 60, 10)];
  assert.equal(suggestedWeightFor(block('chest-press', 'Chest Press Selection'), rebuildRecords(h)), '60');
  assert.notEqual(memoryKey({id:'a', exerciseName:'AMRAP 12', wod:{format:'amrap'}}), memoryKey({id:'b', exerciseName:'AMRAP 12', wod:{format:'amrap'}}));
});

test('memoria: il giorno pesante non suggerisce i kg al giorno leggero', () => {
  const h = [e('sq-a', 'Squat', '2026-12-10', 100, 5, '5'), e('sq-b', 'Squat', '2026-12-08', 70, 12, '12-15')];
  const r = rebuildRecords(h);
  assert.equal(suggestedWeightFor(block('sq-b', 'Squat', '12-15'), r), '70');
  assert.equal(suggestedWeightFor(block('sq-a', 'Squat', '5'), r), '100');
  assert.equal(previousLogOf(block('x', 'Squat', '12-15'), h)[0].weightKg, 70);
  assert.equal(suggestedWeightFor(block('x', 'Squat', '20'), r), '100', 'range mai fatto: ultimo peso usato');
  assert.equal(recordFor(block('x', 'Squat'), r).bestWeight, 100);
});

test('storico per AI: un esercizio, una riga', () => {
  const r = historyForAI([e('a', 'Low Row', '2026-12-10', 50, 10), e('p1-d2-ex-1-alt-1', 'Low row', '2026-12-03', 45, 10)], {now:'2026-12-12T12:00:00', weeks:4});
  assert.equal(r.exercises.length, 1); assert.equal(r.exercises[0].sessionsCount, 2);
});

test('andamento: partenza e adesso, stato, periodo', () => {
  const h = [e('a','Panca','2026-12-15',70,10), e('a','Panca','2026-12-08',65,10), e('a','Panca','2026-12-01',60,10), e('a','Panca','2026-06-01',40,10), e('b','Curl','2026-12-15',10,10), e('w','Riscaldamento cyclette','2026-12-15',10,10)];
  const t = exerciseTrends(h, 13, new Date('2026-12-21T12:00:00'));
  assert.equal(t[0].name, 'Panca'); assert.equal(t[0].sessions, 3); assert.equal(t[0].change.status, 'up');
  assert.equal(t[1].change, null); assert.equal(t.length, 2, 'niente riscaldamento');
  assert.equal(exerciseTrends(h, 0, new Date('2026-12-21T12:00:00'))[0].sessions, 4);
  const p = (v:number[]) => v.map((x,i)=>({t:i, v:x}));
  assert.deepEqual(compare(p([60, 62, 70, 74])), {from:61, to:72, pct:18, gain:18, status:'up'});
  assert.equal(compare(p([100, 90]), true)!.status, 'up', 'tempo più basso = meglio');
  assert.equal(compare(p([100, 101]))!.status, 'flat');
});

test('metriche: circuito con gli stessi round si misura sul tempo', () => {
  const c = (d:string, sec:number, rounds = 4) => ({kind:'exercise', exerciseId:'c', exercise:'Circuito A', date:d, trackingMode:'rounds_time', log:[{rounds, durationSec:sec, done:true, setType:'work'}]});
  assert.equal(metricsFor([c('2026-12-01', 900), c('2026-12-08', 840)])[0].key, 'faster');
  assert.equal(metricsFor([c('2026-12-01', 900, 3), c('2026-12-08', 900, 4)])[0].key, 'rounds');
  const two = seriesOf([c('2026-12-01T10:00:00', 900), c('2026-12-01T18:00:00', 840)], metricsFor([c('2026-12-01', 900)])[1] || metricsFor([c('2026-12-01', 900)])[0]);
  assert.equal(two.length, 1, 'un punto al giorno');
});

test('indice forza: aggiungere un esercizio non lo fa saltare', () => {
  const h = [e('a','Panca','2026-11-30',100,10), e('a','Panca','2026-12-07',110,10), e('b','Curl','2026-12-07',10,10), e('a','Panca','2026-12-14',110,10), e('b','Curl','2026-12-14',10,10)];
  const r = strengthIndex(h, 0, new Date('2026-12-21T12:00:00'));
  assert.equal(r.points.length, 3); assert.equal(r.exercises, 2);
  assert.ok(Math.abs(r.pct! - 10) < 0.3, String(r.pct));
  assert.equal(strengthIndex([h[0]], 0).pct, null);
});

test('volume a settimana: le settimane vuote valgono 0', () => {
  const w = (d:string, v:number) => ({kind:'workout', id:d, date:`${d}T18:00:00`, volume:v});
  const r = weeklyVolume([w('2026-12-15', 5000), w('2026-12-16', 1000), w('2026-12-01', 4000)], 13, new Date('2026-12-21T12:00:00'));
  assert.deepEqual(r.map((x:any)=>x.v), [4000, 0, 6000]); assert.equal(r[2].sessions, 2);
});

test('check del fisico: valori puliti, errori di battitura, stesso giorno', () => {
  assert.equal(parseCheck({weight:'82,5'}).values.weight, '82.5');
  assert.match(parseCheck({weight:'825'}).error, /Peso/);
  assert.match(parseCheck({note:'ciao'}).error, /almeno una/);
  const l = upsertCheck([], {id:'1', date:'2026-12-01T08:00:00', weight:'85', waist:'', note:''});
  const same = upsertCheck(l, {id:'2', date:'2026-12-01T20:00:00', weight:'', waist:'95', note:''});
  assert.equal(same.length, 1); assert.equal(same[0].id, '1'); assert.equal(same[0].weight, '85'); assert.equal(same[0].waist, '95');
  const edited = upsertCheck(same, {id:'1', date:'2026-12-01T08:00:00', weight:'84', waist:'', note:''});
  assert.equal(edited[0].waist, '', 'in modifica un campo svuotato si cancella');
  assert.equal(upsertCheck(edited, {id:'3', date:'2026-12-08T08:00:00', weight:'83'})[0].id, '3');
});

const checks = [['2026-11-01','85','95'], ['2026-11-15','84','94'], ['2026-11-29','83','92'], ['2026-12-13','82','91']].map(([d,weight,waist],i)=>({id:`m${i}`, date:`${d}T08:00:00`, weight, waist})).reverse();
test('evoluzione dal punto di partenza, ritmo e obiettivo', () => {
  const evo = bodyEvolution(checks);
  const w = evo.fields[0];
  assert.equal(evo.start.id, 'm0'); assert.equal(evo.days, 42);
  assert.equal(w.from, 85); assert.equal(w.to, 82); assert.equal(w.delta, -3); assert.equal(w.lastDelta, -1);
  assert.equal(weeklyRate(w.points), -0.5);
  const g = goalProgress(w, '80')!;
  assert.equal(g.pct, 60); assert.equal(g.missing, -2); assert.equal(g.weeks, 4);
  assert.equal(goalProgress(w, '83')!.reached, true);
  assert.equal(goalProgress(w, '90')!.weeks, null, 'direzione opposta: nessuna stima');
  assert.equal(goalProgress(w, '7'), null);
  assert.equal(bodyEvolution(checks, 'm2').fields[0].from, 83, 'nuovo punto di partenza');
  assert.equal(bodyEvolution(checks, 'eliminato').start.id, 'm0');
  assert.equal(bodyEvolution([]).start, null);
  assert.equal(signed(-0.04), '0'); assert.equal(signed(-1.5, ' kg'), '−1,5 kg');
});

test('lettura dei dati: solo quando dicono qualcosa', () => {
  const evo = bodyEvolution(checks);
  assert.equal(bodyInsights(evo, 5)[0].tone, 'good');
  assert.equal(bodyInsights(evo, -8)[0].tone, 'warn');
  assert.deepEqual(bodyInsights(evo, null), []);
  assert.deepEqual(bodyInsights(bodyEvolution(checks.slice(-1)), 5), []);
});

test('promemoria del check', () => {
  assert.equal(checkDue([], 14)!.first, true);
  assert.equal(checkDue(checks, 14, '2026-12-21')!.due, false); assert.equal(checkDue(checks, 14, '2026-12-21')!.inDays, 6);
  assert.equal(checkDue(checks, 14, '2026-12-27')!.due, true);
  assert.equal(checkDue(checks, 0), null);
});

test('migrazione v17: misure e foto vecchie restano, ordinate e complete', () => {
  const m = migrateState({dataVersion:16, savedAt:'2026-12-20T10:00:00.000Z', bodyMetrics:[{date:'2026-11-01T08:00:00', weight:'85,2', extra:1}, {id:'b', date:'2026-12-01T08:00:00', waist:'95'}, null, {id:'c', weight:'84'}], progressPhotos:[{id:'p', uri:'file:x'}, {id:'q', uri:'file:y', pose:'lato'}]});
  assert.equal(m.dataVersion, DATA_VERSION); assert.equal(DATA_VERSION, 17);
  assert.deepEqual(m.bodyMetrics.map((x:any)=>x.weight || x.waist), ['84', '95', '85,2']);
  assert.ok(m.bodyMetrics.every((x:any)=>x.id && x.date)); assert.equal(m.bodyMetrics[2].extra, 1);
  assert.deepEqual(m.progressPhotos.map((x:any)=>x.pose), ['', 'lato']);
  assert.deepEqual(migrateState(m).bodyMetrics, m.bodyMetrics);
});
