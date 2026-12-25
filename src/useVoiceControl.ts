// Microfono in allenamento: si accende da solo, resta acceso anche a schermo spento, riparte dopo ogni errore.
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { getHeadset, isRouted, onHeadsetChange, onTick, setHeadsetRoute, startSession, stopSession, type Headset } from './headset';
import { retryPlan, shouldListen } from './voicecontrol';
import { say, speakingText } from './voice';

const WORDS = ['coach','avanti','salta','indietro','fatto','chili','ripetizioni','timer','recupero','cronometro','ferma','quanto manca','peso','ripeti','silenzio','aiuto','annulla','correggi','inizia','apri','pausa','riprendi','round','chiudi','salva','fine corsa','mi senti','termina allenamento'];
// Da Android 13 l'app passa lei l'audio del microfono al riconoscimento: ascolto senza pause, senza bip e dagli auricolari.
const CAN_STREAM = Platform.OS === 'android' && Number(Platform.Version) >= 33;
const START_TIMEOUT = 10000;
const SILENT_TIMEOUT = 20000;

const SOFT = ['no-speech','speech-timeout','aborted']; // interruzioni normali, non guasti

export type VoiceStatus = 'off' | 'starting' | 'on' | 'retry';

type Options = {
  active:boolean;                 // allenamento o corsa in corso
  mode:string;                    // 'auricolari' | 'sempre' | 'mai'
  mic:string;                     // 'auricolari' | 'telefono'
  onHeard:(alternatives:string[], info:{always:boolean, speaking:string, headset:boolean})=>void;
  onBackgroundTick:()=>void;      // un colpo al secondo a schermo spento
};

export function useVoiceControl(options:Options) {
  const [status, setStatus] = useState<VoiceStatus>('off');
  const [headset, setHeadset] = useState<Headset>(getHeadset);
  const [partial, setPartial] = useState('');
  const [usingHeadset, setUsingHeadset] = useState(false);

  const opt = useRef(options); opt.current = options;
  const headsetRef = useRef(headset); headsetRef.current = headset;
  const wanted = useRef(false);        // il microfono deve stare acceso
  const mutedByUser = useRef(false);   // spento a mano: non si riaccende da solo in questo allenamento
  const ready = useRef(false);         // permesso concesso
  const running = useRef(false);
  const heard = useRef(false);         // da quando è acceso ha funzionato almeno una volta
  const session = useRef(false);
  const startedAt = useRef(0);
  const signalAt = useRef(0);          // ultimo segno di vita del riconoscimento
  const hasLevels = useRef(false);
  const retryAt = useRef(0);
  const fails = useRef(0);
  const lastError = useRef('');
  const stream = useRef(CAN_STREAM);
  const offline = useRef(false);
  const greeted = useRef(false);

  function begin() {
    retryAt.current = 0;
    if (!wanted.current || running.current) return;
    // fuori dall'allenamento, con l'app non in vista, il microfono aspetta: riparte quando si torna nell'app
    if (!session.current && AppState.currentState !== 'active') { retryAt.current = Date.now(); return; }
    const useHeadset = opt.current.mic !== 'telefono' && headsetRef.current.connected;
    const routed = setHeadsetRoute(useHeadset);
    setUsingHeadset(routed);
    running.current = true; startedAt.current = signalAt.current = Date.now(); hasLevels.current = false; lastError.current = '';
    try {
      ExpoSpeechRecognitionModule.start({lang:'it-IT', interimResults:true, continuous:stream.current, maxAlternatives:4, contextualStrings:WORDS,
        requiresOnDeviceRecognition:offline.current,
        volumeChangeEventOptions:{enabled:true, intervalMillis:1000},
        androidIntentOptions:{EXTRA_LANGUAGE_MODEL:'web_search'}});
    } catch { running.current = false; lastError.current = 'unknown'; fails.current += 1; plan(); }
  }

  /** Riprova più tardi. setTimeout basta con l'app aperta; a schermo spento ci pensa onTick. */
  function plan() {
    if (!wanted.current) return;
    // il riconoscimento sul telefono non è pronto (italiano non scaricato): si torna a quello in rete
    const offlineFailed = offline.current && !!lastError.current && !SOFT.includes(lastError.current);
    if (offlineFailed) { offline.current = false; lastError.current = 'network'; fails.current = Math.max(3, fails.current); }
    const r = retryPlan(lastError.current, fails.current, heard.current);
    if (r.notice === 'network') say('Rete assente: i comandi vocali tornano appena c’è campo', true, true);
    if (r.giveUp) {
      mutedByUser.current = true; release();
      if (r.notice === 'permission') Alert.alert('Microfono non autorizzato', 'Per i comandi vocali consenti il microfono nelle impostazioni Android dell’app.');
      else Alert.alert('Comandi vocali non disponibili', 'Il telefono non riconosce l’italiano: installa o aggiorna “Riconoscimento e sintesi vocale” di Google dal Play Store.');
      return;
    }
    // due errori di fila senza rete: si passa al riconoscimento sul telefono, se c'è
    if (!offlineFailed && lastError.current === 'network' && fails.current >= 2) { try { offline.current = ExpoSpeechRecognitionModule.supportsOnDeviceRecognition(); } catch {} }
    // il servizio vocale del telefono non accetta l'audio dall'app: si ripiega sul modo classico
    else if (stream.current && fails.current >= 4 && lastError.current !== 'network') stream.current = false;
    if (lastError.current && fails.current > 1) setStatus('retry');
    retryAt.current = Date.now() + r.waitMs;
    setTimeout(check, r.waitMs + 20);
  }

  function check() {
    if (!wanted.current) return;
    const now = Date.now();
    if (!running.current) { if (retryAt.current && now >= retryAt.current) begin(); return; }
    // il microfono può morire in silenzio (cambio auricolari, telefonata): se tace troppo si riparte
    const stuck = hasLevels.current ? now - signalAt.current > SILENT_TIMEOUT : signalAt.current === startedAt.current && now - startedAt.current > START_TIMEOUT;
    if (stuck) restart();
  }

  function restart() {
    if (!wanted.current || !ready.current) return;
    if (!running.current) return begin();
    startedAt.current = signalAt.current = Date.now();
    try { ExpoSpeechRecognitionModule.abort(); } catch { running.current = false; begin(); }
  }

  function release() {
    wanted.current = false; running.current = false; retryAt.current = 0;
    try { ExpoSpeechRecognitionModule.abort(); } catch {}
    setHeadsetRoute(false); setUsingHeadset(false); setPartial(''); setStatus('off');
  }

  /** Libera il microfono senza spegnere i comandi: si riaccende da solo tornando nell'app. */
  function suspend() {
    if (running.current) { lastError.current = 'aborted'; try { ExpoSpeechRecognitionModule.abort(); } catch { running.current = false; } }
    retryAt.current = Date.now(); setHeadsetRoute(false); setUsingHeadset(false); setPartial('');
  }

  async function turnOn() {
    if (wanted.current) return;
    wanted.current = true; ready.current = false; heard.current = false; fails.current = 0;
    setStatus('starting');
    let granted = false;
    try { granted = (await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted; } catch {}
    if (!wanted.current) return; // spento mentre il telefono chiedeva il permesso
    if (!granted) {
      mutedByUser.current = true; release();
      return Alert.alert('Microfono non autorizzato', 'Per i comandi vocali consenti il microfono nelle impostazioni Android dell’app.');
    }
    ready.current = true;
    if (opt.current.active && !session.current) session.current = startSession();
    begin();
  }

  function endSession() { if (session.current) { session.current = false; stopSession(); } }
  function turnOff() { mutedByUser.current = true; release(); endSession(); }
  function toggle() {
    if (wanted.current) return turnOff();
    mutedByUser.current = false; turnOn();
  }

  useSpeechRecognitionEvent('start', () => {
    signalAt.current = Date.now() + 1;
    if (!wanted.current) return;
    setStatus('on');
    if (opt.current.active && !greeted.current) {
      greeted.current = true;
      say(isRouted() ? 'Ti ascolto dagli auricolari' : 'Ti ascolto dal microfono del telefono', true, true);
    }
  });
  useSpeechRecognitionEvent('volumechange', () => { hasLevels.current = true; heard.current = true; signalAt.current = Date.now(); });
  useSpeechRecognitionEvent('result', (ev:any) => {
    signalAt.current = Date.now();
    if (!wanted.current) return;
    const alternatives = (Array.isArray(ev?.results) ? ev.results : []).map((r:any)=>String(r?.transcript || ''));
    if (ev?.isFinal === false) { if (!speakingText()) setPartial(alternatives[0] || ''); return; }
    fails.current = 0; heard.current = true; setPartial(''); setStatus('on');
    opt.current.onHeard(alternatives, {always:true, speaking:speakingText(), headset:isRouted()});
  });
  useSpeechRecognitionEvent('error', (ev:any) => {
    const code = String(ev?.error || 'unknown');
    if (code === 'aborted' && lastError.current) return;
    lastError.current = code;
    if (!SOFT.includes(code)) fails.current += 1;
  });
  useSpeechRecognitionEvent('end', () => {
    running.current = false; setPartial('');
    if (!wanted.current) return;
    // sessione durata a lungo: gli errori precedenti non contano più
    if (Date.now() - startedAt.current > 30000) fails.current = lastError.current ? 1 : 0;
    plan();
  });

  useEffect(() => onHeadsetChange(h => {
    const was = headsetRef.current;
    if (was.connected === h.connected && was.name === h.name) return;
    headsetRef.current = h; setHeadset(h);
  }), []);

  // Si accende da solo in allenamento (secondo le impostazioni). Una volta acceso resta acceso finché non lo si spegne a mano:
  // fine allenamento, auricolari scollegati ed errori non lo spengono.
  const auto = options.active && shouldListen(options.mode, headset.connected);
  const audioKey = `${headset.connected}|${headset.name}|${options.mic}`;
  const lastAudio = useRef(audioKey); const lastMode = useRef(options.mode);
  useEffect(() => {
    const audioChanged = lastAudio.current !== audioKey; const modeChanged = lastMode.current !== options.mode;
    lastAudio.current = audioKey; lastMode.current = options.mode;
    if (!options.active) { mutedByUser.current = false; greeted.current = false; endSession(); if (wanted.current && AppState.currentState !== 'active') suspend(); }
    else if (!wanted.current) { if (auto && !mutedByUser.current) turnOn(); return; }
    else if (modeChanged && options.mode === 'mai') return release(); // scelto adesso nelle impostazioni
    else if (ready.current && !session.current) session.current = startSession();
    if (!wanted.current || !audioChanged) return;
    if (!headset.connected && usingHeadset) say('Auricolari scollegati, ti ascolto dal microfono del telefono', true, true);
    restart(); // si riparte dal microfono giusto
  }, [options.active, options.mode, auto, audioKey]);

  // con l'app aperta il controllo usa un timer normale, a schermo spento il servizio nativo
  const watching = options.active || status !== 'off';
  useEffect(() => { if (!watching) return; const id = setInterval(check, 2000); return () => clearInterval(id); }, [watching]);
  useEffect(() => onTick(() => { if (AppState.currentState === 'active') return; check(); opt.current.onBackgroundTick(); }), []);
  // tornati nell'app: se Android aveva negato l'ascolto a schermo spento, si riavvia il servizio
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (!wanted.current || !ready.current) return;
      if (st === 'background' && !session.current) return suspend();
      if (st !== 'active') return;
      if (opt.current.active) session.current = startSession();
      check();
    });
    return () => sub.remove();
  }, []);

  return {listening: status !== 'off', status, headset, usingHeadset, partial, toggle, turnOff};
}
