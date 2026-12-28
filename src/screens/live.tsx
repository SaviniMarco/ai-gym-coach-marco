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
  num, parseDurationInput, parseWeight, plateList, prList, rebuildRecords, recordFor, serializeSet, setDistanceValue, setDurationValue,
  setRepsValue, setRoundsValue, setWeightValue, suggestedWeightFor, toArray, todayKey, trackingLabel, txt, warmupList, weekdayShort,
  workoutVolume, flattenBlocksAll, nextExerciseIndex, skippedBefore, setClockView, sideOf, goalText, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv
} from '../logic';
import * as Store from '../storage';
import { cancelRestEnd, scheduleRestEnd } from '../notify';
import { say, setVoiceEnabled, spokenSet } from '../voice';
import { GYM_GROUPS, GYM_ITEMS, gymSummary, isAvailable, isOn, CATALOG, CATALOG_BRAND_NAMES, CATALOG_CATEGORIES, searchCatalog, selectedCount } from '../gym';
import { prefetchAll, setImageCacheEnabled } from '../imagecache';
import { catalogImageFor } from '../equipment';
import { demoFrames } from '../demos';
import { circuitPlan, isGuidedCircuit } from '../circuit';
import { wodBestText } from '../wod';
import { ACCENTS, BACKGROUNDS, C, S, applyTheme, isValidHex } from '../theme';
import {
  CircuitPanel, SetClockPanel, wodElapsed, WodPanel, BarList, Btn, Card, Chip, ChipRow, Collapsible, ColumnChart, Empty, HowTo, ExerciseCard, SetTable, TechSheet, VideoButtons, ExerciseImage, Field, Icon, Kpi, MuscleChips, RestBar,
  DateField, Section, Segmented, SettingToggle, Sheet, TabBar, Warn, needsAlternatives, VoiceBanner
} from '../components';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export function renderLive(ctx:any, ...args:any[]):any {
  const {applySuggested, requestEnv, env, expanded, setExpanded, setSettings, voice, voiceLog, setClock, startSetClock, pauseClock, resumeClock, addClock, cancelClock, stopSetClock, next, activeWorkout, addWarmups, adjustAll, adjustLiveSets, copyLastSession, copyPrevSession, currentIndex, cycleSetType, discardWorkout, editingWorkoutId, goToExercise, gym, live, moveLive, mutateLive, previousLogFor, program, programIndex, records, removeLive, setSheet, settings, startFreeWorkout, startTimer, startWorkout, stats, toggleSet, updateSet, wodStart, wodPause, wodReset, wodRound, wodExtra, wodFinish, showMove, wodRunOf, circuitRunOf, circuitStartRun, circuitDone, circuitBackStep, circuitPauseRun, circuitResumeRun, circuitSyncRun, circuitFinishRun, circuitReset, circuitStationRest, circuitSwap} = ctx;
  return ((function renderLive() {
    if (!activeWorkout) return <View><Segmented options={[{value:'palestra', label:'Palestra'}, {value:'crossfit', label:'CrossFit'}, {value:'corsa', label:'Corsa'}]} value={env} onChange={requestEnv} /><Card title="Scegli l’allenamento">
      {!(program && programEnv(program) === env) && <Empty icon="barbell-outline" text="Nessuna scheda in questo ambiente: importala da Schede oppure parti libero." />}
      {program && programEnv(program) === env && <>
        <Text style={S.sectionSub}>{program.title}</Text>
        {toArray(program.days).map((d:any,i:number)=>{ const isNext = !!next && next.programIndex === programIndex && next.dayIndex === i;
          return <TouchableOpacity key={i} style={[S.listItem, isNext && {borderColor:C.accent, borderWidth:2}]} onPress={()=>startWorkout(programIndex, i)}>
          <View style={S.between}><View style={{flex:1}}>{isNext && <Text style={[S.tiny,{color:C.accent}]}>PROSSIMO{next?.last ? ` · ultimo fatto: ${next.last.dayName}` : ''}</Text>}<Text style={S.itemTitle}>{d.name}</Text><Text style={S.muted}>{toArray(d.blocks).length} esercizi</Text></View><Icon name="play-circle" size={30} color={C.accent} /></View>
        </TouchableOpacity>; })}
      </>}
      {env === 'crossfit' && <View style={S.row}><Btn flex voice="apri WOD" icon="timer-outline" text="WOD e timer" onPress={()=>setSheet({type:'wod'})} /></View>}
      <View style={S.row}><Btn flex variant="secondary" voice="inizia libero" icon="flash-outline" text="Allenamento libero" onPress={startFreeWorkout} /></View>
    </Card></View>;
  
    const ex = live;
    const rec = ex ? recordFor(ex, records) : null;
    const prevLog = ex ? previousLogFor(ex) : [];
    const prevWork = toArray(prevLog).filter((x:any)=>x.setType !== 'warmup');
    const exDone = ex && toArray(ex.log).length > 0 && toArray(ex.log).every((x:any)=>x.done);
    const isLast = currentIndex >= activeWorkout.blocks.length - 1;
    const skipped = skippedBefore(activeWorkout.blocks, currentIndex);
    const nextIdx = nextExerciseIndex(activeWorkout.blocks, currentIndex);
    const goBack = nextIdx >= 0 && nextIdx < currentIndex;
    const succIdx = nextIdx >= 0 ? nextIdx : (!isLast ? currentIndex + 1 : -1);
    const clockHere = setClock && setClock.ex === currentIndex;
    const clockView = setClock ? setClockView(setClock) : null;
    const mode = txt(ex?.tracking?.mode, 'weight_reps');
    const guided = !!ex && isGuidedCircuit(ex);
    const cplan = guided ? circuitPlan(ex) : null;
    const timedMode = !!ex && !ex.wod && !guided && ['duration','distance_time','rounds_time'].includes(mode);
    const nextTimed = timedMode ? toArray(ex.log).findIndex((x:any)=>!x.done) : -1;
    const nextTarget = nextTimed >= 0 ? (parseDurationInput(ex.log[nextTimed]?.durationSec) || parseDurationInput(ex.log[nextTimed]?.hintDuration)) : 0;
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
          return <TouchableOpacity key={b.id+'-'+i} onPress={()=>goToExercise(i)} style={[S.jump, {borderColor:C.voice}, i===currentIndex && S.jumpActive]}>
            {all ? <Icon name="checkmark-circle" size={14} color={i===currentIndex ? C.accentInk : C.accent} /> : skipped.includes(i) ? <Icon name="return-up-back" size={14} color={C.warnText} /> : null}
            <Text style={[S.jumpText, i===currentIndex && S.jumpTextActive]} numberOfLines={1}>{i+1}. {b.exerciseName}</Text>
          </TouchableOpacity>; })}
        <TouchableOpacity onPress={()=>setSheet({type:'picker', action:'add'})} style={S.jump}><Icon name="add" size={16} color={C.accent} /><Text style={S.jumpText}>Esercizio</Text></TouchableOpacity>
        {env === 'crossfit' && <TouchableOpacity onPress={()=>setSheet({type:'wod'})} style={S.jump}><Icon name="timer-outline" size={16} color={C.accent} /><Text style={S.jumpText}>WOD</Text></TouchableOpacity>}
      </ScrollView>
  
      {skipped.length > 0 && <Warn icon="return-up-back" text={`Saltati: ${skipped.map((k:number)=>activeWorkout.blocks[k].exerciseName).join(', ')}. Finito questo esercizio, "Succ." ti riporta lì.`} />}
      {setClock && !clockHere && <TouchableOpacity onPress={()=>goToExercise(setClock.ex)}><Warn icon="timer-outline" text={`Cronometro in corso: ${setClock.name}, serie ${setClock.set+1} · ${clockView?.phase==='prep' ? 'parte tra ' + clockView.seconds : fmt(clockView?.seconds || 0)}. Tocca per tornarci.`} /></TouchableOpacity>}
      {!ex ? <Card><Empty icon="add-circle-outline" text="Aggiungi il primo esercizio." /><Btn icon="add" text="Scegli dalla libreria" onPress={()=>setSheet({type:'picker', action:'add'})} /></Card> :
      <Card>
        {settings.livePhotoBig && <ExerciseImage block={ex} big />}
        <View style={S.between}>
          {!settings.livePhotoBig && <TouchableOpacity onPress={()=>setSheet({type:'exercise', block:ex})} accessibilityLabel="Foto e scheda dell’esercizio"><ExerciseImage block={ex} /></TouchableOpacity>}
          <View style={{flex:1}}>
            <Text style={S.tiny}>ESERCIZIO {currentIndex+1} DI {activeWorkout.blocks.length}{ex.supersetGroup ? ` · SUPERSET ${ex.supersetGroup}` : ''}</Text>
            <Text style={S.h2}>{ex.exerciseName}</Text>
            <Text style={S.muted}>{ex.equipmentName || 'Corpo libero'}{ex.brand && !txt(ex.equipmentName).toLowerCase().includes(txt(ex.brand).toLowerCase()) ? ` · ${ex.brand}` : ''}</Text>
          </View>
          <TouchableOpacity onPress={()=>setSheet({type:'exercise', block:ex})} hitSlop={10}><Icon name="stats-chart" size={22} color={C.accent} /></TouchableOpacity>
        </View>
        <MuscleChips muscles={ex.targetMuscles} />
        {!isAvailable(ex, gym) && <TouchableOpacity onPress={()=>setSheet({type:'picker', action:'replace'})}><Warn icon="construct-outline" text="Attrezzo segnato come non disponibile nella tua palestra: tocca per scegliere un’alternativa." /></TouchableOpacity>}
        {!!txt(ex.supersetGroup).trim() && (()=>{ const g = txt(ex.supersetGroup).trim(); const mem = activeWorkout.blocks.filter((b:any)=>txt(b.supersetGroup).trim() === g);
          return mem.length > 1 ? <View style={[S.warn,{backgroundColor:C.violetBg,borderColor:C.violet}]}>
            <Icon name="swap-vertical" size={16} color={C.violet} />
            <Text style={[S.warnText,{color:C.text}]}>Superset {g}: {mem.map((b:any)=>b.exerciseName).join(' ⇄ ')}. {settings.supersetGuide !== false ? 'Spunta la serie e l’app passa da sola all’altro; il recupero parte a fine giro.' : 'Alterna gli esercizi; recupero a fine giro.'}</Text>
          </View> : null; })()}
  
        {guided ? null :
        ex.wod ? null : <View style={[S.targetBox,{flexDirection:'row',flexWrap:'wrap',gap:14}]}>
          <View><Text style={S.tiny}>OBIETTIVO</Text><Text style={S.itemTitle}>{ex.sets} × {goalText(ex)}</Text></View>
          {num(ex.restSeconds, 0) > 0 && <View><Text style={S.tiny}>RECUPERO</Text><Text style={S.itemTitle}>{ex.restSeconds}s</Text></View>}
          {mode==='weight_reps' && !!rec?.nextSuggestedWeight && <TouchableOpacity onPress={()=>applySuggested(rec.nextSuggestedWeight)} hitSlop={10} accessibilityLabel={`Usa ${rec.nextSuggestedWeight} kg in tutte le serie`}><Text style={S.tiny}>SUGGERITO</Text><Text style={[S.itemTitle,{color:C.voice,textDecorationLine:'underline'}]}>{rec.nextSuggestedWeight} kg</Text><Text style={[S.tiny,{color:C.voice}]}>“usa suggerito”</Text></TouchableOpacity>}
          {mode==='weight_reps' && !!rec?.bestWeight && <View><Text style={S.tiny}>RECORD</Text><Text style={S.itemTitle}>{rec.bestWeight} kg</Text></View>}
          {mode!=='weight_reps' && !!rec && !ex.wod && <View><Text style={S.tiny}>MIGLIORE</Text><Text style={S.itemTitle}>{mode==='duration' ? fmt(rec.bestDurationSec) : mode==='distance_time' ? `${rec.bestDistanceKm} km` : mode==='reps' ? rec.bestReps : rec.bestRounds}</Text></View>}
        </View>}
        {mode==='weight_reps' && !!rec?.reason && !rec?.deload && <Text style={[S.tiny,{marginTop:4}]}>{rec.reason}</Text>}
        {mode==='weight_reps' && rec?.deload && <Warn icon="trending-down" text={`Scarico: ${rec.reason}. Peso suggerito ${rec.nextSuggestedWeight} kg.`} />}
  
        {guided && <CircuitPanel lastText={prevWork[0] ? `${setRoundsValue(prevWork[0])} round in ${fmt(setDurationValue(prevWork[0]))}` : ''} block={ex} run={circuitRunOf(ex)} onStart={circuitStartRun} onDone={circuitDone} onBack={circuitBackStep} onPause={circuitPauseRun} onResume={circuitResumeRun}
          onSync={circuitSyncRun} onFinish={circuitFinishRun} onReset={circuitReset} onShowMove={showMove} onSwap={circuitSwap} onStationRest={circuitStationRest} />}
        {!!ex.wod && !guided && <WodPanel lastText={txt(prevWork[0]?.note) || (prevWork[0] ? `${setRoundsValue(prevWork[0])} round in ${fmt(setDurationValue(prevWork[0]))}` : '')} bestText={wodBestText(rec, ex.wod.format)} block={ex} run={wodRunOf(ex)} onStart={wodStart} onPause={wodPause} onReset={wodReset} onRound={wodRound} onExtra={wodExtra} onFinish={wodFinish} onShowMove={showMove} />}
        {!!ex.wod && !guided && <Text style={[S.tiny,{marginTop:10}]}>Punteggio registrato (modificabile):</Text>}
        {!guided && !ex.wod && !!sideOf(ex) && <Text style={[S.tiny,{marginTop:8,color:C.textSoft}]}>{timedMode ? 'Per lato: il timer fa il primo lato, ti dà 5 secondi per cambiare e fa il secondo. Poi parte il recupero.' : 'Per lato: spunta la serie dopo aver fatto entrambi i lati.'}</Text>}
        {timedMode && clockHere && <SetClockPanel clock={setClock} view={clockView} onPause={pauseClock} onResume={resumeClock} onAdd={addClock} onStop={()=>stopSetClock(true)} onCancel={cancelClock} />}
        {timedMode && !setClock && nextTimed >= 0 && <Btn voice="cronometro" icon="stopwatch-outline" style={{marginTop:12}} text={`Avvia timer · serie ${nextTimed+1}${nextTarget ? ` · ${fmt(nextTarget)}${sideOf(ex) ? ' per lato' : ''}` : ' (cronometro)'}`} onPress={()=>startSetClock(nextTimed)} />}
        {timedMode && settings.autoRest && nextTimed >= 0 && <SettingToggle label="In automatico: dopo il recupero la serie parte da sola" value={settings.autoTimed !== false} onPress={()=>setSettings({...settings, autoTimed:settings.autoTimed === false})} />}
        {!guided && <><SetTable mode={mode} side={sideOf(ex)} log={ex.log} prevText={prevText} showRpe={settings.showRpe}
          onUpdate={updateSet} onToggle={toggleSet} onCycle={cycleSetType} onCopyPrev={copyPrevSession}
          onTimer={timedMode ? startSetClock : undefined} timerSet={clockHere ? setClock.set : -1} />
        <TouchableOpacity onPress={()=>setSettings({...settings, liveTips:!settings.liveTips})} hitSlop={8}><Text style={[S.tiny,{marginTop:6,color:C.accent}]}>{settings.liveTips ? 'Nascondi aiuto' : 'Come si usa? ›'}</Text></TouchableOpacity>
        {!!settings.liveTips && <Text style={[S.tiny,{marginTop:4}]}>{timedMode ? 'Tempo: scrivi solo i secondi (45) oppure minuti e secondi (1.30 o 1:30). ▶ avvia il cronometro della serie: a fine tempo vibra, segna la serie e parte il recupero. In automatico anche le serie dopo partono da sole. ' : ''}Il grigio è il valore suggerito: tocca ✓ per usarlo, oppure scrivi il tuo. Tocca il numero per riscaldamento/drop/cedimento, tocca “prima” per copiare l’ultima volta, tocca il peso SUGGERITO per metterlo in tutte le serie.</Text>}
  
        <View style={S.row}>
          <Btn small variant="secondary" voice="aggiungi serie" icon="add" text="Serie" onPress={()=>adjustLiveSets(1)} />
          <Btn small variant="secondary" voice="togli serie" icon="remove" text="Serie" onPress={()=>adjustLiveSets(-1)} />
          {mode==='weight_reps' && <Btn small variant="secondary" voice="meno 2,5 chili" text="−2,5 kg" onPress={()=>adjustAll('weightKg',-2.5)} />}
          {mode==='weight_reps' && <Btn small variant="secondary" voice="più 2,5 chili" text="+2,5 kg" onPress={()=>adjustAll('weightKg',2.5)} />}
        </View></>}
  
        <View style={[S.row,{marginTop:12}]}>
          <Btn small variant="secondary" voice="alternative" icon="swap-horizontal" text={`Alternative (${toArray(ex.alternatives).length})`} onPress={()=>setSheet({type:'picker', action:'replace'})} />
          <Btn small variant="secondary" voice="opzioni" icon="ellipsis-horizontal" text="Opzioni" onPress={()=>setSheet({type:'exopts'})} />
        </View>
  
        {(()=>{ const open = expanded === 'howto-'+ex.id; return <View style={[S.targetBox,{marginTop:12}]}>
          <TouchableOpacity onPress={()=>setExpanded(open ? null : 'howto-'+ex.id)} style={[S.between,{minHeight:36}]}>
            <Text style={[S.itemTitle,{flex:1,color:C.voice}]}>{guided ? 'Note del circuito' : 'Come si fa'}{ex.model || ex.brand ? ` · ${[ex.brand, ex.line, ex.model].filter(Boolean).join(' ')}` : ''}</Text>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.voice} />
          </TouchableOpacity>
          {open && <>
            {!ex.wod && !guided && <HowTo block={ex} />}
            {guided && <Text style={[S.tiny,{marginTop:6}]}>La spiegazione di ogni stazione è nel circuito qui sopra: tocca la stazione.</Text>}
            <TechSheet block={ex} stripUrls={stripUrls} />
            <VideoButtons block={ex} />
          </>}
        </View>; })()}
        {toArray(ex.circuit).length > 0 && !guided && !ex.wod && <View style={S.targetBox}>
          <Text style={S.tiny}>CIRCUITO</Text>
          {toArray(ex.circuit).map((c:any,i:number)=><Text key={i} style={S.body}>• {c.exerciseName} — {c.reps}</Text>)}
        </View>}
        <TextInput style={[S.input,{marginTop:10,fontSize:13}]} value={txt(ex.sessionNote)} placeholder="Nota su questo esercizio (sella, impugnatura, sensazioni…)" placeholderTextColor={C.faint}
          onChangeText={(v:string)=>mutateLive(e=>{ e.sessionNote = v; })} multiline />
      </Card>}
  
      <View style={S.rowNoWrap}>
        <Btn flex voice="termina allenamento" variant={succIdx < 0 ? 'primary' : 'ghost'} icon="flag-outline" text="Termina" onPress={()=>setSheet({type:'finish'})} />
        <Btn flex variant="danger" icon="close" text={editingWorkoutId ? 'Annulla modifica' : 'Abbandona'} onPress={discardWorkout} />
      </View>
    </View>;
  }) as any)(...args);
}
