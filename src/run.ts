// Registrazione GPS della corsa all'aperto (expo-location + expo-task-manager).
// Il servizio in primo piano (notifica fissa "Corsa in corso") tiene acceso il GPS anche a schermo spento,
// senza il permesso "posizione sempre". I punti arrivano nel buffer; App.tsx li raccoglie ogni secondo.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

export const RUN_TASK = 'gymcoach-run-gps';
let buffer:any[] = [];
let watchSub:any = null;

function push(locs:any[]) {
  for (const l of locs || []) {
    const c = l?.coords; if (!c) continue;
    buffer.push({t: Number(l.timestamp) || Date.now(), lat: c.latitude, lon: c.longitude, alt: c.altitude ?? undefined, acc: c.accuracy ?? undefined});
  }
}

TaskManager.defineTask(RUN_TASK, async ({data, error}:any) => {
  if (error) return;
  push(data?.locations || []);
});

/** Punti arrivati dall'ultima chiamata. */
export function drainPoints():any[] { const b = buffer; buffer = []; return b; }

/** Avvia il GPS. Restituisce null se ok, altrimenti un messaggio per l'utente. */
export async function startGps(color = '#c8f53c'):Promise<string|null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return 'Serve il permesso di posizione per registrare la corsa (Impostazioni Android → App → Gym Coach → Autorizzazioni → Posizione).';
    if (!(await Location.hasServicesEnabledAsync())) return 'Il GPS del telefono è spento: attiva la posizione e riprova.';
    buffer = [];
    try {
      if (await Location.hasStartedLocationUpdatesAsync(RUN_TASK)) await Location.stopLocationUpdatesAsync(RUN_TASK);
      await Location.startLocationUpdatesAsync(RUN_TASK, {
        accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 3,
        activityType: Location.ActivityType.Fitness, pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true,
        foregroundService: {notificationTitle: 'Corsa in corso', notificationBody: 'Gym Coach sta registrando il percorso', notificationColor: color, killServiceOnDestroy: false}
      });
      return null;
    } catch {
      // ripiego: solo con l'app aperta (lo schermo resta acceso)
      watchSub = await Location.watchPositionAsync({accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 3}, (l:any)=>push([l]));
      return 'GPS attivo solo con l’app aperta: lascia lo schermo acceso durante la corsa.';
    }
  } catch (e:any) { return String(e?.message || e); }
}

export async function stopGps() {
  try { watchSub?.remove(); } catch {}
  watchSub = null;
  try { if (await Location.hasStartedLocationUpdatesAsync(RUN_TASK)) await Location.stopLocationUpdatesAsync(RUN_TASK); } catch {}
}

/** Il GPS è ancora attivo (es. l'app è stata riaperta durante una corsa)? */
export async function gpsRunning() {
  try { return !!watchSub || await Location.hasStartedLocationUpdatesAsync(RUN_TASK); } catch { return false; }
}
