// Notifica locale di fine recupero: arriva anche con app in background o schermo bloccato.
// Con app aperta non mostra banner (c'è già la barra timer + vibrazione).
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const CHANNEL = 'rest-timer';
let scheduledId:string|null = null;
let ready = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({shouldShowBanner:false, shouldShowList:false, shouldPlaySound:false, shouldSetBadge:false})
});

async function setup() {
  if (ready) return true;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name:'Timer recupero',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern:[0,300,150,300],
        sound:'default',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC
      });
    }
    let perm = await Notifications.getPermissionsAsync();
    if (!perm.granted && perm.canAskAgain) perm = await Notifications.requestPermissionsAsync();
    ready = !!perm.granted;
  } catch { ready = false; }
  return ready;
}

export async function scheduleRestEnd(seconds:number, body:string, title:string = '⏱ Recupero finito') {
  await cancelRestEnd();
  if (seconds < 5) return;
  if (!(await setup())) return;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content:{title, body, sound:'default'},
      trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds:Math.round(seconds), channelId:CHANNEL}
    });
  } catch { scheduledId = null; }
}

export async function cancelRestEnd() {
  const id = scheduledId; scheduledId = null;
  if (id) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch {} }
}

// ---------- WOD: avvisi programmati (minuti dell'EMOM, fine AMRAP, time cap) ----------
let wodIds:string[] = [];
let wodRun = 0; // annulla una programmazione ancora in corso quando ne parte un'altra
export async function scheduleWodCues(cues:{seconds:number, title:string, body:string}[]) {
  await cancelWodCues();
  const mine = ++wodRun; const t0 = Date.now();
  if (!cues.length || !(await setup())) return;
  for (const c of cues) {
    if (mine !== wodRun) return;
    const sec = Math.round(c.seconds - (Date.now() - t0) / 1000); if (sec < 1) continue;
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content:{title:c.title, body:c.body, sound:'default'},
        trigger:{type:Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds:sec, channelId:CHANNEL}
      });
      if (mine !== wodRun) { Notifications.cancelScheduledNotificationAsync(id).catch(()=>null); return; }
      wodIds.push(id);
    } catch {}
  }
}
export async function cancelWodCues() {
  wodRun++; const ids = wodIds; wodIds = [];
  for (const id of ids) { try { await Notifications.cancelScheduledNotificationAsync(id); } catch {} }
}
