// Persistenza dati (P0).
// - Fonte principale: file JSON nella cartella documenti dell'app (sopravvive agli aggiornamenti dell'APK,
//   nessun limite di 6 MB come AsyncStorage su Android).
// - Copia secondaria in AsyncStorage (compatibilità con le versioni ≤ v10).
// - Snapshot interni giornalieri a rotazione (ultimi 10) + snapshot prima di import/ripristino/reset.
// - Backup esterno (cartella scelta dall'utente) con file "latest" + file giornalieri a rotazione (ultimi 7).
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { STORE_KEY } from './data';
import { migrateState, localDateKey, toArray, txt } from './logic';

const DOC = FileSystem.documentDirectory || '';
const DATA_FILE = DOC + 'gymcoach_data.json';
const DATA_TMP = DOC + 'gymcoach_data.tmp.json';
const SNAP_DIR = DOC + 'snapshots/';
const PHOTO_DIR = DOC + 'photos/';
const SNAP_KEEP = 10;
const EXTERNAL_KEEP = 7;
const ASYNC_MIRROR_MAX = 4_000_000;
export const EXTERNAL_LATEST = 'GymCoachMarco_backup_latest';

async function exists(uri:string) { try { return (await FileSystem.getInfoAsync(uri)).exists; } catch { return false; } }
async function ensureDir(uri:string) { if (!(await exists(uri))) await FileSystem.makeDirectoryAsync(uri, {intermediates:true}); }

export async function loadState():Promise<{state:any|null, source:string}> {
  // 1) file principale
  try {
    if (await exists(DATA_FILE)) {
      const raw = await FileSystem.readAsStringAsync(DATA_FILE);
      return {state: migrateState(JSON.parse(raw)), source:'file'};
    }
  } catch {}
  // 2) AsyncStorage (versioni precedenti)
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    if (raw) return {state: migrateState(JSON.parse(raw)), source:'asyncstorage'};
  } catch {}
  // 3) ultimo snapshot interno (file principale corrotto)
  try {
    const snaps = await listSnapshots();
    if (snaps.length) {
      const raw = await FileSystem.readAsStringAsync(SNAP_DIR + snaps[0]);
      return {state: migrateState(JSON.parse(raw)), source:'snapshot'};
    }
  } catch {}
  return {state:null, source:'empty'};
}

/** Scrittura atomica: file temporaneo → sostituzione. Restituisce null se ok, altrimenti il messaggio d'errore. */
export async function saveState(state:any):Promise<string|null> {
  const json = JSON.stringify(state);
  let error:string|null = null;
  try {
    await FileSystem.writeAsStringAsync(DATA_TMP, json);
    if (await exists(DATA_FILE)) await FileSystem.deleteAsync(DATA_FILE, {idempotent:true});
    await FileSystem.moveAsync({from:DATA_TMP, to:DATA_FILE});
  } catch (e:any) { error = String(e?.message || e); }
  if (json.length < ASYNC_MIRROR_MAX) {
    try { await AsyncStorage.setItem(STORE_KEY, json); }
    catch (e:any) { if (error) error += ' / ' + String(e?.message || e); }
  }
  return error;
}

export async function listSnapshots():Promise<string[]> {
  try {
    await ensureDir(SNAP_DIR);
    return (await FileSystem.readDirectoryAsync(SNAP_DIR)).filter(n=>n.endsWith('.json')).sort().reverse();
  } catch { return []; }
}

/** Snapshot interno. reason='auto' ne crea al massimo uno al giorno. */
export async function writeSnapshot(state:any, reason:string = 'auto') {
  try {
    await ensureDir(SNAP_DIR);
    const day = localDateKey();
    const snaps = await listSnapshots();
    if (reason === 'auto' && snaps.some(n=>n.startsWith(`snap_${day}_auto`))) return;
    const name = `snap_${day}_${reason}_${Date.now()}.json`;
    await FileSystem.writeAsStringAsync(SNAP_DIR + name, JSON.stringify(state));
    const all = await listSnapshots();
    for (const old of all.slice(SNAP_KEEP)) await FileSystem.deleteAsync(SNAP_DIR + old, {idempotent:true});
  } catch {}
}

export async function readSnapshot(name:string) {
  return migrateState(JSON.parse(await FileSystem.readAsStringAsync(SNAP_DIR + name)));
}

// ---------- Foto: copia permanente nella cartella dell'app ----------
export async function persistPhoto(uri:string, id:string) {
  if (!uri || uri.startsWith(PHOTO_DIR)) return uri;
  try {
    await ensureDir(PHOTO_DIR);
    const dest = `${PHOTO_DIR}${id}.jpg`;
    await FileSystem.copyAsync({from:uri, to:dest});
    return dest;
  } catch { return uri; }
}
export async function deletePhoto(uri:string) {
  try { if (uri && uri.startsWith(DOC)) await FileSystem.deleteAsync(uri, {idempotent:true}); } catch {}
}

/** Allega le foto locali al backup come base64 (backup "completo"). */
export async function attachPhotos(payload:any) {
  const photos:any = {};
  const add = async (uri:string) => {
    if (!uri || photos[uri] || !uri.startsWith('file:')) return;
    try { photos[uri] = await FileSystem.readAsStringAsync(uri, {encoding:FileSystem.EncodingType.Base64}); } catch {}
  };
  for (const p of toArray(payload.progressPhotos)) await add(p.uri);
  for (const prog of toArray(payload.bundle?.programs)) for (const d of toArray(prog.days)) for (const b of toArray(d.blocks)) await add(b.localImageUri);
  return {...payload, photos};
}

/** Ripristina le foto base64 di un backup e restituisce la mappa vecchio uri → nuovo uri. */
export async function restorePhotos(photos:any) {
  const map:any = {};
  if (!photos || typeof photos !== 'object') return map;
  await ensureDir(PHOTO_DIR);
  let i = 0;
  for (const [oldUri, b64] of Object.entries(photos)) {
    try {
      const dest = `${PHOTO_DIR}restored-${Date.now()}-${i++}.jpg`;
      await FileSystem.writeAsStringAsync(dest, String(b64), {encoding:FileSystem.EncodingType.Base64});
      map[oldUri] = dest;
    } catch {}
  }
  return map;
}

// ---------- Backup esterno (Storage Access Framework, Android) ----------
const SAF = FileSystem.StorageAccessFramework;
const nameOf = (u:string) => decodeURIComponent(u).split('/').pop() || '';

export async function pickExternalFolder():Promise<string|null> {
  const p = await SAF.requestDirectoryPermissionsAsync();
  return p.granted ? p.directoryUri : null;
}

export async function writeExternalBackup(dirUri:string, payload:any) {
  const files = await SAF.readDirectoryAsync(dirUri);
  const json = JSON.stringify(payload, null, 1);
  // file "latest" sempre aggiornato
  let latest = files.find(u => nameOf(u).toLowerCase().startsWith(EXTERNAL_LATEST.toLowerCase()));
  if (!latest) latest = await SAF.createFileAsync(dirUri, EXTERNAL_LATEST, 'application/json');
  await FileSystem.writeAsStringAsync(latest, json);
  // copia giornaliera a rotazione
  const dayName = `GymCoachMarco_backup_${localDateKey()}`;
  let daily = files.find(u => nameOf(u).startsWith(dayName));
  if (!daily) daily = await SAF.createFileAsync(dirUri, dayName, 'application/json');
  await FileSystem.writeAsStringAsync(daily, json);
  const dated = files.filter(u => /GymCoachMarco_backup_\d{4}-\d{2}-\d{2}/.test(nameOf(u))).sort((a,b)=>nameOf(b).localeCompare(nameOf(a)));
  for (const old of dated.slice(EXTERNAL_KEEP)) { try { await FileSystem.deleteAsync(old, {idempotent:true}); } catch {} }
  return latest;
}

export async function readExternalLatest(dirUri:string) {
  const files = await SAF.readDirectoryAsync(dirUri);
  const latest = files.find(u => nameOf(u).toLowerCase().startsWith(EXTERNAL_LATEST.toLowerCase()));
  if (!latest) return null;
  return JSON.parse(await FileSystem.readAsStringAsync(latest));
}

export async function readTextFile(uri:string) { return FileSystem.readAsStringAsync(uri, {encoding:FileSystem.EncodingType.UTF8}); }

export async function writeShareFile(filename:string, data:any) {
  const path = (FileSystem.cacheDirectory || DOC) + filename;
  await FileSystem.writeAsStringAsync(path, JSON.stringify(data, null, 2));
  return path;
}

export function backupDescription(data:any) {
  const workouts = toArray(data?.history).filter((x:any)=>x.kind==='workout' || x.exercises).length;
  const programs = toArray(data?.bundle?.programs).length;
  return `${workouts} allenamenti · ${programs} schede · esportato ${txt(data?.exportedAt).slice(0,10) || 'n.d.'}`;
}
