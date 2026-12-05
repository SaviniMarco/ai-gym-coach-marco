import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Image, Keyboard, Linking, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { BUILTIN_EXERCISES, DEFAULT_SETTINGS, EMPTY_REQUEST, LIBRARY_FILTERS, VERSION } from './src/data';
import {
  addDays, bestSetSummary, computeRecord, dateFromKey, defaultLogFor, estimate1RM, exerciseEntry, exerciseKey, flattenBlocks, fmt,
  formatDate, isWorkSet, localDateKey, logVolume, mergeHistory, migrateState, mondayKey, mondayOf, normalizeBundle, normalizeExercise,
  num, parseDurationInput, parseWeight, plateList, prList, rebuildRecords, serializeSet, setDistanceValue, setDurationValue,
  setRepsValue, setRoundsValue, setWeightValue, suggestedWeightFor, toArray, todayKey, trackingLabel, txt, warmupList, weekdayShort,
  workoutVolume, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls
} from './src/logic';
import * as Store from './src/storage';
import { cancelRestEnd, scheduleRestEnd } from './src/notify';
import { ACCENTS, BACKGROUNDS, C, S, applyTheme, isValidHex } from './src/theme';
import {
  BarList, Btn, Card, Chip, ChipRow, Collapsible, ColumnChart, Empty, ExerciseCard, SetTable, TechSheet, ExerciseImage, Field, Icon, Kpi, MuscleChips, RestBar,
  SettingToggle, Sheet, TabBar, Warn, needsAlternatives
} from './src/components';

type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

function Main() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [hydrated, setHydrated] = useState(false);

  // ---- dati persistenti ----
  const [bundle, setBundle] = useState<any|null>(null);
  const [programIndex, setProgramIndex] = useState(0);
  const [dayIndex, setDayIndex] = useState(0);
  const [history, setHistory] = useState<any[]>([]);
  const [calendar, setCalendar] = useState<any>({});
  const [request, setRequest] = useState<any>(EMPTY_REQUEST);
  const [settings, setSettings] = useState<any>(DEFAULT_SETTINGS);
  const [bodyMetrics, setBodyMetrics] = useState<any[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<any[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<any|null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [workoutNote, setWorkoutNote] = useState('');
  const [editingWorkoutId, setEditingWorkoutId] = useState<string|null>(null);
  const [restEndAt, setRestEndAt] = useState<number|null>(null);
  const [backupDirectoryUri, setBackupDirectoryUri] = useState('');
  const [lastExternalBackupAt, setLastExternalBackupAt] = useState('');

  // ---- stato UI ----
  const [rest, setRest] = useState(0);
  const [restDone, setRestDone] = useState(false);
  const [sheet, setSheet] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('Tutti');
  const [metricDraft, setMetricDraft] = useState<any>({weight:'',waist:'',chest:'',arm:'',note:''});
  const [manualDraft, setManualDraft] = useState<any>({date:todayKey(),name:'Allenamento passato',duration:'60',note:''});
  const [workWeight, setWorkWeight] = useState('100');
  const [barWeight, setBarWeight] = useState('20');
  const [calSelected, setCalSelected] = useState(todayKey());
  const [calWeek, setCalWeek] = useState(0);
  const [expanded, setExpanded] = useState<string|null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{at:string, error:string|null, source:string}>({at:'', error:null, source:''});
  const [snapshots, setSnapshots] = useState<string[]>([]);
  const [, setTick] = useState(0);

  // tema scelto dall'utente: va applicato prima di disegnare
  applyTheme(settings.themeAccent, settings.themeBg);
  const [customHex, setCustomHex] = useState('');
  const scrollRef = useRef<any>(null);
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const restNotified = useRef(false);

  // ---- derivati ----
  const records = useMemo(()=>rebuildRecords(history), [history]);
  const program = bundle?.programs?.[programIndex] ?? null;
  const day = program?.days?.[dayIndex] ?? null;
  const blocks = toArray(day?.blocks);
  const library = useMemo(() => {
    const seen = new Set<string>(); const out:any[] = [];
    const all = [...toArray(bundle?.programs).flatMap((p:any)=>flattenBlocks(p)), ...BUILTIN_EXERCISES.map((x:any)=>normalizeExercise(x, x.id))];
    all.forEach((b:any)=>{ const k = txt(b.exerciseName).trim().toLowerCase(); if (k && !seen.has(k)) { seen.add(k); out.push(b); } });
    return out;
  }, [bundle]);
  const libraryFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return library.filter((b:any)=>{
      const eq = txt(b.equipmentName).toLowerCase(); const type = txt(b.type).toLowerCase();
      if (q && ![b.exerciseName, b.equipmentName, b.type, ...toArray(b.targetMuscles)].join(' ').toLowerCase().includes(q)) return false;
      if (filter === 'Tutti') return true;
      if (filter === 'Corpo libero') return type.includes('body') || eq.includes('corpo libero');
      if (filter === 'Macchine') return /machine|macchina|press|lat|leg|row|cavo|pulley/.test(eq);
      if (filter === 'Pesi liberi') return /manub|bilanc|kettlebell/.test(eq);
      if (filter === 'Cardio') return type.includes('cardio') || toArray(b.targetMuscles).includes('Cardio');
      return toArray(b.targetMuscles).some((m:any)=>txt(m).toLowerCase().includes(filter.toLowerCase()));
    });
  }, [library, search, filter]);
  const workouts = useMemo(()=>history.filter((h:any)=>h.kind === 'workout'), [history]);
  const weeklyCount = useMemo(()=>{ const wk = mondayKey(new Date()); return workouts.filter((h:any)=>mondayKey(h.date) === wk).length; }, [workouts]);
  const streak = useMemo(() => {
    const goal = Math.max(1, Number(settings.weeklyGoal)||3);
    const counts:any = {}; workouts.forEach((h:any)=>{ const k = mondayKey(h.date); counts[k] = (counts[k]||0)+1; });
    let n = 0; let cursor = mondayOf(new Date());
    for (let i=0; i<104; i++) {
      const c = counts[localDateKey(cursor)] || 0;
      if (c >= goal) n++; else if (i > 0) break;
      cursor = addDays(cursor, -7);
    }
    return n;
  }, [workouts, settings.weeklyGoal]);
  const live = activeWorkout?.blocks?.[currentIndex] || null;
  const next = useMemo(()=>nextWorkoutFor(bundle, history), [bundle, history]);
  // all'avvio e dopo ogni allenamento seleziona da solo il giorno successivo all'ultimo fatto
  const autoPicked = useRef('');
  useEffect(() => {
    if (!hydrated || !next) return;
    const sig = `${next.programIndex}-${next.dayIndex}-${next.last?.id || ''}`;
    if (autoPicked.current === sig) return;
    autoPicked.current = sig;
    setProgramIndex(next.programIndex); setDayIndex(next.dayIndex);
  }, [hydrated, next]);

  // ---- caricamento + migrazione ----
  useEffect(() => {
    (async () => {
      const {state, source} = await Store.loadState();
      if (state) applyState(state);
      setSaveStatus(s=>({...s, source}));
      if (state) Store.writeSnapshot(state, 'auto');
      setHydrated(true);
    })();
  }, []);

  function applyState(s:any) {
    setBundle(s.bundle || null);
    setProgramIndex(Number(s.programIndex)||0); setDayIndex(Number(s.dayIndex)||0);
    setHistory(toArray(s.history)); setCalendar(s.calendar || {});
    setRequest({...EMPTY_REQUEST, ...(s.request||{}), athlete:{...EMPTY_REQUEST.athlete, ...(s.request?.athlete||{})}, gym:{...EMPTY_REQUEST.gym, ...(s.request?.gym||{})}});
    setSettings({...DEFAULT_SETTINGS, ...(s.settings||{})});
    setBodyMetrics(toArray(s.bodyMetrics)); setProgressPhotos(toArray(s.progressPhotos));
    setActiveWorkout(s.activeWorkout || null);
    setCurrentIndex(Number.isFinite(s.currentIndex) ? s.currentIndex : 0);
    setWorkoutNote(s.workoutNote || ''); setEditingWorkoutId(s.editingWorkoutId || null);
    setBackupDirectoryUri(s.backupDirectoryUri || ''); setLastExternalBackupAt(s.lastExternalBackupAt || '');
    if (Number.isFinite(s.restEndAt) && s.restEndAt > Date.now()) { setRestEndAt(s.restEndAt); setRest(Math.ceil((s.restEndAt-Date.now())/1000)); }
  }

  function currentState() {
    return {
      dataVersion:DATA_VERSION, appVersion:VERSION, savedAt:new Date().toISOString(),
      bundle, programIndex, dayIndex, history, records, calendar, request, settings, bodyMetrics, progressPhotos,
      activeWorkout, currentIndex, workoutNote, editingWorkoutId, restEndAt, backupDirectoryUri, lastExternalBackupAt
    };
  }
  const stateRef = useRef<any>(null); stateRef.current = currentState;

  // ---- salvataggio (debounce) ----
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(async () => {
      const error = await Store.saveState(currentState());
      setSaveStatus(s=>({...s, at:new Date().toISOString(), error}));
    }, 500);
    return () => clearTimeout(t);
  }, [hydrated, bundle, programIndex, dayIndex, history, calendar, request, settings, bodyMetrics, progressPhotos, activeWorkout, currentIndex, workoutNote, editingWorkoutId, restEndAt, backupDirectoryUri, lastExternalBackupAt]);

  // backup esterno automatico (rallentato)
  useEffect(() => {
    if (!hydrated || !backupDirectoryUri) return;
    const t = setTimeout(()=>{ externalBackup(true); }, 4000);
    return () => clearTimeout(t);
  }, [hydrated, backupDirectoryUri, bundle, history, calendar, settings, bodyMetrics]);

  // salvataggio immediato quando l'app va in background
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st !== 'active' && hydrated) Store.saveState(stateRef.current());
      if (st === 'active') { syncRest(); setTick(x=>x+1); }
    });
    return () => sub.remove();
  }, [hydrated, restEndAt]);

  // ---- timer recupero ----
  function onRestFinished() {
    if (restNotified.current) return;
    restNotified.current = true;
    setRestEndAt(null); setRest(0); setRestDone(true);
    if (settingsRef.current.timerHaptics) {
      Vibration.vibrate([0,300,150,300]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
    }
  }
  function syncRest() {
    if (!restEndAt) return;
    const remaining = Math.max(0, Math.ceil((restEndAt - Date.now())/1000));
    setRest(remaining);
    if (remaining <= 0) onRestFinished();
  }
  useEffect(() => {
    if (!restEndAt) return;
    syncRest();
    const id = setInterval(syncRest, 250);
    return () => clearInterval(id);
  }, [restEndAt]);
  useEffect(() => { if (!restDone) return; const t = setTimeout(()=>setRestDone(false), 8000); return () => clearTimeout(t); }, [restDone]);

  function startTimer(seconds:number) {
    const d = Math.max(0, Math.round(num(seconds, 60)));
    restNotified.current = false; setRestDone(false);
    if (!d) { clearRest(); return; }
    const end = Date.now() + d*1000;
    setRestEndAt(end); setRest(d);
    if (settings.timerNotification) {
      const next = live ? live.exerciseName : 'prossima serie';
      scheduleRestEnd(d, `Prossima serie: ${next}`);
    }
  }
  function addRest(delta:number) {
    if (!restEndAt) return startTimer(Math.max(0, delta));
    const end = Math.max(Date.now()+1000, restEndAt + delta*1000);
    setRestEndAt(end); setRest(Math.ceil((end-Date.now())/1000));
    if (settings.timerNotification) scheduleRestEnd((end-Date.now())/1000, `Prossima serie: ${live?.exerciseName || ''}`);
  }
  function clearRest() { restNotified.current = false; setRestEndAt(null); setRest(0); setRestDone(false); cancelRestEnd(); }

  // ---- schermo acceso durante l'allenamento ----
  useEffect(() => {
    if (activeWorkout && settings.keepAwake) activateKeepAwakeAsync('workout').catch(()=>null);
    else deactivateKeepAwake('workout').catch(()=>null);
  }, [!!activeWorkout, settings.keepAwake]);

  // minuti trascorsi aggiornati ogni 30s durante l'allenamento
  useEffect(() => { if (!activeWorkout) return; const id = setInterval(()=>setTick(x=>x+1), 30000); return () => clearInterval(id); }, [!!activeWorkout]);

  // ---- tastiera e tasto indietro Android ----
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', ()=>setKeyboardOpen(true));
    const b = Keyboard.addListener('keyboardDidHide', ()=>setKeyboardOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (sheet) { setSheet(null); return true; }
      if (tab !== 'home') { goTab('home'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [sheet, tab]);

  function goTab(t:Tab) { setTab(t); setSheet(null); requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:false})); }

  // =====================================================================
  // Backup / import / export
  // =====================================================================
  function backupPayload() {
    const s = currentState();
    return {schema:'ai_gym_backup_v2', ...s, exportedAt:new Date().toISOString()};
  }

  async function externalBackup(silent:boolean) {
    if (!backupDirectoryUri) { if (!silent) Alert.alert('Cartella non collegata', 'Collega prima una cartella dati.'); return; }
    try {
      await Store.writeExternalBackup(backupDirectoryUri, backupPayload());
      setLastExternalBackupAt(new Date().toISOString());
      if (!silent) Alert.alert('Backup salvato', 'File aggiornato nella cartella esterna (ultimo + copia del giorno).');
    } catch (e:any) { if (!silent) Alert.alert('Errore backup', String(e?.message || e)); }
  }

  async function connectFolder() {
    try {
      const dir = await Store.pickExternalFolder();
      if (!dir) return;
      setBackupDirectoryUri(dir);
      await Store.writeExternalBackup(dir, backupPayload());
      setLastExternalBackupAt(new Date().toISOString());
      Alert.alert('Cartella collegata', 'L’app aggiorna da sola il backup in questa cartella. Tiene anche una copia per ciascuno degli ultimi 7 giorni.');
    } catch (e:any) { Alert.alert('Errore cartella', String(e?.message || e)); }
  }

  async function applyBackup(data:any, label:string) {
    await Store.writeSnapshot(currentState(), 'pre-restore');
    let incoming = data;
    if (data?.photos) {
      const map = await Store.restorePhotos(data.photos);
      const remap = (u:string) => map[u] || u;
      incoming = clone(data); delete incoming.photos;
      incoming.progressPhotos = toArray(incoming.progressPhotos).map((p:any)=>({...p, uri:remap(p.uri)}));
      toArray(incoming.bundle?.programs).forEach((p:any)=>toArray(p.days).forEach((d:any)=>toArray(d.blocks).forEach((b:any)=>{ b.localImageUri = remap(b.localImageUri); })));
    }
    const m = migrateState(incoming);
    applyState({...m, backupDirectoryUri: backupDirectoryUri || m.backupDirectoryUri, programIndex:0, dayIndex:0});
    goTab('home');
    Alert.alert('Dati ripristinati', `${label}\n${Store.backupDescription(m)}`);
  }

  async function restoreFromFolder() {
    try {
      let dir = backupDirectoryUri;
      if (!dir) { dir = await Store.pickExternalFolder() || ''; if (!dir) return; setBackupDirectoryUri(dir); }
      const data = await Store.readExternalLatest(dir);
      if (!data) return Alert.alert('Backup non trovato', `Nella cartella non c’è ${Store.EXTERNAL_LATEST}.json.`);
      Alert.alert('Ripristinare il backup?', `${Store.backupDescription(data)}\n\nI dati attuali vengono sostituiti (ne salvo prima uno snapshot).`, [
        {text:'Annulla', style:'cancel'}, {text:'Ripristina', onPress:()=>applyBackup(data, 'Dalla cartella esterna')}
      ]);
    } catch (e:any) { Alert.alert('Errore ripristino', String(e?.message || e)); }
  }

  async function importFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({type:['application/json','text/plain','*/*'], copyToCacheDirectory:true});
      if (res.canceled) return;
      const uri = res.assets?.[0]?.uri; if (!uri) throw new Error('File non selezionato.');
      const data = JSON.parse(await Store.readTextFile(uri));
      if (['ai_gym_backup_v1','ai_gym_backup_v2'].includes(data?.schema)) {
        return Alert.alert('File di backup', `${Store.backupDescription(data)}\n\nSostituire i dati attuali oppure unire solo lo storico?`, [
          {text:'Annulla', style:'cancel'},
          {text:'Unisci storico', onPress:()=>mergeImport(data)},
          {text:'Sostituisci', style:'destructive', onPress:()=>applyBackup(data, 'Da file')}
        ]);
      }
      if (data?.schema === 'ai_gym_history_bundle_v2') return mergeImport(data);
      const normalized = normalizeBundle(data);
      const warnings = flattenBlocksAll(normalized).filter(needsAlternatives).length;
      const replace = () => { setBundle(normalized); setProgramIndex(0); setDayIndex(0); goTab('schede'); };
      const add = () => { setBundle((b:any)=>b ? {...b, programs:[...b.programs, ...normalized.programs]} : normalized); goTab('schede'); };
      const msg = `${normalized.programs.length} schede · ${flattenBlocksAll(normalized).length} esercizi${warnings ? `\n⚠ ${warnings} esercizi con meno di 3 alternative` : ''}`;
      if (!bundle) { replace(); return Alert.alert('Scheda importata', msg); }
      Alert.alert('Scheda letta', `${msg}\n\nAggiungere alle schede esistenti o sostituirle? Lo storico non viene toccato.`, [
        {text:'Annulla', style:'cancel'}, {text:'Aggiungi', onPress:add}, {text:'Sostituisci', onPress:replace}
      ]);
    } catch (e:any) { Alert.alert('Errore import', `${String(e?.message || e)}\n\nSchemi supportati: ${BUNDLE_SCHEMAS.join(', ')}, ai_gym_history_bundle_v2.`); }
  }

  async function mergeImport(data:any) {
    await Store.writeSnapshot(currentState(), 'pre-merge');
    const incoming = migrateState({history:[...toArray(data?.workouts), ...toArray(data?.exerciseLogs), ...toArray(data?.history)]}).history;
    setHistory(h=>mergeHistory(h, incoming));
    setBodyMetrics(m=>{ const map = new Map<string,any>(); [...m, ...toArray(data?.bodyMetrics)].forEach((x:any,i:number)=>{ const k = txt(x?.id || `metric-${x?.date||i}`); if (!map.has(k)) map.set(k, x); }); return Array.from(map.values()).sort((a:any,b:any)=>new Date(b.date).getTime()-new Date(a.date).getTime()); });
    goTab('progress');
    Alert.alert('Storico unito', 'Allenamenti e misure sono stati aggiunti senza duplicati. Record e statistiche sono stati ricalcolati.');
  }

  async function share(filename:string, data:any) {
    try {
      const path = await Store.writeShareFile(filename, data);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path, {mimeType:'application/json', dialogTitle:filename});
      else Alert.alert('File creato', path);
    } catch (e:any) { Alert.alert('Errore export', String(e?.message || e)); }
  }
  async function exportFullBackup() { share(`backup_gymcoach_completo_${todayKey()}.json`, await Store.attachPhotos(backupPayload())); }
  function exportHistory() {
    share(`storico_gymcoach_${todayKey()}.json`, {schema:'ai_gym_history_bundle_v2', exportedAt:new Date().toISOString(),
      workouts:history.filter((x:any)=>x.kind==='workout'), exerciseLogs:history.filter((x:any)=>x.kind==='exercise'), records, bodyMetrics, settings});
  }
  function exportRequest() {
    share('richiesta_scheda_gym_coach_v4.json', {...request, schema:'ai_gym_coach_request_v4', createdAt:new Date().toISOString(),
      currentPrograms: toArray(bundle?.programs).map((p:any)=>({title:p.title, days:toArray(p.days).map((d:any)=>d.name)})),
      recentRecords: Object.values(records).slice(0,30).map((r:any)=>({exercise:r.exerciseName, bestWeight:r.bestWeight, estimated1RM:r.estimated1RM, lastWeight:r.lastWeight, lastReps:r.lastReps}))
    });
  }

  function exportRegenRequest(reason:string) {
    const p = program || bundle?.programs?.[0];
    const missing = flattenBlocks(p).filter((b:any)=>toArray(b.alternatives).length < 3).map((b:any)=>b.exerciseName);
    share(`rigenera_scheda_${todayKey()}.json`, {...request, schema:'ai_gym_coach_request_v4', createdAt:new Date().toISOString(),
      purpose:`RIGENERA la scheda esistente mantenendo struttura, giorni ed esercizi. Motivo: ${reason}. Aggiungi almeno 3 alternative reali (array alternatives) a ogni esercizio, targetWeight solo numerico, niente link o alternative dentro execution.`,
      exercisesMissingAlternatives: missing, currentProgram: p,
      recentRecords: Object.values(records).slice(0,30).map((r:any)=>({exercise:r.exerciseName, bestWeight:r.bestWeight, lastWeight:r.lastWeight, lastReps:r.lastReps}))
    });
  }

  async function openSnapshots() { setSnapshots(await Store.listSnapshots()); setSheet({type:'snapshots'}); }
  async function restoreSnapshot(name:string) {
    try { const s = await Store.readSnapshot(name); setSheet(null); applyBackup(s, `Snapshot ${name}`); }
    catch (e:any) { Alert.alert('Errore', String(e?.message || e)); }
  }

  async function resetAll() {
    await Store.writeSnapshot(currentState(), 'pre-reset');
    clearRest();
    applyState(migrateState({}));
    setBundle(null); setRequest(EMPTY_REQUEST); setSettings(DEFAULT_SETTINGS); setActiveWorkout(null); setBackupDirectoryUri('');
    goTab('home');
    Alert.alert('App azzerata', 'Ho salvato uno snapshot dei dati precedenti: puoi recuperarli da Altro → Snapshot interni.');
  }

  // =====================================================================
  // Allenamento live
  // =====================================================================
  function previousLogFor(key:string) { return history.find((h:any)=>h.kind==='exercise' && exerciseKey(h)===key && toArray(h.log).length)?.log || []; }
  function exerciseHistory(key:string) { return history.filter((h:any)=>h.kind==='exercise' && exerciseKey(h)===key); }
  function prepareBlock(b:any) { const key = exerciseKey(b); return {...b, log: defaultLogFor(b, records, previousLogFor(key))}; }

  function liveStats() {
    if (!activeWorkout) return {doneSets:0,totalSets:0,volume:0,doneEx:0,totalEx:0,minutes:0};
    const bl = toArray(activeWorkout.blocks); const all = bl.flatMap((b:any)=>toArray(b.log));
    return {
      doneSets: all.filter((x:any)=>x.done).length, totalSets: all.length,
      volume: Math.round(bl.reduce((a:number,b:any)=>a+logVolume(b.log),0)),
      doneEx: bl.filter((b:any)=>toArray(b.log).some((x:any)=>x.done)).length, totalEx: bl.length,
      minutes: activeWorkout.durationMinutesOverride ? Number(activeWorkout.durationMinutesOverride) : Math.max(0, Math.round((Date.now()-new Date(activeWorkout.startedAt).getTime())/60000))
    };
  }

  function confirmReplaceActive(fn:()=>void) {
    if (!activeWorkout) return fn();
    Alert.alert('Allenamento in corso', 'C’è già una sessione aperta. Vuoi abbandonarla e iniziarne una nuova?', [
      {text:'Annulla', style:'cancel'}, {text:'Riprendi quella', onPress:()=>goTab('live')}, {text:'Nuova', style:'destructive', onPress:fn}
    ]);
  }

  function beginSession(w:any) {
    clearRest(); setActiveWorkout(w); setCurrentIndex(0); setWorkoutNote(w.note || ''); setEditingWorkoutId(w.editingId || null); goTab('live');
  }

  function startWorkout(pIdx = programIndex, dIdx = dayIndex) {
    const p = bundle?.programs?.[pIdx]; const d = p?.days?.[dIdx];
    if (!p) return Alert.alert('Nessuna scheda', 'Importa prima una scheda JSON (Altro → Importa).');
    if (!d || !toArray(d.blocks).length) return Alert.alert('Giorno vuoto', 'Questo giorno non ha esercizi. Aggiungili da Schede.');
    confirmReplaceActive(()=>{
      setProgramIndex(pIdx); setDayIndex(dIdx);
      beginSession({id:`workout-${Date.now()}`, programTitle:p.title, dayName:d.name, startedAt:new Date().toISOString(), blocks:clone(d.blocks).map(prepareBlock)});
    });
  }

  function startFreeWorkout() {
    confirmReplaceActive(()=>{
      beginSession({id:`workout-${Date.now()}`, programTitle:'Allenamento libero', dayName:'Workout libero', startedAt:new Date().toISOString(), blocks:[]});
      setTimeout(()=>setSheet({type:'picker', action:'add'}), 50);
    });
  }

  function startManualWorkout() {
    const date = txt(manualDraft.date).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Alert.alert('Data non valida', 'Usa il formato AAAA-MM-GG, ad esempio 2026-11-01.');
    confirmReplaceActive(()=>{
      const iso = dateFromKey(date).toISOString();
      beginSession({id:`manual-${Date.now()}`, programTitle:'Inserimento manuale', dayName:txt(manualDraft.name,'Allenamento passato'), startedAt:iso, sessionDate:iso,
        durationMinutesOverride:Math.max(1, num(manualDraft.duration,60)), manualEntry:true, note:manualDraft.note, blocks:[]});
      setTimeout(()=>setSheet({type:'picker', action:'add'}), 50);
    });
  }

  function editWorkout(item:any) {
    confirmReplaceActive(()=>beginSession({
      id:item.id, editingId:item.id, programTitle:item.programTitle, dayName:item.dayName, note:item.note,
      startedAt:item.startedAt || item.date, sessionDate:item.date, durationMinutesOverride:item.durationMinutes || 1,
      blocks:clone(toArray(item.exercises)).map((e:any)=>({...e, log:toArray(e.log).map((x:any)=>({...x,
        weightKg:x.weightKg ?? '', reps:x.reps ?? '', durationSec:x.durationSec ? fmt(x.durationSec) : '', distanceKm:x.distanceKm ?? '', rounds:x.rounds ?? '', rpe:x.rpe ?? ''}))}))
    }));
  }

  function repeatWorkout(item:any) {
    confirmReplaceActive(()=>beginSession({
      id:`workout-${Date.now()}`, programTitle:item.programTitle, dayName:item.dayName, startedAt:new Date().toISOString(),
      blocks:clone(toArray(item.exercises)).map((e:any)=>({...e, id:`${exerciseKey(e)}-r${Date.now()}`, baseExerciseId:exerciseKey(e),
        log:toArray(e.log).map((x:any)=>({set:x.set, setType:x.setType || 'work', done:false, weightKg:'', reps:'', durationSec:'', distanceKm:'', rounds:'', rpe:'', note:'',
          hintWeight:x.weightKg ? String(x.weightKg) : '', hintReps:x.reps ? String(x.reps) : '', hintDuration:x.durationSec ? fmt(setDurationValue(x)) : '', hintDistance:x.distanceKm ? String(x.distanceKm) : '', hintRounds:x.rounds ? String(x.rounds) : ''}))}))
    }));
  }

  function mutateLive(fn:(ex:any, copy:any)=>void) {
    if (!activeWorkout) return;
    const copy = clone(activeWorkout); const ex = copy.blocks?.[currentIndex];
    if (!ex) return;
    if (!ex.log) ex.log = defaultLogFor(ex, records);
    fn(ex, copy);
    setActiveWorkout(copy);
  }
  const updateSet = (i:number, key:string, value:string) => mutateLive(ex=>{ ex.log[i] = {...ex.log[i], [key]:value}; });
  function adjustSet(i:number, key:string, delta:number) {
    mutateLive(ex=>{
      const cur = parseWeight(ex.log[i]?.[key]) || parseWeight(ex.log[i]?.[hintKey(key)]) || 0;
      const next = Math.max(0, Math.round((cur+delta)*100)/100);
      ex.log[i] = {...ex.log[i], [key]:String(next)};
    });
  }
  function adjustAll(key:string, delta:number) {
    mutateLive(ex=>{
      ex.log = ex.log.map((x:any)=>{
        if (x.done || x.setType === 'warmup') return x;
        const cur = parseWeight(x[key]) || parseWeight(x[hintKey(key)]) || 0;
        return {...x, [key]:String(Math.max(0, Math.round((cur+delta)*100)/100))};
      });
    });
  }
  function copyPrevSession(i:number) {
    const prev = toArray(previousLogFor(exerciseKey(live))).filter((x:any)=>x.setType !== 'warmup');
    let w = -1; const idx = toArray(live?.log).findIndex((x:any,j:number)=>{ if (x.setType !== 'warmup') w++; return j === i; });
    const p = prev[Math.min(Math.max(0,w), prev.length-1)]; if (!p || idx < 0) return;
    mutateLive(ex=>{ ex.log[i] = {...ex.log[i], weightKg:p.weightKg ? String(p.weightKg) : '', reps:p.reps ? String(p.reps) : '', durationSec:setDurationValue(p) ? fmt(setDurationValue(p)) : '', distanceKm:p.distanceKm ? String(p.distanceKm) : '', rounds:p.rounds ? String(p.rounds) : ''}; });
  }
  function cycleSetType(i:number) { mutateLive(ex=>{ const c = ex.log[i]?.setType || 'work'; ex.log[i] = {...ex.log[i], setType:SET_TYPES[(SET_TYPES.indexOf(c)+1)%SET_TYPES.length]}; }); }
  function copyFromAbove(i:number) {
    mutateLive(ex=>{ const src = ex.log[i-1]; if (!src) return; ex.log[i] = {...ex.log[i], weightKg:src.weightKg, reps:src.reps, durationSec:src.durationSec, distanceKm:src.distanceKm, rounds:src.rounds}; });
  }
  function copyLastSession() {
    const prev = toArray(previousLogFor(exerciseKey(live))).filter((x:any)=>x.setType !== 'warmup');
    if (!prev.length) return Alert.alert('Nessun dato', 'Non c’è una sessione precedente per questo esercizio.');
    mutateLive(ex=>{
      let w = 0;
      ex.log = ex.log.map((x:any)=>{
        if (x.setType === 'warmup' || x.done) return x;
        const p = prev[Math.min(w++, prev.length-1)];
        return {...x, weightKg:p.weightKg ?? '', reps:p.reps ?? '', durationSec:p.durationSec ? fmt(setDurationValue(p)) : '', distanceKm:p.distanceKm ?? '', rounds:p.rounds ?? ''};
      });
    });
  }
  function toggleSet(i:number) {
    const ex = live; if (!ex) return;
    const willBeDone = !ex.log?.[i]?.done;
    mutateLive(e=>{ e.log[i] = willBeDone ? {...fillFromHints(e.log[i]), done:true} : {...e.log[i], done:false}; });
    if (willBeDone) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>null);
      if (settings.autoRest && !activeWorkout?.manualEntry) startTimer(num(ex.restSeconds, settings.defaultRestSeconds || 90));
    }
  }
  function adjustLiveSets(delta:number) {
    mutateLive(ex=>{
      const n = Math.max(1, toArray(ex.log).length + delta);
      if (n > ex.log.length) {
        const last = ex.log[ex.log.length-1] || {};
        while (ex.log.length < n) ex.log.push({...last, set:ex.log.length+1, done:false, rpe:'', note:'', setType:'work',
          weightKg:'', reps:'', durationSec:'', distanceKm:'', rounds:'',
          hintWeight:txt(last.weightKg) || last.hintWeight || '', hintReps:txt(last.reps) || last.hintReps || '', hintDuration:txt(last.durationSec) || last.hintDuration || '',
          hintDistance:txt(last.distanceKm) || last.hintDistance || '', hintRounds:txt(last.rounds) || last.hintRounds || ''});
      } else ex.log = ex.log.slice(0, n);
      ex.sets = ex.log.filter((x:any)=>x.setType !== 'warmup').length || n;
    });
  }
  function addWarmups() {
    if (txt(live?.tracking?.mode) !== 'weight_reps') return Alert.alert('Non applicabile', 'Il riscaldamento automatico vale per esercizi peso + ripetizioni.');
    if (toArray(live.log).some((x:any)=>x.setType==='warmup')) return Alert.alert('Già presente', 'Ci sono già serie di riscaldamento.');
    const first = toArray(live.log).find((x:any)=>x.setType!=='warmup');
    const work = setWeightValue(first) || parseWeight(first?.hintWeight) || parseWeight(suggestedWeightFor(live, records));
    if (!work) return Alert.alert('Peso mancante', 'Inserisci prima il peso di lavoro.');
    mutateLive(ex=>{
      const mk = (p:number, r:number) => ({set:0, weightKg:'', reps:'', hintWeight:String(Math.round(work*p/2.5)*2.5), hintReps:String(r), durationSec:'', distanceKm:'', rounds:'', note:'', rpe:'', setType:'warmup', done:false});
      ex.log = [mk(0.4,10), mk(0.6,5), mk(0.8,3), ...ex.log].map((x:any,i:number)=>({...x, set:i+1}));
    });
  }
  function goToExercise(i:number) {
    if (!activeWorkout?.blocks?.length) return;
    setCurrentIndex(Math.max(0, Math.min(i, activeWorkout.blocks.length-1)));
    requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:true}));
  }
  function moveLive(dir:number) {
    const t = currentIndex + dir;
    if (!activeWorkout || t < 0 || t >= activeWorkout.blocks.length) return;
    const copy = clone(activeWorkout); const [it] = copy.blocks.splice(currentIndex, 1); copy.blocks.splice(t, 0, it);
    setActiveWorkout(copy); setCurrentIndex(t);
  }
  function removeLive() {
    if (!activeWorkout) return;
    Alert.alert('Rimuovere esercizio?', live?.exerciseName || '', [
      {text:'Annulla', style:'cancel'},
      {text:'Rimuovi', style:'destructive', onPress:()=>{ const copy = clone(activeWorkout); copy.blocks.splice(currentIndex,1); setActiveWorkout(copy); setCurrentIndex(Math.max(0, Math.min(currentIndex, copy.blocks.length-1))); }}
    ]);
  }
  function sessionCopy(source:any) {
    const item = clone(source); delete item.log;
    item.baseExerciseId = exerciseKey(source); item.id = `${exerciseKey(source) || 'ex'}-s${Date.now()}`;
    return prepareBlock(item);
  }
  function replaceLive(source:any) {
    if (!activeWorkout) return;
    const copy = clone(activeWorkout); const old = copy.blocks[currentIndex];
    const repl = sessionCopy(source);
    // l'esercizio sostituito conserva l'elenco alternative (così puoi tornare indietro)
    if (!toArray(repl.alternatives).length && old) repl.alternatives = [{...old, log:undefined, reason:'Esercizio originale della scheda'}, ...toArray(old.alternatives).filter((a:any)=>a.exerciseName !== source.exerciseName)];
    copy.blocks[currentIndex] = repl; setActiveWorkout(copy); setSheet(null);
  }
  function addLive(source:any) {
    if (!activeWorkout) return;
    const copy = clone(activeWorkout); copy.blocks.push(sessionCopy(source));
    setActiveWorkout(copy); setCurrentIndex(copy.blocks.length-1); setSheet(null);
  }

  function finishWorkout() {
    if (!activeWorkout) return;
    const done = toArray(activeWorkout.blocks).filter((e:any)=>toArray(e.log).some((x:any)=>x.done));
    if (!done.length) return Alert.alert('Nessuna serie completata', 'Spunta almeno una serie prima di salvare.');
    const editingId = editingWorkoutId;
    const date = activeWorkout.sessionDate || new Date().toISOString();
    const id = activeWorkout.id || `workout-${Date.now()}`;
    const base = editingId ? history.filter((x:any)=>x.id !== editingId && x.workoutId !== editingId) : history;
    const prevRecords = rebuildRecords(base.filter((x:any)=>new Date(x.date).getTime() < new Date(date).getTime()));
    const exercises = done.map((e:any)=>{
      const log = toArray(e.log).map((x:any)=>serializeSet(x, e.tracking));
      const rec = computeRecord({...e, log}, prevRecords[exerciseKey(e)]);
      return {...e, log, completedAt:date, record:rec};
    });
    const minutes = activeWorkout.durationMinutesOverride ? Number(activeWorkout.durationMinutesOverride) : Math.max(1, Math.round((Date.now()-new Date(activeWorkout.startedAt).getTime())/60000));
    const workout = {
      id, kind:'workout', date, startedAt:activeWorkout.startedAt, programTitle:activeWorkout.programTitle, dayName:activeWorkout.dayName,
      exercises, summary:`${exercises.length}/${activeWorkout.blocks.length} esercizi`, note:workoutNote.trim(), durationMinutes:minutes,
      volume:Math.round(exercises.reduce((a:number,e:any)=>a+logVolume(e.log),0)),
      prs: exercises.flatMap((e:any)=>prList(e.exerciseName, e.record)), editedAt: editingId ? new Date().toISOString() : undefined
    };
    const entries = exercises.map((e:any)=>exerciseEntry(workout, e));
    const nextHistory = mergeHistory([workout, ...entries], base);
    setHistory(nextHistory);
    // calendario: segna fatto il piano del giorno
    const dk = localDateKey(date);
    setCalendar((c:any)=>{
      const list = toArray(c[dk]).map((x:any)=>({...x}));
      const idx = list.findIndex((x:any)=>!x.done && x.dayName === workout.dayName);
      if (idx >= 0) list[idx].done = true;
      return {...c, [dk]:list};
    });
    clearRest(); setActiveWorkout(null); setCurrentIndex(0); setWorkoutNote(''); setEditingWorkoutId(null); setSheet(null);
    Store.writeSnapshot({...currentState(), history:nextHistory}, 'auto');
    goTab('progress');
    const prs = workout.prs.length;
    Alert.alert(editingId ? 'Allenamento aggiornato' : 'Allenamento salvato 💪',
      `${workout.summary} · ${minutes} min · volume ${workout.volume} kg${prs ? `\n🏆 ${prs} nuovi record:\n` + workout.prs.slice(0,5).map((p:any)=>`• ${p.exercise}: ${p.type} ${p.value}`).join('\n') : ''}`);
  }

  function discardWorkout() {
    Alert.alert(editingWorkoutId ? 'Annullare la modifica?' : 'Abbandonare l’allenamento?', editingWorkoutId ? 'L’allenamento salvato resta com’era.' : 'Le serie non salvate andranno perse.', [
      {text:'Continua', style:'cancel'},
      {text:editingWorkoutId ? 'Annulla modifica' : 'Abbandona', style:'destructive', onPress:()=>{ clearRest(); setActiveWorkout(null); setEditingWorkoutId(null); setSheet(null); goTab('home'); }}
    ]);
  }

  function deleteWorkout(item:any) {
    Alert.alert('Eliminare allenamento?', `${item.dayName} · ${formatDate(item.date)}\nRecord e statistiche verranno ricalcolati.`, [
      {text:'Annulla', style:'cancel'},
      {text:'Elimina', style:'destructive', onPress:async ()=>{
        await Store.writeSnapshot(currentState(), 'pre-delete');
        setHistory(h=>h.filter((x:any)=>x.id !== item.id && x.workoutId !== item.id));
      }}
    ]);
  }

  // =====================================================================
  // Editor schede
  // =====================================================================
  function mutateBundle(fn:(b:any)=>void) { if (!bundle) return; const copy = clone(bundle); fn(copy); setBundle(copy); }
  const dayBlocks = (b:any) => b.programs[programIndex].days[dayIndex].blocks;

  function updateExercise(i:number, key:string, value:any) {
    mutateBundle(b=>{
      const ex = dayBlocks(b)[i];
      if (key === 'sets') ex.sets = Math.max(1, num(value, 1));
      else if (key === 'restSeconds') ex.restSeconds = Math.max(0, num(value, 60));
      else if (key === 'targetMuscles') ex.targetMuscles = String(value).split(',').map(x=>x.trim()).filter(Boolean);
      else if (key === 'trackingMode') ex.tracking = {...(ex.tracking||{}), mode:value};
      else ex[key] = value;
    });
  }
  function updateAlt(i:number, ai:number, key:string, value:any) {
    mutateBundle(b=>{
      const alt = dayBlocks(b)[i].alternatives[ai];
      if (key === 'sets') alt.sets = Math.max(1, num(value, 1));
      else if (key === 'trackingMode') alt.tracking = {...(alt.tracking||{}), mode:value};
      else alt[key] = value;
    });
  }
  function addAlt(i:number) {
    mutateBundle(b=>{
      const ex = dayBlocks(b)[i];
      ex.alternatives = toArray(ex.alternatives);
      ex.alternatives.push({...normalizeExercise({exerciseName:'Nuova alternativa', sets:ex.sets, reps:ex.reps, restSeconds:ex.restSeconds, tracking:ex.tracking, targetMuscles:ex.targetMuscles}, `${ex.id}-alt-${Date.now()}`), alternatives:[], reason:'Attrezzo occupato'});
    });
  }
  const deleteAlt = (i:number, ai:number) => mutateBundle(b=>{ dayBlocks(b)[i].alternatives.splice(ai,1); });
  const addExercise = () => mutateBundle(b=>{ dayBlocks(b).push(normalizeExercise({exerciseName:'Nuovo esercizio', equipmentName:'', sets:3, reps:'8-12', restSeconds:90}, `custom-${Date.now()}`)); });
  function addFromLibrary(src:any) {
    if (!day) return Alert.alert('Nessun giorno', 'Crea prima una scheda e un giorno.');
    mutateBundle(b=>{ const it = clone(src); it.id = `${exerciseKey(src)||'ex'}-c${Date.now()}`; it.baseExerciseId = exerciseKey(src); dayBlocks(b).push(it); });
    Alert.alert('Aggiunto', `${src.exerciseName} → ${day.name}`);
  }
  const deleteExercise = (i:number) => Alert.alert('Eliminare esercizio?', blocks[i]?.exerciseName || '', [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:()=>mutateBundle(b=>{ dayBlocks(b).splice(i,1); })}]);
  const duplicateExercise = (i:number) => mutateBundle(b=>{ const x = clone(dayBlocks(b)[i]); x.id = `${x.id}-copy-${Date.now()}`; x.exerciseName += ' (copia)'; dayBlocks(b).splice(i+1,0,x); });
  const moveExercise = (i:number, d:number) => mutateBundle(b=>{ const l = dayBlocks(b); const t = i+d; if (t<0 || t>=l.length) return; const [x] = l.splice(i,1); l.splice(t,0,x); });
  const updateCircuit = (i:number, ci:number, k:string, v:string) => mutateBundle(b=>{ const ex = dayBlocks(b)[i]; ex.circuit = toArray(ex.circuit); ex.circuit[ci] = {...ex.circuit[ci], [k]:v}; });
  const addCircuit = (i:number) => mutateBundle(b=>{ const ex = dayBlocks(b)[i]; ex.circuit = [...toArray(ex.circuit), {exerciseName:'Esercizio', reps:'10'}]; });
  const deleteCircuit = (i:number, ci:number) => mutateBundle(b=>{ dayBlocks(b)[i].circuit.splice(ci,1); });
  const updateProgram = (k:string, v:any) => mutateBundle(b=>{ b.programs[programIndex][k] = k === 'durationWeeks' ? num(v,4) : v; });
  const updateDayName = (v:string) => mutateBundle(b=>{ b.programs[programIndex].days[dayIndex].name = v; });

  function newProgram() {
    const b = bundle ? clone(bundle) : {schema:'ai_gym_coach_bundle_v4', createdAt:new Date().toISOString(), athlete:{name:'Marco'}, programs:[]};
    b.programs.push({id:`program-${Date.now()}`, title:'Nuova scheda', durationWeeks:4, goal:'', style:'custom', days:[{name:'Giorno 1', blocks:[]}]});
    setBundle(b); setProgramIndex(b.programs.length-1); setDayIndex(0); setEditMode(true);
  }
  function duplicateProgram() { mutateBundle(b=>{ const p = clone(program); p.id = `program-${Date.now()}`; p.title += ' (copia)'; b.programs.push(p); }); setProgramIndex(bundle.programs.length); setDayIndex(0); }
  function deleteProgram() {
    Alert.alert('Eliminare la scheda?', program?.title, [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:()=>{
      mutateBundle(b=>{ b.programs.splice(programIndex,1); }); setProgramIndex(0); setDayIndex(0);
    }}]);
  }
  function addDay() { mutateBundle(b=>{ const p = b.programs[programIndex]; p.days.push({name:`Giorno ${p.days.length+1}`, blocks:[]}); }); setDayIndex(toArray(program?.days).length); }
  function duplicateDay() { mutateBundle(b=>{ const d = clone(day); d.name += ' (copia)'; d.blocks = toArray(d.blocks).map((x:any,i:number)=>({...x, id:`${x.id}-c${Date.now()}-${i}`})); b.programs[programIndex].days.push(d); }); setDayIndex(toArray(program?.days).length); }
  function deleteDay() {
    Alert.alert('Eliminare il giorno?', day?.name, [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:()=>{
      mutateBundle(b=>{ const p = b.programs[programIndex]; p.days.splice(dayIndex,1); if (!p.days.length) p.days.push({name:'Giorno 1', blocks:[]}); }); setDayIndex(0);
    }}]);
  }

  async function pickPhoto(camera:boolean):Promise<string|null> {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permesso negato', camera ? 'Fotocamera non autorizzata.' : 'Galleria non autorizzata.'); return null; }
      const r = camera ? await ImagePicker.launchCameraAsync({quality:0.7}) : await ImagePicker.launchImageLibraryAsync({quality:0.7, mediaTypes:['images']});
      if (r.canceled || !r.assets?.[0]?.uri) return null;
      return await Store.persistPhoto(r.assets[0].uri, `photo-${Date.now()}`);
    } catch (e:any) { Alert.alert('Errore foto', String(e?.message || e)); return null; }
  }
  async function setExercisePhoto(i:number, camera:boolean) { const uri = await pickPhoto(camera); if (uri) updateExercise(i, 'localImageUri', uri); }
  async function addProgressPhoto() { const uri = await pickPhoto(false); if (uri) setProgressPhotos(p=>[{id:`photo-${Date.now()}`, date:new Date().toISOString(), uri}, ...p]); }

  // =====================================================================
  // Calendario
  // =====================================================================
  function planDay(dateKey:string, pIdx:number, dIdx:number) {
    const p = bundle?.programs?.[pIdx]; const d = p?.days?.[dIdx]; if (!d) return;
    setCalendar((c:any)=>({...c, [dateKey]:[...toArray(c[dateKey]), {programTitle:p.title, programId:p.id, dayName:d.name, dayIndex:dIdx, done:false}]}));
  }
  const setPlanDone = (k:string, i:number, done:boolean) => setCalendar((c:any)=>{ const l = toArray(c[k]).map((x:any)=>({...x})); l[i].done = done; return {...c, [k]:l}; });
  const removePlan = (k:string, i:number) => setCalendar((c:any)=>{ const l = [...toArray(c[k])]; l.splice(i,1); const n = {...c, [k]:l}; if (!l.length) delete n[k]; return n; });
  function startPlanned(it:any) {
    const pIdx = toArray(bundle?.programs).findIndex((p:any)=>p.id === it.programId || p.title === it.programTitle);
    if (pIdx < 0) return Alert.alert('Scheda non trovata', it.programTitle);
    const dIdx = toArray(bundle.programs[pIdx].days).findIndex((d:any)=>d.name === it.dayName);
    startWorkout(pIdx, dIdx >= 0 ? dIdx : 0);
  }

  // =====================================================================
  // Misure corpo
  // =====================================================================
  function saveMetric() {
    if (![metricDraft.weight, metricDraft.waist, metricDraft.chest, metricDraft.arm].some(v=>parseWeight(v))) return Alert.alert('Inserisci almeno una misura', 'Peso, vita, torace o braccio.');
    setBodyMetrics(m=>[{id:`metric-${Date.now()}`, date:new Date().toISOString(), ...metricDraft}, ...m]);
    setMetricDraft({weight:'',waist:'',chest:'',arm:'',note:''}); Keyboard.dismiss();
  }

  function setReq(path:string, value:string) { const [a,b] = path.split('.'); setRequest((r:any)=>({...r, [a]:{...r[a], [b]:value}})); }

  // =====================================================================
  // Grafico per esercizio
  // =====================================================================
  function exerciseChart(key:string, mode:string) {
    return exerciseHistory(key).slice(0,10).reverse().map((h:any)=>{
      const work = toArray(h.log).filter(isWorkSet);
      let value = 0; let display = '';
      if (mode === 'weight_reps') { value = Math.max(0, ...work.map(setWeightValue)); display = `${value}`; }
      else if (mode === 'reps') { value = Math.max(0, ...work.map(setRepsValue)); display = `${value}`; }
      else if (mode === 'duration') { value = Math.max(0, ...work.map(setDurationValue)); display = fmt(value); }
      else if (mode === 'distance_time') { value = Math.max(0, ...work.map(setDistanceValue)); display = `${value}`; }
      else { value = Math.max(0, ...work.map(setRoundsValue)); display = `${value}`; }
      const d = new Date(h.date);
      return {label:`${d.getDate()}/${d.getMonth()+1}`, value, display};
    });
  }

  // =====================================================================
  // RENDER
  // =====================================================================
  const stats = liveStats();
  const headerSub = activeWorkout ? `● In corso: ${activeWorkout.dayName} · ${stats.minutes} min` : (program ? program.title : 'Nessuna scheda caricata');
  const showRestBar = !!activeWorkout && (!!restEndAt || restDone) && !keyboardOpen;

  return (
    <View style={[S.root,{paddingTop:insets.top}]}>
      <StatusBar style="light" />
      <View style={[S.header,{paddingTop:8}]}>
        <View style={S.logo}><Text style={S.logoText}>AI</Text></View>
        <View style={{flex:1}}>
          <Text style={S.title}>Gym Coach Marco</Text>
          <Text style={[S.sub, activeWorkout && {color:C.accent}]} numberOfLines={1}>{headerSub}</Text>
        </View>
        {!!saveStatus.error && <TouchableOpacity onPress={()=>Alert.alert('Salvataggio non riuscito', `${saveStatus.error}\n\nEsporta subito un backup da Altro → Dati.`)}><Icon name="warning" color={C.danger} size={24} /></TouchableOpacity>}
      </View>

      <KeyboardAvoidingView style={{flex:1}} behavior="padding">
        <ScrollView ref={scrollRef} style={{flex:1}} contentContainerStyle={[S.content,{paddingBottom: showRestBar ? 110 : 40}]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {!hydrated && <Empty icon="hourglass-outline" text="Caricamento dati…" />}
          {hydrated && tab === 'home' && renderHome()}
          {hydrated && tab === 'schede' && renderSchede()}
          {hydrated && tab === 'live' && renderLive()}
          {hydrated && tab === 'progress' && renderProgress()}
          {hydrated && tab === 'tools' && renderTools()}
        </ScrollView>
      </KeyboardAvoidingView>

      {showRestBar && <RestBar seconds={rest} finished={restDone && !restEndAt} onAdd={addRest} onSkip={clearRest} onOpen={()=>goTab('live')} />}
      {!keyboardOpen && <TabBar tab={tab} onChange={goTab} liveActive={!!activeWorkout} bottomInset={insets.bottom} />}

      {renderSheets()}
    </View>
  );

  // ---------------------------------------------------------------- HOME
  function renderHome() {
    const weekStart = addDays(mondayOf(new Date()), calWeek*7);
    const days = Array.from({length:7}, (_,i)=>addDays(weekStart, i));
    const doneByDay:any = {}; workouts.forEach((w:any)=>{ const k = localDateKey(w.date); (doneByDay[k] = doneByDay[k] || []).push(w); });
    const selPlans = toArray(calendar[calSelected]);
    const selDone = toArray(doneByDay[calSelected]);
    const last = workouts[0];
    return <View>
      {activeWorkout ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{editingWorkoutId ? 'Modifica in corso' : 'Allenamento in corso'}</Text>
          <Text style={S.heroTitle}>{activeWorkout.dayName}</Text>
          <Text style={S.heroSub}>{stats.doneEx}/{stats.totalEx} esercizi · {stats.doneSets}/{stats.totalSets} serie · {stats.minutes} min</Text>
          <TouchableOpacity style={S.heroBtn} onPress={()=>goTab('live')}><Icon name="play" color={C.accent} size={20} /><Text style={S.heroBtnText}>Riprendi</Text></TouchableOpacity>
        </View>
      ) : bundle && day ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{next?.last && next.programIndex === programIndex && next.dayIndex === dayIndex ? 'Prossimo allenamento' : 'Allenamento scelto'}</Text>
          <Text style={S.heroTitle}>{day.name}</Text>
          <Text style={S.heroSub}>{program.title} · {blocks.length} esercizi · ~{Math.round(blocks.reduce((a:number,b:any)=>a+num(b.sets,0)*(1+num(b.restSeconds,60)/60),0))} min</Text>
          {!!next?.last && <Text style={S.heroSub}>Ultimo fatto: {next.last.dayName} · {formatDate(next.last.date)}</Text>}
          <TouchableOpacity style={S.heroBtn} onPress={()=>startWorkout()}><Icon name="play" color={C.accent} size={20} /><Text style={S.heroBtnText}>Inizia</Text></TouchableOpacity>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:12}}>
            {toArray(program.days).map((d:any,i:number)=><TouchableOpacity key={i} onPress={()=>setDayIndex(i)} style={{paddingHorizontal:12,paddingVertical:7,borderRadius:999,marginRight:6,backgroundColor:i===dayIndex ? C.accentInk : 'rgba(0,0,0,0.12)'}}>
              <Text style={{fontWeight:'900',fontSize:12,color:i===dayIndex ? C.accent : C.accentInk}}>{d.name}</Text>
            </TouchableOpacity>)}
          </ScrollView>
        </View>
      ) : (
        <Card title="Inizia">
          <Text style={S.body}>Importa una scheda generata con ChatGPT oppure parti con un allenamento libero.</Text>
          <View style={S.row}>
            <Btn flex icon="download-outline" text="Importa scheda" onPress={importFile} />
            <Btn flex variant="secondary" icon="flash-outline" text="Libero" onPress={startFreeWorkout} />
          </View>
        </Card>
      )}
      {!activeWorkout && bundle && <View style={[S.row,{marginTop:0,marginBottom:12}]}><Btn flex variant="secondary" icon="flash-outline" text="Allenamento libero" onPress={startFreeWorkout} /></View>}

      <View style={S.kpis}>
        <Kpi label="questa settimana" value={`${weeklyCount}/${settings.weeklyGoal}`} accent={weeklyCount >= settings.weeklyGoal} />
        <Kpi label="settimane ok" value={streak} />
        <Kpi label="allenamenti" value={workouts.length} />
      </View>

      <Card title="Calendario" right={<View style={{flexDirection:'row',gap:6}}>
        <TouchableOpacity onPress={()=>setCalWeek(w=>w-1)} hitSlop={8}><Icon name="chevron-back" /></TouchableOpacity>
        <TouchableOpacity onPress={()=>{ setCalWeek(0); setCalSelected(todayKey()); }} hitSlop={8}><Text style={S.accentText}>Oggi</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>setCalWeek(w=>w+1)} hitSlop={8}><Icon name="chevron-forward" /></TouchableOpacity>
      </View>}>
        <View style={S.week}>
          {days.map(d=>{ const k = localDateKey(d); const plans = toArray(calendar[k]); const dn = toArray(doneByDay[k]).length;
            return <TouchableOpacity key={k} onPress={()=>setCalSelected(k)} style={[S.dayCell, k===todayKey() && S.dayCellToday, k===calSelected && S.dayCellSel]}>
              <Text style={S.dayName}>{weekdayShort(d)}</Text><Text style={S.dayNum}>{d.getDate()}</Text>
              <View style={S.dayDots}>{Array.from({length:Math.min(3,dn)}).map((_,i)=><View key={'d'+i} style={S.dotDone} />)}{plans.filter((p:any)=>!p.done).slice(0,2).map((_:any,i:number)=><View key={'p'+i} style={S.dotPlan} />)}</View>
            </TouchableOpacity>; })}
        </View>
        <Text style={S.sectionSub}>{formatDate(dateFromKey(calSelected))}</Text>
        {selDone.map((w:any)=><View key={w.id} style={[S.between,{paddingVertical:4}]}><Text style={S.body}>✓ {w.dayName}</Text><Text style={S.tiny}>{w.durationMinutes} min · {w.volume ?? Math.round(workoutVolume(w))} kg</Text></View>)}
        {selPlans.map((it:any,i:number)=><View key={i} style={[S.listItem,{marginTop:6}]}>
          <Text style={S.itemTitle}>{it.done ? '✓ ' : '○ '}{it.dayName}</Text><Text style={S.muted}>{it.programTitle}</Text>
          <View style={S.row}>
            {!it.done && calSelected === todayKey() && <Btn small icon="play" text="Inizia" onPress={()=>startPlanned(it)} />}
            <Btn small variant="secondary" text={it.done ? 'Da fare' : 'Fatto'} onPress={()=>setPlanDone(calSelected, i, !it.done)} />
            <Btn small variant="danger" icon="trash-outline" onPress={()=>removePlan(calSelected, i)} />
          </View>
        </View>)}
        {!selDone.length && !selPlans.length && <Text style={S.muted}>Niente in programma.</Text>}
        {program && <>
          <Text style={[S.label,{marginTop:10}]}>Pianifica in questa data</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {toArray(program.days).map((d:any,i:number)=><Chip key={i} icon="add" label={d.name} onPress={()=>planDay(calSelected, programIndex, i)} />)}
          </ScrollView>
        </>}
      </Card>

      <Card title="Ultima sessione">
        {!last ? <Text style={S.muted}>Ancora nessun allenamento salvato.</Text> : <View>
          <Text style={S.itemTitle}>{last.dayName}</Text>
          <Text style={S.muted}>{formatDate(last.date)} · {last.summary} · {last.durationMinutes || '-'} min · {last.volume ?? Math.round(workoutVolume(last))} kg</Text>
          {!!toArray(last.prs).length && <Text style={[S.prBadge,{marginTop:6}]}>🏆 {last.prs.length} record</Text>}
          {!!last.note && <Text style={S.note}>“{last.note}”</Text>}
          <View style={S.row}>
            <Btn small variant="secondary" icon="repeat" text="Ripeti" onPress={()=>repeatWorkout(last)} />
            <Btn small variant="secondary" icon="stats-chart-outline" text="Progressi" onPress={()=>goTab('progress')} />
          </View>
        </View>}
      </Card>
    </View>;
  }

  // ---------------------------------------------------------------- SCHEDE
  function renderSchede() {
    const missingAlt = blocks.filter(needsAlternatives).length;
    return <View>
      <Card title="Le mie schede" right={<Btn small variant="secondary" icon="download-outline" text="Importa" onPress={importFile} />}>
        {!bundle && <Empty icon="document-text-outline" text="Nessuna scheda. Importa il JSON generato da ChatGPT oppure creane una a mano." />}
        {toArray(bundle?.programs).map((p:any,i:number)=><TouchableOpacity key={p.id+i} style={[S.listItem, i===programIndex && S.listActive]} onPress={()=>{ setProgramIndex(i); setDayIndex(0); }}>
          <Text style={S.itemTitle}>{p.title}</Text>
          <Text style={S.muted}>{toArray(p.days).length} giorni · {flattenBlocks(p).length} esercizi{p.durationWeeks ? ` · ${p.durationWeeks} sett.` : ''}</Text>
          {!!p.goal && <Text style={S.tiny} numberOfLines={2}>{p.goal}</Text>}
        </TouchableOpacity>)}
        <View style={S.row}><Btn small variant="secondary" icon="add" text="Nuova scheda" onPress={newProgram} /></View>
      </Card>

      {program && <Card title={day?.name || 'Giorni'} right={<Btn small variant={editMode ? 'primary' : 'secondary'} icon={editMode ? 'checkmark' : 'create-outline'} text={editMode ? 'Fine' : 'Modifica'} onPress={()=>setEditMode(!editMode)} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {toArray(program.days).map((d:any,i:number)=><Chip key={i} label={d.name} active={i===dayIndex} onPress={()=>setDayIndex(i)} />)}
        </ScrollView>
        <Text style={[S.muted,{marginTop:8}]}>{blocks.length} esercizi · {blocks.reduce((a:number,b:any)=>a+num(b.sets,0),0)} serie totali</Text>
        {editMode && <View style={[S.listItem,{marginTop:10}]}>
          <Field label="Titolo scheda" value={program.title} onChange={(v:string)=>updateProgram('title', v)} />
          <Field label="Obiettivo" value={program.goal} onChange={(v:string)=>updateProgram('goal', v)} multi />
          <View style={{flexDirection:'row',gap:8}}>
            <Field style={{flex:1}} label="Stile" value={program.style} onChange={(v:string)=>updateProgram('style', v)} />
            <Field style={{flex:1}} label="Settimane" numeric value={String(program.durationWeeks)} onChange={(v:string)=>updateProgram('durationWeeks', v)} />
          </View>
          <Field label="Nome giorno" value={day?.name} onChange={updateDayName} />
          <View style={S.row}>
            <Btn small variant="secondary" icon="add" text="Giorno" onPress={addDay} />
            <Btn small variant="secondary" icon="copy-outline" text="Duplica giorno" onPress={duplicateDay} />
            <Btn small variant="danger" icon="trash-outline" text="Giorno" onPress={deleteDay} />
            <Btn small variant="secondary" icon="copy-outline" text="Duplica scheda" onPress={duplicateProgram} />
            <Btn small variant="danger" icon="trash-outline" text="Scheda" onPress={deleteProgram} />
          </View>
        </View>}
        {missingAlt > 0 && <><Warn text={`${missingAlt} esercizi hanno meno di 3 alternative. Rigenera la scheda con ChatGPT oppure aggiungile in Modifica.`} />
          <Btn small variant="secondary" icon="paper-plane-outline" text="Rigenera scheda con ChatGPT" onPress={()=>exportRegenRequest('alternative mancanti')} /></>}
        <View style={S.row}>
          <Btn flex icon="play" text="Inizia" onPress={()=>startWorkout()} />
          <Btn flex variant="secondary" icon="calendar-outline" text="Pianifica oggi" onPress={()=>{ planDay(todayKey(), programIndex, dayIndex); Alert.alert('Pianificato', `${day?.name} · oggi`); }} />
        </View>
        <View style={{marginTop:10}}>
          {!blocks.length && <Empty icon="barbell-outline" text="Giorno vuoto: aggiungi esercizi dalla libreria qui sotto." />}
          {blocks.map((b:any,i:number)=><ExerciseCard key={b.id+'-'+i} block={b} index={i} edit={editMode} record={records[exerciseKey(b)]}
            onPress={()=>!editMode && setSheet({type:'exercise', block:b})}
            onUpdate={updateExercise} onDelete={deleteExercise} onDuplicate={duplicateExercise} onMove={moveExercise}
            onGallery={()=>setExercisePhoto(i,false)} onCamera={()=>setExercisePhoto(i,true)}
            onCircuitUpdate={updateCircuit} onCircuitAdd={addCircuit} onCircuitDelete={deleteCircuit}
            onAltUpdate={updateAlt} onAltAdd={addAlt} onAltDelete={deleteAlt} />)}
        </View>
        {editMode && <View style={S.row}><Btn flex variant="secondary" icon="add" text="Esercizio vuoto" onPress={addExercise} /></View>}
      </Card>}

      <Card title="Libreria esercizi">
        {renderLibraryList((b:any)=>setSheet({type:'exercise', block:b}), 40)}
      </Card>
    </View>;
  }

  function renderLibraryList(onPick:(b:any)=>void, limit:number, rightLabel?:string) {
    return <View>
      <TextInput style={S.input} value={search} placeholder="Cerca esercizio, muscolo o attrezzo" placeholderTextColor={C.faint} onChangeText={setSearch} />
      <ChipRow options={LIBRARY_FILTERS} value={filter} onChange={setFilter} />
      {!libraryFiltered.length && <Text style={[S.muted,{marginTop:10}]}>Nessun esercizio trovato.</Text>}
      {libraryFiltered.slice(0,limit).map((b:any,i:number)=><TouchableOpacity key={(exerciseKey(b)||b.exerciseName)+i} onPress={()=>onPick(b)} style={[S.exRow,{paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border,alignItems:'center'}]}>
        <ExerciseImage block={b} />
        <View style={{flex:1}}>
          <Text style={S.itemTitle}>{b.exerciseName}</Text>
          <Text style={S.muted} numberOfLines={1}>{b.equipmentName || 'Corpo libero'} · {toArray(b.targetMuscles).join(', ') || '—'}</Text>
          {!!records[exerciseKey(b)]?.bestWeight && <Text style={S.tiny}>Record {records[exerciseKey(b)].bestWeight} kg</Text>}
        </View>
        {rightLabel ? <Text style={S.accentText}>{rightLabel}</Text> : <Icon name="chevron-forward" color={C.muted} />}
      </TouchableOpacity>)}
    </View>;
  }

  // ---------------------------------------------------------------- LIVE
  function renderLive() {
    if (!activeWorkout) return <Card title="Allenamento">
      <Empty icon="barbell-outline" text="Nessun allenamento attivo." />
      {program && <>
        <Text style={S.sectionSub}>{program.title}</Text>
        {toArray(program.days).map((d:any,i:number)=><TouchableOpacity key={i} style={S.listItem} onPress={()=>startWorkout(programIndex, i)}>
          <View style={S.between}><View style={{flex:1}}><Text style={S.itemTitle}>{d.name}</Text><Text style={S.muted}>{toArray(d.blocks).length} esercizi</Text></View><Icon name="play-circle" size={30} color={C.accent} /></View>
        </TouchableOpacity>)}
      </>}
      <View style={S.row}><Btn flex variant="secondary" icon="flash-outline" text="Allenamento libero" onPress={startFreeWorkout} /></View>
    </Card>;

    const ex = live;
    const rec = ex ? records[exerciseKey(ex)] : null;
    const prevLog = ex ? previousLogFor(exerciseKey(ex)) : [];
    const prevWork = toArray(prevLog).filter((x:any)=>x.setType !== 'warmup');
    const exDone = ex && toArray(ex.log).length > 0 && toArray(ex.log).every((x:any)=>x.done);
    const isLast = currentIndex >= activeWorkout.blocks.length - 1;
    const mode = txt(ex?.tracking?.mode, 'weight_reps');
    const prevText = (i:number) => {
      const p = prevWork[i]; if (!p) return '';
      if (mode==='weight_reps') return `${setWeightValue(p)||'-'}×${setRepsValue(p)||'-'}`;
      if (mode==='reps') return `${setRepsValue(p)}`;
      if (mode==='duration') return fmt(setDurationValue(p));
      if (mode==='distance_time') return `${setDistanceValue(p)} km`;
      return `${setRoundsValue(p)} r`;
    };

    return <View>
      {activeWorkout.manualEntry && <Warn icon="time-outline" text={`Inserimento manuale del ${formatDate(activeWorkout.sessionDate)} · ${activeWorkout.durationMinutesOverride} min. Il timer non parte.`} />}
      {editingWorkoutId && <Warn icon="create-outline" text={`Stai modificando l’allenamento del ${formatDate(activeWorkout.sessionDate)}. Data e durata originali restano invariate.`} />}
      <View style={S.liveStats}>
        <View><Text style={S.liveStatBig}>{stats.minutes}′</Text><Text style={S.liveStatLabel}>durata</Text></View>
        <View><Text style={S.liveStatBig}>{stats.doneSets}/{stats.totalSets}</Text><Text style={S.liveStatLabel}>serie</Text></View>
        <View><Text style={S.liveStatBig}>{stats.doneEx}/{stats.totalEx}</Text><Text style={S.liveStatLabel}>esercizi</Text></View>
        <View><Text style={S.liveStatBig}>{stats.volume}</Text><Text style={S.liveStatLabel}>kg volume</Text></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:10}} keyboardShouldPersistTaps="handled">
        {activeWorkout.blocks.map((b:any,i:number)=>{ const all = toArray(b.log).length && toArray(b.log).every((x:any)=>x.done);
          return <TouchableOpacity key={b.id+'-'+i} onPress={()=>goToExercise(i)} style={[S.jump, all && S.jumpDone, i===currentIndex && S.jumpActive]}>
            {all ? <Icon name="checkmark-circle" size={14} color={i===currentIndex ? C.accentInk : C.accent} /> : null}
            <Text style={[S.jumpText, i===currentIndex && S.jumpTextActive]} numberOfLines={1}>{i+1}. {b.exerciseName}</Text>
          </TouchableOpacity>; })}
        <TouchableOpacity onPress={()=>setSheet({type:'picker', action:'add'})} style={S.jump}><Icon name="add" size={16} color={C.accent} /><Text style={S.jumpText}>Esercizio</Text></TouchableOpacity>
      </ScrollView>

      {!ex ? <Card><Empty icon="add-circle-outline" text="Aggiungi il primo esercizio." /><Btn icon="add" text="Scegli dalla libreria" onPress={()=>setSheet({type:'picker', action:'add'})} /></Card> :
      <Card>
        <ExerciseImage block={ex} big />
        <View style={S.between}>
          <View style={{flex:1}}>
            <Text style={S.tiny}>ESERCIZIO {currentIndex+1} DI {activeWorkout.blocks.length}{ex.supersetGroup ? ` · SUPERSET ${ex.supersetGroup}` : ''}</Text>
            <Text style={S.h2}>{ex.exerciseName}</Text>
            <Text style={S.muted}>{ex.equipmentName || 'Corpo libero'}{ex.brand && !txt(ex.equipmentName).toLowerCase().includes(txt(ex.brand).toLowerCase()) ? ` · ${ex.brand}` : ''}</Text>
          </View>
          <TouchableOpacity onPress={()=>setSheet({type:'exercise', block:ex})} hitSlop={10}><Icon name="stats-chart" size={22} color={C.accent} /></TouchableOpacity>
        </View>
        <MuscleChips muscles={ex.targetMuscles} />

        <View style={[S.targetBox,{flexDirection:'row',flexWrap:'wrap',gap:14}]}>
          <View><Text style={S.tiny}>OBIETTIVO</Text><Text style={S.itemTitle}>{ex.sets} × {ex.reps || '—'}</Text></View>
          <View><Text style={S.tiny}>RECUPERO</Text><Text style={S.itemTitle}>{ex.restSeconds}s</Text></View>
          {mode==='weight_reps' && !!rec?.nextSuggestedWeight && <View><Text style={S.tiny}>SUGGERITO</Text><Text style={[S.itemTitle,{color:C.accent}]}>{rec.nextSuggestedWeight} kg</Text></View>}
          {mode==='weight_reps' && !!rec?.bestWeight && <View><Text style={S.tiny}>RECORD</Text><Text style={S.itemTitle}>{rec.bestWeight} kg</Text></View>}
          {mode!=='weight_reps' && !!rec && <View><Text style={S.tiny}>MIGLIORE</Text><Text style={S.itemTitle}>{mode==='duration' ? fmt(rec.bestDurationSec) : mode==='distance_time' ? `${rec.bestDistanceKm} km` : mode==='reps' ? rec.bestReps : rec.bestRounds}</Text></View>}
        </View>
        {mode==='weight_reps' && !!rec?.reason && <Text style={[S.tiny,{marginTop:4}]}>{rec.reason}</Text>}

        <SetTable mode={mode} log={ex.log} prevText={prevText} showRpe={settings.showRpe}
          onUpdate={updateSet} onToggle={toggleSet} onCycle={cycleSetType} onCopyPrev={copyPrevSession} />
        <Text style={[S.tiny,{marginTop:4}]}>Il grigio è il valore suggerito: tocca ✓ per usarlo, oppure scrivi il tuo. Tocca il numero per riscaldamento/drop/cedimento, tocca “prima” per copiare l’ultima volta.</Text>

        <View style={S.row}>
          <Btn small variant="secondary" icon="add" text="Serie" onPress={()=>adjustLiveSets(1)} />
          <Btn small variant="secondary" icon="remove" text="Serie" onPress={()=>adjustLiveSets(-1)} />
          {mode==='weight_reps' && <Btn small variant="secondary" text="−2,5 kg" onPress={()=>adjustAll('weightKg',-2.5)} />}
          {mode==='weight_reps' && <Btn small variant="secondary" text="+2,5 kg" onPress={()=>adjustAll('weightKg',2.5)} />}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:12}} keyboardShouldPersistTaps="handled">
          <Chip icon="swap-horizontal" label={`Alternative (${toArray(ex.alternatives).length})`} onPress={()=>setSheet({type:'picker', action:'replace'})} />
          <Chip icon="time-outline" label="Come l’ultima volta" onPress={copyLastSession} />
          {mode==='weight_reps' && <Chip icon="flame-outline" label="Riscaldamento" onPress={addWarmups} />}
          <Chip icon="timer-outline" label={`Timer ${ex.restSeconds}s`} onPress={()=>startTimer(num(ex.restSeconds, settings.defaultRestSeconds))} />
          <Chip icon="remove" label="15s" onPress={()=>mutateLive(e=>{ e.restSeconds = Math.max(0, num(e.restSeconds,60)-15); })} />
          <Chip icon="add" label="15s" onPress={()=>mutateLive(e=>{ e.restSeconds = num(e.restSeconds,60)+15; })} />
          <Chip icon="arrow-up" label="Sposta" onPress={()=>moveLive(-1)} />
          <Chip icon="arrow-down" label="Sposta" onPress={()=>moveLive(1)} />
          <Chip icon="trash-outline" label="Rimuovi" danger onPress={removeLive} />
        </ScrollView>

        {(!!ex.execution || !!ex.notes || !!ex.videoUrl || !!ex.setup) && <View style={[S.targetBox,{marginTop:12}]}>
          <Text style={S.itemTitle}>Scheda tecnica{ex.model || ex.brand ? ` · ${[ex.brand, ex.line, ex.model].filter(Boolean).join(' ')}` : ''}</Text>
          <TechSheet block={ex} stripUrls={stripUrls} />
          {!!ex.videoUrl && <TouchableOpacity onPress={()=>Linking.openURL(ex.videoUrl).catch(()=>null)} style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:8}}>
            <Icon name="logo-youtube" color={C.danger} size={20} /><Text style={S.linkText}>Guarda il video</Text>
          </TouchableOpacity>}
        </View>}
        {toArray(ex.circuit).length > 0 && <View style={S.targetBox}>
          <Text style={S.tiny}>CIRCUITO</Text>
          {toArray(ex.circuit).map((c:any,i:number)=><Text key={i} style={S.body}>• {c.exerciseName} — {c.reps}</Text>)}
        </View>}
        <TextInput style={[S.input,{marginTop:10,fontSize:13}]} value={txt(ex.sessionNote)} placeholder="Nota su questo esercizio (sella, impugnatura, sensazioni…)" placeholderTextColor={C.faint}
          onChangeText={(v:string)=>mutateLive(e=>{ e.sessionNote = v; })} multiline />
      </Card>}

      <View style={S.rowNoWrap}>
        <Btn flex variant="secondary" icon="chevron-back" text="Prec." disabled={currentIndex===0} onPress={()=>goToExercise(currentIndex-1)} />
        {isLast || !ex
          ? <Btn flex icon="flag" text="Termina" onPress={()=>setSheet({type:'finish'})} />
          : <Btn flex variant={exDone ? 'primary' : 'secondary'} icon="chevron-forward" text="Succ." onPress={()=>goToExercise(currentIndex+1)} />}
      </View>
      <View style={S.rowNoWrap}>
        {!isLast && ex && <Btn flex variant="ghost" icon="flag-outline" text="Termina" onPress={()=>setSheet({type:'finish'})} />}
        <Btn flex variant="danger" icon="close" text={editingWorkoutId ? 'Annulla modifica' : 'Abbandona'} onPress={discardWorkout} />
      </View>
    </View>;
  }

  // ---------------------------------------------------------------- PROGRESSI
  function renderProgress() {
    const cutoff = Date.now() - 30*86400000;
    const last30 = workouts.filter((w:any)=>new Date(w.date).getTime() >= cutoff);
    const weeks = Array.from({length:8}, (_,i)=>{ const start = addDays(mondayOf(new Date()), -7*(7-i)); const k = localDateKey(start);
      const n = workouts.filter((w:any)=>mondayKey(w.date) === k).length; return {label:`${start.getDate()}/${start.getMonth()+1}`, value:n, display:String(n), highlight:n >= settings.weeklyGoal}; });
    const volumes = workouts.slice(0,10).reverse().map((w:any)=>{ const d = new Date(w.date); const v = w.volume ?? workoutVolume(w); return {label:`${d.getDate()}/${d.getMonth()+1}`, value:v, display:v >= 1000 ? `${(v/1000).toFixed(1)}k` : String(Math.round(v))}; });
    const muscle:any = {};
    history.filter((h:any)=>h.kind==='exercise' && new Date(h.date).getTime() >= Date.now()-7*86400000).forEach((h:any)=>{
      const n = toArray(h.log).filter(isWorkSet).length; toArray(h.muscles).forEach((m:any)=>{ muscle[txt(m)||'Altro'] = (muscle[txt(m)||'Altro']||0) + n; });
    });
    const muscleData = Object.entries(muscle).sort((a:any,b:any)=>b[1]-a[1]).slice(0,10).map(([label,value]:any)=>({label, value, display:String(value)}));
    const recs = Object.entries(records).map(([id,r]:any)=>({id, ...r})).sort((a:any,b:any)=>(b.estimated1RM||b.bestDurationSec||0)-(a.estimated1RM||a.bestDurationSec||0));
    const weightSeries = bodyMetrics.filter((m:any)=>parseWeight(m.weight)).slice(0,10).reverse().map((m:any)=>{ const d = new Date(m.date); return {label:`${d.getDate()}/${d.getMonth()+1}`, value:parseWeight(m.weight), display:String(parseWeight(m.weight))}; });

    return <View>
      <View style={S.kpis}>
        <Kpi label="ultimi 30 gg" value={last30.length} />
        <Kpi label="minuti 30 gg" value={last30.reduce((a:number,w:any)=>a+(Number(w.durationMinutes)||0),0)} />
        <Kpi label="PR 30 gg" value={last30.reduce((a:number,w:any)=>a+toArray(w.prs).length,0)} accent />
      </View>

      <Card title="Allenamenti per settimana"><ColumnChart data={weeks} /><Text style={S.tiny}>In giallo le settimane con obiettivo ({settings.weeklyGoal}) raggiunto · {streak} settimane consecutive.</Text></Card>
      <Card title="Volume per sessione (kg)">{volumes.length ? <ColumnChart data={volumes} /> : <Text style={S.muted}>Nessun allenamento.</Text>}</Card>
      <Card title="Serie per muscolo · 7 giorni">{muscleData.length ? <BarList data={muscleData} /> : <Text style={S.muted}>I dati compariranno dopo gli allenamenti.</Text>}</Card>

      <Card title="Record personali">
        {!recs.length && <Text style={S.muted}>I record compariranno dopo i primi allenamenti.</Text>}
        {recs.slice(0,25).map((r:any)=>{
          const ex = library.find((b:any)=>exerciseKey(b) === r.id) || {id:r.id, exerciseName:r.exerciseName || r.id, tracking:{mode:r.trackingMode}};
          const line = r.trackingMode === 'weight_reps' ? `${r.bestWeight} kg · 1RM ${r.estimated1RM} kg · ultima ${r.lastWeight}×${r.lastReps}`
            : r.trackingMode === 'reps' ? `max ${r.bestReps} rip.`
            : r.trackingMode === 'duration' ? `max ${fmt(r.bestDurationSec)}`
            : r.trackingMode === 'distance_time' ? `max ${r.bestDistanceKm} km · ${fmt(r.bestDurationSec)}`
            : `max ${r.bestRounds} round`;
          return <TouchableOpacity key={r.id} onPress={()=>setSheet({type:'exercise', block:ex})} style={[S.between,{paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border}]}>
            <View style={{flex:1}}><Text style={S.itemTitle}>{ex.exerciseName}</Text><Text style={S.muted}>{line} · {r.sessions} sessioni</Text></View>
            <Icon name="trending-up" color={C.accent} />
          </TouchableOpacity>;
        })}
      </Card>

      <Card title="Storico allenamenti">
        {!workouts.length && <Empty icon="calendar-outline" text="Nessun allenamento salvato." />}
        {workouts.slice(0,60).map((h:any)=>{
          const open = expanded === h.id;
          return <View key={h.id} style={S.listItem}>
            <TouchableOpacity onPress={()=>setExpanded(open ? null : h.id)} style={S.between}>
              <View style={{flex:1}}>
                <Text style={S.itemTitle}>{h.dayName || 'Allenamento'}</Text>
                <Text style={S.muted}>{formatDate(h.date)} · {h.durationMinutes || '-'} min · {h.volume ?? Math.round(workoutVolume(h))} kg</Text>
              </View>
              {!!toArray(h.prs).length && <Text style={S.prBadge}>🏆 {h.prs.length}</Text>}
              <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.muted} />
            </TouchableOpacity>
            {open && <View style={{marginTop:8}}>
              <Text style={S.tiny}>{h.programTitle} · {h.summary}{h.editedAt ? ' · modificato' : ''}</Text>
              {toArray(h.exercises).map((e:any,i:number)=><Text key={i} style={[S.body,{marginTop:4}]}>• {e.exerciseName}: <Text style={{color:C.muted}}>{bestSetSummary(e.log, e.tracking?.mode)}{e.sessionNote ? ` · ${e.sessionNote}` : ''}</Text></Text>)}
              {toArray(h.prs).map((p:any,i:number)=><Text key={'pr'+i} style={[S.tiny,{color:C.gold}]}>🏆 {p.exercise} · {p.type} {p.value}</Text>)}
              {!!h.note && <Text style={S.note}>{h.note}</Text>}
              <View style={S.row}>
                <Btn small variant="secondary" icon="create-outline" text="Modifica" onPress={()=>editWorkout(h)} />
                <Btn small variant="secondary" icon="repeat" text="Ripeti" onPress={()=>repeatWorkout(h)} />
                <Btn small variant="danger" icon="trash-outline" text="Elimina" onPress={()=>deleteWorkout(h)} />
              </View>
            </View>}
          </View>;
        })}
      </Card>

      <Card title="Aggiungi allenamento passato">
        <Text style={S.muted}>Data e durata qui, poi esercizi e serie nella schermata Allenamento.</Text>
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:3}} label="Data (AAAA-MM-GG)" value={manualDraft.date} onChange={(v:string)=>setManualDraft({...manualDraft,date:v})} />
          <Field style={{flex:2}} label="Minuti" numeric value={manualDraft.duration} onChange={(v:string)=>setManualDraft({...manualDraft,duration:v})} />
        </View>
        <Field label="Nome" value={manualDraft.name} onChange={(v:string)=>setManualDraft({...manualDraft,name:v})} />
        <Field label="Nota" value={manualDraft.note} onChange={(v:string)=>setManualDraft({...manualDraft,note:v})} />
        <View style={S.row}><Btn flex icon="add" text="Inserisci esercizi e serie" onPress={startManualWorkout} /></View>
      </Card>

      <Card title="Corpo">
        {weightSeries.length > 1 && <><Text style={S.label}>Peso (kg)</Text><ColumnChart data={weightSeries} height={100} /></>}
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Peso kg" numeric value={metricDraft.weight} onChange={(v:string)=>setMetricDraft({...metricDraft,weight:v})} />
          <Field style={{flex:1}} label="Vita cm" numeric value={metricDraft.waist} onChange={(v:string)=>setMetricDraft({...metricDraft,waist:v})} />
        </View>
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Torace cm" numeric value={metricDraft.chest} onChange={(v:string)=>setMetricDraft({...metricDraft,chest:v})} />
          <Field style={{flex:1}} label="Braccio cm" numeric value={metricDraft.arm} onChange={(v:string)=>setMetricDraft({...metricDraft,arm:v})} />
        </View>
        <Field label="Nota" value={metricDraft.note} onChange={(v:string)=>setMetricDraft({...metricDraft,note:v})} />
        <View style={S.row}><Btn flex icon="save-outline" text="Salva misure" onPress={saveMetric} /></View>
        {bodyMetrics.slice(0,6).map((m:any)=><View key={m.id} style={[S.between,{paddingVertical:8,borderBottomWidth:1,borderBottomColor:C.border}]}>
          <View style={{flex:1}}><Text style={S.itemTitle}>{formatDate(m.date)}</Text><Text style={S.muted}>{[m.weight && `${m.weight} kg`, m.waist && `vita ${m.waist}`, m.chest && `torace ${m.chest}`, m.arm && `braccio ${m.arm}`, m.note].filter(Boolean).join(' · ')}</Text></View>
          <TouchableOpacity onPress={()=>setBodyMetrics(x=>x.filter((y:any)=>y.id!==m.id))} hitSlop={8}><Icon name="trash-outline" color={C.danger} /></TouchableOpacity>
        </View>)}
      </Card>

      <Card title="Foto progressi" right={<Btn small variant="secondary" icon="add" text="Foto" onPress={addProgressPhoto} />}>
        {!progressPhotos.length && <Text style={S.muted}>Le foto restano sul telefono e finiscono nel backup completo.</Text>}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {progressPhotos.map((p:any)=><View key={p.id} style={{marginRight:10,alignItems:'center'}}>
            <Image source={{uri:p.uri}} style={S.photo} />
            <View style={[S.between,{width:120,marginTop:4}]}>
              <Text style={S.tiny}>{formatDate(p.date).slice(4)}</Text>
              <TouchableOpacity hitSlop={8} onPress={()=>Alert.alert('Eliminare foto?', '', [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:()=>{ setProgressPhotos(x=>x.filter((y:any)=>y.id!==p.id)); Store.deletePhoto(p.uri); }}])}><Icon name="trash-outline" size={16} color={C.danger} /></TouchableOpacity>
            </View>
          </View>)}
        </ScrollView>
      </Card>
    </View>;
  }

  // ---------------------------------------------------------------- ALTRO
  function renderTools() {
    const setTheme = (patch:any) => setSettings((x:any)=>({...x, ...patch}));
    return <View>
      <Card title="Aspetto" right={<Icon name="color-palette-outline" color={C.accent} />}>
        <Text style={S.label}>Colore principale</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:4}}>
          {ACCENTS.map(a=>{ const on = settings.themeAccent === a.key;
            return <TouchableOpacity key={a.key} onPress={()=>setTheme({themeAccent:a.key})} style={{alignItems:'center',width:56}}>
              <View style={{width:40,height:40,borderRadius:20,backgroundColor:a.accent,borderWidth:on ? 3 : 0,borderColor:C.text,alignItems:'center',justifyContent:'center'}}>
                {on && <Icon name="checkmark" size={20} color={a.key==='bianco' || a.key==='lime' || a.key==='oro' ? '#111' : '#fff'} />}
              </View>
              <Text style={[S.tiny,{marginTop:3}, on && {color:C.text}]}>{a.label}</Text>
            </TouchableOpacity>; })}
        </View>
        <View style={{flexDirection:'row',gap:8,alignItems:'flex-end'}}>
          <Field style={{flex:1}} label="Oppure un colore a scelta (es. #ff00aa)" value={customHex} onChange={setCustomHex} placeholder={isValidHex(settings.themeAccent) && !ACCENTS.some(a=>a.key===settings.themeAccent) ? settings.themeAccent : '#ff00aa'} />
          <Btn small text="Usa" onPress={()=>{ if (!isValidHex(customHex)) return Alert.alert('Colore non valido', 'Scrivi un colore esadecimale, ad esempio #ff00aa.'); setTheme({themeAccent:customHex.trim().startsWith('#') ? customHex.trim() : '#'+customHex.trim()}); setCustomHex(''); Keyboard.dismiss(); }} />
        </View>
        <Text style={[S.label,{marginTop:12}]}>Sfondo</Text>
        <View style={{flexDirection:'row',gap:8}}>
          {BACKGROUNDS.map(b=>{ const on = settings.themeBg === b.key;
            return <TouchableOpacity key={b.key} onPress={()=>setTheme({themeBg:b.key})} style={{flex:1,height:54,borderRadius:14,backgroundColor:b.surface,borderWidth:on ? 2 : 1,borderColor:on ? C.accent : b.borderStrong,alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:'#f4f5f7',fontWeight:'800',fontSize:12}}>{b.label}</Text>
            </TouchableOpacity>; })}
        </View>
      </Card>

      <Card title="Dati e backup" right={<Icon name={saveStatus.error ? 'warning' : 'shield-checkmark'} color={saveStatus.error ? C.danger : C.accent} />}>
        <Text style={S.body}>{saveStatus.error ? `⚠ Ultimo salvataggio fallito: ${saveStatus.error}` : `Dati salvati sul telefono${saveStatus.at ? ` · ${new Date(saveStatus.at).toLocaleTimeString()}` : ''}. Restano anche quando installi una nuova versione dell’APK.`}</Text>
        <Text style={[S.muted,{marginTop:6}]}>{backupDirectoryUri ? `✓ Backup esterno attivo${lastExternalBackupAt ? ` · ultimo ${new Date(lastExternalBackupAt).toLocaleString()}` : ''}` : '⚠ Nessuna cartella esterna: se disinstalli l’app perdi i dati. Collegane una (es. Download/GymCoachMarco).'}</Text>
        <View style={S.row}>
          <Btn flex icon="folder-open-outline" text={backupDirectoryUri ? 'Cambia cartella' : 'Collega cartella'} onPress={connectFolder} />
          {!!backupDirectoryUri && <Btn flex variant="secondary" icon="cloud-upload-outline" text="Backup ora" onPress={()=>externalBackup(false)} />}
        </View>
        <View style={S.row}>
          <Btn flex variant="secondary" icon="cloud-download-outline" text="Ripristina" onPress={restoreFromFolder} />
          <Btn flex variant="secondary" icon="download-outline" text="Importa" onPress={importFile} />
        </View>
        <View style={S.row}>
          <Btn flex variant="secondary" icon="images-outline" text="Backup + foto" onPress={exportFullBackup} />
          <Btn flex variant="secondary" icon="share-outline" text="Esporta storico" onPress={exportHistory} />
        </View>
        <View style={S.row}>
          <Btn flex variant="secondary" icon="time-outline" text="Snapshot" onPress={openSnapshots} />
          <Btn flex variant="danger" icon="refresh" text="Reset" onPress={()=>Alert.alert('Reset completo?', 'Cancella i dati dell’app. Prima salvo uno snapshot interno; il backup esterno non viene toccato.', [{text:'Annulla', style:'cancel'}, {text:'Reset', style:'destructive', onPress:resetAll}])} />
        </View>
      </Card>

      <Card title="Impostazioni allenamento">
        <SettingToggle label="Timer automatico dopo ogni serie" value={settings.autoRest} onPress={()=>setSettings({...settings, autoRest:!settings.autoRest})} />
        <SettingToggle label="Notifica a fine recupero (anche a schermo bloccato)" value={settings.timerNotification} onPress={()=>setSettings({...settings, timerNotification:!settings.timerNotification})} />
        <SettingToggle label="Vibrazione a fine recupero" value={settings.timerHaptics} onPress={()=>setSettings({...settings, timerHaptics:!settings.timerHaptics})} />
        <SettingToggle label="Schermo sempre acceso durante l’allenamento" value={settings.keepAwake} onPress={()=>setSettings({...settings, keepAwake:!settings.keepAwake})} />
 <SettingToggle label="Mostra colonna RPE nelle serie" value={settings.showRpe} onPress={()=>setSettings({...settings, showRpe:!settings.showRpe})} />
        <SettingToggle label="Conferma prima di salvare la sessione" value={settings.confirmFinish} onPress={()=>setSettings({...settings, confirmFinish:!settings.confirmFinish})} />
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Allenamenti / settimana" numeric value={String(settings.weeklyGoal)} onChange={(v:string)=>setSettings({...settings, weeklyGoal:Math.max(1, num(v,3))})} />
          <Field style={{flex:1}} label="Recupero default (s)" numeric value={String(settings.defaultRestSeconds)} onChange={(v:string)=>setSettings({...settings, defaultRestSeconds:Math.max(0, num(v,90))})} />
        </View>
      </Card>

      <Card title="Profilo per ChatGPT Coach">
        <Text style={S.muted}>Compila e premi “Esporta richiesta”: il file contiene domande, dati, attrezzi, schede attuali, record recenti e lo schema v4 esatto da restituire.</Text>
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Età" numeric value={request.athlete.age} onChange={(v:string)=>setReq('athlete.age', v)} />
          <Field style={{flex:1}} label="Altezza cm" numeric value={request.athlete.heightCm} onChange={(v:string)=>setReq('athlete.heightCm', v)} />
          <Field style={{flex:1}} label="Peso kg" numeric value={request.athlete.weightKg} onChange={(v:string)=>setReq('athlete.weightKg', v)} />
        </View>
        <Field label="Obiettivo" value={request.athlete.goal} onChange={(v:string)=>setReq('athlete.goal', v)} />
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Livello" value={request.athlete.level} onChange={(v:string)=>setReq('athlete.level', v)} />
          <Field style={{flex:1}} label="Giorni/sett." numeric value={request.athlete.availableDaysPerWeek} onChange={(v:string)=>setReq('athlete.availableDaysPerWeek', v)} />
          <Field style={{flex:1}} label="Minuti" numeric value={request.athlete.sessionMinutes} onChange={(v:string)=>setReq('athlete.sessionMinutes', v)} />
        </View>
        <Field label="Problemi fisici / esercizi da evitare" value={request.athlete.constraints} onChange={(v:string)=>setReq('athlete.constraints', v)} multi />
        <Field label="Preferenze" value={request.athlete.preferences} onChange={(v:string)=>setReq('athlete.preferences', v)} multi />
        <Field label="Attrezzi disponibili in palestra" value={request.gym.availableEquipment} onChange={(v:string)=>setReq('gym.availableEquipment', v)} multi />
        <Field label="Brand / note palestra" value={request.gym.equipmentBrands} onChange={(v:string)=>setReq('gym.equipmentBrands', v)} multi />
        <View style={S.row}><Btn flex icon="paper-plane-outline" text="Esporta richiesta Coach" onPress={exportRequest} /></View>
      </Card>

      <Card title="Calcolatori">
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Peso lavoro / totale kg" numeric value={workWeight} onChange={setWorkWeight} />
          <Field style={{flex:1}} label="Bilanciere kg" numeric value={barWeight} onChange={setBarWeight} />
        </View>
        <View style={{flexDirection:'row',gap:12,marginTop:10}}>
          <View style={{flex:1}}><Text style={S.label}>Riscaldamento</Text>{warmupList(workWeight).map((x,i)=><Text key={i} style={S.body}>• {x}</Text>)}</View>
          <View style={{flex:1}}><Text style={S.label}>Dischi per lato</Text>{plateList(workWeight, barWeight).map((x,i)=><Text key={i} style={S.body}>• {x}</Text>)}</View>
        </View>
        <Text style={[S.tiny,{marginTop:8}]}>1RM stimato con 5 rip.: {estimate1RM(workWeight, 5)} kg (formula Epley)</Text>
      </Card>

      <Text style={[S.tiny,{textAlign:'center',marginVertical:10}]}>Gym Coach Marco {VERSION} · dati v{DATA_VERSION}</Text>
    </View>;
  }

  // ---------------------------------------------------------------- SHEETS
  function renderSheets() {
    if (!sheet) return null;
    if (sheet.type === 'picker') {
      const replace = sheet.action === 'replace';
      const alts = replace ? toArray(live?.alternatives) : [];
      return <Sheet visible title={replace ? `Alternative a ${live?.exerciseName}` : 'Aggiungi esercizio'} onClose={()=>setSheet(null)}>
        {replace && <>
          {!alts.length && <>
            <Warn text="Questo esercizio non ha alternative nella scheda. Rigenera la scheda con ChatGPT: il file contiene la scheda attuale e la richiesta di almeno 3 alternative per esercizio." />
            <Btn icon="paper-plane-outline" text="Rigenera scheda con ChatGPT" onPress={()=>exportRegenRequest(`manca l'alternativa per ${live?.exerciseName}`)} />
          </>}
          {alts.map((a:any,i:number)=><TouchableOpacity key={(a.id||'')+i} style={S.listItem} onPress={()=>replaceLive(a)}>
            <View style={S.between}>
              <ExerciseImage block={a} />
              <View style={{flex:1}}>
                <Text style={S.itemTitle}>{a.exerciseName}</Text>
                <Text style={S.muted}>{a.equipmentName || 'Corpo libero'} · {a.sets}×{a.reps}</Text>
                {!!a.reason && <Text style={S.tiny}>{a.reason}</Text>}
                {!!records[exerciseKey(a)]?.lastWeight && <Text style={S.tiny}>Ultima volta {records[exerciseKey(a)].lastWeight} kg × {records[exerciseKey(a)].lastReps}</Text>}
              </View>
              <Text style={S.accentText}>Usa</Text>
            </View>
          </TouchableOpacity>)}
          {alts.length > 0 && alts.length < 3 && <TouchableOpacity onPress={()=>exportRegenRequest('alternative insufficienti')}><Text style={S.linkText}>Meno di 3 alternative: rigenera la scheda</Text></TouchableOpacity>}
        </>}
        {!replace && renderLibraryList((b:any)=>addLive(b), 60, 'Aggiungi')}
      </Sheet>;
    }
    if (sheet.type === 'finish') {
      const incomplete = stats.doneEx < stats.totalEx;
      const save = () => settings.confirmFinish
        ? Alert.alert(editingWorkoutId ? 'Aggiornare allenamento?' : 'Salvare allenamento?', 'La sessione viene chiusa e registrata nello storico.', [{text:'Annulla', style:'cancel'}, {text:'Salva', onPress:finishWorkout}])
        : finishWorkout();
      return <Sheet visible title={editingWorkoutId ? 'Riepilogo modifica' : 'Riepilogo allenamento'} onClose={()=>setSheet(null)}
        footer={<View style={S.rowNoWrap}><Btn flex variant="secondary" text="Continua" onPress={()=>setSheet(null)} /><Btn flex icon="checkmark" text={editingWorkoutId ? 'Aggiorna' : 'Salva'} onPress={save} /></View>}>
        <View style={S.kpis}>
          <Kpi label="minuti" value={stats.minutes} /><Kpi label="serie" value={`${stats.doneSets}/${stats.totalSets}`} /><Kpi label="kg volume" value={stats.volume} />
        </View>
        {incomplete && <Warn text={`${stats.totalEx - stats.doneEx} esercizi senza serie completate: non verranno salvati.`} />}
        {toArray(activeWorkout?.blocks).map((b:any,i:number)=>{ const d = toArray(b.log).filter((x:any)=>x.done).length;
          return <TouchableOpacity key={i} onPress={()=>{ setSheet(null); goToExercise(i); }} style={[S.between,{paddingVertical:7,borderBottomWidth:1,borderBottomColor:C.border}]}>
            <Text style={[S.body,{flex:1}, !d && {color:C.faint}]}>{d ? '✓' : '○'} {b.exerciseName}</Text>
            <Text style={S.tiny}>{d}/{toArray(b.log).length} serie</Text>
          </TouchableOpacity>; })}
        <Field label="Nota allenamento" value={workoutNote} onChange={setWorkoutNote} multi placeholder="Come è andata? Energia, dolori, attrezzi occupati…" />
      </Sheet>;
    }
    if (sheet.type === 'exercise') {
      const b = sheet.block; const key = exerciseKey(b); const r = records[key]; const mode = txt(b?.tracking?.mode || r?.trackingMode, 'weight_reps');
      const hist = exerciseHistory(key);
      const chart = exerciseChart(key, mode);
      const unit = mode==='weight_reps' ? 'Peso massimo (kg)' : mode==='reps' ? 'Ripetizioni massime' : mode==='duration' ? 'Tempo massimo' : mode==='distance_time' ? 'Distanza (km)' : 'Round';
      return <Sheet visible title={b.exerciseName} onClose={()=>setSheet(null)}>
        <ExerciseImage block={b} big />
        <Text style={S.muted}>{b.equipmentName || 'Corpo libero'} · {b.sets}×{b.reps} · rec. {b.restSeconds}s · {trackingLabel(b)}</Text>
        <MuscleChips muscles={b.targetMuscles} />
        {!!toArray(b.secondaryMuscles).length && <Text style={S.tiny}>Secondari: {toArray(b.secondaryMuscles).join(', ')}</Text>}
        <TechSheet block={b} stripUrls={stripUrls} />
        {r && <><Text style={S.sectionSub}>Record</Text>
          <View style={S.kpis}>
            {mode==='weight_reps' ? <><Kpi label="miglior peso" value={`${r.bestWeight}`} /><Kpi label="1RM stimato" value={r.estimated1RM} /><Kpi label="prossimo" value={r.nextSuggestedWeight || '-'} accent /></>
              : <><Kpi label="migliore" value={mode==='duration' ? fmt(r.bestDurationSec) : mode==='distance_time' ? `${r.bestDistanceKm} km` : mode==='reps' ? r.bestReps : r.bestRounds} /><Kpi label="sessioni" value={r.sessions} /></>}
          </View></>}
        <Text style={S.sectionSub}>{unit}</Text>
        {chart.length ? <ColumnChart data={chart} /> : <Text style={S.muted}>Nessuna sessione registrata.</Text>}
        {hist.slice(0,8).map((h:any)=><View key={h.id} style={[S.between,{paddingVertical:7,borderBottomWidth:1,borderBottomColor:C.border}]}>
          <Text style={S.muted}>{formatDate(h.date)}</Text><Text style={S.body}>{bestSetSummary(h.log, mode)}</Text>
        </View>)}
        {toArray(b.alternatives).length > 0 && <><Text style={S.sectionSub}>Alternative</Text>{toArray(b.alternatives).map((a:any,i:number)=><Text key={i} style={S.body}>• {a.exerciseName} <Text style={S.tiny}>({a.equipmentName || '—'})</Text></Text>)}</>}
        <View style={S.row}>
          {tab === 'schede' && day && !blocks.some((x:any)=>x.id === b.id) && <Btn flex icon="add" text={`Aggiungi a ${day.name}`} onPress={()=>{ addFromLibrary(b); setSheet(null); }} />}
          {activeWorkout && tab !== 'live' && <Btn flex variant="secondary" icon="add" text="Aggiungi all’allenamento" onPress={()=>{ addLive(b); goTab('live'); }} />}
        </View>
      </Sheet>;
    }
    if (sheet.type === 'snapshots') {
      return <Sheet visible title="Snapshot interni" onClose={()=>setSheet(null)}>
        <Text style={S.muted}>Copie automatiche (una al giorno + prima di import, ripristino, reset, eliminazioni). Restano solo le ultime 10.</Text>
        {!snapshots.length && <Empty text="Nessuno snapshot." />}
        {snapshots.map(n=>{ const m = n.match(/snap_(\d{4}-\d{2}-\d{2})_([a-z-]+)_(\d+)/);
          return <View key={n} style={[S.listItem,{marginTop:8}]}>
            <View style={S.between}>
              <View style={{flex:1}}><Text style={S.itemTitle}>{m ? formatDate(dateFromKey(m[1])) : n}</Text><Text style={S.muted}>{m ? `${m[2]} · ${new Date(Number(m[3])).toLocaleTimeString()}` : ''}</Text></View>
              <Btn small variant="secondary" text="Ripristina" onPress={()=>Alert.alert('Ripristinare questo snapshot?', 'I dati attuali vengono sostituiti (ne salvo prima uno snapshot).', [{text:'Annulla', style:'cancel'}, {text:'Ripristina', onPress:()=>restoreSnapshot(n)}])} />
            </View>
          </View>; })}
      </Sheet>;
    }
    return null;
  }
}

function flattenBlocksAll(b:any) { return toArray(b?.programs).flatMap((p:any)=>flattenBlocks(p)); }
