// Dati statici: brief per ChatGPT Coach e libreria esercizi di base.

export const VERSION = 'v27.1';
export const STORE_KEY = 'AI_GYM_COACH_MARCO_V6';

export const DEFAULT_SETTINGS = {weeklyGoal:3, autoRest:true, autoTimed:true, headsetButton:false, timerHaptics:true, timerNotification:true, keepAwake:true, confirmFinish:true, defaultRestSeconds:90, showRpe:false, themeAccent:'lime', themeBg:'grafite', voice:true, supersetGuide:true, offlineImages:true, gymEquipment:{}, lastReportSeen:'', environment:'palestra', activeProgramByEnv:{}, themeAccentCrossfit:'arancio', voiceRate:1, restCountdown:true, restHalfway:false, voiceListen:'auricolari', voiceMic:'auricolari', voiceReply:'voce', textSize:'normale', livePhotoBig:false, liveTips:false, themeAccentCorsa:'blu', runVoice:true, runAutoPause:false, runWeeklyKm:0, runPlan:null, runWorkouts:[], bodyGoalWeight:'', bodyCheckDays:14, bodyStartId:''};

export const EMPTY_REQUEST = {
  schema: 'ai_gym_coach_request_v4',
  createdAt: '',
  purpose: 'Brief per ChatGPT Coach. Genera una scheda JSON v4 con metriche strutturate e almeno 3 alternative per ogni esercizio principale.',
  coachInstructions: {
    role: 'Agisci come coach palestra personale.',
    firstStep: 'Fai domande su obiettivo, peso, altezza, età, livello, giorni disponibili, tempo seduta, problemi fisici, attrezzi, preferenze, esercizi da evitare.',
    secondStep: 'Quando hai abbastanza dati, genera SOLO un JSON valido ai_gym_coach_bundle_v4. Ogni esercizio deve dichiarare tracking.mode e almeno 3 alternatives equivalenti e realistiche.',
    safety: 'Evita carichi massimali e tecniche complesse non supervisionate. Progressione graduale.'
  },
  athleteQuestions: [
    'Qual è il tuo obiettivo principale?',
    'Età, altezza e peso attuale?',
    'Livello reale in palestra?',
    'Quanti giorni a settimana puoi allenarti?',
    'Quanto tempo hai per ogni seduta?',
    'Hai dolori, infortuni, operazioni recenti, limitazioni o esercizi da evitare?',
    'Preferisci macchine guidate, pesi liberi, corpo libero o mix?',
    'Che attrezzi sono presenti nella palestra?',
    'Vuoi anche una scheda tipo CrossFit/corpo libero oltre alla sala attrezzi?',
    'Vuoi progressione carichi automatica prudente?'
  ],
  athlete: {
    name: 'Marco',
    age: '',
    heightCm: '',
    weightKg: '',
    goal: '',
    level: '',
    availableDaysPerWeek: '',
    sessionMinutes: '',
    constraints: '',
    preferences: '',
    notes: ''
  },
  gym: {
    name: '',
    availableEquipment: '',
    equipmentBrands: '',
    missingEquipment: '',
    notes: ''
  },
  requestedPrograms: {
    strengthRoom: true,
    crossfitStyle: true,
    bodyweight: true,
    mobility: true,
    warmup: true,
    cooldown: true
  },
  appReadableSchema: {
    schema: 'ai_gym_coach_bundle_v4',
    rootFields: ['schema', 'createdAt', 'athlete', 'programs'],
    programFields: ['id', 'title', 'durationWeeks', 'goal', 'style', 'days'],
    dayFields: ['name', 'blocks'],
    exerciseBlockFields: ['type','id','exerciseName','equipmentName','brand','line','imageUrl','localImageUri','imageLabel','targetMuscles','sets','reps','targetWeight','targetDurationSec','targetDistanceKm','targetRounds','restSeconds','execution','notes','supersetGroup','videoUrl','tracking','alternatives','circuit','brand','line','model','setup','breathing','commonMistakes','progression','secondaryMuscles','restBetweenStationsSec','restBetweenRoundsSec','stationWorkSec'],
    supportedTypes: ['strength','bodyweight','amrap','emom','for_time','mobility','warmup','cooldown','circuit'],
    rules: [
      'programs deve essere un array',
      'days deve essere un array',
      'blocks deve essere un array di esercizi',
      'ogni esercizio deve avere id univoco',
      'sets deve essere numero',
      'restSeconds deve essere numero in secondi',
      'targetMuscles deve essere array di stringhe',
      'circuit deve essere array, anche vuoto',
      'imageUrl e localImageUri possono restare vuoti',
      'tracking.mode deve essere uno tra weight_reps, reps, duration, distance_time, rounds_time',
      'i valori numerici reali vengono registrati separatamente: peso in kg, ripetizioni, secondi, km o round',
      'targetWeight è OBBLIGATORIO per ogni esercizio e alternativa con tracking.mode weight_reps: un peso di esempio in kg per la prima seduta, stimato su livello, peso corporeo e attrezzo (l’app lo suggerisce la prima volta, poi propone l’ultimo peso usato)',
      'ogni esercizio principale deve avere almeno 3 alternatives',
      'ogni alternativa deve indicare id, exerciseName, equipmentName, targetMuscles, sets, reps, restSeconds, tracking e reason',
      'le alternative devono allenare lo stesso pattern/muscolo e poter essere usate se attrezzo occupato o non disponibile',
      'reps può restare un range di programmazione tipo 8-10, ma il live workout registra un numero effettivo separato',
      'targetWeight deve essere SOLO un numero in kg (es. 40): niente testo, niente unità, niente frasi tipo "carico di prova"; vuoto solo per corpo libero, tempo, distanza o round',
      'le alternative vanno SOLO nell’array alternatives, mai scritte dentro execution o notes',
      'execution contiene solo la tecnica (max 2-3 frasi); i link video vanno in videoUrl; indicazioni di carico/RIR vanno in notes (1 frase)',
      'i giorni vanno in ordine di esecuzione: l’app propone automaticamente il giorno successivo all’ultimo fatto',
      'per ogni esercizio compila setup (regolazione macchina), breathing, commonMistakes, progression; brand/line/model della macchina reale',
      'allenamenti funzionali / CrossFit: blocchi con type amrap | emom | for_time | tabata | intervals | rounds e campo wod {format, minutes, capMinutes, rounds, workSec, restSec, scheme}; i movimenti vanno in circuit[] come {exerciseName, reps, weight, notes, alternatives:[almeno 3 nomi]}',
      'le alternative di un blocco WOD sono WOD completi (con wod e circuit), per esempio una versione leggera o alle macchine',
      'circuiti classici (type circuit, senza wod): sets = 1, targetRounds = numero di giri, restSeconds = recupero tra un giro e l’altro, restBetweenStationsSec = pausa tra le stazioni (0 se di fila), tracking.mode rounds_time; ogni stazione in circuit[] come {exerciseName, reps (es. "12", "30 sec", "40 m"), weight, execution (tecnica in 2 frasi: l’app la mostra durante il circuito), alternatives}',
      'nei circuiti usa SOLO stazioni che si fanno senza fermarsi: corpo libero, manubri, kettlebell, palla, box, corda, elastici o cardio (vogatore, bike). MAI macchine isotoniche, cavi/pulley o postazioni da regolare (chest press, lat machine, leg press, rematore al cavo…): spezzano il ritmo e spesso sono occupate. Gli esercizi alle macchine vanno in blocchi a serie normali',
      'superset: due o più esercizi consecutivi con lo stesso supersetGroup (es. "A"); l’app li alterna da sola e fa partire il recupero a fine giro',
      'una sessione completa = riscaldamento (rounds) + forza (serie classiche) + WOD + finisher; più schede possono convivere: dai a ogni programma un id stabile',
      'gymInventory è la checklist degli attrezzi presenti fatta nell’app: rispettala SEMPRE (esercizi principali e alternative); se brandMachines non è vuoto usa quelle macchine con brand/line/model identici, non chiedere di nuovo quali attrezzi ci sono',
      'imageUrl: solo foto ufficiali del produttore per quel modello esatto; se non sei sicuro lascialo vuoto (l’app usa il suo catalogo)'
    ],
    importableExample: {
      schema: 'ai_gym_coach_bundle_v4',
      createdAt: '2026-06-11T00:00:00.000Z',
      athlete: { name: 'Marco', goal: 'ricomposizione corporea', level: 'base/intermedio', notes: '' },
      programs: [{
        id: 'sala-attrezzi-3g',
        title: 'Sala attrezzi — 3 giorni',
        durationWeeks: 6,
        goal: 'dimagrimento progressivo, forza generale, tono muscolare',
        style: 'strength_machines',
        days: [{
          name: 'Giorno 1 — Push',
          blocks: [{
            type: 'strength',
            id: 'push-chest-press',
            exerciseName: 'Chest Press Machine',
            equipmentName: 'macchina chest press',
            brand: '',
            line: '',
            imageUrl: '',
            localImageUri: '',
            imageLabel: 'CP',
            targetMuscles: ['Petto','Tricipiti','Spalle'],
            sets: 4,
            reps: '8-10',
            targetWeight: '40',
            targetDurationSec: 0,
            targetDistanceKm: 0,
            targetRounds: 0,
            restSeconds: 90,
            tracking: { mode:'weight_reps', weightUnit:'kg', repsUnit:'reps', durationUnit:'sec', distanceUnit:'km', roundsUnit:'round' },
            execution: 'Schiena aderente, scapole stabili, spingi senza bloccare completamente i gomiti.',
            notes: 'RPE 7, lascia 2 ripetizioni di margine.',
            supersetGroup: '',
            alternatives: [
              { id:'push-chest-press-panatta', exerciseName:'Chest Press Panatta', equipmentName:'Chest Press Panatta', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'8-10', targetWeight:'40', restSeconds:90, tracking:{mode:'weight_reps'}, reason:'Usa se la macchina principale è occupata.' },
              { id:'push-dumbbell-press', exerciseName:'Distensioni manubri su panca', equipmentName:'Panca + manubri', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'8-10', targetWeight:'16', restSeconds:90, tracking:{mode:'weight_reps'}, reason:'Alternativa a pesi liberi con stesso pattern di spinta.' },
              { id:'push-pushup', exerciseName:'Push-up', equipmentName:'Corpo libero', targetMuscles:['Petto','Tricipiti','Spalle'], sets:4, reps:'10-15', targetWeight:'corpo libero', restSeconds:60, tracking:{mode:'reps'}, reason:'Usa se non sono disponibili macchine o panche.' }
            ],
            circuit: []
          }]
        }]
      }]
    }
  },
  outputRequired: 'Genera SOLO JSON valido ai_gym_coach_bundle_v4 importabile nell’app. Nessun markdown, nessun commento fuori dal JSON. Ogni esercizio principale deve avere almeno 3 alternatives e tracking.mode esplicito.'
};

export const BUILTIN_EXERCISES:any[] = [
  {type:'bodyweight',id:'builtin-squat',exerciseName:'Squat a corpo libero',equipmentName:'Corpo libero',imageLabel:'SQ',targetMuscles:['Gambe','Glutei'],sets:3,reps:'12-15',targetWeight:'corpo libero',restSeconds:60,execution:'Piedi stabili, ginocchia in linea, scendi controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-lunge',exerciseName:'Affondi alternati',equipmentName:'Corpo libero',imageLabel:'AF',targetMuscles:['Gambe','Glutei'],sets:3,reps:'10 per lato',targetWeight:'corpo libero',restSeconds:60,execution:'Passo stabile e busto controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-pushup',exerciseName:'Push-up',equipmentName:'Corpo libero',imageLabel:'PU',targetMuscles:['Petto','Tricipiti','Spalle'],sets:3,reps:'8-15',targetWeight:'corpo libero',restSeconds:60,execution:'Corpo in linea e discesa controllata.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-plank',exerciseName:'Plank',equipmentName:'Corpo libero',imageLabel:'PL',targetMuscles:['Core'],sets:3,reps:'30-45 sec',targetWeight:'corpo libero',restSeconds:45,execution:'Bacino neutro e addome attivo.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-bridge',exerciseName:'Glute bridge',equipmentName:'Corpo libero',imageLabel:'GB',targetMuscles:['Glutei','Core'],sets:3,reps:'12-15',targetWeight:'corpo libero',restSeconds:45,execution:'Spingi dai talloni e contrai i glutei.',notes:'',supersetGroup:'',circuit:[]},
  {type:'bodyweight',id:'builtin-mountain',exerciseName:'Mountain climber',equipmentName:'Corpo libero',imageLabel:'MC',targetMuscles:['Core','Cardio'],sets:3,reps:'30 sec',targetWeight:'corpo libero',restSeconds:45,execution:'Spalle sopra i polsi e ritmo controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-chestpress',exerciseName:'Chest Press Machine',equipmentName:'Macchina Chest Press',imageLabel:'CP',targetMuscles:['Petto','Tricipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Scapole stabili e movimento controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-lat',exerciseName:'Lat Machine',equipmentName:'Macchina Lat Machine',imageLabel:'LAT',targetMuscles:['Dorso','Bicipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Tira al petto senza slanci.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-row',exerciseName:'Row Machine',equipmentName:'Macchina Row',imageLabel:'ROW',targetMuscles:['Dorso','Bicipiti'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:90,execution:'Petto stabile e gomiti indietro.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legpress',exerciseName:'Leg Press',equipmentName:'Macchina Leg Press',imageLabel:'LP',targetMuscles:['Gambe','Glutei'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena aderente e ginocchia controllate.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legcurl',exerciseName:'Leg Curl',equipmentName:'Macchina Leg Curl',imageLabel:'LC',targetMuscles:['Femorali'],sets:3,reps:'10-15',targetWeight:'da impostare',restSeconds:75,execution:'Movimento completo senza slancio.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-legext',exerciseName:'Leg Extension',equipmentName:'Macchina Leg Extension',imageLabel:'LE',targetMuscles:['Quadricipiti'],sets:3,reps:'10-15',targetWeight:'da impostare',restSeconds:75,execution:'Estendi controllando il ritorno.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-shoulder',exerciseName:'Shoulder Press Machine',equipmentName:'Macchina Shoulder Press',imageLabel:'SP',targetMuscles:['Spalle','Tricipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena aderente e traiettoria controllata.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-curl',exerciseName:'Curl manubri',equipmentName:'Manubri',imageLabel:'CU',targetMuscles:['Bicipiti'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:60,execution:'Gomiti fermi e niente slanci.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-rdl',exerciseName:'Stacco rumeno con manubri',equipmentName:'Manubri',imageLabel:'RDL',targetMuscles:['Femorali','Glutei'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Schiena neutra e anca indietro.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-bench',exerciseName:'Panca piana bilanciere',equipmentName:'Bilanciere + panca',imageLabel:'BP',targetMuscles:['Petto','Tricipiti','Spalle'],sets:4,reps:'6-10',targetWeight:'da impostare',restSeconds:120,execution:'Scapole addotte, piedi a terra, bilanciere al petto controllato.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-backsquat',exerciseName:'Squat bilanciere',equipmentName:'Bilanciere + rack',imageLabel:'SQB',targetMuscles:['Gambe','Glutei','Core'],sets:4,reps:'6-10',targetWeight:'da impostare',restSeconds:120,execution:'Core attivo, scendi controllato mantenendo la schiena neutra.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-dbpress',exerciseName:'Distensioni manubri panca inclinata',equipmentName:'Manubri + panca',imageLabel:'DBI',targetMuscles:['Petto','Spalle','Tricipiti'],sets:3,reps:'8-12',targetWeight:'da impostare',restSeconds:90,execution:'Panca a 30°, gomiti a 45° dal busto.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-lateral',exerciseName:'Alzate laterali manubri',equipmentName:'Manubri',imageLabel:'AL',targetMuscles:['Spalle'],sets:3,reps:'12-15',targetWeight:'da impostare',restSeconds:60,execution:'Gomiti leggermente flessi, sali fino all’altezza delle spalle.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-pushdown',exerciseName:'Push-down cavo',equipmentName:'Cavo alto',imageLabel:'PD',targetMuscles:['Tricipiti'],sets:3,reps:'10-15',targetWeight:'da impostare',restSeconds:60,execution:'Gomiti fermi ai fianchi, estendi completamente.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-cablerow',exerciseName:'Pulley basso',equipmentName:'Cavo basso',imageLabel:'PB',targetMuscles:['Dorso','Bicipiti'],sets:3,reps:'10-12',targetWeight:'da impostare',restSeconds:90,execution:'Petto alto, tira verso l’ombelico senza oscillare.',notes:'',supersetGroup:'',circuit:[]},
  {type:'strength',id:'builtin-calf',exerciseName:'Calf raise',equipmentName:'Macchina calf o manubri',imageLabel:'CR',targetMuscles:['Polpacci'],sets:3,reps:'12-15',targetWeight:'da impostare',restSeconds:60,execution:'Pausa in alto e discesa lenta.',notes:'',supersetGroup:'',circuit:[]},
  {type:'cardio',id:'builtin-treadmill',exerciseName:'Tapis roulant',equipmentName:'Tapis roulant',imageLabel:'TR',targetMuscles:['Cardio'],sets:1,reps:'20 min',targetWeight:'',targetDurationSec:1200,restSeconds:0,execution:'Ritmo costante, puoi parlare a frasi brevi.',notes:'',supersetGroup:'',circuit:[]},
  {type:'cardio',id:'builtin-bike',exerciseName:'Cyclette',equipmentName:'Bike',imageLabel:'BK',targetMuscles:['Cardio','Gambe'],sets:1,reps:'15 min',targetWeight:'',targetDurationSec:900,restSeconds:0,execution:'Cadenza 80-90 rpm, resistenza moderata.',notes:'',supersetGroup:'',circuit:[]},
  {type:'cardio',id:'builtin-rower',exerciseName:'Vogatore',equipmentName:'Vogatore',imageLabel:'VG',targetMuscles:['Cardio','Dorso','Gambe'],sets:1,reps:'10 min',targetWeight:'',targetDurationSec:600,restSeconds:0,execution:'Spingi prima con le gambe, poi tira con le braccia.',notes:'',supersetGroup:'',circuit:[]}
];

export const TRACKING_MODES = [
  {value:'weight_reps',label:'Peso + rip.'},
  {value:'reps',label:'Ripetizioni'},
  {value:'duration',label:'Tempo'},
  {value:'distance_time',label:'Distanza + tempo'},
  {value:'rounds_time',label:'Round + tempo'}
];

export const EXERCISE_TYPES = ['strength','bodyweight','cardio','circuit','amrap','emom','for_time','mobility','warmup','cooldown'];

export const LIBRARY_FILTERS = ['Tutti','Macchine','Corpo libero','Pesi liberi','Cardio','Petto','Dorso','Gambe','Glutei','Spalle','Bicipiti','Tricipiti','Core'];
