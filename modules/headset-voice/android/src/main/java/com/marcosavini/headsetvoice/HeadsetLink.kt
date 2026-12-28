package com.marcosavini.headsetvoice

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.SystemClock

/**
 * Collegamento con il microfono degli auricolari Bluetooth. Per loro è come una chiamata: il tocco sul tasto può arrivare
 * come "chiudi chiamata", cioè senza nessun tasto ma con il collegamento che cade. onDrop avvisa quando succede.
 */
class HeadsetLink(private val context: Context, private val main: Handler, private val onDrop: () -> Unit) {
  private var upAt = 0L

  /** Il collegamento è caduto da solo: per riaverlo va lasciato e richiesto di nuovo. */
  var lost = false

  private val audio: AudioManager
    get() = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(ctx: Context?, intent: Intent?) {
      when (intent?.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, AudioManager.SCO_AUDIO_STATE_ERROR)) {
        AudioManager.SCO_AUDIO_STATE_CONNECTED -> up()
        AudioManager.SCO_AUDIO_STATE_DISCONNECTED -> down()
      }
    }
  }

  // Any: il tipo esiste solo da Android 12
  private var listener: Any? = null

  fun start() {
    val filter = IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      context.registerReceiver(receiver, filter, null, main, Context.RECEIVER_EXPORTED)
    } else {
      context.registerReceiver(receiver, filter, null, main)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val changed = AudioManager.OnCommunicationDeviceChangedListener { device ->
        when (device?.type) {
          AudioDeviceInfo.TYPE_BLE_HEADSET -> up()
          AudioDeviceInfo.TYPE_BLUETOOTH_SCO -> Unit // scelto, ma collegato solo quando lo dice il receiver
          else -> down()
        }
      }
      audio.addOnCommunicationDeviceChangedListener({ main.post(it) }, changed)
      listener = changed
    }
  }

  fun stop() {
    try {
      context.unregisterReceiver(receiver)
    } catch (e: IllegalArgumentException) {
      // mai registrato
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      (listener as? AudioManager.OnCommunicationDeviceChangedListener)?.let { audio.removeOnCommunicationDeviceChangedListener(it) }
    }
    listener = null
  }

  /** L'app ha lasciato il microfono degli auricolari: la caduta che segue è voluta. */
  fun released() {
    upAt = 0L
    lost = false
  }

  private fun up() {
    if (upAt == 0L) upAt = SystemClock.elapsedRealtime()
    lost = false
  }

  private fun down() {
    if (upAt == 0L) return
    val lasted = SystemClock.elapsedRealtime() - upAt
    upAt = 0L
    lost = true
    if (lasted > 1500) onDrop()
  }
}
