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
import { goalText,
  addDays, bestSetSummary, computeRecord, dateFromKey, defaultLogFor, estimate1RM, exerciseEntry, exerciseKey, flattenBlocks, fmt,
  formatDate, isWorkSet, localDateKey, logVolume, mergeHistory, migrateState, mondayKey, mondayOf, normalizeBundle, normalizeExercise,
  num, parseDurationInput, parseWeight, plateList, prList, rebuildRecords, serializeSet, setDistanceValue, setDurationValue,
  setRepsValue, setRoundsValue, setWeightValue, suggestedWeightFor, toArray, todayKey, trackingLabel, txt, warmupList, weekdayShort, formatDuration,
  workoutVolume, flattenBlocksAll, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv, estimateDayMinutes
} from '../logic';
import { CheckReminder } from './body';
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
  DateField, Section, Segmented, SettingToggle, Sheet, TabBar, Warn, needsAlternatives
} from '../components';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));
/** " · 1200 kg", niente per i WOD e la corsa. */
const kgText = (w:any) => { const v = w.volume ?? Math.round(workoutVolume(w)); return v ? ` · ${v} kg` : ''; };

export function renderHome(ctx:any, ...args:any[]):any {
  const {activeWorkout, blocks, bundle, calSelected, calWeek, calendar, day, dayIndex, editingWorkoutId, goTab, envHistory: history, importFile, live, next, planDay, program, programIndex, records, removePlan, renderReport, repeatWorkout, setCalSelected, setCalWeek, setDayIndex, setPlanDone, setReportWeek, setSettings, settings, startFreeWorkout, startPlanned, startWorkout, stats, streak, weeklyCount, workouts, selectProgram, env, envProgramIdx, selectEnv, requestEnv, homeView, setHomeView, envCards, openEnv, quickStart, showDayPreview, setShowDayPreview, setSheet, activeRun, runMoving, profiles} = ctx;
  return ((function renderHome() {
    const weekStart = addDays(mondayOf(new Date()), calWeek*7);
    const days = Array.from({length:7}, (_,i)=>addDays(weekStart, i));
    const doneByDay:any = {}; workouts.forEach((w:any)=>{ const k = localDateKey(w.date); (doneByDay[k] = doneByDay[k] || []).push(w); });
    const selPlans = toArray(calendar[calSelected]);
    const selDone = toArray(doneByDay[calSelected]);
    const last = workouts[0];
    const envLabel = env === 'crossfit' ? 'CrossFit' : 'Palestra';
    const accentOf = (k:string, def:string) => { const v = k || def; return ACCENTS.find(a=>a.key === v)?.accent || (isValidHex(v) ? v : ACCENTS.find(a=>a.key === def)!.accent); };
    const inkOn = (hex:string) => { const n = parseInt(hex.replace('#','').slice(0,6), 16); const l = (0.299*(n>>16&255) + 0.587*(n>>8&255) + 0.114*(n&255)) / 255; return l > 0.6 ? '#111' : '#fff'; };
    const envName:any = {palestra:'Palestra', crossfit:'CrossFit', corsa:'Corsa'};
    // ---------------- MENU PRINCIPALE ----------------
    if (homeView !== 'env') {
      const cards = [
        {k:'palestra', icon:'barbell-outline', color:accentOf(settings.themeAccent, 'lime'),
          line1: envCards.palestra?.next ? envCards.palestra.next.dayName : envCards.palestra?.programs ? 'Scegli il giorno da Schede' : 'Nessuna scheda: creala con l’AI',
          line2: envCards.palestra?.last ? `Ultimo: ${formatDate(envCards.palestra.last.date).slice(0,9)}` : 'Nessun allenamento ancora', cta: envCards.palestra?.next ? 'Inizia' : 'Apri'},
        {k:'crossfit', icon:'flame-outline', color:accentOf(settings.themeAccentCrossfit, 'arancio'),
          line1: envCards.crossfit?.next ? envCards.crossfit.next.dayName : 'AMRAP, EMOM, For Time, Tabata',
          line2: envCards.crossfit?.last ? `Ultimo: ${formatDate(envCards.crossfit.last.date).slice(0,9)}` : 'Nessun allenamento ancora', cta: envCards.crossfit?.next ? 'Inizia' : 'Apri'},
        {k:'corsa', icon:'footsteps-outline', color:accentOf(settings.themeAccentCorsa, 'blu'),
          line1: envCards.corsa?.weekKm ? `${String(envCards.corsa.weekKm).replace('.', ',')} km questa settimana` : 'GPS, passo, km parziali, GPX per Strava',
          line2: envCards.corsa?.last ? `Ultima: ${String(envCards.corsa.last.run.distanceKm).replace('.', ',')} km · ${formatDate(envCards.corsa.last.date)}` : 'Nessuna corsa ancora', cta:'Corri'}
      ];
      const week = Array.from({length:7}, (_,i)=>addDays(mondayOf(new Date()), i));
      const total = (envCards.palestra?.week || 0) + (envCards.crossfit?.week || 0) + (envCards.corsa?.week || 0);
      const hour = new Date().getHours();
      return <View>
        <Text style={[S.h1,{marginTop:4}]}>{hour < 12 ? 'Buongiorno' : hour < 18 ? 'Ciao' : 'Buonasera'}{profiles?.list?.find((p:any)=>p.id === profiles.active)?.name ? `, ${profiles.list.find((p:any)=>p.id === profiles.active).name}` : ''}</Text>
        <Text style={[S.muted,{marginBottom:12,fontSize:15}]}>Cosa alleniamo oggi?</Text>
        {(activeWorkout || activeRun) && <TouchableOpacity onPress={()=>{ if (activeRun && !activeWorkout && env !== 'corsa') selectEnv('corsa'); goTab('live'); }} style={[S.heroCard,{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:14}]}>
          <Icon name={activeRun ? 'footsteps' : 'play'} size={26} color={C.accentInk} />
          <View style={{flex:1}}>
            <Text style={S.heroKicker}>{activeRun ? 'Corsa in corso' : 'Allenamento in corso'}</Text>
            <Text style={[S.heroSub,{fontSize:16,opacity:1,fontWeight:'900'}]} numberOfLines={1}>{activeRun ? formatDuration(runMoving()) : `${activeWorkout.dayName} · ${stats.doneSets}/${stats.totalSets} serie`}</Text>
          </View>
          <Text style={{fontWeight:'900',color:C.accentInk,fontSize:15}}>Riprendi ›</Text>
        </TouchableOpacity>}
        {cards.map(c=>{ const ink = inkOn(c.color);
          return <TouchableOpacity key={c.k} activeOpacity={0.85} onPress={()=>openEnv(c.k)} style={{backgroundColor:C.surface,borderRadius:22,borderWidth:1,borderColor:C.border,marginBottom:12,overflow:'hidden',flexDirection:'row'}}>
            <View style={{width:8,backgroundColor:c.color}} />
            <View style={{flex:1,padding:16,gap:3}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
                <Icon name={c.icon as any} size={22} color={c.color} />
                <Text style={[S.h2,{fontSize:22}]}>{envName[c.k]}</Text>
              </View>
              <Text style={[S.body,{fontWeight:'800',color:C.text}]} numberOfLines={2}>{c.line1}</Text>
              <Text style={S.muted} numberOfLines={2}>{c.line2}</Text>
              <Text style={[S.tiny,{color:C.voice}]}>“inizia {envName[c.k]}” · “apri {envName[c.k]}”</Text>
            </View>
            <TouchableOpacity onPress={()=>quickStart(c.k)} accessibilityLabel={`${c.cta} ${envName[c.k]}`} style={{alignSelf:'center',marginRight:14,width:64,height:64,borderRadius:32,backgroundColor:c.color,borderWidth:4,borderColor:C.voice,alignItems:'center',justifyContent:'center'}}>
              <Icon name={c.cta === 'Apri' ? 'chevron-forward' : 'play'} size={26} color={ink} />
              <Text style={{fontSize:10,fontWeight:'900',color:ink,marginTop:-2}}>{c.cta}</Text>
            </TouchableOpacity>
          </TouchableOpacity>; })}
        <CheckReminder ctx={ctx} />
        <Card title="Questa settimana" right={<Text style={S.accentText}>{total} {total === 1 ? 'sessione' : 'sessioni'}</Text>}>
          <View style={S.week}>
            {week.map((d:any)=>{ const k = localDateKey(d); const envs = Array.from(envCards.weekDays?.[k] || []) as string[]; const today = k === localDateKey(new Date());
              return <View key={k} style={[S.dayCell, today && S.dayCellToday]}>
                <Text style={S.dayName}>{weekdayShort(d)}</Text>
                <Text style={S.dayNum}>{d.getDate()}</Text>
                <View style={S.dayDots}>{envs.map(e=><View key={e} style={{width:7,height:7,borderRadius:4,backgroundColor:cards.find(c=>c.k===e)?.color || C.accent}} />)}</View>
              </View>; })}
          </View>
          <View style={[S.row,{gap:14}]}>{cards.map(c=><View key={c.k} style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:c.color}} /><Text style={S.tiny}>{envName[c.k]} {envCards[c.k]?.week || 0}</Text></View>)}</View>
          <Text style={[S.tiny,{marginTop:8}]}>Obiettivo Palestra + CrossFit {(envCards.palestra?.week || 0) + (envCards.crossfit?.week || 0)}/{settings.weeklyGoal}{envCards.streak ? ` · raggiunto da ${envCards.streak} ${envCards.streak === 1 ? 'settimana' : 'settimane di fila'}` : ''}</Text>
        </Card>
      </View>;
    }
    // ---------------- DASHBOARD DELL'AMBIENTE ----------------
    const envToggle = <TouchableOpacity onPress={()=>setHomeView('menu')} style={{flexDirection:'row',alignItems:'center',gap:6,marginBottom:12,minHeight:40}} accessibilityLabel="Torna al menu">
      <Icon name="chevron-back" size={22} color={C.accent} />
      <Text style={[S.h2,{fontSize:22}]}>{envName[env]}</Text>
      <Text style={[S.muted,{marginLeft:'auto'}]}>Menu</Text>
    </TouchableOpacity>;
    if (env === 'corsa') return <View>{envToggle}{ctx.renderRun()}</View>;
    return <View>
      {envToggle}
      {activeWorkout ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{editingWorkoutId ? 'Modifica in corso' : 'Allenamento in corso'}</Text>
          <Text style={S.heroTitle}>{activeWorkout.dayName}</Text>
          <Text style={S.heroSub}>{stats.doneEx}/{stats.totalEx} esercizi · {stats.doneSets}/{stats.totalSets} serie · {stats.minutes} min</Text>
          <TouchableOpacity style={S.heroBtn} onPress={()=>goTab('live')}><Icon name="play" color={C.voice} size={20} /><Text style={S.heroBtnText}>Riprendi</Text></TouchableOpacity>
        </View>
      ) : bundle && day && programEnv(program) === env ? (
        <View style={S.heroCard}>
          <Text style={S.heroKicker}>{next?.last && next.programIndex === programIndex && next.dayIndex === dayIndex ? 'Prossimo allenamento' : 'Allenamento scelto'}</Text>
          <Text style={S.heroTitle}>{day.name}</Text>
          <Text style={S.heroSub}>{program.title} · {blocks.length} esercizi · ~{estimateDayMinutes(blocks)} min</Text>
          {!!next?.last && <Text style={S.heroSub}>Ultimo fatto: {next.last.dayName} · {formatDate(next.last.date)}</Text>}
          <TouchableOpacity style={S.heroBtn} onPress={()=>startWorkout()}><Icon name="play" color={C.voice} size={20} /><Text style={S.heroBtnText}>Inizia</Text></TouchableOpacity>
          <TouchableOpacity onPress={()=>setShowDayPreview(!showDayPreview)} accessibilityRole="button" accessibilityState={{expanded:!!showDayPreview}} style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,minHeight:44}}>
            <Text style={{fontWeight:'900',fontSize:14,color:C.accentInk}}>{showDayPreview ? 'Nascondi esercizi' : 'Vedi esercizi'}</Text><Icon name={showDayPreview ? 'chevron-up' : 'chevron-down'} color={C.accentInk} />
          </TouchableOpacity>
          {showDayPreview && blocks.map((b:any,i:number)=><TouchableOpacity key={b.id+'-'+i} onPress={()=>setSheet({type:'exercise', block:b})} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:40,borderTopWidth:1,borderTopColor:'rgba(0,0,0,0.15)'}}>
            <Text style={{flex:1,fontWeight:'800',fontSize:14,color:C.accentInk}} numberOfLines={1}>{i+1}. {b.exerciseName}</Text>
            <Text style={{fontWeight:'700',fontSize:13,color:C.accentInk}}>{b.sets} × {goalText(b)}</Text>
          </TouchableOpacity>)}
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
            <Btn flex icon="download-outline" text="Importa" onPress={importFile} />
            <Btn flex variant="secondary" voice="inizia libero" icon="flash-outline" text="Libero" onPress={startFreeWorkout} />
          </View>
        </Card>
      )}
      {env === 'crossfit' && !activeWorkout && <Card title="WOD e timer" right={<Icon name="timer-outline" color={C.accent} />}>
        <Text style={S.muted}>Senza scheda: Cindy, Fran, Helen e altri WOD di riferimento, oppure un timer AMRAP, EMOM, For Time, Tabata o a intervalli.</Text>
        <View style={S.row}><Btn flex voice="apri WOD" icon="play" text="Scegli un WOD" onPress={()=>setSheet({type:'wod'})} /></View>
      </Card>}
      {!activeWorkout && bundle && <View style={[S.row,{marginTop:0,marginBottom:12}]}><Btn flex variant="secondary" voice="inizia libero" icon="flash-outline" text="Allenamento libero" onPress={startFreeWorkout} /></View>}
  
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
        {selDone.map((w:any)=><View key={w.id} style={[S.between,{paddingVertical:4}]}><Text style={S.body}>✓ {w.dayName}</Text><Text style={S.tiny}>{w.durationMinutes} min{kgText(w)}</Text></View>)}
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
          <Text style={S.muted}>{formatDate(last.date)} · {last.summary} · {last.durationMinutes || '-'} min{kgText(last)}</Text>
          {!!toArray(last.prs).length && <Text style={[S.prBadge,{marginTop:6}]}>🏆 {last.prs.length} record</Text>}
          {!!last.note && <Text style={S.note}>“{last.note}”</Text>}
          <View style={S.row}>
            <Btn small variant="secondary" icon="repeat" text="Ripeti" onPress={()=>repeatWorkout(last)} />
            <Btn small variant="secondary" voice="apri progressi" icon="stats-chart-outline" text="Progressi" onPress={()=>goTab('progress')} />
          </View>
        </View>}
      </Card>
    </View>;
  }) as any)(...args);
}
