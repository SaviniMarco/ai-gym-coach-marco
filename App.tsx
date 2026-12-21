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
  workoutVolume, flattenBlocksAll, missingWeight, nextExerciseIndex, skippedBefore, newSetClock, setClockView, setClockElapsed, pauseSetClock, resumeSetClock, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv, historyForEnv, workoutEnv, VOICE_HELP, historyForAI, type Env, sessionMinutes, isStaleWorkout, doneSetsCount, runSummary, runStats, simplifyRoute, runWorkout, cleanTrack, cumulative, formatDuration, formatPace, toGPX, kmSplits, removableSetIndex, replaceBlock, allSetsDone, upNext, isPastDateKey, weekStreak, replaceProgramsSameEnv
} from './src/logic';
import * as Store from './src/storage';
import * as Screens from './src/screens';
import { cancelRestEnd, scheduleRestEnd } from './src/notify';
import { say, sayConfirm, setVoiceEnabled, setVoiceRate, spokenSet, stopSpeaking, repeatLast } from './src/voice';
import { startGps, stopGps, drainPoints, gpsRunning } from './src/run';
import { useVoiceControl } from './src/useVoiceControl';
import { pickCommand } from './src/voicecontrol';
import { beep } from './src/headset';
import { GYM_GROUPS, GYM_ITEMS, gymSummary, isAvailable } from './src/gym';
import { prefetchAll, setImageCacheEnabled } from './src/imagecache';
import { catalogImageFor } from './src/equipment';
import { demoFrames } from './src/demos';
import { CIRCUIT_IDLE, circuitAdvance, circuitBack, circuitPause, circuitPlan, circuitResume, circuitStart, circuitSteps, circuitSync, circuitView, isGuidedCircuit, nextWorkStep, planStructure, planWarnings, stationGuide } from './src/circuit';
import { ACCENTS, BACKGROUNDS, C, S, applyTheme, isValidHex } from './src/theme';
import {
  wodElapsed, WodPanel, BarList, Btn, Card, Chip, ChipRow, Collapsible, ColumnChart, Empty, HowTo, ExerciseCard, SetTable, TechSheet, VideoButtons, ExerciseImage, Field, Icon, Kpi, MuscleChips, RestBar,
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
  const [activeRun, setActiveRun] = useState<any|null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [setClock, setSetClock] = useState<any>(null);
  const [, setClockTick] = useState(0);
  const clockFlags = useRef<any>({});
  const clockCheckRef = useRef<any>(null);
  const pickNextRef = useRef<any>(null);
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
  const [reportWeek, setReportWeek] = useState(-1);
  const [profiles, setProfiles] = useState<{active:string, list:{id:string,name:string}[]}>({active:'default', list:[{id:'default', name:'Marco'}]});
  const [profileDraft, setProfileDraft] = useState('');
  const [prefetch, setPrefetch] = useState<{done:number,total:number}|null>(null);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('');
  const [expanded, setExpanded] = useState<string|null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<{at:string, error:string|null, source:string}>({at:'', error:null, source:''});
  const [snapshots, setSnapshots] = useState<string[]>([]);
  const [, setTick] = useState(0);
  const [homeView, setHomeView] = useState<'menu'|'env'>('menu');
  const [progressTab, setProgressTab] = useState('riepilogo'); // sezione aperta in Progressi
  const [openTool, setOpenTool] = useState('');                 // sezione aperta in Altro
  const [showLibrary, setShowLibrary] = useState(false);
  const [showDayPreview, setShowDayPreview] = useState(false);
  const [showAll, setShowAll] = useState<any>({});              // elenchi lunghi: mostra tutto

  // tema scelto dall'utente: va applicato prima di disegnare
  // ambiente attivo: Palestra o CrossFit (colore principale diverso per riconoscerlo a colpo d'occhio)
  const env:Env = settings.environment === 'crossfit' ? 'crossfit' : settings.environment === 'corsa' ? 'corsa' : 'palestra';
  applyTheme(env === 'crossfit' ? (settings.themeAccentCrossfit || 'arancio') : env === 'corsa' ? (settings.themeAccentCorsa || 'blu') : settings.themeAccent, settings.themeBg, settings.textSize || 'normale');
  const [customHex, setCustomHex] = useState('');
  const scrollRef = useRef<any>(null);
  const settingsRef = useRef(settings); settingsRef.current = settings;
  const restNotified = useRef(false);
  const warned10 = useRef(false);
  const restCues = useRef<any>({total:0});
  const liveRef = useRef<any>({w:null, i:0});

  // ---- derivati ----
  const envHistory = useMemo(()=>historyForEnv(history, bundle, env), [history, bundle, env]);
  const envProgramIdx = useMemo(()=>toArray(bundle?.programs).map((p:any,i:number)=>({p,i})).filter(({p})=>programEnv(p) === env).map(({i})=>i), [bundle, env]);
  const records = useMemo(()=>rebuildRecords(envHistory), [envHistory]);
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
  const workouts = useMemo(()=>envHistory.filter((h:any)=>h.kind === 'workout'), [envHistory]);
  const weeklyCount = useMemo(()=>{ const wk = mondayKey(new Date()); return workouts.filter((h:any)=>mondayKey(h.date) === wk).length; }, [workouts]);
  const streak = useMemo(()=>weekStreak(workouts, settings.weeklyGoal), [workouts, settings.weeklyGoal]);
  const live = activeWorkout?.blocks?.[currentIndex] || null;
  liveRef.current = {w:activeWorkout, i:currentIndex};
  useEffect(() => { setVoiceEnabled(settings.voice !== false); }, [settings.voice]);
  useEffect(() => { setVoiceRate(settings.voiceRate || 1); }, [settings.voiceRate]);
  useEffect(() => { setImageCacheEnabled(settings.offlineImages !== false); }, [settings.offlineImages]);
  const gym = settings.gymEquipment || {};
  const next = useMemo(() => {
    const envPrograms = envProgramIdx.map(i=>bundle.programs[i]);
    const n = nextWorkoutFor({programs:envPrograms}, envHistory, settings.activeProgramByEnv?.[env] || '');
    return n ? {...n, programIndex: envProgramIdx[n.programIndex] ?? 0} : null;
  }, [bundle, envHistory, envProgramIdx, settings.activeProgramByEnv, env]);
  // all'avvio e dopo ogni allenamento seleziona da solo il giorno successivo all'ultimo fatto
  const autoPicked = useRef('');
  const pickedOn = useRef(''); // giorno dell'ultima scelta automatica: un nuovo giorno riparte dal prossimo allenamento
  useEffect(() => {
    if (!hydrated || !next) return;
    const sig = `${next.programIndex}-${next.dayIndex}-${next.last?.id || ''}`;
    if (autoPicked.current === sig) return;
    autoPicked.current = sig; pickedOn.current = todayKey();
    setProgramIndex(next.programIndex); setDayIndex(next.dayIndex);
  }, [hydrated, next]);

  // ---- caricamento + migrazione ----
  useEffect(() => {
    (async () => {
      const pr = await Store.loadProfiles();
      Store.setProfile(pr.active); setProfiles(pr);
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
    setActiveRun(s.activeRun || null);
    setCurrentIndex(Number.isFinite(s.currentIndex) ? s.currentIndex : 0);
    setWorkoutNote(s.workoutNote || ''); setEditingWorkoutId(s.editingWorkoutId || null);
    setBackupDirectoryUri(s.backupDirectoryUri || ''); setLastExternalBackupAt(s.lastExternalBackupAt || '');
    if (Number.isFinite(s.restEndAt) && s.restEndAt > Date.now()) { setRestEndAt(s.restEndAt); setRest(Math.ceil((s.restEndAt-Date.now())/1000)); }
  }

  function currentState() {
    return {
      dataVersion:DATA_VERSION, appVersion:VERSION, savedAt:new Date().toISOString(),
      bundle, programIndex, dayIndex, history, records, calendar, request, settings, bodyMetrics, progressPhotos,
      activeWorkout, activeRun, currentIndex, workoutNote, editingWorkoutId, restEndAt, backupDirectoryUri, lastExternalBackupAt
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
  }, [hydrated, bundle, programIndex, dayIndex, history, calendar, request, settings, bodyMetrics, progressPhotos, activeWorkout, activeRun, currentIndex, workoutNote, editingWorkoutId, restEndAt, backupDirectoryUri, lastExternalBackupAt]);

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
      if (st === 'active') { syncRest(); setTick(x=>x+1); pickNextRef.current?.(); }
    });
    return () => sub.remove();
  }, [hydrated, restEndAt]);

  // ---- timer recupero ----
  function onRestFinished() {
    if (restNotified.current) return;
    restNotified.current = true;
    setRestEndAt(null); setRest(0); setRestDone(true);
    announceNextSet('Recupero finito.');
    if (settingsRef.current.timerHaptics) {
      Vibration.vibrate([0,300,150,300]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
    }
  }
  function announceNextSet(prefix:string) {
    const {w, i} = liveRef.current; const ex = w?.blocks?.[i];
    if (!ex) return say(prefix);
    const idx = toArray(ex.log).findIndex((x:any)=>!x.done);
    if (idx < 0) { const nx = w.blocks.find((b:any)=>toArray(b.log).some((x:any)=>!x.done)); return say(`${prefix} ${nx ? `Passa a ${nx.exerciseName}` : 'Allenamento completato'}.`); }
    say(`${prefix} ${ex.exerciseName}, serie ${idx+1}. ${spokenSet(ex.log[idx], txt(ex.tracking?.mode,'weight_reps'))}`);
  }
  function syncRest() {
    if (!restEndAt) return;
    const remaining = Math.max(0, Math.ceil((restEndAt - Date.now())/1000));
    setRest(remaining);
    if (remaining === 10 && !warned10.current) { warned10.current = true; say('Dieci secondi'); }
    const cue = restCues.current;
    if (settingsRef.current.restHalfway && remaining === Math.floor(cue.total/2) && cue.total >= 60 && !cue.half) { cue.half = true; say('Metà recupero'); }
    if (settingsRef.current.restCountdown !== false && remaining >= 1 && remaining <= 3 && !cue['c'+remaining]) { cue['c'+remaining] = true; say(remaining===3 ? 'Tre' : remaining===2 ? 'Due' : 'Uno'); }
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
    restNotified.current = false; setRestDone(false); warned10.current = d <= 20;
    if (!d) { clearRest(); return; }
    const end = Date.now() + d*1000;
    restCues.current = {total:d};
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

  // ---- cronometro per le serie a tempo (plank, cardio…) ----
  function clockBody(c:any) { return `${c.name}, serie ${c.set+1}: tempo!`; }
  function startSetClock(i:number) {
    if (!activeWorkout || !live) return;
    if (setClock && setClock.ex === currentIndex && setClock.set === i) return stopSetClock(true);
    const x = live.log?.[i];
    const target = parseDurationInput(x?.durationSec) || parseDurationInput(x?.hintDuration) || 0;
    clearRest(); clockFlags.current = {};
    const c = newSetClock(currentIndex, i, target, live.exerciseName);
    setSetClock(c);
    if (target && settings.timerNotification) scheduleRestEnd(target + 3, clockBody(c), '⏱ Serie finita');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(()=>null);
  }
  function pauseClock() { if (!setClock) return; setSetClock(pauseSetClock(setClock)); cancelRestEnd(); }
  function resumeClock() {
    if (!setClock) return; const c = resumeSetClock(setClock); setSetClock(c);
    const left = c.target ? c.target - setClockElapsed(c) : 0;
    if (left > 0 && settings.timerNotification) scheduleRestEnd(left, clockBody(c), '⏱ Serie finita');
  }
  function addClock(sec:number) {
    if (!setClock) return; const c = {...setClock, target:Math.max(5, (setClock.target || Math.ceil(Math.max(0, setClockElapsed(setClock)))) + sec)};
    setSetClock(c);
    const left = c.target - setClockElapsed(c);
    if (!c.pausedAt && left > 0 && settings.timerNotification) scheduleRestEnd(left, clockBody(c), '⏱ Serie finita');
  }
  function cancelClock() { setSetClock(null); cancelRestEnd(); }
  /** Ferma il cronometro e registra la serie con il tempo fatto (save=false: annulla senza registrare). */
  function stopSetClock(save:boolean, auto = false) {
    const c = setClock; if (!c) return;
    setSetClock(null); cancelRestEnd();
    if (!save) return;
    const done = auto ? c.target : Math.max(0, Math.floor(setClockElapsed(c)));
    if (auto) {
      Vibration.vibrate([0,500,200,500,200,500]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
      say('Tempo!');
    }
    if (done > 0) markSet(c.ex, c.set, {durationSec: fmt(done)});
  }
  clockCheckRef.current = () => {
    const c = setClock; if (!c || c.pausedAt) return;
    const v = setClockView(c); const f = clockFlags.current;
    if (v.phase === 'prep') { const k = 'p'+v.seconds; if (!f[k]) { f[k] = true; say(v.seconds===3 ? 'Tre' : v.seconds===2 ? 'Due' : 'Uno'); } return; }
    if (!f.go) { f.go = true; say('Via!'); Vibration.vibrate(200); }
    if (c.target >= 20 && v.phase === 'run' && v.seconds === 10 && !f.ten) { f.ten = true; say('Dieci secondi'); }
    if (v.phase === 'done') stopSetClock(true, true);
  };
  useEffect(() => {
    if (!setClock || setClock.pausedAt) return;
    const id = setInterval(()=>{ setClockTick(t=>t+1); clockCheckRef.current?.(); }, 200);
    return () => clearInterval(id);
  }, [setClock]);

  // ---- comandi vocali (riconoscimento vocale del telefono) ----
  // ultime frasi sentite, con l'esito: così si vede se il comando è stato capito
  const [voiceLog, setVoiceLog] = useState<{at:number, text:string, ok:boolean|null, outcome:string}[]>([]);
  const lastVoiceSet = useRef<any>(null); // ultima serie segnata a voce, per "annulla" e "correggi"
  const heardRef = useRef<(alternatives:string[], info:any)=>void>(()=>{});
  const backgroundTickRef = useRef<()=>void>(()=>{});
  backgroundTickRef.current = () => { syncRest(); clockCheckRef.current?.(); };
  const voice = useVoiceControl({
    active: !!activeWorkout && !activeWorkout.manualEntry && !editingWorkoutId,
    mode: settings.voiceListen || 'auricolari', mic: settings.voiceMic || 'auricolari',
    onHeard: (alternatives, info) => heardRef.current(alternatives, info),
    onBackgroundTick: () => backgroundTickRef.current()
  });
  useEffect(() => { if (!activeWorkout) { setVoiceLog([]); lastVoiceSet.current = null; } }, [!!activeWorkout]);

  heardRef.current = (alternatives, info) => {
    const h = pickCommand(alternatives, info);
    if (!h.text || h.verdict === 'echo') return;
    const log = (ok:boolean|null, outcome:string) => setVoiceLog(l=>[{at:Date.now(), text:h.text, ok, outcome}, ...l].slice(0, 6));
    if (h.verdict === 'chatter') return log(null, 'ignorata: non sembrava un comando');
    if (h.verdict === 'unclear') {
      log(false, 'non capito');
      beep(false);
      // ascolto continuo: a voce risponde solo se chiamata ("coach …"), altrimenti basta il suono
      if (h.called || !info.always) sayConfirm('Non ho capito. Di’ aiuto per i comandi.');
      return;
    }
    const cmd = h.cmd;
    const soundOnly = settings.voiceReply === 'suono';
    // domande: la risposta è sempre a voce. Azioni: conferma a voce o solo con un suono
    const answer = (t:string) => { log(true, t); sayConfirm(t); };
    const fail = (t:string) => { log(false, t); beep(false); sayConfirm(t); };
    const reply = (t:string) => { log(true, t); if (soundOnly) beep(true); else sayConfirm(t); };
    const w = activeWorkout; const ex = live;
    const pending = () => toArray(ex?.log).findIndex((x:any)=>!x.done);
    const mode = txt(ex?.tracking?.mode, 'weight_reps');
    const needWorkout = !['help','silence','repeat','stopListening','ping'].includes(cmd.type);
    if (needWorkout && !w) return fail('Nessun allenamento in corso');
    const voiceGoTo = (k:number) => {
      const b = w.blocks[k];
      if (soundOnly || settings.voice === false) reply(b.exerciseName); else log(true, b.exerciseName);
      goToExercise(k); // annuncia lui il nome e le serie
    };
    switch (cmd.type) {
      case 'next': case 'skip': {
        const k = nextExerciseIndex(w.blocks, currentIndex);
        const t = cmd.type === 'skip' ? (w.blocks.findIndex((b:any,i:number)=>i > currentIndex && toArray(b.log).some((x:any)=>!x.done)) >= 0 ? w.blocks.findIndex((b:any,i:number)=>i > currentIndex && toArray(b.log).some((x:any)=>!x.done)) : k) : (k >= 0 ? k : currentIndex + 1);
        if (t < 0 || t >= w.blocks.length || t === currentIndex) return fail('Non ci sono altri esercizi. Di’ termina allenamento per salvare.');
        return voiceGoTo(t);
      }
      case 'prev': return currentIndex > 0 ? voiceGoTo(currentIndex - 1) : fail('Sei già al primo esercizio');
      case 'done': {
        if (ex && isGuidedCircuit(ex) && circuitRunOf(ex).started && !circuitRunOf(ex).finished) { log(true, 'stazione fatta'); beep(true); lastVoiceSet.current = null; return circuitDone(); }
        const i = pending(); if (!ex || i < 0) return fail('Serie già tutte fatte. Di’ avanti.');
        if (cmd.weightKg != null && !['weight_reps','reps'].includes(mode)) return fail('Questo esercizio non ha il peso. Di’ fatto, oppure la durata.');
        const extra:any = {};
        if (cmd.weightKg != null) extra.weightKg = String(cmd.weightKg);
        if (cmd.reps != null) { if (mode === 'rounds_time') extra.rounds = String(cmd.reps); else extra.reps = String(cmd.reps); }
        if (cmd.durationSec) extra.durationSec = fmt(cmd.durationSec);
        if (setClock && setClock.ex === currentIndex && setClock.set === i) { lastVoiceSet.current = {id:ex.id, ex:currentIndex, set:i, before:ex.log[i]}; reply('Tempo registrato'); stopSetClock(true); return; }
        const shown = spokenSet({...ex.log[i], ...extra}, mode);
        const left = toArray(ex.log).length - i - 1;
        lastVoiceSet.current = {id:ex.id, ex:currentIndex, set:i, before:ex.log[i]};
        reply(`Serie ${i+1} fatta${shown ? ': ' + shown : ''}. ${left ? `Ne ${left === 1 ? 'manca una' : `mancano ${left}`}.` : 'Esercizio completato.'}`);
        return markSet(currentIndex, i, extra); // dopo la conferma: l'eventuale annuncio (superset, fine allenamento) si accoda
      }
      case 'undo': case 'fix': {
        if (cmd.type === 'undo' && ex && isGuidedCircuit(ex) && circuitRunOf(ex).started && !circuitRunOf(ex).finished) { reply('Torno alla stazione prima'); return circuitBackStep(); }
        const last = lastVoiceSet.current; const b = last ? w.blocks[last.ex] : null;
        if (!b || b.id !== last.id || !b.log?.[last.set]?.done) return fail('Nessuna serie da annullare');
        const m = txt(b.tracking?.mode, 'weight_reps');
        if (cmd.type === 'fix' && cmd.weightKg != null && !['weight_reps','reps'].includes(m)) return fail('Questo esercizio non ha il peso');
        const copy = clone(w); const target = copy.blocks[last.ex];
        if (cmd.type === 'undo') target.log[last.set] = {...last.before, done:false};
        else {
          const x = target.log[last.set];
          if (cmd.weightKg != null) x.weightKg = String(cmd.weightKg);
          if (cmd.reps != null) { if (m === 'rounds_time') x.rounds = String(cmd.reps); else x.reps = String(cmd.reps); }
          if (cmd.durationSec) x.durationSec = fmt(cmd.durationSec);
        }
        setActiveWorkout(copy);
        if (cmd.type === 'fix') return reply(`Corretta, serie ${last.set+1}: ${spokenSet(target.log[last.set], m)}`);
        lastVoiceSet.current = null; clearRest(); setCurrentIndex(last.ex);
        if (sheet?.type === 'finish') setSheet(null);
        return reply(`Annullata: ${b.exerciseName}, serie ${last.set+1}`);
      }
      case 'weightAdd': {
        if (!ex || mode !== 'weight_reps') return fail('Questo esercizio non ha il peso');
        const i = pending(); if (i < 0) return fail('Serie già tutte fatte');
        const x = ex.log[i]; const kg = Math.max(0, Math.round(((parseWeight(x.weightKg) || parseWeight(x.hintWeight) || 0) + cmd.kg)*100)/100);
        adjustAll('weightKg', cmd.kg); return reply(`Peso ${String(kg).replace('.', ',')} chili`);
      }
      case 'ping': return answer(voice.usingHeadset ? `Ti sento dagli auricolari${voice.headset.name ? ' ' + voice.headset.name : ''}` : 'Ti sento dal microfono del telefono');
      case 'timerStart': { const sec = cmd.seconds || num(ex?.restSeconds, settings.defaultRestSeconds || 90); startTimer(sec); return reply(`Recupero ${sec >= 60 ? `${Math.floor(sec/60)} minut${Math.floor(sec/60) === 1 ? 'o' : 'i'}${sec%60 ? ` e ${sec%60}` : ''}` : `${sec} secondi`}`); }
      case 'timerStop': if (!restEndAt) return fail('Nessun recupero in corso'); clearRest(); return reply('Recupero chiuso');
      case 'timerAdd': addRest(cmd.seconds); return reply(`${cmd.seconds > 0 ? 'Più' : 'Meno'} ${Math.abs(cmd.seconds)} secondi`);
      case 'timeLeft': return answer(restEndAt ? `Mancano ${Math.max(0, Math.ceil((restEndAt - Date.now())/1000))} secondi` : setClock ? `Cronometro a ${Math.floor(Math.max(0, setClockElapsed(setClock)))} secondi` : 'Nessun recupero in corso');
      case 'clockStart': { const i = pending(); if (!ex || i < 0) return fail('Nessuna serie da cronometrare'); if (setClock) return fail('Cronometro già in corso'); log(true, 'cronometro avviato'); return startSetClock(i); }
      case 'clockStop': if (!setClock) return fail('Nessun cronometro in corso'); reply('Tempo registrato'); return stopSetClock(true);
      case 'addSet': adjustLiveSets(1); return reply('Serie aggiunta');
      case 'removeSet': return adjustLiveSets(-1) ? reply('Serie tolta') : fail('Nessuna serie da togliere');
      case 'status': { const i = pending(); if (!ex) return fail('Nessun esercizio');
        return answer(i < 0 ? `${ex.exerciseName}: completato.` : `${ex.exerciseName}, serie ${i+1} di ${toArray(ex.log).length}. ${spokenSet(ex.log[i], mode)}. Recupero ${num(ex.restSeconds, 90)} secondi.`); }
      case 'weight': { if (!ex) return fail('Nessun esercizio');
        const sug = suggestedWeightFor(ex, records); const prev = toArray(previousLogFor(exerciseKey(ex))).filter((x:any)=>x.setType !== 'warmup')[0];
        return answer([sug ? `Peso suggerito ${String(sug).replace('.', ',')} chili.` : 'Nessun peso suggerito.', prev ? `Ultima volta ${spokenSet(prev, mode)}.` : ''].join(' ')); }
      case 'remaining': { const exLeft = w.blocks.filter((b:any)=>toArray(b.log).some((x:any)=>!x.done)); const sets = w.blocks.reduce((a:number,b:any)=>a + toArray(b.log).filter((x:any)=>!x.done).length, 0);
        return answer(exLeft.length ? `Mancano ${exLeft.length} esercizi e ${sets} serie. Prossimo: ${exLeft.find((b:any)=>b !== ex)?.exerciseName || ex?.exerciseName}.` : 'Hai finito tutto. Di’ termina allenamento.'); }
      case 'finish': setTab('live'); reply('Riepilogo aperto: tocca salva per chiudere'); return setSheet({type:'finish'});
      case 'repeat': log(true, 'ripeto'); return repeatLast();
      case 'silence': log(true, 'zitto'); return stopSpeaking();
      case 'help': setSheet({type:'voice'}); return answer('Puoi dire: avanti, salta, fatto, sessanta chili per otto, annulla, avvia timer, quanto manca, peso, cosa manca, termina allenamento.');
      case 'stopListening': voice.turnOff(); return answer('Microfono spento');
    }
  };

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
      if (homeView === 'env') { setHomeView('menu'); requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:false})); return true; }
      return false;
    });
    return () => sub.remove();
  }, [sheet, tab, homeView]);

  /** Riporta la selezione sul giorno successivo all'ultimo fatto (se non c'è un allenamento in corso). */
  function pickNext() {
    if (activeWorkout || !next || pickedOn.current === todayKey()) return;
    pickedOn.current = todayKey(); setProgramIndex(next.programIndex); setDayIndex(next.dayIndex);
  }
  pickNextRef.current = pickNext;
  function goTab(t:Tab) { if (t === 'home' && tab === 'home') setHomeView('menu'); pickNext(); setTab(t); setSheet(null); requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:false})); }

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
      const noKg = flattenBlocksAll(normalized).filter(missingWeight).map((b:any)=>b.exerciseName);
      const newEnv = programEnv(normalized.programs[0]);
      const toEnv = () => { if (newEnv !== env) setSettings((x:any)=>({...x, environment:newEnv})); };
      const sameEnv = toArray(bundle?.programs).filter((p:any)=>toArray(normalized.programs).some((n:any)=>programEnv(n) === programEnv(p)));
      const replace = async () => { await Store.writeSnapshot(currentState(), 'pre-import'); const r = replaceProgramsSameEnv(bundle, normalized); setBundle(r.bundle); setProgramIndex(r.index); setDayIndex(0); toEnv(); goTab('schede'); };
      const add = () => { const n = toArray(bundle?.programs).length;
        const used = new Set(toArray(bundle?.programs).map((p:any)=>p.id));
        normalized.programs.forEach((p:any)=>{ if (used.has(p.id)) p.id = `${p.id}-${Date.now().toString(36)}`; used.add(p.id); });
        setBundle((b:any)=>b ? {...b, programs:[...b.programs, ...normalized.programs]} : normalized); setProgramIndex(n); setDayIndex(0); toEnv(); goTab('schede'); };
      const msg = `Ambiente: ${newEnv === 'crossfit' ? 'CrossFit' : 'Palestra'} · ${normalized.programs.length} schede · ${flattenBlocksAll(normalized).length} esercizi${warnings ? `\n⚠ ${warnings} esercizi con meno di 3 alternative` : ''}${noKg.length ? `\n⚠ ${noKg.length} esercizi senza kg di esempio (${noKg.slice(0,4).join(', ')}${noKg.length>4?'…':''}): la prima volta il peso non sarà suggerito. Aggiungilo in Schede → Modifica o rigenera la scheda.` : ''}${planStructure(normalized) ? `\n${planStructure(normalized)}` : ''}${planWarnings(normalized).length ? `\n⚠ Circuiti con stazioni su macchina o cavo (rompono il ritmo):\n• ${planWarnings(normalized).slice(0,4).join('\n• ')}\nPuoi sostituirle durante l’allenamento con un tocco.` : ''}`;
      if (!bundle) { replace(); return Alert.alert('Scheda importata', msg); }
      Alert.alert('Scheda letta', `${msg}\n\n${sameEnv.length ? `Aggiungere alle schede esistenti, oppure sostituire ${sameEnv.length === 1 ? `“${sameEnv[0].title}”` : `le ${sameEnv.length} schede dello stesso ambiente`}?` : 'Aggiungerla alle tue schede?'} Lo storico non viene toccato.`, [
        {text:'Annulla', style:'cancel'}, {text:'Aggiungi', onPress:add}, ...(sameEnv.length ? [{text:'Sostituisci', style:'destructive' as const, onPress:replace}] : [])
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
  // le regole del brief vengono sempre dalla versione attuale dell'app (la richiesta salvata può averne di vecchie)
  const briefStatic = () => ({coachInstructions:EMPTY_REQUEST.coachInstructions, appReadableSchema:EMPTY_REQUEST.appReadableSchema, outputRequired:EMPTY_REQUEST.outputRequired});
  function exportRequest() {
    share('richiesta_scheda_gym_coach_v4.json', {...request, ...briefStatic(), schema:'ai_gym_coach_request_v4', createdAt:new Date().toISOString(),
      gymInventory: gymSummary(gym),
      currentPrograms: toArray(bundle?.programs).map((p:any)=>({title:p.title, days:toArray(p.days).map((d:any)=>d.name)})),
      recentRecords: Object.values(records).slice(0,30).map((r:any)=>({exercise:r.exerciseName, bestWeight:r.bestWeight, estimated1RM:r.estimated1RM, lastWeight:r.lastWeight, lastReps:r.lastReps}))
    });
  }

  /** Storico da caricare su ChatGPT: riassunto compatto + istruzioni + schema per restituire una nuova scheda importabile. */
  function exportHistoryForAI(weeks = 12) {
    share(`storico_per_AI_${todayKey()}.json`, {
      ...historyForAI(history, {weeks}),
      instructionsForAI: [
        'Sei il mio coach. Questo file è il mio storico allenamenti esportato dall’app Gym Coach.',
        '1) Analizza: frequenza, aderenza, progressi per esercizio (e1RMChangePct, recent), stalli, squilibri tra gruppi muscolari, durata delle sedute.',
        '2) Dimmi in breve cosa funziona, cosa no e cosa cambiare (carichi, volume, recuperi, esercizi).',
        '3) Se te lo chiedo, genera una nuova scheda SOLO come JSON ai_gym_coach_bundle_v4 secondo responseFormat, usando SOLO gli attrezzi di gymInventory e partendo dai carichi reali di exercises (targetWeight = ultimo carico di lavoro, o leggermente più alto se c’è progressione).'
      ],
      athlete: request.athlete,
      gymInventory: gymSummary(gym),
      currentPrograms: toArray(bundle?.programs).map((p:any)=>({title:p.title, environment:programEnv(p), days:toArray(p.days).map((d:any)=>({name:d.name, exercises:toArray(d.blocks).map((b:any)=>`${b.exerciseName} ${b.sets}x${txt(b.reps)}${b.targetWeight ? ` @${b.targetWeight}` : ''}`)}))})),
      bodyMetrics: bodyMetrics.slice(0, 12).map((m:any)=>({date:localDateKey(m.date), weightKg:m.weight || null, waistCm:m.waist || null, note:m.note || undefined})),
      responseFormat: EMPTY_REQUEST.appReadableSchema
    });
  }
  function exportRegenRequest(reason:string) {
    const p = program || bundle?.programs?.[0];
    const missing = flattenBlocks(p).filter((b:any)=>toArray(b.alternatives).length < 3).map((b:any)=>b.exerciseName);
    share(`rigenera_scheda_${todayKey()}.json`, {...request, ...briefStatic(), schema:'ai_gym_coach_request_v4', createdAt:new Date().toISOString(),
      purpose:`RIGENERA la scheda esistente mantenendo struttura, giorni ed esercizi. Motivo: ${reason}. Aggiungi almeno 3 alternative reali (array alternatives) a ogni esercizio, targetWeight numerico OBBLIGATORIO (kg di esempio) per ogni esercizio e alternativa peso+ripetizioni, niente link o alternative dentro execution.`,
      exercisesMissingAlternatives: missing, exercisesMissingWeight: flattenBlocks(p).filter(missingWeight).map((b:any)=>b.exerciseName), currentProgram: p,
      gymInventory: gymSummary(gym),
      recentRecords: Object.values(records).slice(0,30).map((r:any)=>({exercise:r.exerciseName, bestWeight:r.bestWeight, lastWeight:r.lastWeight, lastReps:r.lastReps}))
    });
  }

  // =====================================================================
  // Corsa all'aperto (GPS)
  // =====================================================================
  const [, setRunTick] = useState(0);
  const runMoving = (r:any = activeRun, now = Date.now()) => r ? Math.max(0, ((r.pausedAt || now) - r.startedAt - (r.pausedMs || 0)) / 1000) : 0;
  async function startRun() {
    if (activeRun) return goTab('live');
    if (activeWorkout) return Alert.alert('Allenamento aperto', `“${activeWorkout.dayName}” è ancora in corso: salvalo o abbandonalo prima di correre.`, [{text:'Annulla', style:'cancel'}, {text:'Vai all’allenamento', onPress:()=>goTab('live')}]);
    if (env !== 'corsa') selectEnv('corsa');
    const r = {id:`run-${Date.now()}`, startedAt:Date.now(), pausedAt:null, pausedMs:0, seg:0, points:[], kmSaid:0};
    setActiveRun(r); goTab('live');
    say('Corsa iniziata');
    const msg = await startGps(C.accent);
    if (msg) { setActiveRun((x:any)=>x ? {...x, foregroundOnly:true} : x); Alert.alert('GPS', msg); }
  }
  function pauseRun() { if (!activeRun || activeRun.pausedAt) return; setActiveRun({...activeRun, pausedAt:Date.now()}); say('Pausa'); }
  function resumeRun() { if (!activeRun?.pausedAt) return; setActiveRun({...activeRun, pausedMs:(activeRun.pausedMs||0) + Date.now() - activeRun.pausedAt, pausedAt:null, seg:(activeRun.seg||0)+1}); say('Si riparte'); }
  // ogni secondo: punti GPS nuovi + annuncio vocale a ogni km
  useEffect(() => {
    if (!activeRun) return;
    const id = setInterval(() => {
      const fresh = drainPoints();
      setActiveRun((r:any) => {
        if (!r) return r;
        if (r.pausedAt || !fresh.length) return r;
        const pts = [...r.points, ...fresh.filter((p:any)=>p.t >= r.startedAt).map((p:any)=>({...p, mt:Math.max(0, (p.t - r.startedAt - (r.pausedMs||0))/1000), seg:r.seg||0}))];
        const c = cumulative(cleanTrack(pts)); const km = Math.floor((c[c.length-1] || 0) / 1000);
        if (km > (r.kmSaid || 0) && settingsRef.current.runVoice !== false) {
          const sp = kmSplits(cleanTrack(pts)); const last = sp[sp.length-1] || 0; const tot = runMoving(r);
          say(`${km} chilometr${km === 1 ? 'o' : 'i'}. Tempo ${formatDuration(tot).replace(/:/g, ' ')}. Ultimo chilometro ${formatPace(last).replace(':', ' e ')}.`);
        }
        return {...r, points:pts, kmSaid:Math.max(r.kmSaid || 0, km)};
      });
      setRunTick(t=>t+1);
    }, 1000);
    return () => clearInterval(id);
  }, [!!activeRun]);
  // app riaperta durante una corsa: se il GPS si è fermato lo riaccendo
  useEffect(() => { if (hydrated && activeRun && !activeRun.pausedAt) gpsRunning().then(on=>{ if (!on) startGps(C.accent); }); }, [hydrated]);
  useEffect(() => {
    if (activeRun && (activeRun.foregroundOnly || settings.keepAwake)) activateKeepAwakeAsync('run').catch(()=>null);
    else deactivateKeepAwake('run').catch(()=>null);
  }, [!!activeRun, activeRun?.foregroundOnly, settings.keepAwake]);
  function finishRun() {
    if (!activeRun) return;
    const sum = runSummary(activeRun.points, runMoving());
    if (sum.distanceKm < 0.05) return Alert.alert('Nessuna distanza registrata', 'Il GPS non ha tracciato un percorso, quindi non c’è una corsa da salvare. Se hai corso, puoi aggiungerla a mano da Corsa → Aggiungi corsa senza GPS.', [
      {text:'Continua', style:'cancel'}, {text:'Chiudi corsa', style:'destructive', onPress:()=>{ stopGps(); setActiveRun(null); goTab('home'); }}]);
    Alert.alert('Fine corsa?', `${sum.distanceKm.toFixed(2).replace('.', ',')} km in ${formatDuration(sum.durationSec)}`, [
      {text:'Continua', style:'cancel'},
      {text:'Scarta', style:'destructive', onPress:()=>Alert.alert('Scartare la corsa?', 'Il percorso non viene salvato.', [{text:'No', style:'cancel'}, {text:'Scarta', style:'destructive', onPress:()=>{ stopGps(); setActiveRun(null); }}])},
      {text:'Salva', onPress:()=>{
        const [w, e] = runWorkout({...sum, id:activeRun.id, startedAt:activeRun.startedAt, route:simplifyRoute(activeRun.points)});
        setHistory(h=>mergeHistory([w, e], h));
        stopGps(); setActiveRun(null);
        say(`Corsa salvata. ${sum.distanceKm.toFixed(1).replace('.', ' virgola ')} chilometri.`);
        goTab('home'); setSheet({type:'run', id:w.id});
      }}
    ]);
  }
  function addManualRun(km:string, time:string, dateKey:string) {
    const d = parseWeight(km); const sec = parseDurationInput(/[:.,]/.test(time) ? time : String(num(time,0)*60));
    if (!d || d < 0 || !sec) { Alert.alert('Dati mancanti', 'Scrivi i km (es. 5,2) e il tempo (minuti, oppure 28:30 o 1:05:30).'); return false; }
    if (!isPastDateKey(dateKey || todayKey())) { Alert.alert('Data non valida', 'Scegli oggi o un giorno passato.'); return false; }
    const start = dateFromKey(dateKey || todayKey()); start.setHours(12, 0, 0, 0);
    const [w, e] = runWorkout({id:`run-manual-${Date.now()}`, manual:true, title:'Corsa (manuale)', startedAt:start.getTime(), distanceKm:d, durationSec:sec, paceSecPerKm:Math.round(sec/d), splits:[], best:{}, route:[]});
    setHistory(h=>mergeHistory([w, e], h)); Keyboard.dismiss();
    Alert.alert('Corsa aggiunta', `${d} km in ${formatDuration(sec)} (passo ${formatPace(sec/d)}/km).`);
    return true;
  }
  async function exportGPX(w:any) {
    if (!toArray(w?.run?.route).length) return Alert.alert('Nessun percorso', 'Questa corsa non ha il tracciato GPS.');
    try {
      const path = await Store.writeShareFile(`corsa_${localDateKey(w.date)}.gpx`, toGPX(w));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path, {mimeType:'application/gpx+xml', dialogTitle:'Esporta GPX'});
    } catch (e:any) { Alert.alert('Errore export', String(e?.message || e)); }
  }

  // ---------------- WOD ----------------
  const wodRunOf = (ex:any) => ex?.wodRun || {startAt:null, elapsedBefore:0, rounds:0, extra:0, finished:false};
  function wodStart() {
    clearRest();
    mutateLive(ex=>{ const r = wodRunOf(ex); ex.wodRun = {...r, finished:false, startAt: (r.elapsedBefore || 0) === 0 ? Date.now() + 5000 : Date.now()}; });
    if (!wodRunOf(live).elapsedBefore) say('Si parte tra cinque secondi');
  }
  function wodPause() { mutateLive(ex=>{ const r = wodRunOf(ex); const e = wodElapsed(r); ex.wodRun = {...r, startAt:null, elapsedBefore: Math.max(0, e)}; }); }
  function wodReset() {
    Alert.alert('Azzerare il WOD?', 'Timer e round tornano a zero.', [{text:'Annulla', style:'cancel'}, {text:'Azzera', style:'destructive', onPress:()=>mutateLive(ex=>{
      ex.wodRun = {startAt:null, elapsedBefore:0, rounds:0, extra:0, finished:false};
      ex.log = toArray(ex.log).map((x:any)=>({...x, done:false}));
    })}]);
  }
  const wodRound = (d:number) => mutateLive(ex=>{ const r = wodRunOf(ex); ex.wodRun = {...r, rounds:Math.max(0, (r.rounds||0)+d)}; });
  const wodExtra = (d:number) => mutateLive(ex=>{ const r = wodRunOf(ex); ex.wodRun = {...r, extra:Math.max(0, (r.extra||0)+d)}; });
  function wodFinish(auto:boolean) {
    if (!live?.wod) return;
    const w = live.wod; const r = wodRunOf(live);
    const e = Math.max(0, wodElapsed(r));
    const clock = wodClock(w, e, toArray(live.circuit).length);
    const capped = w.format === 'for_time' && auto;
    const dur = Math.round(auto && clock.total ? clock.total : e);
    const rounds = w.format === 'emom' ? (auto ? w.minutes : Math.min(w.minutes, Math.floor(e / w.every)))
      : (w.format === 'tabata' || w.format === 'intervals') ? (auto ? w.rounds : clock.interval + 1)
      : (r.rounds || 0);
    const score = w.format === 'amrap' || w.format === 'rounds' || w.format === 'for_time' ? `${r.rounds || 0} round${r.extra ? ` + ${r.extra} rip.` : ''}` : `${rounds} intervalli`;
    mutateLive(ex=>{
      ex.wodRun = {...r, startAt:null, elapsedBefore:dur, finished:true};
      if (!toArray(ex.log).length) ex.log = defaultLogFor(ex, records);
      ex.log[0] = {...ex.log[0], rounds:String(rounds), durationSec:fmt(dur), note:`${capped ? 'TIME CAP · ' : ''}${score}${r.extra ? '' : ''}`, done:true};
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
    if (!auto) say(`Finito. ${w.format === 'for_time' ? `Tempo ${Math.floor(dur/60)} minuti e ${dur%60} secondi` : score}`);
    const others = toArray(activeWorkout?.blocks).filter((_:any,i:number)=>i !== currentIndex);
    if (num(live.restSeconds, 0) > 0 && settings.autoRest && others.length && !allSetsDone({blocks:others})) startTimer(num(live.restSeconds, 0));
  }
  function showMove(m:any) {
    const name = m.exerciseName || m.name;
    setSheet({type:'exercise', block:{id:`move-${name}`, exerciseName:name, equipmentName:m.weight, sets:1, reps:m.reps, restSeconds:0, tracking:{mode:'reps'}, targetMuscles:[], execution:txt(m.execution).trim() || stationGuide(name), notes:m.notes, alternatives:toArray(m.alternatives).map((n:string)=>({exerciseName:n}))}});
  }

  // ---------------- Circuito guidato ----------------
  const circuitRunOf = (ex:any) => ex?.circuitRun || CIRCUIT_IDLE;
  /** Applica un passo al circuito dell'esercizio corrente; a fine circuito registra round e tempo. */
  function circuitUpdate(fn:(steps:any[], run:any, now:number)=>any) {
    if (!live) return;
    const now = Date.now();
    const plan = circuitPlan(live); const steps = circuitSteps(plan);
    const prev = circuitRunOf(live);
    const r = fn(steps, circuitSync(steps, prev, now), now);
    if (!r || r === prev) return;
    const justFinished = r.finished && !prev.finished;
    mutateLive(ex=>{
      ex.circuitRun = r;
      if (justFinished) {
        const v:any = circuitView(steps, r, now);
        ex.log = [{...(defaultLogFor({...ex, sets:1}, records)[0]), rounds:String(v.roundsDone), durationSec:fmt(v.elapsed), note:`${v.roundsDone}/${plan.rounds} round`, done:true}];
      }
    });
    // notifica di fine passo a tempo (schermo spento)
    const v:any = circuitView(steps, r, now);
    if (!r.finished && !r.pausedAt && v.step?.seconds && settings.timerNotification) {
      const left = v.phase === 'pre' ? v.remaining + v.step.seconds : v.remaining;
      const nx = v.step.kind === 'rest' ? plan.stations[v.step.station] : nextWorkStep(steps, r.i) ? plan.stations[nextWorkStep(steps, r.i)!.station] : null;
      scheduleRestEnd(left, nx ? `Tocca a: ${nx.name}` : 'Circuito finito', v.step.kind === 'rest' ? '⏱ Recupero finito' : '⏱ Stazione finita');
    } else cancelRestEnd();
    if (justFinished) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
      Vibration.vibrate([0,400,150,400]);
      const v2:any = circuitView(steps, r, now);
      say(`Circuito finito: ${v2.roundsDone} round in ${Math.floor(v2.elapsed/60)} minuti e ${Math.round(v2.elapsed%60)} secondi`);
    }
  }
  function circuitStartRun() { clearRest(); setSetClock(null); say('Si parte tra cinque secondi'); circuitUpdate((_s, _r, now)=>circuitStart(now)); }
  const circuitDone = () => circuitUpdate((st, r, now)=>circuitAdvance(st, r, now));
  const circuitBackStep = () => circuitUpdate((st, r, now)=>circuitBack(st, r, now));
  const circuitPauseRun = () => circuitUpdate((_s, r, now)=>circuitPause(r, now));
  const circuitResumeRun = () => circuitUpdate((_s, r, now)=>circuitResume(r, now));
  const circuitSyncRun = (_r:any) => circuitUpdate((st, r)=>r);
  function circuitFinishRun() {
    circuitUpdate((st, r, now)=>{ const at = r.pausedAt || now; return {...r, finished:true, endAt:at, pausedAt:0, i: r.i}; });
  }
  function circuitReset() {
    Alert.alert('Rifare il circuito?', 'Tempo e round tornano a zero.', [{text:'Annulla', style:'cancel'}, {text:'Azzera', style:'destructive', onPress:()=>{ cancelRestEnd(); mutateLive(ex=>{
      ex.circuitRun = CIRCUIT_IDLE; ex.log = toArray(ex.log).slice(0,1).map((x:any)=>({...x, done:false}));
    }); }}]);
  }
  const circuitStationRest = (sec:number) => mutateLive(ex=>{ ex.restBetweenStationsSec = sec; });
  /** Sostituisce una stazione nell'allenamento e, se il blocco viene dalla scheda, anche nella scheda. */
  function circuitSwap(i:number, name:string) {
    if (!live) return;
    const old = live.circuit?.[i]?.exerciseName;
    const swap = (c:any) => ({...c, exerciseName:name, weight:/manubri|kettlebell/i.test(name) ? '' : c.weight, execution:'', notes:`Al posto di ${old}`});
    mutateLive(ex=>{ ex.circuit = toArray(ex.circuit).map((c:any, k:number)=>k === i ? swap(c) : c); });
    let inPlan = false;
    mutateBundle(b=>{ toArray(b.programs).forEach((p:any)=>toArray(p.days).forEach((d:any)=>toArray(d.blocks).forEach((bl:any)=>{
      if (bl.id === live.id && toArray(bl.circuit)[i]?.exerciseName === old) { bl.circuit[i] = swap(bl.circuit[i]); inPlan = true; }
    }))); });
    say(`${old} sostituito con ${name}`);
    Alert.alert('Stazione sostituita', `${old} → ${name}. La modifica vale anche per la scheda (se l’esercizio viene da una scheda salvata).`);
  }

  // ---------------- Scheda attiva ----------------
  /** Sceglie la scheda da seguire: Home propone il suo prossimo giorno. */
  function selectProgram(i:number) {
    const p = bundle?.programs?.[i]; if (!p) return;
    const e = programEnv(p);
    setSettings((x:any)=>({...x, activeProgramId:p.id, environment:e, activeProgramByEnv:{...(x.activeProgramByEnv||{}), [e]:p.id}}));
    setProgramIndex(i); setDayIndex(programProgress(p, history).nextDayIndex);
  }
  /** Cambia ambiente (Palestra / CrossFit): schede, prossimo allenamento, storico, record e report separati. */
  function selectEnv(e:string, force = false) {
    if (e === env && !force) return;
    const programs = toArray(bundle?.programs);
    const wanted = settings.activeProgramByEnv?.[e];
    let i = programs.findIndex((p:any)=>p.id === wanted && programEnv(p) === e);
    if (i < 0) i = programs.findIndex((p:any)=>programEnv(p) === e);
    setSettings((x:any)=>({...x, environment:e}));
    if (i >= 0) { setProgramIndex(i); setDayIndex(programProgress(programs[i], history).nextDayIndex); }
    setHistoryFilter(''); say(e === 'crossfit' ? 'Ambiente CrossFit' : e === 'corsa' ? 'Corsa' : 'Ambiente palestra');
  }

  // ---------------- Immagini offline ----------------
  function bundleImageUrls(b:any = bundle) {
    const urls:string[] = [];
    toArray(b?.programs).forEach((p:any)=>toArray(p.days).forEach((d:any)=>toArray(d.blocks).forEach((x:any)=>[x, ...toArray(x.alternatives)].forEach((e:any)=>{
      const photo = e.imageUrl || catalogImageFor(e); if (photo) urls.push(photo);
      demoFrames(e).forEach(f=>urls.push(f));
    }))));
    return urls;
  }
  async function downloadImages(silent = false) {
    const urls = bundleImageUrls();
    if (!urls.length) { if (!silent) Alert.alert('Nessuna immagine', 'Importa prima una scheda.'); return; }
    setPrefetch({done:0, total:urls.length});
    const r = await prefetchAll(urls, (done, total)=>setPrefetch({done, total}));
    setPrefetch(null);
    if (!silent) Alert.alert('Immagini salvate', `${r.ok} su ${r.total} immagini disponibili anche senza internet.${r.ok < r.total ? ' Le altre verranno scaricate appena c’è rete.' : ''}`);
  }
  // scarica in automatico le immagini quando cambia la scheda
  useEffect(() => { if (hydrated && bundle && settings.offlineImages !== false) { const t = setTimeout(()=>downloadImages(true), 3000); return () => clearTimeout(t); } }, [hydrated, bundle]);

  // ---------------- Profili ----------------
  const activeProfile = profiles.list.find(p=>p.id === profiles.active) || profiles.list[0];
  async function switchProfile(id:string, registry = profiles) {
    if (id === registry.active && registry === profiles) return setSheet(null);
    if (activeRun) return Alert.alert('Corsa in corso', 'Termina la corsa prima di cambiare profilo.');
    // 1) stop ai salvataggi automatici, 2) salvo il profilo attuale, 3) carico l'altro
    setHydrated(false);
    clearRest();
    await Store.saveState(currentState());
    Store.setProfile(id);
    const next = {...registry, active:id};
    setProfiles(next); await Store.saveProfiles(next);
    applyState(migrateState({}));
    setBundle(null); setActiveWorkout(null); setSetClock(null); setEditingWorkoutId(null); setBackupDirectoryUri(''); setLastExternalBackupAt('');
    setRequest(EMPTY_REQUEST); setSettings(DEFAULT_SETTINGS);
    const {state} = await Store.loadState();
    if (state) applyState(state);
    setSheet(null); setTab('home'); setHydrated(true);
  }
  async function addProfile() {
    if (activeRun) return Alert.alert('Corsa in corso', 'Termina la corsa prima di cambiare profilo.');
    const name = profileDraft.trim();
    if (!name) return Alert.alert('Nome mancante', 'Scrivi il nome della persona.');
    const id = `p${Date.now().toString(36)}`;
    const reg = {...profiles, list:[...profiles.list, {id, name}]};
    setProfileDraft(''); Keyboard.dismiss();
    await switchProfile(id, reg);
    Alert.alert(`Profilo ${name} creato`, 'Ha storico, schede, impostazioni e colori separati. Importa una scheda e scegli il colore in Altro → Aspetto.');
  }
  async function renameProfile(id:string, name:string) {
    const reg = {...profiles, list:profiles.list.map(p=>p.id === id ? {...p, name} : p)};
    setProfiles(reg); await Store.saveProfiles(reg);
  }
  function deleteProfile(id:string) {
    const p = profiles.list.find(x=>x.id === id); if (!p || id === 'default') return;
    if (activeRun) return Alert.alert('Corsa in corso', 'Termina la corsa prima di eliminare un profilo.');
    Alert.alert(`Eliminare il profilo ${p.name}?`, 'Il profilo sparisce dall’elenco. Il suo file dati viene archiviato sul telefono, non cancellato.', [
      {text:'Annulla', style:'cancel'},
      {text:'Elimina', style:'destructive', onPress:async ()=>{
        const reg = {...profiles, list:profiles.list.filter(x=>x.id !== id)};
        if (profiles.active === id) await switchProfile('default', reg); else { setProfiles(reg); await Store.saveProfiles(reg); }
        await Store.archiveProfile(id);
      }}
    ]);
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
    setBundle(null); setRequest(EMPTY_REQUEST); setSettings(DEFAULT_SETTINGS); setActiveWorkout(null); setSetClock(null); setBackupDirectoryUri('');
    goTab('home');
    Alert.alert('App azzerata', 'Ho salvato uno snapshot dei dati precedenti: puoi recuperarli da Altro → Snapshot interni.');
  }

  // =====================================================================
  // Allenamento live
  // =====================================================================
  function previousLogFor(key:string) { return envHistory.find((h:any)=>h.kind==='exercise' && exerciseKey(h)===key && toArray(h.log).length)?.log || []; }
  function exerciseHistory(key:string) { return envHistory.filter((h:any)=>h.kind==='exercise' && exerciseKey(h)===key); }
  function prepareBlock(b:any) { const key = exerciseKey(b); return {...b, log: defaultLogFor(b, records, previousLogFor(key))}; }

  function liveStats() {
    if (!activeWorkout) return {doneSets:0,totalSets:0,volume:0,doneEx:0,totalEx:0,minutes:0};
    const bl = toArray(activeWorkout.blocks); const all = bl.flatMap((b:any)=>toArray(b.log));
    return {
      doneSets: all.filter((x:any)=>x.done).length, totalSets: all.length,
      volume: Math.round(bl.reduce((a:number,b:any)=>a+logVolume(b.log),0)),
      doneEx: bl.filter((b:any)=>toArray(b.log).some((x:any)=>x.done)).length, totalEx: bl.length,
      minutes: sessionMinutes(activeWorkout)
    };
  }

  function confirmReplaceActive(fn:()=>void) {
    if (activeRun) return Alert.alert('Corsa in corso', 'Termina la corsa prima di iniziare un allenamento.', [{text:'Annulla', style:'cancel'}, {text:'Vai alla corsa', onPress:()=>goTab('live')}]);
    if (!activeWorkout) return fn();
    Alert.alert('Allenamento in corso', 'C’è già una sessione aperta. Vuoi abbandonarla e iniziarne una nuova?', [
      {text:'Annulla', style:'cancel'}, {text:'Riprendi quella', onPress:()=>goTab('live')}, {text:'Nuova', style:'destructive', onPress:fn}
    ]);
  }

  function beginSession(w:any) {
    if (!w.environment) w = {...w, environment: env};
    clearRest(); setSetClock(null); setActiveWorkout(w); setCurrentIndex(0); setWorkoutNote(w.note || ''); setEditingWorkoutId(w.editingId || null); goTab('live');
    if (!w.editingId && !w.manualEntry) say(`Si comincia: ${w.dayName}. ${w.blocks?.[0] ? `Primo esercizio: ${w.blocks[0].exerciseName}` : ''}`);
  }

  function startWorkout(pIdx = programIndex, dIdx = dayIndex) {
    const p = bundle?.programs?.[pIdx]; const d = p?.days?.[dIdx];
    if (!p) return Alert.alert('Nessuna scheda', 'Importa prima una scheda (Schede → Importa).');
    if (!d || !toArray(d.blocks).length) return Alert.alert('Giorno vuoto', 'Questo giorno non ha esercizi. Aggiungili da Schede.');
    confirmReplaceActive(()=>{
      setProgramIndex(pIdx); setDayIndex(dIdx);
      beginSession({id:`workout-${Date.now()}`, programId:p.id, programTitle:p.title, dayName:d.name, environment:programEnv(p), startedAt:new Date().toISOString(), blocks:clone(d.blocks).map(prepareBlock)});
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
    if (!isPastDateKey(date)) return Alert.alert('Data non valida', 'Scegli oggi o un giorno passato.');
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
    copy.lastActivityAt = Date.now();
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
  /** Tocco su SUGGERITO: mette quel peso in tutte le serie di lavoro ancora da fare. */
  function applySuggested(kg:any) {
    mutateLive(ex=>{ ex.log = toArray(ex.log).map((x:any)=>x.done || x.setType === 'warmup' ? x : {...x, weightKg:String(kg)}); });
    Haptics.selectionAsync().catch(()=>null);
  }
  function toggleSet(i:number) {
    if (setClock && setClock.ex === currentIndex && setClock.set === i) { setSetClock(null); cancelRestEnd(); }
    markSet(currentIndex, i, null);
  }
  /** Spunta (o toglie la spunta a) una serie. Con extra la serie viene segnata fatta con quei valori (es. tempo del cronometro). */
  function markSet(exIdx:number, i:number, extra:any) {
    if (!activeWorkout) return;
    const copy = clone(activeWorkout); const ex = copy.blocks[exIdx];
    if (!ex) return;
    if (!ex.log) ex.log = defaultLogFor(ex, records);
    if (!ex.log[i]) return;
    const willBeDone = extra ? true : !ex.log[i]?.done;
    ex.log[i] = willBeDone ? {...fillFromHints({...ex.log[i], ...(extra || {})}), done:true} : {...ex.log[i], done:false};
    copy.lastActivityAt = Date.now();
    setActiveWorkout(copy);
    if (!willBeDone) return;
    if (copy.programId && allSetsDone(copy) && !copy.manualEntry && !copy.editingId) {
      // ultima serie dell'allenamento: niente recupero, si va al riepilogo
      clearRest(); say('Allenamento completato. Ottimo lavoro.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
      setTab('live'); setSheet({type:'finish'}); return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>null);
    const step = settings.supersetGuide !== false ? supersetStep(copy.blocks, exIdx) : null;
    if (step && !step.rest) {
      // superset: subito al prossimo esercizio del gruppo, senza recupero
      const nx = copy.blocks[step.next]; const k = toArray(nx.log).findIndex((x:any)=>!x.done);
      clearRest(); setCurrentIndex(step.next); scrollTop();
      say(`Superset ${step.group}: ${nx.exerciseName}. ${spokenSet(nx.log?.[k], txt(nx.tracking?.mode,'weight_reps'))}`);
      return;
    }
    const restSec = step ? Math.max(...copy.blocks.filter((b:any)=>txt(b.supersetGroup).trim() === step.group).map((b:any)=>num(b.restSeconds, 60))) : num(ex.restSeconds, settings.defaultRestSeconds || 90);
    if (step && step.rest) { setCurrentIndex(step.next); liveRef.current = {w:copy, i:step.next}; scrollTop(); }
    if (settings.autoRest && !activeWorkout.manualEntry) startTimer(restSec);
  }
  function scrollTop() { requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:true})); }
  function adjustLiveSets(delta:number):boolean {
    if (delta < 0) {
      // si toglie l'ultima serie ancora da fare: quelle già spuntate non si perdono
      const k = removableSetIndex(live?.log);
      if (k < 0) { if (live) Alert.alert('Nessuna serie da togliere', toArray(live.log).length <= 1 ? 'Resta una sola serie: per eliminare l’esercizio usa Opzioni → Rimuovi.' : 'Le serie sono già fatte: togli prima la spunta a quella da eliminare.'); return false; }
      if (setClock && setClock.ex === currentIndex && setClock.set >= k) cancelClock();
      mutateLive(ex=>{ ex.log = ex.log.filter((_:any,j:number)=>j !== k).map((x:any,j:number)=>({...x, set:j+1})); ex.sets = ex.log.filter((x:any)=>x.setType !== 'warmup').length || 1; });
      return true;
    }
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
    return true;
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
    const k = Math.max(0, Math.min(i, activeWorkout.blocks.length-1));
    setCurrentIndex(k);
    const b = activeWorkout.blocks[k];
    const wasSkipped = k < currentIndex && skippedBefore(activeWorkout.blocks, currentIndex).includes(k);
    if (b && k !== currentIndex) say(`${wasSkipped ? 'Torni all’esercizio saltato: ' : ''}${b.exerciseName}. ${b.sets} serie da ${txt(b.reps).replace('-', ' a ')}`);
    requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:true}));
  }
  function moveLive(dir:number) {
    const t = currentIndex + dir;
    if (!activeWorkout || t < 0 || t >= activeWorkout.blocks.length) return;
    const copy = clone(activeWorkout); const [it] = copy.blocks.splice(currentIndex, 1); copy.blocks.splice(t, 0, it);
    if (setClock) cancelClock();
    setActiveWorkout(copy); setCurrentIndex(t);
  }
  function removeLive() {
    if (!activeWorkout) return;
    Alert.alert('Rimuovere esercizio?', live?.exerciseName || '', [
      {text:'Annulla', style:'cancel'},
      {text:'Rimuovi', style:'destructive', onPress:()=>{ if (setClock) cancelClock(); const copy = clone(activeWorkout); copy.blocks.splice(currentIndex,1); setActiveWorkout(copy); setCurrentIndex(Math.max(0, Math.min(currentIndex, copy.blocks.length-1))); }}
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
    if (setClock && setClock.ex >= currentIndex) cancelClock();
    const r = replaceBlock(copy.blocks, currentIndex, repl);
    copy.blocks = r.blocks; setActiveWorkout(copy); setCurrentIndex(r.index); setSheet(null);
    if (r.index !== currentIndex) Alert.alert('Esercizio sostituito', `Le serie già fatte di ${old.exerciseName} restano salvate. Con ${repl.exerciseName} fai quelle che mancano.`);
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
    const minutes = Math.max(1, sessionMinutes(activeWorkout));
    const workout = {
      id, kind:'workout', date, startedAt:activeWorkout.startedAt, programId:activeWorkout.programId || toArray(bundle?.programs).find((p:any)=>p.title === activeWorkout.programTitle)?.id || '', programTitle:activeWorkout.programTitle, dayName:activeWorkout.dayName, environment: activeWorkout.environment || env,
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
    clearRest(); setActiveWorkout(null); setSetClock(null); setCurrentIndex(0); setWorkoutNote(''); setEditingWorkoutId(null); setSheet(null);
    Store.writeSnapshot({...currentState(), history:nextHistory}, 'auto');
    goTab('progress');
    const prs = workout.prs.length;
    Alert.alert(editingId ? 'Allenamento aggiornato' : 'Allenamento salvato 💪',
      `${workout.summary} · ${minutes} min · volume ${workout.volume} kg${prs ? `\n🏆 ${prs} nuovi record:\n` + workout.prs.slice(0,5).map((p:any)=>`• ${p.exercise}: ${p.type} ${p.value}`).join('\n') : ''}`);
  }

  function closeWorkoutNow() { clearRest(); setActiveWorkout(null); setSetClock(null); setEditingWorkoutId(null); setSheet(null); }
  /** Cambio ambiente con un allenamento aperto: prima si decide cosa farne (prima il pulsante era solo disattivato). */
  function requestEnv(e:string) {
    if (e === env) return;
    if (!activeWorkout) return selectEnv(e);
    const label = e === 'crossfit' ? 'CrossFit' : e === 'corsa' ? 'Corsa' : 'Palestra';
    const n = doneSetsCount(activeWorkout);
    if (!n) return Alert.alert('Allenamento aperto', `“${activeWorkout.dayName}” è ancora aperto ma senza serie fatte. Lo chiudo e passo a ${label}?`, [
      {text:'Annulla', style:'cancel'}, {text:`Chiudi e vai a ${label}`, onPress:()=>{ closeWorkoutNow(); selectEnv(e, true); }}]);
    Alert.alert('Allenamento in corso', `“${activeWorkout.dayName}” ha ${n} serie fatte. Salvalo prima di cambiare ambiente, oppure abbandonalo.`, [
      {text:'Annulla', style:'cancel'},
      {text:'Salva', onPress:()=>{ goTab('live'); setSheet({type:'finish'}); }},
      {text:'Abbandona e cambia', style:'destructive', onPress:()=>{ closeWorkoutNow(); selectEnv(e, true); }}]);
  }
  // ---- Home: menu principale (Palestra / CrossFit / Corsa) e riepilogo per ciascuno ----
  const envCards = useMemo(() => {
    const wk = mondayOf(new Date()).getTime();
    const thisWeek = (l:any[]) => l.filter((h:any)=>h.kind === 'workout' && new Date(h.date).getTime() >= wk).length;
    const out:any = {};
    (['palestra','crossfit'] as Env[]).forEach(e => {
      const hist = historyForEnv(history, bundle, e);
      const idx = toArray(bundle?.programs).map((p:any,i:number)=>({p,i})).filter(({p})=>programEnv(p) === e).map(({i})=>i);
      const n = idx.length ? nextWorkoutFor({programs: idx.map(i=>bundle.programs[i])}, hist, settings.activeProgramByEnv?.[e] || '') : null;
      const last = hist.find((h:any)=>h.kind === 'workout');
      out[e] = {week: thisWeek(hist), last, programs: idx.length, next: n ? {...n, programIndex: idx[n.programIndex] ?? idx[0], dayName: bundle.programs[idx[n.programIndex] ?? idx[0]]?.days?.[n.dayIndex]?.name} : null};
    });
    const rs = runStats(historyForEnv(history, bundle, 'corsa'));
    out.corsa = {week: thisWeek(rs.runs), weekKm: rs.weekKm, last: rs.runs[0], count: rs.count};
    // settimana in corso: giorni con allenamento, per ambiente
    const days:any = {}; history.filter((h:any)=>h.kind === 'workout' && new Date(h.date).getTime() >= wk).forEach((h:any)=>{ const k = localDateKey(h.date); (days[k] = days[k] || new Set()).add(workoutEnv(h, toArray(bundle?.programs))); });
    out.weekDays = days;
    out.streak = weekStreak(history.filter((h:any)=>h.kind === 'workout' && workoutEnv(h, toArray(bundle?.programs)) !== 'corsa'), settings.weeklyGoal);
    return out;
  }, [history, bundle, settings.activeProgramByEnv, settings.weeklyGoal]);
  function openEnv(e:string) {
    if (e !== env) { if (activeWorkout && (activeWorkout.environment || 'palestra') !== e) return requestEnv(e); selectEnv(e); }
    setHomeView('env'); requestAnimationFrame(()=>scrollRef.current?.scrollTo({y:0, animated:false}));
  }
  function quickStart(e:string) {
    if (e === 'corsa') { return startRun(); }
    const c = envCards[e];
    if (activeWorkout) return goTab('live');
    if (!c?.next) { selectEnv(e); setHomeView('env'); return; }
    if (env !== e) selectEnv(e, true);
    startWorkout(c.next.programIndex, c.next.dayIndex);
  }

  // all'avvio: un allenamento dimenticato aperto da ore non deve bloccare l'app
  const staleChecked = useRef(false);
  useEffect(() => {
    if (!hydrated || staleChecked.current) return; staleChecked.current = true;
    if (!activeWorkout || !isStaleWorkout(activeWorkout)) return;
    const n = doneSetsCount(activeWorkout);
    if (!n) { closeWorkoutNow(); Alert.alert('Allenamento chiuso', `“${activeWorkout.dayName}” era rimasto aperto senza serie fatte: l’ho chiuso.`); return; }
    Alert.alert('Allenamento rimasto aperto', `“${activeWorkout.dayName}” è aperto da ore con ${n} serie fatte. La durata viene calcolata fino all’ultima serie.`, [
      {text:'Riprendi', style:'cancel'},
      {text:'Salva ora', onPress:()=>{ setTab('live'); setSheet({type:'finish'}); }},
      {text:'Abbandona', style:'destructive', onPress:closeWorkoutNow}]);
  }, [hydrated]);
  function discardWorkout() {
    Alert.alert(editingWorkoutId ? 'Annullare la modifica?' : 'Abbandonare l’allenamento?', editingWorkoutId ? 'L’allenamento salvato resta com’era.' : 'Le serie non salvate andranno perse.', [
      {text:'Continua', style:'cancel'},
      {text:editingWorkoutId ? 'Annulla modifica' : 'Abbandona', style:'destructive', onPress:()=>{ closeWorkoutNow(); goTab('home'); }}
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
    b.programs.push({id:`program-${Date.now()}`, environment:env, title:env === 'crossfit' ? 'Nuova scheda CrossFit' : 'Nuova scheda', durationWeeks:4, goal:'', style:env === 'crossfit' ? 'funzionale' : 'custom', days:[{name:'Giorno 1', blocks:[]}]});
    setBundle(b); setProgramIndex(b.programs.length-1); setDayIndex(0); setEditMode(true);
  }
  function duplicateProgram() { mutateBundle(b=>{ const p = clone(program); p.id = `program-${Date.now()}`; p.title += ' (copia)'; b.programs.push(p); }); setProgramIndex(bundle.programs.length); setDayIndex(0); }
  function deleteProgram() {
    Alert.alert('Eliminare la scheda?', `${program?.title}\nStorico e record non vengono toccati.`, [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:async ()=>{
      await Store.writeSnapshot(currentState(), 'pre-delete');
      const rest = toArray(bundle?.programs).filter((_:any,i:number)=>i !== programIndex);
      const k = rest.findIndex((p:any)=>programEnv(p) === env); // resta nello stesso ambiente
      mutateBundle(b=>{ b.programs.splice(programIndex,1); }); setEditMode(false);
      setProgramIndex(Math.max(0, k)); setDayIndex(k >= 0 ? programProgress(rest[k], history).nextDayIndex : 0);
    }}]);
  }
  function addDay() { mutateBundle(b=>{ const p = b.programs[programIndex]; p.days.push({name:`Giorno ${p.days.length+1}`, blocks:[]}); }); setDayIndex(toArray(program?.days).length); }
  function duplicateDay() { mutateBundle(b=>{ const d = clone(day); d.name += ' (copia)'; d.blocks = toArray(d.blocks).map((x:any,i:number)=>({...x, id:`${x.id}-c${Date.now()}-${i}`})); b.programs[programIndex].days.push(d); }); setDayIndex(toArray(program?.days).length); }
  function deleteDay() {
    Alert.alert('Eliminare il giorno?', day?.name, [{text:'Annulla', style:'cancel'}, {text:'Elimina', style:'destructive', onPress:async ()=>{
      await Store.writeSnapshot(currentState(), 'pre-delete');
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
    const p = bundle?.programs?.[pIdx]; const d = p?.days?.[dIdx]; if (!d) return false;
    if (toArray(calendar[dateKey]).some((x:any)=>!x.done && x.dayName === d.name && (x.programId === p.id || x.programTitle === p.title))) return false; // già in programma
    setCalendar((c:any)=>({...c, [dateKey]:[...toArray(c[dateKey]), {programTitle:p.title, programId:p.id, dayName:d.name, dayIndex:dIdx, done:false}]}));
    return true;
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
  const headerSub = activeRun ? `● Corsa in corso · ${formatDuration(runMoving())}${activeRun.pausedAt ? ' · pausa' : ''}` : activeWorkout ? `● In corso: ${activeWorkout.dayName} · ${stats.minutes} min` : env === 'corsa' ? 'Corsa' : `${env === 'crossfit' ? 'CrossFit' : 'Palestra'} · ${program && programEnv(program) === env ? program.title : 'nessuna scheda'}`;
  const showRestBar = !!activeWorkout && (!!restEndAt || restDone) && !keyboardOpen;
  // barra fissa in allenamento: Prec. / microfono / Succ. sempre a portata di pollice
  const showLiveNav = tab === 'live' && !!activeWorkout?.blocks?.length && !keyboardOpen;
  const navNext = activeWorkout ? nextExerciseIndex(activeWorkout.blocks, currentIndex) : -1;
  const navSucc = navNext >= 0 ? navNext : (activeWorkout && currentIndex < activeWorkout.blocks.length - 1 ? currentIndex + 1 : -1);
  const navCurDone = !!live && toArray(live.log).length > 0 && toArray(live.log).every((x:any)=>x.done);

  const ctx:any = {applySuggested, progressTab, setProgressTab, openTool, setOpenTool, showLibrary, setShowLibrary, showDayPreview, setShowDayPreview, showAll, setShowAll, homeView, setHomeView, envCards, openEnv, quickStart, activeRun, runMoving, startRun, pauseRun, resumeRun, finishRun, addManualRun, exportGPX, requestEnv, exportHistoryForAI, voice, voiceLog, voiceHelp:VOICE_HELP, setClock, startSetClock, pauseClock, resumeClock, addClock, cancelClock, stopSetClock, env, envHistory, envProgramIdx, selectEnv, wodStart, wodPause, wodReset, wodRound, wodExtra, wodFinish, showMove, wodRunOf, circuitRunOf, circuitStartRun, circuitDone, circuitBackStep, circuitPauseRun, circuitResumeRun, circuitSyncRun, circuitFinishRun, circuitReset, circuitStationRest, circuitSwap, selectProgram, historyFilter, setHistoryFilter, activeProfile, activeWorkout, addAlt, addCircuit, addDay, addExercise, addFromLibrary, addLive, addProfile, addProgressPhoto, addRest, addWarmups, adjustAll, adjustLiveSets, adjustSet, announceNextSet, applyBackup, applyState, autoPicked, backupDirectoryUri, backupPayload, barWeight, beginSession, blocks, bodyMetrics, bundle, bundleImageUrls, calSelected, calWeek, calendar, clearRest, confirmReplaceActive, connectFolder, copyFromAbove, copyLastSession, copyPrevSession, currentIndex, currentState, customHex, cycleSetType, day, dayBlocks, dayIndex, deleteAlt, deleteCircuit, deleteDay, deleteExercise, deleteProfile, deleteProgram, deleteWorkout, discardWorkout, downloadImages, duplicateDay, duplicateExercise, duplicateProgram, editMode, editWorkout, editingWorkoutId, exerciseChart, exerciseHistory, expanded, exportFullBackup, exportHistory, exportRegenRequest, exportRequest, externalBackup, filter, finishWorkout, goTab, goToExercise, gym, headerSub, history, hydrated, importFile, insets, keyboardOpen, lastExternalBackupAt, library, libraryFiltered, live, liveRef, liveStats, manualDraft, mergeImport, metricDraft, moveExercise, moveLive, mutateBundle, mutateLive, newProgram, next, onRestFinished, openSnapshots, pickPhoto, planDay, prefetch, prepareBlock, previousLogFor, profileDraft, profiles, program, programIndex, progressPhotos, records, removeLive, removePlan, renameProfile, repeatWorkout, replaceLive, reportWeek, request, resetAll, rest, restDone, restEndAt, restNotified, restoreFromFolder, restoreSnapshot, saveMetric, saveStatus, scrollRef, scrollTop, search, sessionCopy, setActiveWorkout, setBackupDirectoryUri, setBarWeight, setBodyMetrics, setBundle, setCalSelected, setCalWeek, setCalendar, setCurrentIndex, setCustomHex, setDayIndex, setEditMode, setEditingWorkoutId, setExercisePhoto, setExpanded, setFilter, setHistory, setHydrated, setKeyboardOpen, setLastExternalBackupAt, setManualDraft, setMetricDraft, setPlanDone, setPrefetch, setProfileDraft, setProfiles, setProgramIndex, setProgressPhotos, setReportWeek, setReq, setRequest, setRest, setRestDone, setRestEndAt, setSaveStatus, setSearch, setSettings, setSheet, setShowUnavailable, setSnapshots, setTab, setWorkWeight, setWorkoutNote, settings, settingsRef, share, sheet, showRestBar, showUnavailable, snapshots, startFreeWorkout, startManualWorkout, startPlanned, startTimer, startWorkout, stateRef, stats, streak, switchProfile, syncRest, tab, toggleSet, updateAlt, updateCircuit, updateDayName, updateExercise, updateProgram, updateSet, warned10, weeklyCount, workWeight, workoutNote, workouts};
  ctx.renderHome = (...a:any[]) => Screens.renderHome(ctx, ...a);
  ctx.renderSchede = (...a:any[]) => Screens.renderSchede(ctx, ...a);
  ctx.renderLibraryList = (...a:any[]) => Screens.renderLibraryList(ctx, ...a);
  ctx.renderLive = (...a:any[]) => Screens.renderLive(ctx, ...a);
  ctx.renderReport = (...a:any[]) => Screens.renderReport(ctx, ...a);
  ctx.renderProgress = (...a:any[]) => Screens.renderProgress(ctx, ...a);
  ctx.renderTools = (...a:any[]) => Screens.renderTools(ctx, ...a);
  ctx.renderSheets = (...a:any[]) => Screens.renderSheets(ctx, ...a);
  ctx.renderRun = () => Screens.renderRun(ctx);
  ctx.renderRunSheet = () => Screens.renderRunSheet(ctx);
  return (
    <View style={[S.root,{paddingTop:insets.top}]}>
      <StatusBar style="light" />
      <View style={[S.header,{paddingTop:8}]}>
        <TouchableOpacity style={S.logo} onPress={()=>setSheet({type:'profiles'})} accessibilityLabel="Cambia profilo"><Text style={S.logoText}>{(activeProfile?.name || 'AI').slice(0,2).toUpperCase()}</Text></TouchableOpacity>
        <View style={{flex:1}}>
          <Text style={S.title}>Gym Coach{profiles.list.length > 1 ? ` · ${activeProfile?.name}` : ' Marco'}</Text>
          <Text style={[S.sub, activeWorkout && {color:C.accent}]} numberOfLines={1}>{headerSub}</Text>
        </View>
        {!!saveStatus.error && <TouchableOpacity onPress={()=>Alert.alert('Salvataggio non riuscito', `${saveStatus.error}\n\nEsporta subito un backup da Altro → Dati.`)}><Icon name="warning" color={C.danger} size={24} /></TouchableOpacity>}
      </View>

      <KeyboardAvoidingView style={{flex:1}} behavior="padding">
        <ScrollView ref={scrollRef} style={{flex:1}} contentContainerStyle={[S.content,{paddingBottom: (showRestBar ? 130 : 40) + (showLiveNav ? 64 : 0)}]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {!hydrated && <Empty icon="hourglass-outline" text="Caricamento dati…" />}
          {hydrated && tab === 'home' && ctx.renderHome()}
          {hydrated && tab === 'schede' && ctx.renderSchede()}
          {hydrated && tab === 'live' && (env === 'corsa' || (activeRun && !activeWorkout) ? ctx.renderRun() : ctx.renderLive())}
          {hydrated && tab === 'progress' && ctx.renderProgress()}
          {hydrated && tab === 'tools' && ctx.renderTools()}
        </ScrollView>
      </KeyboardAvoidingView>

      {showRestBar && <RestBar seconds={rest} finished={restDone && !restEndAt} onAdd={addRest} onSkip={clearRest} onOpen={()=>goTab('live')} next={upNext(activeWorkout?.blocks, currentIndex)} />}
      {showLiveNav && <View style={S.liveNav}>
        <Btn flex variant="secondary" icon="chevron-back" text="Prec." disabled={currentIndex===0} onPress={()=>goToExercise(currentIndex-1)} />
        <Btn variant={voice.listening ? 'primary' : 'secondary'} icon={voice.listening ? 'mic' : 'mic-outline'} onPress={voice.toggle} style={{paddingHorizontal:16}} />
        {navSucc < 0
          ? <Btn flex icon="flag" text="Termina" onPress={()=>setSheet({type:'finish'})} />
          : <Btn flex variant={navCurDone ? 'primary' : 'secondary'} icon={navSucc < currentIndex ? 'return-up-back' : 'chevron-forward'} text={navSucc < currentIndex ? `Saltato: ${activeWorkout.blocks[navSucc].exerciseName}` : navCurDone ? activeWorkout.blocks[navSucc].exerciseName : 'Succ.'} onPress={()=>goToExercise(navSucc)} />}
      </View>}
      {!keyboardOpen && <TabBar tab={tab} onChange={goTab} liveActive={!!activeWorkout || !!activeRun} bottomInset={insets.bottom} />}

      {sheet?.type === 'run' ? ctx.renderRunSheet() : ctx.renderSheets()}
    </View>
  );

}


