# Architettura

App Expo (React Native) per Android. È solo locale: niente server e niente account.

```
App.tsx              Stato e azioni (hook, salvataggio, timer, profili); costruisce `ctx` e lo passa alle schermate
src/screens/         Schermate: home, schede, live, progress, tools, sheets (render puri che leggono da ctx)
src/figure.ts        Omino animato: schemi di movimento + cinematica inversa (puro, testato)
src/demos.ts         Dimostrazioni fotografiche (Free Exercise DB, dominio pubblico)
src/equipment.ts     Catalogo foto ufficiali macchine Technogym
src/gym.ts           Inventario attrezzi + catalogo macchine di marca da spuntare (puro, testato)
src/imagecache.ts    Cache immagini nella memoria del telefono
src/circuit.ts       Circuiti guidati: piano round×stazioni, timer a passi, stazioni su macchina, guida tecnica delle stazioni (puro, testato)
src/run.ts           GPS della corsa (expo-location + expo-task-manager, servizio in primo piano)
src/runplan.ts       Corsa guidata: allenamenti a blocchi, avanzamento dei tratti, passo obiettivo, pausa automatica, record (puro, testato)
src/wod.ts           WOD di riferimento, timer, risultati e avvisi (puro, testato); src/screens/wod.tsx il pannello
src/screens/run.tsx  Ambiente Corsa: dashboard, corsa in corso, dettaglio corsa
src/progress.ts      Andamento esercizi, indice di forza, check del fisico (puro, testato)
src/charts.tsx       Grafici a linea (react-native-svg)
src/screens/trends.tsx, body.tsx  Progressi → Grafici e Corpo
src/voice.ts         Indicazioni vocali; il parser dei comandi è parseVoiceCommand in logic.ts
src/useVoiceControl.ts  Microfono in allenamento: accensione automatica, ripresa dagli errori
src/voicecontrol.ts  pickCommand (frase → comando) e resolveCommand (stesso comando, effetto diverso secondo la schermata). Un pulsante comandabile a voce usa `voice="frase"` e C.voice
src/headset.ts       Ponte verso modules/headset-voice (Kotlin): auricolari, servizio microfono, voce
src/data.ts          Costanti: versione, impostazioni di default, brief ChatGPT, libreria esercizi di base
src/logic.ts         Logica pura (nessun import React): normalizzazione JSON, serie, record, date, migrazione dati
src/storage.ts       Persistenza su file, snapshot, foto, backup esterno (SAF)
src/notify.ts        Notifica locale di fine recupero
src/components.tsx   Componenti UI riutilizzabili (Card, Btn, Chip, Sheet, TabBar, RestBar, grafici…)
src/theme.ts         Colori e stili
schemas/             Template JSON v4 (scheda) e richiesta per ChatGPT
tests/               Test della logica (node:test): `npm test`
```

## Flusso dati

1. All'avvio `loadState()` legge, nell'ordine: il file `gymcoach_data.json`, poi AsyncStorage (≤ v10), poi l'ultimo snapshot. Il risultato passa sempre da `migrateState()`.
2. Ogni modifica allo stato viene salvata dopo 500 ms (scrittura atomica: file temporaneo → sostituzione), e subito quando l'app va in background.
3. I record (`records`) non vengono salvati come fonte di verità: si ricalcolano sempre con `rebuildRecords(history)`. Così modifiche, cancellazioni e import non lasciano statistiche sbagliate.
4. Lo storico (`history`) contiene due tipi di voce:
   - `kind:'workout'`: la sessione, con `exercises[].log`
   - `kind:'exercise'`: una voce per esercizio, usata per storico, grafici e record (`exerciseId`, `trackingMode`, `targetReps`, `log`)

## Formato schede

`ai_gym_coach_bundle_v4`. Si accettano anche v3, backup v1/v2 e JSON "liberi" con nomi di campo alternativi (`exercises`, `giorni`, `muscoli`…). Vedi `schemas/ai_gym_coach_bundle_v4_template.json`.

`tracking.mode` decide cosa si registra:

- `weight_reps`: kg + ripetizioni
- `reps`: solo ripetizioni
- `duration`: tempo
- `distance_time`: km + tempo
- `rounds_time`: round + tempo

## Corsa in corso

Lo stato vero è `runRef` (App.tsx), non lo stato React: a schermo spento Android ferma i timer JS e i ridisegni, non il GPS. `runTick()` viene chiamato da ogni posizione (`onGps`) e dal timer da 1 s. Per cambiare la corsa usa sempre `putRun()`.

## Regole per chi modifica il codice (ChatGPT o Claude)

- **Mai** cambiare `STORE_KEY`, il nome del file dati o `android.package`: i dati dell'utente sono legati a questi valori.
- Profili: il profilo `default` usa i nomi storici (`gymcoach_data.json`, `STORE_KEY`, `snapshots/`, `GymCoachMarco_backup_*`); gli altri profili hanno i suffissi `_<id>` (`profilePaths()` in `src/storage.ts`). Il registro è `gymcoach_profiles.json`.
- Schermate: per aggiungere stato o azioni, definiscili in `Main` (App.tsx): finiscono in `ctx` automaticamente solo se aggiunti all'elenco `ctx`. Le schermate li destrutturano in testa.
- Ogni cambio nella struttura dei dati va gestito in `migrateState()` e coperto da un test in `tests/logic.test.ts`. `DATA_VERSION` va incrementato.
- `npm run typecheck && npm test` devono passare: la CI blocca la build se falliscono.
- Annota le modifiche in `CHANGELOG.md` e lo stato delle funzioni in `docs/BACKLOG.md`.
