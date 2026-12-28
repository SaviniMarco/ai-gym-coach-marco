// Progressi → Grafici: forza complessiva, volume, andamento di ogni esercizio.
import React, { useMemo, useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Btn, Card, Chip, ChipRow, Empty, Icon } from '../components';
import { LineChart, Sparkline } from '../charts';
import { fmt, memoryKey, toArray } from '../logic';
import { PERIODS, compare, exerciseTrends, it, metricsFor, periodStart, seriesOf, signed, strengthIndex, weeklyVolume } from '../progress';
import type { Metric } from '../progress';
import { C, S } from '../theme';

export const show = (m:Metric, v:number) => m.isTime ? fmt(v) : `${it(v)}${m.unit ? `\u00a0${m.unit}` : ''}`;
const span = (m:Metric, a:number, b:number) => `${m.isTime ? fmt(a) : it(a)} → ${show(m, b)}`;
const kilos = (v:number) => v >= 10000 ? `${it(v/1000)} t` : `${Math.round(v)} kg`;
const TREND:any = {up:{icon:'trending-up', text:'in crescita'}, flat:{icon:'remove', text:'stabile'}, down:{icon:'trending-down', text:'in calo'}};

export function Change({change}:any) {
  if (!change) return <Text style={S.tiny}>1 seduta</Text>;
  const color = change.status === 'up' ? C.accent : change.status === 'down' ? C.warnText : C.muted;
  return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:3}}><Icon name={TREND[change.status].icon} size={16} color={color} /><Text style={[S.body,{fontWeight:'900',color:C.text}]}>{signed(change.pct, '%')}</Text></View>;
}

export function TrendsPanel({ctx}:any) {
  const {envHistory, library, setSheet, env} = ctx;
  const [weeks, setWeeks] = useState(13);
  const [muscle, setMuscle] = useState('');
  const [all, setAll] = useState(false);
  const trends = useMemo(()=>exerciseTrends(envHistory, weeks), [envHistory, weeks]);
  const strength = useMemo(()=>strengthIndex(envHistory, periodStart(weeks)), [envHistory, weeks]);
  const volume = useMemo(()=>weeklyVolume(envHistory, weeks), [envHistory, weeks]);
  const muscles = Array.from(new Set(trends.map((t:any)=>t.muscle).filter(Boolean))).sort() as string[];
  const active = muscles.includes(muscle) ? muscle : '';
  const list = trends.filter((t:any)=>!active || t.muscle === active);
  const measured = list.filter((t:any)=>t.change);
  const count = (s:string) => measured.filter((t:any)=>t.change.status === s).length;
  const open = (t:any) => {
    const ex = library.find((b:any)=>memoryKey(b) === t.key);
    setSheet({type:'exercise', block: ex || {id:t.entry.exerciseId, exerciseName:t.name, equipmentName:t.entry.equipment, targetMuscles:toArray(t.entry.muscles), tracking:{mode:t.entry.trackingMode}, wod:t.entry.wod, reps:t.entry.targetReps}});
  };
  if (!envHistory.some((h:any)=>h.kind === 'exercise')) return <Card title="Grafici"><Empty icon="trending-up" text="I grafici compaiono dopo i primi allenamenti. Dal secondo in poi vedi quanto migliori su ogni esercizio." /></Card>;
  return <View>
    <ChipRow options={PERIODS.map(p=>({value:p.weeks, label:p.label}))} value={weeks} onChange={setWeeks} style={{marginTop:0,marginBottom:12}} />
    {(env === 'palestra' || strength.points.length > 1) && <Card title="Forza complessiva">
      {strength.points.length > 1 ? <>
        <LineChart label="Forza complessiva" points={strength.points} format={v=>signed(v - 100, '%') || '0%'} caption={p=>`settimana del ${new Date(p.t).getDate()}/${new Date(p.t).getMonth()+1}`} />
        <Text style={[S.tiny,{marginTop:6}]}>Variazione media del massimale stimato (1RM) su {strength.exercises} {strength.exercises === 1 ? 'esercizio' : 'esercizi'}, dall’inizio del periodo.</Text>
      </> : <Text style={S.muted}>Serve lo stesso esercizio con i pesi in almeno due settimane diverse di questo periodo.</Text>}
    </Card>}
    <Card title="Andamento per esercizio">
      {muscles.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:8}}>
        <Chip label="Tutti" active={!active} onPress={()=>setMuscle('')} />{muscles.map(m=><Chip key={m} label={m} active={active === m} onPress={()=>setMuscle(m)} />)}
      </ScrollView>}
      {measured.length > 0 && <Text style={[S.body,{marginBottom:4}]}>{count('up')} in crescita · {count('flat')} {count('flat') === 1 ? 'stabile' : 'stabili'} · {count('down')} in calo</Text>}
      {!list.length && <Text style={S.muted}>Nessun esercizio in questo periodo.</Text>}
      {(all ? list : list.slice(0, 12)).map((t:any)=><TouchableOpacity key={t.key} onPress={()=>open(t)} accessibilityLabel={`${t.name}${t.change ? `, ${TREND[t.change.status].text} ${signed(t.change.pct, '%')}` : ''}`} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:C.border}}>
        <View style={{flex:1}}>
          <Text style={S.itemTitle} numberOfLines={2}>{t.name}</Text>
          <Text style={S.tiny}>{t.change ? `${t.metric.label} ${span(t.metric, t.change.from, t.change.to)}` : `${t.metric.label} ${show(t.metric, t.points[0].v)}`}</Text>
        </View>
        <Sparkline points={t.points} width={64} />
        <View style={{width:76}}><Change change={t.change} /></View>
      </TouchableOpacity>)}
      {list.length > 12 && !all && <Btn small variant="secondary" text={`Mostra tutti (${list.length})`} onPress={()=>setAll(true)} style={{marginTop:10}} />}
      {measured.length > 0 && <Text style={[S.tiny,{marginTop:8}]}>Con almeno 4 sedute confronta la media delle prime 2 con quella delle ultime 2. Stabile = meno del 2%.</Text>}
    </Card>
    {volume.some((v:any)=>v.v > 0) && volume.length > 1 && <Card title="Volume a settimana">
      <LineChart label="Volume a settimana" zero points={volume} format={kilos} caption={(p:any)=>`sett. del ${new Date(p.t).getDate()}/${new Date(p.t).getMonth()+1} · ${p.sessions} ${p.sessions === 1 ? 'seduta' : 'sedute'}`} />
      <Text style={[S.tiny,{marginTop:6}]}>Kg × ripetizioni delle serie di lavoro. L’ultima settimana può essere ancora in corso.</Text>
    </Card>}
  </View>;
}

/** Grafico dentro la scheda dell'esercizio: metrica a scelta su tutto lo storico. */
export function ExerciseTrend({entries}:any) {
  const metrics = metricsFor(entries); const [key, setKey] = useState('');
  if (!metrics.length) return <Text style={S.muted}>Nessuna sessione registrata.</Text>;
  const m = metrics.find(x=>x.key === key) || metrics[0];
  const pts = seriesOf(entries, m); const c = compare(pts, m.lowerBetter);
  return <View>
    {metrics.length > 1 ? <ChipRow options={metrics.map(x=>({value:x.key, label:x.label}))} value={m.key} onChange={setKey} style={{marginTop:0,marginBottom:10}} /> : <Text style={S.label}>{m.label}</Text>}
    <LineChart key={m.key} label={m.label} points={pts} format={v=>show(m, v)} />
    {!!c && <View style={[S.between,{marginTop:8}]}><Text style={[S.muted,{flex:1}]}>Dall’inizio: {span(m, c.from, c.to)}</Text><Change change={c} /></View>}
  </View>;
}
