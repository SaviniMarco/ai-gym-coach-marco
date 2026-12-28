// CrossFit senza scheda: WOD di riferimento e timer da impostare al momento.
import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { C, S } from '../theme';
import { Btn, ChipRow, Field, Icon, NumStep, Segmented, Sheet } from '../components';
import { fmt, wodLabel } from '../logic';
import { BENCHMARKS, TIMER_DEFAULTS, TIMER_FORMATS, benchmarkBlock, benchmarkKey, timerBlock, wodBestText, type WodLevel } from '../wod';

export function WodSheet({ctx}:any) {
  const {setSheet, startQuickWod, records, activeWorkout} = ctx;
  const [tab, setTab] = useState('wod');
  const [open, setOpen] = useState('');
  const [level, setLevel] = useState<WodLevel>('scalato');
  const [format, setFormat] = useState('amrap');
  const [opts, setOpts] = useState<any>(TIMER_DEFAULTS);
  const [moves, setMoves] = useState('');
  const o = opts[format]; const set = (patch:any) => setOpts((x:any)=>({...x, [format]:{...x[format], ...patch}}));
  const step = (key:string, label:string, text:string, d:number, min:number, max:number) => <NumStep label={label} text={text} onMinus={()=>set({[key]:Math.max(min, o[key] - d)})} onPlus={()=>set({[key]:Math.min(max, o[key] + d)})} />;
  const go = activeWorkout ? 'Aggiungi all’allenamento' : 'Inizia';
  const timer = tab === 'timer' ? timerBlock(format, o, moves) : null;
  // a voce: "inizia" avvia quello aperto, "inizia Cindy" uno per nome
  ctx.voiceScreen.current = {type:'wod', start:(said:string)=>{
    const named = tab === 'wod' ? BENCHMARKS.find(b=>said.includes(b.name.toLowerCase())) || BENCHMARKS.find(b=>b.id === open) : null;
    if (timer) startQuickWod(timer); else if (named) startQuickWod(benchmarkBlock(named, level)); else return false;
    return true;
  }};
  return <Sheet visible title="WOD e timer" onClose={()=>setSheet(null)} footer={timer ? <Btn voice="inizia" icon="play" text={go} onPress={()=>startQuickWod(timer)} /> : undefined}>
    <Segmented options={[{value:'wod', label:'WOD pronti'}, {value:'timer', label:'Timer'}]} value={tab} onChange={setTab} />
    {tab === 'wod' && <>
      <Segmented options={[{value:'scalato', label:'Scalato'}, {value:'rx', label:'RX'}]} value={level} onChange={setLevel} />
      <Text style={S.tiny}>{level === 'rx' ? 'Carichi e movimenti originali (uomo).' : 'Carichi più leggeri e movimenti più semplici.'} I record di RX e scalato restano separati.</Text>
      {BENCHMARKS.map(b=>{ const on = open === b.id; const best = wodBestText(records[benchmarkKey(b.id, level)], b.wod.format); const block = benchmarkBlock(b, level);
        return <View key={b.id} style={[S.listItem, on && {borderColor:C.accent}]}>
          <TouchableOpacity onPress={()=>setOpen(on ? '' : b.id)} style={S.between} accessibilityState={{expanded:on}}>
            <View style={{flex:1}}>
              <Text style={S.itemTitle}>{b.name}</Text>
              <Text style={S.muted}>{wodLabel(block.wod)}</Text>
              <Text style={S.tiny}>{block.equipmentName}{best ? ` · record ${best}` : ''}</Text>
            </View>
            <Icon name={on ? 'chevron-up' : 'chevron-down'} color={C.accent} />
          </TouchableOpacity>
          {on && <View style={{marginTop:8}}>
            <Text style={S.body}>{b.info}</Text>
            {block.circuit.map((m:any,i:number)=><Text key={i} style={[S.body,{marginTop:4}]}><Text style={S.accentText}>{m.reps}</Text> {m.exerciseName}{m.weight ? ` · ${m.weight}` : ''}</Text>)}
            <Btn voice="inizia" icon="play" text={go} onPress={()=>startQuickWod(block)} style={{marginTop:10}} />
          </View>}
        </View>; })}
    </>}
    {tab === 'timer' && <>
      <ChipRow options={TIMER_FORMATS} value={format} onChange={setFormat} />
      {(format === 'amrap' || format === 'emom') && step('minutes', 'Durata', `${o.minutes} min`, 1, 1, 90)}
      {format === 'emom' && step('everySec', 'Un giro ogni', fmt(o.everySec), 30, 30, 300)}
      {format === 'for_time' && step('rounds', 'Round', String(o.rounds), 1, 1, 50)}
      {format === 'for_time' && step('capMinutes', 'Tempo massimo', `${o.capMinutes} min`, 1, 1, 120)}
      {(format === 'tabata' || format === 'intervals') && <>
        {step('rounds', 'Intervalli', String(o.rounds), 1, 1, 60)}
        {step('workSec', 'Lavoro', fmt(o.workSec), 5, 5, 1800)}
        {step('restSec', 'Riposo', fmt(o.restSec), 5, 5, 600)}
      </>}
      <Field label="Movimenti, uno per riga (facoltativo)" multi value={moves} onChange={setMoves} placeholder={'10 burpee\n15 air squat\n200 m corsa'} />
      <Text style={S.tiny}>{format === 'amrap' || format === 'for_time' ? 'Li fai tutti a ogni round.' : 'A ogni intervallo tocca al movimento successivo.'}</Text>
    </>}
  </Sheet>;
}
