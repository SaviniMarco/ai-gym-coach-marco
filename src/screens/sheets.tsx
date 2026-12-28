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
  num, parseDurationInput, parseWeight, plateList, prList, rebuildRecords, recordFor, memoryKey, serializeSet, setDistanceValue, setDurationValue,
  setRepsValue, setRoundsValue, setWeightValue, suggestedWeightFor, toArray, todayKey, trackingLabel, txt, warmupList, weekdayShort,
  workoutVolume, flattenBlocksAll, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock
} from '../logic';
import { CheckSheet } from './body';
import { ExerciseTrend } from './trends';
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
  DateField, Section, Segmented, SettingToggle, Sheet, TabBar, Warn, needsAlternatives, VoiceBanner
} from '../components';
import { circuitPlan, isGuidedCircuit } from '../circuit';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export function renderSheets(ctx:any, ...args:any[]):any {
  const {mutateLive, moveLive, removeLive, addWarmups, copyLastSession, startTimer, currentIndex, circuitRunOf, activeWorkout, addFromLibrary, addLive, addProfile, blocks, day, deleteProfile, editingWorkoutId, exerciseHistory, exportRegenRequest, finishWorkout, goTab, goToExercise, gym, live, profileDraft, profiles, records, renameProfile, renderLibraryList, replaceLive, restoreSnapshot, setProfileDraft, setSettings, exportRequest, voiceHelp, setSheet, setShowUnavailable, setWorkoutNote, settings, sheet, showUnavailable, snapshots, stats, switchProfile, tab, workoutNote, voice, voiceLog} = ctx;
  return ((function renderSheets() {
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
          {alts.filter((a:any)=>isAvailable(a, gym) || showUnavailable).sort((a:any,b:any)=>Number(isAvailable(b, gym)) - Number(isAvailable(a, gym))).map((a:any,i:number)=><TouchableOpacity key={(a.id||'')+i} style={[S.listItem, !isAvailable(a, gym) && {opacity:0.45}]} onPress={()=>replaceLive(a)}>
            <View style={S.between}>
              <ExerciseImage block={a} />
              <View style={{flex:1}}>
                <Text style={S.itemTitle}>{a.exerciseName}</Text>
                <Text style={S.muted}>{a.equipmentName || 'Corpo libero'} · {a.sets}×{goalText(a)}</Text>
                {!!a.reason && <Text style={S.tiny}>{a.reason}</Text>}
                {!isAvailable(a, gym) && <Text style={[S.tiny,{color:C.warnText}]}>Attrezzo segnato come non disponibile</Text>}
                {!!recordFor(a, records)?.lastWeight && <Text style={S.tiny}>Ultima volta {recordFor(a, records).lastWeight} kg × {recordFor(a, records).lastReps}</Text>}
              </View>
              <Text style={S.accentText}>Usa</Text>
            </View>
          </TouchableOpacity>)}
          {alts.some((a:any)=>!isAvailable(a, gym)) && <TouchableOpacity onPress={()=>setShowUnavailable(!showUnavailable)}><Text style={S.linkText}>{showUnavailable ? 'Nascondi' : 'Mostra'} anche le {alts.filter((a:any)=>!isAvailable(a, gym)).length} non disponibili in palestra</Text></TouchableOpacity>}
          {alts.length > 0 && alts.filter((a:any)=>isAvailable(a, gym)).length === 0 && <Warn text="Nessuna alternativa disponibile con gli attrezzi della tua palestra: rigenera la scheda." />}
          {alts.length > 0 && alts.length < 3 && <TouchableOpacity onPress={()=>exportRegenRequest('alternative insufficienti')}><Text style={S.linkText}>Meno di 3 alternative: rigenera la scheda</Text></TouchableOpacity>}
        </>}
        {!replace && renderLibraryList((b:any)=>addLive(b), 60, 'Aggiungi')}
      </Sheet>;
    }
    if (sheet.type === 'exopts') {
      // azioni meno frequenti sull'esercizio in corso: tutte qui, con un nome chiaro
      if (!live) return null;
      const guided = isGuidedCircuit(live); const plan = guided ? circuitPlan(live) : null;
      const run = guided ? circuitRunOf(live) : null; const started = !!run?.started && !run?.finished;
      const rest = guided ? plan!.restRounds : num(live.restSeconds, 60);
      const mode = txt(live.tracking?.mode, 'weight_reps'); const n = toArray(activeWorkout?.blocks).length;
      const setRestTo = (v:number) => mutateLive((e:any)=>{ if (guided) e.restBetweenRoundsSec = Math.max(started && rest > 0 ? 15 : 0, v); else e.restSeconds = Math.max(0, v); });
      const lockRest = guided && started && !rest; // a circuito partito senza recuperi non se ne possono aggiungere
      const item = (icon:any, label:string, fn:()=>void, off = false, danger = false) => <TouchableOpacity key={label} disabled={off} onPress={()=>{ setSheet(null); fn(); }} style={[S.settingRow,{justifyContent:'flex-start',gap:12,minHeight:52}, off && {opacity:0.35}]}>
        <Icon name={icon} size={21} color={danger ? C.danger : C.accent} /><Text style={[S.settingLabel, danger && {color:C.danger}]}>{label}</Text>
      </TouchableOpacity>;
      return <Sheet visible title={live.exerciseName} onClose={()=>setSheet(null)}>
        <View style={[S.between,{paddingVertical:8}]}>
          <Text style={S.settingLabel}>{guided ? 'Recupero tra i round' : 'Recupero tra le serie'}</Text>
          <TouchableOpacity disabled={lockRest} onPress={()=>setRestTo(rest - 15)} accessibilityLabel="Recupero meno 15 secondi" style={S.metricStep}><Text style={S.metricStepText}>−</Text></TouchableOpacity>
          <Text style={[S.itemTitle,{minWidth:52,textAlign:'center'}]}>{rest}s</Text>
          <TouchableOpacity disabled={lockRest} onPress={()=>setRestTo(rest + 15)} accessibilityLabel="Recupero più 15 secondi" style={S.metricStep}><Text style={S.metricStepText}>+</Text></TouchableOpacity>
        </View>
        {!guided && !live.wod && item('time-outline', 'Copia i valori dell’ultima volta', copyLastSession)}
        {!guided && item('timer-outline', `Avvia il recupero adesso (${rest}s)`, ()=>startTimer(rest), !rest)}
        {mode === 'weight_reps' && !live.wod && item('flame-outline', 'Aggiungi serie di riscaldamento', addWarmups)}
        {item('arrow-up', 'Sposta prima', ()=>moveLive(-1), currentIndex === 0)}
        {item('arrow-down', 'Sposta dopo', ()=>moveLive(1), currentIndex >= n - 1)}
        {item('trash-outline', 'Rimuovi da questo allenamento', removeLive, false, true)}
      </Sheet>;
    }
    if (sheet.type === 'finish') {
      const incomplete = stats.doneEx < stats.totalEx;
      const save = () => settings.confirmFinish
        ? Alert.alert(editingWorkoutId ? 'Aggiornare allenamento?' : 'Salvare allenamento?', 'La sessione viene chiusa e registrata nello storico.', [{text:'Annulla', style:'cancel'}, {text:'Salva', onPress:finishWorkout}])
        : finishWorkout();
      return <Sheet visible title={editingWorkoutId ? 'Riepilogo modifica' : 'Riepilogo allenamento'} onClose={()=>setSheet(null)}
        footer={<View style={S.rowNoWrap}><Btn flex variant="secondary" voice="continua" text="Continua" onPress={()=>setSheet(null)} /><Btn flex voice="salva" icon="checkmark" text={editingWorkoutId ? 'Aggiorna' : 'Salva'} onPress={save} /></View>}>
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
    if (sheet.type === 'check') return <CheckSheet ctx={ctx} />;
    if (sheet.type === 'exercise') {
      const b = sheet.block; const r = recordFor(b, records); const mode = txt(b?.tracking?.mode || r?.trackingMode, 'weight_reps');
      const hist = exerciseHistory(b);
      return <Sheet visible title={b.exerciseName} onClose={()=>setSheet(null)}>
        <ExerciseImage block={b} big />
        <Text style={S.muted}>{b.equipmentName || 'Corpo libero'} · {b.sets}×{goalText(b)} · rec. {b.restSeconds}s · {trackingLabel(b)}</Text>
        <MuscleChips muscles={b.targetMuscles} />
        {!!toArray(b.secondaryMuscles).length && <Text style={S.tiny}>Secondari: {toArray(b.secondaryMuscles).join(', ')}</Text>}
        <HowTo block={b} />
        <TechSheet block={b} stripUrls={stripUrls} />
        <VideoButtons block={b} />
        {r && <><Text style={S.sectionSub}>Record</Text>
          <View style={S.kpis}>
            {mode==='weight_reps' ? <><Kpi label="miglior peso" value={`${r.bestWeight}`} /><Kpi label="1RM stimato" value={r.estimated1RM} /><Kpi label="prossimo" value={r.nextSuggestedWeight || '-'} accent /></>
              : <><Kpi label="migliore" value={mode==='duration' ? fmt(r.bestDurationSec) : mode==='distance_time' ? `${r.bestDistanceKm} km` : mode==='reps' ? r.bestReps : r.bestRounds} /><Kpi label="sessioni" value={r.sessions} /></>}
          </View></>}
        <Text style={S.sectionSub}>Andamento</Text>
        <ExerciseTrend key={memoryKey(b)} entries={hist} />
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
    if (sheet.type === 'profiles') {
      return <Sheet visible title="Profili" onClose={()=>setSheet(null)}>
        <Text style={S.muted}>Ogni profilo ha storico, schede, record, impostazioni, colori e backup separati.</Text>
        {profiles.list.map(p=><View key={p.id} style={[S.listItem,{marginTop:8}, p.id === profiles.active && S.listActive]}>
          <View style={S.between}>
            <TouchableOpacity style={{flex:1}} onPress={()=>switchProfile(p.id)}>
              <Text style={S.itemTitle}>{p.name}{p.id === profiles.active ? ' · attivo' : ''}</Text>
              <Text style={S.tiny}>{p.id === 'default' ? 'Profilo principale' : 'Tocca per usarlo'}</Text>
            </TouchableOpacity>
            {p.id !== 'default' && <TouchableOpacity onPress={()=>deleteProfile(p.id)} hitSlop={8}><Icon name="trash-outline" color={C.danger} /></TouchableOpacity>}
          </View>
          {p.id === profiles.active && <Field label="Nome" value={p.name} onChange={(v:string)=>renameProfile(p.id, v)} />}
        </View>)}
        <Field label="Nuovo profilo" value={profileDraft} onChange={setProfileDraft} placeholder="es. Giulia" />
        <View style={S.row}><Btn flex icon="person-add-outline" text="Crea e passa al nuovo profilo" onPress={addProfile} /></View>
      </Sheet>;
    }
    if (sheet.type === 'gym') {
      // Checklist degli attrezzi presenti: base (presenti di default) + macchine di marca del catalogo (da spuntare)
      const q = txt(sheet.q); const brand = txt(sheet.brand); const open = sheet.open || {};
      const setG = (patch:any) => setSettings((x:any)=>({...x, gymEquipment:{...(x.gymEquipment || {}), ...patch}}));
      const items = searchCatalog(q, brand);
      const filtering = !!q || !!brand;
      const nBrand = selectedCount(gym); const nBase = GYM_ITEMS.filter(i=>isOn(i, gym)).length;
      const footer = sheet.create ? <View>
        <Text style={[S.tiny,{marginBottom:8}]}>{nBrand ? `${nBrand} macchine di marca + ${nBase} attrezzi base` : `Nessuna macchina di marca spuntata: ChatGPT userà macchine generiche e i ${nBase} attrezzi base.`}</Text>
        <Btn icon="paper-plane-outline" text="Crea richiesta scheda per ChatGPT" onPress={()=>{ setSheet(null); exportRequest(); }} />
      </View> : null;
      return <Sheet visible title={sheet.create ? 'Nuova scheda con AI · attrezzi' : 'Attrezzi della mia palestra'} onClose={()=>setSheet(null)} footer={footer}>
        <Text style={S.muted}>Spunta cosa c’è nella tua palestra. La richiesta a ChatGPT contiene solo questi attrezzi (anche per le alternative) e in allenamento le alternative con attrezzi assenti vengono nascoste.</Text>
        {sheet.create && <Text style={[S.tiny,{marginTop:6}]}>Profilo, obiettivo e giorni si compilano in Altro → Profilo per ChatGPT Coach.</Text>}
        <Text style={[S.body,{marginTop:8}]}><Text style={S.accentText}>{nBrand}</Text> macchine di marca · <Text style={S.accentText}>{nBase}</Text> attrezzi base</Text>
        <TextInput style={[S.input,{marginTop:8}]} value={q} placeholder="Cerca: leg press, Panatta, lat, vogatore…" placeholderTextColor={C.faint} onChangeText={(v:string)=>setSheet({...sheet, q:v})} />
        <ChipRow options={[{value:'', label:'Tutti i brand'}, ...CATALOG_BRAND_NAMES.map(b=>({value:b, label:`${b}${CATALOG.some(i=>i.brand===b && gym[i.key]===true) ? ' ✓' : ''}`}))]} value={brand} onChange={(v:string)=>setSheet({...sheet, brand:v})} />
        {!filtering && <>
          <Text style={[S.sectionSub,{marginTop:12}]}>Macchine di marca</Text>
          <Text style={S.tiny}>Tocca una categoria per aprirla, oppure scegli un brand o cerca.</Text>
        </>}
        {CATALOG_CATEGORIES.map(cat=>{ const list = items.filter(i=>i.category === cat); if (!list.length) return null;
          const sel = list.filter(i=>gym[i.key] === true).length; const expanded = filtering || open[cat];
          return <View key={cat} style={[S.listItem,{marginTop:8}]}>
            <TouchableOpacity onPress={()=>setSheet({...sheet, open:{...open, [cat]:!open[cat]}})} style={S.between} disabled={filtering}>
              <Text style={[S.itemTitle,{flex:1}]}>{cat}</Text>
              <Text style={[S.muted,{marginRight:6}, sel>0 && {color:C.accent}]}>{sel}/{list.length}</Text>
              {!filtering && <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={C.muted} />}
            </TouchableOpacity>
            {expanded && <>
              <View style={[S.row,{marginTop:4}]}>
                <TouchableOpacity onPress={()=>setG(Object.fromEntries(list.map(i=>[i.key, true])))}><Text style={S.linkText}>Spunta tutte</Text></TouchableOpacity>
                <TouchableOpacity onPress={()=>setG(Object.fromEntries(list.map(i=>[i.key, false])))}><Text style={S.linkText}>Nessuna</Text></TouchableOpacity>
              </View>
              {list.map(i=>{ const on = gym[i.key] === true;
                return <TouchableOpacity key={i.key} onPress={()=>setG({[i.key]:!on})} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8,borderTopWidth:1,borderTopColor:C.border}}>
                  <Icon name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? C.accent : C.muted} />
                  <View style={{flex:1}}>
                    <Text style={[S.body, on && {fontWeight:'800'}]}>{i.model}</Text>
                    <Text style={S.tiny}>{i.brand} · {i.line}</Text>
                  </View>
                </TouchableOpacity>; })}
            </>}
          </View>; })}
        {!items.length && <Text style={[S.muted,{marginTop:10}]}>Nessuna macchina trovata. Se manca, scrivila in Altro → Profilo per ChatGPT Coach → Attrezzi disponibili.</Text>}
        {!filtering && <>
          <Text style={[S.sectionSub,{marginTop:18}]}>Attrezzi base</Text>
          {GYM_GROUPS.map(g=><View key={g}>
            <Text style={S.tiny}>{g}</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:4,marginBottom:6}}>
              {GYM_ITEMS.filter(i=>i.group === g).map(i=>{ const on = isOn(i, gym);
                return <TouchableOpacity key={i.key} onPress={()=>setG({[i.key]:!on})} style={[S.chip,{marginRight:0}, on && S.chipActive]}>
                  <Icon name={on ? 'checkmark' : 'close'} size={13} color={on ? C.accentInk : C.muted} /><Text style={[S.chipText, on && S.chipTextActive]}>{i.label}</Text>
                </TouchableOpacity>; })}
            </View>
          </View>)}
        </>}
      </Sheet>;
    }
    if (sheet.type === 'voice') {
      return <Sheet visible title="Comandi vocali" onClose={()=>setSheet(null)}>
        <View style={[S.warn,{marginTop:0,marginBottom:10,backgroundColor:C.voiceDim,borderColor:C.voice}]}><Icon name="mic" color={C.voice} /><Text style={[S.warnText,{color:C.voice}]}>Tutto quello che ha questo colore si comanda anche a voce. Sotto al pulsante c’è la frase, se è diversa dal testo.</Text></View>
        <Btn small variant={voice.listening ? 'secondary' : 'primary'} icon={voice.listening ? 'mic-off-outline' : 'mic-outline'} text={voice.listening ? 'Spegni il microfono' : 'Accendi il microfono'} onPress={voice.toggle} />
        <Text style={[S.tiny,{marginTop:8}]}>Stato: {voice.details()}</Text>
        {voiceLog.length > 1 && <View style={{marginTop:10}}>
          <Text style={S.sectionSub}>Ultime frasi sentite</Text>
          {voiceLog.slice(1).map((v:any)=><Text key={v.at} style={S.body}>{v.ok === true ? '✓' : v.ok === false ? '✗' : '–'} “{v.text}” <Text style={S.muted}>{v.outcome}</Text></Text>)}
        </View>}
        <Text style={[S.muted,{marginTop:10}]}>Con gli auricolari collegati l’ascolto parte da solo quando inizi un allenamento o una corsa ; nelle altre schermate tocca il microfono. Una volta acceso resta acceso finché non lo spegni tu. Fuori dall’allenamento, se esci dall’app si mette in attesa e riprende quando rientri. Frasi corte: le conversazioni vengono ignorate. Quando e come ascolta si sceglie in Altro → Impostazioni allenamento.</Text>
        {voiceHelp.map((g:any)=><View key={g.title} style={{marginTop:10}}>
          <Text style={S.sectionSub}>{g.title}</Text>
          {g.items.map((it:any)=><Text key={it[0]} style={S.body}>• <Text style={S.accentText}>“{it[0]}”</Text> {it[1]}</Text>)}
        </View>)}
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
  }) as any)(...args);
}
