import { StyleSheet } from 'react-native';

export const C:any = {
  bg:'#0b0c0f',
  surface:'#15171c',
  surface2:'#101216',
  surface3:'#1c1f26',
  raised:'#23272f',
  border:'#23262e',
  borderStrong:'#323743',
  text:'#f4f5f7',
  textSoft:'#d3d7de',
  muted:'#8a92a0',
  faint:'#5d6573',
  accent:'#c8f53c',
  accentDim:'#232b10',
  accentInk:'#121500',
  done:'#1b2410',
  danger:'#ff6b6b',
  dangerBg:'#341417',
  dangerBorder:'#6e2229',
  warnBg:'#33260f',
  warnBorder:'#7c5a14',
  warnText:'#ffd59a',
  gold:'#ffc83d',
  goldBg:'#3a2c08',
  violet:'#a9a1ff',
  violetBg:'#25224d',
  voice:'#ff6fd0',      // pulsanti che si comandano anche a voce
  voiceInk:'#2b0a20',
  voiceDim:'#33182b'
};

// ---------- Temi personalizzabili (Altro → Aspetto) ----------
export const ACCENTS = [
  {key:'lime', label:'Lime', accent:'#c8f53c'},
  {key:'fucsia', label:'Fucsia', accent:'#ff3fb4'},
  {key:'rosa', label:'Rosa', accent:'#ff8fc8'},
  {key:'viola', label:'Viola', accent:'#a78bfa'},
  {key:'blu', label:'Blu', accent:'#4da3ff'},
  {key:'turchese', label:'Turchese', accent:'#2ee6c8'},
  {key:'arancio', label:'Arancio', accent:'#ff8a3d'},
  {key:'rosso', label:'Rosso', accent:'#ff5a5f'},
  {key:'oro', label:'Oro', accent:'#ffd23f'},
  {key:'bianco', label:'Bianco', accent:'#f2f2f2'}
];
export const BACKGROUNDS = [
  {key:'grafite', label:'Grafite', bg:'#0b0c0f', surface:'#15171c', surface2:'#101216', surface3:'#1c1f26', raised:'#23272f', border:'#23262e', borderStrong:'#323743'},
  {key:'nero', label:'Nero', bg:'#000000', surface:'#0f0f10', surface2:'#080809', surface3:'#18181a', raised:'#222225', border:'#1d1d20', borderStrong:'#2e2e33'},
  {key:'notte', label:'Blu notte', bg:'#07101e', surface:'#101827', surface2:'#0b1222', surface3:'#17233a', raised:'#1d2b48', border:'#26334f', borderStrong:'#33415f'},
  {key:'prugna', label:'Prugna', bg:'#120a14', surface:'#1c1220', surface2:'#160d19', surface3:'#25182a', raised:'#2f1f35', border:'#2c1d31', borderStrong:'#3d2a44'}
];

function hexToRgb(h:string) { const m = h.replace('#','').match(/^([0-9a-f]{6})$/i); if (!m) return null; const n = parseInt(m[1],16); return [n>>16 & 255, n>>8 & 255, n & 255]; }
function rgbToHex(r:number,g:number,b:number) { return '#' + [r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x))).toString(16).padStart(2,'0')).join(''); }
function mix(a:string, b:string, t:number) { const x = hexToRgb(a)!, y = hexToRgb(b)!; return rgbToHex(x[0]+(y[0]-x[0])*t, x[1]+(y[1]-x[1])*t, x[2]+(y[2]-x[2])*t); }
function luminance(h:string) { const c = hexToRgb(h)!.map(v=>{ v/=255; return v <= 0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4); }); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; }
export function isValidHex(h:string) { return !!hexToRgb(txtHex(h)); }
function txtHex(h:string) { const t = String(h||'').trim(); return t.startsWith('#') ? t : '#'+t; }

/** Tinta in gradi, -1 per i grigi. */
function hue(h:string) { const [r,g,b] = hexToRgb(h)!.map(v=>v/255); const max = Math.max(r,g,b), d = max - Math.min(r,g,b); if (d < 0.1) return -1; const x = max === r ? ((g-b)/d + 6) % 6 : max === g ? (b-r)/d + 2 : (r-g)/d + 4; return x * 60; }
const VOICE_COLORS = ['#ff6fd0', '#35d6f5', '#b79bff', '#ffd23f'];
/** Colore dei pulsanti vocali: uno solo per tutta l'app, lontano dai colori principali scelti per i tre ambienti. */
export function voiceColorFor(accents:string[]) {
  const hs = accents.map(a=>ACCENTS.find(x=>x.key === a)?.accent || (isValidHex(a) ? txtHex(a) : '')).filter(Boolean).map(hue).filter(h=>h >= 0);
  const gap = (c:string) => Math.min(180, ...hs.map(h=>{ const d = Math.abs(h - hue(c)); return Math.min(d, 360 - d); }));
  return VOICE_COLORS.find(c=>gap(c) >= 35) || VOICE_COLORS.reduce((a,b)=>gap(b) > gap(a) ? b : a);
}

export const S:any = {};
let current = '';

/** Applica colore principale + sfondo. accent può essere una chiave di ACCENTS o un colore #rrggbb. */
export function applyTheme(accent:string = 'lime', background:string = 'grafite', size:string = 'normale', voice:string = VOICE_COLORS[0]) {
  const sig = `${accent}|${background}|${size}|${voice}`;
  if (sig === current) return;
  current = sig;
  const acc = ACCENTS.find(a=>a.key === accent)?.accent || (isValidHex(accent) ? txtHex(accent) : ACCENTS[0].accent);
  const bg = BACKGROUNDS.find(b=>b.key === background) || BACKGROUNDS[0];
  const lightAccent = luminance(acc) > 0.35;
  Object.assign(C, {
    bg:bg.bg, surface:bg.surface, surface2:bg.surface2, surface3:bg.surface3, raised:bg.raised, border:bg.border, borderStrong:bg.borderStrong,
    accent:acc,
    accentInk: lightAccent ? mix(acc, '#000000', 0.88) : '#ffffff',
    accentDim: mix(bg.bg, acc, 0.18),
    done: mix(bg.surface, acc, 0.12),
    voice, voiceInk: mix(voice, '#000000', 0.85), voiceDim: mix(bg.surface, voice, 0.16)
  });
  Object.keys(S).forEach(k=>delete S[k]);
  Object.assign(S, build(TEXT_SIZES.find(t=>t.key === size)?.scale || 1));
}


/** Dimensione di testo e pulsanti (Altro → Aspetto): utile in palestra, con il telefono lontano o le mani sudate. */
export const TEXT_SIZES = [{key:'normale', label:'Normale', scale:1}, {key:'grande', label:'Grande', scale:1.12}, {key:'enorme', label:'Molto grande', scale:1.25}];
// stili toccabili: oltre al testo crescono anche altezza e larghezza
const TOUCH = new Set(['btn','btnSmall','check','checkBtn','metricStep','metricInput','cellInput','setBadge','rpeInput','restBtn','tab','heroBtn','logo']);

function scaleStyles(raw:any, k:number) {
  if (k === 1) return raw;
  const out:any = {};
  for (const [name, st] of Object.entries<any>(raw)) {
    const x = {...st};
    if (name === 'tabText') { out[name] = x; continue; } // le etichette della barra in basso devono restare su una riga
    for (const p of ['fontSize','lineHeight']) if (typeof x[p] === 'number') x[p] = Math.round(x[p] * k);
    if (TOUCH.has(name)) for (const p of ['minHeight','height','width','minWidth']) if (typeof x[p] === 'number') x[p] = Math.round(x[p] * k);
    out[name] = x;
  }
  return out;
}

function build(k = 1) { return StyleSheet.create(scaleStyles(raw(), k)); }
function raw():any { return ({
  root:{flex:1,backgroundColor:C.bg},
  header:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingBottom:10,borderBottomWidth:1,borderBottomColor:C.border,backgroundColor:C.bg},
  logo:{width:40,height:40,borderRadius:12,backgroundColor:C.accent,alignItems:'center',justifyContent:'center'},
  logoText:{fontSize:16,fontWeight:'900',color:C.accentInk},
  title:{fontSize:19,fontWeight:'900',color:C.text},
  sub:{fontSize:12,color:C.muted,marginTop:1},
  content:{padding:14},

  card:{backgroundColor:C.surface,borderWidth:1,borderColor:C.border,borderRadius:22,padding:16,marginBottom:12},
  cardHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10,gap:8},
  cardTitle:{fontSize:17,fontWeight:'900',color:C.text,flexShrink:1},
  h1:{fontSize:26,fontWeight:'900',color:C.text},
  h2:{fontSize:20,fontWeight:'900',color:C.text},
  itemTitle:{fontSize:15,fontWeight:'800',color:C.text},
  body:{fontSize:14,lineHeight:20,color:C.textSoft},
  muted:{fontSize:13,lineHeight:18,color:C.muted,marginTop:2},
  tiny:{fontSize:12,color:C.muted},
  label:{fontSize:12,color:C.textSoft,fontWeight:'800',marginBottom:5},
  sectionSub:{fontSize:13,fontWeight:'900',color:C.muted,marginTop:12,marginBottom:6,textTransform:'uppercase',letterSpacing:0.6},
  accentText:{color:C.accent,fontWeight:'900'},

  row:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:10},
  rowNoWrap:{flexDirection:'row',gap:8,marginTop:10},
  between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},

  btn:{minHeight:46,borderRadius:14,paddingHorizontal:14,paddingVertical:10,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:6,backgroundColor:C.accent},
  btnSecondary:{backgroundColor:C.raised,borderWidth:1,borderColor:C.borderStrong},
  btnDanger:{backgroundColor:C.dangerBg,borderWidth:1,borderColor:C.dangerBorder},
  btnGhost:{backgroundColor:'transparent',borderWidth:1,borderColor:C.border},
  btnSmall:{minHeight:40,paddingHorizontal:11,paddingVertical:6,borderRadius:11},
  btnText:{fontWeight:'900',color:C.accentInk,fontSize:14},
  btnTextLight:{color:C.text},
  btnTextDanger:{color:'#fecaca'},
  btnDisabled:{opacity:0.45},

  chip:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:C.raised,borderWidth:1,borderColor:C.borderStrong,borderRadius:999,paddingHorizontal:12,paddingVertical:8,marginRight:7},
  chipActive:{backgroundColor:C.accent,borderColor:C.accent},
  chipText:{color:C.textSoft,fontWeight:'800',fontSize:13},
  chipTextActive:{color:C.accentInk},
  tag:{alignSelf:'flex-start',fontSize:11,fontWeight:'900',color:C.textSoft,backgroundColor:C.raised,paddingVertical:3,paddingHorizontal:8,borderRadius:999,overflow:'hidden'},

  input:{borderWidth:1,borderColor:C.borderStrong,borderRadius:12,paddingHorizontal:12,paddingVertical:10,color:C.text,backgroundColor:C.surface2,fontSize:15},
  multi:{minHeight:76,textAlignVertical:'top'},

  kpis:{flexDirection:'row',gap:8,marginBottom:12},
  kpi:{flex:1,backgroundColor:C.surface3,borderWidth:1,borderColor:C.border,borderRadius:16,padding:11},
  kpiValue:{fontSize:20,fontWeight:'900',color:C.text},
  kpiLabel:{fontSize:11,color:C.muted,marginTop:2},

  listItem:{backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:16,padding:12,marginBottom:8},
  listActive:{borderColor:C.accent,borderWidth:2},
  divider:{height:1,backgroundColor:C.border,marginVertical:10},

  warn:{backgroundColor:C.warnBg,borderWidth:1,borderColor:C.warnBorder,borderRadius:12,padding:10,marginVertical:8,flexDirection:'row',gap:8,alignItems:'flex-start'},
  warnText:{color:C.warnText,fontSize:13,lineHeight:18,flex:1},

  // tab bar
  nav:{flexDirection:'row',backgroundColor:C.surface2,borderTopWidth:1,borderTopColor:C.border,paddingTop:6,paddingHorizontal:6},
  tab:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:6,borderRadius:12,minHeight:52},
  tabText:{fontSize:12,color:C.muted,fontWeight:'800',marginTop:2},
  tabTextActive:{color:C.accent},
  tabDot:{position:'absolute',top:4,right:'28%',width:9,height:9,borderRadius:5,backgroundColor:C.gold,borderWidth:2,borderColor:C.surface2},

  // rest bar
  restBar:{flexDirection:'row',alignItems:'center',gap:8,marginHorizontal:10,marginBottom:8,paddingVertical:8,paddingHorizontal:12,borderRadius:16,backgroundColor:C.accentDim,borderWidth:1,borderColor:C.accent},
  restBarDone:{backgroundColor:C.accent},
  restTime:{fontSize:30,fontWeight:'900',color:C.accent,fontVariant:['tabular-nums'],minWidth:84},
  restLabel:{fontSize:12,color:C.textSoft,fontWeight:'800'},
  restBtn:{minWidth:52,minHeight:44,paddingHorizontal:10,borderRadius:12,backgroundColor:C.raised,alignItems:'center',justifyContent:'center'},
  restBtnText:{color:C.text,fontWeight:'900',fontSize:15},

  // sheet / modal
  sheetBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.6)',justifyContent:'flex-end'},
  sheet:{backgroundColor:C.surface,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,borderColor:C.border,maxHeight:'92%'},
  sheetHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:16,paddingTop:14,paddingBottom:10,borderBottomWidth:1,borderBottomColor:C.border},
  sheetHandle:{alignSelf:'center',width:44,height:5,borderRadius:3,backgroundColor:C.borderStrong,marginTop:8},

  // esercizi
  exRow:{flexDirection:'row',gap:12,alignItems:'flex-start'},
  exImage:{width:58,height:58,borderRadius:14,backgroundColor:C.surface3},
  exPlaceholder:{width:58,height:58,borderRadius:14,backgroundColor:C.surface3,borderWidth:1,borderColor:C.border,alignItems:'center',justifyContent:'center'},
  exLabel:{fontSize:15,fontWeight:'900',color:C.accent},
  bigImage:{height:190,width:'100%',borderRadius:18,backgroundColor:C.surface3,marginBottom:10},
  chips:{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:6},
  muscleChip:{fontSize:11,color:C.textSoft,backgroundColor:C.raised,paddingVertical:3,paddingHorizontal:7,borderRadius:999,overflow:'hidden'},
  editBox:{borderTopWidth:1,borderTopColor:C.border,marginTop:10,paddingTop:6},
  altBox:{backgroundColor:C.surface3,borderRadius:12,padding:10,marginTop:8,borderWidth:1,borderColor:C.border},

  // live
  liveStats:{flexDirection:'row',justifyContent:'space-around',backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:16,paddingVertical:10,marginBottom:10},
  liveStatBig:{fontSize:17,fontWeight:'900',color:C.text,textAlign:'center'},
  liveStatLabel:{fontSize:11,color:C.muted,textAlign:'center',marginTop:1},
  jump:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:C.surface3,borderWidth:1,borderColor:C.border,borderRadius:12,paddingHorizontal:10,paddingVertical:8,marginRight:7,maxWidth:200},
  jumpActive:{backgroundColor:C.accent,borderColor:C.accent},
  jumpDone:{borderColor:C.accent},
  jumpText:{fontSize:12,color:C.textSoft,fontWeight:'800'},
  jumpTextActive:{color:C.accentInk},
  targetBox:{backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:14,padding:10,marginTop:10},
  targetText:{fontSize:13,lineHeight:19,color:C.textSoft,fontWeight:'700'},
  exec:{fontSize:13,lineHeight:19,color:C.textSoft,marginTop:8},
  note:{backgroundColor:C.surface3,borderRadius:10,padding:9,color:C.textSoft,fontSize:12,marginTop:8,overflow:'hidden'},

  setRow:{backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:16,padding:10,marginTop:8},
  setRowDone:{borderColor:C.accent,backgroundColor:C.done},
  setRowWarm:{borderStyle:'dashed'},
  setTop:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:8},
  setType:{borderRadius:999,paddingHorizontal:9,paddingVertical:5,backgroundColor:C.raised},
  setTypeText:{fontSize:11,fontWeight:'900',color:C.textSoft},
  setNumber:{fontSize:13,fontWeight:'900',color:C.text},
  prevMini:{fontSize:11,color:C.muted,marginLeft:'auto'},
  metricGrid:{flexDirection:'row',gap:8},
  metricBox:{flex:1,backgroundColor:C.surface3,borderRadius:12,padding:7,borderWidth:1,borderColor:C.border},
  metricLabel:{fontSize:11,fontWeight:'900',color:C.muted,marginBottom:5,letterSpacing:0.5},
  metricValueRow:{flexDirection:'row',alignItems:'center',gap:4},
  metricStep:{width:38,height:44,borderRadius:10,backgroundColor:C.raised,alignItems:'center',justifyContent:'center'},
  metricStepText:{fontSize:22,fontWeight:'900',color:C.text},
  metricInput:{flex:1,minWidth:50,height:44,borderRadius:10,backgroundColor:C.bg,color:C.text,fontSize:19,fontWeight:'900',textAlign:'center',borderWidth:1,borderColor:C.borderStrong,paddingVertical:0},
  setBottom:{flexDirection:'row',alignItems:'center',gap:8,marginTop:8},
  rpeInput:{width:46,height:38,borderRadius:10,backgroundColor:C.surface3,color:C.text,fontWeight:'900',fontSize:15,textAlign:'center',borderWidth:1,borderColor:C.border,paddingVertical:0},
  check:{width:52,height:52,borderRadius:14,backgroundColor:C.raised,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.borderStrong,marginLeft:'auto'},
  checkDone:{backgroundColor:C.accent,borderColor:C.accent},
  noteInline:{marginTop:8,borderTopWidth:1,borderTopColor:C.border,paddingTop:6,color:C.textSoft,fontSize:12,paddingVertical:4},

  // progressi
  goalTrack:{height:10,borderRadius:999,backgroundColor:C.raised,overflow:'hidden',marginTop:10},
  goalFill:{height:'100%',backgroundColor:C.accent},
  barRow:{flexDirection:'row',alignItems:'center',gap:8,marginVertical:4},
  barLabel:{width:64,fontSize:11,color:C.muted,fontWeight:'700'},
  barTrack:{flex:1,height:16,borderRadius:6,backgroundColor:C.surface3,overflow:'hidden'},
  barFill:{height:'100%',backgroundColor:C.accent,borderRadius:6},
  barValue:{minWidth:46,textAlign:'right',fontSize:12,color:C.text,fontWeight:'800'},
  colChart:{flexDirection:'row',alignItems:'flex-end',gap:6,height:120,marginTop:8},
  colWrap:{flex:1,alignItems:'center',justifyContent:'flex-end',height:'100%'},
  col:{width:'100%',backgroundColor:C.accent,borderTopLeftRadius:6,borderTopRightRadius:6,minHeight:3},
  colLabel:{fontSize:10,color:C.muted,marginTop:4},
  colValue:{fontSize:10,color:C.textSoft,marginBottom:2,fontWeight:'800'},
  prBadge:{backgroundColor:C.goldBg,color:'#fde68a',fontWeight:'900',fontSize:12,paddingHorizontal:8,paddingVertical:4,borderRadius:999,overflow:'hidden',alignSelf:'flex-start'},
  photo:{width:120,height:160,borderRadius:12,backgroundColor:C.surface3},

  // calendario
  week:{flexDirection:'row',gap:5,marginTop:4},
  dayCell:{flex:1,alignItems:'center',paddingVertical:8,borderRadius:12,backgroundColor:C.surface2,borderWidth:1,borderColor:C.border},
  dayCellToday:{borderColor:C.accent},
  dayCellSel:{backgroundColor:C.raised,borderColor:C.accent,borderWidth:2},
  dayName:{fontSize:11,color:C.muted,fontWeight:'800'},
  dayNum:{fontSize:16,color:C.text,fontWeight:'900',marginTop:2},
  dayDots:{flexDirection:'row',gap:3,marginTop:4,height:6},
  dotDone:{width:6,height:6,borderRadius:3,backgroundColor:C.accent},
  dotPlan:{width:6,height:6,borderRadius:3,backgroundColor:C.violet},

  settingRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:12,borderBottomWidth:1,borderBottomColor:C.border},
  settingLabel:{flex:1,fontSize:14,fontWeight:'700',color:C.textSoft,paddingRight:12},
  toggle:{width:48,height:28,borderRadius:999,backgroundColor:C.raised,padding:3},
  toggleOn:{backgroundColor:C.accent},
  toggleDot:{width:22,height:22,borderRadius:11,backgroundColor:C.muted},
  toggleDotOn:{backgroundColor:C.accentInk,marginLeft:20},

  // tabella serie (stile app pro: una riga per serie)
  setHead:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:4,marginTop:14,marginBottom:4},
  setHeadText:{fontSize:11,fontWeight:'900',color:C.faint,letterSpacing:0.8,textAlign:'center'},
  setLine:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:5,paddingHorizontal:4,borderRadius:12,marginBottom:2},
  setLineDone:{backgroundColor:C.done},
  setBadge:{width:30,height:30,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:C.raised},
  setBadgeText:{fontSize:13,fontWeight:'900',color:C.text},
  prevCell:{width:66,alignItems:'center'},
  prevText:{fontSize:12,color:C.muted,fontWeight:'700'},
  cellInput:{height:44,borderRadius:11,backgroundColor:C.surface3,color:C.text,fontSize:18,fontWeight:'900',textAlign:'center',paddingVertical:0},
  cellInputDone:{backgroundColor:'transparent',color:C.accent},
  checkBtn:{width:44,height:44,borderRadius:12,backgroundColor:C.raised,alignItems:'center',justifyContent:'center'},
  checkBtnDone:{backgroundColor:C.accent},
  heroCard:{backgroundColor:C.accent,borderRadius:24,padding:18,marginBottom:12},
  heroKicker:{fontSize:12,fontWeight:'900',color:C.accentInk,opacity:0.7,letterSpacing:1,textTransform:'uppercase'},
  heroTitle:{fontSize:28,fontWeight:'900',color:C.accentInk,marginTop:4},
  heroSub:{fontSize:13,color:C.accentInk,opacity:0.75,marginTop:2,fontWeight:'700'},
  heroBtn:{marginTop:14,backgroundColor:C.accentInk,borderRadius:16,minHeight:52,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
  heroBtnText:{color:C.voice,fontSize:16,fontWeight:'900'},
  linkText:{color:C.accent,fontWeight:'800',fontSize:13,marginTop:4},
  // barra fissa in allenamento (Prec. / Succ.)
  liveNav:{flexDirection:'row',gap:8,paddingHorizontal:10,paddingBottom:8,paddingTop:8,backgroundColor:C.bg,borderTopWidth:1,borderTopColor:C.border}
}); }

applyTheme();
