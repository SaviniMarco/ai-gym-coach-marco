// Grafici a linea (react-native-svg): tocca o trascina per leggere un punto.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { C, S } from './theme';
import type { Point } from './progress';

const dm = (t:number) => { const d = new Date(t); return `${d.getDate()}/${d.getMonth()+1}`; };
const dmy = (t:number) => { const d = new Date(t); return `${dm(t)}/${String(d.getFullYear()).slice(2)}`; };
const path = (p:number[][]) => p.map((q,i)=>`${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');

/**
 * points in ordine di data. L'asse Y parte dal minimo dei dati (non da zero) salvo zero=true.
 * goal: linea tratteggiata dell'obiettivo. caption(p): testo accanto al valore selezionato.
 */
export function LineChart({points, format, goal, goalLabel, height=150, caption, zero, label}:{points:Point[], format:(v:number)=>string, goal?:number|null, goalLabel?:string, height?:number, caption?:(p:any)=>string, zero?:boolean, label?:string}) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number|null>(null);
  if (!points.length) return <Text style={S.muted}>Nessun dato.</Text>;
  const vals = points.map(p=>p.v).concat(goal ? [goal] : []);
  let lo = zero ? 0 : Math.min(...vals), hi = Math.max(...vals);
  const gap = (hi - lo) || Math.abs(hi) * 0.1 || 1;
  if (!zero) lo -= gap * 0.12; hi += gap * 0.12;
  const L = 4, R = 14, T = 8, B = 8;
  const t0 = points[0].t, t1 = points[points.length-1].t;
  const x = (t:number) => t1 === t0 ? w / 2 : L + 6 + (t - t0) / (t1 - t0) * (w - L - R - 6);
  const y = (v:number) => T + (hi - v) / (hi - lo) * (height - T - B);
  const xy = points.map(p=>[x(p.t), y(p.v)]);
  const i = sel !== null && sel < points.length ? sel : points.length - 1; const cur = points[i];
  const pick = (e:any) => { const px = e.nativeEvent.locationX; if (!Number.isFinite(px)) return; let b = 0; xy.forEach((q,j)=>{ if (Math.abs(q[0] - px) < Math.abs(xy[b][0] - px)) b = j; }); setSel(b); };
  const dots = points.length <= 24;
  return <View accessible accessibilityLabel={`${label || 'Grafico'}: da ${format(points[0].v)} del ${dmy(t0)} a ${format(points[points.length-1].v)} del ${dmy(t1)}`}>
    <View style={{flexDirection:'row',alignItems:'baseline',gap:8,marginBottom:4}}>
      <Text style={S.kpiValue}>{format(cur.v)}</Text>
      <Text style={[S.muted,{flex:1}]} numberOfLines={1}>{caption ? caption(cur) : dmy(cur.t)}</Text>
      {!!goal && <Text style={S.tiny}>- - {goalLabel || `obiettivo ${format(goal)}`}</Text>}
    </View>
    <View style={{height}} onLayout={e=>setW(e.nativeEvent.layout.width)} onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={pick} onResponderMove={pick}>
      {w > 0 && <View pointerEvents="none"><Svg width={w} height={height}>
        {[hi - (hi-lo)*0.05, (hi+lo)/2, lo + (hi-lo)*0.05].map((v,k)=><Line key={k} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={C.border} strokeWidth={1} />)}
        {!!goal && <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={C.textSoft} strokeWidth={1.5} strokeDasharray="5 5" />}
        <Line x1={xy[i][0]} x2={xy[i][0]} y1={T} y2={height-2} stroke={C.borderStrong} strokeWidth={1.5} />
        {xy.length > 1 && <Path d={`${path(xy)} L${xy[xy.length-1][0].toFixed(1)} ${height-2} L${xy[0][0].toFixed(1)} ${height-2} Z`} fill={C.accent} fillOpacity={0.1} />}
        {xy.length > 1 && <Path d={path(xy)} stroke={C.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
        {xy.map((q,j)=>dots || j === i ? <Circle key={j} cx={q[0]} cy={q[1]} r={j === i ? 6.5 : 4} fill={C.accent} stroke={C.surface} strokeWidth={2} /> : null)}
      </Svg></View>}
    </View>
    <View style={S.between}><Text style={S.tiny}>{dmy(t0)}</Text>{t1 !== t0 && <Text style={S.tiny}>{dmy(t1)}</Text>}</View>
  </View>;
}

export function Sparkline({points, width=76, height=30}:{points:Point[], width?:number, height?:number}) {
  if (points.length < 2) return <View style={{width}} />;
  const v = points.map(p=>p.v), lo = Math.min(...v), hi = Math.max(...v), t0 = points[0].t, t1 = points[points.length-1].t;
  const q = points.map(p=>[4 + (p.t - t0) / ((t1 - t0) || 1) * (width - 9), hi === lo ? height / 2 : 4 + (hi - p.v) / (hi - lo) * (height - 8)]);
  const e = q[q.length-1];
  return <Svg width={width} height={height}><Path d={path(q)} stroke={C.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /><Circle cx={e[0]} cy={e[1]} r={3.5} fill={C.accent} /></Svg>;
}
