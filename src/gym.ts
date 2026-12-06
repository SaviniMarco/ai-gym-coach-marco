// Inventario della palestra: quali attrezzi ci sono davvero.
// Di default tutto è "disponibile"; l'utente spegne quelli che non ha. Funzioni pure, testate.

export type GymItem = {key:string, label:string, group:string, match:RegExp};

export const GYM_ITEMS:GymItem[] = [
  // Technogym Selection
  {key:'tg-chest-press', label:'Chest Press', group:'Technogym', match:/(technogym|selection)[^,]*chest press/},
  {key:'tg-chest-incline', label:'Chest Incline', group:'Technogym', match:/chest incline/},
  {key:'tg-pectoral', label:'Pectoral', group:'Technogym', match:/pectoral/},
  {key:'tg-vertical-traction', label:'Vertical Traction', group:'Technogym', match:/vertical traction/},
  {key:'tg-low-row', label:'Low Row', group:'Technogym', match:/low row/},
  {key:'tg-upper-back', label:'Upper Back', group:'Technogym', match:/upper back/},
  {key:'tg-shoulder-press', label:'Shoulder Press', group:'Technogym', match:/(technogym|selection)[^,]*shoulder press/},
  {key:'tg-delts', label:'Delts Machine', group:'Technogym', match:/delts/},
  {key:'tg-arm-curl', label:'Arm Curl', group:'Technogym', match:/arm curl/},
  {key:'tg-arm-extension', label:'Arm Extension', group:'Technogym', match:/arm extension/},
  {key:'tg-leg-press', label:'Leg Press', group:'Technogym', match:/(technogym|selection)[^,]*leg press/},
  {key:'tg-leg-extension', label:'Leg Extension', group:'Technogym', match:/leg extension/},
  {key:'tg-leg-curl', label:'Leg Curl seduto', group:'Technogym', match:/(technogym|selection)[^,]*leg curl|leg curl seduto/},
  {key:'tg-multi-hip', label:'Multi Hip', group:'Technogym', match:/multi ?hip/},
  {key:'tg-total-abdominal', label:'Total Abdominal', group:'Technogym', match:/total abdominal/},
  // Panatta
  {key:'pn-chest-press', label:'Chest Press a dischi', group:'Panatta', match:/panatta[^,]*chest press|chest press a dischi/},
  {key:'pn-super-declined', label:'Super Declined Chest Press', group:'Panatta', match:/super declined/},
  {key:'pn-lat', label:'Lat Machine', group:'Panatta', match:/panatta[^,]*lat machine/},
  {key:'pn-row', label:'Row iso-laterale', group:'Panatta', match:/iso-?laterale/},
  {key:'pn-tbar', label:'T-Bar Row', group:'Panatta', match:/t-bar/},
  {key:'pn-leg-press', label:'Horizontal Leg Press', group:'Panatta', match:/horizontal leg press|leg press orizzontale/},
  {key:'pn-hyper', label:'Hyperextension 45°', group:'Panatta', match:/hyperextension/},
  {key:'pn-abductor', label:'Abductor', group:'Panatta', match:/abductor/},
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
  {key:'treadmill', label:'Tapis roulant', group:'Cardio', match:/tapis/}
];

export const GYM_GROUPS = Array.from(new Set(GYM_ITEMS.map(i=>i.group)));

/** Attrezzi che servono a un esercizio (riconosciuti dal testo). */
export function itemsFor(block:any):GymItem[] {
  const text = [block?.brand, block?.equipmentName, block?.exerciseName].map((x:any)=>String(x ?? '')).join(' ').toLowerCase();
  return GYM_ITEMS.filter(i => i.match.test(text));
}

/** Disponibile se tutti gli attrezzi riconosciuti sono disponibili. Attrezzo non riconosciuto = disponibile. */
export function isAvailable(block:any, gym:any):boolean {
  const g = gym || {};
  return itemsFor(block).every(i => g[i.key] !== false);
}

export function gymSummary(gym:any) {
  const g = gym || {};
  return {
    available: GYM_ITEMS.filter(i=>g[i.key] !== false).map(i=>`${i.group} ${i.label}`),
    unavailable: GYM_ITEMS.filter(i=>g[i.key] === false).map(i=>`${i.group} ${i.label}`)
  };
}
