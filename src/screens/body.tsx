// Progressi → Corpo: punto di partenza, check periodici, evoluzione e foto a confronto.
import React, { useMemo, useState } from 'react';
import { Alert, Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Btn, Card, ChipRow, DateField, Field, Icon, Kpi, Section, Sheet, Warn } from '../components';
import { LineChart } from '../charts';
import { formatDate, parseWeight, todayKey, toArray, txt } from '../logic';
import { BODY_FIELDS, POSES, bodyEvolution, bodyInsights, checkDue, goalProgress, it, signed, strengthIndex, weeklyRate } from '../progress';
import { C, S } from '../theme';

const withUnit = (f:any, v:number) => `${it(v)} ${f.unit}`;
const EVERY = [{value:7, label:'7 giorni'}, {value:14, label:'14 giorni'}, {value:30, label:'30 giorni'}, {value:0, label:'Mai'}];

export function BodyPanel({ctx}:any) {
  const {bodyMetrics, history, settings, setSettings, openCheck, deleteCheck} = ctx;
  const [field, setField] = useState('weight');
  const [options, setOptions] = useState(false);
  const [open, setOpen] = useState(''); const [all, setAll] = useState(false);
  const evo = useMemo(()=>bodyEvolution(bodyMetrics, settings.bodyStartId), [bodyMetrics, settings.bodyStartId]);
  const strength = useMemo(()=>evo.start ? strengthIndex(history, new Date(evo.start.date).getTime()) : null, [history, evo]);
  const every = Number(settings.bodyCheckDays ?? 14);
  if (!evo.start) return <View>
    <Card title="Il tuo punto di partenza">
      <Text style={S.body}>Registra come sei oggi: peso, vita e, se vuoi, le altre misure. Da qui l’app ti mostra come cambi a ogni controllo.</Text>
      <Btn icon="body-outline" text="Fai il check di partenza" onPress={()=>openCheck()} style={{marginTop:12}} />
      <Text style={[S.tiny,{marginTop:10}]}>Bastano due minuti. Al mattino, a digiuno, così i numeri sono confrontabili.</Text>
    </Card>
    <Photos ctx={ctx} />
  </View>;
  const weight = evo.fields.find((f:any)=>f.key === 'weight');
  const goal = goalProgress(weight, settings.bodyGoalWeight);
  const rate = weight ? weeklyRate(weight.points) : null;
  const due = checkDue(bodyMetrics, every);
  const f = evo.fields.find((x:any)=>x.key === field) || evo.fields[0];
  const list = toArray(bodyMetrics);
  return <View>
    <Card title="Check del fisico" right={<Text style={S.tiny}>{evo.checks} {evo.checks === 1 ? 'controllo' : 'controlli'} · {evo.days} gg</Text>}>
      {weight && <View style={[S.kpis,{marginBottom:0}]}>
        <Kpi label={`kg partenza ${formatDate(weight.fromDate).slice(4, 9)}`} value={it(weight.from)} />
        <Kpi label={`kg ultimo ${formatDate(weight.toDate).slice(4, 9)}`} value={it(weight.to)} accent />
        <Kpi label="kg differenza" value={weight.points.length > 1 ? signed(weight.delta) : '—'} />
      </View>}
      {goal && <View style={{marginTop:12}}>
        <View style={{flexDirection:'row'}} accessibilityLabel={`Obiettivo al ${goal.pct}%`}><View style={S.barTrack}><View style={[S.barFill,{width:`${Math.max(2, goal.pct)}%`}]} /></View></View>
        <Text style={[S.muted,{marginTop:6}]}>{goal.reached ? `Obiettivo ${it(goal.goal)} kg raggiunto.` : `Obiettivo ${it(goal.goal)} kg: ${it(Math.abs(goal.missing))} kg da ${goal.missing < 0 ? 'perdere' : 'prendere'}${goal.weeks ? `, circa ${goal.weeks} ${goal.weeks === 1 ? 'settimana' : 'settimane'} a questo ritmo` : ''}.`}</Text>
      </View>}
      {rate !== null && <Text style={S.muted}>Ritmo delle ultime 6 settimane: {signed(rate)} kg a settimana.</Text>}
      {bodyInsights(evo, strength?.pct ?? null).map((x,i)=>x.tone === 'warn' ? <Warn key={i} text={x.text} /> : <View key={i} style={{flexDirection:'row',gap:8,marginTop:10}}><Icon name="checkmark-circle" size={18} color={C.accent} /><Text style={[S.body,{flex:1}]}>{x.text}</Text></View>)}
      <Btn icon="add" text="Nuovo check" onPress={()=>openCheck()} style={{marginTop:12}} />
      {!!due && <Text style={[S.tiny,{marginTop:8}, due.due && {color:C.warnText}]}>{due.due ? `Ultimo controllo ${due.days} giorni fa: è ora di rifarlo.` : `Prossimo controllo tra ${due.inDays} ${due.inDays === 1 ? 'giorno' : 'giorni'}.`}</Text>}
    </Card>

    {!!f && <Card title="Evoluzione">
      {evo.fields.length > 1 && <ChipRow options={evo.fields.map((x:any)=>({value:x.key, label:x.label}))} value={f.key} onChange={setField} style={{marginTop:0,marginBottom:10}} />}
      <LineChart key={f.key} label={f.label} points={f.points} format={v=>withUnit(f, v)} goal={f.key === 'weight' && goal ? goal.goal : null} />
      {f.points.length < 2 && <Text style={[S.muted,{marginTop:6}]}>Dal prossimo check vedi la linea dell’andamento.</Text>}
      <View style={{flexDirection:'row',marginTop:14}}>
        <Text style={[S.tiny,{flex:1.5}]}>Misura</Text>{['Partenza', 'Ultimo', 'Diff.'].map(h=><Text key={h} style={[S.tiny,{flex:1,textAlign:'right'}]}>{h}</Text>)}
      </View>
      {evo.fields.map((x:any)=><TouchableOpacity key={x.key} onPress={()=>setField(x.key)} style={{flexDirection:'row',alignItems:'center',minHeight:42,borderTopWidth:1,borderTopColor:C.border}}>
        <Text style={[S.body,{flex:1.5,fontWeight:'800'}, x.key === f.key && {color:C.accent}]} numberOfLines={1}>{x.label} <Text style={S.tiny}>{x.unit}</Text></Text>
        <Text style={[S.body,{flex:1,textAlign:'right'}]}>{it(x.from)}</Text>
        <Text style={[S.body,{flex:1,textAlign:'right',color:C.text,fontWeight:'800'}]}>{it(x.to)}</Text>
        <Text style={[S.body,{flex:1,textAlign:'right'}]}>{x.points.length > 1 ? signed(x.delta) : '—'}</Text>
      </TouchableOpacity>)}
    </Card>}

    <Photos ctx={ctx} />

    <Card title="Controlli fatti">
      {(all ? list : list.slice(0, 6)).map((m:any)=>{ const isStart = m.id === evo.start.id;
        return <View key={m.id} style={{paddingVertical:8,borderBottomWidth:1,borderBottomColor:C.border}}>
          <TouchableOpacity onPress={()=>setOpen(open === m.id ? '' : m.id)} style={S.between}>
            <View style={{flex:1}}>
              <Text style={S.itemTitle}>{formatDate(m.date)}{isStart ? ' · partenza' : ''}</Text>
              <Text style={S.muted}>{BODY_FIELDS.filter(b=>txt(m[b.key])).map(b=>`${b.label.toLowerCase()} ${it(parseWeight(m[b.key]))}`).concat(m.note ? [m.note] : []).join(' · ')}</Text>
            </View>
            <Icon name={open === m.id ? 'chevron-up' : 'chevron-down'} color={C.muted} />
          </TouchableOpacity>
          {open === m.id && <View style={S.row}>
            <Btn small variant="secondary" icon="create-outline" text="Modifica" onPress={()=>openCheck(m)} />
            {!isStart && <Btn small variant="secondary" icon="flag-outline" text="Usa come partenza" onPress={()=>setSettings((s:any)=>({...s, bodyStartId:m.id}))} />}
            <Btn small variant="danger" icon="trash-outline" text="Elimina" onPress={()=>deleteCheck(m)} />
          </View>}
        </View>; })}
      {list.length > 6 && !all && <Btn small variant="secondary" text={`Mostra tutti (${list.length})`} onPress={()=>setAll(true)} style={{marginTop:10}} />}
    </Card>

    <Section title="Obiettivo e promemoria" icon="options-outline" open={options} onToggle={()=>setOptions(!options)} sub={`${goal ? `${it(goal.goal)} kg` : 'Nessun peso obiettivo'} · ${every ? `check ogni ${every} giorni` : 'nessun promemoria'}`}>
      <Field label="Peso obiettivo (kg)" numeric value={settings.bodyGoalWeight} onChange={(v:string)=>setSettings((s:any)=>({...s, bodyGoalWeight:v}))} placeholder="es. 78" />
      <Text style={[S.label,{marginTop:12}]}>Ricordami il check ogni</Text>
      <ChipRow options={EVERY} value={every} onChange={(v:number)=>setSettings((s:any)=>({...s, bodyCheckDays:v}))} />
      <Text style={[S.tiny,{marginTop:8}]}>Il promemoria compare nella Home quando è ora.</Text>
    </Section>
  </View>;
}

function Photos({ctx}:any) {
  const {progressPhotos, addProgressPhoto, deleteProgressPhoto} = ctx;
  const [pose, setPose] = useState('fronte');
  const old = toArray(progressPhotos).some((p:any)=>!p.pose);
  const poses = old ? [...POSES, {value:'', label:'Senza posa'}] : POSES;
  const sel = poses.some(p=>p.value === pose) ? pose : 'fronte';
  const list = toArray(progressPhotos).filter((p:any)=>txt(p.pose) === sel).sort((a:any,b:any)=>new Date(a.date).getTime() - new Date(b.date).getTime());
  const pair = list.length > 1 ? [list[0], list[list.length-1]] : [];
  const days = pair.length ? Math.round((new Date(pair[1].date).getTime() - new Date(pair[0].date).getTime()) / 86400000) : 0;
  return <Card title="Foto a confronto">
    <ChipRow options={poses} value={sel} onChange={setPose} style={{marginTop:0,marginBottom:10}} />
    {pair.length > 0 && <><View style={{flexDirection:'row',gap:8}}>{pair.map((p:any,i:number)=><View key={p.id} style={{flex:1}}>
      <Image source={{uri:p.uri}} style={{width:'100%',aspectRatio:3/4,borderRadius:14,backgroundColor:C.surface3}} resizeMode="cover" />
      <Text style={[S.tiny,{marginTop:4,textAlign:'center'}]}>{i ? 'Ultima' : 'Prima'} · {formatDate(p.date).slice(4)}</Text>
    </View>)}</View><Text style={[S.muted,{textAlign:'center'}]}>{days} giorni di differenza</Text></>}
    {!list.length && <Text style={S.muted}>Una foto per posa, stessa luce e stessa distanza: dalla seconda in poi le vedi affiancate. Restano sul telefono e, se hai collegato una cartella, vengono copiate anche lì.</Text>}
    {list.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:10}}>{[...list].reverse().map((p:any)=><View key={p.id} style={{marginRight:10,width:84}}>
      <Image source={{uri:p.uri}} style={{width:84,height:112,borderRadius:10,backgroundColor:C.surface3}} />
      <View style={[S.between,{marginTop:4}]}><Text style={S.tiny}>{formatDate(p.date).slice(4, 9)}</Text><TouchableOpacity hitSlop={10} accessibilityLabel="Elimina foto" onPress={()=>deleteProgressPhoto(p)}><Icon name="trash-outline" size={16} color={C.danger} /></TouchableOpacity></View>
    </View>)}</ScrollView>}
    <View style={S.rowNoWrap}>
      <Btn flex variant="secondary" icon="camera-outline" text="Scatta" onPress={()=>addProgressPhoto(true, sel || 'fronte')} />
      <Btn flex variant="secondary" icon="image-outline" text="Galleria" onPress={()=>addProgressPhoto(false, sel || 'fronte')} />
    </View>
  </Card>;
}

/** Pannello per registrare o modificare un check. Accanto a ogni campo l'ultimo valore. */
export function CheckSheet({ctx}:any) {
  const {metricDraft, setMetricDraft, saveMetric, setSheet, bodyMetrics} = ctx;
  const extra = BODY_FIELDS.slice(2);
  const [more, setMore] = useState(()=>extra.some(f=>txt(metricDraft[f.key]) || toArray(bodyMetrics).some((m:any)=>txt(m[f.key]))));
  const input = (f:any) => { const last = toArray(bodyMetrics).find((m:any)=>m.id !== metricDraft.id && txt(m[f.key]));
    return <Field key={f.key} style={{flex:1}} label={`${f.label} (${f.unit})`} numeric value={metricDraft[f.key]} placeholder={last ? `ultimo ${txt(last[f.key]).replace('.', ',')}` : ''} onChange={(v:string)=>setMetricDraft((d:any)=>({...d, [f.key]:v}))} />; };
  const rows:any[][] = []; for (let i = 0; i < extra.length; i += 2) rows.push(extra.slice(i, i+2));
  const first = !toArray(bodyMetrics).length;
  return <Sheet visible title={metricDraft.id ? 'Modifica check' : first ? 'Check di partenza' : 'Nuovo check'} onClose={()=>setSheet(null)}
    footer={<View style={S.rowNoWrap}><Btn flex variant="secondary" text="Annulla" onPress={()=>setSheet(null)} /><Btn flex icon="checkmark" text="Salva" onPress={saveMetric} /></View>}>
    <DateField label="Data" value={metricDraft.date || todayKey()} onChange={(v:string)=>setMetricDraft((d:any)=>({...d, date:v}))} />
    <View style={{flexDirection:'row',gap:8}}>{input(BODY_FIELDS[0])}{input(BODY_FIELDS[1])}</View>
    <TouchableOpacity onPress={()=>setMore(!more)} style={[S.between,{minHeight:48,marginTop:6}]}><Text style={S.itemTitle}>Altre misure (facoltative)</Text><Icon name={more ? 'chevron-up' : 'chevron-down'} color={C.muted} /></TouchableOpacity>
    {more && <>{rows.map((r,i)=><View key={i} style={{flexDirection:'row',gap:8}}>{r.map(input)}{r.length < 2 && <View style={{flex:1}} />}</View>)}</>}
    <Field label="Nota" value={metricDraft.note} onChange={(v:string)=>setMetricDraft((d:any)=>({...d, note:v}))} placeholder="Come ti senti, sonno, energia…" />
    <Text style={[S.sectionSub]}>Come misurare</Text>
    <Text style={S.muted}>Sempre al mattino, a digiuno, metro aderente senza stringere.</Text>
    {BODY_FIELDS.filter(f=>f.how && (more || f.key === 'waist')).map(f=><Text key={f.key} style={S.muted}>• {f.label}: {f.how}</Text>)}
  </Sheet>;
}

/** Riga nella Home: solo quando il check è da fare. */
export function CheckReminder({ctx}:any) {
  const {bodyMetrics, settings, openCheck} = ctx;
  const due = checkDue(bodyMetrics, Number(settings.bodyCheckDays ?? 14));
  if (!due?.due) return null;
  return <TouchableOpacity onPress={()=>openCheck()} style={[S.card,{flexDirection:'row',alignItems:'center',gap:12}]}>
    <Icon name="body-outline" size={24} color={C.accent} />
    <View style={{flex:1}}><Text style={S.itemTitle}>{due.first ? 'Segna il tuo punto di partenza' : 'È ora del check del fisico'}</Text><Text style={S.muted}>{due.first ? 'Peso e misure di oggi, per vedere come cambi.' : `Ultimo controllo ${due.days} giorni fa.`}</Text></View>
    <Icon name="chevron-forward" color={C.muted} />
  </TouchableOpacity>;
}
