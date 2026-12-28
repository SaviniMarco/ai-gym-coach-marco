// Omino stilizzato animato: schemi di movimento parametrici (cinematica inversa a 2 segmenti).
// Funzioni pure, nessun import React: testate in tests/logic.test.ts. Il disegno è in components.tsx (FigureAnim).
// Coordinate: viewBox 200×140, y verso il basso, pavimento a y=128, l'omino guarda a destra.

export type Pt = [number, number];
export type Shape =
  | {k:'line', a:Pt, b:Pt, tone:Tone, w?:number}
  | {k:'rect', x:number, y:number, w:number, h:number, tone:Tone, r?:number}
  | {k:'circle', c:Pt, r:number, tone:Tone, fill?:boolean};
export type Tone = 'body' | 'far' | 'machine' | 'accent' | 'ground';

const G = 128;
const L = {torso:34, neck:3, head:7.5, uArm:17, fArm:16, thigh:22, shin:22, foot:8};

type Key = {
  hip:Pt, torso:number,          // gradi, 90 = verticale, 0 = orizzontale verso destra
  hand?:Pt, hand2?:Pt,           // mani (assolute, oppure relative al collo se handRel)
  foot?:Pt, foot2?:Pt,           // caviglie
  footAng?:number, footAng2?:number,
};
type Pattern = {
  label:string, view?:'side'|'front', A:Key, B:Key, handRel?:boolean,
  props?:Shape[], implement?:'dumbbell'|'bar'|'kettlebell'|'handle'|'ball'|'none', mirrorLegs?:boolean,
  cable?:Pt, plate?:boolean, cycle?:{center:Pt, r:number}, alternate?:boolean
};

const seat = (x:number, y:number, back=true):Shape[] => [
  {k:'rect', x:x-20, y, w:30, h:6, tone:'machine', r:2},
  {k:'line', a:[x-5, y+6], b:[x-5, G], tone:'machine', w:4},
  ...(back ? [{k:'line', a:[x-17, y], b:[x-13, y-44], tone:'machine', w:6} as Shape] : [])
];
const bench = (x1:number, x2:number, y:number):Shape[] => [
  {k:'rect', x:x1, y, w:x2-x1, h:6, tone:'machine', r:2},
  {k:'line', a:[x1+6, y+6], b:[x1+6, G], tone:'machine', w:4},
  {k:'line', a:[x2-6, y+6], b:[x2-6, G], tone:'machine', w:4}
];
const post = (x:number, top=10):Shape[] => [{k:'line', a:[x, top], b:[x, G], tone:'machine', w:5}];

const STAND:Key = {hip:[96,85], torso:90, foot:[99,G-1], foot2:[93,G-1]};
const SIT = (hand:Pt, torso=92):Key => ({hip:[88,96], torso, foot:[114,119], foot2:[110,119], hand});

export const PATTERNS:Record<string, Pattern> = {
  chest_press:{label:'Spinta orizzontale', A:SIT([92,64]), B:SIT([126,63]), implement:'handle', props:[...seat(88,98), ...post(150,30)]},
  incline_press:{label:'Spinta inclinata', A:{hip:[90,100], torso:125, foot:[118,G-1], foot2:[114,G-1], hand:[80,70]}, B:{hip:[90,100], torso:125, foot:[118,G-1], foot2:[114,G-1], hand:[88,42]},
    implement:'dumbbell', props:[{k:'line', a:[58,62], b:[98,106], tone:'machine', w:7}, {k:'line', a:[90,106], b:[90,G], tone:'machine', w:4}]},
  bench_press:{label:'Spinta su panca', A:{hip:[102,102], torso:180, foot:[122,G-1], foot2:[118,G-1], hand:[74,94]}, B:{hip:[102,102], torso:180, foot:[122,G-1], foot2:[118,G-1], hand:[72,66]},
    implement:'dumbbell', props:bench(52,110,104)},
  pushup:{label:'Piegamenti', A:{hip:[90,106], torso:14, foot:[48,G-1], hand:[124,G-1]}, B:{hip:[90,114], torso:4, foot:[48,G-1], hand:[124,G-1]}, implement:'none'},
  shoulder_press:{label:'Spinta verticale', A:SIT([96,62]), B:SIT([95,28]), implement:'handle', props:seat(88,98)},
  pulldown:{label:'Trazione verticale', A:{...SIT([97,26],96)}, B:{...SIT([98,62],98)}, implement:'bar', cable:[97,6], props:[...seat(88,98), {k:'rect', x:100, y:88, w:16, h:5, tone:'machine', r:2}]},
  row_machine:{label:'Rematore seduto', A:SIT([126,66],90), B:SIT([94,68],90), implement:'handle', props:[...seat(88,98,false), {k:'rect', x:104, y:56, w:6, h:28, tone:'machine', r:3}, ...post(150,40)]},
  cable_row:{label:'Rematore al cavo', A:{hip:[70,104], torso:80, foot:[112,108], foot2:[110,110], hand:[120,82]}, B:{hip:[70,104], torso:96, foot:[112,108], foot2:[110,110], hand:[82,80]},
    implement:'handle', cable:[158,104], props:[{k:'rect', x:46, y:106, w:40, h:6, tone:'machine', r:2}, {k:'line', a:[116,96], b:[116,G], tone:'machine', w:5}]},
  db_row:{label:'Rematore con manubrio', A:{hip:[104,88], torso:168, foot:[106,G-1], foot2:[120,104], hand:[72,112], hand2:[64,104]}, B:{hip:[104,88], torso:168, foot:[106,G-1], foot2:[120,104], hand:[92,92], hand2:[64,104]},
    implement:'dumbbell', props:bench(52,126,106)},
  face_pull:{label:'Tirata al viso', A:{...STAND, hand:[132,48]}, B:{...STAND, hand:[102,44]}, implement:'handle', cable:[170,44], props:post(172,20)},
  pallof:{label:'Antirotazione', A:{...STAND, hand:[102,62]}, B:{...STAND, hand:[130,62]}, implement:'handle', cable:[170,62], props:post(172,30)},
  curl:{label:'Flessione gomito', A:{...STAND, hand:[99,84]}, B:{...STAND, hand:[104,54]}, implement:'dumbbell'},
  curl_machine:{label:'Curl alla macchina', A:SIT([124,80]), B:SIT([102,52]), implement:'handle', props:[...seat(88,98,false), {k:'line', a:[98,66], b:[120,84], tone:'machine', w:7}]},
  pushdown:{label:'Estensione tricipiti al cavo', A:{...STAND, hand:[106,62]}, B:{...STAND, hand:[101,90]}, implement:'bar', cable:[106,8], props:post(118,6)},
  triceps_machine:{label:'Estensione tricipiti', A:SIT([100,46]), B:SIT([120,82]), implement:'handle', props:[...seat(88,98), {k:'line', a:[98,62], b:[112,58], tone:'machine', w:7}]},
  triceps_overhead:{label:'Estensione sopra la testa', A:SIT([84,58]), B:SIT([94,18]), implement:'dumbbell', props:seat(88,98)},
  dips:{label:'Dip', A:{hip:[86,92], torso:86, foot:[132,G-1], hand:[74,96]}, B:{hip:[86,110], torso:80, foot:[132,G-1], hand:[74,96]}, implement:'none', props:bench(50,80,98)},
  squat:{label:'Squat', handRel:true, A:{hip:[94,84], torso:88, foot:[100,G-1], foot2:[95,G-1], hand:[7,10]}, B:{hip:[82,106], torso:62, foot:[100,G-1], foot2:[95,G-1], hand:[9,10]}, implement:'dumbbell'},
  smith_squat:{label:'Squat guidato', handRel:true, A:{hip:[94,84], torso:88, foot:[100,G-1], foot2:[95,G-1], hand:[-2,2]}, B:{hip:[82,106], torso:66, foot:[100,G-1], foot2:[95,G-1], hand:[-2,2]}, implement:'bar', props:[...post(60,4), ...post(140,4)]},
  leg_press:{label:'Pressa', A:{hip:[70,100], torso:128, foot:[98,80], foot2:[96,82], hand:[76,100]}, B:{hip:[70,100], torso:128, foot:[124,66], foot2:[122,68], hand:[76,100]},
    plate:true, implement:'none', props:[{k:'line', a:[46,64], b:[78,108], tone:'machine', w:7}, {k:'line', a:[70,108], b:[70,G], tone:'machine', w:4}, {k:'line', a:[90,110], b:[160,64], tone:'machine', w:3}]},
  calf_press:{label:'Polpacci alla pressa', A:{hip:[70,100], torso:128, foot:[118,70], foot2:[116,72], footAng:60, hand:[76,100]}, B:{hip:[70,100], torso:128, foot:[121,67], foot2:[119,69], footAng:30, hand:[76,100]},
    plate:true, implement:'none', props:[{k:'line', a:[46,64], b:[78,108], tone:'machine', w:7}, {k:'line', a:[70,108], b:[70,G], tone:'machine', w:4}]},
  calf:{label:'Polpacci in piedi', A:{...STAND, foot:[99,G-1], foot2:[93,G-1], footAng:0}, B:{hip:[97,76], torso:90, foot:[101,G-10], foot2:[95,G-10], footAng:-55, footAng2:-55}, handRel:false, implement:'none'},
  leg_extension:{label:'Estensione ginocchio', A:{hip:[86,94], torso:96, foot:[110,120], hand:[84,100]}, B:{hip:[86,94], torso:96, foot:[130,94], hand:[84,100]}, implement:'none', props:seat(86,96)},
  leg_curl:{label:'Flessione ginocchio', A:{hip:[86,94], torso:100, foot:[130,96], hand:[84,100]}, B:{hip:[86,94], torso:100, foot:[106,120], hand:[84,100]}, implement:'none', props:[...seat(86,96), {k:'rect', x:96, y:84, w:20, h:5, tone:'machine', r:2}]},
  rdl:{label:'Stacco / cerniera d’anca', A:{hip:[94,84], torso:90, foot:[99,G-1], foot2:[94,G-1], hand:[98,84]}, B:{hip:[80,86], torso:22, foot:[99,G-1], foot2:[94,G-1], hand:[110,106]}, implement:'dumbbell'},
  good_morning:{label:'Good morning', handRel:true, A:{hip:[94,84], torso:90, foot:[99,G-1], foot2:[94,G-1], hand:[-2,2]}, B:{hip:[82,86], torso:28, foot:[99,G-1], foot2:[94,G-1], hand:[-2,2]}, implement:'bar'},
  hyperextension:{label:'Estensione schiena', handRel:true, A:{hip:[100,84], torso:-48, foot:[68,116], foot2:[66,118], hand:[4,6]}, B:{hip:[100,84], torso:36, foot:[68,116], foot2:[66,118], hand:[4,6]}, implement:'none',
    props:[{k:'rect', x:92, y:86, w:16, h:7, tone:'machine', r:3}, {k:'line', a:[60,122], b:[110,94], tone:'machine', w:4}, {k:'line', a:[100,93], b:[100,G], tone:'machine', w:4}]},
  hip_thrust:{label:'Spinta d’anca', A:{hip:[94,118], torso:162, foot:[118,G-1], foot2:[114,G-1], hand:[94,114]}, B:{hip:[98,98], torso:178, foot:[118,G-1], foot2:[114,G-1], hand:[98,94]}, implement:'bar', props:bench(40,70,100)},
  glute_bridge:{label:'Ponte glutei', A:{hip:[88,124], torso:180, foot:[110,G-1], hand:[88,120]}, B:{hip:[92,108], torso:152, foot:[110,G-1], hand:[92,104]}, implement:'none'},
  lunge:{label:'Affondo', handRel:true, A:{hip:[96,85], torso:90, foot:[104,G-1], foot2:[96,G-1], hand:[2,32]}, B:{hip:[90,102], torso:88, foot:[106,G-1], foot2:[64,G-1], footAng2:-30, hand:[2,32]}, implement:'dumbbell'},
  split_squat:{label:'Split squat', handRel:true, A:{hip:[96,88], torso:88, foot:[110,G-1], foot2:[62,102], hand:[2,32]}, B:{hip:[90,104], torso:84, foot:[110,G-1], foot2:[62,102], hand:[2,32]}, implement:'dumbbell', props:bench(46,72,104)},
  step_up:{label:'Salita sul gradino', handRel:true, A:{hip:[96,92], torso:88, foot:[116,108], foot2:[88,G-1], hand:[2,32]}, B:{hip:[112,70], torso:90, foot:[116,108], foot2:[110,108], hand:[2,32]}, implement:'dumbbell', props:[{k:'rect', x:100, y:110, w:34, h:18, tone:'machine', r:2}]},
  crunch_machine:{label:'Crunch', handRel:true, A:{hip:[88,98], torso:96, foot:[112,118], hand:[10,6]}, B:{hip:[88,98], torso:58, foot:[112,118], hand:[10,6]}, implement:'handle', props:seat(88,100)},
  cable_crunch:{label:'Crunch al cavo', handRel:true, A:{hip:[96,98], torso:92, foot:[72,G-1], foot2:[70,G-1], hand:[4,-6]}, B:{hip:[94,100], torso:30, foot:[72,G-1], foot2:[70,G-1], hand:[4,-6]}, implement:'handle', cable:[104,6], props:post(116,4)},
  plank:{label:'Plank', A:{hip:[88,108], torso:6, foot:[46,G-1], hand:[118,G-1]}, B:{hip:[88,107], torso:7, foot:[46,G-1], hand:[118,G-1]}, implement:'none'},
  dead_bug:{label:'Dead bug', alternate:true, A:{hip:[104,114], torso:180, foot:[118,94], foot2:[140,110], hand:[72,84], hand2:[52,104]}, B:{hip:[104,114], torso:180, foot:[140,110], foot2:[118,94], hand:[52,104], hand2:[72,84]}, implement:'none'},
  swing:{label:'Swing', A:{hip:[84,88], torso:38, foot:[99,G-1], foot2:[94,G-1], hand:[98,112]}, B:{hip:[96,85], torso:90, foot:[99,G-1], foot2:[94,G-1], hand:[128,56]}, implement:'kettlebell'},
  carry:{label:'Camminata con carico', alternate:true, handRel:true, A:{hip:[96,86], torso:90, foot:[106,G-1], foot2:[86,G-1], hand:[2,32]}, B:{hip:[96,86], torso:90, foot:[86,G-1], foot2:[106,G-1], hand:[2,32]}, implement:'dumbbell'},
  walk:{label:'Camminata', alternate:true, A:{hip:[96,84], torso:92, foot:[108,G-3], foot2:[86,G+1], hand:[106,98], hand2:[86,98]}, B:{hip:[96,84], torso:92, foot:[86,G+1], foot2:[108,G-3], hand:[86,98], hand2:[106,98]}, implement:'none', props:[{k:'line', a:[50,G+2], b:[150,G-6], tone:'machine', w:5}, {k:'line', a:[140,G-6], b:[150,60], tone:'machine', w:4}]},
  elliptical:{label:'Ellittica', cycle:{center:[98,116], r:9}, A:{hip:[96,82], torso:92, hand:[118,62], hand2:[114,64]}, B:{hip:[96,82], torso:92, hand:[110,64], hand2:[122,62]}, implement:'none', props:[{k:'line', a:[120,62], b:[132,G], tone:'machine', w:4}]},
  bike:{label:'Bici', cycle:{center:[106,112], r:9}, A:{hip:[84,84], torso:58, hand:[122,66]}, B:{hip:[84,84], torso:58, hand:[122,66]}, implement:'none',
    props:[{k:'rect', x:72, y:86, w:20, h:5, tone:'machine', r:2}, {k:'line', a:[82,90], b:[106,112], tone:'machine', w:4}, {k:'line', a:[106,112], b:[124,66], tone:'machine', w:4}, {k:'line', a:[96,G], b:[130,G], tone:'machine', w:5}]},
  rowing:{label:'Vogatore', A:{hip:[106,112], torso:66, foot:[134,108], foot2:[132,110], hand:[142,98]}, B:{hip:[84,112], torso:110, foot:[134,108], foot2:[132,110], hand:[102,92]}, implement:'handle', props:[{k:'line', a:[40,118], b:[150,118], tone:'machine', w:4}]},
  mountain:{label:'Mountain climber', alternate:true, A:{hip:[92,104], torso:12, foot:[118,118], foot2:[52,G-1], hand:[124,G-1]}, B:{hip:[92,104], torso:12, foot:[52,G-1], foot2:[118,118], hand:[124,G-1]}, implement:'none'},
  // funzionale / CrossFit
  thruster:{label:'Thruster', handRel:true, A:{hip:[82,106], torso:68, foot:[100,G-1], foot2:[95,G-1], hand:[8,4]}, B:{hip:[94,84], torso:90, foot:[100,G-1], foot2:[95,G-1], hand:[3,-31]}, implement:'dumbbell'},
  wall_ball:{label:'Wall ball', handRel:true, A:{hip:[82,106], torso:68, foot:[100,G-1], foot2:[95,G-1], hand:[9,2]}, B:{hip:[94,82], torso:92, foot:[100,G-3], foot2:[95,G-3], hand:[6,-30]}, implement:'ball', props:[{k:'line', a:[150,10], b:[150,G], tone:'machine', w:6}, {k:'circle', c:[146,22], r:5, tone:'machine'}]},
  push_press:{label:'Push press', handRel:true, A:{hip:[94,88], torso:90, foot:[99,G-1], foot2:[94,G-1], hand:[7,4]}, B:{hip:[94,84], torso:90, foot:[99,G-1], foot2:[94,G-1], hand:[2,-32]}, implement:'bar'},
  burpee:{label:'Burpee', A:{hip:[90,108], torso:8, foot:[48,G-1], foot2:[48,G-1], hand:[124,G-1], hand2:[124,G-1]}, B:{hip:[96,82], torso:90, foot:[99,G-4], foot2:[94,G-4], hand:[100,20], hand2:[96,20]}, implement:'none'},
  situp:{label:'Sit-up', A:{hip:[100,122], torso:176, foot:[126,G-1], hand:[62,118]}, B:{hip:[100,122], torso:72, foot:[126,G-1], hand:[126,104]}, implement:'none'},
  deadlift:{label:'Stacco da terra', A:{hip:[82,100], torso:32, foot:[100,G-1], foot2:[95,G-1], hand:[106,118]}, B:{hip:[94,84], torso:90, foot:[100,G-1], foot2:[95,G-1], hand:[99,96]}, implement:'bar'},
  clean:{label:'Clean', A:{hip:[84,90], torso:52, foot:[100,G-1], foot2:[95,G-1], hand:[106,106]}, B:{hip:[92,92], torso:88, foot:[100,G-1], foot2:[95,G-1], hand:[104,52]}, implement:'dumbbell'},
  rope:{label:'Corde (battle rope)', A:{hip:[90,98], torso:76, foot:[104,G-1], foot2:[80,G-1], hand:[126,82]}, B:{hip:[90,98], torso:76, foot:[104,G-1], foot2:[80,G-1], hand:[126,104]}, implement:'handle', cable:[180,G-2]},
  jumping_jack:{label:'Jumping jack', view:'front', mirrorLegs:true, A:{hip:[100,86], torso:90, hand:[112,88], foot:[106,G-1]}, B:{hip:[100,82], torso:90, hand:[118,22], foot:[124,G-3]}, implement:'none'},
  // vista frontale
  lateral_raise:{label:'Alzate laterali', view:'front', A:{hip:[100,86], torso:90, hand:[112,86]}, B:{hip:[100,86], torso:90, hand:[134,54]}, implement:'dumbbell'},
  fly:{label:'Chiusure', view:'front', A:{hip:[100,86], torso:90, hand:[138,44]}, B:{hip:[100,86], torso:90, hand:[106,50]}, implement:'handle', props:[{k:'rect', x:84, y:86, w:32, h:6, tone:'machine', r:2}]},
  reverse_fly:{label:'Aperture posteriori', view:'front', A:{hip:[100,86], torso:90, hand:[106,54]}, B:{hip:[100,86], torso:90, hand:[140,54]}, implement:'handle', props:[{k:'rect', x:84, y:86, w:32, h:6, tone:'machine', r:2}]},
  abduction:{label:'Abduzione anca', view:'front', A:{hip:[100,86], torso:90, hand:[114,62], foot:[106,G-1]}, B:{hip:[100,86], torso:90, hand:[114,62], foot:[126,G-6]}, implement:'none', props:[{k:'line', a:[150,50], b:[150,G], tone:'machine', w:5}]},
};

// ---------- cinematica ----------
const rad = (d:number) => d*Math.PI/180;
const add = (p:Pt, len:number, deg:number):Pt => [p[0] + len*Math.cos(rad(deg)), p[1] - len*Math.sin(rad(deg))];
const lerp = (a:number, b:number, t:number) => a + (b-a)*t;
const lerpP = (a:Pt, b:Pt, t:number):Pt => [lerp(a[0],b[0],t), lerp(a[1],b[1],t)];

/** IK a due segmenti: restituisce il giunto intermedio. bend=+1 gomito (in basso/dietro), -1 ginocchio (in avanti). */
export function ik(root:Pt, target:Pt, l1:number, l2:number, bend:number):Pt {
  const dx = target[0]-root[0], dy = target[1]-root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1-l2)+0.01), l1+l2-0.01);
  const th = Math.atan2(dy, dx);
  const a = Math.acos(Math.min(1, Math.max(-1, (l1*l1 + d*d - l2*l2)/(2*l1*d))));
  return [root[0] + l1*Math.cos(th + bend*a), root[1] + l1*Math.sin(th + bend*a)];
}
function reach(root:Pt, target:Pt, total:number):Pt {
  const dx = target[0]-root[0], dy = target[1]-root[1]; const d = Math.hypot(dx, dy);
  return d <= total ? target : [root[0] + dx/d*total, root[1] + dy/d*total];
}

/** Posa all'istante t (0..1, ciclo completo). */
export function frame(name:string, t:number):Shape[] {
  const P = PATTERNS[name] || PATTERNS.plank;
  const s = P.alternate || P.cycle ? t : (1 - Math.cos(2*Math.PI*t))/2; // andata/ritorno morbido
  const mix = (k:keyof Key) => {
    const a:any = (P.A as any)[k], b:any = (P.B as any)[k];
    if (a === undefined) return b; if (b === undefined) return a;
    if (Array.isArray(a)) return lerpP(a as Pt, b as Pt, P.alternate ? (1 - Math.cos(Math.PI*2*t))/2 : s);
    return lerp(a, b, P.alternate ? (1 - Math.cos(Math.PI*2*t))/2 : s);
  };
  const out:Shape[] = [];
  out.push({k:'line', a:[10, G+1], b:[190, G+1], tone:'ground', w:2});
  (P.props || []).forEach(p => out.push(p));
  return P.view === 'front' ? out.concat(frontFigure(P, mix)) : out.concat(sideFigure(P, mix, t));
}

function implementAt(kind:string|undefined, hand:Pt, tone:Tone, out:Shape[]) {
  if (kind === 'dumbbell') { out.push({k:'line', a:[hand[0]-6, hand[1]], b:[hand[0]+6, hand[1]], tone, w:3}); out.push({k:'rect', x:hand[0]-8, y:hand[1]-4, w:4, h:8, tone, r:1}); out.push({k:'rect', x:hand[0]+4, y:hand[1]-4, w:4, h:8, tone, r:1}); }
  else if (kind === 'kettlebell') { out.push({k:'circle', c:[hand[0], hand[1]+6], r:6, tone, fill:true}); }
  else if (kind === 'ball') { out.push({k:'circle', c:[hand[0], hand[1]-4], r:8, tone, fill:true}); }
  else if (kind === 'handle') { out.push({k:'circle', c:hand, r:3.5, tone, fill:true}); }
  else if (kind === 'bar') { out.push({k:'line', a:[hand[0]-14, hand[1]], b:[hand[0]+14, hand[1]], tone, w:3}); out.push({k:'rect', x:hand[0]-17, y:hand[1]-6, w:4, h:12, tone, r:1}); out.push({k:'rect', x:hand[0]+13, y:hand[1]-6, w:4, h:12, tone, r:1}); }
}

function sideFigure(P:Pattern, mix:(k:keyof Key)=>any, t:number):Shape[] {
  const out:Shape[] = [];
  const hip:Pt = mix('hip'); const torso:number = mix('torso');
  const neck = add(hip, L.torso, torso); const head = add(neck, L.neck + L.head, torso);
  const shoulder = add(hip, L.torso - 2, torso);
  const rel = (h:Pt|undefined):Pt|undefined => h && P.handRel ? [neck[0]+h[0], neck[1]+h[1]] : h;
  let hand = rel(mix('hand')) || add(shoulder, 30, -80);
  let hand2 = rel(mix('hand2')) || hand;
  let foot:Pt = mix('foot') || [hip[0]+4, G-1];
  let foot2:Pt = mix('foot2') || foot;
  if (P.cycle) {
    const ph = 2*Math.PI*t; const c = P.cycle.center; const r = P.cycle.r;
    foot = [c[0] + r*Math.cos(ph), c[1] + r*Math.sin(ph)]; foot2 = [c[0] - r*Math.cos(ph), c[1] - r*Math.sin(ph)];
  }
  hand = reach(shoulder, hand, L.uArm + L.fArm - 0.2); hand2 = reach(shoulder, hand2, L.uArm + L.fArm - 0.2);
  foot = reach(hip, foot, L.thigh + L.shin - 0.2); foot2 = reach(hip, foot2, L.thigh + L.shin - 0.2);
  const elbow = ik(shoulder, hand, L.uArm, L.fArm, 1), elbow2 = ik(shoulder, hand2, L.uArm, L.fArm, 1);
  const knee = ik(hip, foot, L.thigh, L.shin, -1), knee2 = ik(hip, foot2, L.thigh, L.shin, -1);
  const fa:number = mix('footAng') ?? 0; const fa2:number = mix('footAng2') ?? fa;
  const toe = add(foot, L.foot, fa), toe2 = add(foot2, L.foot, fa2);
  // lato lontano
  out.push({k:'line', a:hip, b:knee2, tone:'far'}, {k:'line', a:knee2, b:foot2, tone:'far'}, {k:'line', a:foot2, b:toe2, tone:'far'});
  out.push({k:'line', a:shoulder, b:elbow2, tone:'far'}, {k:'line', a:elbow2, b:hand2, tone:'far'});
  if (P.cable) out.push({k:'line', a:P.cable, b:hand, tone:'machine', w:1.5});
  if (P.plate) { const n = rad(torso - 90); out.push({k:'line', a:[foot[0]-9*Math.cos(n)+2, foot[1]+9*Math.sin(n)-6], b:[foot[0]+9*Math.cos(n)+6, foot[1]-9*Math.sin(n)+2], tone:'accent', w:5}); }
  // corpo
  out.push({k:'line', a:hip, b:neck, tone:'body', w:7});
  out.push({k:'circle', c:head, r:L.head, tone:'body', fill:true});
  out.push({k:'line', a:hip, b:knee, tone:'body'}, {k:'line', a:knee, b:foot, tone:'body'}, {k:'line', a:foot, b:toe, tone:'body'});
  out.push({k:'line', a:shoulder, b:elbow, tone:'body'}, {k:'line', a:elbow, b:hand, tone:'body'});
  implementAt(P.implement, hand, 'accent', out);
  if (P.alternate && P.implement === 'dumbbell') implementAt(P.implement, hand2, 'accent', out);
  return out;
}

function frontFigure(P:Pattern, mix:(k:keyof Key)=>any):Shape[] {
  const out:Shape[] = [];
  const cx = 100, pelvisY = 86, shY = 54;
  const handR:Pt = mix('hand'); const handL:Pt = [2*cx - handR[0], handR[1]];
  const footR:Pt = mix('foot') || [cx+7, G-1]; const footL:Pt = P.mirrorLegs ? [2*cx - footR[0], footR[1]] : [cx-7, G-1];
  const shR:Pt = [cx+12, shY], shL:Pt = [cx-12, shY], hipR:Pt = [cx+6, pelvisY], hipL:Pt = [cx-6, pelvisY];
  const hR = reach(shR, handR, L.uArm+L.fArm-0.2), hL = reach(shL, handL, L.uArm+L.fArm-0.2);
  const eR = ik(shR, hR, L.uArm, L.fArm, -1), eL = ik(shL, hL, L.uArm, L.fArm, 1);
  const fR = reach(hipR, footR, L.thigh+L.shin-0.2);
  // in vista frontale le gambe restano dritte (ginocchio a metà)
  const kR:Pt = lerpP(hipR, fR, 0.5), kL:Pt = lerpP(hipL, footL, 0.5);
  out.push({k:'line', a:shL, b:shR, tone:'body', w:6}, {k:'line', a:hipL, b:hipR, tone:'body', w:6});
  out.push({k:'line', a:[cx, shY], b:[cx, pelvisY], tone:'body', w:7});
  out.push({k:'circle', c:[cx, shY-13], r:L.head, tone:'body', fill:true});
  out.push({k:'line', a:hipL, b:kL, tone:'body'}, {k:'line', a:kL, b:footL, tone:'body'});
  out.push({k:'line', a:hipR, b:kR, tone:'body'}, {k:'line', a:kR, b:fR, tone:'body'});
  out.push({k:'line', a:shL, b:eL, tone:'body'}, {k:'line', a:eL, b:hL, tone:'body'});
  out.push({k:'line', a:shR, b:eR, tone:'body'}, {k:'line', a:eR, b:hR, tone:'body'});
  implementAt(P.implement, hR, 'accent', out); implementAt(P.implement, hL, 'accent', out);
  return out;
}

// ---------- esercizio → schema ----------
const RULES:[RegExp, string][] = [
  [/cyclette|bike|bici/, 'bike'], [/ellittica/, 'elliptical'], [/vogatore|rower/, 'rowing'], [/tapis|camminata in salita|treadmill/, 'walk'], [/camminata laterale/, 'abduction'],
  [/thruster/, 'thruster'], [/wall ?ball/, 'wall_ball'], [/push press|jerk|press sopra la testa/, 'push_press'],
  [/burpee|devil/, 'burpee'], [/sit-?up|abmat/, 'situp'], [/clean|girata|strappo|snatch/, 'clean'],
  [/stacco da terra|deadlift(?! rumeno)|trap bar/, 'deadlift'], [/battle rope|corde/, 'rope'], [/jumping jack|saltelli/, 'jumping_jack'],
  [/air squat|squat a corpo libero/, 'squat'], [/skierg|ski erg/, 'rowing'],
  [/circuito a alle macchine/, 'chest_press'], [/circuito a a corpo libero/, 'pushup'], [/circuito b alle macchine/, 'crunch_machine'], [/circuito b leggero/, 'plank'],
  [/alzate laterali su panca|y-raise/, 'reverse_fly'], [/alzate laterali|delts|lateral raise/, 'lateral_raise'],
  [/circuito a|swing|emom/, 'swing'], [/circuito b|farmer|contadino/, 'carry'], [/tabata|mountain/, 'mountain'],
  [/calf.*(leg press|pressa)/, 'calf_press'], [/calf/, 'calf'],
  [/leg extension|sissy/, 'leg_extension'], [/leg curl|nordic/, 'leg_curl'],
  [/leg press|pressa/, 'leg_press'], [/hack|squat al multipower|squat guidato/, 'smith_squat'],
  [/bulgaro|split squat/, 'split_squat'], [/squat|goblet/, 'squat'], [/step-?up/, 'step_up'], [/affond/, 'lunge'],
  [/good morning/, 'good_morning'], [/stacco|rdl|stiff|pull-?through/, 'rdl'],
  [/hip thrust/, 'hip_thrust'], [/glute bridge|ponte/, 'glute_bridge'],
  [/hyperextension|back extension|lower back|superman/, 'hyperextension'],
  [/abduct|abduzione|multi hip/, 'abduction'], [/rotazioni spalle|band pull/, 'face_pull'],
  [/reverse pec|upper back|reverse fly|aperture/, 'reverse_fly'],
  [/super declined|chest press|circuito a alle macchine/, 'chest_press'], [/chest incline|panca inclinata|inclinata/, 'incline_press'],
  [/panca piana|panca manubri/, 'bench_press'], [/croci|pectoral|butterfly|pec deck/, 'fly'], [/push-?up|piegamenti/, 'pushup'],
  [/alzate laterali|delts|lateral raise/, 'lateral_raise'], [/y-raise/, 'reverse_fly'],
  [/shoulder press|military|arnold|landmine/, 'shoulder_press'],
  [/face pull|rematore alto|pull-apart/, 'face_pull'], [/pallof|woodchopper/, 'pallof'],
  [/trazioni|lat machine|vertical traction|pulldown/, 'pulldown'],
  [/rematore (con |al |a un braccio con )?manubri|rematore a un braccio/, 'db_row'], [/pulley|rematore al cavo/, 'cable_row'], [/low row|rematore|t-bar|row/, 'row_machine'],
  [/push-?down/, 'pushdown'], [/french/, 'triceps_overhead'], [/dip/, 'dips'], [/arm extension|tricip/, 'triceps_machine'],
  [/arm curl/, 'curl_machine'], [/curl/, 'curl'],
  [/crunch al cavo/, 'cable_crunch'], [/total abdominal|crunch|circuito b alle macchine/, 'crunch_machine'],
  [/dead bug|bird dog|hollow/, 'dead_bug'], [/plank|ab wheel|ruota|circuito b leggero/, 'plank'], [/riscaldamento/, 'bike']
];

export function patternFor(block:any):string {
  const name = String(block?.exerciseName ?? '').toLowerCase();
  const all = `${name} ${String(block?.equipmentName ?? '').toLowerCase()}`;
  for (const text of [name, all]) { const hit = RULES.find(([re]) => re.test(text)); if (hit) return hit[1]; }
  const m = (block?.targetMuscles || []).join(' ').toLowerCase();
  if (/petto/.test(m)) return 'chest_press'; if (/dorso/.test(m)) return 'row_machine'; if (/spalle/.test(m)) return 'shoulder_press';
  if (/quadric|gambe/.test(m)) return 'squat'; if (/femoral|glute/.test(m)) return 'rdl'; if (/bicip/.test(m)) return 'curl';
  if (/tricip/.test(m)) return 'pushdown'; if (/core|addom/.test(m)) return 'plank'; if (/cardio/.test(m)) return 'walk';
  return 'generic';
}

/** Attrezzo in mano coerente con l'esercizio (manubri, bilanciere, kettlebell, cavo). */
export function implementFor(block:any, pattern:string):string|undefined {
  const t = `${block?.exerciseName ?? ''} ${block?.equipmentName ?? ''}`.toLowerCase();
  const def = PATTERNS[pattern]?.implement;
  if (pattern === 'swing') return 'kettlebell';
  if (/palla|medicine ball|wall ?ball/.test(t)) return 'ball';
  if (/cavo|cavi|pulley|carrucol/.test(t)) return def === 'bar' ? 'bar' : 'handle';
  if (/kettlebell/.test(t)) return 'kettlebell';
  if (/bilanciere|multipower|landmine/.test(t)) return 'bar';
  if (/manubri|manubrio/.test(t)) return 'dumbbell';
  if (/technogym|selection|panatta|macchina|machine/.test(t) && def === 'dumbbell') return 'handle';
  if (/corpo libero/.test(t)) return 'none';
  return def;
}

export function frameFor(block:any, t:number):Shape[] {
  const name = patternFor(block);
  const p = PATTERNS[name];
  if (!p) return frame('plank', t);
  const imp = implementFor(block, name);
  if (imp === p.implement) return frame(name, t);
  const orig = p.implement; p.implement = imp as any;
  try { return frame(name, t); } finally { p.implement = orig; }
}
