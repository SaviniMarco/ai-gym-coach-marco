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

/** Cosa fare quando l'ascolto si interrompe. fails: errori di fila senza aver sentito nulla in mezzo. */
export function retryPlan(code:string, fails:number):Retry {
  if (code === 'not-allowed') return {waitMs:0, giveUp:true, notice:'permission'};
  if (code === 'service-not-allowed' || code === 'language-not-supported') return {waitMs:3000, giveUp:fails >= 3, notice:fails >= 3 ? 'unavailable' : ''};
  if (!code || code === 'no-speech' || code === 'speech-timeout' || code === 'aborted') return {waitMs:300, giveUp:false, notice:''};
  const waitMs = [600, 2000, 5000, 10000, 20000][Math.min(Math.max(fails, 1), 5) - 1];
  return {waitMs, giveUp:false, notice:code === 'network' && fails === 2 ? 'network' : ''};
}

/** Quando accendere da solo il microfono in allenamento. */
export function shouldListen(mode:string, headsetConnected:boolean) {
  return mode === 'sempre' || (mode === 'auricolari' && headsetConnected);
}
