// Corsa all'aperto: schermata dell'ambiente "Corsa" (Home e Allenamento) e dettaglio di una corsa.
import React, { useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { C, S } from '../theme';
import { Btn, Card, ChipRow, ColumnChart, DateField, Empty, Field, Icon, NumStep, RouteMap, Segmented, SettingToggle, Sheet, Warn } from '../components';
import { RUN_KINDS, RUN_PRESETS, STEP_KINDS, describeWorkout, normalizeRunWorkout, runPlanLabel, runStepView, runSteps, stepAmount, stepLabel, workPace, workoutEstimate } from '../runplan';
import { RUN_EFFORTS, cleanTrack, cumulative, currentPace, formatDate, formatDuration, formatPace, kmSplits, runStats, toArray, todayKey, txt } from '../logic';

const km2 = (n:number) => (Number(n) || 0).toFixed(2).replace('.', ',');

function Big({value, label, accent}:any) {
  return <View style={{flex:1,alignItems:'center'}}>
    <Text style={{fontSize:30,fontWeight:'900',color:accent ? C.accent : C.text,fontVariant:['tabular-nums']}} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    <Text style={S.tiny}>{label}</Text>
  </View>;
}

function Splits({splits}:any) {
  const l = toArray(splits); if (!l.length) return null;
  const max = Math.max(...l), min = Math.min(...l);
  return <View style={{marginTop:10}}>
    <Text style={S.sectionSub}>Km parziali</Text>
    {l.map((s:number,i:number)=><View key={i} style={S.barRow}>
      <Text style={S.barLabel}>km {i+1}</Text>
      <View style={S.barTrack}><View style={[S.barFill,{width:`${Math.max(15, 100 - (s - min) / Math.max(1, max - min) * 60)}%`, opacity: s === min ? 1 : 0.6}]} /></View>
      <Text style={S.barValue}>{formatPace(s)}</Text>
    </View>)}
  </View>;
}

/** Numeri, record ed elenco delle corse: nella Home Corsa e in Progressi. */
export function renderRunStats(ctx:any):any {
  const {envHistory, setSheet, showAll, setShowAll, settings, setSettings} = ctx;
  const st = runStats(envHistory); const goal = Number(settings.runWeeklyKm) || 0;
  return <View>
    <View style={S.kpis}>
      <View style={S.kpi}><Text style={S.kpiValue}>{String(st.monthKm).replace('.', ',')}</Text><Text style={S.kpiLabel}>km nel mese</Text></View>
      <View style={S.kpi}><Text style={S.kpiValue}>{st.count}</Text><Text style={S.kpiLabel}>corse</Text></View>
      <View style={S.kpi}><Text style={S.kpiValue}>{String(st.totalKm).replace('.', ',')}</Text><Text style={S.kpiLabel}>km totali</Text></View>
    </View>
    <Card title="Km per settimana"><ColumnChart data={st.weeks.map((w:any)=>({...w, highlight: goal > 0 && w.value >= goal, display: w.value ? String(w.value).replace('.', ',') : ''}))} />
      <NumStep label="Obiettivo settimanale" value={goal} text={goal ? `${goal} km` : 'nessuno'} onMinus={()=>setSettings((x:any)=>({...x, runWeeklyKm:Math.max(0, goal - 5)}))} onPlus={()=>setSettings((x:any)=>({...x, runWeeklyKm:Math.min(200, goal + 5)}))} />
      {goal > 0 && <Text style={S.tiny}>{st.weekKm >= goal ? 'Obiettivo di questa settimana raggiunto.' : `Questa settimana mancano ${String(Math.round((goal - st.weekKm) * 10) / 10).replace('.', ',')} km.`} In giallo le settimane con obiettivo raggiunto.</Text>}
    </Card>
    <Card title="Record" right={<Icon name="trophy-outline" color={C.gold} />}>
      {!st.count && <Text style={S.muted}>I record compaiono dopo la prima corsa con GPS.</Text>}
      {RUN_EFFORTS.map(e=>{ const b = st.best[e.m]; return b ? <TouchableOpacity key={e.m} onPress={()=>setSheet({type:'run', id:b.id})} style={[S.between,{paddingVertical:8,borderBottomWidth:1,borderBottomColor:C.border}]}>
        <Text style={S.itemTitle}>{e.label}</Text>
        <Text style={S.body}><Text style={S.accentText}>{formatDuration(b.sec)}</Text> · {formatPace(b.sec / (e.m/1000))}/km · {formatDate(b.date)}</Text>
      </TouchableOpacity> : null; })}
      {!!st.longest && <View style={[S.between,{paddingVertical:8}]}><Text style={S.itemTitle}>Corsa più lunga</Text><Text style={S.body}><Text style={S.accentText}>{km2(st.longest.km)} km</Text> · {formatDate(st.longest.date)}</Text></View>}
    </Card>
    <Card title="Le mie corse">
      {!st.count && <Empty icon="footsteps-outline" text="Nessuna corsa salvata." />}
      {(showAll.runs ? st.runs : st.runs.slice(0, 15)).map((r:any)=><TouchableOpacity key={r.id} onPress={()=>setSheet({type:'run', id:r.id})} style={S.listItem}>
        <View style={S.between}>
          <Text style={S.itemTitle}>{km2(r.run.distanceKm)} km · {formatDuration(r.run.durationSec)}</Text>
          <Text style={S.accentText}>{formatPace(r.run.paceSecPerKm)}/km</Text>
        </View>
        <Text style={S.muted}>{formatDate(r.date)}{r.run.planLabel ? ` · ${r.run.planLabel}` : ''}{r.run.manual ? ' · manuale' : ''}{r.run.elevGainM ? ` · +${r.run.elevGainM} m` : ''}{r.effort ? ` · sforzo ${r.effort}/10` : ''}</Text>
        {!!toArray(r.prs).length && <Text style={[S.tiny,{color:C.gold}]}>Record: {r.prs.map((p:any)=>`${p.type} ${p.value}`).join(' · ')}</Text>}
      </TouchableOpacity>)}
      {st.count > 15 && !showAll.runs && <Btn small variant="secondary" text={`Mostra tutte (${st.count})`} onPress={()=>setShowAll({...showAll, runs:true})} />}
    </Card>
  </View>;
}

/** Tratto in corso: cosa fare adesso, quanto manca, cosa viene dopo. */
function StepBanner({run, sec, dist, onSkip}:any) {
  const steps = runSteps(run.plan); if (!steps.length) return null;
  const v = runStepView(steps, run.progress, sec, dist); const guided = run.plan?.kind === 'workout';
  if (v.done) return <Card style={{borderColor:C.accent}}><Text style={[S.h2,{textAlign:'center'}]}>{guided ? 'Allenamento completato' : 'Obiettivo raggiunto'}</Text><Text style={[S.muted,{textAlign:'center'}]}>Puoi continuare a correre oppure premere Fine.</Text></Card>;
  const s = v.step!; const color = s.kind === 'rest' ? C.warnText : C.accent;
  return <Card style={{borderColor:color, borderWidth:2}}>
    <Text style={[S.tiny,{textAlign:'center'}]}>{guided ? `TRATTO ${(run.progress?.i || 0) + 1} DI ${steps.length}` : 'OBIETTIVO'}</Text>
    <Text style={[S.h2,{textAlign:'center',fontSize:24}]}>{guided ? s.label : runPlanLabel(run.plan)}</Text>
    <Text style={{fontSize:52,fontWeight:'900',color,textAlign:'center',fontVariant:['tabular-nums']}} numberOfLines={1} adjustsFontSizeToFit>{v.leftText}</Text>
    <Text style={[S.muted,{textAlign:'center'}]}>mancano{s.paceSec ? ` · passo ${formatPace(s.paceSec)}/km` : ''}</Text>
    <View style={[S.barTrack,{height:8,flex:0,marginTop:8}]}><View style={[S.barFill,{height:8,width:`${Math.round(v.progress * 100)}%`,backgroundColor:color}]} /></View>
    {guided && <View style={[S.between,{marginTop:8}]}>
      <Text style={[S.body,{flex:1}]}>{v.next ? `Poi: ${v.next.label.toLowerCase()}, ${stepAmount(v.next)}` : 'Ultimo tratto'}</Text>
      <Btn small variant="secondary" voice="salta" icon="play-skip-forward" text="Salta" onPress={onSkip} />
    </View>}
  </Card>;
}

const pace5 = (cur:number, d:number) => !cur ? (d < 0 ? 330 : 360) : cur + d > 720 || cur + d < 180 ? 0 : cur + d;
/** Scelta della corsa: libera, a obiettivo oppure un allenamento a tratti. */
function PlanPicker({ctx}:any) {
  const {runPlan:p, setRunPlan, settings, setSettings, setSheet, importFile, exportRunRequest} = ctx;
  const mine = toArray(settings.runWorkouts).map((x:any,i:number)=>normalizeRunWorkout(x, i)).filter(Boolean);
  const kind = p.kind; const [open, setOpen] = useState(false); const listOpen = open || kind === 'workout';
  const row = (w:any, own:boolean) => { const on = kind === 'workout' && p.workout?.id === w.id; const est = workoutEstimate(w);
    return <TouchableOpacity key={w.id} onPress={()=>setRunPlan({kind:'workout', workout:w})} accessibilityRole="radio" accessibilityState={{selected:on}} style={[S.listItem, on && {borderColor:C.accent, borderWidth:2}]}>
      <View style={S.between}>
        <View style={{flex:1}}>
          <Text style={S.itemTitle}>{w.name}</Text>
          <Text style={S.muted}>circa {est.min} min · {String(est.km).replace('.', ',')} km</Text>
        </View>
        <Icon name={on ? 'radio-button-on' : 'radio-button-off'} size={24} color={on ? C.accent : C.muted} />
      </View>
      {on && <>
        {!!w.info && <Text style={[S.body,{marginTop:6}]}>{w.info}</Text>}
        <Text style={[S.muted,{marginTop:4}]}>{describeWorkout(w)}</Text>
        <View style={S.row}><Btn small variant="secondary" icon="create-outline" text={own ? 'Modifica' : 'Personalizza'} onPress={()=>setSheet({type:'runedit', workout: own ? w : {...w, id:'', name:w.name}})} /></View>
      </>}
    </TouchableOpacity>; };
  return <Card title="Che corsa fai oggi?">
    <Segmented options={RUN_KINDS} value={listOpen ? 'workout' : kind} onChange={(k:string)=>{ if (k === 'workout') { setOpen(true); if (p.workout) setRunPlan({kind:k}); } else { setOpen(false); setRunPlan({kind:k}); } }} />
    {!listOpen && kind === 'distance' && <NumStep label="Distanza" value={p.km} text={`${String(p.km).replace('.', ',')} km`} onMinus={()=>setRunPlan({km:Math.max(1, p.km - (p.km > 10 ? 1 : 0.5))})} onPlus={()=>setRunPlan({km:p.km + (p.km >= 10 ? 1 : 0.5)})} />}
    {!listOpen && kind === 'time' && <NumStep label="Durata" value={p.min} text={`${p.min} min`} onMinus={()=>setRunPlan({min:Math.max(5, p.min - 5)})} onPlus={()=>setRunPlan({min:p.min + 5})} />}
    {!listOpen && <NumStep label="Passo obiettivo" value={p.paceSec} text={p.paceSec ? `${formatPace(p.paceSec)}/km` : 'nessuno'} onMinus={()=>setRunPlan({paceSec:pace5(p.paceSec, -5)})} onPlus={()=>setRunPlan({paceSec:pace5(p.paceSec, 5)})} />}
    {!listOpen && !!p.paceSec && <View style={S.between}><Text style={[S.tiny,{flex:1}]}>La voce ti avvisa se vai più forte o più piano di 15 secondi al km.</Text><TouchableOpacity onPress={()=>setRunPlan({paceSec:0})} hitSlop={10}><Text style={S.linkText}>Togli</Text></TouchableOpacity></View>}
    {!listOpen && <SettingToggle label="Pausa automatica quando ti fermi (semafori)" value={!!settings.runAutoPause} onPress={()=>setSettings((x:any)=>({...x, runAutoPause:!x.runAutoPause}))} />}
    {listOpen && <>
      <Btn icon="add" text="Crea il tuo allenamento" onPress={()=>setSheet({type:'runedit', workout:null})} />
      <View style={S.rowNoWrap}>
        <Btn flex small variant="secondary" icon="sparkles-outline" text="Chiedi all’AI" onPress={exportRunRequest} />
        <Btn flex small variant="secondary" icon="download-outline" text="Importa" onPress={importFile} />
      </View>
      {mine.length > 0 && <><Text style={S.sectionSub}>I miei allenamenti</Text>{mine.map((w:any)=>row(w, true))}</>}
      <Text style={S.sectionSub}>Pronti all’uso</Text>
      {RUN_PRESETS.map(w=>row(w, false))}
    </>}
  </Card>;
}

const EMPTY_WORKOUT = {id:'', name:'', info:'', blocks:[{repeat:1, steps:[{kind:'warmup', sec:600}]}, {repeat:6, steps:[{kind:'work', m:400}, {kind:'rest', sec:90}]}, {repeat:1, steps:[{kind:'cooldown', sec:300}]}]};
/** Crea o modifica un allenamento di corsa: blocchi ripetuti, ognuno con i suoi tratti. */
export function RunEditor({ctx}:any) {
  const {sheet, setSheet, saveRunWorkout, deleteRunWorkout} = ctx;
  const [w, setW] = useState<any>(()=>JSON.parse(JSON.stringify(sheet?.workout || EMPTY_WORKOUT)));
  const change = (fn:(c:any)=>void) => setW((x:any)=>{ const c = JSON.parse(JSON.stringify(x)); fn(c); return c; });
  const secStep = (v:number, up:boolean) => { const d = up ? (v >= 300 ? 60 : v >= 60 ? 15 : 5) : (v > 300 ? 60 : v > 60 ? 15 : 5); return Math.max(5, v + (up ? d : -d)); };
  const mStep = (v:number, up:boolean) => { const d = up ? (v >= 5000 ? 1000 : v >= 1000 ? 500 : 100) : (v > 5000 ? 1000 : v > 1000 ? 500 : 100); return Math.max(100, v + (up ? d : -d)); };
  const name = txt(w.name).trim(); const est = workoutEstimate(w);
  ctx.voiceScreen.current = {type:'runedit', save:()=>{ if (!w.blocks.length || !saveRunWorkout({...w, name: name || 'Il mio allenamento'})) return false; setSheet(null); return true; }};
  const iconBtn = (icon:any, label:string, onPress:()=>void, off = false) => <TouchableOpacity onPress={onPress} disabled={off} accessibilityLabel={label} style={[S.metricStep, off && {opacity:0.3}]}><Icon name={icon} size={18} color={icon === 'trash-outline' ? C.danger : C.text} /></TouchableOpacity>;
  return <Sheet visible title={w.id ? 'Modifica allenamento' : 'Nuovo allenamento di corsa'} onClose={()=>setSheet(null)}
    footer={<View style={{gap:6}}><Text style={[S.muted,{textAlign:'center'}]}>circa {est.min} min · {String(est.km).replace('.', ',')} km</Text>
      <View style={{flexDirection:'row',gap:8}}>{!!w.id && <Btn variant="danger" icon="trash-outline" onPress={()=>deleteRunWorkout(w)} />}<Btn flex voice="salva" icon="save-outline" text="Salva" disabled={!w.blocks.length} onPress={()=>{ if (saveRunWorkout({...w, name: name || 'Il mio allenamento'})) setSheet(null); }} /></View></View>}>
    <Field label="Nome" value={w.name} placeholder="Es. 6 × 800 m del martedì" onChange={(v:string)=>change(c=>{ c.name = v; })} />
    <Field label="Nota" value={w.info || ''} onChange={(v:string)=>change(c=>{ c.info = v; })} />
    {w.blocks.map((b:any, bi:number)=><View key={bi} style={[S.targetBox,{marginTop:12}]}>
      <View style={S.between}>
        <Text style={[S.itemTitle,{flex:1}]}>Blocco {bi+1}</Text>
        <View style={{flexDirection:'row',gap:4}}>
          {iconBtn('arrow-up', 'Sposta su', ()=>change(c=>{ c.blocks.splice(bi-1, 0, c.blocks.splice(bi, 1)[0]); }), bi === 0)}
          {iconBtn('arrow-down', 'Sposta giù', ()=>change(c=>{ c.blocks.splice(bi+1, 0, c.blocks.splice(bi, 1)[0]); }), bi === w.blocks.length-1)}
          {iconBtn('trash-outline', 'Elimina blocco', ()=>change(c=>{ c.blocks.splice(bi, 1); }))}
        </View>
      </View>
      <NumStep label="Ripeti" value={b.repeat} text={b.repeat === 1 ? '1 volta' : `${b.repeat} volte`} onMinus={()=>change(c=>{ c.blocks[bi].repeat = Math.max(1, b.repeat-1); })} onPlus={()=>change(c=>{ c.blocks[bi].repeat = Math.min(50, b.repeat+1); })} />
      {b.steps.map((s:any, si:number)=>{ const set = (patch:any) => change(c=>{ c.blocks[bi].steps[si] = {...c.blocks[bi].steps[si], ...patch}; }); const byM = !!s.m;
        return <View key={si} style={{borderTopWidth:1,borderTopColor:C.border,marginTop:8,paddingTop:8}}>
          <View style={S.between}><Text style={[S.body,{flex:1,fontWeight:'900',color:s.kind === 'rest' ? C.warnText : C.accent}]}>{stepLabel(s.kind)}</Text>
            {b.steps.length > 1 && iconBtn('trash-outline', 'Elimina tratto', ()=>change(c=>{ c.blocks[bi].steps.splice(si, 1); }))}</View>
          <ChipRow options={STEP_KINDS} value={s.kind} onChange={(k:string)=>set({kind:k})} style={{marginTop:4}} />
          <Segmented style={{marginTop:8,marginBottom:0}} options={[{value:'sec', label:'A tempo'}, {value:'m', label:'A distanza'}]} value={byM ? 'm' : 'sec'} onChange={(k:string)=>set(k === 'm' ? {m:400, sec:undefined} : {sec:60, m:undefined})} />
          <NumStep label={byM ? 'Distanza' : 'Durata'} value={byM ? s.m : s.sec} text={byM ? stepAmount(s) : formatDuration(s.sec)}
            onMinus={()=>set(byM ? {m:mStep(s.m, false)} : {sec:secStep(s.sec, false)})} onPlus={()=>set(byM ? {m:mStep(s.m, true)} : {sec:secStep(s.sec, true)})} />
          <NumStep label="Passo" value={s.paceSec || 0} text={s.paceSec ? `${formatPace(s.paceSec)}/km` : 'libero'} onMinus={()=>set({paceSec:pace5(s.paceSec || 0, -5)})} onPlus={()=>set({paceSec:pace5(s.paceSec || 0, 5)})} onClear={s.paceSec ? ()=>set({paceSec:0}) : undefined} />
        </View>; })}
      <View style={S.row}><Btn small variant="secondary" icon="add" text="Tratto" onPress={()=>change(c=>{ const l = c.blocks[bi].steps; l.push(l[l.length-1]?.kind === 'work' ? {kind:'rest', sec:90} : {kind:'work', sec:60}); })} /></View>
    </View>)}
    <View style={S.row}><Btn flex variant="secondary" icon="add" text="Aggiungi blocco" onPress={()=>change(c=>{ c.blocks.push({repeat:1, steps:[{kind:'steady', sec:600}]}); })} /></View>
  </Sheet>;
}

/** Sforzo (1-10) e nota. La nota si salva quando esci dal campo. */
function RunFeel({w, onSave}:any) {
  const [note, setNote] = useState(txt(w.note));
  return <View style={{marginTop:12}}>
    <Text style={S.sectionSub}>Com’è andata? Sforzo da 1 a 10</Text>
    <View style={{flexDirection:'row',gap:4}}>{[1,2,3,4,5,6,7,8,9,10].map(n=>{ const on = w.effort === n; return <TouchableOpacity key={n} onPress={()=>onSave({effort: on ? undefined : n})} accessibilityLabel={`Sforzo ${n}`} style={{flex:1,height:44,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:on ? C.accent : C.raised}}><Text style={{fontWeight:'900',color:on ? C.accentInk : C.text}}>{n}</Text></TouchableOpacity>; })}</View>
    <Text style={[S.label,{marginTop:8}]}>Nota</Text>
    <TextInput style={[S.input,S.multi]} multiline value={note} onChangeText={setNote} onBlur={()=>onSave({note:note.trim()})} placeholder="Gambe, meteo, scarpe…" placeholderTextColor={C.faint} />
  </View>;
}

export function renderRun(ctx:any):any {
  const {skipRun, gpsSignal, runPlan, activeRun, runMoving, startRun, pauseRun, resumeRun, finishRun, addManualRun, envHistory, setSheet, manualDraft, setManualDraft, activeWorkout} = ctx;
  if (activeRun) {
    const pts = cleanTrack(activeRun.points); const c = cumulative(pts); const dist = (c[c.length-1] || 0) / 1000;
    const mov = runMoving(); const avg = dist > 0.05 ? mov / dist : 0; const cur = activeRun.pausedAt ? 0 : currentPace(activeRun.points, 30, mov);
    const paused = !!activeRun.pausedAt; const sig = gpsSignal(); const lost = sig ? sig.age > 15 : pts.length > 0;
    return <View>
      <View style={[S.heroCard, paused && {backgroundColor:C.raised}]}>
        <Text style={[S.heroKicker, paused && {color:C.warnText, opacity:1}]}>{paused ? (activeRun.autoPaused ? 'Pausa automatica: riparte da sola' : 'In pausa') : activeRun.plan?.kind === 'workout' ? activeRun.plan.workout.name : 'Corsa in corso'}</Text>
        <Text style={{fontSize:64,fontWeight:'900',color:paused ? C.text : C.accentInk,fontVariant:['tabular-nums'],textAlign:'center'}} numberOfLines={1} adjustsFontSizeToFit>{formatDuration(mov)}</Text>
        <Text style={{fontSize:44,fontWeight:'900',color:paused ? C.text : C.accentInk,textAlign:'center',fontVariant:['tabular-nums']}}>{km2(dist)} <Text style={{fontSize:20}}>km</Text></Text>
      </View>
      <StepBanner run={activeRun} sec={mov} dist={activeRun.distM || dist * 1000} onSkip={skipRun} />
      <Card>
        <View style={{flexDirection:'row'}}>
          <Big value={formatPace(cur)} label="passo attuale /km" accent />
          <Big value={formatPace(avg)} label="passo medio /km" />
        </View>
        {!pts.length && <Text style={[S.muted,{textAlign:'center',marginTop:8}]}>Cerco il segnale GPS: meglio partire all’aperto, lontano dagli edifici.</Text>}
        {!!pts.length && !paused && lost && <Warn icon="warning-outline" text="Segnale GPS perso: il tempo continua, la distanza riprende appena torna." />}
        {!!sig && !lost && !paused && <Text style={[S.tiny,{textAlign:'center',marginTop:6}]}>GPS {sig.acc <= 10 ? 'buono' : sig.acc <= 25 ? 'discreto' : 'debole'} (±{sig.acc} m)</Text>}
        {activeRun.foregroundOnly && <Text style={[S.tiny,{textAlign:'center',marginTop:6,color:C.warnText}]}>GPS solo con l’app aperta: lascia lo schermo acceso.</Text>}
        <View style={S.rowNoWrap}>
          {paused ? <Btn flex voice="riprendi" icon="play" text="Riprendi" onPress={resumeRun} /> : <Btn flex variant="secondary" voice="pausa" icon="pause" text="Pausa" onPress={pauseRun} />}
          <Btn flex voice={paused ? 'salva corsa' : 'fine corsa'} variant="secondary" icon="flag" text="Fine" onPress={finishRun} />
        </View>
        <RouteMap route={pts} />
        <Splits splits={kmSplits(pts)} />
      </Card>
    </View>;
  }
  const st = runStats(envHistory); const goal = Number(ctx.settings.runWeeklyKm) || 0;
  return <View>
    <View style={S.heroCard}>
      <Text style={S.heroKicker}>{goal ? `Obiettivo ${goal} km a settimana` : 'Corsa all’aperto'}</Text>
      <Text style={S.heroTitle}>{st.weekKm || goal ? `${String(st.weekKm).replace('.', ',')}${goal ? ` di ${goal}` : ''} km questa settimana` : 'Pronto a correre?'}</Text>
      <Text style={S.heroSub}>{runPlan.kind === 'workout' ? describeWorkout(runPlan.workout) : 'La voce ti dice tempo e passo a ogni km.'}</Text>
      <TouchableOpacity style={S.heroBtn} onPress={()=>startRun(runPlan)}><Icon name="play" color={C.voice} size={20} /><Text style={[S.heroBtnText,{flexShrink:1}]} numberOfLines={2}>{runPlan.kind === 'free' && !runPlan.paceSec ? 'Inizia corsa' : `Inizia: ${runPlanLabel(runPlan)}`}</Text></TouchableOpacity>
    </View>
    <PlanPicker ctx={ctx} />
    {renderRunStats(ctx)}
    <Card title="Aggiungi corsa senza GPS">
      <Text style={S.muted}>Tapis roulant o corsa registrata con un’altra app.</Text>
      <View style={{flexDirection:'row',gap:8}}>
        <Field style={{flex:1}} label="Km" numeric value={manualDraft.runKm || ''} onChange={(v:string)=>setManualDraft({...manualDraft, runKm:v})} placeholder="5,2" />
        <Field style={{flex:1}} label="Tempo" value={manualDraft.runTime || ''} onChange={(v:string)=>setManualDraft({...manualDraft, runTime:v})} placeholder="28:30" />
      </View>
      <DateField label="Data" value={manualDraft.runDate} onChange={(v:string)=>setManualDraft({...manualDraft, runDate:v})} />
      <View style={S.row}><Btn flex variant="secondary" icon="add" text="Aggiungi corsa" onPress={()=>{ if (addManualRun(manualDraft.runKm || '', manualDraft.runTime || '', manualDraft.runDate || todayKey())) setManualDraft({...manualDraft, runKm:'', runTime:'', runDate:''}); }} /></View>
    </Card>
  </View>;
}

/** Dettaglio di una corsa salvata. */
export function renderRunSheet(ctx:any):any {
  const {sheet, setSheet, history, exportGPX, deleteWorkout, updateRunInfo} = ctx;
  const w = toArray(history).find((h:any)=>h.id === sheet?.id && h.run);
  if (!w) return null;
  const r = w.run; const pace = workPace(r.laps);
  const before = r.planId && pace ? toArray(history).filter((h:any)=>h.run?.planId === r.planId && h.id !== w.id && new Date(h.date).getTime() < new Date(w.date).getTime()).sort((a:any,b:any)=>new Date(b.date).getTime() - new Date(a.date).getTime())[0] : null;
  const beforePace = before ? workPace(before.run.laps) : 0;
  return <Sheet visible title={`${r.planId ? w.dayName : 'Corsa'} · ${formatDate(w.date)}`} onClose={()=>setSheet(null)}>
    <View style={{flexDirection:'row',marginBottom:6}}>
      <Big value={km2(r.distanceKm)} label="km" accent />
      <Big value={formatDuration(r.durationSec)} label="tempo" />
      <Big value={formatPace(r.paceSecPerKm)} label="passo /km" />
    </View>
    {toArray(w.prs).length > 0 && <View style={[S.warn,{borderColor:C.gold,backgroundColor:C.surface2,marginTop:0,marginBottom:8}]}><Icon name="trophy" color={C.gold} /><Text style={[S.warnText,{color:C.text}]}>Nuovo record: {w.prs.map((p:any)=>`${p.type} ${p.value}`).join(' · ')}</Text></View>}
    {!!r.elevGainM && <Text style={[S.muted,{textAlign:'center'}]}>Dislivello +{r.elevGainM} m</Text>}
    {toArray(r.route).length > 1 && <RouteMap route={r.route} height={220} />}
    {toArray(r.laps).length > 0 && <View style={{marginTop:10}}>
      <Text style={S.sectionSub}>Tratti dell’allenamento</Text>
      {!!pace && <Text style={S.body}>Passo medio dei tratti veloci: <Text style={S.accentText}>{formatPace(pace)}/km</Text>{beforePace ? ` (${pace === beforePace ? 'come' : pace < beforePace ? `${beforePace - pace}″ più veloce` : `${pace - beforePace}″ più lento`} l’ultima volta)` : ''}</Text>}
      {r.laps.map((l:any,i:number)=><View key={i} style={[S.between,{paddingVertical:5,borderBottomWidth:1,borderBottomColor:C.border}]}>
        <Text style={[S.body,{flex:1}, l.kind === 'work' && {fontWeight:'900'}]}>{l.label}{l.skipped ? ' (interrotto)' : ''}</Text>
        <Text style={S.muted}>{formatDuration(l.sec)} · {l.m} m{l.m >= 50 ? ` · ${formatPace(l.sec / (l.m / 1000))}/km` : ''}</Text>
      </View>)}
    </View>}
    <Splits splits={r.splits} />
    {Object.keys(r.best || {}).length > 0 && <View style={{marginTop:10}}>
      <Text style={S.sectionSub}>Migliori tratti</Text>
      {RUN_EFFORTS.filter(e=>r.best[e.m]).map(e=><Text key={e.m} style={S.body}>{e.label}: <Text style={S.accentText}>{formatDuration(r.best[e.m])}</Text> ({formatPace(r.best[e.m]/(e.m/1000))}/km)</Text>)}
    </View>}
    <RunFeel key={w.id} w={w} onSave={(p:any)=>updateRunInfo(w.id, p)} />
    <View style={S.row}>
      {toArray(r.route).length > 1 && <Btn flex icon="share-outline" text="Esporta GPX (Strava)" onPress={()=>exportGPX(w)} />}
      <Btn flex variant="danger" icon="trash-outline" text="Elimina" onPress={()=>{ setSheet(null); deleteWorkout(w); }} />
    </View>
    {toArray(r.route).length > 1 && <Text style={[S.tiny,{marginTop:8}]}>Su Strava: dal sito strava.com → “+” → Carica attività → scegli il file GPX.</Text>}
  </Sheet>;
}
