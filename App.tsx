
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { DEMO_BUNDLE } from './src/data/demoBundle';

type Screen = 'home' | 'plan' | 'live' | 'calendar' | 'history';
type Block = any;
type Bundle = any;

const KEY = 'aiGymCoachMarcoV1';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [activeProgramIndex, setActiveProgramIndex] = useState(0);
  const [current, setCurrent] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [records, setRecords] = useState<any>({});
  const [calendar, setCalendar] = useState<any>({});
  const [rest, setRest] = useState(0);
  const timerRef = useRef<any>(null);

  const program = bundle?.programs?.[activeProgramIndex] ?? null;
  const blocks = program?.days?.flatMap((d:any) => d.blocks || []) ?? [];

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (!raw) return;
      const s = JSON.parse(raw);
      setBundle(s.bundle ?? null);
      setActiveProgramIndex(s.activeProgramIndex ?? 0);
      setHistory(s.history ?? []);
      setRecords(s.records ?? {});
      setCalendar(s.calendar ?? {});
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(KEY, JSON.stringify({ bundle, activeProgramIndex, history, records, calendar }));
  }, [bundle, activeProgramIndex, history, records, calendar]);

  useEffect(() => {
    if (rest <= 0 && timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
      Vibration.vibrate([250, 120, 250]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => null);
      Alert.alert('Timer finito', 'Recupero / blocco terminato.');
    }
  }, [rest]);

  const kpis = useMemo(() => ({
    days: program?.days?.length ?? 0,
    blocks: blocks.length,
    logs: history.length,
    saved: Object.keys(records).length,
  }), [program, blocks, history, records]);

  async function importJson() {
    const picked = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
    if (picked.canceled) return;
    const text = await FileSystem.readAsStringAsync(picked.assets[0].uri);
    const data = JSON.parse(text);
    if (data.schema !== 'ai_gym_coach_bundle_v3') {
      Alert.alert('Errore', 'Schema JSON non valido.');
      return;
    }
    setBundle(data);
    setActiveProgramIndex(0);
    setCurrent(null);
    setScreen('home');
  }

  function loadDemo() {
    setBundle(DEMO_BUNDLE);
    setActiveProgramIndex(0);
    setCurrent(null);
  }

  function suggest(block: Block) {
    return records[block.id]?.nextSuggestedWeight ?? records[block.id]?.lastWeight ?? block.targetWeight ?? '-';
  }

  function startBlock(dayIndex:number, blockIndex:number) {
    const block = program.days[dayIndex].blocks[blockIndex];
    const suggested = parseWeight(suggest(block));
    setCurrent({
      ...block,
      dayIndex,
      blockIndex,
      log: Array.from({ length: Number(block.sets) || 1 }, (_, i) => ({
        set: i + 1,
        kg: suggested ? String(suggested) : '',
        repsDone: '',
        fatigue: '',
        done: false
      }))
    });
    setRest(0);
    setScreen('live');
  }

  function updateSet(i:number, key:string, value:string) {
    if (!current) return;
    setCurrent({ ...current, log: current.log.map((s:any, idx:number) => idx === i ? { ...s, [key]: value } : s) });
  }

  function completeSet(i:number) {
    if (!current) return;
    setCurrent({ ...current, log: current.log.map((s:any, idx:number) => idx === i ? { ...s, done: true } : s) });
    startTimer(Number(current.restSeconds) || 60);
  }

  function startTimer(seconds?:number) {
    if (timerRef.current) clearInterval(timerRef.current);
    setRest(seconds ?? Number(current?.restSeconds) ?? 60);
    timerRef.current = setInterval(() => setRest(v => Math.max(0, v - 1)), 1000);
  }

  function stopTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setRest(0);
  }

  function saveBlock() {
    if (!current || !program) return;
    const rec = computeRecord(current);
    setRecords((r:any) => ({ ...r, [current.id]: rec }));
    setHistory(h => [{ date: new Date().toISOString(), programTitle: program.title, exercise: current.exerciseName, equipment: current.equipmentName, type: current.type, log: current.log, record: rec }, ...h]);
    setCurrent(null);
    stopTimer();
    setScreen('plan');
  }

  function scheduleToday() {
    if (!program) return;
    const key = new Date().toISOString().slice(0,10);
    setCalendar((c:any) => ({ ...c, [key]: [...(c[key] ?? []), { programTitle: program.title, dayName: program.days[0]?.name ?? 'Allenamento', done: false }] }));
  }

  async function resetAll() {
    await AsyncStorage.removeItem(KEY);
    setBundle(null);
    setActiveProgramIndex(0);
    setCurrent(null);
    setHistory([]);
    setRecords({});
    setCalendar({});
    setRest(0);
    setScreen('home');
  }

  return <SafeAreaView style={styles.root}>
    <StatusBar style="light" />
    <View style={styles.header}>
      <View style={styles.logo}><Text style={styles.logoText}>AI</Text></View>
      <View><Text style={styles.title}>Gym Coach Marco</Text><Text style={styles.sub}>{program?.title ?? 'Nessuna scheda caricata'}</Text></View>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      {screen === 'home' && <View>
        <Card title="Carica programma">
          <View style={styles.row}>
            <Btn text="Import JSON" onPress={importJson}/>
            <Btn text="Carica demo" secondary onPress={loadDemo}/>
            <Btn text="Pianifica oggi" secondary onPress={scheduleToday}/>
            <Btn text="Reset" danger onPress={() => Alert.alert('Reset?', 'Cancellare tutto?', [{text:'No'}, {text:'Sì', onPress: resetAll}])}/>
          </View>
        </Card>
        <View style={styles.kpis}>
          <Kpi label="giorni" value={kpis.days}/>
          <Kpi label="blocchi" value={kpis.blocks}/>
          <Kpi label="log" value={kpis.logs}/>
          <Kpi label="pesi" value={kpis.saved}/>
        </View>
        <Card title="Scegli scheda">
          {!bundle && <Text style={styles.muted}>Importa JSON o carica demo.</Text>}
          {bundle?.programs?.map((p:any, i:number) => <TouchableOpacity key={p.id} style={[styles.item, i===activeProgramIndex && styles.active]} onPress={() => { setActiveProgramIndex(i); setScreen('plan'); }}>
            <Text style={styles.itemTitle}>{i===activeProgramIndex?'✓ ':''}{p.title}</Text>
            <Text style={styles.muted}>{p.style} · {p.days.length} giorni</Text>
          </TouchableOpacity>)}
        </Card>
      </View>}

      {screen === 'plan' && <Card title={program?.title ?? 'Scheda'}>
        {!program && <Text style={styles.muted}>Nessuna scheda.</Text>}
        {program?.days?.map((d:any, di:number) => <View key={di} style={styles.day}>
          <Text style={styles.dayTitle}>{d.name}</Text>
          {d.blocks?.map((b:any, bi:number) => <View key={b.id} style={styles.block}>
            <View style={styles.icon}><Text style={styles.iconText}>{b.imageLabel ?? 'GYM'}</Text></View>
            <View style={{flex:1}}>
              <Text style={styles.itemTitle}>{b.exerciseName}</Text>
              <Text style={styles.muted}>{b.type} · {b.equipmentName}</Text>
              <Text style={styles.muted}>{b.sets} x {b.reps} · {suggest(b)} · {b.restSeconds}s</Text>
              <Btn text="Avvia" onPress={() => startBlock(di, bi)}/>
            </View>
          </View>)}
        </View>)}
      </Card>}

      {screen === 'live' && <Card title="Allenamento live">
        {!current && <Text style={styles.muted}>Avvia un blocco.</Text>}
        {current && <View>
          <View style={styles.big}><Text style={styles.bigText}>{current.imageLabel ?? 'GYM'}</Text></View>
          <Text style={styles.liveTitle}>{current.exerciseName}</Text>
          <Text style={styles.muted}>{current.equipmentName} · {current.type}</Text>
          <Text style={styles.muted}>{current.execution}</Text>
          {current.log.map((s:any, i:number) => <View key={s.set} style={styles.set}>
            <Text style={styles.itemTitle}>Set {s.set}</Text>
            <TextInput style={styles.input} value={s.kg} placeholder="kg/score" placeholderTextColor="#7888a3" onChangeText={v => updateSet(i,'kg',v)}/>
            <TextInput style={styles.input} value={s.repsDone} placeholder="reps/sec" placeholderTextColor="#7888a3" onChangeText={v => updateSet(i,'repsDone',v)}/>
            <TextInput style={styles.input} value={s.fatigue} placeholder="fatica" placeholderTextColor="#7888a3" onChangeText={v => updateSet(i,'fatigue',v)}/>
            <Btn text={s.done?'Fatto':'Completa'} secondary={s.done} onPress={() => completeSet(i)}/>
          </View>)}
          <Text style={styles.timer}>{fmt(rest)}</Text>
          <View style={styles.row}>
            <Btn text="Timer" onPress={() => startTimer()}/>
            <Btn text="+30" secondary onPress={() => setRest(r => r + 30)}/>
            <Btn text="Stop" secondary onPress={stopTimer}/>
            <Btn text="Salva" secondary onPress={saveBlock}/>
          </View>
        </View>}
      </Card>}

      {screen === 'calendar' && <Card title="Calendario">
        {Object.entries(calendar).length===0 && <Text style={styles.muted}>Nessun allenamento pianificato.</Text>}
        {Object.entries(calendar).map(([date, items]:any) => <View key={date} style={styles.item}>
          <Text style={styles.itemTitle}>{date}</Text>
          {items.map((it:any, i:number) => <Text key={i} style={styles.muted}>{it.done?'✓':'○'} {it.programTitle} · {it.dayName}</Text>)}
        </View>)}
      </Card>}

      {screen === 'history' && <Card title="Storico">
        {history.length===0 && <Text style={styles.muted}>Nessun log.</Text>}
        {history.map((h:any, i:number) => <View key={i} style={styles.item}>
          <Text style={styles.itemTitle}>{h.exercise}</Text>
          <Text style={styles.muted}>{new Date(h.date).toLocaleString()} · {h.programTitle}</Text>
          <Text style={styles.muted}>{h.record.nextSuggestedWeight} · {h.record.reason}</Text>
        </View>)}
      </Card>}
    </ScrollView>
    <View style={styles.nav}>
      {(['home','plan','live','calendar','history'] as Screen[]).map(s => <TouchableOpacity key={s} style={[styles.navBtn, screen===s && styles.navActive]} onPress={() => setScreen(s)}><Text style={[styles.navText, screen===s && styles.navTextActive]}>{s}</Text></TouchableOpacity>)}
    </View>
  </SafeAreaView>
}

function parseWeight(v:any){ const m=String(v??'').replace(',','.').match(/\d+(\.\d+)?/); return m?Number(m[0]):null; }

function computeRecord(ex:any){
  const done=ex.log.filter((s:any)=>s.done);
  const weights=done.map((s:any)=>parseWeight(s.kg)).filter(Boolean);
  const reps=done.map((s:any)=>parseWeight(s.repsDone)).filter(Boolean);
  const lastWeight=weights.length?weights[weights.length-1]+' kg':(ex.targetWeight??'-');
  const lastReps=reps.length?String(reps[reps.length-1]):'-';
  let next=lastWeight, reason='mantieni';
  const w=weights.length?weights[weights.length-1]:parseWeight(ex.targetWeight);
  const failed=done.some((s:any)=>s.fatigue==='fallito');
  if(w && failed && ex.type==='strength'){next=(Math.round(w*0.95*2)/2)+' kg'; reason='fallito: riduzione 5% circa'}
  else if(w && ex.type==='strength'){next=(Math.round(w*1.025*2)/2)+' kg'; reason='progressione prudente'}
  return {lastWeight,lastReps,nextSuggestedWeight:next,reason,updatedAt:new Date().toISOString()};
}

function fmt(s:number){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function Card({title,children}:any){return <View style={styles.card}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>}
function Btn({text,onPress,secondary,danger}:any){return <TouchableOpacity onPress={onPress} style={[styles.btn, secondary&&styles.btn2, danger&&styles.btnDanger]}><Text style={[styles.btnText,(secondary||danger)&&styles.btnText2]}>{text}</Text></TouchableOpacity>}
function Kpi({label,value}:any){return <View style={styles.kpi}><Text style={styles.kpiValue}>{value}</Text><Text style={styles.kpiLabel}>{label}</Text></View>}

const styles=StyleSheet.create({
root:{flex:1,backgroundColor:'#07101e'},
header:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderBottomWidth:1,borderBottomColor:'#2d3a58'},
logo:{width:42,height:42,borderRadius:14,backgroundColor:'#5eead4',alignItems:'center',justifyContent:'center'},
logoText:{fontWeight:'900',color:'#03141c'},
title:{color:'#f2f7ff',fontSize:20,fontWeight:'900'},
sub:{color:'#9ca9c2',fontSize:12},
content:{padding:14,paddingBottom:90},
card:{backgroundColor:'#101827',borderColor:'#2d3a58',borderWidth:1,borderRadius:22,padding:16,marginBottom:12},
sectionTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:18,marginBottom:12},
muted:{color:'#9ca9c2',fontSize:13,lineHeight:19},
row:{flexDirection:'row',flexWrap:'wrap',gap:10},
btn:{backgroundColor:'#5eead4',padding:13,borderRadius:16,minWidth:'47%',alignItems:'center',marginTop:8},
btn2:{backgroundColor:'#1d2b48',borderColor:'#2d3a58',borderWidth:1},
btnDanger:{backgroundColor:'#421722',borderColor:'#7f1d1d',borderWidth:1},
btnText:{fontWeight:'900',color:'#03141c'},
btnText2:{color:'#f2f7ff'},
kpis:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:12},
kpi:{width:'23%',backgroundColor:'#17233a',borderRadius:18,padding:12,borderWidth:1,borderColor:'#2d3a58'},
kpiValue:{color:'#f2f7ff',fontSize:20,fontWeight:'900'},
kpiLabel:{color:'#9ca9c2',fontSize:11},
item:{backgroundColor:'#0b1222',borderColor:'#2d3a58',borderWidth:1,borderRadius:18,padding:12,marginBottom:8},
active:{borderColor:'#5eead4'},
itemTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:15},
day:{backgroundColor:'#0b1222',borderRadius:18,padding:12,marginBottom:12,borderWidth:1,borderColor:'#2d3a58'},
dayTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:16,marginBottom:8},
block:{flexDirection:'row',gap:12,paddingVertical:10,borderTopWidth:1,borderTopColor:'#2d3a58'},
icon:{width:58,height:58,borderRadius:18,backgroundColor:'#17233a',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#2d3a58'},
iconText:{color:'#5eead4',fontWeight:'900',fontSize:20},
big:{height:220,borderRadius:24,backgroundColor:'#17233a',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#2d3a58',marginBottom:12},
bigText:{color:'#5eead4',fontSize:64,fontWeight:'900'},
liveTitle:{color:'#f2f7ff',fontWeight:'900',fontSize:22},
set:{backgroundColor:'#0b1222',borderWidth:1,borderColor:'#2d3a58',borderRadius:18,padding:10,marginTop:10,gap:8},
input:{color:'#f2f7ff',borderColor:'#2d3a58',borderWidth:1,borderRadius:14,padding:10},
timer:{color:'#5eead4',fontSize:58,fontWeight:'900',textAlign:'center',marginVertical:12},
nav:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'#07101e',borderTopWidth:1,borderTopColor:'#2d3a58',padding:8,flexDirection:'row'},
navBtn:{flex:1,paddingVertical:10,borderRadius:14,alignItems:'center'},
navActive:{backgroundColor:'#5eead4'},
navText:{color:'#9ca9c2',fontSize:12,fontWeight:'800'},
navTextActive:{color:'#03141c'}
});
