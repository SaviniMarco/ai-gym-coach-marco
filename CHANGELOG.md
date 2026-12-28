# Changelog

## v0.28 — 2026-12-28
- **Esercizi per lato, in ogni scheda** (anche importata): l'app li riconosce da ripetizioni, nome o esecuzione ("per lato", "per gamba", "per braccio", unilaterale, plank laterale…).
  - A tempo: primo lato, 5 secondi per cambiare, secondo lato, poi serie segnata e recupero. Vale anche per le stazioni a tempo dei circuiti. Si registra il tempo per lato (il più corto dei due se diversi).
  - A ripetizioni: "per lato" è scritto nella colonna, nell'obiettivo e detto a voce; la spunta resta una sola, dopo entrambi i lati.
- **Alternative tra tempo e ripetizioni:** l'esercizio sostituito non eredita più un numero senza senso (i "10 per lato" del Pallof press diventavano un plank laterale di 10 secondi). Ora il plank laterale parte da 20 secondi per lato, gli altri esercizi a tempo da 30.
- L'obiettivo delle serie a tempo dice "sec".
- Voce: "cambia lato".

## v0.27.1 — 2026-12-28
- **Secondo tocco con il microfono Bluetooth acceso:** se gli auricolari lo mandano come "chiudi chiamata", l'app lo riconosce e spegne il microfono. Telefonate e auricolari scollegati non contano.
- **Controllo del microfono in uso:** se con gli auricolari scelti sta registrando il telefono, l'app richiede il microfono giusto da capo; se non ci riesce lo dice a voce. La riga "Stato" mostra quale microfono è in uso.

## v0.27 — 2026-12-28
- **Tasto degli auricolari per il microfono** (Altro → Impostazioni allenamento, spento di base): durante allenamenti e corse il tocco del play/pausa accende e spegne l'ascolto, anche a schermo spento. Finché è attivo il tocco non ferma la musica; brano avanti e indietro vengono passati all'app della musica.
- In Comandi vocali la riga "Stato" mostra l'ultimo tasto ricevuto dagli auricolari.

## v0.26.3 — 2026-12-26
- **Serie a tempo in automatico:** si preme ▶ solo sulla prima serie. Finito il tempo parte il recupero, finito il recupero parte la serie dopo, fino all'ultima dell'esercizio. "Salta" fa partire subito la serie, "Annulla" sul cronometro ferma la sequenza.
- Nei superset con due esercizi a tempo ci sono 10 secondi per cambiare posizione, poi parte il secondo.
- Si spegne dall'esercizio o da Altro → Impostazioni. Serve il recupero automatico attivo.

## v0.26.2 — 2026-12-26
- **"Fatto" e gli altri comandi non aspettano più la conferma del telefono:** con musica e rumore il riconoscimento può non dichiarare mai finita la frase, e il comando restava ignorato. Ora parte appena il testo smette di cambiare. Se poi arrivano i numeri ("fatto … 12") la serie viene corretta, non segnata due volte.
- Se il servizio vocale del telefono resta muto, l'app passa da sola a quello di Google o a un altro modo di ascolto.
- "Fatto" da solo vale anche se il telefono lo trascrive con una lettera sbagliata (patto, atto, fato). Valgono anche "serie fatta", "segna" e "spunta".
- "Fatto" scritto sotto la spunta della serie da fare.
- La riga con la frase sentita e l'esito resta fissa in alto in allenamento: prima spariva scorrendo la pagina.
- In Comandi vocali c'è lo stato del microfono: servizio, modo, livello, ultimo errore.

## v0.26.1 — 2026-12-25
- **Corretto: il microfono dei comandi vocali si spegneva da solo.** Una volta acceso resta acceso, in tutte le schermate, finché non lo spegni tu. Prima si spegneva dopo una frase o 12 secondi fuori dall'allenamento, a fine allenamento, quando gli auricolari si scollegavano (ora passa al microfono del telefono) e dopo tre errori di fila del servizio vocale.
- Fuori dall'allenamento, se esci dall'app il microfono si mette in attesa e riprende quando rientri.

## v0.26.0 — 2026-12-22
**Comandi vocali in ogni schermata**
- **Un colore solo per tutto ciò che si comanda a voce**, uguale in palestra, CrossFit e corsa e diverso dai colori principali scelti in Aspetto. Se la frase è diversa dal testo del pulsante, è scritta sotto.
- **Microfono ovunque:** barra in alto, finestre e riquadro del recupero. In allenamento e in corsa l'ascolto continuo segue le impostazioni; altrove si tocca il microfono e si dice una frase.
- **Recupero:** "salta", "più 15", "meno 15", "quanto manca", "ok", da qualunque schermata. "Salta" ora chiude il recupero; per l'esercizio si dice "salta esercizio".
- **Corsa a voce:** inizia, pausa, riprendi, salta (tratto), quanto manca, fine corsa e poi salva corsa.
- **WOD, circuiti e cronometro a voce:** via, pausa, riprendi, round, togli round, più 5, finito, avanti, indietro, termina circuito.
- **Navigazione a voce:** "apri schede / progressi / grafici / corsa / WOD", "inizia palestra / CrossFit / corsa / libero", "inizia Fran", "esercizio 3", "alternative", "opzioni", "come si fa", "usa suggerito", "salva", "chiudi".
- Abbandonare, eliminare e azzerare restano solo a tocco.
- **Corretto: se saltavi un esercizio di un superset, spuntando una serie sull'altro l'app ti riportava a quello saltato.** Ora resti dove sei; ci torni con "Succ." o toccandolo.
- Corretti: "avanti" durante un circuito cambiava esercizio invece di stazione; "più 10" col cronometro in corso avviava un recupero.

## v0.25.0 — 2026-12-21
Riunisce v0.23 (comandi vocali) e v0.24 (grafici, check del fisico) e aggiunge:

**Corsa**
- **Allenamenti specifici:** 8 pronti (ripetute 400 e 1000, fartlek, salite, piramide, medio, progressivo, lungo) e i tuoi, creati nell'app a blocchi: quante volte, a tempo o a distanza, passo da tenere. "Chiedi all'AI" esporta una richiesta con le corse recenti, "Importa" legge la risposta (`ai_gym_run_v1`).
- **Guida durante la corsa:** tratto attuale, quanto manca, cosa viene dopo; voce e vibrazione a ogni cambio, "Salta" per passare avanti. Nel dettaglio i tempi di ogni tratto e il confronto con l'ultima volta.
- Obiettivo in km o in minuti, passo obiettivo con avviso "accelera / rallenta", obiettivo di km settimanali.
- Pausa automatica quando ti fermi (da attivare; non vale negli allenamenti a tratti, dove i recuperi si fanno anche da fermi).
- Record battuti segnalati a fine corsa. Sforzo da 1 a 10 e nota su ogni corsa.
- **Corretto: a schermo spento la voce dei km non partiva** (Android ferma i timer dell'app): ora dipende dal GPS. La corsa si salva ogni 15 secondi anche a schermo spento.
- Corretti: da fermo restava il passo di prima; ogni pochi secondi si riscrivevano tutti i dati; segnale GPS perso non segnalato.

**CrossFit**
- **WOD e timer senza scheda:** 10 WOD di riferimento (Cindy, Fran, Helen, Annie, Grace, Karen, DT, Angie, Murph e uno a corpo libero) in versione RX o scalata, con record separati. Timer AMRAP, EMOM, For Time, Tabata e a intervalli da impostare al momento, anche dentro un allenamento già aperto.
- Nel WOD: ultima volta e record, movimento successivo, tempo di ogni round, ripetizioni giuste nel 21-15-9, 3-2-1 prima di ogni cambio, notifiche a schermo spento.
- **Corretti i record:** un AMRAP più lungo risultava "record di tempo" e più round non risultavano record; contano anche le ripetizioni extra. Un For Time fermato dal time cap non vale come tempo.
- **Corretti:** "Ripeti" di un WOD ripartiva già finito; EMOM ogni 2 minuti contava il doppio degli intervalli; un For Time chiuso senza contare i round segnava "0 round".

## v0.24.0 — 2026-12-21
**Memoria degli allenamenti**
- **Un esercizio, un solo storico.** Prima la memoria era legata alla posizione nella scheda: lo stesso esercizio in due giorni, tra le alternative o in una scheda nuova ripartiva da zero, e due esercizi diversi nella stessa posizione di due schede potevano scambiarsi i kg. Ora conta il nome dell'esercizio. Vale anche per gli allenamenti già salvati. WOD e circuiti restano separati per scheda.
- Il peso suggerito e "prima" guardano l'ultima volta con lo stesso range di ripetizioni: il giorno pesante non suggerisce i kg a quello leggero.

**Progressi → Grafici (nuovo)**
- Forza complessiva: variazione media del massimale stimato, da 1 mese a tutto lo storico.
- Andamento di ogni esercizio con mini-grafico, da → a e percentuale; filtro per muscolo. Riscaldamenti esclusi.
- Volume a settimana. Nei grafici si tocca o si trascina per leggere un punto.
- Nella scheda dell'esercizio: grafico su tutto lo storico con 1RM stimato, peso massimo o volume.

**Progressi → Corpo: check del fisico**
- Punto di partenza e controlli successivi: peso, vita, massa grassa, torace, spalle, braccio, fianchi, coscia, polpaccio. Si possono modificare, datare nel passato e scegliere un nuovo punto di partenza.
- Tabella partenza / ultimo / differenza, grafico per misura, peso obiettivo con stima delle settimane, ritmo settimanale.
- Lettura incrociata di peso, vita e forza (dopo almeno 14 giorni).
- Foto per posa (fronte, lato, retro), prima e ultima affiancate, anche dalla fotocamera.
- Promemoria nella Home ogni 7, 14 o 30 giorni, disattivabile.
- L'export per ChatGPT contiene partenza, obiettivo, tutte le misure e il peso aggiornato.
- Dati v17: misure e foto esistenti restano; migrazione con test.

## v0.23.0 — 2026-12-21
**Comandi vocali con gli auricolari**
- **Ascolto sempre attivo:** con gli auricolari collegati il microfono si accende da solo quando inizi l'allenamento e resta acceso, anche a schermo spento (notifica fissa "Allenamento in corso"). Dopo un errore o senza rete riparte da solo; prima si spegneva al primo problema.
- **Usa davvero il microfono degli auricolari Bluetooth** (prima restava quello del telefono). In Altro → Impostazioni allenamento si sceglie quando ascoltare (con gli auricolari, sempre, solo a mano) e quale microfono usare. Con il microfono degli auricolari Bluetooth la musica può sentirsi peggio: in quel caso scegli quello del telefono.
- **Si capisce se ha capito:** ripete a voce cosa ha fatto ("Serie 1 fatta: 60 chili per 8") o fa un suono, a scelta. Se non capisce fa un suono diverso. In Allenamento si vede la frase sentita con l'esito; toccandola, le ultime sei. "Mi senti?" risponde con il microfono in uso.
- **Rimedi:** "annulla" toglie l'ultima serie segnata a voce, "correggi 62 chili per 8" la riscrive.
- Nuovi: "60 per 8", "più 5 chili / meno 5 chili" (prima spostava il timer), "coach …" davanti a un comando per avere sempre risposta. Le conversazioni vengono ignorate.
- Si può dare un comando mentre l'app parla: prima veniva scartato.
- Corretti: la conferma copriva l'annuncio successivo (superset, fine allenamento); peso detto su un esercizio a tempo segnava la serie senza peso; durate lette male.

## v0.22.0 — 2026-12-21
**Corretti**
- **Alternativa a metà esercizio:** se avevi già fatto delle serie, sostituire l'esercizio le cancellava. Ora restano salvate e il sostituto ha solo le serie mancanti. In superset il sostituto resta nella coppia.
- **"− Serie"** toglieva l'ultima serie anche se già spuntata. Ora toglie solo quelle da fare.
- **Ultima serie dell'allenamento:** non parte più un recupero inutile, si apre il riepilogo da salvare.
- **Import → Sostituisci** cancellava tutte le schede. Ora sostituisce solo quelle dello stesso ambiente (Palestra non tocca CrossFit) e salva prima uno snapshot. Snapshot anche prima di eliminare una scheda o un giorno.
- **Eliminare una scheda** poteva lasciare aperta quella di un altro ambiente.
- **Tasto indietro di Android** dalla dashboard di un ambiente chiudeva l'app: ora torna al menu.
- **Corsa:** tempi oltre l'ora ("1:05:30") letti male; il modulo si svuotava anche in caso di errore; una corsa senza GPS veniva salvata a 0 km; si potevano avere corsa e allenamento aperti insieme.
- **Editor scheda:** nel campo Muscoli non si riusciva a scrivere la virgola; svuotando Serie, Recupero o Settimane compariva subito un numero.
- "Settimane di fila" nel menu cambiava in base all'ultimo ambiente aperto. "Pianifica oggi" aggiungeva doppioni. Date inesistenti o future non più accettate.
- Nell'ambiente Corsa, Schede e Progressi mostravano dati della palestra.

**Più semplice da usare**
- **Cambio Palestra / CrossFit / Corsa** in cima ad Allenati e Progressi (Palestra / CrossFit in Schede), senza tornare alla Home.
- **Allenamento:** la barra del recupero dice cosa viene dopo ("Serie 2 di 4 · 110 kg × 8"); a esercizio finito il pulsante in basso porta il nome del prossimo; tocca il peso SUGGERITO per metterlo in tutte le serie da fare; le azioni meno usate (recupero ±15, riscaldamento, sposta, rimuovi, copia l'ultima volta) sono in "Opzioni", con un nome chiaro.
- **Progressi** diviso in Riepilogo, Record, Storico e Corpo. Record e storico si possono aprire per intero.
- **Altro** a sezioni richiudibili, con lo stato del backup sempre visibile.
- **Home:** nome del prossimo allenamento per intero; "Vedi esercizi" prima di iniziare.
- **Schede:** kg di esempio nella riga dell'esercizio, libreria richiudibile. Date con le frecce invece di AAAA-MM-GG.
- Etichette e pulsanti non più troncati, barra del recupero leggibile anche con testo "Molto grande".

## v0.21.0 — 2026-12-20
- **Circuiti guidati con timer dedicato.** Un blocco circuito (es. "Circuito A — forza metabolica", 4 round) non mostra più la riga serie PRIMA/ROUND/TEMPO: c'è un pannello che ti porta stazione per stazione.
  - Barra dei round, stazione attuale in grande con l'obiettivo (ripetizioni, metri o conto alla rovescia per le stazioni a tempo), "Poi: …" con la stazione successiva.
  - "Fatto" passa alla stazione successiva; le stazioni a tempo (es. mountain climber 30″) avanzano da sole con 3-2-1. A fine giro parte da solo il recupero tra i round, con "Salta recupero".
  - Pausa, passo indietro (tocco sbagliato), "Termina qui" che registra i round fatti. Tempo totale sempre visibile.
  - Pausa tra le stazioni regolabile (no, 10″, 15″, 20″, 30″) e recupero tra round ±15″.
  - Voce: annuncia round, stazione e obiettivo, recupero e "dieci secondi". Notifica a fine passo anche a schermo spento. Il comando vocale "fatto" avanza il circuito.
  - A fine circuito registra round completati e tempo, per storico e record.
- **"Come si fa" per ogni stazione.** Tocca una stazione del circuito: spiegazione della tecnica, animazione, foto reali del movimento e video. Se la scheda non porta la tecnica, l'app usa la sua guida interna (farmer walk, affondi camminati, plank con tocco spalla, mountain climber, swing, goblet squat, push-up, burpee e altri ~40 movimenti).
- **Niente macchine nei circuiti.** Le stazioni su macchina o cavo (es. rematore al cavo / tirata al petto) vengono segnalate: in allenamento con "Sostituisci con Rematore con manubrio" (vale anche per la scheda salvata), all'import con un avviso. Il brief per ChatGPT ora vieta macchine e cavi nei circuiti e chiede la tecnica di ogni stazione. Corretta la scheda IperGym (giorno 5).
- **Schede importate: struttura riconosciuta.** Circuiti scritti in modi diversi ("4 round" nelle reps, `rounds`, `giri`, `sets` usati come giri, stazioni in `stations`/`stazioni`/`exercises`), superset annidati (`type: superset` con `exercises`) e pause tra stazioni (`restBetweenStationsSec`, `recuperoTraEsercizi`) vengono riconosciuti. All'import un riepilogo dice cosa è stato riconosciuto (circuiti guidati, superset, WOD, esercizi a tempo). I riscaldamenti "a giri" dei WOD usano lo stesso pannello guidato.
- Corretto: "4 round" veniva letto come 4 secondi (timer a 00:04).
- **Scheda IperGym v2** (`schede/IperGym_rotazione_5_giorni.json`): kg di esempio per tutti gli esercizi e le alternative (prima ne mancavano 95); giorno 5 rifatto con circuiti senza macchine, tecnica e peso per ogni stazione, alternative che sono circuiti completi; Vertical Traction + Chest Press di volume in superset; intervalli al vogatore con il timer a intervalli (10 × 30″/30″). Id degli esercizi invariati, così storico e record restano collegati.

## v0.20.0 — 2026-12-13
- **Nuova Home con menu principale:** tre schede grandi, Palestra, CrossFit e Corsa. Ognuna mostra il prossimo allenamento o i km della settimana, l'ultima sessione e un pulsante rotondo per partire subito. Toccando la scheda si apre la dashboard dell'ambiente ("‹ Menu" per tornare indietro; anche toccando di nuovo Home). In cima c'è "Riprendi" se un allenamento o una corsa sono in corso. Sotto c'è la settimana con un pallino colorato per ogni ambiente.
- **Corsa all'aperto (nuovo ambiente "Corsa"):**
  - GPS con servizio in primo piano: registra anche a schermo spento, con la notifica fissa "Corsa in corso", senza il permesso "posizione sempre". Se il servizio non parte, l'app ripiega su "solo con l'app aperta" e tiene lo schermo acceso.
  - In corsa: tempo grande, km, passo attuale (ultimi 30″) e medio, pausa/riprendi (la pausa non conta nel tempo né nella distanza), tracciato disegnato, km parziali. La voce a ogni km dice tempo totale e passo dell'ultimo km (si spegne in Altro).
  - Filtro del GPS: scarta punti imprecisi (> 35 m), salti impossibili e tremolio da fermo.
  - Storico corse: km per settimana, km del mese e totali, record su 1 km, 5 km, 10 km e mezza (miglior tratto dentro qualsiasi corsa), corsa più lunga, dislivello.
  - Dettaglio corsa con tracciato, parziali e migliori tratti. **Export GPX** da caricare su Strava (strava.com → Carica attività) o Garmin Connect.
  - "Aggiungi corsa senza GPS" per tapis roulant o corse registrate con un'altra app.
- **Corretto: non si poteva passare da Palestra a CrossFit.** Il pulsante era disattivato finché c'era un allenamento aperto, anche dimenticato da ieri (per questo segnava 1280 min). Ora:
  - se l'allenamento non ha serie fatte, l'app propone di chiuderlo e cambiare;
  - se ha serie fatte, propone Salva / Abbandona;
  - all'avvio un allenamento fermo da più di 4 ore senza serie si chiude da solo, con serie fatte chiede cosa fare.
- **Durata corretta:** se passano più di 90 minuti senza attività, la sessione finisce all'ultima serie (+5 min) invece di contare tutta la notte.
- Il colore della Corsa è separato (blu di base, Altro → Aspetto mentre sei in Corsa).
- Dati v16: corsa in corso salvata nello stato (`activeRun`); le corse sono sessioni `environment:'corsa'` con `run` (distanza, tempo, passo, parziali, migliori tratti, percorso ridotto). Migrazione con test.

## v0.19.0 — 2026-12-12
- **Catalogo attrezzi integrato:** 170 macchine curate per categoria (petto, dorso, spalle, braccia, gambe, glutei, core, cavi, rack e panche, cardio) di Technogym (Selection 900/700, Pure Strength, Kinesis, Skill Line, Excite), Panatta (Fit Evo, Freeweight HP), Life Fitness, Hammer Strength, Matrix, Cybex, Precor, gym80, Nautilus, Star Trac, Concept2 e Assault. Elenco rappresentativo, non ogni modello esistente.
- **Checklist "Attrezzi della mia palestra":** ricerca, filtro per brand, categorie apribili, "Spunta tutte / Nessuna". Attrezzi base (manubri, cavi, panche, cardio) presenti di default; nuovi attrezzi funzionali (rack, sbarra, box, TRX, slitta, GHD…) da spuntare.
- **Crea scheda con AI:** Schede → "Crea con AI" apre la checklist e poi esporta la richiesta per ChatGPT con solo le macchine spuntate (`gymInventory.brandMachines`, per categoria, con brand/linea/modello esatti). Le regole del brief vengono sempre dalla versione attuale dell'app.
- In allenamento le alternative con macchine di marca non spuntate vengono nascoste (solo se hai spuntato almeno una macchina).
- **Comandi vocali** (riconoscimento vocale del telefono, `expo-speech-recognition`): pulsante microfono nella schermata Allenamento o ascolto continuo. Comandi: avanti, salta, indietro, fatto, "60 chili per 8", "fatto 10", avvia timer, "recupero 2 minuti", più 30 / meno 15, ferma timer, quanto manca, cronometro, aggiungi/togli serie, termina allenamento.
- **Audio a richiesta:** "dove sono" (esercizio, serie, obiettivo), "peso" (suggerito e ultima volta), "cosa manca", "ripeti", "silenzio", "aiuto". Nuove impostazioni: velocità della voce, conto alla rovescia 3-2-1 a fine recupero, avviso a metà recupero.
- **Storico per l'AI:** Progressi → "Analisi con AI" (ultimi 3, 6 o 12 mesi) e Altro → Dati → "Storico per AI". Il file contiene frequenza per settimana, andamento di ogni esercizio (serie recenti, e1RM, variazione %), sedute recenti compatte con note, misure, schede attuali, attrezzi della palestra e istruzioni per ChatGPT. Lo schema v4 è incluso, così ChatGPT può restituire una nuova scheda da importare. L'export completo resta in "Storico completo".
- **Grafica e usabilità in palestra:**
  - In allenamento c'è una barra fissa in basso con Prec., microfono e Succ. (o "Saltato: …" / "Termina"): niente più scorrimento fino in fondo.
  - La foto dell'esercizio diventa una miniatura accanto al nome (toccala per ingrandirla), così le serie si vedono subito. La foto grande si riattiva in Altro → Aspetto.
  - "Come si fa" e il testo di aiuto sotto le serie sono richiudibili.
  - Nuova opzione Altro → Aspetto → "Testo e pulsanti": Normale, Grande, Molto grande. Fa crescere anche i pulsanti, le caselle kg/rip. e la spunta.
  - Testi piccoli più leggibili (minimo 11-12 pt), pulsanti piccoli più alti, barra del recupero con tasti −15/+15/Salta più grandi.
  - Nella checklist attrezzi le macchine di marca vengono prima degli attrezzi base.
- Dati v15: le macchine Technogym/Panatta che erano presenti di default restano spuntate (quelle spente a mano restano spente). Migrazione con test.

## v0.18.0 — 2026-12-11
- **Cronometro per gli esercizi a tempo** (plank, cardio, circuiti): pulsante "Avvia timer" e ▶ su ogni serie. 3″ di preparazione con voce, conto alla rovescia grande, pausa, ±10″, avviso a 10″. A fine tempo vibra, dice "Tempo!", segna la serie e parte il recupero. Senza tempo obiettivo fa da cronometro libero; "Stop e salva" registra il tempo fatto. Notifica anche a schermo bloccato.
- **Tempo in secondi:** basta scrivere `45`. Valgono anche `1:30`, `1.30` e `1,30`. Tastiera numerica.
- **Esercizi saltati:** un esercizio lasciato senza serie (macchina occupata) è segnato nella barra in alto e in un avviso. Finito l'esercizio in corso, "Succ." diventa "Saltato: …" e riporta al primo saltato; "Termina" compare solo quando non resta niente.
- **Peso suggerito:** la prima volta il kg della scheda, poi sempre l'ultimo peso usato, serie per serie. Il peso di progressione resta visibile nel box "SUGGERITO". Durante lo scarico automatico vale il peso di scarico.
- **Kg di esempio obbligatori nella scheda:** il brief per ChatGPT e la richiesta "Rigenera" chiedono un targetWeight numerico per ogni esercizio peso + ripetizioni (alternative comprese). All'import e in Schede compare un avviso per gli esercizi senza kg e mai fatti, con il pulsante "Rigenera scheda con i kg".
- **Prossimo allenamento più affidabile:** la rotazione riconosce la scheda anche se è stata reimportata (stesso titolo, id diverso). Ogni nuovo giorno la selezione torna da sola al giorno successivo all'ultimo fatto. Nella schermata Allenamento il prossimo giorno è evidenziato.
- Import "Aggiungi": gli id di scheda duplicati vengono resi univoci.

## v0.17.0 — 2026-12-06
- **Due ambienti separati, Palestra e CrossFit:** interruttore in cima alla Home.
  - Ogni ambiente ha le sue schede, la sua scheda in uso, il suo prossimo allenamento, lo storico, i record, i grafici, il report e il calendario fatto.
  - Colore principale diverso per ambiente (CrossFit arancio di base), modificabile in Altro → Aspetto mentre sei in quell'ambiente.
  - Le schede importate vanno nel loro ambiente (riconosciuto dallo stile, dal titolo o dai WOD) e l'app ci passa da sola.
  - Durante un allenamento non si può cambiare ambiente.
- Dati v14: ogni scheda e ogni sessione hanno `environment`; quelle vecchie vengono assegnate in automatico (migrazione con test).

## v0.16.0 — 2026-12-06
- **Più schede insieme:** scegli la scheda in uso (Schede → "Usa questa", oppure dai pulsanti in Home). Ogni scheda ha la sua traccia: sessioni fatte, ultimo giorno e data, prossimo giorno. La Home propone il prossimo giorno della scheda in uso. Lo storico in Progressi si filtra per scheda.
- **Allenamenti funzionali / CrossFit:** timer dedicati per AMRAP, EMOM, For Time (con time cap), Tabata, intervalli e round non a tempo.
  - Partenza con 5″ di conto alla rovescia e voce ("Tre, due, uno", "Minuto 3: 10 push press", "Riposo", "Dieci secondi", "Tempo!").
  - Contatore dei round (+1) e delle ripetizioni extra.
  - Il punteggio viene salvato e diventa record; nei For Time vince il tempo più basso.
  - Movimenti del WOD con omino, carico, note e 3 alternative; tocca un movimento per l'animazione.
- **Nuovi movimenti dell'omino:** thruster, wall ball, push press, burpee, sit-up, stacco da terra, clean/snatch, battle rope, jumping jack.
- **Nuova scheda `schede/Funzionale_CrossFit_4_giorni.json`:** 4 sessioni complete (riscaldamento, forza, WOD, finisher), versione scalata per 112 kg, con WOD alternativi già pronti (leggero, alle macchine, a tempo).
- Durata stimata dei giorni corretta anche per i WOD.
- Dati v13: ogni sessione sa a quale scheda appartiene (`programId`); le sessioni vecchie vengono collegate dal titolo (migrazione con test).
- Il brief per ChatGPT spiega il formato WOD.

## v0.15.0 — 2026-12-06
- **Superset guidati:** spuntata la serie di A, l'app passa da sola a B. Il recupero (il più lungo del gruppo) parte a fine giro, poi si torna al primo esercizio. Disattivabile.
- **Indicazioni vocali** in italiano, con la voce del telefono e senza internet: inizio allenamento, "dieci secondi", fine recupero con esercizio, serie, peso e ripetizioni, cambio esercizio, passaggio nel superset. Disattivabili.
- **Scarico automatico:** se il 1RM stimato di un esercizio cala nelle ultime 3 sedute senza mai superare il livello di partenza, il peso suggerito scende del 10% per una seduta, poi si riparte. Avviso in allenamento e nel report.
- **Report settimanale:** allenamenti contro obiettivo, volume e variazione rispetto alla settimana prima, serie per muscolo, record, esercizi in scarico. Scheda in Progressi (con le settimane precedenti) e riepilogo in Home dal lunedì al mercoledì.
- **Profili multipli:** più persone sullo stesso telefono, ognuna con dati, schede, impostazioni, colori, snapshot e backup separati. Il profilo principale usa gli stessi file di prima, quindi nessuna migrazione. Un profilo eliminato viene archiviato, non cancellato. Si cambia toccando il logo.
- **Immagini senza internet:** foto delle macchine e dimostrazioni vengono salvate sul telefono, in automatico all'import o con il pulsante.
- **La mia palestra:** inventario di 37 attrezzi (Technogym, Panatta, pesi liberi, cavi e accessori, cardio). Le alternative con attrezzi assenti vengono nascoste, l'esercizio non disponibile viene segnalato e la richiesta a ChatGPT include l'inventario.
- **Backup automatico con foto:** le foto vengono copiate nella cartella esterna in modo incrementale (`…_foto`) e ripristinate dalla cartella.
- **Codice:** `App.tsx` passa da circa 1.650 a 930 righe; le schermate sono in `src/screens/` (home, schede, live, progress, tools, sheets).

## v0.14.0 — 2026-12-06
- Omino stilizzato animato per ogni esercizio, disegnato dall'app (`src/figure.ts`, react-native-svg). Funziona senza internet.
  - 46 schemi di movimento: spinte, trazioni, rematori, squat, stacchi, affondi, leg press, leg extension/curl, curl, estensioni, alzate, chiusure, crunch, plank, dead bug, swing, carry, bici, vogatore, ellittica, camminata…
  - Disegna l'attrezzo giusto: sedile, panca, cavo, pedana, manubri, bilanciere, kettlebell.
  - Ogni esercizio viene ricondotto al suo schema (dal nome, dall'attrezzo e infine dai muscoli). Tutti i 39 esercizi della scheda e tutte le alternative hanno uno schema specifico (test).
  - Tocca l'animazione per metterla in pausa. Le foto reali restano disponibili con "Mostra foto reali".
- Le miniature senza foto mostrano l'omino al posto della sigla.

## v0.13.0 — 2026-12-05
- Dimostrazione animata per ogni esercizio: posizione iniziale e finale in loop, con immagini del Free Exercise DB (dominio pubblico) mappate in `src/demos.ts`. Tutti i 39 esercizi principali della scheda ne hanno una; le alternative che non hanno un movimento identico nel database restano senza, per non mostrare immagini sbagliate.
- Pulsante video per ogni esercizio: il link ufficiale se presente nella scheda, altrimenti una ricerca YouTube sul nome esatto. Sulle macchine Technogym, rimando al QR code della macchina per il video ufficiale.
- Immagine dell'esercizio: foto ufficiale della macchina, altrimenti il fotogramma della dimostrazione, altrimenti la foto personale.
- Nuova scheda `schede/IperGym_rotazione_5_giorni.json`: rotazione di 5 giorni (Upper A spinta, Lower A quadricipiti, Upper B trazione, Lower B femorali e glutei, Full body metabolico), 39 esercizi, ognuno con almeno 3 alternative.
- Foto ufficiali delle macchine: catalogo Technogym Selection (14 macchine) in `src/equipment.ts`. Ordine delle foto: quella indicata nella scheda, poi il catalogo, poi la foto personale. Non viene mai mostrata la foto di una macchina di un altro marchio.
- Scheda tecnica per ogni esercizio: regolazione, esecuzione, respirazione, errori da evitare, progressione (campi `setup`, `breathing`, `commonMistakes`, `progression`, `brand`/`line`/`model`, `secondaryMuscles`).
- Il brief per ChatGPT chiede i nuovi campi e foto solo ufficiali.

## v0.12.0 — 2026-12-05

### Inserimento serie
- I campi non vengono più precompilati con testo ("51 kg", "12-15"): restano vuoti e il valore suggerito si vede in grigio. Con ✓ si usa il suggerimento, altrimenti scrivi il tuo valore.
- Nuova tabella serie, una riga per serie (# · prima · kg · rip. · ✓): tocca "prima" per copiare l'ultima volta e tocca il numero per riscaldamento, drop o cedimento.
- −2,5/+2,5 kg su tutte le serie ancora da fare. Colonna RPE facoltativa (Altro → Impostazioni). Nota per esercizio al posto della nota per serie.
- Migrazione dati v12: ripulisce l'allenamento in corso salvato con testo nei campi numerici.

### Scheda
- La Home propone da sola il prossimo allenamento: il giorno successivo all'ultimo fatto della stessa scheda.
- Le alternative mostrate sono solo quelle della scheda. Vengono riconosciute anche se ChatGPT le ha scritte nel testo ("Sostituzione se occupato: …") o come semplice elenco di nomi.
- Se mancano alternative: pulsante "Rigenera scheda con ChatGPT", che esporta scheda attuale + elenco esercizi senza alternative + regole.
- Testo esecuzione compresso (Mostra tutto); i link video diventano un pulsante "Guarda il video".
- Il brief per ChatGPT chiede targetWeight solo numerico, alternative solo nell'array, link in `videoUrl`.

### Aspetto
- Nuovo design (grafite + lime), hero card in Home.
- Colori personalizzabili in Altro → Aspetto: 10 colori principali o un colore a scelta (#rrggbb), 4 sfondi.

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
