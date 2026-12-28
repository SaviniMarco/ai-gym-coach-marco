# Backlog e stato funzioni

Fonte: la checklist della verifica del 26/11 (v0.10.0, build 40), confrontata con il codice della v0.11.0.
Legenda: ✅ fatto · 🟡 parziale · ⬜ da fare · 📱 da verificare sul telefono

## P0 — Dati, salvataggi, backup

| Voce | Stato | Dove / note |
|---|---|---|
| Salvataggi permanenti dopo l'aggiornamento dell'APK | ✅ 📱 | `src/storage.ts`: file JSON nella cartella documenti dell'app, con copia in AsyncStorage. Il `versionCode` cresce a ogni build CI e la firma resta la stessa, quindi l'APK si installa sopra quello vecchio |
| Errore di salvataggio non più silenzioso | ✅ | Icona ⚠ nell'header e messaggio in Altro → Dati |
| Backup esterno indipendente dall'installazione | ✅ 📱 | Cartella scelta dall'utente (SAF), backup automatico |
| Rotazione automatica dei backup | ✅ | Esterni: `latest` + ultimi 7 giorni. Interni: ultimi 10 snapshot |
| Foto nei backup | ✅ | v0.15: copia incrementale automatica nella cartella esterna + "Backup + foto" manuale |
| Importazione e ripristino completo dello storico | ✅ | Sostituisci oppure unisci senza duplicati; snapshot automatico prima di ogni operazione |
| Compatibilità con le versioni precedenti | ✅ | `migrateState()` in `src/logic.ts`, coperta da test |
| Controllo dipendenze e migrazioni | ✅ | Versioni fisse (Expo SDK 58) + `package-lock.json` + `npm ci`; test in CI prima della build |

## P1 — Allenamento, timer, schede

| Voce | Stato | Dove / note |
|---|---|---|
| Navigazione libera tra gli esercizi | ✅ | Chip in alto + Prec./Succ.; il timer non si azzera più cambiando esercizio |
| Timer recupero in background con notifica | ✅ 📱 | `src/notify.ts`: notifica locale schedulata; barra timer sempre visibile |
| Circuiti guidati (round, stazioni, recuperi) con spiegazione di ogni stazione | ✅ 📱 | v0.21: `src/circuit.ts` + `CircuitPanel`; stazioni su macchina segnalate e sostituibili |
| Riconoscimento struttura schede importate (circuiti, superset annidati, a tempo) | ✅ | v0.21: `normalizeBundle()` + riepilogo all'import |
| Schermo acceso durante l'allenamento | ✅ | `expo-keep-awake`, disattivabile |
| Copia rapida della serie precedente | ✅ | Icona ↓ su ogni serie + "Come l'ultima volta" |
| Carichi dell'ultimo allenamento | ✅ | "prima 45×10" su ogni serie + box Ultima volta/Suggerito |
| Durata in minuti:secondi | ✅ | Accetta `1:30`, `1'30`, `90`, `2 min` |
| Riscaldamento, RPE, tipo di serie | ✅ | Il riscaldamento non conta nel volume né nei record |
| Allenamento libero | ✅ | |
| Riepilogo e conferma prima del salvataggio | ✅ | Pannello Riepilogo |
| Inserimento numerico senza cancellare valori | ✅ | v0.12: campi vuoti, suggerimento in grigio, ✓ lo applica |
| Prossimo allenamento automatico | ✅ | Giorno successivo all'ultimo fatto (`nextWorkoutFor`) |
| Alternative solo dalla scheda + rigenerazione | ✅ | Anche quelle scritte nel testo; export "Rigenera scheda" |
| Colori personalizzabili | ✅ | Altro → Aspetto |
| Sostituzione esercizio in sessione | ✅ | Alternative della scheda + libreria; l'originale resta tra le alternative |
| Editor completo esercizi + alternative | ✅ | Schede → Modifica |
| Controllo ≥ 3 alternative | ✅ | Avviso all'import, nel giorno e su ogni esercizio |
| Compatibilità `ai_gym_coach_bundle_v4` | ✅ | Template in `schemas/`, testato |
| Libreria esercizi con foto e istruzioni | ✅ 📱 | v0.13: foto ufficiali Technogym da catalogo + scheda tecnica completa. Panatta e attrezzi generici senza foto. Prima: 🟡 | Dettaglio con istruzioni, record e grafico. Le foto ci sono solo se impostate (URL, galleria o fotocamera): la libreria di base non ha immagini proprie |

## P2 — Storico, statistiche, grafica

| Voce | Stato | Dove / note |
|---|---|---|
| Modifica degli allenamenti precedenti | ✅ | |
| Data e durata originali conservate dopo la modifica | ✅ | Bug v10 corretto: prima la data diventava "oggi" |
| Duplicazione di un allenamento | ✅ | "Ripeti" riparte da esercizi e carichi di quella sessione |
| Ricalcolo statistiche dopo modifica, import o eliminazione | ✅ | I record sono derivati dallo storico (`rebuildRecords`) |
| PR e 1RM stimato | ✅ | Bug v10 corretto: "miglior peso" era quello dell'ultima sessione, non quello di sempre |
| Grafico di progressione per esercizio | ✅ | Tocca un esercizio o un record |
| Record cardio corretti | ✅ | Tempo, distanza e round gestiti separatamente |
| Memoria per esercizio, non per posizione nella scheda | ✅ | v0.24: `memoryKey`, `recordFor`, `previousLogOf` in `src/logic.ts` |
| Grafici di miglioramento | ✅ 📱 | v0.24: `src/progress.ts` + `src/charts.tsx` |
| Check del fisico (partenza, evoluzione, foto a confronto) | ✅ 📱 | v0.24: `src/screens/body.tsx` |
| Dashboard progressi | ✅ | Settimane, volume, serie per muscolo, peso corporeo |
| Progressione intelligente | 🟡 | Doppia progressione sui carichi (aumenta solo al top del range). Da fare: progressione per ripetizioni e tempo |
| Grafica, navigazione, layout Android | ✅ 📱 | Safe area reale, tab con icone, pannelli modali, tasto indietro gestito |

## P3 — Evolutive

- ✅ Scarico automatico dopo 3 sedute senza progressi (v0.15)
- ✅ Superset guidati, indicazioni vocali, report settimanale (v0.15)
- ✅ Profili multipli, immagini offline, inventario palestra (v0.15)
- ✅ Foto e omino animato per ogni esercizio (v0.13-0.14)
- ✅ Backup esterno automatico con foto (v0.15)
- ⬜ Suggerimento automatico dell'alternativa se un attrezzo viene sostituito spesso
- ⬜ Progressione per ripetizioni e tempo (oggi la doppia progressione vale per i carichi)
- ⬜ Test UI end-to-end (oggi sono testati la logica, la migrazione dati, la scheda e gli schemi di movimento)
- 📱 Da verificare sul telefono: voce, superset, cambio profilo, cache immagini, copia foto nella cartella esterna

## v0.16 — Schede multiple e funzionale

| Voce | Stato | Note |
|---|---|---|
| Più schede con scelta di quella in uso | ✅ | `programProgress`, `nextWorkoutFor(…, activeProgramId)` |
| Traccia per scheda (ultimo giorno, prossimo, sessioni) | ✅ | Schede + Home + filtro storico |
| Timer AMRAP / EMOM / For Time / Tabata / intervalli / round | ✅ 📱 | `wodClock` (puro, testato) + `WodPanel` |
| Record WOD (round, tempo più basso nei For Time) | ✅ | |
| Scheda funzionale personalizzata | ✅ | `schede/Funzionale_CrossFit_4_giorni.json` |

## v0.17 — Ambienti separati

| Voce | Stato | Note |
|---|---|---|
| Interruttore Palestra / CrossFit in Home | ✅ 📱 | `selectEnv`, `settings.environment` |
| Schede, storico, record, report separati per ambiente | ✅ | `programEnv`, `workoutEnv`, `historyForEnv` (testati) |
| Colore per ambiente | ✅ | `themeAccentCrossfit` |

## v0.18 — Correzioni dal campo (11/12)

| Voce | Stato | Note |
|---|---|---|
| Cronometro per serie a tempo | ✅ 📱 | `newSetClock`/`setClockView` (puri, testati) + `SetClockPanel` |
| Tempo scritto in secondi ("45") | ✅ | `parseDurationInput`, tastiera numerica |
| Ritorno agli esercizi saltati | ✅ | `nextExerciseIndex`, `skippedBefore` (testati) |
| Peso: scheda la prima volta, poi ultimo usato | ✅ | `suggestedWeightFor`, `setWeightHint` (testati) |
| Kg di esempio obbligatori nella scheda | ✅ | Brief + avviso import/Schede (`missingWeight`) |
| Prossimo giorno anche dopo reimport della scheda | ✅ | `workoutsOfProgram` per id o titolo |

## v0.19 — Catalogo attrezzi e comandi vocali (12/12)

| Voce | Stato | Note |
|---|---|---|
| Catalogo macchine di marca (Technogym, Panatta e altri) | ✅ | `CATALOG` in `src/gym.ts` (testato): elenco curato, non completo |
| Checklist attrezzi presenti + "Crea con AI" | ✅ 📱 | Sheet `gym`, `gymSummary().brandMachines` nella richiesta |
| Alternative nascoste se la macchina non è spuntata | ✅ | `isAvailable` + `catalogMatches` (testati) |
| Comandi vocali | ✅ 📱 | `parseVoiceCommand` (puro, testato) + `expo-speech-recognition` |
| Audio a richiesta (stato, peso, cosa manca, ripeti) e 3-2-1 | ✅ 📱 | |
| Storico per l'AI (riassunto + istruzioni + schema v4) | ✅ | `historyForAI` (puro, testato) |
| Barra fissa Prec./mic/Succ. in allenamento | ✅ 📱 | |
| Dimensione testo e pulsanti | ✅ 📱 | `TEXT_SIZES` in `src/theme.ts` |
| Foto ufficiali per le macchine non Technogym | ⬜ | Oggi solo Technogym (`src/equipment.ts`) |

## v0.20 — Menu principale e corsa (13/12)

| Voce | Stato | Note |
|---|---|---|
| Home a menu (Palestra / CrossFit / Corsa) | ✅ 📱 | `homeView`, `envCards` in App.tsx |
| Cambio ambiente con allenamento aperto | ✅ | `requestEnv`, chiusura automatica dei dimenticati (`isStaleWorkout`, testato) |
| Durata sessione senza ore fantasma | ✅ | `sessionMinutes` (testato) |
| Corsa GPS con schermo spento | ✅ 📱 | `src/run.ts` (servizio in primo piano), logica in `logic.ts` (testata) |
| Record corsa, km parziali, GPX | ✅ | `runSummary`, `bestEffort`, `kmSplits`, `toGPX` |
| Sincronizzazione diretta con Strava (API) | ⬜ | Serve un'app Strava registrata (OAuth). Oggi: export GPX |
| Mappa reale sotto il tracciato | ⬜ | Serve una chiave Google Maps; oggi tracciato disegnato senza mappa |

## v0.22 — Verifica completa e semplificazione (21/12)

| Voce | Stato | Note |
|---|---|---|
| Nessuna serie fatta persa con alternative o "− Serie" | ✅ | `replaceBlock`, `removableSetIndex` (testati) |
| Import "Sostituisci" limitato all'ambiente + snapshot | ✅ | `replaceProgramsSameEnv` (testato) |
| Recupero con prossima serie, riepilogo a fine allenamento | ✅ 📱 | `upNext`, `allSetsDone` (testati) |
| Progressi e Altro a sezioni, cambio ambiente ovunque | ✅ 📱 | `Section`, `Segmented`, `DateField` in components |
| Tasto indietro: ambiente → menu | ✅ 📱 | |

## v0.23 — Voce con auricolari (21/12)

| Voce | Stato | Note |
|---|---|---|
| Ascolto continuo automatico con auricolari, ripresa dagli errori | ✅ 📱 | `src/useVoiceControl.ts`, decisioni in `src/voicecontrol.ts` (puro, testato) |
| Microfono Bluetooth, ascolto a schermo spento | 📱 | Modulo nativo `modules/headset-voice`: mai provato su un telefono |
| Conferma a voce / suono / schermo, "annulla" e "correggi" | ✅ 📱 | `VoiceBanner`, `parseVoiceCommand` |

## Bug noti / da verificare sul telefono

- 📱 Permesso notifiche al primo avvio del timer (Android 13+). Se negato, il timer funziona lo stesso ma senza notifica a schermo bloccato.
- 📱 Corsa: GPS a schermo spento (risparmio batteria Samsung può fermarlo: togliere l'app dall'ottimizzazione batteria), annunci vocali con la musica.
- 📱 Comandi vocali: riconoscimento con rete e senza; ascolto continuo con la musica in cuffia.
- 📱 Tastiera sui campi in basso nella schermata Allenamento (edge-to-edge di Android 15+).

## v0.25 — Corsa guidata e WOD senza scheda

| Voce | Stato | Note |
|---|---|---|
| Allenamenti di corsa: pronti, creati, importati | ✅ 📱 | `src/runplan.ts`, editor in `src/screens/run.tsx`; salvati in `settings.runWorkouts` |
| Voce e avanzamento della corsa a schermo spento | ✅ 📱 | `runTick()` guidato dal GPS |
| Pausa automatica | ✅ 📱 | Spenta di default: da provare sul telefono |
| WOD di riferimento e timer senza scheda | ✅ 📱 | `src/wod.ts`, `src/screens/wod.tsx` |
| Mappa stradale sotto il percorso, battito da fascia o orologio | ⬜ | |

## v0.28 — Esercizi per lato (28/12)
- [x] Timer, circuiti, superset e ripetizioni contati per lato
- [ ] Da confermare sul telefono

## v0.27 — Tasto degli auricolari (28/12)
- [x] Play/pausa degli auricolari accende e spegne il microfono (opzione)
- [x] v0.27.1: "chiudi chiamata" letto come secondo tocco; controllo del microfono che registra davvero
- [ ] Sul telefono: accensione con musica e a schermo spento, spegnimento con il microfono Bluetooth in uso (alcuni auricolari lì mandano "chiudi chiamata"), brano avanti e indietro

## v0.26.2 e v0.26.3 — "Fatto" a voce e serie a tempo in automatico (26/12)
- [x] "Fatto" riconosciuto da testo provvisorio e con una lettera sbagliata (da confermare sul telefono)
- [x] Serie a tempo: dopo il primo ▶ recupero e serie successiva partono da soli
- [ ] Provare la sequenza automatica sul telefono a schermo spento

## v0.26 — Comandi vocali in ogni schermata (22/12)

| Voce | Stato | Note |
|---|---|---|
| Colore unico dei pulsanti vocali | ✅ | `C.voice`, `voiceColorFor` (theme.ts), `Btn voice="frase"` |
| Microfono in ogni schermata, finestra e recupero | ✅ 📱 | `VoiceCtx`, `MicButton`, `VoiceStrip` |
| Comandi per corsa, WOD, circuiti, cronometro, navigazione | ✅ 📱 | `resolveCommand` (voicecontrol.ts, testato) |
