// Circuiti guidati: round × stazioni con recuperi, timer a passi e spiegazione di ogni stazione.
// Funzioni pure: testate in tests/logic.test.ts. Il pannello è CircuitPanel in components.tsx.

import { sideOf } from './logic.ts';

const arr = (v:any):any[] => Array.isArray(v) ? v : [];
const str = (v:any) => String(v ?? '');
const n0 = (v:any) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? x : 0; };

/** "4 round", "4 giri", "x4", "4x" → 4. */
export function roundsFromText(v:any):number {
  const t = str(v).toLowerCase();
  const m = t.match(/(\d+)\s*(?:round|giri|giro|rounds|volte|x\b)/) || t.match(/\bx\s*(\d+)/);
  return m ? Number(m[1]) : 0;
}

/** Secondi da "30 sec", "1 min", "45\"", "1:30". 0 se non è un tempo. */
export function stationSeconds(v:any):number {
  const t = str(v).toLowerCase();
  const mmss = t.match(/\b(\d{1,2}):(\d{2})\b/);
  if (mmss) return Number(mmss[1])*60 + Number(mmss[2]);
  const min = t.match(/(\d+(?:[.,]\d+)?)\s*(?:min|minuti|minuto|')/);
  const sec = t.match(/(\d+(?:[.,]\d+)?)\s*(?:s|sec|secondi|secondo|")(?![a-z])/);
  if (!min && !sec) return 0;
  return Math.round((min ? Number(min[1].replace(',','.'))*60 : 0) + (sec ? Number(sec[1].replace(',','.')) : 0));
}

export function stationKind(reps:any, seconds:number):'time'|'distance'|'reps' {
  if (seconds > 0) return 'time';
  if (/\d\s*(?:m|metri|metro|km)(?![a-z])/i.test(str(reps))) return 'distance';
  return 'reps';
}

/** Un blocco va eseguito come circuito guidato: ha stazioni e non è un WOD a tempo (AMRAP, EMOM, Tabata…). */
export function isGuidedCircuit(block:any):boolean {
  if (!arr(block?.circuit).length) return false;
  return !block?.wod || block.wod.format === 'rounds';
}

export function circuitPlan(block:any) {
  const wodRounds = block?.wod?.format === 'rounds' ? n0(block.wod.rounds) : 0;
  const rounds = Math.max(1, Math.min(30, n0(block?.targetRounds) || roundsFromText(block?.reps) || wodRounds || (n0(block?.sets) > 1 ? n0(block.sets) : 0) || 3));
  const workSec = n0(block?.stationWorkSec);
  const stations = arr(block?.circuit).map((c:any, i:number) => {
    const own = n0(c?.durationSec) || stationSeconds(c?.reps);
    const timed = own || workSec;
    return {index:i, name: str(c?.exerciseName) || 'Stazione', reps: str(c?.reps), weight: str(c?.weight), notes: str(c?.notes), execution: str(c?.execution),
      alternatives: arr(c?.alternatives), side: sideOf(c), seconds: timed, kind: stationKind(c?.reps, timed)};
  });
  const restRounds = block?.restBetweenRoundsSec != null ? n0(block.restBetweenRoundsSec)
    : block?.wod?.format === 'rounds' ? 0 : n0(block?.restSeconds);
  const restStations = n0(block?.restBetweenStationsSec);
  return {rounds, stations, restRounds, restStations};
}

const SIDE_CHANGE_SEC = 5;
export type CircuitStep = {kind:'work'|'rest', round:number, station:number, seconds:number, side?:1|2, change?:boolean};

/** Sequenza completa: stazione, (pausa tra stazioni), …, recupero tra round. L'ultimo round non ha recupero. */
export function circuitSteps(plan:any):CircuitStep[] {
  const out:CircuitStep[] = [];
  const S = plan.stations.length;
  for (let r = 0; r < plan.rounds; r++) for (let s = 0; s < S; s++) {
    const seconds = plan.stations[s].seconds || 0;
    // stazione a tempo per lato: primo lato, cambio, secondo lato
    if (seconds && plan.stations[s].side) out.push({kind:'work', round:r, station:s, seconds, side:1}, {kind:'rest', round:r, station:s, seconds:SIDE_CHANGE_SEC, change:true}, {kind:'work', round:r, station:s, seconds, side:2});
    else out.push({kind:'work', round:r, station:s, seconds});
    const lastStation = s === S - 1, lastRound = r === plan.rounds - 1;
    if (!lastStation && plan.restStations > 0) out.push({kind:'rest', round:r, station:s+1, seconds:plan.restStations});
    if (lastStation && !lastRound && plan.restRounds > 0) out.push({kind:'rest', round:r+1, station:0, seconds:plan.restRounds});
  }
  return out;
}

/** run = {i, stepAt, startAt, pausedAt, finished}. stepAt/startAt nel futuro = conto alla rovescia di partenza. */
export const CIRCUIT_IDLE = {i:0, stepAt:0, startAt:0, pausedAt:0, finished:false, started:false};

export function circuitStart(now:number, prepSec = 5) {
  const t = now + prepSec*1000;
  return {i:0, stepAt:t, startAt:t, pausedAt:0, finished:false, started:true};
}

/** Passa al passo successivo (Fatto / Salta recupero). Oltre l'ultimo: finito. */
export function circuitAdvance(steps:CircuitStep[], run:any, now:number) {
  if (!run?.started || run.finished) return run;
  const at = run.pausedAt || now;
  if (at < run.stepAt) return {...run, stepAt:at, startAt:Math.min(run.startAt, at)}; // salta il conto alla rovescia
  const i = run.i + 1;
  if (i >= steps.length) return {...run, i:steps.length, finished:true, endAt:at, pausedAt:0};
  return {...run, i, stepAt:at};
}

/** Torna al passo precedente (tocco sbagliato). */
export function circuitBack(steps:CircuitStep[], run:any, now:number) {
  if (!run?.started) return run;
  const i = Math.max(0, Math.min(steps.length, run.i) - 1);
  return {...run, i, stepAt:run.pausedAt || now, finished:false, endAt:undefined};
}

export function circuitPause(run:any, now:number) { return run?.started && !run.finished && !run.pausedAt ? {...run, pausedAt:now} : run; }
export function circuitResume(run:any, now:number) {
  if (!run?.pausedAt) return run;
  const d = now - run.pausedAt;
  return {...run, pausedAt:0, stepAt:run.stepAt + d, startAt:run.startAt + d};
}

/** Avanza da solo i passi a tempo scaduti (anche dopo schermo spento o app in background). */
export function circuitSync(steps:CircuitStep[], run:any, now:number) {
  if (!run?.started || run.finished || run.pausedAt) return run;
  let r = run;
  while (!r.finished && r.i < steps.length) {
    const st = steps[r.i];
    if (!st.seconds) break;
    const end = r.stepAt + st.seconds*1000;
    if (now < end) break;
    const i = r.i + 1;
    r = i >= steps.length ? {...r, i, finished:true, endAt:end} : {...r, i, stepAt:end};
  }
  return r;
}

/** Round completati: tutte le stazioni del round superate. */
export function circuitRoundsDone(steps:CircuitStep[], run:any):number {
  if (!run?.started) return 0;
  let done = 0;
  for (let k = 0; k < Math.min(run.i, steps.length); k++) {
    const st = steps[k], nx = steps.slice(k+1).find(x=>x.kind === 'work');
    if (st.kind === 'work' && (!nx || nx.round !== st.round)) done = st.round + 1;
  }
  return done;
}

export function circuitView(steps:CircuitStep[], run:any, now:number) {
  const at = run?.pausedAt || now;
  if (!run?.started) return {phase:'ready', step:steps[0], remaining:0, elapsed:0, total:0, roundsDone:0};
  const elapsed = Math.max(0, ((run.finished ? (run.endAt || at) : at) - run.startAt) / 1000);
  const roundsDone = circuitRoundsDone(steps, run);
  if (run.finished) return {phase:'done', step:undefined, remaining:0, elapsed, roundsDone};
  const step = steps[run.i];
  if (at < run.stepAt && run.i === 0) return {phase:'pre', step, remaining:(run.stepAt - at)/1000, elapsed:0, roundsDone, paused:!!run.pausedAt};
  const inStep = Math.max(0, (at - run.stepAt)/1000);
  return {phase: step?.kind === 'rest' ? 'rest' : 'work', step, remaining: step?.seconds ? Math.max(0, step.seconds - inStep) : 0, inStep, elapsed, roundsDone, paused:!!run.pausedAt};
}

/** Prossima stazione di lavoro dopo il passo i (per "Prossimo: …"). */
export function nextWorkStep(steps:CircuitStep[], i:number) { return steps.slice(i+1).find(s=>s.kind === 'work'); }

// ---------- Stazioni che non hanno senso in un circuito ----------
// Un circuito si fa senza fermarsi: le stazioni devono essere vicine e pronte (corpo libero, manubri, kettlebell, palla…).
// Macchine isotoniche e cavi richiedono regolazioni e sono spesso occupate: rompono il ritmo.
const FIXED = /\b(macchina|machine|al cavo|ai cavi|cavo|cavi|pulley|lat ?machine|chest press|leg press|leg curl|leg extension|shoulder press|pectoral|pec deck|technogym|selection|multipower|smith|hack squat|seated row|low row|vertical traction|abductor|adductor|total abdominal|tirata al petto|pressa)\b/;
const SWAPS:[RegExp, string][] = [
  [/rematore|row|pulley|lat|traction|tirata|trazion/, 'Rematore con manubrio'],
  [/chest|pectoral|pec deck|panca|petto|croci/, 'Push-up'],
  [/leg press|hack|pressa|squat/, 'Goblet squat'],
  [/leg curl|femorali/, 'Stacco rumeno con manubri'],
  [/leg extension|quadricipiti/, 'Affondi camminati'],
  [/shoulder|spalle|military/, 'Spinta manubri sopra la testa'],
  [/abdominal|crunch|addom/, 'Crunch a terra'],
  [/push-?down|tricip/, 'Dip su panca'],
  [/curl|bicip/, 'Curl con manubri'],
  [/abductor|adductor|abduz|adduz/, 'Affondi laterali']
];

/** Stazione da sostituire in un circuito: restituisce il suggerimento, oppure '' se va bene. */
export function circuitStationIssue(name:any, equipment:any = ''):string {
  const t = `${str(name)} ${str(equipment)}`.toLowerCase();
  if (/kettlebell|manubri|manubrio|corpo libero|elastic|band/.test(t) && !/macchina|machine|cavo|cavi/.test(t)) return '';
  if (!FIXED.test(t)) return '';
  const s = SWAPS.find(([re]) => re.test(t));
  return s ? s[1] : 'Variante a corpo libero o con manubri';
}

/** Controllo della scheda importata: elenco leggibile dei problemi nei circuiti. */
export function planWarnings(bundle:any):string[] {
  const out:string[] = [];
  arr(bundle?.programs).forEach((p:any) => arr(p?.days).forEach((d:any) => arr(d?.blocks).forEach((b:any) => {
    // EMOM, Tabata e intervalli: una stazione alla volta con tempo per prepararla, la macchina è accettabile
    if (b?.wod && ['emom','tabata','intervals'].includes(b.wod.format)) return;
    arr(b?.circuit).forEach((c:any) => {
      const sw = circuitStationIssue(c?.exerciseName, c?.equipmentName || c?.weight);
      if (sw) out.push(`${str(d?.name)} · ${str(b?.exerciseName)}: "${str(c?.exerciseName)}" richiede una macchina o un cavo. In circuito meglio: ${sw}.`);
    });
  })));
  return out;
}

// ---------- Come si fa: spiegazione delle stazioni più comuni ----------
// Usata quando la scheda non porta la tecnica della singola stazione.
const GUIDE:[RegExp, string][] = [
  [/farmer|contadino/, 'Prendi due manubri o kettlebell pesanti ai lati del corpo. Spalle basse e indietro, busto dritto, addome contratto. Cammina a passi corti e regolari senza far oscillare i pesi; per girarti rallenta, non ruotare il busto.'],
  [/affondi? camminat|walking lunge/, 'Fai un passo lungo in avanti e scendi finché il ginocchio dietro sfiora il pavimento; il ginocchio davanti resta sopra la caviglia. Spingi sul tallone davanti, porta avanti l’altra gamba e prosegui col passo successivo. Busto dritto.'],
  [/affondi? lateral|lateral lunge/, 'Piedi uniti, fai un passo largo di lato e scendi sull’anca di quella gamba tenendo l’altra tesa. Talloni a terra, petto alto. Spingi per tornare al centro e alterna.'],
  [/affond|lunge/, 'Passo in avanti o indietro, scendi con entrambe le ginocchia a 90°, ginocchio davanti sopra la caviglia, busto dritto. Spingi sul tallone per risalire e alterna le gambe.'],
  [/plank.*(tocc|tap)|shoulder tap/, 'Plank a braccia tese: mani sotto le spalle, piedi un po’ larghi per stabilità. Stacca una mano e tocca la spalla opposta, poi cambia. Il bacino non deve ruotare né salire: addome e glutei contratti.'],
  [/plank lateral|side plank/, 'Su un fianco, gomito sotto la spalla, piedi uno sopra l’altro. Solleva il bacino fino a formare una linea dritta e tienilo fermo senza farlo cadere.'],
  [/mountain/, 'Parti in plank a braccia tese, spalle sopra i polsi. Porta un ginocchio verso il petto e cambia gamba a ritmo sostenuto, come una corsa. Bacino basso e fermo, schiena piatta.'],
  [/plank/, 'Avambracci a terra, gomiti sotto le spalle, corpo in linea da testa a talloni. Contrai addome e glutei, non far cadere il bacino e respira regolarmente.'],
  [/swing/, 'Piedi larghi quanto le spalle, kettlebell davanti. Piega le anche (non è uno squat), porta il kettlebell tra le gambe e spingi le anche in avanti con forza: il kettlebell sale fino al petto per slancio, le braccia non tirano. Schiena sempre neutra.'],
  [/goblet/, 'Tieni un manubrio o kettlebell al petto con i gomiti in basso. Scendi portando le anche indietro e in basso, ginocchia in linea con le punte, talloni a terra. Risali spingendo sui talloni con il busto alto.'],
  [/jump squat|squat jump|squat con salto/, 'Squat fino a cosce quasi parallele, poi salta in alto spingendo forte con le gambe. Atterra morbido sugli avampiedi e scendi subito nello squat successivo.'],
  [/squat/, 'Piedi alla larghezza delle spalle, scendi portando le anche indietro e in basso, ginocchia in linea con le punte, talloni a terra, schiena neutra. Risali spingendo sui talloni.'],
  [/push-?up|piegament/, 'Mani poco più larghe delle spalle, corpo in linea da testa a talloni. Scendi con il petto vicino al pavimento, gomiti a circa 45° dal busto, poi spingi. Se è troppo dura, mani su una panca o un box.'],
  [/pull-?up|trazioni/, 'Appeso alla sbarra, mani poco più larghe delle spalle. Abbassa le scapole, tira i gomiti verso i fianchi finché il mento supera la sbarra e scendi a braccia tese. Con l’elastico: appoggia un piede o un ginocchio nell’anello.'],
  [/jerk/, 'Peso alle spalle, addome contratto. Piega poco le ginocchia, spingi forte con le gambe e infila le braccia tese sotto il peso, poi raddrizza le gambe. Con un clean prima: porta il peso da terra alle spalle in un solo movimento.'],
  [/pull-?apart/, 'In piedi, elastico teso davanti al petto a braccia tese, mani alla larghezza delle spalle. Apri le braccia stringendo le scapole fino a portare l’elastico al petto, poi torna lento.'],
  [/rotazioni spalle|dislocazion/, 'Elastico o bastone impugnato largo a braccia tese. Porta lentamente le braccia sopra la testa e dietro, poi torna avanti, senza piegare i gomiti. Allarga la presa se tira troppo.'],
  [/good morning/, 'Mani dietro la testa o al petto, ginocchia morbide. Porta le anche indietro e inclina il busto con la schiena dritta finché senti i femorali, poi risali spingendo le anche avanti.'],
  [/clean|girata/, 'Manubri davanti alle cosce. Piega leggermente anche e ginocchia, poi distendi le gambe con uno scatto e porta i manubri alle spalle ruotando i gomiti avanti, ricevendo in mezzo squat.'],
  [/snatch|strappo/, 'Manubrio tra i piedi, schiena neutra. Con uno scatto di anche e gambe porta il manubrio dritto sopra la testa in un unico movimento, braccio teso. Alterna le braccia.'],
  [/rematore.*elastic/, 'Elastico fissato davanti a te all’altezza del petto. Tira le maniglie verso il busto portando i gomiti indietro e stringendo le scapole, poi torna controllato.'],
  [/rematore.*(cavo|pulley)|pulley|seated row|low row/, 'Seduto alla postazione del cavo basso, piedi sulle pedane e ginocchia morbide, petto alto. Tira la maniglia verso l’ombelico portando i gomiti indietro e stringendo le scapole, senza oscillare col busto; torna controllato.'],
  [/renegade/, 'In plank con le mani sui manubri, piedi larghi. Tira un manubrio verso l’anca tenendo il bacino fermo, appoggialo e cambia lato.'],
  [/rematore|row/, 'Una mano e un ginocchio sulla panca (o mano su un appoggio), schiena piatta. Tira il manubrio verso l’anca portando il gomito indietro vicino al corpo, poi scendi controllato.'],
  [/burpee/, 'Dalla posizione in piedi scendi in squat, mani a terra, salta indietro in plank, petto a terra, torna con i piedi vicino alle mani e salta in alto battendo le mani sopra la testa.'],
  [/jumping jack|saltelli/, 'Salta aprendo le gambe e portando le braccia sopra la testa, poi salta richiudendo. Ritmo costante, atterraggio morbido sugli avampiedi.'],
  [/corda|skip|salto con la corda|double under/, 'Gomiti vicino ai fianchi, la corda gira con i polsi. Piccoli salti sugli avampiedi, ginocchia morbide.'],
  [/high knees|skip alto|ginocchia alte/, 'Corsa sul posto portando le ginocchia all’altezza delle anche, braccia che accompagnano, atterraggio sugli avampiedi.'],
  [/box jump|salto sul box/, 'Davanti al box, piega le anche e salta con entrambi i piedi atterrando morbido al centro del box. Distenditi in piedi e scendi un piede alla volta.'],
  [/step-?up/, 'Un piede intero sul box o panca, spingi su quel tallone e sali fino a gamba tesa senza aiutarti con quella a terra. Scendi controllato e alterna.'],
  [/wall ?ball/, 'Palla al petto, scendi in squat e risalendo lancia la palla contro il bersaglio sul muro. Riprendila e scendi subito nello squat successivo.'],
  [/thruster/, 'Manubri o bilanciere alle spalle, fai uno squat completo e risalendo spingi i pesi sopra la testa in un unico movimento.'],
  [/slam/, 'Porta la palla sopra la testa a braccia tese e lanciala con forza a terra davanti ai piedi piegando le anche. Riprendila con schiena neutra.'],
  [/battle rope|corde/, 'Gambe semipiegate, busto leggermente avanti, una corda per mano. Muovi le braccia alternate o insieme creando onde continue fino in fondo alla corda.'],
  [/russian twist/, 'Seduto, busto inclinato indietro e piedi sollevati o a terra. Ruota il busto da un lato all’altro portando le mani (o un peso) accanto all’anca.'],
  [/crunch|sit-?up|addominal/, 'Supino, ginocchia piegate. Solleva spalle e busto contraendo l’addome senza tirare la testa con le mani, poi scendi lento.'],
  [/dead bug/, 'Supino, braccia verso il soffitto e ginocchia a 90°. Estendi braccio e gamba opposti tenendo la zona lombare a contatto col pavimento, poi cambia.'],
  [/bear crawl|orso/, 'A quattro zampe con le ginocchia sollevate di pochi centimetri. Avanza muovendo mano e piede opposti, schiena piatta e bacino basso.'],
  [/glute bridge|ponte/, 'Supino, piedi a terra vicino ai glutei. Spingi sui talloni e solleva il bacino fino ad allineare spalle, anche e ginocchia; strizza i glutei in alto.'],
  [/stacco|deadlift|rdl/, 'Pesi davanti alle cosce, ginocchia morbide. Porta le anche indietro facendo scendere i pesi lungo le gambe con schiena neutra, poi risali spingendo le anche avanti.'],
  [/spinta.*testa|push press|lento|press/, 'Manubri alle spalle, addome contratto. Spingi i pesi sopra la testa fino a braccia tese senza inarcare la schiena, poi riportali alle spalle.'],
  [/dip/, 'Mani sul bordo della panca dietro di te, gambe avanti. Scendi piegando i gomiti fino a 90° tenendo la schiena vicino alla panca, poi spingi.'],
  [/curl/, 'Gomiti fermi ai fianchi, sali con i manubri senza slanciare il busto e scendi controllato.'],
  [/vogatore|rower|row erg/, 'Spingi prima con le gambe, poi apri le anche e infine tira la maniglia al petto. Al ritorno fai l’inverso: braccia, busto, gambe.'],
  [/bike|cyclette|assault|air ?bike/, 'Sella all’altezza dell’anca, pedala a ritmo sostenuto. Sull’air bike spingi e tira anche con le braccia.'],
  [/ski ?erg/, 'Braccia in alto, tira le maniglie verso il basso piegando anche e ginocchia come in una spinta col bastoncino da sci.'],
  [/sled|slitta/, 'Mani sulle maniglie, busto inclinato in avanti, braccia tese. Spingi con passi corti e decisi, spinta dalle gambe.'],
  [/corsa|run|sprint/, 'Corsa al ritmo indicato, passi corti e rapidi, busto leggermente in avanti.']
];

export function stationGuide(name:any):string {
  const t = str(name).toLowerCase();
  const g = GUIDE.find(([re]) => re.test(t));
  return g ? g[1] : '';
}

/** Riepilogo della struttura riconosciuta nella scheda importata (circuiti, superset, WOD, esercizi a tempo). */
export function planStructure(bundle:any):string {
  let circuits = 0, wods = 0, timed = 0; const groups = new Set<string>();
  arr(bundle?.programs).forEach((p:any, pi:number) => arr(p?.days).forEach((d:any, di:number) => arr(d?.blocks).forEach((b:any) => {
    if (isGuidedCircuit(b)) circuits++;
    else if (b?.wod) wods++;
    else if (['duration','distance_time'].includes(str(b?.tracking?.mode))) timed++;
    if (str(b?.supersetGroup).trim()) groups.add(`${pi}-${di}-${str(b.supersetGroup).trim()}`);
  })));
  const parts = [circuits && `${circuits} circuiti guidati`, groups.size && `${groups.size} superset`, wods && `${wods} WOD a tempo`, timed && `${timed} esercizi a tempo/distanza`].filter(Boolean);
  return parts.length ? `Riconosciuti: ${parts.join(', ')}` : '';
}
