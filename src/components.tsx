import React, { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, S } from './theme';
import { addDays, dateFromKey, fmt, formatDate, isPastDateKey, localDateKey, parseDurationInput, goalText, toArray, todayKey, trackingLabel, txt, wodClock, wodLabel } from './logic';
import { roundTimes, schemeReps } from './wod';
import { say } from './voice';
import { Vibration } from 'react-native';
import { EXERCISE_TYPES, TRACKING_MODES } from './data';
import { catalogImageFor } from './equipment';
import { demoFrames, videoSearchUrl } from './demos';
import { frameFor, patternFor, PATTERNS } from './figure';
import { useCachedUri } from './imagecache';
import { circuitPlan, circuitSteps, circuitView, circuitSync, nextWorkStep, circuitStationIssue, stationGuide } from './circuit';
import Svg, { Circle, Line, Rect, Polyline } from 'react-native-svg';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({name, size=18, color=C.text}:{name:IconName,size?:number,color?:string}) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Card({title, right, children, style}:any) {
  return <View style={[S.card, style]}>
    {(title || right) && <View style={S.cardHead}>{!!title && <Text style={S.cardTitle}>{title}</Text>}{right}</View>}
    {children}
  </View>;
}

/** Microfono e ultima frase sentita, per tutte le schermate e le finestre (valore dato da App). */
export const VoiceCtx = React.createContext<any>(null);

/** Microfono sempre a portata di mano: barra in alto, finestre, recupero. */
export function MicButton({size=40}:any) {
  const v = React.useContext(VoiceCtx); if (!v) return null; const on = v.voice.listening;
  return <TouchableOpacity onPress={v.voice.toggle} hitSlop={8} accessibilityRole="button" accessibilityState={{selected:on}} accessibilityLabel={on ? 'Spegni il microfono' : 'Parla: comandi vocali'}
    style={{width:size,height:size,borderRadius:size/2,alignItems:'center',justifyContent:'center',borderWidth:1.5,borderColor:C.voice,backgroundColor:on ? C.voice : C.voiceDim}}>
    <Icon name={on ? 'mic' : 'mic-outline'} size={Math.round(size * 0.5)} color={on ? C.voiceInk : C.voice} />
  </TouchableOpacity>;
}

/** voice: frase che preme questo pulsante. Gli dà il colore dei comandi vocali e, se diversa dal testo, la scrive sotto. */
export function Btn({text, icon, onPress, variant='primary', small, flex, disabled, style, voice}:any) {
  if (voice) {
    const full = variant === 'primary'; const color = full ? C.voiceInk : C.voice; const hint = txt(text).toLowerCase() !== voice;
    return <TouchableOpacity disabled={disabled} onPress={onPress} activeOpacity={0.75} accessibilityRole="button" accessibilityLabel={text || voice} accessibilityHint={`A voce: ${voice}`}
      style={[S.btn, {backgroundColor:full ? C.voice : C.voiceDim, borderWidth:1.5, borderColor:C.voice}, small && S.btnSmall, flex && {flex:1}, disabled && S.btnDisabled, style]}>
      {!!icon && <Icon name={icon} size={small ? 15 : 18} color={color} />}
      {(!!text || hint) && <View style={{flexShrink:1,alignItems:'center'}}>
        {!!text && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[S.btnText, {color}, small && {fontSize:12}]}>{text}</Text>}
        {hint && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{fontSize:10,fontWeight:'700',color,opacity:0.85}}>“{voice}”</Text>}
      </View>}
    </TouchableOpacity>;
  }
  const v = variant === 'secondary' ? S.btnSecondary : variant === 'danger' ? S.btnDanger : variant === 'ghost' ? S.btnGhost : null;
  const tc = variant === 'primary' ? C.accentInk : variant === 'danger' ? '#fecaca' : C.text;
  return <TouchableOpacity disabled={disabled} onPress={onPress} activeOpacity={0.75}
    style={[S.btn, v, small && S.btnSmall, flex && {flex:1}, disabled && S.btnDisabled, style]}>
    {!!icon && <Icon name={icon} size={small ? 15 : 18} color={tc} />}
    {!!text && <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[S.btnText, {color:tc}, small && {fontSize:12}]}>{text}</Text>}
  </TouchableOpacity>;
}

export function Chip({label, active, onPress, icon, danger}:any) {
  return <TouchableOpacity onPress={onPress} style={[S.chip, active && S.chipActive, danger && {backgroundColor:C.dangerBg,borderColor:C.dangerBorder}]}>
    {!!icon && <Icon name={icon} size={14} color={active ? C.accentInk : danger ? '#fecaca' : C.textSoft} />}
    <Text style={[S.chipText, active && S.chipTextActive, danger && {color:'#fecaca'}]}>{label}</Text>
  </TouchableOpacity>;
}

export function ChipRow({options, value, onChange, style}:any) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[{marginTop:6}, style]} keyboardShouldPersistTaps="handled">
    {options.map((o:any)=>{
      const val = typeof o === 'string' ? o : o.value; const lab = typeof o === 'string' ? o : o.label;
      return <Chip key={val} label={lab} active={value===val} onPress={()=>onChange(val)} />;
    })}
  </ScrollView>;
}

export function Kpi({label, value, accent}:any) {
  return <View style={S.kpi}><Text style={[S.kpiValue, accent && {color:C.accent}]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text><Text style={S.kpiLabel}>{label}</Text></View>;
}

export function Warn({text, icon='alert-circle'}:any) {
  return <View style={S.warn}><Icon name={icon} size={16} color={C.warnText} /><Text style={S.warnText}>{text}</Text></View>;
}

/** Stato del microfono e ultima frase sentita, con l'esito: verde capita, rosso non capita. */
export function VoiceBanner({voice, last, onPress}:any) {
  const mic = voice.usingHeadset ? `dagli auricolari${voice.headset.name ? ` · ${voice.headset.name}` : ''}` : 'dal microfono del telefono';
  const state = voice.status === 'on' ? `Ti ascolto ${mic}` : voice.status === 'starting' ? 'Accendo il microfono…' : voice.status === 'retry' ? 'Microfono interrotto, riprovo da solo…' : 'Microfono spento';
  const color = voice.status === 'on' ? C.voice : voice.status === 'off' ? C.faint : C.warnText;
  const outcome = last ? (last.ok === true ? C.accent : last.ok === false ? C.danger : C.faint) : C.faint;
  return <TouchableOpacity onPress={onPress} accessibilityLabel="Stato del microfono e comandi vocali" style={[S.warn,{backgroundColor:voice.status === 'on' ? C.voiceDim : C.surface,borderColor:color,marginTop:0}]}>
    <Icon name={voice.status === 'off' ? 'mic-off' : 'mic'} size={18} color={color} />
    <View style={{flex:1}}>
      <Text style={[S.warnText,{color:C.text,flex:0}]}>{state} · <Text style={S.accentText}>comandi ›</Text></Text>
      {voice.partial ? <Text style={[S.itemTitle,{marginTop:4}]}>“{voice.partial}…”</Text>
        : last ? <View style={{flexDirection:'row',alignItems:'flex-start',gap:6,marginTop:4}}>
          <Icon name={last.ok === true ? 'checkmark-circle' : last.ok === false ? 'close-circle' : 'remove-circle-outline'} size={18} color={outcome} />
          <Text style={[S.body,{flex:1}]}>“{last.text}” <Text style={{color:outcome}}>{last.outcome}</Text></Text>
        </View> : null}
    </View>
  </TouchableOpacity>;
}

/** Riga del microfono fuori dalla schermata Allenati: solo mentre ascolta o per qualche secondo dopo un comando. */
export function VoiceStrip({onPress, style}:any) {
  const v = React.useContext(VoiceCtx); if (!v || !(v.voice.listening || v.fresh)) return null;
  return <View style={style}><VoiceBanner voice={v.voice} last={v.last} onPress={onPress || (()=>null)} /></View>;
}

export function Empty({icon='sparkles-outline', text}:any) {
  return <View style={{alignItems:'center',paddingVertical:18,gap:8}}><Icon name={icon} size={30} color={C.faint} /><Text style={[S.muted,{textAlign:'center'}]}>{text}</Text></View>;
}

/** Sezione richiudibile: titolo, riga di stato e contenuto solo quando serve. */
export function Section({title, sub, icon, open, onToggle, children, alert}:any) {
  return <View style={[S.card, {paddingVertical:4}]}>
    <TouchableOpacity onPress={onToggle} accessibilityRole="button" accessibilityState={{expanded:!!open}} accessibilityLabel={title} style={{flexDirection:'row',alignItems:'center',gap:12,minHeight:60}}>
      {!!icon && <Icon name={icon} size={22} color={alert ? C.warnText : C.accent} />}
      <View style={{flex:1}}>
        <Text style={S.cardTitle}>{title}</Text>
        {!!sub && <Text style={[S.tiny, alert && {color:C.warnText}]} numberOfLines={2}>{sub}</Text>}
      </View>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.muted} size={20} />
    </TouchableOpacity>
    {open && <View style={{paddingBottom:12}}>{children}</View>}
  </View>;
}

/** Voci affiancate a larghezza uguale (ambiente, sezioni di Progressi). */
export function Segmented({options, value, onChange, style}:any) {
  return <View style={[{flexDirection:'row',gap:4,backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:14,padding:4,marginBottom:12}, style]}>
    {options.map((o:any)=>{ const on = o.value === value; return <TouchableOpacity key={o.value} onPress={()=>onChange(o.value)} accessibilityRole="tab" accessibilityState={{selected:on}}
      style={{flex:1,minHeight:42,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:on ? C.accent : 'transparent'}}>
      <Text numberOfLines={1} style={{fontSize:13,fontWeight:'900',color:on ? C.accentInk : C.textSoft}}>{o.label}</Text>
    </TouchableOpacity>; })}
  </View>;
}

/** Etichetta a sinistra, − valore + a destra. */
export function NumStep({label, text, onMinus, onPlus, onClear}:any) {
  return <View style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:8,minHeight:46}}>
    <Text style={[S.body,{flex:1}]}>{label}</Text>
    {!!onClear && <TouchableOpacity onPress={onClear} hitSlop={8} accessibilityLabel={`Togli ${label}`}><Icon name="close-circle" size={20} color={C.muted} /></TouchableOpacity>}
    <TouchableOpacity onPress={onMinus} accessibilityLabel={`Meno ${label}`} style={S.metricStep}><Text style={S.metricStepText}>−</Text></TouchableOpacity>
    <Text style={[S.itemTitle,{minWidth:84,textAlign:'center'}]} numberOfLines={1}>{text}</Text>
    <TouchableOpacity onPress={onPlus} accessibilityLabel={`Più ${label}`} style={S.metricStep}><Text style={S.metricStepText}>+</Text></TouchableOpacity>
  </View>;
}

/** Data con frecce: niente AAAA-MM-GG da scrivere. Non va oltre oggi. */
export function DateField({label, value, onChange, style}:any) {
  const key = isPastDateKey(value) ? value : todayKey(); const isToday = key === todayKey();
  const move = (d:number) => { const k = localDateKey(addDays(dateFromKey(key), d)); onChange(k > todayKey() ? todayKey() : k); };
  const arrow = (icon:any, d:number, off:boolean, a11y:string) => <TouchableOpacity disabled={off} onPress={()=>move(d)} accessibilityLabel={a11y} style={[S.metricStep, off && {opacity:0.35}]}><Icon name={icon} size={20} /></TouchableOpacity>;
  return <View style={[{marginTop:8}, style]}>
    {!!label && <Text style={S.label}>{label}</Text>}
    <View style={{flexDirection:'row',alignItems:'center',gap:6}}>
      {arrow('play-back', -7, false, 'Una settimana prima')}{arrow('chevron-back', -1, false, 'Un giorno prima')}
      <Text style={[S.itemTitle,{flex:1,textAlign:'center'}]} numberOfLines={1}>{isToday ? 'Oggi' : formatDate(dateFromKey(key))}</Text>
      {arrow('chevron-forward', 1, isToday, 'Un giorno dopo')}{arrow('play-forward', 7, isToday, 'Una settimana dopo')}
    </View>
  </View>;
}

/** Campo testo. Con `numeric` usa tastiera numerica e seleziona tutto al tocco (niente valori da cancellare a mano). */
/** Con `draft` il testo resta quello digitato finché il campo è attivo: serve quando il valore viene ripulito a ogni tasto (numeri con minimo, elenchi con virgole). */
export function Field({label, value, onChange, multi, numeric, placeholder, style, draft}:any) {
  const [typed, setTyped] = useState<string|null>(null);
  const change = (v:string) => { if (draft) { setTyped(v); if (!v.trim()) return; } onChange(v); };
  return <View style={[{marginTop:8}, style]}>
    {!!label && <Text style={S.label}>{label}</Text>}
    <TextInput style={[S.input, multi && S.multi]} value={draft && typed !== null ? typed : txt(value)} onChangeText={change} onBlur={draft ? ()=>{ if (typed !== null && !typed.trim() && !numeric) onChange(''); setTyped(null); } : undefined} multiline={!!multi}
      keyboardType={numeric ? 'decimal-pad' : 'default'} selectTextOnFocus={!!numeric}
      placeholder={placeholder} placeholderTextColor={C.faint} />
  </View>;
}

export function SettingToggle({label, value, onPress}:any) {
  return <TouchableOpacity onPress={onPress} style={S.settingRow}>
    <Text style={S.settingLabel}>{label}</Text>
    <View style={[S.toggle, value && S.toggleOn]}><View style={[S.toggleDot, value && S.toggleDotOn]} /></View>
  </TouchableOpacity>;
}

export function Sheet({visible, title, onClose, children, footer}:any) {
  return <Modal visible={!!visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={S.sheetBackdrop}>
        <Pressable style={{flex:1}} onPress={onClose} />
        <View style={S.sheet}>
          <View style={S.sheetHandle} />
          <View style={S.sheetHead}>
            <Text style={[S.cardTitle,{flex:1}]} numberOfLines={2}>{title}</Text>
            <MicButton size={36} />
            <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityLabel="Chiudi" accessibilityHint="A voce: chiudi"><Icon name="close" size={26} color={C.voice} /></TouchableOpacity>
          </View>
          <VoiceStrip style={{paddingHorizontal:16}} />
          <ScrollView contentContainerStyle={{padding:16,paddingBottom:24}} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          {footer && <View style={{padding:12,paddingBottom:28,borderTopWidth:1,borderTopColor:C.border}}>{footer}</View>}
        </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

// ---------- Input metriche serie ----------
function MetricBox({label, value, placeholder, onChange, onMinus, onPlus, onBlur}:any) {
  return <View style={S.metricBox}>
    <Text style={S.metricLabel}>{label}</Text>
    <View style={S.metricValueRow}>
      <TouchableOpacity onPress={onMinus} style={S.metricStep} hitSlop={4}><Text style={S.metricStepText}>−</Text></TouchableOpacity>
      <TextInput selectTextOnFocus keyboardType={label==='TEMPO' ? 'numbers-and-punctuation' : 'decimal-pad'} style={S.metricInput}
        value={txt(value)} placeholder={placeholder} placeholderTextColor={C.faint} onChangeText={onChange} onBlur={onBlur} />
      <TouchableOpacity onPress={onPlus} style={S.metricStep} hitSlop={4}><Text style={S.metricStepText}>+</Text></TouchableOpacity>
    </View>
  </View>;
}

export function SetMetricInputs({tracking, log, onUpdate, onAdjust}:any) {
  const mode = txt(tracking?.mode,'weight_reps');
  const durationProps = (step:number) => ({
    label:'TEMPO', value:log.durationSec, placeholder:'m:ss',
    onChange:(v:string)=>onUpdate('durationSec', v),
    onBlur:()=>{ const s = parseDurationInput(log.durationSec); onUpdate('durationSec', s ? fmt(s) : ''); },
    onMinus:()=>onUpdate('durationSec', fmt(Math.max(0, parseDurationInput(log.durationSec)-step))),
    onPlus:()=>onUpdate('durationSec', fmt(parseDurationInput(log.durationSec)+step))
  });
  return <View style={S.metricGrid}>
    {mode==='weight_reps' && <>
      <MetricBox label="KG" value={log.weightKg ?? log.kg} placeholder="kg" onChange={(v:string)=>onUpdate('weightKg',v)} onMinus={()=>onAdjust('weightKg',-2.5)} onPlus={()=>onAdjust('weightKg',2.5)} />
      <MetricBox label="RIP." value={log.reps ?? log.repsDone} placeholder="rip." onChange={(v:string)=>onUpdate('reps',v)} onMinus={()=>onAdjust('reps',-1)} onPlus={()=>onAdjust('reps',1)} />
    </>}
    {mode==='reps' && <MetricBox label="RIPETIZIONI" value={log.reps ?? log.repsDone} placeholder="rip." onChange={(v:string)=>onUpdate('reps',v)} onMinus={()=>onAdjust('reps',-1)} onPlus={()=>onAdjust('reps',1)} />}
    {mode==='duration' && <MetricBox {...durationProps(15)} />}
    {mode==='distance_time' && <>
      <MetricBox label="KM" value={log.distanceKm} placeholder="km" onChange={(v:string)=>onUpdate('distanceKm',v)} onMinus={()=>onAdjust('distanceKm',-0.1)} onPlus={()=>onAdjust('distanceKm',0.1)} />
      <MetricBox {...durationProps(30)} />
    </>}
    {mode==='rounds_time' && <>
      <MetricBox label="ROUND" value={log.rounds} placeholder="round" onChange={(v:string)=>onUpdate('rounds',v)} onMinus={()=>onAdjust('rounds',-1)} onPlus={()=>onAdjust('rounds',1)} />
      <MetricBox {...durationProps(30)} />
    </>}
  </View>;
}

// ---------- Esercizi ----------
export function ExerciseImage({block, big}:any) {
  // priorità: foto ufficiale indicata nella scheda → catalogo produttore → foto personale
  const uri = useCachedUri(block?.imageUrl || catalogImageFor(block) || demoFrames(block)[0] || block?.localImageUri);
  const [failed, setFailed] = useState(false);
  useEffect(()=>setFailed(false), [uri]);
  if (uri && !failed) return <Image source={{uri}} style={big ? S.bigImage : S.exImage} resizeMode="cover" onError={()=>setFailed(true)} />;
  if (big) return null;
  return <View style={[S.exPlaceholder,{overflow:'hidden'}]}><FigureStill block={block} /></View>;
}

export function MuscleChips({muscles}:any) {
  const list = toArray(muscles);
  if (!list.length) return null;
  return <View style={S.chips}>{list.map((m:string)=><Text key={m} style={S.muscleChip}>{m}</Text>)}</View>;
}

const MAIN_TYPES = ['strength','bodyweight','cardio'];
export function needsAlternatives(block:any) { return MAIN_TYPES.includes(txt(block?.type).toLowerCase()) && toArray(block?.alternatives).length < 3; }

/** Card esercizio della scheda con editor completo (anche alternative). */
export function ExerciseCard({block, index, edit, record, onPress, onUpdate, onDelete, onDuplicate, onMove, onGallery, onCamera, onCircuitUpdate, onCircuitAdd, onCircuitDelete, onAltUpdate, onAltAdd, onAltDelete}:any) {
  const alts = toArray(block.alternatives);
  return <View style={S.listItem}>
    <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={S.exRow}>
      <ExerciseImage block={block} />
      <View style={{flex:1}}>
        <Text style={S.itemTitle}>{index+1}. {block.exerciseName}</Text>
        <Text style={S.muted}>{block.equipmentName || 'Attrezzo non indicato'}</Text>
        <Text style={[S.muted,{color:C.textSoft}]}>{block.sets} × {goalText(block)}{txt(block.tracking?.mode,'weight_reps') === 'weight_reps' ? (parseFloat(txt(block.targetWeight)) ? ` · ${txt(block.targetWeight).replace(/\s*kg$/i,'')} kg` : '') : ` · ${trackingLabel(block)}`}{Number(block.restSeconds) ? ` · rec. ${block.restSeconds}s` : ''}</Text>
        {!!record?.lastWeight && <Text style={S.muted}>Ultimo {record.lastWeight} kg × {record.lastReps || '-'} · prossimo {record.nextSuggestedWeight || '-'} kg</Text>}
        <View style={[S.chips,{alignItems:'center'}]}>
          {!!block.supersetGroup && <Text style={[S.tag,{backgroundColor:C.violetBg,color:C.violet}]}>Superset {block.supersetGroup}</Text>}
          <Text style={[S.tag, needsAlternatives(block) && {backgroundColor:C.warnBg,color:C.warnText}]}>{alts.length} alternative{needsAlternatives(block) ? ' · min 3' : ''}</Text>
        </View>
      </View>
    </TouchableOpacity>
    {edit && <View style={S.editBox}>
      <Field label="Nome" value={block.exerciseName} onChange={(v:string)=>onUpdate(index,'exerciseName',v)} />
      <Field label="Attrezzo" value={block.equipmentName} onChange={(v:string)=>onUpdate(index,'equipmentName',v)} />
      <Text style={[S.label,{marginTop:10}]}>Tipo</Text>
      <ChipRow options={EXERCISE_TYPES} value={block.type} onChange={(v:string)=>onUpdate(index,'type',v)} />
      <Text style={[S.label,{marginTop:10}]}>Cosa registro</Text>
      <ChipRow options={TRACKING_MODES} value={block.tracking?.mode || 'weight_reps'} onChange={(v:string)=>onUpdate(index,'trackingMode',v)} />
      <View style={{flexDirection:'row',gap:8}}>
        <Field style={{flex:1}} draft label="Serie" numeric value={String(block.sets)} onChange={(v:string)=>onUpdate(index,'sets',v)} />
        <Field style={{flex:1}} label="Reps / durata" value={block.reps} onChange={(v:string)=>onUpdate(index,'reps',v)} placeholder="8-12" />
      </View>
      <View style={{flexDirection:'row',gap:8}}>
        <Field style={{flex:1}} label="Peso target" value={block.targetWeight} onChange={(v:string)=>onUpdate(index,'targetWeight',v)} />
        <Field style={{flex:1}} draft label="Recupero sec" numeric value={String(block.restSeconds)} onChange={(v:string)=>onUpdate(index,'restSeconds',v)} />
      </View>
      <Field draft label="Muscoli (separati da virgola)" value={toArray(block.targetMuscles).join(', ')} onChange={(v:string)=>onUpdate(index,'targetMuscles',v)} />
      <Field label="Istruzioni esecuzione" value={block.execution} onChange={(v:string)=>onUpdate(index,'execution',v)} multi />
      <Field label="Note" value={block.notes} onChange={(v:string)=>onUpdate(index,'notes',v)} multi />
      <View style={{flexDirection:'row',gap:8}}>
        <Field style={{flex:1}} label="Gruppo superset" value={block.supersetGroup} onChange={(v:string)=>onUpdate(index,'supersetGroup',v)} placeholder="es. A" />
        <Field style={{flex:1}} label="Brand / zona" value={block.brand} onChange={(v:string)=>onUpdate(index,'brand',v)} />
      </View>
      <Field label="URL immagine" value={block.imageUrl} onChange={(v:string)=>onUpdate(index,'imageUrl',v)} />

      <Text style={S.sectionSub}>Alternative ({alts.length}{alts.length < 3 ? ' — consigliate almeno 3' : ''})</Text>
      {alts.map((a:any, ai:number)=><View key={a.id || ai} style={S.altBox}>
        <Field label={`Alternativa ${ai+1}`} value={a.exerciseName} onChange={(v:string)=>onAltUpdate(index, ai, 'exerciseName', v)} />
        <Field label="Attrezzo" value={a.equipmentName} onChange={(v:string)=>onAltUpdate(index, ai, 'equipmentName', v)} />
        <View style={{flexDirection:'row',gap:8}}>
          <Field style={{flex:1}} draft label="Serie" numeric value={String(a.sets)} onChange={(v:string)=>onAltUpdate(index, ai, 'sets', v)} />
          <Field style={{flex:1}} label="Reps" value={a.reps} onChange={(v:string)=>onAltUpdate(index, ai, 'reps', v)} />
        </View>
        <ChipRow options={TRACKING_MODES} value={a.tracking?.mode || 'weight_reps'} onChange={(v:string)=>onAltUpdate(index, ai, 'trackingMode', v)} />
        <Field label="Quando usarla" value={a.reason} onChange={(v:string)=>onAltUpdate(index, ai, 'reason', v)} />
        <View style={S.row}><Btn small variant="danger" icon="trash-outline" text="Rimuovi" onPress={()=>onAltDelete(index, ai)} /></View>
      </View>)}
      <View style={S.row}><Btn small variant="secondary" icon="add" text="Aggiungi alternativa" onPress={()=>onAltAdd(index)} /></View>

      {(toArray(block.circuit).length > 0 || block.type === 'circuit') && <>
        <Text style={S.sectionSub}>Circuito</Text>
        {toArray(block.circuit).map((c:any, ci:number)=><View key={ci} style={[S.altBox,{flexDirection:'row',gap:8,alignItems:'flex-end'}]}>
          <Field style={{flex:2}} label="Esercizio" value={c.exerciseName} onChange={(v:string)=>onCircuitUpdate(index, ci, 'exerciseName', v)} />
          <Field style={{flex:1}} label="Reps/tempo" value={c.reps} onChange={(v:string)=>onCircuitUpdate(index, ci, 'reps', v)} />
          <Btn small variant="danger" icon="trash-outline" onPress={()=>onCircuitDelete(index, ci)} />
        </View>)}
        <View style={S.row}><Btn small variant="secondary" icon="add" text="Riga circuito" onPress={()=>onCircuitAdd(index)} /></View>
      </>}

      <Text style={S.sectionSub}>Azioni</Text>
      <View style={[S.row,{marginTop:0}]}>
        <Btn small variant="secondary" icon="arrow-up" onPress={()=>onMove(index,-1)} />
        <Btn small variant="secondary" icon="arrow-down" onPress={()=>onMove(index,1)} />
        <Btn small variant="secondary" icon="copy-outline" text="Duplica" onPress={()=>onDuplicate(index)} />
        <Btn small variant="secondary" icon="images-outline" text="Galleria" onPress={onGallery} />
        <Btn small variant="secondary" icon="camera-outline" text="Foto" onPress={onCamera} />
        <Btn small variant="danger" icon="trash-outline" text="Elimina" onPress={()=>onDelete(index)} />
      </View>
    </View>}
  </View>;
}

// ---------- Grafici semplici (senza librerie) ----------
export function BarList({data, unit=''}:any) {
  const list = toArray(data);
  if (!list.length) return <Text style={S.muted}>Nessun dato.</Text>;
  const max = Math.max(1, ...list.map((d:any)=>Number(d.value)||0));
  return <View>{list.map((d:any, i:number)=><View key={d.label+i} style={S.barRow}>
    <Text style={S.barLabel} numberOfLines={1}>{d.label}</Text>
    <View style={S.barTrack}><View style={[S.barFill,{width:`${Math.max(3,(Number(d.value)||0)/max*100)}%`}]} /></View>
    <Text style={S.barValue}>{d.display ?? `${Math.round(d.value)}${unit}`}</Text>
  </View>)}</View>;
}

export function ColumnChart({data, height=120}:any) {
  const list = toArray(data);
  if (!list.length) return <Text style={S.muted}>Nessun dato.</Text>;
  const max = Math.max(1, ...list.map((d:any)=>Number(d.value)||0));
  return <View style={[S.colChart,{height}]}>
    {list.map((d:any, i:number)=><View key={d.label+i} style={S.colWrap}>
      {!!d.value && <Text style={S.colValue} numberOfLines={1}>{d.display ?? Math.round(d.value)}</Text>}
      <View style={[S.col,{height:`${Math.max(2,(Number(d.value)||0)/max*78)}%`}, d.highlight && {backgroundColor:C.gold}]} />
      <Text style={S.colLabel} numberOfLines={1}>{d.label}</Text>
    </View>)}
  </View>;
}

// ---------- Navigazione ----------
const TABS:{key:string,label:string,icon:IconName,iconOn:IconName}[] = [
  {key:'home',label:'Home',icon:'home-outline',iconOn:'home'},
  {key:'schede',label:'Schede',icon:'list-outline',iconOn:'list'},
  {key:'live',label:'Allenati',icon:'barbell-outline',iconOn:'barbell'},
  {key:'progress',label:'Progressi',icon:'stats-chart-outline',iconOn:'stats-chart'},
  {key:'tools',label:'Altro',icon:'settings-outline',iconOn:'settings'}
];

export function TabBar({tab, onChange, liveActive, bottomInset}:any) {
  return <View style={[S.nav,{paddingBottom:Math.max(bottomInset, 8)}]}>
    {TABS.map(t=>{
      const on = tab === t.key;
      return <TouchableOpacity key={t.key} style={S.tab} onPress={()=>onChange(t.key)} accessibilityRole="tab" accessibilityState={{selected:on}}>
        <Icon name={on ? t.iconOn : t.icon} size={23} color={on ? C.accent : C.muted} />
        <Text style={[S.tabText, {color:C.voice}, on && S.tabTextActive]} numberOfLines={1}>{t.label}</Text>
        {t.key === 'live' && liveActive && <View style={S.tabDot} />}
      </TouchableOpacity>;
    })}
  </View>;
}

export function RestBar({seconds, finished, onAdd, onSkip, onOpen, next, auto}:any) {
  const spoken = {backgroundColor:C.voiceDim, borderWidth:1.5, borderColor:C.voice};
  const tight = {minWidth:44, paddingHorizontal:6}; // con il testo grande la barra deve restare su una riga
  return <TouchableOpacity activeOpacity={0.9} onPress={onOpen} style={[S.restBar, {flexDirection:'column', alignItems:'stretch', gap:4}, finished && S.restBarDone]}>
    <View style={{flexDirection:'row', alignItems:'center', gap:8}}>
      {finished && <Icon name="flash" size={22} color={C.accentInk} />}
      {finished
        ? <Text style={[S.restTime,{color:C.accentInk,fontSize:18,flex:1}]}>Recupero finito: vai!</Text>
        : <Text style={[S.restTime,{flex:1,minWidth:0}]} numberOfLines={1} adjustsFontSizeToFit>{fmt(seconds)}</Text>}
      {!finished && <>
        <TouchableOpacity style={[S.restBtn, tight, spoken]} onPress={()=>onAdd(-15)} accessibilityLabel="Meno 15 secondi"><Text style={[S.restBtnText,{color:C.voice}]}>−15</Text></TouchableOpacity>
        <TouchableOpacity style={[S.restBtn, tight, spoken]} onPress={()=>onAdd(15)} accessibilityLabel="Più 15 secondi"><Text style={[S.restBtnText,{color:C.voice}]}>+15</Text></TouchableOpacity>
      </>}
      <TouchableOpacity style={[S.restBtn, tight, {backgroundColor:C.voice}]} onPress={onSkip}><Text style={[S.restBtnText,{color:C.voiceInk}]}>{finished ? 'OK' : 'Salta'}</Text></TouchableOpacity>
      <View style={finished && {backgroundColor:C.bg, borderRadius:22}}><MicButton size={44} /></View>
    </View>
    {!!next && <Text style={[S.restLabel, {fontSize:13}, finished && {color:C.accentInk}]} numberOfLines={1}>{auto && !finished ? 'Parte da sola' : 'Poi'}: {next}</Text>}
    <Text style={[S.restLabel, {color:finished ? C.accentInk : C.voice}]} numberOfLines={1}>{finished ? 'Di’ “ok” oppure “fatto”' : 'Di’ “fatto”, “salta”, “più 15”, “quanto manca”'}</Text>
  </TouchableOpacity>;
}

// ---------- Cronometro serie a tempo ----------
/** Pannello grande del cronometro: 3″ di preparazione, conto alla rovescia (o cronometro libero), pausa, +/−10″, stop. */
export function SetClockPanel({clock, view, onPause, onResume, onAdd, onStop, onCancel}:any) {
  if (!clock) return null;
  const prep = view.phase === 'prep';
  const paused = !!clock.pausedAt;
  const big = prep ? String(view.seconds) : fmt(view.seconds);
  const label = prep ? (clock.side === 2 ? 'Cambia lato…' : 'Pronti…') : paused ? 'In pausa' : clock.target ? `mancano · obiettivo ${fmt(clock.target)}` : 'cronometro';
  return <View style={{marginTop:12, padding:14, borderRadius:16, backgroundColor:C.surface2, borderWidth:2, borderColor:C.accent}}>
    <Text style={S.tiny}>{clock.name.toUpperCase()} · SERIE {clock.set+1}{clock.side ? ` · LATO ${clock.side} DI 2` : ''}</Text>
    <Text style={{fontSize:64, fontWeight:'900', color:prep ? C.warnText : C.accent, textAlign:'center', fontVariant:['tabular-nums']}}>{big}</Text>
    <Text style={[S.muted,{textAlign:'center'}]}>{label}</Text>
    {!!clock.target && <View style={{height:8, borderRadius:4, backgroundColor:C.border, marginTop:10, overflow:'hidden'}}>
      <View style={{height:8, width:`${Math.round(view.progress*100)}%`, backgroundColor:C.accent}} />
    </View>}
    <View style={[S.rowNoWrap,{marginTop:12}]}>
      <Btn flex small variant="secondary" voice={paused ? 'riprendi' : 'pausa'} icon={paused ? 'play' : 'pause'} text={paused ? 'Riprendi' : 'Pausa'} onPress={paused ? onResume : onPause} />
      <Btn flex small variant="secondary" voice="meno 10" text="−10″" onPress={()=>onAdd(-10)} />
      <Btn flex small variant="secondary" voice="più 10" text="+10″" onPress={()=>onAdd(10)} />
    </View>
    <View style={S.rowNoWrap}>
      <Btn flex small voice="fine" icon="checkmark" text={clock.side === 1 && !prep ? 'Cambia lato' : prep ? 'Stop' : `Stop e salva ${fmt(view.elapsed)}`} onPress={onStop} />
      <Btn flex small variant="ghost" voice="annulla" icon="close" text="Annulla" onPress={onCancel} />
    </View>
  </View>;
}

// ---------- Tabella serie (una riga per serie) ----------
const BADGE:any = {warmup:'R', drop:'D', failure:'C'};
const BADGE_COLOR:any = {warmup:C.warnText, drop:C.violet, failure:C.danger};

function Cell({value, hint, done, onChange, onBlur, keyboard='decimal-pad'}:any) {
  return <View style={{flex:1, minWidth:0}}>
    <TextInput selectTextOnFocus keyboardType={keyboard} value={txt(value)} placeholder={txt(hint) || '–'} placeholderTextColor={C.faint}
      onChangeText={onChange} onBlur={onBlur} style={[S.cellInput, {width:'100%'}, done && S.cellInputDone]} />
  </View>;
}

/** Colonne in base a cosa si registra. */
export function setColumns(mode:string) {
  if (mode === 'reps') return [{key:'reps', label:'RIP.', hint:'hintReps'}];
  if (mode === 'duration') return [{key:'durationSec', label:'TEMPO', hint:'hintDuration', duration:true}];
  if (mode === 'distance_time') return [{key:'distanceKm', label:'KM', hint:'hintDistance'}, {key:'durationSec', label:'TEMPO', hint:'hintDuration', duration:true}];
  if (mode === 'rounds_time') return [{key:'rounds', label:'ROUND', hint:'hintRounds'}, {key:'durationSec', label:'TEMPO', hint:'hintDuration', duration:true}];
  return [{key:'weightKg', label:'KG', hint:'hintWeight'}, {key:'reps', label:'RIP.', hint:'hintReps'}];
}

export function SetTable({side = '', mode, log, prevText, showRpe, onUpdate, onToggle, onCycle, onCopyPrev, onTimer, timerSet = -1}:any) {
  const cols = setColumns(mode);
  const timed = !!onTimer && cols.some((c:any)=>c.duration);
  let n = 0; const pending = toArray(log).findIndex((x:any)=>!x.done); // quella che “fatto” e “cronometro” segnano a voce
  const spoken = {backgroundColor:C.voiceDim, borderWidth:1.5, borderColor:C.voice};
  return <View>
    <View style={S.setHead}>
      <Text style={[S.setHeadText,{width:30}]}>#</Text>
      <Text style={[S.setHeadText,{width:66}]}>PRIMA</Text>
      {cols.map((c:any)=><Text key={c.key} style={[S.setHeadText,{flex:1}]}>{c.duration ? (side ? 'SEC PER LATO' : 'TEMPO (sec)') : c.key === 'reps' && side ? `RIP. ${side.toUpperCase()}` : c.label}</Text>)}
      {showRpe && <Text style={[S.setHeadText,{width:44}]}>RPE</Text>}
      {timed && <View style={{width:44}} />}
      <View style={{width:44}} />
    </View>
    {toArray(log).map((x:any, i:number)=>{
      const warm = x.setType === 'warmup'; if (!warm) n++;
      const prev = warm ? '' : prevText(n-1);
      return <View key={i} style={[S.setLine, x.done && S.setLineDone]}>
        <TouchableOpacity onPress={()=>onCycle(i)} style={S.setBadge} hitSlop={4}>
          <Text style={[S.setBadgeText, BADGE[x.setType] && {color:BADGE_COLOR[x.setType]}]}>{BADGE[x.setType] || n}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={S.prevCell} disabled={!prev || x.done} onPress={()=>onCopyPrev(i)} hitSlop={4}>
          <Text style={S.prevText} numberOfLines={1}>{prev || '—'}</Text>
        </TouchableOpacity>
        {cols.map((c:any)=><Cell key={c.key} value={x[c.key]} hint={x[c.hint]} done={x.done} keyboard="decimal-pad"
          onChange={(v:string)=>onUpdate(i, c.key, v)}
          onBlur={c.duration ? ()=>{ const s = parseDurationInput(x[c.key]); if (txt(x[c.key]).trim()) onUpdate(i, c.key, s ? fmt(s) : ''); } : undefined} />)}
        {showRpe && <TextInput selectTextOnFocus keyboardType="number-pad" maxLength={3} value={txt(x.rpe)} placeholder="–" placeholderTextColor={C.faint} onChangeText={(v:string)=>onUpdate(i,'rpe',v)} style={[S.cellInput,{flex:0,width:44,fontSize:15}]} />}
        {timed && <TouchableOpacity onPress={()=>onTimer(i)} disabled={x.done} style={[S.checkBtn, {marginRight:4}, i === pending && spoken, timerSet===i && {backgroundColor:C.accent}, x.done && {opacity:0.3}]} accessibilityLabel="Avvia cronometro">
          <Icon name={timerSet===i ? 'stop' : 'play'} size={22} color={timerSet===i ? C.accentInk : i === pending ? C.voice : C.accent} />
        </TouchableOpacity>}
        <TouchableOpacity onPress={()=>onToggle(i)} style={[S.checkBtn, i === pending && spoken, x.done && S.checkBtnDone]} accessibilityLabel="Serie fatta">
          <Icon name="checkmark" size={i === pending ? 20 : 24} color={x.done ? C.accentInk : i === pending ? C.voice : C.muted} />
          {i === pending && !x.done && <Text style={{fontSize:10,fontWeight:'800',color:C.voice,marginTop:-3}}>“fatto”</Text>}
        </TouchableOpacity>
      </View>;
    })}
  </View>;
}

/** Testo lungo della scheda: 3 righe + "mostra tutto". */
export function Collapsible({text, lines=3, style}:any) {
  const [open, setOpen] = useState(false);
  const t = txt(text).trim();
  if (!t) return null;
  const long = t.length > 140;
  return <TouchableOpacity activeOpacity={0.8} disabled={!long} onPress={()=>setOpen(!open)}>
    <Text style={[S.exec, style]} numberOfLines={open || !long ? undefined : lines}>{t}</Text>
    {long && <Text style={S.linkText}>{open ? 'Mostra meno' : 'Mostra tutto'}</Text>}
  </TouchableOpacity>;
}

/** Scheda tecnica dell'esercizio: regolazione, esecuzione, respirazione, errori, progressione. */
export function TechSheet({block, stripUrls}:any) {
  const rows = [
    ['REGOLAZIONE', block?.setup], ['ESECUZIONE', stripUrls(block?.execution)], ['RESPIRAZIONE', block?.breathing],
    ['ERRORI DA EVITARE', block?.commonMistakes], ['PROGRESSIONE', block?.progression], ['NOTE', stripUrls(block?.notes)]
  ].filter(r=>txt(r[1]).trim());
  if (!rows.length) return null;
  return <View>
    {rows.map(([label, text]:any)=><View key={label} style={{marginTop:8}}>
      <Text style={[S.tiny,{letterSpacing:0.6}]}>{label}</Text>
      <Collapsible text={text} lines={label==='ESECUZIONE' ? 4 : 2} style={{marginTop:2}} />
    </View>)}
  </View>;
}

/** Mini-video: alterna posizione iniziale e finale dell'esercizio. */
export function DemoPlayer({block, height=170}:any) {
  const frames = demoFrames(block);
  const [i, setI] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setI(0); setFailed(false); if (frames.length < 2) return; const id = setInterval(()=>setI(x=>(x+1)%2), 1100); return () => clearInterval(id); }, [frames[0]]);
  if (!frames.length || failed) return null;
  return <View style={{marginTop:10}}>
    <View style={{height, borderRadius:14, overflow:'hidden', backgroundColor:'#ffffff'}}>
      {frames.map((f:string, k:number)=><CachedImage key={f} url={f} onError={()=>setFailed(true)} visible={i===k} />)}
      <View style={{position:'absolute', left:8, bottom:8, backgroundColor:'rgba(0,0,0,0.6)', borderRadius:8, paddingHorizontal:8, paddingVertical:3}}>
        <Text style={{color:'#fff', fontSize:11, fontWeight:'800'}}>{i===0 ? '1 · Inizio' : '2 · Fine'}</Text>
      </View>
    </View>
    <Text style={[S.tiny,{marginTop:3}]}>Dimostrazione generica del movimento (Free Exercise DB, dominio pubblico)</Text>
  </View>;
}

export function VideoButtons({block}:any) {
  const official = String(block?.videoUrl || '');
  const technogym = /technogym/i.test(String(block?.brand || block?.equipmentName || ''));
  return <View style={{marginTop:10, gap:6}}>
    <TouchableOpacity onPress={()=>Linking.openURL(official || videoSearchUrl(block)).catch(()=>null)} style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Icon name="logo-youtube" color={C.danger} size={22} />
      <Text style={S.linkText}>{official ? 'Guarda il video' : 'Video su YouTube (ricerca per questo esercizio)'}</Text>
    </TouchableOpacity>
    {technogym && <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <Icon name="qr-code-outline" color={C.accent} size={20} />
      <Text style={[S.tiny,{flex:1}]}>Video ufficiale: inquadra il QR code sulla macchina con l’app Technogym</Text>
    </View>}
  </View>;
}

// ---------- Omino stilizzato ----------
function toneColor(t:string) {
  return t === 'body' ? C.text : t === 'far' ? C.faint : t === 'accent' ? C.accent : t === 'ground' ? C.borderStrong : C.muted;
}
function Shapes({shapes}:any) {
  return <>{shapes.map((sh:any, i:number) => {
    const col = toneColor(sh.tone);
    if (sh.k === 'line') return <Line key={i} x1={sh.a[0]} y1={sh.a[1]} x2={sh.b[0]} y2={sh.b[1]} stroke={col} strokeWidth={sh.w || 4.5} strokeLinecap="round" />;
    if (sh.k === 'rect') return <Rect key={i} x={sh.x} y={sh.y} width={sh.w} height={sh.h} rx={sh.r || 0} fill={col} />;
    return <Circle key={i} cx={sh.c[0]} cy={sh.c[1]} r={sh.r} fill={sh.fill ? col : 'none'} stroke={col} strokeWidth={2} />;
  })}</>;
}

/** Fotogramma fisso, per le miniature senza foto. */
export function FigureStill({block}:any) {
  return <Svg width="100%" height="100%" viewBox="30 20 140 115"><Shapes shapes={frameFor(block, 0.35)} /></Svg>;
}

/** Animazione in loop dell'esercizio (circa 2,6 s per ripetizione). */
export function FigureAnim({block, height=180}:any) {
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing) return;
    const start = Date.now() - t*2600;
    const id = setInterval(() => setT(((Date.now() - start) % 2600) / 2600), 40);
    return () => clearInterval(id);
  }, [playing, block?.exerciseName]);
  const name = patternFor(block);
  return <TouchableOpacity activeOpacity={0.9} onPress={()=>setPlaying(!playing)} style={{marginTop:10}}>
    <View style={{height, borderRadius:14, overflow:'hidden', backgroundColor:C.surface3}}>
      <Svg width="100%" height="100%" viewBox="0 0 200 140"><Shapes shapes={frameFor(block, t)} /></Svg>
      <View style={{position:'absolute', left:8, top:8, backgroundColor:'rgba(0,0,0,0.55)', borderRadius:8, paddingHorizontal:8, paddingVertical:3}}>
        <Text style={{color:'#fff', fontSize:11, fontWeight:'800'}}>{PATTERNS[name]?.label || 'Movimento'}{playing ? '' : ' · pausa'}</Text>
      </View>
    </View>
  </TouchableOpacity>;
}

/** Sezione "Come si fa": animazione + foto reali a richiesta. */
export function HowTo({block}:any) {
  const [photos, setPhotos] = useState(false);
  const hasPhotos = demoFrames(block).length > 0;
  return <View>
    <FigureAnim block={block} />
    {hasPhotos && <TouchableOpacity onPress={()=>setPhotos(!photos)}><Text style={S.linkText}>{photos ? 'Nascondi foto reali' : 'Mostra foto reali del movimento'}</Text></TouchableOpacity>}
    {photos && <DemoPlayer block={block} />}
  </View>;
}

function CachedImage({url, onError, visible}:any) {
  const uri = useCachedUri(url);
  return <Image source={{uri}} resizeMode="contain" onError={onError} style={{position:'absolute', top:0, left:0, right:0, bottom:0, opacity: visible ? 1 : 0}} />;
}

// ---------- WOD: AMRAP / EMOM / For Time / Tabata ----------
/** run = {startAt:number|null, elapsedBefore:number, rounds:number, extra:number, finished?:boolean} salvato nel blocco. */
export function wodElapsed(run:any, now:number = Date.now()) {
  if (!run) return 0;
  return (run.elapsedBefore || 0) + (run.startAt ? (now - run.startAt)/1000 : 0);
}

export function WodPanel({lastText, bestText, block, run, onStart, onPause, onReset, onRound, onExtra, onFinish, onShowMove}:any) {
  const wod = block.wod; const moves = toArray(block.circuit);
  const [, setTick] = useState(0);
  const lastCue = React.useRef<string>('');
  const finishedRef = React.useRef(false);
  const running = !!run?.startAt;
  useEffect(() => { if (!running) return; const id = setInterval(()=>setTick(x=>x+1), 250); return () => clearInterval(id); }, [running]);
  useEffect(() => { finishedRef.current = !!run?.finished; }, [run?.finished]);
  const e = wodElapsed(run);
  const pre = e < 0; // conto alla rovescia di partenza
  const c = wodClock(wod, Math.max(0, e), moves.length);
  // segnali vocali (una volta per evento)
  const cue = (key:string, text:string, vib = false) => { if (lastCue.current === key) return; lastCue.current = key; say(text); if (vib) Vibration.vibrate(250); };
  if (running) {
    const sec = Math.floor(e);
    if (pre) { if (sec === -3) cue('p3', 'Tre'); if (sec === -2) cue('p2', 'Due'); if (sec === -1) cue('p1', 'Uno'); }
    else if (c.finished && !finishedRef.current && wod.format !== 'for_time' && wod.format !== 'rounds') { finishedRef.current = true; cue('end', 'Tempo! Ottimo lavoro', true); setTimeout(()=>onFinish(true), 50); }
    else if (c.finished && wod.format === 'for_time' && !finishedRef.current) { finishedRef.current = true; cue('cap', 'Time cap raggiunto', true); setTimeout(()=>onFinish(true), 50); }
    else if ((wod.format === 'emom' || wod.format === 'tabata' || wod.format === 'intervals') && c.movement >= 0) {
      const m = moves[c.movement];
      const key = `${c.interval}-${c.phase}`;
      if (c.phase === 'rest') cue(key, 'Riposo', true);
      else cue(key, `${wod.format === 'emom' ? `Minuto ${c.interval+1}` : 'Via'}${m ? `: ${m.reps} ${m.exerciseName}` : ''}`, true);
    } else if (sec === 0) cue('go', 'Via!', true);
    // 3-2-1 prima di ogni cambio e della fine
    const k = Math.ceil(c.left || 0);
    if (!pre && !c.finished && k >= 1 && k <= 3 && e > 3) cue(`k${c.interval}-${c.phase}-${k}`, String(k));
    if (!pre && c.remaining > 0 && Math.ceil(c.remaining) === 10 && (wod.format === 'amrap' || wod.format === 'for_time')) cue(`10-${Math.floor(c.remaining)}`, 'Dieci secondi');
  }
  const score = (wod.format === 'amrap' || wod.format === 'rounds' || wod.format === 'for_time') ? `${run?.rounds || 0} round${run?.extra ? ` + ${run.extra} rip.` : ''}` : '';
  const big = pre ? String(Math.ceil(-e)) : c.display;
  const isRest = c.phase === 'rest';
  const total = wod.format === 'emom' ? Math.floor(wod.minutes * 60 / (wod.every || 60)) : wod.rounds;
  const next = running && !pre && c.movement >= 0 && moves.length > 1 && c.interval + 1 < total ? moves[(c.interval + 1) % moves.length] : null;
  const times = roundTimes(run?.splits); const allRounds = wod.format === 'for_time' && wod.rounds > 0 && (run?.rounds || 0) >= wod.rounds;
  return <View style={[S.targetBox,{marginTop:12, borderColor:C.accent}]}>
    <Text style={[S.tiny,{letterSpacing:0.8}]}>{wod.format.toUpperCase().replace('_',' ')}</Text>
    <Text style={S.itemTitle}>{wodLabel(wod)}</Text>
    {!!(lastText || bestText) && <Text style={S.muted}>{[lastText && `Ultima volta: ${lastText}`, bestText && `Record: ${bestText}`].filter(Boolean).join(' · ')}</Text>}
    <View style={{alignItems:'center', marginVertical:10}}>
      <Text style={{fontSize:64, fontWeight:'900', color: isRest ? C.warnText : C.accent, fontVariant:['tabular-nums']}}>{big}</Text>
      <Text style={[S.muted,{fontWeight:'800'}]}>{pre ? 'Si parte…' : run?.finished ? 'Finito' : c.minuteLabel ? `${c.minuteLabel}${isRest ? ' · RIPOSO' : ''}` : wod.format === 'amrap' ? 'tempo rimasto' : 'tempo'}</Text>
    </View>
    {next && <Text style={[S.muted,{textAlign:'center',marginBottom:8}]}>Poi: {next.reps ? `${next.reps} ` : ''}{next.exerciseName}</Text>}
    {!!score && <View style={[S.between,{marginBottom:6}]}>
      <TouchableOpacity onPress={()=>onRound(-1)} accessibilityLabel="Togli round" style={[S.metricStep,{backgroundColor:C.voiceDim,borderWidth:1.5,borderColor:C.voice}]}><Text style={[S.metricStepText,{color:C.voice}]}>−</Text></TouchableOpacity>
      <View style={{alignItems:'center'}}><Text style={{fontSize:28, fontWeight:'900', color:C.text}}>{run?.rounds || 0}</Text><Text style={S.tiny}>round completati{wod.format === 'for_time' && wod.rounds ? ` su ${wod.rounds}` : ''}</Text><Text style={[S.tiny,{color:C.voice}]}>“round” · “togli round”</Text></View>
      <TouchableOpacity onPress={()=>{ onRound(1); Vibration.vibrate(40); }} accessibilityLabel="Round fatto" style={[S.metricStep,{backgroundColor:C.voice, width:64}]}><Text style={[S.metricStepText,{color:C.voiceInk}]}>+1</Text></TouchableOpacity>
    </View>}
    {times.length > 0 && <Text style={[S.tiny,{textAlign:'center',marginBottom:6}]}>Tempi dei round: {times.map(t=>fmt(t)).join(' · ')}</Text>}
    {allRounds && !run?.finished && <Text style={[S.body,{textAlign:'center',color:C.accent,marginBottom:6}]}>Round completati: premi “Finito!” per fermare il tempo.</Text>}
    {!!score && <View style={[S.row,{marginTop:0, justifyContent:'center'}]}>
      <Text style={S.muted}>Ripetizioni extra: {run?.extra || 0}</Text>
      <Btn small variant="secondary" voice="più 1" text="+1" onPress={()=>onExtra(1)} /><Btn small variant="secondary" voice="più 5" text="+5" onPress={()=>onExtra(5)} /><Btn small variant="ghost" text="0" onPress={()=>onExtra(-(run?.extra || 0))} />
    </View>}
    <View style={S.rowNoWrap}>
      {!run?.finished && (running
        ? <Btn flex variant="secondary" voice="pausa" icon="pause" text="Pausa" onPress={onPause} />
        : <Btn flex voice={e > 0 ? 'riprendi' : 'via'} icon="play" text={e > 0 ? 'Riprendi' : 'Via!'} onPress={onStart} />)}
      {e > 0 && !run?.finished && <Btn flex voice="finito" icon="flag" text={wod.format === 'for_time' || wod.format === 'rounds' ? 'Finito!' : 'Termina'} onPress={()=>onFinish(false)} />}
      {(e > 0 || run?.finished) && <Btn variant="ghost" icon="refresh" onPress={onReset} />}
    </View>
    {!!score && run?.finished && <Text style={[S.body,{marginTop:8,textAlign:'center'}]}>Punteggio salvato: <Text style={S.accentText}>{txt(block.log?.[0]?.note) || score}</Text></Text>}
    <Text style={[S.sectionSub,{marginTop:12}]}>Movimenti</Text>
    {moves.map((m:any, i:number)=>{ const on = c.movement === i && !pre && running;
      return <TouchableOpacity key={i} onPress={()=>onShowMove(m)} style={[S.exRow,{paddingVertical:8, alignItems:'center', borderRadius:12, paddingHorizontal:6}, on && {backgroundColor:C.accentDim}]}>
        <View style={[S.exPlaceholder,{width:48,height:48,overflow:'hidden'}]}><FigureStill block={m} /></View>
        <View style={{flex:1}}>
          <Text style={[S.itemTitle, on && {color:C.accent}]}>{m.reps ? `${schemeReps(m.reps, wod.scheme, run?.rounds || 0)} · ` : ''}{m.exerciseName}</Text>
          {(!!m.weight || !!m.notes) && <Text style={S.tiny}>{[m.weight, m.notes].filter(Boolean).join(' · ')}</Text>}
          {toArray(m.alternatives).length > 0 && <Text style={S.tiny} numberOfLines={2}>Alternative: {toArray(m.alternatives).join(' · ')}</Text>}
        </View>
        <Icon name="play-circle-outline" color={C.muted} />
      </TouchableOpacity>; })}
  </View>;
}

// ---------- Circuito guidato: round × stazioni ----------
const restLabel = (s:number) => s >= 60 ? `${Math.floor(s/60)}′${s%60 ? String(s%60).padStart(2,'0') + '″' : ''}` : `${s}″`;
function targetText(st:any) {
  if (!st) return '';
  const side = st.side && (st.kind === 'time' || !/\b(lato|gamba|braccio)\b/i.test(txt(st.reps))) ? ` ${st.side}` : '';
  if (st.kind === 'time') return fmt(st.seconds) + side;
  const r = txt(st.reps).trim();
  if (!r) return `a ritmo${side}`;
  return (/^\d+$/.test(r) ? `${r} ripetizioni` : r) + side;
}
function spokenTarget(st:any) {
  if (!st) return '';
  if (st.kind === 'time') return st.seconds >= 60 ? `${Math.floor(st.seconds/60)} minuti${st.seconds%60 ? ` e ${st.seconds%60}` : ''}` : `${st.seconds} secondi`;
  const r = txt(st.reps).trim(); return /^\d+$/.test(r) ? `${r} ripetizioni` : r.replace(/\bm\b/, 'metri');
}

/** Spiegazione della stazione: tecnica della scheda, altrimenti la guida interna. */
export function stationHowTo(st:any) { return txt(st?.execution).trim() || stationGuide(st?.name) || txt(st?.notes).trim(); }

export function CircuitPanel({lastText, block, run, onStart, onDone, onBack, onPause, onResume, onSync, onFinish, onReset, onShowMove, onSwap, onStationRest}:any) {
  const plan = circuitPlan(block);
  const steps = circuitSteps(plan);
  const [, setTick] = useState(0);
  const [open, setOpen] = useState<number>(-1);
  const lastCue = React.useRef<string>('');
  const running = !!run?.started && !run?.finished && !run?.pausedAt;
  useEffect(() => { if (!running) return; const id = setInterval(()=>setTick(x=>x+1), 250); return () => clearInterval(id); }, [running]);
  const now = Date.now();
  // passi a tempo scaduti: avanza (anche dopo schermo spento)
  const synced = running ? circuitSync(steps, run, now) : run;
  useEffect(() => { if (synced !== run && synced) onSync(synced); }, [synced?.i, synced?.finished]);
  const v:any = circuitView(steps, synced, now);
  const st = v.step ? plan.stations[v.step.station] : undefined;
  const nx = v.step ? nextWorkStep(steps, synced.i) : undefined;
  const nxSt = nx ? plan.stations[nx.station] : undefined;
  const cue = (key:string, text:string, vib = 0) => { if (lastCue.current === key) return; lastCue.current = key; if (text) say(text); if (vib) Vibration.vibrate(vib); };
  if (running) {
    if (v.phase === 'pre') { const k = Math.ceil(v.remaining); if (k <= 3 && k >= 1) cue(`p${k}`, ['', 'Uno', 'Due', 'Tre'][k]); }
    else if (v.phase === 'work' && st) {
      const k = Math.ceil(v.remaining);
      if (v.inStep < 1) cue(`w${synced.i}`, v.step.side === 2 ? 'Via, secondo lato' : `${st.index === 0 ? `Round ${v.step.round+1}. ` : ''}${st.name}, ${spokenTarget(st)}${st.side && !/\b(lato|gamba|braccio)\b/i.test(spokenTarget(st)) ? ` ${st.side}` : ''}`, 300);
      else if (st.kind === 'time' && k <= 3 && k >= 1) cue(`w${synced.i}-${k}`, String(k), 80);
    } else if (v.phase === 'rest') {
      const k = Math.ceil(v.remaining);
      if (v.inStep < 1) cue(`r${synced.i}`, v.step.change ? 'Cambio lato' : `Recupero ${spokenTarget({kind:'time', seconds:v.step.seconds})}. Poi ${nxSt?.name || ''}`, 300);
      else if (k === 10 && v.step.seconds > 20) cue(`r${synced.i}-10`, 'Dieci secondi');
      else if (k <= 3 && k >= 1) cue(`r${synced.i}-${k}`, String(k), 80);
    }
  }
  const total = plan.rounds;
  const curRound = v.step ? v.step.round : (v.phase === 'done' ? total - 1 : 0);
  const isRest = v.phase === 'rest';
  const color = isRest ? C.warnText : C.accent;

  return <View style={[S.targetBox,{marginTop:12, borderColor: isRest ? C.warnText : C.accent, borderWidth:1.5}]}>
    <View style={S.between}>
      <Text style={[S.tiny,{letterSpacing:0.8}]}>CIRCUITO · {total} ROUND × {plan.stations.length} STAZIONI</Text>
      {!!synced?.started && <Text style={[S.tiny,{fontVariant:['tabular-nums']}]}>⏱ {fmt(v.elapsed)}</Text>}
    </View>
    <Text style={S.muted}>Recupero {plan.restRounds ? restLabel(plan.restRounds) : 'nessuno'} tra i round · {plan.restStations ? `${restLabel(plan.restStations)} tra le stazioni` : 'stazioni di fila'}</Text>
    {!!lastText && <Text style={S.tiny}>Ultima volta: {lastText}</Text>}

    {/* round */}
    <View style={{flexDirection:'row', gap:6, marginTop:10}}>
      {Array.from({length:total}, (_,r)=>{ const done = r < v.roundsDone; const cur = !done && r === curRound && !!synced?.started && v.phase !== 'done';
        return <View key={r} style={{flex:1, height:8, borderRadius:4, backgroundColor: done ? C.accent : cur ? C.accentDim : C.surface3, borderWidth: cur ? 1 : 0, borderColor:C.accent}} />; })}
    </View>
    <Text style={[S.tiny,{marginTop:4}]}>{v.phase === 'done' ? `${v.roundsDone} round su ${total} completati` : `Round ${curRound+1} di ${total}`}</Text>

    {/* schermo principale */}
    <View style={{alignItems:'center', marginTop:12, marginBottom:6}}>
      {v.phase === 'ready' && <>
        <Text style={[S.tiny,{letterSpacing:0.6}]}>SI PARTE CON</Text>
        <Text style={[S.h2,{textAlign:'center'}]}>{plan.stations[0]?.name}</Text>
        <Text style={[S.muted,{fontWeight:'800'}]}>{targetText(plan.stations[0])}</Text>
      </>}
      {v.phase === 'pre' && <>
        <Text style={{fontSize:72, fontWeight:'900', color:C.accent}}>{Math.ceil(v.remaining)}</Text>
        <Text style={[S.muted,{fontWeight:'800'}]}>Preparati: {st?.name}</Text>
      </>}
      {v.phase === 'work' && st && <>
        <Text style={[S.tiny,{letterSpacing:0.6}]}>STAZIONE {st.index+1} DI {plan.stations.length}{v.step.side ? ` · LATO ${v.step.side} DI 2` : ''}</Text>
        <Text style={[S.h2,{textAlign:'center', fontSize:26}]}>{st.name}</Text>
        {st.kind === 'time'
          ? <Text style={{fontSize:64, fontWeight:'900', color, fontVariant:['tabular-nums']}}>{fmt(Math.ceil(v.remaining))}</Text>
          : <Text style={{fontSize:40, fontWeight:'900', color, marginTop:4}}>{targetText(st)}</Text>}
        {!!st.weight && <Text style={S.muted}>{st.weight}</Text>}
        {!!circuitStationIssue(st.name, st.weight) && <Text style={[S.tiny,{color:C.warnText, textAlign:'center'}]}>Stazione su macchina: in circuito meglio {circuitStationIssue(st.name, st.weight)} (vedi sotto)</Text>}
      </>}
      {v.phase === 'rest' && <>
        <Text style={[S.tiny,{letterSpacing:0.6, color:C.warnText}]}>{v.step.change ? 'CAMBIA LATO' : v.step.station === 0 ? 'RECUPERO TRA I ROUND' : 'PAUSA'}</Text>
        <Text style={{fontSize:64, fontWeight:'900', color, fontVariant:['tabular-nums']}}>{fmt(Math.ceil(v.remaining))}</Text>
        {nxSt && <Text style={[S.body,{textAlign:'center'}]}>Poi: <Text style={S.accentText}>{nx?.station === 0 && nx.side !== 2 ? `Round ${nx.round+1} · ` : ''}{nxSt.name} — {targetText(nxSt)}</Text></Text>}
      </>}
      {v.phase === 'done' && <>
        <Icon name="trophy" size={36} color={C.accent} />
        <Text style={[S.h2,{textAlign:'center'}]}>{v.roundsDone >= total ? 'Circuito completato' : 'Circuito terminato'}</Text>
        <Text style={[S.muted,{fontWeight:'800'}]}>{v.roundsDone} round · {fmt(v.elapsed)}</Text>
      </>}
      {!!v.paused && <Text style={[S.tiny,{color:C.warnText, marginTop:4}]}>IN PAUSA</Text>}
    </View>
    {v.phase === 'work' && st && nxSt && <Text style={[S.tiny,{textAlign:'center', marginBottom:4}]}>Poi: {nx?.side === 2 ? 'altro lato · ' : nx?.station === 0 ? `recupero e round ${nx.round+1} · ` : ''}{nxSt.name}</Text>}

    {/* comandi */}
    {v.phase === 'ready' && <Btn voice="via" icon="play" text="Via! Avvia il circuito" onPress={onStart} />}
    {(v.phase === 'pre' || v.phase === 'work' || v.phase === 'rest') && <View style={S.rowNoWrap}>
      <Btn variant="secondary" voice="indietro" icon="play-back" onPress={onBack} />
      {v.paused ? <Btn variant="secondary" voice="riprendi" icon="play" onPress={onResume} /> : <Btn variant="secondary" voice="pausa" icon="pause" onPress={onPause} />}
      <Btn flex voice={v.phase === 'rest' ? 'salta' : v.phase === 'pre' || st?.kind === 'time' ? 'avanti' : 'fatto'} icon={v.phase === 'rest' || v.phase === 'pre' ? 'play-skip-forward' : 'checkmark'} text={v.phase === 'rest' ? 'Salta recupero' : v.phase === 'pre' ? 'Parti ora' : st?.kind === 'time' ? 'Avanti' : 'Fatto'} onPress={onDone} />
    </View>}
    {(v.phase === 'work' || v.phase === 'rest') && <TouchableOpacity onPress={onFinish} hitSlop={8}><Text style={[S.tiny,{textAlign:'center', marginTop:10, color:C.voice}]}>“Termina circuito”: chiudi qui e registra {v.roundsDone} round</Text></TouchableOpacity>}
    {v.phase === 'done' && <Btn variant="ghost" icon="refresh" text="Rifai il circuito" onPress={onReset} />}

    {/* pausa tra stazioni */}
    {(v.phase === 'ready' || v.phase === 'done') && <View style={{flexDirection:'row', flexWrap:'wrap', alignItems:'center', gap:6, marginTop:10}}>
      <Text style={[S.tiny,{width:'100%'}]}>Pausa tra una stazione e l’altra</Text>
      {[0,10,15,20,30].map(sec=><TouchableOpacity key={sec} onPress={()=>onStationRest(sec)} style={[S.chip,{paddingHorizontal:9, paddingVertical:6, marginRight:0}, plan.restStations === sec && {borderColor:C.accent, backgroundColor:C.accentDim}]}><Text style={S.chipText}>{sec ? `${sec}″` : 'no'}</Text></TouchableOpacity>)}
    </View>}

    {/* stazioni con spiegazione */}
    <Text style={[S.sectionSub,{marginTop:12}]}>Stazioni · tocca per vedere come si fa</Text>
    {plan.stations.map((m:any, i:number)=>{ const on = v.phase === 'work' && st?.index === i; const isOpen = open === i; const how = stationHowTo(m); const swap = circuitStationIssue(m.name, m.weight);
      const asBlock = {exerciseName:m.name, equipmentName:m.weight};
      return <View key={i} style={[{borderRadius:12, marginTop:6, paddingHorizontal:6, paddingVertical:4, borderWidth:1, borderColor: on ? C.accent : C.border}, on && {backgroundColor:C.accentDim}]}>
        <TouchableOpacity onPress={()=>setOpen(isOpen ? -1 : i)} style={[S.exRow,{paddingVertical:4, alignItems:'center', borderBottomWidth:0}]}>
          <View style={[S.exPlaceholder,{width:48,height:48,overflow:'hidden'}]}><FigureStill block={asBlock} /></View>
          <View style={{flex:1}}>
            <Text style={[S.itemTitle, on && {color:C.accent}]}>{i+1}. {m.name}</Text>
            <Text style={S.tiny}>{targetText(m)}{m.weight ? ` · ${m.weight}` : ''}</Text>
            {!!swap && <Text style={[S.tiny,{color:C.warnText}]}>⚠ Su macchina: in circuito rompe il ritmo</Text>}
          </View>
          <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} color={C.accent} />
        </TouchableOpacity>
        {isOpen && <View style={{paddingBottom:8}}>
          {how ? <Text style={[S.body,{marginTop:4}]}>{how}</Text> : <Text style={S.muted}>Nessuna spiegazione nella scheda: guarda l’animazione o il video.</Text>}
          {!!m.notes && txt(m.notes).trim() !== how && <Text style={[S.tiny,{marginTop:4}]}>Nota: {m.notes}</Text>}
          <HowTo block={asBlock} />
          {toArray(m.alternatives).length > 0 && <Text style={[S.tiny,{marginTop:6}]}>Alternative: {toArray(m.alternatives).join(' · ')}</Text>}
          {!!swap && <View style={{marginTop:8}}>
            <Text style={[S.tiny,{color:C.warnText}]}>In un circuito si passa da una stazione all’altra senza fermarsi: una macchina o un cavo da regolare (o occupato) spezza il ritmo.</Text>
            <Btn small icon="swap-horizontal" text={`Sostituisci con ${swap}`} onPress={()=>onSwap(i, swap)} style={{marginTop:6}} />
          </View>}
          <TouchableOpacity onPress={()=>onShowMove(m)}><Text style={[S.linkText,{marginTop:6}]}>Scheda completa e video ›</Text></TouchableOpacity>
        </View>}
      </View>; })}
  </View>;
}

// ---------- Percorso della corsa (senza mappa: tracciato disegnato in scala) ----------
/** route: [lat, lon, ...] oppure punti {lat, lon}. */
export function RouteMap({route, height=180}:any) {
  const pts = toArray(route).map((p:any)=>Array.isArray(p) ? {lat:p[0], lon:p[1], seg:p[4] || 0} : {lat:p.lat, lon:p.lon, seg:p.seg || 0}).filter((p:any)=>Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (pts.length < 2) return <View style={{height:Math.min(height, 90),borderRadius:16,backgroundColor:C.surface3,alignItems:'center',justifyContent:'center',marginTop:8}}><Text style={S.muted}>In attesa del segnale GPS…</Text></View>;
  const k = Math.cos(pts[0].lat * Math.PI / 180);
  const xs = pts.map((p:any)=>p.lon * k), ys = pts.map((p:any)=>p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 300, H = 180, pad = 12; const span = Math.max(maxX - minX, (maxY - minY) * W / H, 1e-6);
  const sc = (W - pad*2) / span; const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  const xy = (i:number) => [ox + (xs[i] - minX) * sc, H - (oy + (ys[i] - minY) * sc)];
  const segs:number[][] = []; pts.forEach((p:any,i:number)=>{ (segs[p.seg] = segs[p.seg] || []).push(i); });
  const a = xy(0), b = xy(pts.length - 1);
  return <View style={{height,borderRadius:16,backgroundColor:C.surface3,overflow:'hidden',marginTop:8}}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      {segs.filter(Boolean).map((l,i)=><Polyline key={i} points={l.map(j=>xy(j).map(v=>v.toFixed(1)).join(',')).join(' ')} fill="none" stroke={C.accent} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />)}
      <Circle cx={a[0]} cy={a[1]} r={5} fill={C.text} />
      <Circle cx={b[0]} cy={b[1]} r={6} fill={C.accent} stroke={C.bg} strokeWidth={2} />
    </Svg>
  </View>;
}
