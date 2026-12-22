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
  workoutVolume, flattenBlocksAll, missingWeight, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock, programEnv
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
  DateField, Section, Segmented, SettingToggle, Sheet, TabBar, Warn, needsAlternatives
} from '../components';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export function renderSchede(ctx:any, ...args:any[]):any {
  const {addAlt, addCircuit, addDay, addExercise, blocks, bundle, calendar, day, dayIndex, deleteAlt, deleteCircuit, deleteDay, deleteExercise, deleteProgram, duplicateDay, duplicateExercise, duplicateProgram, editMode, exportRegenRequest, importFile, moveExercise, newProgram, planDay, program, programIndex, records, renderLibraryList, setDayIndex, setEditMode, setExercisePhoto, setProgramIndex, setSheet, startWorkout, updateAlt, updateCircuit, updateDayName, updateExercise, updateProgram, selectProgram, settings, next, envHistory: history, env, envProgramIdx, selectEnv, setSettings, requestEnv, showLibrary, setShowLibrary} = ctx;
  return ((function renderSchede() {
    const envSwitch = <Segmented options={[{value:'palestra', label:'Palestra'}, {value:'crossfit', label:'CrossFit'}]} value={env} onChange={requestEnv} />;
    if (env === 'corsa') return <View>{envSwitch}<Card title="Schede"><Text style={S.body}>La corsa non usa schede: parti da Home o da Allenati. Scegli qui sopra Palestra o CrossFit per vedere le loro schede.</Text></Card></View>;
    const hasEnv = envProgramIdx.length > 0;
    const shown = !!program && programEnv(program) === env; // mai la scheda di un altro ambiente
    const missingAlt = blocks.filter(needsAlternatives).length;
    const missingKg = blocks.filter((b:any)=>missingWeight(b) && !records?.[exerciseKey(b)]?.lastWeight).map((b:any)=>b.exerciseName);
    return <View>
      {envSwitch}
      <Card title="Le mie schede" right={<Btn small variant="secondary" icon="download-outline" text="Importa" onPress={importFile} />}>
        {!hasEnv && <Empty icon="document-text-outline" text="Nessuna scheda in questo ambiente. Importa il JSON generato da ChatGPT oppure creane una a mano." />}
        {toArray(bundle?.programs).map((p:any,i:number)=>{ if (programEnv(p) !== env) return null; const pr = programProgress(p, history); const active = (settings.activeProgramByEnv?.[env] || toArray(bundle?.programs)[next?.programIndex ?? -1]?.id) === p.id;
          return <TouchableOpacity key={p.id+i} style={[S.listItem, i===programIndex && S.listActive]} onPress={()=>{ setProgramIndex(i); setDayIndex(pr.nextDayIndex); }}>
          <View style={S.between}>
            <Text style={[S.itemTitle,{flex:1}]}>{p.title}</Text>
            {active ? <Text style={[S.tag,{backgroundColor:C.accent,color:C.accentInk}]}>IN USO</Text> : <TouchableOpacity onPress={()=>selectProgram(i)} hitSlop={8}><Text style={S.accentText}>Usa questa</Text></TouchableOpacity>}
          </View>
          <Text style={S.muted}>{toArray(p.days).length} giorni · {flattenBlocks(p).length} esercizi{p.durationWeeks ? ` · ${p.durationWeeks} sett.` : ''} · {pr.sessions} {pr.sessions === 1 ? 'sessione fatta' : 'sessioni fatte'}</Text>
          <Text style={S.tiny}>{pr.last ? `Ultimo: ${pr.last.dayName} · ${formatDate(pr.last.date)}` : 'Mai usata'} → prossimo: <Text style={{color:C.accent,fontWeight:'800'}}>{toArray(p.days)[pr.nextDayIndex]?.name || '—'}</Text></Text>
          {!!p.goal && <Text style={S.tiny} numberOfLines={2}>{p.goal}</Text>}
        </TouchableOpacity>; })}
        <View style={S.row}>
          <Btn small icon="sparkles-outline" text="Crea con AI" onPress={()=>setSheet({type:'gym', create:true})} />
          <Btn small variant="secondary" icon="add" text="Nuova scheda vuota" onPress={newProgram} />
        </View>
      </Card>
  
      {shown && <Card title={day?.name || 'Giorni'} right={<Btn small variant={editMode ? 'primary' : 'secondary'} icon={editMode ? 'checkmark' : 'create-outline'} text={editMode ? 'Fine' : 'Modifica'} onPress={()=>setEditMode(!editMode)} />}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {toArray(program.days).map((d:any,i:number)=><Chip key={i} label={d.name} active={i===dayIndex} onPress={()=>setDayIndex(i)} />)}
        </ScrollView>
        <Text style={[S.muted,{marginTop:8}]}>{blocks.length} esercizi · {blocks.reduce((a:number,b:any)=>a+num(b.sets,0),0)} serie totali</Text>
        {editMode && <View style={[S.listItem,{marginTop:10}]}>
          <Field label="Titolo scheda" value={program.title} onChange={(v:string)=>updateProgram('title', v)} />
          <Field label="Obiettivo" value={program.goal} onChange={(v:string)=>updateProgram('goal', v)} multi />
          <View style={{flexDirection:'row',gap:8}}>
            <Field style={{flex:1}} label="Stile" value={program.style} onChange={(v:string)=>updateProgram('style', v)} />
            <Field style={{flex:1}} draft label="Settimane" numeric value={String(program.durationWeeks)} onChange={(v:string)=>updateProgram('durationWeeks', v)} />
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
        {missingKg.length > 0 && <><Warn icon="barbell-outline" text={`${missingKg.length} esercizi senza kg di esempio e mai fatti (${missingKg.slice(0,3).join(', ')}${missingKg.length>3?'…':''}): la prima volta il peso non può essere suggerito. Aggiungilo in Modifica → Peso target o rigenera la scheda.`} />
          <Btn small variant="secondary" icon="paper-plane-outline" text="Rigenera scheda con i kg" onPress={()=>exportRegenRequest('mancano i kg di esempio')} /></>}
        <View style={S.row}>
          <Btn flex voice="inizia" icon="play" text="Inizia" onPress={()=>startWorkout()} />
          <Btn flex variant="secondary" icon="calendar-outline" text="Pianifica oggi" onPress={()=>{ const ok = planDay(todayKey(), programIndex, dayIndex); Alert.alert(ok ? 'Pianificato' : 'Già in programma', `${day?.name} · oggi`); }} />
        </View>
        <View style={{marginTop:10}}>
          {!blocks.length && <Empty icon="barbell-outline" text="Giorno vuoto: aggiungi esercizi dalla Libreria esercizi in fondo." />}
          {blocks.map((b:any,i:number)=><ExerciseCard key={b.id+'-'+i} block={b} index={i} edit={editMode} record={recordFor(b, records)}
            onPress={()=>!editMode && setSheet({type:'exercise', block:b})}
            onUpdate={updateExercise} onDelete={deleteExercise} onDuplicate={duplicateExercise} onMove={moveExercise}
            onGallery={()=>setExercisePhoto(i,false)} onCamera={()=>setExercisePhoto(i,true)}
            onCircuitUpdate={updateCircuit} onCircuitAdd={addCircuit} onCircuitDelete={deleteCircuit}
            onAltUpdate={updateAlt} onAltAdd={addAlt} onAltDelete={deleteAlt} />)}
        </View>
        {editMode && <View style={S.row}><Btn flex variant="secondary" icon="add" text="Esercizio vuoto" onPress={addExercise} /></View>}
      </Card>}
  
      <Section title="Libreria esercizi" sub="Cerca un esercizio e aggiungilo al giorno aperto" icon="search-outline" open={showLibrary} onToggle={()=>setShowLibrary(!showLibrary)}>
        {renderLibraryList((b:any)=>setSheet({type:'exercise', block:b}), 40)}
      </Section>
    </View>;
  }) as any)(...args);
}

export function renderLibraryList(ctx:any, ...args:any[]):any {
  const {filter, libraryFiltered, records, search, setFilter, setSearch, selectProgram, settings, next, envHistory: history, env, envProgramIdx, selectEnv, setSettings, bundle} = ctx;
  return ((function renderLibraryList(onPick:(b:any)=>void, limit:number, rightLabel?:string) {
    return <View>
      <TextInput style={S.input} value={search} placeholder="Cerca esercizio, muscolo o attrezzo" placeholderTextColor={C.faint} onChangeText={setSearch} />
      <ChipRow options={LIBRARY_FILTERS} value={filter} onChange={setFilter} />
      {!libraryFiltered.length && <Text style={[S.muted,{marginTop:10}]}>Nessun esercizio trovato.</Text>}
      {libraryFiltered.slice(0,limit).map((b:any,i:number)=><TouchableOpacity key={(exerciseKey(b)||b.exerciseName)+i} onPress={()=>onPick(b)} style={[S.exRow,{paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border,alignItems:'center'}]}>
        <ExerciseImage block={b} />
        <View style={{flex:1}}>
          <Text style={S.itemTitle}>{b.exerciseName}</Text>
          <Text style={S.muted} numberOfLines={1}>{b.equipmentName || 'Corpo libero'} · {toArray(b.targetMuscles).join(', ') || '—'}</Text>
          {!!recordFor(b, records)?.bestWeight && <Text style={S.tiny}>Record {recordFor(b, records).bestWeight} kg</Text>}
        </View>
        {rightLabel ? <Text style={S.accentText}>{rightLabel}</Text> : <Icon name="chevron-forward" color={C.muted} />}
      </TouchableOpacity>)}
    </View>;
  }) as any)(...args);
}
