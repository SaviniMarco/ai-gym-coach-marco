# Changelog

## v0.11.0 — 2026-12-05

### Dati e backup (P0)
- Salvataggio principale su file (scrittura atomica), con copia in AsyncStorage: nessun limite di 6 MB, dati conservati dopo l'aggiornamento.
- Gli errori di salvataggio sono visibili (prima venivano ignorati).
- Snapshot interni a rotazione (1 al giorno + prima di import, ripristino, reset ed eliminazioni) con ripristino da Altro → Snapshot.
- Backup esterno con file `latest` + copie degli ultimi 7 giorni.
- "Backup + foto": backup completo che include le foto (progressi ed esercizi).
- Migrazione automatica dei dati delle versioni precedenti (`migrateState`), con test.
- Foto di esercizi e progressi copiate nella cartella dell'app: prima la foto da fotocamera poteva sparire.
- Import scheda: scelta tra aggiungere o sostituire. Import backup: scelta tra sostituire o unire lo storico.

### Allenamento (P1)
- Notifica di fine recupero anche a schermo bloccato; barra timer sempre visibile con −15/+15/Salta.
- Il timer non si azzera più quando cambi esercizio.
- Schermo sempre acceso durante l'allenamento (disattivabile).
- Copia della serie sopra con un tocco; "Come l'ultima volta" riempie tutte le serie.
- Durata in formato m:ss.
- Ripetizioni precompilate col minimo del range.
- Sostituendo un esercizio, l'originale resta tra le alternative.
- Il circuito ora si vede nella schermata Allenamento.

### Schede
- Editor delle alternative (aggiungi, modifica, rimuovi); tipo e modalità di registrazione scelti con i chip.
- Avviso per gli esercizi con meno di 3 alternative.
- Libreria con filtro attivo visibile, dettaglio esercizio con istruzioni, record e grafico.
- 10 esercizi in più nella libreria di base (panca, squat bilanciere, cavi, cardio…).

### Storico e statistiche (P2)
- Corretto: modificando un allenamento passato, la data diventava "oggi" e la durata veniva ricalcolata.
- Corretto: "miglior peso" e "1RM" erano quelli dell'ultima sessione, non i record di sempre.
- I record si ricalcolano dallo storico dopo ogni modifica, eliminazione o import.
- Doppia progressione: il peso suggerito aumenta solo quando tutte le serie arrivano al top del range.
- Il riscaldamento è escluso da volume e record.
- Date in ora locale (prima in UTC: dopo mezzanotte l'allenamento finiva nel giorno sbagliato).
- Dashboard: allenamenti per settimana, volume per sessione, serie per muscolo, peso corporeo.
- "Ripeti" un allenamento dallo storico; dettaglio espandibile per ogni sessione.
- Calendario settimanale in Home: pianifica in qualsiasi data; la spunta "fatto" è automatica.

### Layout
- Safe area reale (niente più padding fisso sotto la barra di navigazione).
- Barra di navigazione con icone (5 tab: il calendario è passato in Home).
- Picker esercizi, riepilogo e dettagli in pannelli modali.
- Gestione della tastiera e del tasto indietro di Android.
- Nuova icona e splash.

### Progetto
- Versioni bloccate su Expo SDK 58 + lockfile (prima "latest" ovunque).
- La CI esegue typecheck e test prima della build; `versionCode` automatico; APK con nome versione/build; build anche sulle PR.
- Codice diviso in moduli (`src/`); documentazione in `docs/`.

## v0.10.0 — build 40
Versione precedente (dati strutturati, schema v4).
