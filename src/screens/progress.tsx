// Generato dalla divisione di App.tsx: ogni schermata riceve lo stato e le azioni tramite ctx.
/* eslint-disable */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, BackHandler, Image, Keyboard, Linking, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, TouchableOpacity, Vibration, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { BUILTIN_EXERCISES, DEFAULT_SETTINGS, EMPTY_REQUEST, LIBRARY_FILTERS, VERSION } from '../data';
import {
  addDays, bestSetSummary, computeRecord, dateFromKey, defaultLogFor, estimate1RM, exerciseEntry, exerciseKey, flattenBlocks, fmt,
  formatDate, isWorkSet, localDateKey, logVolume, mergeHistory, migrateState, mondayKey, mondayOf, normalizeBundle, normalizeExercise,
  num, parseDurationInput, parseWeight, plateList, prList, rebuildRecords, serializeSet, setDistanceValue, setDurationValue,
  setRepsValue, setRoundsValue, setWeightValue, suggestedWeightFor, toArray, todayKey, trackingLabel, txt, warmupList, weekdayShort,
  workoutVolume, flattenBlocksAll, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv
} from '../logic';
import * as Store from '../storage';
import { cancelRestEnd, scheduleRestEnd } from '../notify';
import { say, setVoiceEnabled, spokenSet } from '../voice';
import { GYM_GROUPS, GYM_ITEMS, gymSummary, isAvailable, isOn, CATALOG, CATALOG_BRAND_NAMES, CATALOG_CATEGORIES, searchCatalog, selectedCount } from '../gym';
import { prefetchAll, setImageCacheEnabled } from '../imagecache';
import { catalogImageFor } from '../equipment';
import { demoFrames } from '../demos';
import { ACCENTS, BACKGROUNDS, C, S, applyTheme, isValidHex } from '../theme';
import {
  BarList, Btn, Card, Chip, ChipRow, Collapsible, ColumnChart, Empty, HowTo, ExerciseCard, SetTable, TechSheet, VideoButtons, ExerciseImage, Field, Icon, Kpi, MuscleChips, RestBar,
  SettingToggle, Sheet, TabBar, Warn, needsAlternatives
} from '../components';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export function renderReport(ctx:any, ...args:any[]):any {
  const {envHistory: history, records, settings, historyFilter, setHistoryFilter, bundle, workouts, env, envProgramIdx, selectEnv, setSettings} = ctx;
  return ((function renderReport(weekOffset:number, compact:boolean) {
    const r = weeklyReport(history, records, addDays(new Date(), 7*weekOffset), settings.weeklyGoal);
    const delta = (a:number, b:number) => a === b ? '=' : a > b ? `+${a-b}` : `${a-b}`;
    return <View>
      <Text style={S.muted}>Settimana {r.label}</Text>
      <View style={[S.kpis,{marginTop:8}]}>
        <Kpi label={`allenamenti (obiettivo ${r.goal})`} value={`${r.workouts}`} accent={r.workouts >= r.goal} />
        <Kpi label="volume kg" value={r.volume >= 1000 ? `${(r.volume/1000).toFixed(1)}k` : r.volume} />
        <Kpi label="vs sett. prima" value={r.volumeDelta === null ? '—' : `${r.volumeDelta > 0 ? '+' : ''}${r.volumeDelta}%`} accent={(r.volumeDelta||0) > 0} />
      </View>
      {!compact && r.muscles.length > 0 && <><Text style={S.label}>Serie per muscolo (vs settimana prima)</Text>
        {r.muscles.slice(0,8).map(m=><View key={m.muscle} style={[S.between,{paddingVertical:3}]}><Text style={S.body}>{m.muscle}</Text><Text style={S.muted}>{m.sets} serie ({delta(m.sets, m.prev)})</Text></View>)}</>}
      {r.prs.length > 0 && <Text style={[S.body,{marginTop:6}]}>🏆 {r.prs.length} record: {r.prs.slice(0, compact ? 3 : 8).map((p:any)=>`${p.exercise} ${p.value}`).join(' · ')}</Text>}
      {r.deload.length > 0 && <Warn icon="trending-down" text={`Fermi da 3 sedute, scarico −10% consigliato: ${r.deload.slice(0,5).join(', ')}. L’app ha già abbassato il peso suggerito.`} />}
      {r.workouts < r.goal && <Text style={[S.tiny,{marginTop:4}]}>Obiettivo non raggiunto: la rotazione riparte dal giorno successivo, non serve recuperare quello saltato.</Text>}
    </View>;
  }) as any)(...args);
}

export function renderProgress(ctx:any, ...args:any[]):any {
  const {exportHistoryForAI, addProgressPhoto, bodyMetrics, calendar, deleteWorkout, editWorkout, expanded, envHistory: history, library, manualDraft, metricDraft, progressPhotos, records, renderReport, repeatWorkout, reportWeek, saveMetric, setBodyMetrics, setExpanded, setManualDraft, setMetricDraft, setProgressPhotos, setReportWeek, setSheet, settings, startManualWorkout, streak, workouts, historyFilter, setHistoryFilter, bundle, env, envProgramIdx, selectEnv, setSettings} = ctx;
  return ((function renderProgress() {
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
  
      <Card title="Report settimanale" right={<View style={{flexDirection:'row',gap:10}}>
        <TouchableOpacity onPress={()=>setReportWeek(w=>w-1)} hitSlop={8}><Icon name="chevron-back" /></TouchableOpacity>
        <TouchableOpacity onPress={()=>setReportWeek(w=>Math.min(0, w+1))} hitSlop={8}><Icon name="chevron-forward" color={reportWeek >= 0 ? C.faint : C.text} /></TouchableOpacity>
      </View>}>{renderReport(reportWeek, false)}</Card>
  
      <Card title="Analisi con AI" right={<Icon name="sparkles-outline" color={C.accent} />}>
        <Text style={S.muted}>Esporta il tuo storico in un file pronto da caricare su ChatGPT: progressi per esercizio, sedute recenti, frequenza, misure, attrezzi della palestra e istruzioni. ChatGPT lo analizza e può restituire una nuova scheda da importare.</Text>
        <View style={S.row}>
          <Btn flex icon="share-outline" text="Ultimi 3 mesi" onPress={()=>exportHistoryForAI(12)} />
          <Btn flex variant="secondary" text="6 mesi" onPress={()=>exportHistoryForAI(26)} />
          <Btn flex variant="secondary" text="1 anno" onPress={()=>exportHistoryForAI(52)} />
        </View>
      </Card>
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
        {toArray(bundle?.programs).length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:8}}>
          <Chip label="Tutte" active={!historyFilter} onPress={()=>setHistoryFilter('')} />
          {toArray(bundle?.programs).map((p:any)=><Chip key={p.id} label={`${p.title} (${programProgress(p, history).sessions})`} active={historyFilter===p.id} onPress={()=>setHistoryFilter(p.id)} />)}
        </ScrollView>}
        {(historyFilter ? workoutsOfProgram(toArray(bundle?.programs).find((p:any)=>p.id===historyFilter), history) : workouts).slice(0,60).map((h:any)=>{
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
        {!progressPhotos.length && <Text style={S.muted}>Le foto restano sul telefono e, se hai collegato una cartella, vengono copiate anche lì in automatico.</Text>}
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
  }) as any)(...args);
}
