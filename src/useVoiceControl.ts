// Microfono in allenamento: si accende da solo, resta acceso anche a schermo spento, riparte dopo ogni errore.
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { getHeadset, isRouted, micInUse, onHeadsetButton, onHeadsetChange, onTick, setHeadsetButton, setHeadsetRoute, setListening, startSession, stopSession, type Headset } from './headset';
import { PhraseTracker, retryPlan, shouldListen } from './voicecontrol';
import { say, speakingText } from './voice';

const WORDS = ['fatto','serie fatta','serie completata','coach','avanti','salta','indietro','chili','ripetizioni','timer','recupero','cronometro','ferma','quanto manca','peso','ripeti','silenzio','aiuto','annulla','correggi','segna','spunta','inizia','apri','pausa','riprendi','round','chiudi','salva','fine corsa','mi senti','termina allenamento'];
// Da Android 13 l'app passa lei l'audio del microfono al riconoscimento: ascolto senza pause, senza bip e dagli auricolari.
const CAN_STREAM = Platform.OS === 'android' && Number(Platform.Version) >= 33;
const START_TIMEOUT = 10000;
const SILENT_TIMEOUT = 20000;

// Prima il servizio vocale predefinito del telefono. Se resta muto (su Samsung può essere quello di Bixby, che può non accettare l'audio dall'app)
// si passa a quello di Google e al modo classico; quello che ha funzionato si tiene.
type Way = {service?:string, stream:boolean};
function listenWays():Way[] {
  let found:string[] = [];
  if (Platform.OS === 'android') { try { found = ExpoSpeechRecognitionModule.getSpeechRecognitionServices(); } catch {} }
  const google = ['com.google.android.tts', 'com.google.android.googlequicksearchbox'].filter(p=>found.includes(p));
  const ways:Way[] = [];
  if (CAN_STREAM) { ways.push({stream:true}); if (google[0]) ways.push({service:google[0], stream:true}); }
  google.forEach(service=>ways.push({service, stream:false}));
  ways.push({stream:false}); // servizio predefinito del telefono
  return ways;
}
let ways:Way[] = [];
let wayIndex = 0;
let wayProven = false;
const LOUD = 5;             // livello del microfono con qualcuno che parla
const DEAF_LOUD = 15;       // secondi di voce senza una parola riconosciuta
const DEAF_ENDS = 3;        // ascolti di fila finiti senza testo
const DEAF_MS = 45000;

const SOFT = ['no-speech','speech-timeout','aborted']; // interruzioni normali, non guasti

export type VoiceStatus = 'off' | 'starting' | 'on' | 'retry';

type Options = {
  active:boolean;                 // allenamento o corsa in corso
  mode:string;                    // 'auricolari' | 'sempre' | 'mai'
  mic:string;                     // 'auricolari' | 'telefono'
  button?:boolean;                // il tasto degli auricolari accende e spegne il microfono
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
  const tracker = useRef(new PhraseTracker());
  const loud = useRef(0);              // secondi di voce senza testo
  const emptyEnds = useRef(0);
  const gotText = useRef(false);       // l'ascolto in corso ha dato del testo
  const level = useRef(0); const problem = useRef('');
  const offline = useRef(false);
  const greeted = useRef(false);
  const wrongMic = useRef(0);          // volte in cui ascoltava dal telefono invece che dagli auricolari
  const armed = useRef(false);         // tasto degli auricolari in uso: il servizio resta attivo anche a microfono spento
  const lastKey = useRef('');

  function begin() {
    retryAt.current = 0;
    if (!wanted.current || running.current) return;
    // fuori dall'allenamento, con l'app non in vista, il microfono aspetta: riparte quando si torna nell'app
    if (!session.current && AppState.currentState !== 'active') { retryAt.current = Date.now(); return; }
    const useHeadset = opt.current.mic !== 'telefono' && headsetRef.current.connected;
    const routed = setHeadsetRoute(useHeadset);
    setUsingHeadset(routed);
    if (!ways.length) ways = listenWays();
    const way = ways[wayIndex]; tracker.current.reset(); gotText.current = false;
    running.current = true; startedAt.current = signalAt.current = Date.now(); hasLevels.current = false; lastError.current = '';
    try {
      ExpoSpeechRecognitionModule.start({lang:'it-IT', interimResults:true, continuous:way.stream, maxAlternatives:4, contextualStrings:WORDS,
        requiresOnDeviceRecognition:offline.current, ...(way.service ? {androidRecognitionServicePackage:way.service} : {}),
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
    // questo modo dà solo errori: si prova il successivo
    else if (fails.current >= 4 && lastError.current !== 'network' && !wayProven) nextWay();
    if (lastError.current && fails.current > 1) setStatus('retry');
    retryAt.current = Date.now() + r.waitMs;
    setTimeout(check, r.waitMs + 20);
  }

  function check() {
    if (!wanted.current) return;
    const now = Date.now();
    flush();
    if (deaf()) { nextWay(); if (running.current) return restart(); }
    if (!running.current) { if (retryAt.current && now >= retryAt.current) begin(); return; }
    // chiesti gli auricolari ma registra il telefono (collegamento Bluetooth lento o caduto): si richiede il microfono da capo
    if (isRouted() && now - startedAt.current > 5000) {
      const mic = micInUse();
      if (mic === 'auricolari') wrongMic.current = 0;
      else if (mic === 'telefono' && wrongMic.current < 4) {
        wrongMic.current += 1;
        if (wrongMic.current < 4) { setHeadsetRoute(false); return restart(); }
        setUsingHeadset(false); say('Gli auricolari non danno il microfono, ti ascolto dal telefono', true, true);
      }
    }
    // il microfono può morire in silenzio (cambio auricolari, telefonata): se tace troppo si riparte
    const stuck = hasLevels.current ? now - signalAt.current > SILENT_TIMEOUT : signalAt.current === startedAt.current && now - startedAt.current > START_TIMEOUT;
    if (stuck) restart();
  }

  function nextWay() { wayIndex = (wayIndex + 1) % ways.length; loud.current = 0; emptyEnds.current = 0; }
  /** Acceso ma sordo: c'è voce e non arriva nemmeno una parola. */
  function deaf() {
    if (wayProven || ways.length < 2 || !ways[wayIndex]) return false;
    if (loud.current >= DEAF_LOUD) return true;
    return ways[wayIndex].stream && (emptyEnds.current >= DEAF_ENDS || (running.current && !gotText.current && !hasLevels.current && Date.now() - startedAt.current > DEAF_MS));
  }
  function hear(list:string[], spoken:string) { if (list.length) opt.current.onHeard(list, {always:true, speaking:spoken || speakingText(), headset:isRouted()}); }
  /** Usa il testo provvisorio appena è fermo, senza aspettare che il telefono lo dichiari definitivo. */
  function flush(force = false) {
    if (!wanted.current) return;
    const d = tracker.current.due(Date.now(), force); if (d) { setPartial(''); return hear([d.text], d.spoken); }
    const w = tracker.current.waitMs(Date.now()); if (w >= 0) setTimeout(flush, w + 20);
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
    wanted.current = true; wrongMic.current = 0; ready.current = false; heard.current = false; fails.current = 0;
    setStatus('starting');
    let granted = false;
    // prima si controlla e basta: a schermo spento la richiesta non si può mostrare
    try { granted = (await ExpoSpeechRecognitionModule.getPermissionsAsync()).granted || (await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted; } catch {}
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
  /** Android concede il microfono a schermo spento solo se il servizio è partito con l'app aperta: con il tasto attivo si avvia prima. */
  async function arm() {
    let granted = false;
    try { granted = (await ExpoSpeechRecognitionModule.requestPermissionsAsync()).granted; } catch {}
    if (granted && armed.current && !session.current && AppState.currentState === 'active') session.current = startSession();
  }
  function turnOff() { mutedByUser.current = true; release(); if (!armed.current) endSession(); }
  function toggle() {
    if (wanted.current) return turnOff();
    mutedByUser.current = false; turnOn();
  }

  useEffect(() => onHeadsetButton(key => {
    if (!armed.current) return;
    lastKey.current = `${key} ${new Date().toTimeString().slice(0, 5)}`;
    greeted.current = false; // "ti ascolto" a ogni tocco: lo schermo può essere spento
    const off = wanted.current; toggle();
    if (off) say('Microfono spento', true);
  }), []);

  useSpeechRecognitionEvent('start', () => {
    signalAt.current = Date.now() + 1;
    if (!wanted.current) return;
    setStatus('on');
    if (opt.current.active && !greeted.current) {
      greeted.current = true;
      say(isRouted() ? 'Ti ascolto dagli auricolari' : 'Ti ascolto dal microfono del telefono', true, true);
    }
  });
  useSpeechRecognitionEvent('volumechange', (ev:any) => {
    level.current = Number(ev?.value) || 0; if (level.current >= LOUD) loud.current += 1;
    hasLevels.current = true; heard.current = true; signalAt.current = Date.now(); });
  useSpeechRecognitionEvent('result', (ev:any) => {
    signalAt.current = Date.now();
    if (!wanted.current) return;
    const alternatives = (Array.isArray(ev?.results) ? ev.results : []).map((r:any)=>String(r?.transcript || ''));
    if (alternatives.some(Boolean)) { loud.current = 0; emptyEnds.current = 0; gotText.current = true; wayProven = true; heard.current = true; fails.current = 0; }
    if (ev?.isFinal === false) {
      if (!speakingText()) setPartial(alternatives[0] || '');
      tracker.current.partial(alternatives[0] || '', Date.now(), speakingText());
      return flush();
    }
    setPartial(''); setStatus('on');
    const f = tracker.current.final(alternatives); hear(f.list, f.spoken);
  });
  useSpeechRecognitionEvent('error', (ev:any) => {
    const code = String(ev?.error || 'unknown');
    if (code === 'aborted' && lastError.current) return;
    lastError.current = code; if (code !== 'aborted') problem.current = code;
    if (!SOFT.includes(code)) fails.current += 1;
  });
  useSpeechRecognitionEvent('end', () => {
    running.current = false; setPartial('');
    if (!wanted.current) return;
    flush(true); // frase rimasta provvisoria alla fine dell'ascolto
    if (!wanted.current) return; // era "spegni microfono"
    if (!gotText.current) emptyEnds.current += 1;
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

  const useButton = !!options.button && options.active && headset.connected;
  useEffect(() => {
    armed.current = useButton; setHeadsetButton(useButton);
    if (useButton) arm(); else if (!wanted.current) endSession();
  }, [useButton]);
  useEffect(() => { setListening(status !== 'off'); }, [status]);

  // con l'app aperta il controllo usa un timer normale, a schermo spento il servizio nativo
  const watching = options.active || status !== 'off';
  useEffect(() => { if (!watching) return; const id = setInterval(check, 2000); return () => clearInterval(id); }, [watching]);
  useEffect(() => onTick(() => { if (AppState.currentState === 'active') return; check(); opt.current.onBackgroundTick(); }), []);
  // tornati nell'app: se Android aveva negato l'ascolto a schermo spento, si riavvia il servizio
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active' && armed.current && !session.current) arm();
      if (!wanted.current || !ready.current) return;
      if (st === 'background' && !session.current) return suspend();
      if (st !== 'active') return;
      if (opt.current.active) session.current = startSession();
      check();
    });
    return () => sub.remove();
  }, []);

  /** Per capire cosa succede sul telefono: servizio, modo, livello del microfono, ultimo errore. */
  const details = () => { const w = ways[wayIndex]; return [w ? `${w.service?.split('.').pop() || 'predefinito'} · ${w.stream ? 'continuo' : 'classico'}` : 'mai acceso', wayProven ? 'parole ricevute' : 'nessuna parola finora', `microfono: ${micInUse() || 'non rilevato'}`, `livello ${Math.round(level.current)}`, `ultimo errore: ${problem.current || 'nessuno'}`, offline.current ? 'senza rete' : '', armed.current ? `tasto auricolari: ${lastKey.current || 'mai ricevuto'}` : ''].filter(Boolean).join(' · '); };

  return {details, listening: status !== 'off', status, headset, usingHeadset, partial, toggle, turnOff};
}
