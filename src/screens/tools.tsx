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
  workoutVolume, flattenBlocksAll, DATA_VERSION, BUNDLE_SCHEMAS, fillFromHints, hintKey, nextWorkoutFor, stripUrls, supersetStep, weeklyReport, programProgress, workoutsOfProgram, wodLabel, wodClock
} from '../logic';
import * as Store from '../storage';
import { cancelRestEnd, scheduleRestEnd } from '../notify';
import { say, setVoiceEnabled, setVoiceRate, spokenSet } from '../voice';
import { GYM_GROUPS, GYM_ITEMS, gymSummary, isAvailable, isOn, CATALOG, CATALOG_BRAND_NAMES, CATALOG_CATEGORIES, searchCatalog, selectedCount } from '../gym';
import { prefetchAll, setImageCacheEnabled } from '../imagecache';
import { catalogImageFor } from '../equipment';
import { demoFrames } from '../demos';
import { ACCENTS, BACKGROUNDS, C, S, TEXT_SIZES, applyTheme, isValidHex } from '../theme';
import {
  BarList, Btn, Card, Chip, ChipRow, Collapsible, ColumnChart, Empty, HowTo, ExerciseCard, SetTable, TechSheet, VideoButtons, ExerciseImage, Field, Icon, Kpi, MuscleChips, RestBar,
  DateField, Section, Segmented, SettingToggle, Sheet, TabBar, Warn, needsAlternatives
} from '../components';


type Tab = 'home' | 'schede' | 'live' | 'progress' | 'tools';
const SET_TYPES = ['work','warmup','drop','failure'];
const SET_TYPE_LABEL:any = {work:'Lavoro', warmup:'Risc.', drop:'Drop', failure:'Cedim.'};
const clone = (x:any) => JSON.parse(JSON.stringify(x));

export function renderTools(ctx:any, ...args:any[]):any {
  const {openTool, setOpenTool, exportHistoryForAI, activeProfile, backupDirectoryUri, barWeight, connectFolder, customHex, downloadImages, exportFullBackup, exportHistory, exportRequest, externalBackup, gym, importFile, lastExternalBackupAt, openSnapshots, prefetch, profiles, request, resetAll, restoreFromFolder, saveStatus, setBarWeight, setCustomHex, setReq, setSettings, setSheet, setWorkWeight, settings, share, workWeight, env} = ctx;
  return ((function renderTools() {
    // il colore principale è separato per ambiente: si modifica quello dell'ambiente attivo
    const accentKey = env === 'crossfit' ? 'themeAccentCrossfit' : env === 'corsa' ? 'themeAccentCorsa' : 'themeAccent';
    const setTheme = (patch:any) => setSettings((x:any)=>{ const p = {...patch}; if ('themeAccent' in p && accentKey !== 'themeAccent') { p[accentKey] = p.themeAccent; delete p.themeAccent; } return {...x, ...p}; });
    const curAccent = env === 'crossfit' ? (settings.themeAccentCrossfit || 'arancio') : env === 'corsa' ? (settings.themeAccentCorsa || 'blu') : settings.themeAccent;
    return <View>
      <Section title="Dati e backup" icon="shield-checkmark-outline" sub={saveStatus.error ? 'Ultimo salvataggio fallito: apri e controlla' : backupDirectoryUri ? `Backup automatico attivo${lastExternalBackupAt ? ` · ${new Date(lastExternalBackupAt).toLocaleDateString('it-IT')}` : ''}` : 'Backup esterno non attivo: collega una cartella'} alert={!!saveStatus.error || !backupDirectoryUri} open={openTool === 'dati'} onToggle={()=>setOpenTool(openTool === 'dati' ? '' : 'dati')}>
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
          <Btn flex variant="secondary" icon="sparkles-outline" text="Storico per AI" onPress={()=>exportHistoryForAI(12)} />
        </View>
        <View style={S.row}>
          <Btn flex variant="secondary" icon="share-outline" text="Storico" onPress={exportHistory} />
          <Btn flex variant="secondary" icon="time-outline" text="Snapshot" onPress={openSnapshots} />
        </View>
        <View style={S.row}>
          <Btn flex variant="danger" icon="refresh" text="Reset completo" onPress={()=>Alert.alert('Reset completo?', 'Cancella i dati dell’app. Prima salvo uno snapshot interno; il backup esterno non viene toccato.', [{text:'Annulla', style:'cancel'}, {text:'Reset', style:'destructive', onPress:resetAll}])} />
        </View>
      </Section>
      <Section title="Impostazioni allenamento" icon="timer-outline" sub={'Timer, voce, notifiche, obiettivo settimanale'} open={openTool === 'allenamento'} onToggle={()=>setOpenTool(openTool === 'allenamento' ? '' : 'allenamento')}>
        <SettingToggle label="Timer automatico dopo ogni serie" value={settings.autoRest} onPress={()=>setSettings({...settings, autoRest:!settings.autoRest})} />
        <SettingToggle label="Notifica a fine recupero (anche a schermo bloccato)" value={settings.timerNotification} onPress={()=>setSettings({...settings, timerNotification:!settings.timerNotification})} />
        <SettingToggle label="Vibrazione a fine recupero" value={settings.timerHaptics} onPress={()=>setSettings({...settings, timerHaptics:!settings.timerHaptics})} />
        <SettingToggle label="Schermo sempre acceso durante l’allenamento" value={settings.keepAwake} onPress={()=>setSettings({...settings, keepAwake:!settings.keepAwake})} />
        <SettingToggle label="Indicazioni vocali (fine recupero, prossima serie, cambio esercizio)" value={settings.voice !== false} onPress={()=>{ const v = settings.voice === false; setSettings({...settings, voice:v}); if (v) { setVoiceEnabled(true); say('Indicazioni vocali attive'); } }} />
        {settings.voice !== false && <>
          <Text style={S.label}>Velocità della voce</Text>
          <ChipRow options={[{value:0.85, label:'Lenta'}, {value:1, label:'Normale'}, {value:1.2, label:'Veloce'}]} value={settings.voiceRate || 1} onChange={(v:number)=>{ setSettings({...settings, voiceRate:v}); setVoiceRate(v); say('Prova velocità voce'); }} />
          <SettingToggle label="Conto alla rovescia 3-2-1 a fine recupero" value={settings.restCountdown !== false} onPress={()=>setSettings({...settings, restCountdown:settings.restCountdown === false})} />
          <SettingToggle label="Avviso a metà recupero (recuperi da 60 s in su)" value={!!settings.restHalfway} onPress={()=>setSettings({...settings, restHalfway:!settings.restHalfway})} />
        </>}
        <Text style={S.label}>Comandi vocali: quando ascolta in allenamento e in corsa</Text>
        <ChipRow options={[{value:'auricolari', label:'Con gli auricolari'}, {value:'sempre', label:'Sempre'}, {value:'mai', label:'Solo se tocco il microfono'}]} value={settings.voiceListen || 'auricolari'} onChange={(v:string)=>setSettings({...settings, voiceListen:v})} />
        <Text style={S.label}>Microfono</Text>
        <ChipRow options={[{value:'auricolari', label:'Degli auricolari'}, {value:'telefono', label:'Del telefono'}]} value={settings.voiceMic || 'auricolari'} onChange={(v:string)=>setSettings({...settings, voiceMic:v})} />
        <SettingToggle label="Tasto degli auricolari: accende e spegne il microfono" value={!!settings.headsetButton} onPress={()=>setSettings({...settings, headsetButton:!settings.headsetButton})} />
        {!!settings.headsetButton && <Text style={S.muted}>Vale durante allenamenti e corse. Il tocco del play/pausa accende o spegne il microfono, quindi non ferma più la musica. Se con il microfono degli auricolari acceso il tocco non lo spegne, di’ “spegni microfono” oppure scegli qui sopra il microfono del telefono.</Text>}
        <Text style={S.tiny}>Mentre il microfono degli auricolari Bluetooth è acceso, la musica può sentirsi peggio o interrompersi: è un limite del Bluetooth. Se ti alleni con la musica scegli “Del telefono” e tienilo vicino.</Text>
        <Text style={S.label}>Conferma dei comandi</Text>
        <ChipRow options={[{value:'voce', label:'A voce'}, {value:'suono', label:'Solo un suono'}]} value={settings.voiceReply || 'voce'} onChange={(v:string)=>setSettings({...settings, voiceReply:v})} />
        <TouchableOpacity onPress={()=>setSheet({type:'voice'})}><Text style={S.linkText}>Elenco dei comandi vocali</Text></TouchableOpacity>
        <SettingToggle label="Corsa: voce a ogni km (tempo e passo)" value={settings.runVoice !== false} onPress={()=>setSettings({...settings, runVoice:settings.runVoice === false})} />
        <Text style={S.tiny}>Il riconoscimento usa il servizio vocale di Google del telefono: senza rete può non funzionare.</Text>
        <SettingToggle label="Serie a tempo in automatico (dopo il recupero la serie parte da sola)" value={settings.autoTimed !== false} onPress={()=>setSettings({...settings, autoTimed:settings.autoTimed === false})} />
        <SettingToggle label="Superset guidati (passaggio automatico tra gli esercizi della coppia)" value={settings.supersetGuide !== false} onPress={()=>setSettings({...settings, supersetGuide:settings.supersetGuide === false})} />
   <SettingToggle label="Mostra colonna RPE nelle serie" value={settings.showRpe} onPress={()=>setSettings({...settings, showRpe:!settings.showRpe})} />
        <SettingToggle label="Conferma prima di salvare la sessione" value={settings.confirmFinish} onPress={()=>setSettings({...settings, confirmFinish:!settings.confirmFinish})} />
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} draft label="Allenamenti / settimana" numeric value={String(settings.weeklyGoal)} onChange={(v:string)=>setSettings({...settings, weeklyGoal:Math.max(1, num(v,3))})} />
          <Field style={{flex:1}} draft label="Recupero default (s)" numeric value={String(settings.defaultRestSeconds)} onChange={(v:string)=>setSettings({...settings, defaultRestSeconds:Math.max(0, num(v,90))})} />
        </View>
      </Section>
      <Section title="Aspetto" icon="color-palette-outline" sub={'Colori, sfondo, dimensione di testo e pulsanti'} open={openTool === 'aspetto'} onToggle={()=>setOpenTool(openTool === 'aspetto' ? '' : 'aspetto')}>
        <Text style={S.label}>Colore principale · ambiente {env === 'crossfit' ? 'CrossFit' : env === 'corsa' ? 'Corsa' : 'Palestra'}</Text>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:4}}>
          {ACCENTS.map(a=>{ const on = curAccent === a.key;
            return <TouchableOpacity key={a.key} onPress={()=>setTheme({themeAccent:a.key})} style={{alignItems:'center',width:56}}>
              <View style={{width:40,height:40,borderRadius:20,backgroundColor:a.accent,borderWidth:on ? 3 : 0,borderColor:C.text,alignItems:'center',justifyContent:'center'}}>
                {on && <Icon name="checkmark" size={20} color={a.key==='bianco' || a.key==='lime' || a.key==='oro' ? '#111' : '#fff'} />}
              </View>
              <Text style={[S.tiny,{marginTop:3}, on && {color:C.text}]}>{a.label}</Text>
            </TouchableOpacity>; })}
        </View>
        <View style={{flexDirection:'row',gap:8,alignItems:'flex-end'}}>
          <Field style={{flex:1}} label="Oppure un colore a scelta (es. #ff00aa)" value={customHex} onChange={setCustomHex} placeholder={isValidHex(curAccent) && !ACCENTS.some(a=>a.key===curAccent) ? curAccent : '#ff00aa'} />
          <Btn small text="Usa" onPress={()=>{ if (!isValidHex(customHex)) return Alert.alert('Colore non valido', 'Scrivi un colore esadecimale, ad esempio #ff00aa.'); setTheme({themeAccent:customHex.trim().startsWith('#') ? customHex.trim() : '#'+customHex.trim()}); setCustomHex(''); Keyboard.dismiss(); }} />
        </View>
        <Text style={[S.label,{marginTop:12}]}>Testo e pulsanti</Text>
        <ChipRow options={TEXT_SIZES.map(t=>({value:t.key, label:t.label}))} value={settings.textSize || 'normale'} onChange={(v:string)=>setTheme({textSize:v})} />
        <SettingToggle label="Foto grande dell’esercizio in allenamento (altrimenti miniatura: toccala per ingrandire)" value={!!settings.livePhotoBig} onPress={()=>setSettings({...settings, livePhotoBig:!settings.livePhotoBig})} />
        <Text style={[S.label,{marginTop:12}]}>Sfondo</Text>
        <View style={{flexDirection:'row',gap:8}}>
          {BACKGROUNDS.map(b=>{ const on = settings.themeBg === b.key;
            return <TouchableOpacity key={b.key} onPress={()=>setTheme({themeBg:b.key})} style={{flex:1,height:54,borderRadius:14,backgroundColor:b.surface,borderWidth:on ? 2 : 1,borderColor:on ? C.accent : b.borderStrong,alignItems:'center',justifyContent:'center'}}>
              <Text style={{color:'#f4f5f7',fontWeight:'800',fontSize:12}}>{b.label}</Text>
            </TouchableOpacity>; })}
        </View>
      </Section>
      <Section title="La mia palestra" icon="business-outline" sub={`${selectedCount(gym)} macchine di marca · ${GYM_ITEMS.filter(i=>isOn(i, gym)).length} attrezzi base`} open={openTool === 'palestra'} onToggle={()=>setOpenTool(openTool === 'palestra' ? '' : 'palestra')}>
        <Text style={S.muted}>Checklist degli attrezzi presenti: catalogo integrato con {CATALOG.length} macchine (Technogym, Panatta, Life Fitness, Hammer Strength, Matrix e altri) + attrezzi base. ChatGPT genera la scheda solo con quelli spuntati.</Text>
        <Text style={[S.body,{marginTop:6}]}><Text style={S.accentText}>{selectedCount(gym)}</Text> macchine di marca · <Text style={S.accentText}>{GYM_ITEMS.filter(i=>isOn(i, gym)).length}</Text> attrezzi base</Text>
        <View style={S.row}><Btn flex icon="checkbox-outline" text="Apri checklist attrezzi" onPress={()=>setSheet({type:'gym'})} /></View>
      </Section>
      <Section title="Profilo per ChatGPT Coach" icon="sparkles-outline" sub={'Dati e obiettivi per farti creare la scheda'} open={openTool === 'coach'} onToggle={()=>setOpenTool(openTool === 'coach' ? '' : 'coach')}>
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
        <Text style={[S.tiny,{marginTop:6}]}>Attrezzi dalla checklist: {selectedCount(gym)} macchine di marca + {GYM_ITEMS.filter(i=>isOn(i, gym)).length} attrezzi base.</Text>
        <View style={S.row}>
          <Btn flex variant="secondary" icon="checkbox-outline" text="Attrezzi" onPress={()=>setSheet({type:'gym', create:true})} />
          <Btn flex icon="paper-plane-outline" text="Esporta richiesta Coach" onPress={exportRequest} />
        </View>
      </Section>
      <Section title="Immagini senza internet" icon="cloud-download-outline" sub={settings.offlineImages !== false ? 'Salvate sul telefono' : 'Disattivate'} open={openTool === 'immagini'} onToggle={()=>setOpenTool(openTool === 'immagini' ? '' : 'immagini')}>
        <Text style={S.muted}>Foto delle macchine e dimostrazioni vengono salvate sul telefono, così in palestra si vedono anche senza rete. Lo fa da solo quando importi una scheda.</Text>
        {prefetch && <Text style={[S.body,{marginTop:6}]}>Scarico {prefetch.done}/{prefetch.total}…</Text>}
        <SettingToggle label="Salva le immagini sul telefono" value={settings.offlineImages !== false} onPress={()=>setSettings({...settings, offlineImages:settings.offlineImages === false})} />
        <View style={S.row}><Btn flex variant="secondary" icon="download-outline" text="Scarica ora tutte le immagini" disabled={!!prefetch} onPress={()=>downloadImages(false)} /></View>
      </Section>
      <Section title="Calcolatori" icon="calculator-outline" sub={'Riscaldamento, dischi per lato, 1RM'} open={openTool === 'calcolatori'} onToggle={()=>setOpenTool(openTool === 'calcolatori' ? '' : 'calcolatori')}>
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} label="Peso lavoro / totale kg" numeric value={workWeight} onChange={setWorkWeight} />
          <Field style={{flex:1}} label="Bilanciere kg" numeric value={barWeight} onChange={setBarWeight} />
        </View>
        <View style={{flexDirection:'row',gap:12,marginTop:10}}>
          <View style={{flex:1}}><Text style={S.label}>Riscaldamento</Text>{warmupList(workWeight).map((x,i)=><Text key={i} style={S.body}>• {x}</Text>)}</View>
          <View style={{flex:1}}><Text style={S.label}>Dischi per lato</Text>{plateList(workWeight, barWeight).map((x,i)=><Text key={i} style={S.body}>• {x}</Text>)}</View>
        </View>
        <Text style={[S.tiny,{marginTop:8}]}>1RM stimato con 5 rip.: {estimate1RM(workWeight, 5)} kg (formula Epley)</Text>
      </Section>
      <Section title="Profili" icon="person-outline" sub={`In uso: ${activeProfile?.name}`} open={openTool === 'profilo'} onToggle={()=>setOpenTool(openTool === 'profilo' ? '' : 'profilo')}>
        <Text style={S.body}>Stai usando il profilo <Text style={S.accentText}>{activeProfile?.name}</Text>{profiles.list.length > 1 ? ` (${profiles.list.length} profili su questo telefono)` : ''}. Tocca il logo in alto per cambiare persona.</Text>
        <View style={S.row}><Btn flex variant="secondary" icon="people-outline" text="Cambia o aggiungi profilo" onPress={()=>setSheet({type:'profiles'})} /></View>
      </Section>
      <Text style={[S.tiny,{textAlign:'center',marginVertical:10}]}>Gym Coach Marco {VERSION} · dati v{DATA_VERSION}</Text>
    </View>;
  }) as any)(...args);
}
