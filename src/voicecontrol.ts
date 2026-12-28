// Ascolto continuo: decide se una frase è un comando, se è una chiacchiera o la voce dell'app, e quando riprovare. Puro, testato.
import { normalizeSpoken, parseVoiceCommand, type VoiceCommand } from './logic.ts';

export type Verdict = 'command' | 'unclear' | 'chatter' | 'echo';
export type Heard = {verdict:Verdict, cmd:VoiceCommand, text:string, called:boolean};

const WAKE = /^(?:(?:ehi|hey|ok|ciao) )?(?:coach|coc|couch|coccia)\b ?/;
const MAX_WORDS = 5;       // un comando è corto: oltre, in ascolto continuo, è una conversazione
const UNCLEAR_WORDS = 3;   // frase corta non riconosciuta: probabilmente era un comando detto male

/** Parole che contano: senza numeri, unità e articoli ("60 chili per 8 ripetizioni" ne ha 0). */
const FILLER = /^(?:\d+(?:\.\d+)?|x|chili|chilo|kg|kili|per|ripetizioni|ripetizione|rip|reps|volte|second[oi]|minut[oi]|e|di|il|lo|la|l|le|un|una|al|a|all)$/;
const weightWords = (t:string) => t.split(' ').filter(w => w && !FILLER.test(w)).length;

/** Il microfono ha risentito la voce dell'app? Con gli auricolari serve una prova più forte: lì l'eco è raro. */
export function isEcho(heard:string, spoken:string, headset = false) {
  const h = normalizeSpoken(heard).split(' ').filter(Boolean);
  if (!h.length || !spoken) return false;
  if (headset && h.length < 3) return false;
  const s = new Set(normalizeSpoken(spoken).split(' '));
  return h.filter(w => s.has(w)).length / h.length >= 0.8;
}

/**
 * alternatives: trascrizioni proposte dal telefono, dalla più probabile. Vale la prima che è un comando.
 * always: ascolto continuo (chiacchiere ignorate). Con "coach" davanti la frase è sempre rivolta all'app.
 */
export function pickCommand(alternatives:string[], opts:{always?:boolean, speaking?:string, headset?:boolean} = {}):Heard {
  const list = alternatives.map(a => String(a ?? '').trim()).filter(Boolean);
  const unknown = (text:string):VoiceCommand => ({type:'unknown', text});
  if (!list.length) return {verdict:'chatter', cmd:unknown(''), text:'', called:false};
  if (opts.speaking && isEcho(list[0], opts.speaking, !!opts.headset)) return {verdict:'echo', cmd:unknown(list[0]), text:list[0], called:false};
  let called = false;
  for (const text of list) {
    const t = normalizeSpoken(text);
    const wake = WAKE.test(t);
    if (wake) called = true;
    const body = t.replace(WAKE, '');
    if (wake && !body) return {verdict:'command', cmd:{type:'ping'}, text, called:true};
    if (opts.always && !wake && weightWords(body) > MAX_WORDS) continue;
    const cmd = parseVoiceCommand(body);
    if (cmd.type !== 'unknown') return {verdict:'command', cmd, text, called:wake};
  }
  const unclear = !opts.always || called || weightWords(normalizeSpoken(list[0])) <= UNCLEAR_WORDS;
  return {verdict: unclear ? 'unclear' : 'chatter', cmd:unknown(list[0]), text:list[0], called};
}

export type Retry = {waitMs:number, giveUp:boolean, notice:'' | 'network' | 'permission' | 'unavailable'};

/** Cosa fare quando l'ascolto si interrompe. fails: errori di fila senza aver sentito nulla in mezzo. worked: prima funzionava, quindi si riprova sempre. */
export function retryPlan(code:string, fails:number, worked = false):Retry {
  if (code === 'not-allowed') return {waitMs:0, giveUp:true, notice:'permission'};
  if (code === 'service-not-allowed' || code === 'language-not-supported') return worked ? {waitMs:fails >= 3 ? 10000 : 3000, giveUp:false, notice:''} : {waitMs:3000, giveUp:fails >= 3, notice:fails >= 3 ? 'unavailable' : ''};
  if (!code || code === 'no-speech' || code === 'speech-timeout' || code === 'aborted') return {waitMs:300, giveUp:false, notice:''};
  const waitMs = [600, 2000, 5000, 10000, 20000][Math.min(Math.max(fails, 1), 5) - 1];
  return {waitMs, giveUp:false, notice:code === 'network' && fails === 2 ? 'network' : ''};
}

/** Quando accendere da solo il microfono in allenamento. */
export function shouldListen(mode:string, headsetConnected:boolean) {
  return mode === 'sempre' || (mode === 'auricolari' && headsetConnected);
}

// ---------- Stesso comando, effetto diverso: decide in base a cosa c'è sullo schermo ----------
export type Scene = {
  workout:boolean, run:'' | 'running' | 'paused',
  clock:'' | 'running' | 'paused', rest:'' | 'running' | 'done',
  circuit:'' | 'ready' | 'running' | 'rest' | 'paused', wod:'' | 'ready' | 'running' | 'paused', wodScored?:boolean,
  timed?:boolean,                          // serie a tempo da cronometrare
  sheet:string, sheetStart?:boolean, sheetSave?:boolean
};
/** act: pulsante da premere. cmd: comando normale. '' : qui non vuol dire niente. */
export type Resolved = {act:string} | {cmd:VoiceCommand};
const ANYWHERE = ['help','silence','repeat','stopListening','ping','open','unknown'];

export function resolveCommand(cmd:VoiceCommand, s:Scene):Resolved {
  const act = (a:string):Resolved => ({act:a}); const t = cmd.type; const same:Resolved = {cmd};
  if (ANYWHERE.includes(t)) return same;
  // finestra aperta
  if (t === 'close') return act(s.sheet ? 'sheetClose' : '');
  if (s.sheet && s.sheetStart && t === 'start') return act('sheetStart');
  if (s.sheet && s.sheetSave && t === 'save') return act('sheetSave');
  if (s.sheet === 'finish') { if (t === 'save') return act('workoutSave'); if (t === 'resume') return act('sheetClose'); if (t === 'finish' || t === 'end') return act('sayFinish'); }
  if (t === 'start' && cmd.what && !(s.workout && cmd.what === 'wod')) return same; // "inizia corsa": non dipende dalla schermata
  if (s.run && !s.workout) {
    if (t === 'pause') return act(s.run === 'paused' ? 'already' : 'runPause');
    if (t === 'start' || t === 'resume') return act(s.run === 'paused' ? 'runResume' : 'already');
    if (t === 'end' || t === 'finish') return act('runEnd');
    if (t === 'save') return act('runSave');
    if (t === 'skip' || t === 'next') return act('runSkip');
    if (t === 'timeLeft' || t === 'status' || t === 'remaining') return act('runStatus');
    return act('notInRun');
  }
  if (!s.workout) return t === 'start' ? same : act('noWorkout');
  if (t === 'finish') return same;
  if (t === 'save') return {cmd:{type:'finish'}};
  if (s.clock) {
    if (t === 'pause' && cmd.stop) return {cmd:{type:'clockStop'}};
    if (t === 'pause') return act(s.clock === 'paused' ? 'already' : 'clockPause');
    if (t === 'start' || t === 'resume') return act(s.clock === 'paused' ? 'clockResume' : 'already');
    if (t === 'timerAdd') return act('clockAdd');
    if (t === 'undo') return act('clockCancel');
    if (t === 'end') return {cmd:{type:'clockStop'}};
  }
  const other = (t === 'next' || t === 'skip' || t === 'prev') && cmd.exercise; // "prossimo esercizio" esce sempre dal circuito
  if (s.circuit === 'ready' && t === 'start') return act('circuitStart');
  if (s.circuit && s.circuit !== 'ready' && !other) {
    if (t === 'pause') return act(s.circuit === 'paused' ? 'already' : 'circuitPause');
    if (t === 'start' || t === 'resume') return act(s.circuit === 'paused' ? 'circuitResume' : 'already');
    if (t === 'next' || t === 'skip' || (t === 'end' && cmd.soft)) return {cmd:{type:'done'}};
    if (t === 'timerStop') return s.circuit === 'rest' ? {cmd:{type:'done'}} : same;
    if (t === 'prev') return act('circuitBack');
    if (t === 'end') return act('circuitEnd');
  }
  if (s.wod) {
    if (t === 'start' || t === 'resume') return act(s.wod === 'running' ? 'already' : 'wodStart');
    if (s.wod !== 'ready') {
      if (t === 'pause') return act(s.wod === 'paused' ? 'already' : 'wodPause');
      if (t === 'end') return act('wodEnd');
      // "fatto" nel WOD è un round; con "finito" si ferma il tempo
      if (t === 'done' && s.wodScored && cmd.weightKg == null && cmd.reps == null) return act('wodRound');
    }
    if (t === 'round') return act(!s.wodScored ? '' : cmd.d > 0 ? 'wodRound' : 'wodRoundLess');
    if (t === 'extra' || (t === 'timerAdd' && s.wodScored && !s.rest)) return act(s.wodScored ? 'wodExtra' : ''); // "più 5" nel WOD sono ripetizioni
  }
  if (s.rest) {
    if (t === 'ok' && s.rest === 'done') return act('restSkip');
    if ((t === 'skip' && !cmd.exercise) || (t === 'pause' && cmd.stop)) return act('restSkip');
  }
  if (t === 'start' && s.timed) return {cmd:{type:'clockStart'}};
  if (t === 'pause' && !cmd.stop) return {cmd:{type:'timerStart'}};
  if (t === 'end') return cmd.soft ? {cmd:{type:'done'}} : {cmd:{type:'finish'}};
  if (['start','pause','resume','ok','round','extra'].includes(t)) return act('');
  return same;
}

// ---------- Frasi dal riconoscimento continuo ----------
// In palestra, con musica e voci, il telefono può tardare molto a dichiarare "definitiva" una frase, o non farlo mai:
// una parola come "fatto" resta un testo provvisorio. Qui la si usa appena smette di cambiare, una volta sola.
const QUICK_MS = 700;    // comando completo ("fatto", "avanti")
const VALUES_MS = 1500;  // con numeri o non ancora chiaro: può arrivare il resto ("60 chili … per 8")
const VALUE_TAIL = /^(\d|per\b|x\b|chil|kg\b|ripetizion|minut|second)/;

export class PhraseTracker {
  private used = '';          // parte del testo provvisorio già trattata
  private lastType = '';
  private text = ''; private at = 0; private spoken = '';

  /** Testo non ancora trattato. Dopo "fatto", "12" completa la serie appena segnata: diventa una correzione. */
  private rest(raw:string) {
    const t = normalizeSpoken(raw);
    if (!this.used) return t;
    if (t === this.used) return '';
    if (t.startsWith(this.used + ' ')) {
      const tail = t.slice(this.used.length + 1);
      return this.lastType === 'done' && VALUE_TAIL.test(tail) ? `correggi ${t}` : tail;
    }
    // il telefono ha riscritto la frase già usata: conta solo se adesso è un comando diverso
    const type = pickCommand([t], {always:true}).cmd.type;
    return type === 'unknown' || type === this.lastType ? '' : t;
  }
  partial(raw:string, now:number, spoken = '') {
    const r = this.rest(raw); if (spoken) this.spoken = spoken;
    if (r !== this.text) { this.text = r; this.at = now; }
    this.raw = raw;
  }
  private raw = '';
  /** Millisecondi da aspettare prima di riprovare due(); -1 se non c'è niente in sospeso. */
  waitMs(now:number) {
    if (!this.text) return -1;
    const cmd = pickCommand([this.text], {always:true}).cmd as any;
    const open = cmd.type === 'unknown' || cmd.weightKg != null || cmd.reps != null || cmd.durationSec != null || /\d$/.test(this.text);
    return Math.max(0, this.at + (open ? VALUES_MS : QUICK_MS) - now);
  }
  /** Frase pronta, se il testo provvisorio è fermo da abbastanza (o subito, con force). */
  due(now:number, force = false):{text:string, spoken:string} | null {
    if (!this.text || (!force && this.waitMs(now) > 0)) return null;
    const out = {text:this.text, spoken:this.spoken};
    this.use(this.raw, out.text); return out;
  }
  private use(raw:string, text:string) { const type = pickCommand([text], {always:true}).cmd.type; this.lastType = type === 'fix' && this.lastType === 'done' ? 'done' : type; this.used = normalizeSpoken(raw); this.text = ''; this.spoken = ''; }
  /** Frase definitiva: torna le alternative ancora da trattare. Poi si ricomincia da capo. */
  final(list:string[]):{list:string[], spoken:string} {
    const spoken = this.spoken; const first = this.rest(list[0] || '');
    const out = !this.used ? list : first ? [first] : [];
    this.reset(); return {list:out, spoken};
  }
  reset() { this.used = ''; this.lastType = ''; this.text = ''; this.raw = ''; this.spoken = ''; }
}
