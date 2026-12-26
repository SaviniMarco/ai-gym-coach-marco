# Gym Coach Marco

App Android personale per l'allenamento: schede generate con ChatGPT (JSON v4), allenamento live con timer e notifiche, storico, record e progressi. Tutti i dati restano sul telefono, con backup esterno.

**Versione:** 0.16.0 · Expo SDK 58 · vedi [CHANGELOG](CHANGELOG.md) · stato funzioni in [docs/BACKLOG.md](docs/BACKLOG.md) · struttura in [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md)

## Funzioni principali
- Più schede insieme (sala, funzionale…): scegli quella in uso, ognuna ricorda i suoi giorni
- Prossimo allenamento proposto in automatico (rotazione dei giorni)
- WOD stile CrossFit: AMRAP, EMOM, For Time, Tabata con timer, voce e punteggio
- Tabella serie con suggerimenti in grigio, timer con notifica, voce, superset guidati
- Foto ufficiali delle macchine, dimostrazioni e omino animato per ogni esercizio
- Alternative solo dalla scheda e solo con gli attrezzi della tua palestra
- Record, 1RM, doppia progressione, scarico automatico, report settimanale, grafici
- Profili multipli, temi colore, backup automatico con foto

## Flusso d'uso
1. **Altro → Profilo per ChatGPT Coach → Esporta richiesta.** Passa il file a ChatGPT: risponde con un JSON `ai_gym_coach_bundle_v4`.
2. **Schede → Importa.** Puoi aggiungere la scheda a quelle esistenti o sostituirle; lo storico non viene toccato.
3. **Home → Inizia scheda.** Per ogni serie: kg/rip. precompilati, ✓, timer automatico, notifica a fine recupero.
4. **Termina → Riepilogo → Salva.** Record e progressione si aggiornano da soli.

## Dati e backup
- Salvataggio automatico su file nell'app (resta quando aggiorni l'APK).
- **Collega una cartella** (Altro → Dati, ad esempio `Download/GymCoachMarco`): backup automatico `latest` + una copia al giorno per gli ultimi 7 giorni. Questo backup sopravvive anche alla disinstallazione.
- **Snapshot interni**: uno al giorno, più uno prima di ogni operazione rischiosa.
- **Backup + foto**: file unico con dentro anche le foto.

## Build APK
Basta un push su `main` (o l'avvio manuale da Actions → *Build Android Release APK*). L'APK si scarica dagli Artifacts della run. Anche le PR producono un APK di prova.

```bash
npm ci
npm run typecheck   # controllo TypeScript
npm test            # logica, record, migrazione dati
npm start           # sviluppo con Expo
```

## Formato scheda
Template: [`schemas/ai_gym_coach_bundle_v4_template.json`](schemas/ai_gym_coach_bundle_v4_template.json). Ogni esercizio deve avere un `tracking.mode` e almeno 3 `alternatives`.
