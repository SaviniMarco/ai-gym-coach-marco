import React, { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, S } from './theme';
import { fmt, parseDurationInput, toArray, trackingLabel, txt, wodClock, wodLabel } from './logic';
import { say } from './voice';
import { Vibration } from 'react-native';
import { EXERCISE_TYPES, TRACKING_MODES } from './data';
import { catalogImageFor } from './equipment';
import { demoFrames, videoSearchUrl } from './demos';
import { frameFor, patternFor, PATTERNS } from './figure';
import { useCachedUri } from './imagecache';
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

export function Btn({text, icon, onPress, variant='primary', small, flex, disabled, style}:any) {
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

export function Empty({icon='sparkles-outline', text}:any) {
  return <View style={{alignItems:'center',paddingVertical:18,gap:8}}><Icon name={icon} size={30} color={C.faint} /><Text style={[S.muted,{textAlign:'center'}]}>{text}</Text></View>;
}

/** Campo testo. Con `numeric` usa tastiera numerica e seleziona tutto al tocco (niente valori da cancellare a mano). */
export function Field({label, value, onChange, multi, numeric, placeholder, style}:any) {
  return <View style={[{marginTop:8}, style]}>
    {!!label && <Text style={S.label}>{label}</Text>}
    <TextInput style={[S.input, multi && S.multi]} value={txt(value)} onChangeText={onChange} multiline={!!multi}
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
            <TouchableOpacity onPress={onClose} hitSlop={12}><Icon name="close" size={24} /></TouchableOpacity>
          </View>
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
        <Text style={[S.muted,{color:C.textSoft}]}>{block.sets} × {block.reps} · rec. {block.restSeconds}s · {trackingLabel(block)}</Text>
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
        <Field style={{flex:1}} label="Serie" numeric value={String(block.sets)} onChange={(v:string)=>onUpdate(index,'sets',v)} />
        <Field style={{flex:1}} label="Reps / durata" value={block.reps} onChange={(v:string)=>onUpdate(index,'reps',v)} placeholder="8-12" />
      </View>
      <View style={{flexDirection:'row',gap:8}}>
        <Field style={{flex:1}} label="Peso target" value={block.targetWeight} onChange={(v:string)=>onUpdate(index,'targetWeight',v)} />
        <Field style={{flex:1}} label="Recupero sec" numeric value={String(block.restSeconds)} onChange={(v:string)=>onUpdate(index,'restSeconds',v)} />
      </View>
      <Field label="Muscoli (separati da virgola)" value={toArray(block.targetMuscles).join(', ')} onChange={(v:string)=>onUpdate(index,'targetMuscles',v)} />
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
          <Field style={{flex:1}} label="Serie" numeric value={String(a.sets)} onChange={(v:string)=>onAltUpdate(index, ai, 'sets', v)} />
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
  {key:'live',label:'Allenamento',icon:'barbell-outline',iconOn:'barbell'},
  {key:'progress',label:'Progressi',icon:'stats-chart-outline',iconOn:'stats-chart'},
  {key:'tools',label:'Altro',icon:'settings-outline',iconOn:'settings'}
];

export function TabBar({tab, onChange, liveActive, bottomInset}:any) {
  return <View style={[S.nav,{paddingBottom:Math.max(bottomInset, 8)}]}>
    {TABS.map(t=>{
      const on = tab === t.key;
      return <TouchableOpacity key={t.key} style={S.tab} onPress={()=>onChange(t.key)} accessibilityRole="tab" accessibilityState={{selected:on}}>
        <Icon name={on ? t.iconOn : t.icon} size={23} color={on ? C.accent : C.muted} />
        <Text style={[S.tabText, on && S.tabTextActive]} numberOfLines={1}>{t.label}</Text>
        {t.key === 'live' && liveActive && <View style={S.tabDot} />}
      </TouchableOpacity>;
    })}
  </View>;
}

export function RestBar({seconds, finished, onAdd, onSkip, onOpen}:any) {
  return <TouchableOpacity activeOpacity={0.9} onPress={onOpen} style={[S.restBar, finished && S.restBarDone]}>
    <Icon name={finished ? 'flash' : 'timer-outline'} size={22} color={finished ? C.accentInk : C.accent} />
    {finished
      ? <Text style={[S.restTime,{color:C.accentInk,fontSize:18,flex:1}]}>Recupero finito: vai!</Text>
      : <View style={{flex:1}}><Text style={S.restTime}>{fmt(seconds)}</Text><Text style={S.restLabel}>recupero</Text></View>}
    {!finished && <>
      <TouchableOpacity style={S.restBtn} onPress={()=>onAdd(-15)}><Text style={S.restBtnText}>−15</Text></TouchableOpacity>
      <TouchableOpacity style={S.restBtn} onPress={()=>onAdd(15)}><Text style={S.restBtnText}>+15</Text></TouchableOpacity>
    </>}
    <TouchableOpacity style={[S.restBtn, finished && {backgroundColor:C.accentInk}]} onPress={onSkip}><Text style={S.restBtnText}>{finished ? 'OK' : 'Salta'}</Text></TouchableOpacity>
  </TouchableOpacity>;
}

// ---------- Cronometro serie a tempo ----------
/** Pannello grande del cronometro: 3″ di preparazione, conto alla rovescia (o cronometro libero), pausa, +/−10″, stop. */
export function SetClockPanel({clock, view, onPause, onResume, onAdd, onStop, onCancel}:any) {
  if (!clock) return null;
  const prep = view.phase === 'prep';
  const paused = !!clock.pausedAt;
  const big = prep ? String(view.seconds) : fmt(view.seconds);
  const label = prep ? 'Pronti…' : paused ? 'In pausa' : clock.target ? `mancano · obiettivo ${fmt(clock.target)}` : 'cronometro';
  return <View style={{marginTop:12, padding:14, borderRadius:16, backgroundColor:C.surface2, borderWidth:2, borderColor:C.accent}}>
    <Text style={S.tiny}>{clock.name.toUpperCase()} · SERIE {clock.set+1}</Text>
    <Text style={{fontSize:64, fontWeight:'900', color:prep ? C.warnText : C.accent, textAlign:'center', fontVariant:['tabular-nums']}}>{big}</Text>
    <Text style={[S.muted,{textAlign:'center'}]}>{label}</Text>
    {!!clock.target && <View style={{height:8, borderRadius:4, backgroundColor:C.border, marginTop:10, overflow:'hidden'}}>
      <View style={{height:8, width:`${Math.round(view.progress*100)}%`, backgroundColor:C.accent}} />
    </View>}
    <View style={[S.rowNoWrap,{marginTop:12}]}>
      <Btn flex small variant="secondary" icon={paused ? 'play' : 'pause'} text={paused ? 'Riprendi' : 'Pausa'} onPress={paused ? onResume : onPause} />
      <Btn flex small variant="secondary" text="−10″" onPress={()=>onAdd(-10)} />
      <Btn flex small variant="secondary" text="+10″" onPress={()=>onAdd(10)} />
    </View>
    <View style={S.rowNoWrap}>
      <Btn flex small icon="checkmark" text={prep ? 'Stop' : `Stop e salva ${fmt(view.elapsed)}`} onPress={onStop} />
      <Btn flex small variant="ghost" icon="close" text="Annulla" onPress={onCancel} />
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

export function SetTable({mode, log, prevText, showRpe, onUpdate, onToggle, onCycle, onCopyPrev, onTimer, timerSet = -1}:any) {
  const cols = setColumns(mode);
  const timed = !!onTimer && cols.some((c:any)=>c.duration);
  let n = 0;
  return <View>
    <View style={S.setHead}>
      <Text style={[S.setHeadText,{width:30}]}>#</Text>
      <Text style={[S.setHeadText,{width:66}]}>PRIMA</Text>
      {cols.map((c:any)=><Text key={c.key} style={[S.setHeadText,{flex:1}]}>{c.duration ? 'TEMPO (sec)' : c.label}</Text>)}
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
        {timed && <TouchableOpacity onPress={()=>onTimer(i)} disabled={x.done} style={[S.checkBtn, {marginRight:4}, timerSet===i && {backgroundColor:C.accent}, x.done && {opacity:0.3}]} accessibilityLabel="Avvia cronometro">
          <Icon name={timerSet===i ? 'stop' : 'play'} size={22} color={timerSet===i ? C.accentInk : C.accent} />
        </TouchableOpacity>}
        <TouchableOpacity onPress={()=>onToggle(i)} style={[S.checkBtn, x.done && S.checkBtnDone]} accessibilityLabel="Serie fatta">
          <Icon name="checkmark" size={24} color={x.done ? C.accentInk : C.muted} />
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

export function WodPanel({block, run, onStart, onPause, onReset, onRound, onExtra, onFinish, onShowMove}:any) {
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
    if (!pre && c.remaining > 0 && Math.ceil(c.remaining) === 10 && wod.format !== 'tabata') cue(`10-${Math.floor(c.remaining)}`, 'Dieci secondi');
  }
  const score = (wod.format === 'amrap' || wod.format === 'rounds' || wod.format === 'for_time') ? `${run?.rounds || 0} round${run?.extra ? ` + ${run.extra} rip.` : ''}` : '';
  const big = pre ? String(Math.ceil(-e)) : c.display;
  const isRest = c.phase === 'rest';
  return <View style={[S.targetBox,{marginTop:12, borderColor:C.accent}]}>
    <Text style={[S.tiny,{letterSpacing:0.8}]}>{wod.format.toUpperCase().replace('_',' ')}</Text>
    <Text style={S.itemTitle}>{wodLabel(wod)}</Text>
    <View style={{alignItems:'center', marginVertical:10}}>
      <Text style={{fontSize:64, fontWeight:'900', color: isRest ? C.warnText : C.accent, fontVariant:['tabular-nums']}}>{big}</Text>
      <Text style={[S.muted,{fontWeight:'800'}]}>{pre ? 'Si parte…' : run?.finished ? 'Finito' : c.minuteLabel ? `${c.minuteLabel}${isRest ? ' · RIPOSO' : ''}` : wod.format === 'amrap' ? 'tempo rimasto' : 'tempo'}</Text>
    </View>
    {!!score && <View style={[S.between,{marginBottom:6}]}>
      <TouchableOpacity onPress={()=>onRound(-1)} style={S.metricStep}><Text style={S.metricStepText}>−</Text></TouchableOpacity>
      <View style={{alignItems:'center'}}><Text style={{fontSize:28, fontWeight:'900', color:C.text}}>{run?.rounds || 0}</Text><Text style={S.tiny}>round completati</Text></View>
      <TouchableOpacity onPress={()=>{ onRound(1); Vibration.vibrate(40); }} style={[S.metricStep,{backgroundColor:C.accent, width:64}]}><Text style={[S.metricStepText,{color:C.accentInk}]}>+1</Text></TouchableOpacity>
    </View>}
    {!!score && <View style={[S.row,{marginTop:0, justifyContent:'center'}]}>
      <Text style={S.muted}>Ripetizioni extra: {run?.extra || 0}</Text>
      <Btn small variant="secondary" text="+1" onPress={()=>onExtra(1)} /><Btn small variant="secondary" text="+5" onPress={()=>onExtra(5)} /><Btn small variant="ghost" text="0" onPress={()=>onExtra(-(run?.extra || 0))} />
    </View>}
    <View style={S.rowNoWrap}>
      {!run?.finished && (running
        ? <Btn flex variant="secondary" icon="pause" text="Pausa" onPress={onPause} />
        : <Btn flex icon="play" text={e > 0 ? 'Riprendi' : 'Via!'} onPress={onStart} />)}
      {e > 0 && !run?.finished && <Btn flex icon="flag" text={wod.format === 'for_time' || wod.format === 'rounds' ? 'Finito!' : 'Termina'} onPress={()=>onFinish(false)} />}
      {(e > 0 || run?.finished) && <Btn variant="ghost" icon="refresh" onPress={onReset} />}
    </View>
    {!!score && run?.finished && <Text style={[S.body,{marginTop:8,textAlign:'center'}]}>Punteggio salvato: <Text style={S.accentText}>{score}{wod.format === 'for_time' ? ` · ${fmt(e)}` : ''}</Text></Text>}
    <Text style={[S.sectionSub,{marginTop:12}]}>Movimenti</Text>
    {moves.map((m:any, i:number)=>{ const on = c.movement === i && !pre && running;
      return <TouchableOpacity key={i} onPress={()=>onShowMove(m)} style={[S.exRow,{paddingVertical:8, alignItems:'center', borderRadius:12, paddingHorizontal:6}, on && {backgroundColor:C.accentDim}]}>
        <View style={[S.exPlaceholder,{width:48,height:48,overflow:'hidden'}]}><FigureStill block={m} /></View>
        <View style={{flex:1}}>
          <Text style={[S.itemTitle, on && {color:C.accent}]}>{m.reps ? `${m.reps} · ` : ''}{m.exerciseName}</Text>
          {(!!m.weight || !!m.notes) && <Text style={S.tiny}>{[m.weight, m.notes].filter(Boolean).join(' · ')}</Text>}
          {toArray(m.alternatives).length > 0 && <Text style={S.tiny} numberOfLines={2}>Alternative: {toArray(m.alternatives).join(' · ')}</Text>}
        </View>
        <Icon name="play-circle-outline" color={C.muted} />
      </TouchableOpacity>; })}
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
