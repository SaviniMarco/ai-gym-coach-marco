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
  workoutVolume, flattenBlocksAll, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv, estimateDayMinutes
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

export function renderHome(ctx:any, ...args:any[]):any {
  const {activeWorkout, blocks, bundle, calSelected, calWeek, calendar, day, dayIndex, editingWorkoutId, goTab, envHistory: history, importFile, live, next, planDay, program, programIndex, records, removePlan, renderReport, repeatWorkout, setCalSelected, setCalWeek, setDayIndex, setPlanDone, setReportWeek, setSettings, settings, startFreeWorkout, startPlanned, startWorkout, stats, streak, weeklyCount, workouts, selectProgram, env, envProgramIdx, selectEnv} = ctx;
  return ((function renderHome() {
    const weekStart = addDays(mondayOf(new Date()), calWeek*7);
    const days = Array.from({length:7}, (_,i)=>addDays(weekStart, i));
    const doneByDay:any = {}; workouts.forEach((w:any)=>{ const k = localDateKey(w.date); (doneByDay[k] = doneByDay[k] || []).push(w); });
    const selPlans = toArray(calendar[calSelected]);
    const selDone = toArray(doneByDay[calSelected]);
    const last = workouts[0];
    const envLabel = env === 'crossfit' ? 'CrossFit' : 'Palestra';
    return <View>
      {/* Interruttore ambiente: Palestra e CrossFit hanno schede, storico, record e report separati */}
      <View style={{flexDirection:'row',backgroundColor:C.surface,borderRadius:16,padding:4,marginBottom:12,borderWidth:1,borderColor:C.border}}>
        {([['palestra','barbell-outline','Palestra'],['crossfit','flame-outline','CrossFit']] as const).map(([k,ic,lb])=>{ const on = env === k;
          return <TouchableOpacity key={k} disabled={!!activeWorkout && !on} onPress={()=>selectEnv(k)} accessibilityRole="tab" accessibilityState={{selected:on}} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingVertical:11,borderRadius:12,backgroundColor:on ? C.accent : 'transparent',opacity:!!activeWorkout && !on ? 0.35 : 1}}>
            <Icon name={ic} size={18} color={on ? C.accentInk : C.muted} />
            <Text style={{fontWeight:'900',fontSize:14,color:on ? C.accentInk : C.muted}}>{lb}</Text>
          </TouchableOpacity>; })}
      </View>
      {activeWorkout ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{editingWorkoutId ? 'Modifica in corso' : 'Allenamento in corso'}</Text>
          <Text style={S.heroTitle}>{activeWorkout.dayName}</Text>
          <Text style={S.heroSub}>{stats.doneEx}/{stats.totalEx} esercizi · {stats.doneSets}/{stats.totalSets} serie · {stats.minutes} min</Text>
          <TouchableOpacity style={S.heroBtn} onPress={()=>goTab('live')}><Icon name="play" color={C.accent} size={20} /><Text style={S.heroBtnText}>Riprendi</Text></TouchableOpacity>
        </View>
      ) : bundle && day && programEnv(program) === env ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{next?.last && next.programIndex === programIndex && next.dayIndex === dayIndex ? 'Prossimo allenamento' : 'Allenamento scelto'}</Text>
          <Text style={S.heroTitle}>{day.name}</Text>
          <Text style={S.heroSub}>{program.title} · {blocks.length} esercizi · ~{estimateDayMinutes(blocks)} min</Text>
          {!!next?.last && <Text style={S.heroSub}>Ultimo fatto: {next.last.dayName} · {formatDate(next.last.date)}</Text>}
          <TouchableOpacity style={S.heroBtn} onPress={()=>startWorkout()}><Icon name="play" color={C.accent} size={20} /><Text style={S.heroBtnText}>Inizia</Text></TouchableOpacity>
          {envProgramIdx.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:12}}>
            {toArray(bundle.programs).map((p:any,i:number)=>programEnv(p) !== env ? null : <TouchableOpacity key={p.id+i} onPress={()=>selectProgram(i)} style={{paddingHorizontal:12,paddingVertical:7,borderRadius:999,marginRight:6,borderWidth:2,borderColor:C.accentInk,backgroundColor:i===programIndex ? C.accentInk : 'transparent'}}>
              <Text style={{fontWeight:'900',fontSize:12,color:i===programIndex ? C.accent : C.accentInk}}>{p.title}</Text>
            </TouchableOpacity>)}
          </ScrollView>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:8}}>
            {toArray(program.days).map((d:any,i:number)=><TouchableOpacity key={i} onPress={()=>setDayIndex(i)} style={{paddingHorizontal:12,paddingVertical:7,borderRadius:999,marginRight:6,backgroundColor:i===dayIndex ? C.accentInk : 'rgba(0,0,0,0.12)'}}>
              <Text style={{fontWeight:'900',fontSize:12,color:i===dayIndex ? C.accent : C.accentInk}}>{d.name}</Text>
            </TouchableOpacity>)}
          </ScrollView>
        </View>
      ) : (
        <Card title={envProgramIdx.length ? `Scegli una scheda ${envLabel}` : `Nessuna scheda ${envLabel}`}>
          <Text style={S.body}>{envProgramIdx.length ? `Hai ${envProgramIdx.length} schede ${envLabel}: sceglila da Schede.` : env === 'crossfit' ? 'Importa una scheda con WOD (AMRAP, EMOM, For Time…) oppure parti con un allenamento libero. Lo storico CrossFit resta separato da quello della palestra.' : 'Importa una scheda generata con ChatGPT oppure parti con un allenamento libero.'}</Text>
          <View style={S.row}>
            <Btn flex icon="download-outline" text="Importa scheda" onPress={importFile} />
            <Btn flex variant="secondary" icon="flash-outline" text="Libero" onPress={startFreeWorkout} />
          </View>
        </Card>
      )}
      {!activeWorkout && bundle && <View style={[S.row,{marginTop:0,marginBottom:12}]}><Btn flex variant="secondary" icon="flash-outline" text="Allenamento libero" onPress={startFreeWorkout} /></View>}
  
      {(()=>{ const r = weeklyReport(history, records, addDays(new Date(), -7), settings.weeklyGoal); const dow = new Date().getDay();
        return workouts.length > 0 && [1,2,3].includes(dow) && settings.lastReportSeen !== r.weekKey ? <Card title="La tua settimana scorsa" right={<TouchableOpacity onPress={()=>setSettings({...settings, lastReportSeen:r.weekKey})} hitSlop={10}><Icon name="close" color={C.muted} /></TouchableOpacity>}>
          {renderReport(-1, true)}
          <View style={S.row}><Btn small variant="secondary" icon="stats-chart-outline" text="Report completo" onPress={()=>{ setReportWeek(-1); setSettings({...settings, lastReportSeen:r.weekKey}); goTab('progress'); }} /></View>
        </Card> : null; })()}
  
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
  }) as any)(...args);
}
