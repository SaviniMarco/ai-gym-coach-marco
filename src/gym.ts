// Inventario della palestra: quali attrezzi ci sono davvero. Funzioni pure, testate.
// - Attrezzi generici (qui sotto): quelli comuni sono presenti di default, l'utente spegne quelli che non ha.
//   Quelli meno comuni (defaultOn:false) vanno spuntati per finire nella richiesta a ChatGPT.
// - Macchine di marca: catalogo in fondo al file, da spuntare (di default nessuna).

export type GymItem = {key:string, label:string, group:string, match:RegExp, defaultOn?:boolean};

export const GYM_ITEMS:GymItem[] = [
  // Pesi liberi
  {key:'dumbbells', label:'Manubri', group:'Pesi liberi', match:/manubri|manubrio/},
  {key:'barbell', label:'Bilanciere + dischi', group:'Pesi liberi', match:/bilanciere/},
  {key:'smith', label:'Multipower', group:'Pesi liberi', match:/multipower/},
  {key:'kettlebell', label:'Kettlebell', group:'Pesi liberi', match:/kettlebell/},
  {key:'bench', label:'Panche (piana e regolabile)', group:'Pesi liberi', match:/panca/},
  // Cavi e accessori
  {key:'cables', label:'Cavi e carrucole', group:'Cavi e accessori', match:/cavo|cavi|pulley|carrucol/},
  {key:'fitball', label:'Fitball', group:'Cavi e accessori', match:/fitball/},
  {key:'bands', label:'Elastici / mini band', group:'Cavi e accessori', match:/elastico|mini band/},
  {key:'abwheel', label:'Ruota addominale', group:'Cavi e accessori', match:/ruota addominale|ab wheel/},
  {key:'assisted', label:'Trazioni assistite', group:'Cavi e accessori', match:/trazioni assistite|macchina assistita/},
  // Cardio
  {key:'bike', label:'Cyclette', group:'Cardio', match:/cyclette|bike/},
  {key:'elliptical', label:'Ellittica', group:'Cardio', match:/ellittica/},
  {key:'rower', label:'Vogatore', group:'Cardio', match:/vogatore/},
  {key:'treadmill', label:'Tapis roulant', group:'Cardio', match:/tapis/},
  // Funzionale (meno comuni: da spuntare)
  {key:'rack', label:'Rack / gabbia squat', group:'Funzionale', match:/\brack\b|gabbia/, defaultOn:false},
  {key:'pullup-bar', label:'Sbarra per trazioni', group:'Funzionale', match:/sbarra|pull-?up bar/, defaultOn:false},
  {key:'dip-station', label:'Parallele per dip', group:'Funzionale', match:/parallele|dip station/, defaultOn:false},
  {key:'ez-bar', label:'Bilanciere EZ', group:'Funzionale', match:/\bez\b/, defaultOn:false},
  {key:'trap-bar', label:'Trap bar / hex bar', group:'Funzionale', match:/trap bar|hex bar/, defaultOn:false},
  {key:'landmine', label:'Landmine', group:'Funzionale', match:/landmine/, defaultOn:false},
  {key:'box', label:'Box pliometrico', group:'Funzionale', match:/\bbox\b|plyo/, defaultOn:false},
  {key:'medball', label:'Palla medica / wall ball', group:'Funzionale', match:/palla medica|medicine ball|wall ?ball/, defaultOn:false},
  {key:'slamball', label:'Slam ball', group:'Funzionale', match:/slam ?ball/, defaultOn:false},
  {key:'trx', label:'TRX / suspension', group:'Funzionale', match:/\btrx\b|suspension/, defaultOn:false},
  {key:'rings', label:'Anelli', group:'Funzionale', match:/anelli|\brings\b/, defaultOn:false},
  {key:'battle-rope', label:'Corde (battle rope)', group:'Funzionale', match:/battle ?rope|corde/, defaultOn:false},
  {key:'sled', label:'Slitta', group:'Funzionale', match:/slitta|\bsled\b/, defaultOn:false},
  {key:'jump-rope', label:'Corda per saltare', group:'Funzionale', match:/corda per saltare|salto con la corda|jump rope|double under/, defaultOn:false},
  {key:'ghd', label:'GHD', group:'Funzionale', match:/\bghd\b/, defaultOn:false},
  {key:'sandbag', label:'Sandbag', group:'Funzionale', match:/sandbag/, defaultOn:false}
];

export const GYM_GROUPS = Array.from(new Set(GYM_ITEMS.map(i=>i.group)));

/** Stato di un attrezzo generico: scelta dell'utente, altrimenti il default. */
export const isOn = (i:GymItem, gym:any) => { const v = (gym || {})[i.key]; return v === undefined ? i.defaultOn !== false : v !== false; };

/** Attrezzi generici che servono a un esercizio (riconosciuti dal testo). */
export function itemsFor(block:any):GymItem[] {
  const text = [block?.brand, block?.equipmentName, block?.exerciseName].map((x:any)=>String(x ?? '')).join(' ').toLowerCase();
  return GYM_ITEMS.filter(i => i.match.test(text));
}

/**
 * Disponibile se:
 * - nessun attrezzo generico riconosciuto è stato spento esplicitamente (non riconosciuto = disponibile);
 * - le macchine di marca citate non sono tutte spente esplicitamente;
 * - se l'utente ha spuntato almeno una macchina del catalogo e l'esercizio cita una macchina di marca,
 *   almeno una delle macchine citate è spuntata.
 */
export function isAvailable(block:any, gym:any):boolean {
  const g = gym || {};
  if (!itemsFor(block).every(i => g[i.key] !== false)) return false;
  const machines = catalogMatches(block);
  if (!machines.length) return true;
  if (machines.every(m => g[m.key] === false)) return false;
  return !selectedCount(g) || machines.some(m => g[m.key] === true);
}

export function gymSummary(gym:any) {
  const g = gym || {};
  const machines = selectedMachines(g);
  const n = selectedCount(g);
  return {
    available: GYM_ITEMS.filter(i=>isOn(i, g)).map(i=>`${i.group} ${i.label}`),
    unavailable: GYM_ITEMS.filter(i=>!isOn(i, g)).map(i=>`${i.group} ${i.label}`),
    brandMachines: machines,
    brandMachinesCount: n,
    rule: n
      ? 'Usa SOLO gli attrezzi in available e le macchine in brandMachines (scrivi brand, line e model esattamente come qui), anche per le alternative. Niente macchine di altre marche o modelli non elencati.'
      : 'Usa SOLO gli attrezzi in available, anche per le alternative. Nessuna macchina di marca selezionata: indica macchine generiche senza brand.'
  };
}

// =====================================================================
// Catalogo integrato delle macchine di marca (Technogym, Panatta, Life Fitness, Hammer Strength, Matrix…).
// Elenco curato e rappresentativo per categoria: non contiene ogni modello di ogni linea.
// Le macchine del catalogo sono "da spuntare": di default nessuna è presente, l'utente seleziona quelle
// della sua palestra e la richiesta a ChatGPT usa solo quelle. Funzioni pure, testate.

export type CatalogItem = {key:string, brand:string, line:string, model:string, category:string, aliases:string[]};

export const CATALOG_CATEGORIES = ['Petto', 'Dorso', 'Spalle', 'Braccia', 'Gambe', 'Glutei', 'Core e schiena', 'Cavi e multifunzione', 'Rack e panche', 'Cardio'];

/** Brand → parole che lo identificano nel testo di un esercizio. */
export const CATALOG_BRANDS:Record<string, string[]> = {
  'Technogym': ['technogym', 'selection 900', 'selection 700', 'pure strength', 'skillrun', 'skillbike', 'skillrow', 'skillmill', 'excite', 'kinesis'],
  'Panatta': ['panatta', 'fit evo', 'monolith', 'freeweight hp', 'free weight hp'],
  'Life Fitness': ['life fitness', 'lifefitness', 'insignia', 'signature series', 'integrity'],
  'Hammer Strength': ['hammer strength', 'hammer'],
  'Matrix': ['matrix', 'magnum'],
  'Cybex': ['cybex', 'eagle nx', 'prestige'],
  'Precor': ['precor'],
  'gym80': ['gym80', 'gym 80'],
  'Nautilus': ['nautilus'],
  'Star Trac': ['star trac', 'startrac'],
  'Concept2': ['concept2', 'concept 2', 'rowerg', 'bikeerg', 'skierg'],
  'Assault': ['assault', 'assaultbike', 'airbike', 'air bike']
};

// key | brand | line | model | categoria | alias (separati da ;)
// Le chiavi tg-* e pn-* storiche restano identiche per non perdere le scelte già fatte.
const RAW = `
tg-chest-press|Technogym|Selection 900|Chest Press|Petto|
tg-chest-incline|Technogym|Selection 900|Chest Incline|Petto|incline chest press
tg-pectoral|Technogym|Selection 900|Pectoral|Petto|pec deck;butterfly;croci macchina
tg-vertical-traction|Technogym|Selection 900|Vertical Traction|Dorso|lat machine;lat pulldown
tg-low-row|Technogym|Selection 700|Low Row|Dorso|pulley macchina
tg-upper-back|Technogym|Selection 900|Upper Back|Dorso|rear delt;deltoide posteriore
tg-shoulder-press|Technogym|Selection 700|Shoulder Press|Spalle|lento avanti macchina
tg-delts|Technogym|Selection 900|Delts Machine|Spalle|lateral raise;alzate laterali macchina
tg-arm-curl|Technogym|Selection 900|Arm Curl|Braccia|curl macchina
tg-arm-extension|Technogym|Selection 900|Arm Extension|Braccia|tricipiti macchina
tg-leg-press|Technogym|Selection 900|Leg Press|Gambe|pressa
tg-leg-extension|Technogym|Selection 900|Leg Extension|Gambe|
tg-leg-curl|Technogym|Selection 700|Leg Curl|Gambe|leg curl seduto;seated leg curl
tg-prone-leg-curl|Technogym|Selection 900|Prone Leg Curl|Gambe|leg curl sdraiato
tg-calf|Technogym|Selection 900|Calf|Gambe|calf raise macchina
tg-abductor|Technogym|Selection 900|Abductor|Glutei|abduttori
tg-adductor|Technogym|Selection 900|Adductor|Gambe|adduttori
tg-glute|Technogym|Selection 900|Glute|Glutei|glute kickback macchina
tg-multi-hip|Technogym|Selection 900|Multi Hip|Glutei|
tg-total-abdominal|Technogym|Selection 900|Total Abdominal|Core e schiena|crunch macchina
tg-lower-back|Technogym|Selection 900|Lower Back|Core e schiena|lombari macchina
tg-rotary-torso|Technogym|Selection 900|Rotary Torso|Core e schiena|torsioni macchina
tg-dip-chin|Technogym|Selection 900|Dip Chin Assist|Dorso|trazioni assistite;dip assistite
tg-pure-chest|Technogym|Pure Strength|Chest Press|Petto|chest press a dischi
tg-pure-incline|Technogym|Pure Strength|Incline Chest Press|Petto|
tg-pure-shoulder|Technogym|Pure Strength|Shoulder Press|Spalle|
tg-pure-lat|Technogym|Pure Strength|Lat Pulldown|Dorso|
tg-pure-low-row|Technogym|Pure Strength|Low Row|Dorso|
tg-pure-high-row|Technogym|Pure Strength|High Row|Dorso|
tg-pure-leg-press|Technogym|Pure Strength|Leg Press|Gambe|
tg-pure-hack|Technogym|Pure Strength|Hack Squat|Gambe|
tg-pure-hip-thrust|Technogym|Pure Strength|Hip Thrust|Glutei|
tg-pure-calf|Technogym|Pure Strength|Standing Calf|Gambe|
tg-dap|Technogym|Selection 900|Dual Adjustable Pulley|Cavi e multifunzione|cavi regolabili;crossover
tg-kinesis|Technogym|Kinesis|Kinesis Station|Cavi e multifunzione|kinesis
tg-rack|Technogym|Pure Strength|Rack|Rack e panche|power rack;squat rack
tg-bench|Technogym|Pure Strength|Adjustable Bench|Rack e panche|panca regolabile
tg-skillrun|Technogym|Skill Line|Skillrun|Cardio|tapis roulant
tg-skillmill|Technogym|Skill Line|Skillmill|Cardio|tapis curvo
tg-skillbike|Technogym|Skill Line|Skillbike|Cardio|bike
tg-skillrow|Technogym|Skill Line|Skillrow|Cardio|vogatore
tg-excite-run|Technogym|Excite|Excite Run|Cardio|tapis roulant
tg-excite-bike|Technogym|Excite|Excite Bike|Cardio|cyclette
tg-excite-recline|Technogym|Excite|Excite Recline|Cardio|cyclette reclinata
tg-excite-synchro|Technogym|Excite|Excite Synchro|Cardio|ellittica
tg-excite-climb|Technogym|Excite|Excite Climb|Cardio|stair climber;scale
tg-excite-top|Technogym|Excite|Excite Top|Cardio|ergometro braccia
pn-chest-press|Panatta|Freeweight HP|Chest Press|Petto|chest press a dischi
pn-super-declined|Panatta|Freeweight HP|Super Declined Chest Press|Petto|super declined
pn-super-inclined|Panatta|Freeweight HP|Super Inclined Chest Press|Petto|super inclined
pn-fe-chest|Panatta|Fit Evo|Vertical Chest Press|Petto|chest press
pn-fe-pec|Panatta|Fit Evo|Pec Deck|Petto|pectoral;butterfly
pn-fe-fly-delt|Panatta|Fit Evo|Pectoral / Rear Delt|Spalle|rear delt
pn-lat|Panatta|Fit Evo|Lat Machine|Dorso|lat pulldown
pn-super-lat|Panatta|Freeweight HP|Super Lat Machine Convergente|Dorso|lat convergente
pn-row|Panatta|Freeweight HP|Row iso-laterale|Dorso|rematore iso-laterale;iso-laterale
pn-fe-low-row|Panatta|Fit Evo|Low Row|Dorso|pulley macchina
pn-tbar|Panatta|Freeweight HP|T-Bar Row|Dorso|t-bar
pn-pullup-dip|Panatta|Fit Evo|Assisted Chin-Dip|Dorso|trazioni assistite
pn-fe-shoulder|Panatta|Fit Evo|Shoulder Press|Spalle|
pn-fe-lateral|Panatta|Fit Evo|Lateral Raise|Spalle|alzate laterali macchina
pn-fe-biceps|Panatta|Fit Evo|Biceps Curl|Braccia|arm curl
pn-fe-triceps|Panatta|Fit Evo|Triceps Machine|Braccia|arm extension
pn-leg-press|Panatta|Freeweight HP|Horizontal Leg Press|Gambe|leg press orizzontale
pn-leg-press-45|Panatta|Freeweight HP|Super Leg Press 45°|Gambe|leg press 45
pn-hack|Panatta|Freeweight HP|Hack Squat|Gambe|
pn-pendulum|Panatta|Freeweight HP|Pendulum Squat|Gambe|
pn-fe-leg-ext|Panatta|Fit Evo|Leg Extension|Gambe|
pn-fe-leg-curl|Panatta|Fit Evo|Seated Leg Curl|Gambe|leg curl seduto
pn-fe-prone-curl|Panatta|Fit Evo|Lying Leg Curl|Gambe|leg curl sdraiato
pn-calf|Panatta|Freeweight HP|Standing Calf|Gambe|calf in piedi
pn-abductor|Panatta|Fit Evo|Abductor|Glutei|abduttori
pn-adductor|Panatta|Fit Evo|Adductor|Gambe|adduttori
pn-hip-thrust|Panatta|Freeweight HP|Hip Thrust|Glutei|
pn-glute|Panatta|Fit Evo|Glute Machine|Glutei|
pn-hyper|Panatta|Freeweight HP|Hyperextension 45°|Core e schiena|hyperextension
pn-abdominal|Panatta|Fit Evo|Abdominal Crunch|Core e schiena|crunch macchina
pn-crossover|Panatta|Fit Evo|Cable Crossover|Cavi e multifunzione|crossover
pn-smith|Panatta|Freeweight HP|Smith Machine|Rack e panche|multipower
pn-rack|Panatta|Freeweight HP|Power Rack|Rack e panche|squat rack
lf-chest|Life Fitness|Insignia|Chest Press|Petto|
lf-fly|Life Fitness|Insignia|Pectoral Fly / Rear Deltoid|Petto|pec deck;butterfly;rear delt
lf-lat|Life Fitness|Insignia|Lat Pulldown|Dorso|lat machine
lf-row|Life Fitness|Insignia|Seated Row|Dorso|low row
lf-assist|Life Fitness|Insignia|Assist Dip Chin|Dorso|trazioni assistite
lf-shoulder|Life Fitness|Insignia|Shoulder Press|Spalle|
lf-lateral|Life Fitness|Insignia|Lateral Raise|Spalle|alzate laterali macchina
lf-biceps|Life Fitness|Insignia|Biceps Curl|Braccia|arm curl
lf-triceps|Life Fitness|Insignia|Triceps Press|Braccia|arm extension
lf-leg-press|Life Fitness|Insignia|Leg Press|Gambe|
lf-leg-ext|Life Fitness|Insignia|Leg Extension|Gambe|
lf-leg-curl|Life Fitness|Insignia|Seated Leg Curl|Gambe|leg curl seduto
lf-abductor|Life Fitness|Insignia|Hip Abductor|Glutei|abductor
lf-adductor|Life Fitness|Insignia|Hip Adductor|Gambe|adductor
lf-glute|Life Fitness|Insignia|Glute|Glutei|
lf-abdominal|Life Fitness|Insignia|Abdominal|Core e schiena|crunch macchina
lf-back-ext|Life Fitness|Insignia|Back Extension|Core e schiena|lombari macchina
lf-dap|Life Fitness|Signature|Dual Adjustable Pulley|Cavi e multifunzione|cavi regolabili;crossover
lf-treadmill|Life Fitness|Integrity|Treadmill|Cardio|tapis roulant
lf-bike|Life Fitness|Integrity|Lifecycle Bike|Cardio|cyclette
lf-elliptical|Life Fitness|Integrity|Elliptical Cross-Trainer|Cardio|ellittica
lf-powermill|Life Fitness|Integrity|PowerMill Climber|Cardio|stair climber;scale
hs-bench|Hammer Strength|Plate-Loaded|Iso-Lateral Bench Press|Petto|chest press a dischi
hs-incline|Hammer Strength|Plate-Loaded|Iso-Lateral Incline Press|Petto|
hs-decline|Hammer Strength|Plate-Loaded|Iso-Lateral Decline Press|Petto|
hs-shoulder|Hammer Strength|Plate-Loaded|Iso-Lateral Shoulder Press|Spalle|
hs-front-lat|Hammer Strength|Plate-Loaded|Iso-Lateral Front Lat Pulldown|Dorso|lat pulldown
hs-row|Hammer Strength|Plate-Loaded|Iso-Lateral Row|Dorso|rematore iso-laterale
hs-high-row|Hammer Strength|Plate-Loaded|Iso-Lateral High Row|Dorso|high row
hs-low-row|Hammer Strength|Plate-Loaded|Iso-Lateral Low Row|Dorso|low row
hs-dy-row|Hammer Strength|Plate-Loaded|Iso-Lateral D.Y. Row|Dorso|dy row
hs-leg-press|Hammer Strength|Plate-Loaded|Linear Leg Press|Gambe|leg press
hs-leg-ext|Hammer Strength|Plate-Loaded|Iso-Lateral Leg Extension|Gambe|leg extension
hs-leg-curl|Hammer Strength|Plate-Loaded|Iso-Lateral Kneeling Leg Curl|Gambe|leg curl
hs-vsquat|Hammer Strength|Plate-Loaded|V-Squat|Gambe|
hs-belt-squat|Hammer Strength|Plate-Loaded|Belt Squat|Gambe|
hs-rack|Hammer Strength|HD Elite|Power Rack|Rack e panche|squat rack
mx-chest|Matrix|Ultra|Converging Chest Press|Petto|chest press
mx-fly|Matrix|Ultra|Pec Fly / Rear Delt|Petto|pec deck;butterfly;rear delt
mx-lat|Matrix|Ultra|Diverging Lat Pulldown|Dorso|lat pulldown;lat machine
mx-row|Matrix|Ultra|Diverging Seated Row|Dorso|seated row;low row
mx-shoulder|Matrix|Ultra|Converging Shoulder Press|Spalle|shoulder press
mx-biceps|Matrix|Ultra|Biceps Curl|Braccia|arm curl
mx-triceps|Matrix|Ultra|Triceps Extension|Braccia|arm extension
mx-leg-press|Matrix|Ultra|Leg Press|Gambe|
mx-leg-ext|Matrix|Ultra|Leg Extension|Gambe|
mx-leg-curl|Matrix|Ultra|Seated Leg Curl|Gambe|leg curl seduto
mx-abd-add|Matrix|Ultra|Hip Abductor / Adductor|Glutei|abductor;adductor
mx-glute|Matrix|Ultra|Glute Trainer|Glutei|
mx-abdominal|Matrix|Ultra|Abdominal Crunch|Core e schiena|crunch macchina
mx-back-ext|Matrix|Ultra|Back Extension|Core e schiena|lombari macchina
mx-hack|Matrix|Magnum|Hack Squat|Gambe|
mx-rack|Matrix|Magnum|Mega Power Rack|Rack e panche|power rack;squat rack
mx-treadmill|Matrix|Performance|Treadmill|Cardio|tapis roulant
mx-climbmill|Matrix|Performance|ClimbMill|Cardio|stair climber;scale
mx-ascent|Matrix|Performance|Ascent Trainer|Cardio|ellittica
mx-rower|Matrix|Performance|Rower|Cardio|vogatore
cy-chest|Cybex|Eagle NX|Chest Press|Petto|
cy-lat|Cybex|Eagle NX|Pulldown|Dorso|lat pulldown
cy-row|Cybex|Eagle NX|Row|Dorso|
cy-leg-press|Cybex|Eagle NX|Leg Press|Gambe|
cy-leg-ext|Cybex|Eagle NX|Leg Extension|Gambe|
cy-leg-curl|Cybex|Eagle NX|Leg Curl|Gambe|
cy-arc|Cybex|Cardio|Arc Trainer|Cardio|ellittica
pr-treadmill|Precor|Experience|TRM Treadmill|Cardio|tapis roulant
pr-efx|Precor|Experience|EFX Elliptical|Cardio|ellittica
pr-amt|Precor|Experience|AMT Adaptive Motion Trainer|Cardio|amt
pr-chest|Precor|Discovery|Chest Press|Petto|
pr-lat|Precor|Discovery|Lat Pulldown|Dorso|
pr-leg-press|Precor|Discovery|Leg Press|Gambe|
g80-chest|gym80|Pure Kraft|Chest Press|Petto|
g80-lat|gym80|Pure Kraft|Lat Pulldown|Dorso|
g80-row|gym80|Pure Kraft|Rowing|Dorso|row
g80-pendulum|gym80|Pure Kraft|Pendulum Squat|Gambe|
g80-hack|gym80|Pure Kraft|Hack Squat|Gambe|
nt-chest|Nautilus|Impact|Chest Press|Petto|
nt-lat|Nautilus|Impact|Lat Pulldown|Dorso|
nt-leg-press|Nautilus|Impact|Leg Press|Gambe|
st-treadmill|Star Trac|8 Series|Treadmill|Cardio|tapis roulant
st-bike|Star Trac|Spinner|Spinner Bike|Cardio|spinning;bike
c2-rowerg|Concept2|Erg|RowErg|Cardio|vogatore;rower
c2-bikeerg|Concept2|Erg|BikeErg|Cardio|bike erg
c2-skierg|Concept2|Erg|SkiErg|Cardio|ski erg
as-bike|Assault|Fitness|AssaultBike|Cardio|air bike;airbike;assault bike
as-runner|Assault|Fitness|AirRunner|Cardio|tapis curvo
`;

export const CATALOG:CatalogItem[] = RAW.trim().split('\n').map(l=>{
  const [key, brand, line, model, category, alias] = l.split('|');
  return {key, brand, line, model, category, aliases: (alias || '').split(';').map(s=>s.trim().toLowerCase()).filter(Boolean)};
});

export const CATALOG_BRAND_NAMES = Object.keys(CATALOG_BRANDS);

export const catalogLabel = (i:CatalogItem) => `${i.brand} ${i.line} ${i.model}`;

const norm = (s:any) => String(s ?? '').toLowerCase().replace(/[’'`]/g, ' ').replace(/\s+/g, ' ');

/** Macchine del catalogo citate nel testo dell'esercizio: serve il brand e il modello (o un suo alias). */
export function catalogMatches(block:any):CatalogItem[] {
  const text = norm([block?.brand, block?.line, block?.model, block?.equipmentName, block?.exerciseName].join(' '));
  const brands = CATALOG_BRAND_NAMES.filter(b => CATALOG_BRANDS[b].some(w => new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(text)));
  if (!brands.length) return [];
  const hits = CATALOG.filter(i => brands.includes(i.brand) && [norm(i.model), ...i.aliases].some(m => m && text.includes(m)));
  // se il testo cita la linea (es. "Pure Strength"), restano solo le macchine di quella linea
  const lineHit = (line:string) => { const l = norm(line); const first = l.split(/[ -]/)[0];
    return text.includes(l) || (first.length >= 4 && new RegExp(`(^|[^a-z])${first}([^a-z]|$)`).test(text)); };
  const byLine = hits.filter(i => lineHit(i.line));
  const pool = byLine.length ? byLine : hits;
  // il nome esatto del modello vince sugli alias
  const exact = pool.filter(i => text.includes(norm(i.model)));
  return exact.length ? exact : pool;
}

/** Ricerca nel catalogo (brand, linea, modello, alias). */
export function searchCatalog(q:string, brand = '', category = ''):CatalogItem[] {
  const t = norm(q).trim();
  return CATALOG.filter(i => (!brand || i.brand === brand) && (!category || i.category === category)
    && (!t || norm([i.brand, i.line, i.model, i.category, ...i.aliases].join(' ')).includes(t)));
}

/** Macchine spuntate, raggruppate per categoria (per la richiesta a ChatGPT). */
export function selectedMachines(gym:any):Record<string, string[]> {
  const g = gym || {}; const out:Record<string, string[]> = {};
  CATALOG.filter(i => g[i.key] === true).forEach(i => { (out[i.category] = out[i.category] || []).push(catalogLabel(i)); });
  return out;
}

export const selectedCount = (gym:any) => CATALOG.filter(i => (gym || {})[i.key] === true).length;
