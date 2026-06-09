
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Image, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Screen = 'home'|'setup'|'programs'|'plan'|'live'|'calendar'|'tools'|'editor'|'history'|'analytics';
const KEY = 'aiGymCoachMarcoV5';

const EMPTY_REQUEST = {
  schema: 'ai_gym_coach_request_v1',
  createdAt: '',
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
    missingEquipment: ''
  },
  requestedPrograms: {
    strengthRoom: true,
    crossfitStyle: true,
    bodyweight: true,
    mobility: true
  },
  outputRequired: 'Genera un JSON ai_gym_coach_bundle_v3 compatibile con questa app.'
};

function normalizeBundle(input:any) {
  if (!input || input.schema !== 'ai_gym_coach_bundle_v3' || !Array.isArray(input.programs)) {
    throw new Error('JSON non valido. Serve schema ai_gym_coach_bundle_v3 con programs[].');
  }

  const clone = JSON.parse(JSON.stringify(input));

  clone.athlete = clone.athlete && typeof clone.athlete === 'object' ? clone.athlete : {};
  clone.programs = clone.programs.map((p:any, pi:number) => ({
    id: String(p?.id || `program-${pi + 1}`),
    title: String(p?.title || `Scheda ${pi + 1}`),
    durationWeeks: Number(p?.durationWeeks || 4),
    goal: String(p?.goal || ''),
    style: String(p?.style || 'custom'),
    days: Array.isArray(p?.days) ? p.days.map((d:any, di:number) => ({
      name: String(d?.name || `Giorno ${di + 1}`),
      blocks: Array.isArray(d?.blocks) ? d.blocks.map((b:any, bi:number) => ({
        type: String(b?.type || 'strength'),
        id: String(b?.id || `exercise-${pi + 1}-${di + 1}-${bi + 1}`),
        exerciseName: String(b?.exerciseName || `Esercizio ${bi + 1}`),
        equipmentName: String(b?.equipmentName || ''),
        brand: String(b?.brand || ''),
        line: String(b?.line || ''),
        imageUrl: String(b?.imageUrl || ''),
        localImageUri: String(b?.localImageUri || ''),
        imageLabel: String(b?.imageLabel || 'EX'),
        targetMuscles: Array.isArray(b?.targetMuscles) ? b.targetMuscles.map((x:any) => String(x)) : [],
        sets: Number(b?.sets || 1),
        reps: String(b?.reps || ''),
        targetWeight: String(b?.targetWeight || ''),
        restSeconds: Number(b?.restSeconds || 60),
        execution: String(b?.execution || ''),
        notes: String(b?.notes || ''),
        supersetGroup: String(b?.supersetGroup || ''),
        circuit: Array.isArray(b?.circuit) ? b.circuit.map((c:any) => ({
          exerciseName: String(c?.exerciseName || ''),
          reps: String(c?.reps || '')
        })) : []
      })) : []
    })) : []
  }));

  return clone;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [bundle, setBundle] = useState<any | null>(null);
  const [activeProgramIndex, setActiveProgramIndex] = useState(0);
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [current, setCurrent] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [records, setRecords] = useState<any>({});
  const [calendar, setCalendar] = useState<any>({});
  const [rest, setRest] = useState(0);
  const [request, setRequest] = useState<any>(EMPTY_REQUEST);
  const [editJson, setEditJson] = useState('');
  const [workWeight, setWorkWeight] = useState('100');
  const [plateTotal, setPlateTotal] = useState('100');
  const [barWeight, setBarWeight] = useState('20');
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const timerRef = useRef<any>(null);

  const program = bundle?.programs?.[activeProgramIndex] ?? null;
  const day = program?.days?.[activeDayIndex] ?? null;
  const allBlocks = program?.days?.reduce((acc:any[], d:any) => acc.concat(Array.isArray(d?.blocks) ? d.blocks : []), []) ?? [];

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (!raw) return;
      let s:any = {};
      try { s = JSON.parse(raw); } catch { s = {}; }
      setBundle(s.bundle ? normalizeBundle(s.bundle) : null);
      setActiveProgramIndex(s.activeProgramIndex ?? 0);
      setActiveDayIndex(s.activeDayIndex ?? 0);
      setCurrent(s.current ?? null);
      setHistory(s.history ?? []);
      setRecords(s.records ?? {});
      setCalendar(s.calendar ?? {});
      setRequest(s.request ?? EMPTY_REQUEST);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ bundle, activeProgramIndex, activeDayIndex, current, history, records, calendar, request }));
  }, [bundle, activeProgramIndex, activeDayIndex, current, history, records, calendar, request]);

  useEffect(() => {
    if (rest <= 0 && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
      Vibration.vibrate([250,100,250]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>null);
      Alert.alert('Timer finito', 'Recupero o blocco terminato.');
    }
  }, [rest]);

  const kpis = useMemo(() => ({
    programs: bundle?.programs?.length ?? 0,
    days: program?.days?.length ?? 0,
    blocks: allBlocks.length,
    logs: history.length,
    weights: Object.keys(records).length,
    planned: Object.values(calendar).reduce((acc:number, v:any) => acc + (Array.isArray(v) ? v.length : 0), 0)
  }), [bundle, program, allBlocks, history, records, calendar]);

  async function importJson() {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (picked.canceled) return;
      const uri = picked.assets?.[0]?.uri;
      if (!uri) throw new Error('File non selezionato.');
      const text = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
      const data = JSON.parse(text);
      if (data.schema === 'ai_gym_backup_v1') {
        setBundle(data.bundle ? normalizeBundle(data.bundle) : null);
        setActiveProgramIndex(data.activeProgramIndex ?? 0);
        setActiveDayIndex(data.activeDayIndex ?? 0);
        setHistory(data.history ?? []);
        setRecords(data.records ?? {});
        setCalendar(data.calendar ?? {});
        setRequest(data.request ?? EMPTY_REQUEST);
        setScreen('home');
        Alert.alert('Backup importato', 'Dati ripristinati.');
        return;
      }
      const normalized = normalizeBundle(data);
      setBundle(normalized);
      setActiveProgramIndex(0);
      setActiveDayIndex(0);
      setCurrent(null);
      setScreen('programs');
      Alert.alert('Import completato', 'Scheda JSON caricata.');
    } catch(e:any) {
      Alert.alert('Errore import', String(e?.message ?? e));
    }
  }

  async function shareJson(filename:string, data:any) {
    try {
      const path = FileSystem.documentDirectory + filename;
      await FileSystem.writeAsStringAsync(path, JSON.stringify(data, null, 2));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert('File creato', path);
    } catch(e:any) {
      Alert.alert('Errore export', String(e?.message ?? e));
    }
  }

  function exportRequest() {
    shareJson('richiesta_scheda_per_chatgpt.json', { ...request, createdAt: new Date().toISOString() });
  }
  function exportBackup() {
    shareJson('backup_ai_gym_marco.json', { schema:'ai_gym_backup_v1', bundle, activeProgramIndex, activeDayIndex, history, records, calendar, request, exportedAt:new Date().toISOString() });
  }
  function exportPlan() {
    if (!bundle) return Alert.alert('Nessuna scheda', 'Importa prima un JSON scheda.');
    shareJson('scheda_ai_gym_marco.json', bundle);
  }
  function exportHistory() {
    shareJson('storico_ai_gym_marco.json', { schema:'ai_gym_history_v1', history, records, calendar, exportedAt:new Date().toISOString() });
  }

  function setReq(path:string, value:any) {
    const copy = JSON.parse(JSON.stringify(request));
    const [a,b] = path.split('.');
    copy[a][b] = value;
    setRequest(copy);
  }

  function selectProgram(i:number) { setActiveProgramIndex(i); setActiveDayIndex(0); setScreen('plan'); }
  function selectDay(i:number) { setActiveDayIndex(i); setScreen('plan'); }
  function suggested(block:any) { return records[block.id]?.nextSuggestedWeight ?? records[block.id]?.lastWeight ?? block.targetWeight ?? '-'; }

  function ensureBundle() {
    if (!bundle) { Alert.alert('Nessuna scheda', 'Importa un JSON o esporta la richiesta per farmelo creare.'); return false; }
    return true;
  }

  function startBlock(block:any, idx:number) {
    const w = parseWeight(suggested(block));
    setCurrent({ ...block, blockIndex: idx, log: Array.from({ length: Number(block.sets)||1 }, (_, i) => ({ set: i+1, kg: w ? String(w) : '', repsDone: '', fatigue: '', done: false })) });
    setRest(0);
    setScreen('live');
  }

  function updateSet(i:number, key:string, value:string) {
    if (!current) return;
    setCurrent({ ...current, log: current.log.map((s:any, idx:number)=>idx===i?{...s,[key]:value}:s) });
  }

  function completeSet(i:number) {
    if (!current) return;
    setCurrent({ ...current, log: current.log.map((s:any, idx:number)=>idx===i?{...s,done:true}:s) });
    startTimer(Number(current.restSeconds)||60);
  }

  function startTimer(seconds?:number) {
    if (timerRef.current) clearInterval(timerRef.current);
    setRest(seconds ?? Number(current?.restSeconds) ?? 60);
    timerRef.current = setInterval(()=>setRest(v=>Math.max(0,v-1)), 1000);
  }
  function stopTimer(){ if(timerRef.current) clearInterval(timerRef.current); timerRef.current=null; setRest(0); }

  function saveBlock() {
    if (!current || !program || !day) return;
    const rec = computeRecord(current);
    setRecords((r:any)=>({...r,[current.id]:rec}));
    setHistory(h=>[{date:new Date().toISOString(),programTitle:program.title,dayName:day.name,exercise:current.exerciseName,equipment:current.equipmentName,type:current.type,muscles:current.targetMuscles??[],log:current.log,record:rec},...h]);
    setCurrent(null); stopTimer(); setScreen('plan');
  }

  function updateBlock(idx:number, key:string, value:any) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    const b = copy.programs[activeProgramIndex].days[activeDayIndex].blocks[idx];
    if (key === 'sets' || key === 'restSeconds') b[key] = Number(value)||0;
    else if (key === 'targetMuscles') b[key] = String(value).split(',').map((x:string)=>x.trim()).filter(Boolean);
    else b[key] = value;
    setBundle(copy);
  }

  function addExercise() {
    if (!ensureBundle()) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[activeProgramIndex].days[activeDayIndex].blocks.push({
      type:'strength', id:'custom-'+Date.now(), exerciseName:'Nuovo esercizio', equipmentName:'Attrezzo', brand:'Custom', line:'', imageUrl:'', localImageUri:'', imageLabel:'NEW', targetMuscles:[], sets:3, reps:'8-12', targetWeight:'da impostare', restSeconds:90, execution:'Inserisci istruzioni.', notes:'', circuit:[]
    });
    setBundle(copy);
  }

  function deleteBlock(idx:number) {
    if (!bundle) return;
    const copy = JSON.parse(JSON.stringify(bundle));
    copy.programs[activeProgramIndex].days[activeDayIndex].blocks.splice(idx,1);
    setBundle(copy);
  }

  async function pickImage(idx:number, camera=false) {
    if (!bundle) return;
    try {
      if (camera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return Alert.alert('Permesso negato', 'Serve autorizzazione fotocamera.');
        const res = await ImagePicker.launchCameraAsync({ quality: 0.75 });
        if (!res.canceled) updateBlock(idx,'localImageUri',res.assets[0].uri);
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return Alert.alert('Permesso negato', 'Serve autorizzazione galleria.');
        const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.75, mediaTypes: ImagePicker.MediaTypeOptions.Images });
        if (!res.canceled) updateBlock(idx,'localImageUri',res.assets[0].uri);
      }
    } catch(e:any) { Alert.alert('Errore immagine', String(e?.message ?? e)); }
  }

  function openEditor(){ if(!bundle) return Alert.alert('Nessuna scheda','Importa prima un JSON.'); setEditJson(JSON.stringify(bundle,null,2)); setScreen('editor'); }
  function applyEditor(){ try{ const data=normalizeBundle(JSON.parse(editJson)); setBundle(data); setActiveProgramIndex(0); setActiveDayIndex(0); setScreen('programs'); Alert.alert('Editor','Modifiche applicate.'); }catch(e:any){Alert.alert('Errore editor',String(e?.message??e));} }

  function dateKey(date:Date){ return date.toISOString().slice(0,10); }
  function planDate(key:string){ if(!program||!day) return Alert.alert('Nessuna scheda','Seleziona scheda e giorno.'); setCalendar((c:any)=>({...c,[key]:[...(c[key]??[]),{programTitle:program.title,dayName:day.name,done:false,createdAt:new Date().toISOString()}]})); }
  function planToday(){ planDate(dateKey(new Date())); }
  function markDone(date:string,i:number){ setCalendar((c:any)=>{ const list=[...(c[date]??[])]; list[i]={...list[i],done:true}; return {...c,[date]:list};}); }
  function deleteCal(date:string,i:number){ setCalendar((c:any)=>{ const list=[...(c[date]??[])]; list.splice(i,1); return {...c,[date]:list};}); }
  function changeMonth(delta:number){ const d=new Date(calendarMonth); d.setMonth(d.getMonth()+delta); setCalendarMonth(d); }

  async function resetAll(){
    await AsyncStorage.removeItem(KEY);
    setBundle(null); setActiveProgramIndex(0); setActiveDayIndex(0); setCurrent(null); setHistory([]); setRecords({}); setCalendar({}); setRest(0); setRequest(EMPTY_REQUEST); setScreen('home');
  }

  const warmup = calcWarmup(parseWeight(workWeight)??0);
  const plates = calcPlates(parseWeight(plateTotal)??0, parseWeight(barWeight)??20);
  const prs = calcPR(history);
  const recovery = calcRecovery(history);
  const analytics = calcAnalytics(history, calendar);

  return <SafeAreaView style={styles.root}>
    <StatusBar style="light"/>
    <View style={styles.header}><View style={styles.logo}><Text style={styles.logoText}>AI</Text></View><View style={{flex:1}}><Text style={styles.title}>Gym Coach Marco</Text><Text style={styles.sub}>{program ? program.title : 'Importa il tuo JSON scheda'}</Text></View></View>
    <ScrollView contentContainerStyle={styles.content}>
      {screen==='home' && <View>
        <Card title="Dashboard">
          <Text style={styles.hero}>App personale. Nessuna scheda precaricata. Esporta la richiesta, mi carichi il JSON, io ti creo la scheda corretta, poi la importi qui.</Text>
          <View style={styles.row}><Btn text="Export richiesta" onPress={exportRequest}/><Btn text="Import JSON" secondary onPress={importJson}/><Btn text="Backup" secondary onPress={exportBackup}/><Btn text="Reset" danger onPress={()=>Alert.alert('Reset?','Cancellare tutti i dati?', [{text:'No'}, {text:'Sì',onPress:resetAll}])}/></View>
        </Card>
        <View style={styles.kpis}><Kpi label="schede" value={kpis.programs}/><Kpi label="giorni" value={kpis.days}/><Kpi label="blocchi" value={kpis.blocks}/><Kpi label="log" value={kpis.logs}/><Kpi label="pesi" value={kpis.weights}/><Kpi label="calendar" value={kpis.planned}/></View>
        <Card title="Stato">{!bundle && <Text style={styles.muted}>Nessuna scheda caricata. Vai su Setup, compila i dati, esporta richiesta e mandamela.</Text>}{program && <View><Text style={styles.itemTitle}>✓ {program.title}</Text><Text style={styles.muted}>{program.goal} · {program.durationWeeks} settimane</Text><Btn text="Vai alla scheda" onPress={()=>setScreen('plan')}/></View>}</Card>
      </View>}

      {screen==='setup' && <Card title="Setup richiesta JSON">
        <Field label="Nome" value={request.athlete.name} onChange={(v:string)=>setReq('athlete.name',v)}/>
        <Field label="Età" value={request.athlete.age} onChange={(v:string)=>setReq('athlete.age',v)}/>
        <Field label="Altezza cm" value={request.athlete.heightCm} onChange={(v:string)=>setReq('athlete.heightCm',v)}/>
        <Field label="Peso kg" value={request.athlete.weightKg} onChange={(v:string)=>setReq('athlete.weightKg',v)}/>
        <Field label="Obiettivo" value={request.athlete.goal} onChange={(v:string)=>setReq('athlete.goal',v)}/>
        <Field label="Livello" value={request.athlete.level} onChange={(v:string)=>setReq('athlete.level',v)}/>
        <Field label="Giorni disponibili/settimana" value={request.athlete.availableDaysPerWeek} onChange={(v:string)=>setReq('athlete.availableDaysPerWeek',v)}/>
        <Field label="Minuti per seduta" value={request.athlete.sessionMinutes} onChange={(v:string)=>setReq('athlete.sessionMinutes',v)}/>
        <Field label="Problemi fisici / vincoli" value={request.athlete.constraints} onChange={(v:string)=>setReq('athlete.constraints',v)} multi/>
        <Field label="Preferenze" value={request.athlete.preferences} onChange={(v:string)=>setReq('athlete.preferences',v)} multi/>
        <Field label="Nome palestra" value={request.gym.name} onChange={(v:string)=>setReq('gym.name',v)}/>
        <Field label="Attrezzi disponibili" value={request.gym.availableEquipment} onChange={(v:string)=>setReq('gym.availableEquipment',v)} multi/>
        <Field label="Brand attrezzi" value={request.gym.equipmentBrands} onChange={(v:string)=>setReq('gym.equipmentBrands',v)} multi/>
        <Field label="Note per ChatGPT" value={request.athlete.notes} onChange={(v:string)=>setReq('athlete.notes',v)} multi/>
        <Btn text="Export richiesta per ChatGPT" onPress={exportRequest}/>
      </Card>}

      {screen==='programs' && <Card title="Scegli scheda">{!bundle && <Text style={styles.muted}>Nessuna scheda caricata.</Text>}{bundle?.programs?.map((p:any,i:number)=><TouchableOpacity key={p.id} style={[styles.item,i===activeProgramIndex&&styles.active]} onPress={()=>selectProgram(i)}><Text style={styles.itemTitle}>{i===activeProgramIndex?'✓ ':''}{p.title}</Text><Text style={styles.muted}>{p.style} · {p.durationWeeks} settimane · {p.days.length} giorni</Text></TouchableOpacity>)}</Card>}

      {screen==='plan' && <Card title={program?.title ?? 'Scheda'}>{!program && <Text style={styles.muted}>Importa un JSON scheda.</Text>}{program && <View><ScrollView horizontal showsHorizontalScrollIndicator={false}>{program.days.map((d:any,i:number)=><TouchableOpacity key={i} style={[styles.dayTab,i===activeDayIndex&&styles.dayTabActive]} onPress={()=>selectDay(i)}><Text style={[styles.dayTabText,i===activeDayIndex&&styles.dayTabTextActive]}>{d.name.split('—')[0].trim()}</Text></TouchableOpacity>)}</ScrollView><Text style={styles.dayTitle}>{day?.name}</Text><View style={styles.row}><Btn text="Pianifica oggi" secondary onPress={planToday}/><Btn text="Aggiungi esercizio" secondary onPress={addExercise}/><Btn text="Editor JSON" secondary onPress={openEditor}/></View>{day?.blocks?.map((b:any,i:number)=><ExerciseCard key={b.id} block={b} index={i} suggested={suggested(b)} onStart={()=>startBlock(b,i)} onDelete={()=>deleteBlock(i)} onUpdate={updateBlock} onPick={()=>pickImage(i,false)} onCamera={()=>pickImage(i,true)}/>)}</View>}</Card>}

      {screen==='live' && <Card title="Allenamento live">{!current && <Text style={styles.muted}>Avvia un esercizio dalla scheda.</Text>}{current && <View><ExerciseImage block={current} big/><Text style={styles.liveTitle}>{current.exerciseName}</Text><Text style={styles.muted}>{current.type} · {current.equipmentName}</Text><Text style={styles.exec}>{current.execution}</Text>{!!current.circuit?.length&&<View style={styles.circuit}>{current.circuit.map((c:any,i:number)=><Text key={i} style={styles.muted}>• {c.exerciseName}: {c.reps}</Text>)}</View>}{current.log.map((s:any,i:number)=><View key={s.set} style={styles.set}><Text style={styles.itemTitle}>Set / Round {s.set}</Text><TextInput style={styles.input} value={s.kg} placeholder="kg / score" placeholderTextColor="#7888a3" onChangeText={v=>updateSet(i,'kg',v)}/><TextInput style={styles.input} value={s.repsDone} placeholder="reps / sec / round" placeholderTextColor="#7888a3" onChangeText={v=>updateSet(i,'repsDone',v)}/><TextInput style={styles.input} value={s.fatigue} placeholder="fatica" placeholderTextColor="#7888a3" onChangeText={v=>updateSet(i,'fatigue',v)}/><Btn text={s.done?'Fatto':'Completa set'} secondary={s.done} onPress={()=>completeSet(i)}/></View>)}<Text style={styles.timer}>{fmt(rest)}</Text><View style={styles.row}><Btn text="Timer" onPress={()=>startTimer()}/><Btn text="+30" secondary onPress={()=>setRest(r=>r+30)}/><Btn text="Stop" secondary onPress={stopTimer}/><Btn text="Salva" secondary onPress={saveBlock}/></View></View>}</Card>}

      {screen==='calendar' && <Card title="Calendario mensile"><View style={styles.row}><Btn text="‹ Mese" secondary onPress={()=>changeMonth(-1)}/><Btn text="Mese ›" secondary onPress={()=>changeMonth(1)}/></View><Text style={styles.dayTitle}>{calendarMonth.toLocaleDateString('it-IT',{month:'long',year:'numeric'})}</Text><Calendar month={calendarMonth} calendar={calendar} onPlan={planDate}/>{Object.entries(calendar).map(([date,list]:any)=><View key={date} style={styles.item}><Text style={styles.itemTitle}>{date}</Text>{list.map((it:any,i:number)=><View key={i} style={styles.calRow}><Text style={styles.muted}>{it.done?'✓':'○'} {it.programTitle} · {it.dayName}</Text><View style={styles.rowMini}><Small text="Fatto" onPress={()=>markDone(date,i)}/><Small text="Elimina" danger onPress={()=>deleteCal(date,i)}/></View></View>)}</View>)}</Card>}

      {screen==='tools' && <View><Card title="Warm-up calculator"><TextInput style={styles.input} value={workWeight} onChangeText={setWorkWeight} keyboardType="numeric" placeholder="Peso lavoro kg" placeholderTextColor="#7888a3"/>{warmup.map((w,i)=><Text key={i} style={styles.muted}>• {w}</Text>)}</Card><Card title="Plate calculator"><TextInput style={styles.input} value={plateTotal} onChangeText={setPlateTotal} keyboardType="numeric" placeholder="Peso totale kg" placeholderTextColor="#7888a3"/><TextInput style={styles.input} value={barWeight} onChangeText={setBarWeight} keyboardType="numeric" placeholder="Bilanciere kg" placeholderTextColor="#7888a3"/>{plates.map((p,i)=><Text key={i} style={styles.muted}>• {p}</Text>)}</Card><Card title="Export / Import"><Btn text="Export richiesta" onPress={exportRequest}/><Btn text="Import JSON / Backup" secondary onPress={importJson}/><Btn text="Export scheda" secondary onPress={exportPlan}/><Btn text="Export storico" secondary onPress={exportHistory}/><Btn text="Backup completo" secondary onPress={exportBackup}/></Card></View>}

      {screen==='analytics' && <View><Card title="Analytics"><Text style={styles.muted}>Aderenza: {analytics.adherence}%</Text><Text style={styles.muted}>Allenamenti loggati: {history.length}</Text><Text style={styles.muted}>Volume totale stimato: {analytics.volume}</Text><Text style={styles.muted}>Muscolo più allenato: {analytics.topMuscle}</Text><VolumeBars history={history}/></Card><Card title="PR personali">{prs.length===0&&<Text style={styles.muted}>Nessun PR registrato.</Text>}{prs.map((p:any,i:number)=><Text key={i} style={styles.muted}>• {p.exercise}: {p.bestWeight} kg · volume {p.bestVolume}</Text>)}</Card><Card title="Recovery muscolare">{Object.keys(recovery).length===0&&<Text style={styles.muted}>Nessun dato recovery.</Text>}{Object.entries(recovery).map(([m,v]:any)=><Text key={m} style={styles.muted}>• {m}: {v}%</Text>)}</Card></View>}

      {screen==='editor' && <Card title="Editor JSON completo"><Text style={styles.muted}>Modifica manuale completa. JSON non valido = non applica.</Text><TextInput style={[styles.input,styles.jsonInput]} multiline value={editJson} onChangeText={setEditJson}/><View style={styles.row}><Btn text="Applica" onPress={applyEditor}/><Btn text="Export backup" secondary onPress={exportBackup}/></View></Card>}

      {screen==='history' && <Card title="Storico">{history.length===0&&<Text style={styles.muted}>Nessun log.</Text>}{history.map((h:any,i:number)=><View key={i} style={styles.item}><Text style={styles.itemTitle}>{h.exercise}</Text><Text style={styles.muted}>{new Date(h.date).toLocaleString()} · {h.programTitle}</Text><Text style={styles.muted}>{h.record.nextSuggestedWeight} · {h.record.reason}</Text></View>)}</Card>}
    </ScrollView>

    <View style={styles.nav}><Nav label="Home" active={screen==='home'} onPress={()=>setScreen('home')}/><Nav label="Setup" active={screen==='setup'} onPress={()=>setScreen('setup')}/><Nav label="Schede" active={screen==='programs'||screen==='plan'} onPress={()=>setScreen(bundle?'programs':'home')}/><Nav label="Live" active={screen==='live'} onPress={()=>setScreen('live')}/><Nav label="Cal" active={screen==='calendar'} onPress={()=>setScreen('calendar')}/><Nav label="Tool" active={screen==='tools'||screen==='analytics'} onPress={()=>setScreen(screen==='tools'?'analytics':'tools')}/></View>
  </SafeAreaView>
}

function parseWeight(v:any){ const m=String(v??'').replace(',','.').match(/\d+(\.\d+)?/); return m?Number(m[0]):null; }
function fmt(s:number){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function computeRecord(ex:any){ const done=ex.log.filter((s:any)=>s.done); const weights=done.map((s:any)=>parseWeight(s.kg)).filter((n:any)=>!!n); const reps=done.map((s:any)=>parseWeight(s.repsDone)).filter((n:any)=>!!n); const lastWeight=weights.length?weights[weights.length-1]+' kg':(ex.targetWeight??'-'); const lastReps=reps.length?String(reps[reps.length-1]):'-'; let next=lastWeight, reason='mantieni'; const w=weights.length?weights[weights.length-1]:parseWeight(ex.targetWeight); const failed=done.some((s:any)=>String(s.fatigue).toLowerCase()==='fallito'); if(w&&failed&&ex.type==='strength'){next=(Math.round(w*0.95*2)/2)+' kg'; reason='fallito: riduzione 5% circa'} else if(w&&ex.type==='strength'){next=(Math.round(w*1.025*2)/2)+' kg'; reason='progressione prudente'} else if(ex.type!=='strength'){reason='migliora score/round/tempo'} return {lastWeight,lastReps,nextSuggestedWeight:next,reason,updatedAt:new Date().toISOString()}; }
function calcWarmup(w:number){ if(!w)return['Inserisci peso lavoro']; return [`${round(w*.4)} kg x 8`,`${round(w*.55)} kg x 5`,`${round(w*.7)} kg x 3`,`${round(w*.85)} kg x 1`,`Lavoro: ${w} kg`]; }
function calcPlates(total:number,bar:number){ if(!total||total<=bar)return['Inserisci peso totale maggiore del bilanciere']; let side=(total-bar)/2; const plates=[25,20,15,10,5,2.5,1.25]; const out:string[]=[]; plates.forEach(p=>{const n=Math.floor(side/p); if(n>0){out.push(`${n} x ${p} kg per lato`); side-=n*p;}}); if(side>.01)out.push(`Residuo ${side.toFixed(2)} kg per lato`); return out; }
function round(v:number){return Math.round(v/2.5)*2.5}
function calcPR(history:any[]){ const map:any={}; history.forEach(h=>{ const k=h.exercise; const vol=h.log.reduce((a:number,s:any)=>a+(parseWeight(s.kg)||0)*(parseWeight(s.repsDone)||0),0); const max=Math.max(...h.log.map((s:any)=>parseWeight(s.kg)||0)); if(!map[k])map[k]={exercise:k,bestWeight:0,bestVolume:0}; map[k].bestWeight=Math.max(map[k].bestWeight,max); map[k].bestVolume=Math.max(map[k].bestVolume,Math.round(vol));}); return Object.values(map).slice(0,20); }
function calcRecovery(history:any[]){ const now=Date.now(); const m:any={}; history.forEach(h=>(h.muscles||[]).forEach((mus:string)=>{ const age=(now-new Date(h.date).getTime())/36e5; const rec=Math.min(100,Math.round(age/48*100)); m[mus]=Math.min(m[mus]??100,rec);})); return m; }
function calcAnalytics(history:any[],calendar:any){ const planned=Object.values(calendar).reduce((acc:number, v:any)=>acc+(Array.isArray(v)?v.length:0),0); const done=history.length; const volume=history.reduce((a,h)=>a+h.log.reduce((x:any,s:any)=>x+(parseWeight(s.kg)||0)*(parseWeight(s.repsDone)||0),0),0); const muscles:any={}; history.forEach(h=>(h.muscles||[]).forEach((m:string)=>muscles[m]=(muscles[m]||0)+1)); const top=Object.entries(muscles).sort((a:any,b:any)=>b[1]-a[1])[0]?.[0]??'-'; return {adherence: planned?Math.min(100,Math.round(done/planned*100)):0, volume:Math.round(volume), topMuscle:top}; }

function Card({title,children}:any){return <View style={styles.card}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>}
function Btn({text,onPress,secondary,danger}:any){return <TouchableOpacity onPress={onPress} style={[styles.btn,secondary&&styles.btn2,danger&&styles.btnDanger]}><Text style={[styles.btnText,(secondary||danger)&&styles.btnText2]}>{text}</Text></TouchableOpacity>}
function Small({text,onPress,danger}:any){return <TouchableOpacity onPress={onPress} style={[styles.small,danger&&styles.smallDanger]}><Text style={styles.smallText}>{text}</Text></TouchableOpacity>}
function Kpi({label,value}:any){return <View style={styles.kpi}><Text style={styles.kpiValue}>{value}</Text><Text style={styles.kpiLabel}>{label}</Text></View>}
function Nav({label,active,onPress}:any){return <TouchableOpacity style={[styles.navBtn,active&&styles.navActive]} onPress={onPress}><Text style={[styles.navText,active&&styles.navTextActive]}>{label}</Text></TouchableOpacity>}
function Field({label,value,onChange,multi}:any){return <View style={{marginBottom:10}}><Text style={styles.label}>{label}</Text><TextInput style={[styles.input,multi&&{minHeight:80,textAlignVertical:'top'}]} value={String(value??'')} onChangeText={onChange} multiline={!!multi} placeholderTextColor="#7888a3"/></View>}

function ExerciseImage({block,big}:any){ const uri=block.localImageUri||block.imageUrl; if(uri)return <Image source={{uri}} style={big?styles.bigImage:styles.exerciseImage} resizeMode="cover"/>; return <View style={big?styles.big:styles.icon}><Text style={big?styles.bigText:styles.iconText}>{block.imageLabel??'GYM'}</Text></View>; }

function ExerciseCard({block,index,suggested,onStart,onDelete,onUpdate,onPick,onCamera}:any){
  return <View style={styles.exercise}><ExerciseImage block={block}/><View style={{flex:1}}><Text style={styles.itemTitle}>{block.exerciseName}</Text><Text style={styles.muted}>{block.type} · {block.equipmentName}</Text><Text style={styles.muted}>{block.sets} x {block.reps} · {suggested} · {block.restSeconds}s</Text><View style={styles.chips}>{(block.targetMuscles||[]).map((m:string)=><Text key={m} style={styles.chip}>{m}</Text>)}</View>{!!block.circuit?.length&&<Text style={styles.muted}>Circuito: {block.circuit.map((c:any)=>`${c.exerciseName} ${c.reps}`).join(' · ')}</Text>}<Btn text="Avvia" onPress={onStart}/><View style={styles.editBox}><TextInput style={styles.editInput} value={block.exerciseName} onChangeText={v=>onUpdate(index,'exerciseName',v)} placeholder="Nome esercizio" placeholderTextColor="#7888a3"/><TextInput style={styles.editInput} value={block.equipmentName} onChangeText={v=>onUpdate(index,'equipmentName',v)} placeholder="Attrezzo" placeholderTextColor="#7888a3"/><TextInput style={styles.editInput} value={String(block.sets)} onChangeText={v=>onUpdate(index,'sets',v)} placeholder="Serie" placeholderTextColor="#7888a3" keyboardType="numeric"/><TextInput style={styles.editInput} value={block.reps} onChangeText={v=>onUpdate(index,'reps',v)} placeholder="Reps" placeholderTextColor="#7888a3"/><TextInput style={styles.editInput} value={block.targetWeight} onChangeText={v=>onUpdate(index,'targetWeight',v)} placeholder="Peso" placeholderTextColor="#7888a3"/><TextInput style={styles.editInput} value={String(block.restSeconds)} onChangeText={v=>onUpdate(index,'restSeconds',v)} placeholder="Recupero sec" placeholderTextColor="#7888a3" keyboardType="numeric"/><TextInput style={styles.editInput} value={block.imageUrl} onChangeText={v=>onUpdate(index,'imageUrl',v)} placeholder="URL immagine" placeholderTextColor="#7888a3"/><TextInput style={styles.editInput} value={(block.targetMuscles||[]).join(', ')} onChangeText={v=>onUpdate(index,'targetMuscles',v)} placeholder="Muscoli, separati da virgola" placeholderTextColor="#7888a3"/><View style={styles.rowMini}><Small text="Galleria" onPress={onPick}/><Small text="Fotocamera" onPress={onCamera}/><Small text="Elimina" danger onPress={onDelete}/></View></View></View></View>
}

function Calendar({month,calendar,onPlan}:any){ const y=month.getFullYear(); const m=month.getMonth(); const first=new Date(y,m,1); const last=new Date(y,m+1,0); const days=[]; const start=(first.getDay()+6)%7; for(let i=0;i<start;i++)days.push(null); for(let d=1;d<=last.getDate();d++)days.push(new Date(y,m,d)); return <View style={styles.calGrid}>{['L','M','M','G','V','S','D'].map((x,i)=><Text key={'h'+i} style={styles.calHead}>{x}</Text>)}{days.map((d:any,i:number)=>{ if(!d)return <View key={i}/>; const key=d.toISOString().slice(0,10); const list=calendar[key]??[]; return <TouchableOpacity key={key} style={styles.calDay} onPress={()=>onPlan(key)}><Text style={styles.calNum}>{d.getDate()}</Text>{list.slice(0,2).map((it:any,j:number)=><Text key={j} style={[styles.calDot,it.done&&styles.calDone]} numberOfLines={1}>{it.done?'✓':'○'} {it.dayName}</Text>)}</TouchableOpacity>})}</View> }
function VolumeBars({history}:any){ const vals=history.slice(0,6).reverse().map((h:any)=>h.log.reduce((a:number,s:any)=>a+(parseWeight(s.kg)||0)*(parseWeight(s.repsDone)||0),0)); const max=Math.max(...vals,1); return <View style={{marginTop:12}}>{vals.length===0?<Text style={styles.muted}>Nessun dato volume.</Text>:vals.map((v:number,i:number)=><View key={i} style={styles.barRow}><View style={[styles.bar,{width:`${Math.max(4,v/max*100)}%`}]} /><Text style={styles.muted}>{Math.round(v)}</Text></View>)}</View> }

const styles=StyleSheet.create({
root:{flex:1,backgroundColor:'#07101e'},header:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderBottomWidth:1,borderBottomColor:'#2d3a58'},logo:{width:50,height:50,borderRadius:18,backgroundColor:'#5eead4',alignItems:'center',justifyContent:'center'},logoText:{fontWeight:'900',fontSize:20,color:'#03141c'},title:{color:'#f2f7ff',fontSize:23,fontWeight:'900'},sub:{color:'#9ca9c2',fontSize:13},content:{padding:14,paddingBottom:96},card:{backgroundColor:'#101827',borderColor:'#2d3a58',borderWidth:1,borderRadius:22,padding:16,marginBottom:12},sectionTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:20,marginBottom:12},hero:{color:'#cbd5e1',fontSize:15,lineHeight:22,marginBottom:12},label:{color:'#cbd5e1',fontWeight:'800',fontSize:12,marginBottom:4},muted:{color:'#9ca9c2',fontSize:13,lineHeight:19,marginTop:2},exec:{color:'#dbeafe',fontSize:14,lineHeight:20,marginVertical:8},row:{flexDirection:'row',flexWrap:'wrap',gap:10},rowMini:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8},btn:{backgroundColor:'#5eead4',padding:13,borderRadius:16,minWidth:'47%',alignItems:'center',marginTop:8},btn2:{backgroundColor:'#1d2b48',borderColor:'#2d3a58',borderWidth:1},btnDanger:{backgroundColor:'#5b1520',borderColor:'#7f1d1d',borderWidth:1},btnText:{fontWeight:'900',color:'#03141c'},btnText2:{color:'#f2f7ff'},small:{backgroundColor:'#1d2b48',paddingVertical:7,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:'#2d3a58',alignSelf:'flex-start',marginTop:6},smallDanger:{backgroundColor:'#5b1520',borderColor:'#7f1d1d'},smallText:{color:'#f2f7ff',fontWeight:'800',fontSize:12},kpis:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12},kpi:{width:'31%',backgroundColor:'#17233a',borderRadius:18,padding:12,borderWidth:1,borderColor:'#2d3a58'},kpiValue:{color:'#f2f7ff',fontSize:24,fontWeight:'900'},kpiLabel:{color:'#9ca9c2',fontSize:11},item:{backgroundColor:'#0b1222',borderColor:'#2d3a58',borderWidth:1,borderRadius:18,padding:12,marginBottom:8},active:{borderColor:'#5eead4',borderWidth:2},itemTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:16},dayTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:18,marginVertical:10},dayTab:{paddingVertical:9,paddingHorizontal:14,borderRadius:999,backgroundColor:'#1d2b48',marginRight:8,borderWidth:1,borderColor:'#2d3a58'},dayTabActive:{backgroundColor:'#5eead4'},dayTabText:{color:'#dbeafe',fontWeight:'800'},dayTabTextActive:{color:'#03141c'},exercise:{flexDirection:'row',gap:12,padding:12,backgroundColor:'#0b1222',borderColor:'#2d3a58',borderWidth:1,borderRadius:20,marginBottom:10},icon:{width:62,height:62,borderRadius:18,backgroundColor:'#17233a',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#2d3a58'},iconText:{color:'#5eead4',fontWeight:'900',fontSize:20},exerciseImage:{width:62,height:62,borderRadius:18,backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58'},chips:{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:6},chip:{color:'#dbeafe',backgroundColor:'#21304d',borderRadius:999,paddingVertical:3,paddingHorizontal:7,fontSize:10},big:{height:220,borderRadius:24,backgroundColor:'#17233a',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#2d3a58',marginBottom:12},bigImage:{height:220,width:'100%',borderRadius:24,backgroundColor:'#17233a',borderWidth:1,borderColor:'#2d3a58',marginBottom:12},bigText:{color:'#5eead4',fontSize:64,fontWeight:'900'},liveTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:22},circuit:{backgroundColor:'#0b1222',borderColor:'#2d3a58',borderWidth:1,borderRadius:14,padding:10,marginVertical:8},set:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:10,marginTop:10,gap:8},input:{color:'#f2f7ff',borderColor:'#2d3a58',borderWidth:1,borderRadius:14,padding:10,marginTop:8},editBox:{marginTop:10,borderTopWidth:1,borderTopColor:'#2d3a58',paddingTop:8},editInput:{color:'#f2f7ff',borderColor:'#2d3a58',borderWidth:1,borderRadius:12,padding:8,marginTop:6,fontSize:12},jsonInput:{minHeight:420,textAlignVertical:'top',fontSize:11},timer:{color:'#5eead4',fontSize:58,fontWeight:'900',textAlign:'center',marginVertical:12},calRow:{borderTopWidth:1,borderTopColor:'#2d3a58',paddingTop:8,marginTop:8},calGrid:{flexDirection:'row',flexWrap:'wrap',gap:5,marginBottom:10},calHead:{width:'13.4%',color:'#9ca9c2',textAlign:'center',fontWeight:'900'},calDay:{width:'13.4%',minHeight:66,backgroundColor:'#0b1222',borderColor:'#2d3a58',borderWidth:1,borderRadius:12,padding:5},calNum:{color:'#f2f7ff',fontWeight:'900'},calDot:{color:'#dbeafe',fontSize:9,backgroundColor:'#1d2b48',borderRadius:7,padding:2,marginTop:3},calDone:{backgroundColor:'#14532d'},barRow:{height:26,marginBottom:8,backgroundColor:'#0b1222',borderRadius:10,overflow:'hidden',borderWidth:1,borderColor:'#2d3a58'},bar:{height:'100%',backgroundColor:'#5eead4'},nav:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'#07101e',borderTopWidth:1,borderTopColor:'#2d3a58',padding:6,flexDirection:'row'},navBtn:{flex:1,paddingVertical:10,borderRadius:14,alignItems:'center'},navActive:{backgroundColor:'#5eead4'},navText:{color:'#9ca9c2',fontSize:10,fontWeight:'800'},navTextActive:{color:'#03141c'}
});
