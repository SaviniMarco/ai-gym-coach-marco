// Ponte verso il modulo nativo modules/headset-voice (auricolari, ascolto a schermo spento, voce negli auricolari).
// Senza modulo (web, Expo Go) tutto risponde "nessun auricolare" e l'app usa il microfono del telefono.
import { requireOptionalNativeModule } from 'expo';

export type Headset = {connected:boolean, name:string, type:string};
export const NO_HEADSET:Headset = {connected:false, name:'', type:''};

const native:any = requireOptionalNativeModule('HeadsetVoice');
export const hasNativeVoice = !!native;
let routed = false;

const safe = <T,>(fn:()=>T, fallback:T):T => { if (!native) return fallback; try { return fn(); } catch { return fallback; } };

export const getHeadset = ():Headset => safe(()=>native.getHeadset(), NO_HEADSET);
/** Microfono e voce sugli auricolari (true) o audio normale (false). Torna true se gli auricolari sono in uso. */
export function setHeadsetRoute(on:boolean):boolean { routed = safe(()=>!!native.setRoute(on), false); return routed; }
/** Microfono che sta registrando davvero, vuoto se il telefono non lo dice. */
export const micInUse = ():string => safe(()=>String(native.micInUse() || ''), '');
export const isRouted = () => routed;
export const startSession = ():boolean => safe(()=>!!native.startSession(), false);
export const stopSession = () => { safe(()=>{ native.stopSession(); }, undefined); };
/** Tasto play/pausa degli auricolari all'app invece che alla musica. */
export const setHeadsetButton = (on:boolean) => { safe(()=>{ native.setButton(on); }, undefined); };
export const setListening = (on:boolean) => { safe(()=>{ native.setListening(on); }, undefined); };
export const beep = (ok:boolean) => { safe(()=>{ native.beep(ok); }, undefined); };
export const nativeSpeak = (id:string, text:string, rate:number) => { native.speak(id, text, rate); };
export const nativeStopSpeaking = () => { safe(()=>{ native.stopSpeaking(); }, undefined); };

function listen(event:string, fn:(e:any)=>void):()=>void {
  if (!native) return () => {};
  const sub = native.addListener(event, fn);
  return () => sub.remove();
}
export const onHeadsetChange = (fn:(h:Headset)=>void) => listen('onHeadsetChange', h => { if (!h?.connected) routed = false; fn(h); });
/** Un colpo al secondo durante l'ascolto, anche a schermo spento (lì setTimeout e setInterval sono fermi). */
export const onTick = (fn:()=>void) => listen('onTick', fn);
export const onHeadsetButton = (fn:(key:string)=>void) => listen('onHeadsetButton', e => fn(String(e?.key || '')));
export const onSpeechEnd = (fn:(id:string)=>void) => listen('onSpeechEnd', e => fn(String(e?.id || '')));
