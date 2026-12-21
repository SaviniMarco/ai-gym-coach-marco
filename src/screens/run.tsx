// Corsa all'aperto: schermata dell'ambiente "Corsa" (Home e Allenamento) e dettaglio di una corsa.
import React from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { C, S } from '../theme';
import { Btn, Card, ColumnChart, DateField, Empty, Field, Icon, RouteMap, Sheet } from '../components';
import { RUN_EFFORTS, cleanTrack, cumulative, currentPace, formatDate, formatDuration, formatPace, kmSplits, runStats, toArray, todayKey } from '../logic';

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
  const {envHistory, setSheet, showAll, setShowAll} = ctx;
  const st = runStats(envHistory);
  return <View>
    <View style={S.kpis}>
      <View style={S.kpi}><Text style={S.kpiValue}>{String(st.monthKm).replace('.', ',')}</Text><Text style={S.kpiLabel}>km nel mese</Text></View>
      <View style={S.kpi}><Text style={S.kpiValue}>{st.count}</Text><Text style={S.kpiLabel}>corse</Text></View>
      <View style={S.kpi}><Text style={S.kpiValue}>{String(st.totalKm).replace('.', ',')}</Text><Text style={S.kpiLabel}>km totali</Text></View>
    </View>
    <Card title="Km per settimana"><ColumnChart data={st.weeks.map((w:any)=>({...w, display: w.value ? String(w.value).replace('.', ',') : ''}))} /></Card>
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
        <Text style={S.muted}>{formatDate(r.date)}{r.run.manual ? ' · manuale' : ''}{r.run.elevGainM ? ` · +${r.run.elevGainM} m` : ''}</Text>
      </TouchableOpacity>)}
      {st.count > 15 && !showAll.runs && <Btn small variant="secondary" text={`Mostra tutte (${st.count})`} onPress={()=>setShowAll({...showAll, runs:true})} />}
    </Card>
  </View>;
}

export function renderRun(ctx:any):any {
  const {activeRun, runMoving, startRun, pauseRun, resumeRun, finishRun, addManualRun, envHistory, setSheet, manualDraft, setManualDraft, activeWorkout} = ctx;
  if (activeRun) {
    const pts = cleanTrack(activeRun.points); const c = cumulative(pts); const dist = (c[c.length-1] || 0) / 1000;
    const mov = runMoving(); const avg = dist > 0.05 ? mov / dist : 0; const cur = activeRun.pausedAt ? 0 : currentPace(activeRun.points);
    const paused = !!activeRun.pausedAt;
    return <View>
      <View style={[S.heroCard, paused && {backgroundColor:C.raised}]}>
        <Text style={[S.heroKicker, paused && {color:C.warnText, opacity:1}]}>{paused ? 'In pausa' : 'Corsa in corso'}</Text>
        <Text style={{fontSize:64,fontWeight:'900',color:paused ? C.text : C.accentInk,fontVariant:['tabular-nums'],textAlign:'center'}} numberOfLines={1} adjustsFontSizeToFit>{formatDuration(mov)}</Text>
        <Text style={{fontSize:44,fontWeight:'900',color:paused ? C.text : C.accentInk,textAlign:'center',fontVariant:['tabular-nums']}}>{km2(dist)} <Text style={{fontSize:20}}>km</Text></Text>
      </View>
      <Card>
        <View style={{flexDirection:'row'}}>
          <Big value={formatPace(cur)} label="passo attuale /km" accent />
          <Big value={formatPace(avg)} label="passo medio /km" />
        </View>
        {!pts.length && <Text style={[S.muted,{textAlign:'center',marginTop:8}]}>Cerco il segnale GPS: meglio partire all’aperto, lontano dagli edifici.</Text>}
        {activeRun.foregroundOnly && <Text style={[S.tiny,{textAlign:'center',marginTop:6,color:C.warnText}]}>GPS solo con l’app aperta: lascia lo schermo acceso.</Text>}
        <View style={S.rowNoWrap}>
          {paused ? <Btn flex icon="play" text="Riprendi" onPress={resumeRun} /> : <Btn flex variant="secondary" icon="pause" text="Pausa" onPress={pauseRun} />}
          <Btn flex variant={paused ? 'secondary' : 'danger'} icon="flag" text="Fine" onPress={finishRun} />
        </View>
        <RouteMap route={pts} />
        <Splits splits={kmSplits(pts)} />
      </Card>
    </View>;
  }
  const st = runStats(envHistory);
  return <View>
    <View style={S.heroCard}>
      <Text style={S.heroKicker}>Corsa all’aperto</Text>
      <Text style={S.heroTitle}>{st.weekKm ? `${String(st.weekKm).replace('.', ',')} km questa settimana` : 'Pronto a correre?'}</Text>
      <Text style={S.heroSub}>GPS, tempo, distanza, passo e km parziali. La voce ti dice tempo e passo a ogni km.</Text>
      <TouchableOpacity style={S.heroBtn} onPress={()=>startRun()}><Icon name="play" color={C.accent} size={20} /><Text style={S.heroBtnText}>Inizia corsa</Text></TouchableOpacity>
    </View>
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
  const {sheet, setSheet, history, exportGPX, deleteWorkout} = ctx;
  const w = toArray(history).find((h:any)=>h.id === sheet?.id && h.run);
  if (!w) return null;
  const r = w.run;
  return <Sheet visible title={`Corsa · ${formatDate(w.date)}`} onClose={()=>setSheet(null)}>
    <View style={{flexDirection:'row',marginBottom:6}}>
      <Big value={km2(r.distanceKm)} label="km" accent />
      <Big value={formatDuration(r.durationSec)} label="tempo" />
      <Big value={formatPace(r.paceSecPerKm)} label="passo /km" />
    </View>
    {!!r.elevGainM && <Text style={[S.muted,{textAlign:'center'}]}>Dislivello +{r.elevGainM} m</Text>}
    {toArray(r.route).length > 1 && <RouteMap route={r.route} height={220} />}
    <Splits splits={r.splits} />
    {Object.keys(r.best || {}).length > 0 && <View style={{marginTop:10}}>
      <Text style={S.sectionSub}>Migliori tratti</Text>
      {RUN_EFFORTS.filter(e=>r.best[e.m]).map(e=><Text key={e.m} style={S.body}>{e.label}: <Text style={S.accentText}>{formatDuration(r.best[e.m])}</Text> ({formatPace(r.best[e.m]/(e.m/1000))}/km)</Text>)}
    </View>}
    <View style={S.row}>
      {toArray(r.route).length > 1 && <Btn flex icon="share-outline" text="Esporta GPX (Strava)" onPress={()=>exportGPX(w)} />}
      <Btn flex variant="danger" icon="trash-outline" text="Elimina" onPress={()=>{ setSheet(null); deleteWorkout(w); }} />
    </View>
    {toArray(r.route).length > 1 && <Text style={[S.tiny,{marginTop:8}]}>Su Strava: dal sito strava.com → “+” → Carica attività → scegli il file GPX.</Text>}
  </Sheet>;
}
