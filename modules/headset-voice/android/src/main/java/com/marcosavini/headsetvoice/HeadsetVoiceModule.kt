package com.marcosavini.headsetvoice

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Auricolari per i comandi vocali: quali sono collegati, microfono preso da loro e voce mandata a loro.
 * Android usa il microfono del telefono anche con gli auricolari Bluetooth collegati, finché l'app
 * non li sceglie come dispositivo di comunicazione.
 */
class HeadsetVoiceModule : Module() {
  private val main = Handler(Looper.getMainLooper())
  private var routed = false
  private var button: HeadsetButton? = null
  private var link: HeadsetLink? = null
  private var keyWhileLinked = false // questi auricolari mandano un tasto vero anche con il microfono acceso
  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private val waiting = mutableListOf<Triple<String, String, Float>>()

  private val context: Context?
    get() = appContext.reactContext

  private val audio: AudioManager?
    get() = context?.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

  private val deviceCallback = object : AudioDeviceCallback() {
    override fun onAudioDevicesAdded(added: Array<out AudioDeviceInfo>?) = notifyHeadset()
    override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>?) = notifyHeadset()
  }

  override fun definition() = ModuleDefinition {
    Name("HeadsetVoice")

    Events("onHeadsetChange", "onTick", "onSpeechEnd", "onHeadsetButton")

    OnCreate {
      audio?.registerAudioDeviceCallback(deviceCallback, main)
      try {
        link = context?.let { HeadsetLink(it, main) { dropped() }.also { l -> l.start() } }
      } catch (e: Exception) {
        link = null
      }
      ListenService.onTick = { sendEvent("onTick", Bundle()) }
    }

    OnDestroy {
      ListenService.onTick = null
      audio?.unregisterAudioDeviceCallback(deviceCallback)
      route(false)
      link?.stop()
      link = null
      main.post { setButton(false) }
      stopService()
      tts?.shutdown()
      tts = null
    }

    Function("getHeadset") { describe(findHeadset()) }

    /** true: microfono e voce sugli auricolari. false: torna tutto normale (musica in alta qualità). */
    Function("setRoute") { on: Boolean -> route(on) }

    /** Microfono che sta registrando davvero: "auricolari", "telefono" o vuoto se non si sa. */
    Function("micInUse") { micInUse() }

    /** Servizio in primo piano: tiene il microfono a schermo spento. Va avviato con l'app aperta. */
    Function("startSession") {
      val ctx = context ?: return@Function false
      try {
        // startService e non startForegroundService: se Android rifiuta il microfono in primo piano l'app non va in crash
        ctx.startService(Intent(ctx, ListenService::class.java)) != null
      } catch (e: Exception) {
        false
      }
    }

    Function("stopSession") { stopService() }

    /** Testo della notifica: microfono acceso, oppure in attesa del tasto degli auricolari. */
    Function("setListening") { on: Boolean ->
      main.post { ListenService.setListening(on) }
      Unit
    }

    /** true: il tasto play/pausa degli auricolari arriva all'app (onHeadsetButton) e non alla musica. */
    Function("setButton") { on: Boolean ->
      main.post { setButton(on) }
      Unit
    }

    Function("speak") { id: String, text: String, rate: Float ->
      main.post { speak(id, text, rate) }
      Unit
    }

    Function("stopSpeaking") {
      main.post {
        waiting.clear()
        tts?.stop()
      }
      Unit
    }

    /** Suono breve: ok = comando capito, altrimenti non capito. */
    Function("beep") { ok: Boolean ->
      main.post {
        try {
          val tone = ToneGenerator(if (routed) AudioManager.STREAM_VOICE_CALL else AudioManager.STREAM_MUSIC, 80)
          tone.startTone(if (ok) ToneGenerator.TONE_PROP_ACK else ToneGenerator.TONE_PROP_NACK, 250)
          main.postDelayed({ tone.release() }, 500)
        } catch (e: RuntimeException) {
          // nessun canale audio libero: resta la conferma sullo schermo
        }
      }
      Unit
    }
  }

  private fun setButton(on: Boolean) {
    if (!on) {
      button?.stop()
      button = null
    } else if (button == null) {
      val ctx = context ?: return
      try {
        button = HeadsetButton(ctx, main) { key ->
          if (routed) keyWhileLinked = true
          pressed(key)
        }.also { it.start() }
      } catch (e: Exception) {
        // il telefono non concede la sessione multimediale: resta il pulsante sullo schermo
        button = null
      }
    }
  }

  private fun pressed(key: String) {
    sendEvent("onHeadsetButton", Bundle().apply { putString("key", key) })
  }

  /** Collegamento caduto senza che l'app lo chiedesse: con il tasto attivo è il tocco per spegnere. Telefonate e distacco non contano. */
  private fun dropped() {
    if (!routed || button == null || keyWhileLinked || inCall()) return
    main.postDelayed({
      val recent = SystemClock.elapsedRealtime() - (button?.lastPress ?: 0L) < 2000
      if (routed && button != null && link?.lost == true && !recent && !inCall() && findHeadset() != null) pressed("CHIUDI_CHIAMATA")
    }, 700)
  }

  private fun inCall(): Boolean = audio?.mode != AudioManager.MODE_NORMAL

  private fun micInUse(): String {
    val types = audio?.activeRecordingConfigurations?.mapNotNull { it.audioDevice?.type } ?: return ""
    val headset = listOf(
      AudioDeviceInfo.TYPE_BLUETOOTH_SCO, AudioDeviceInfo.TYPE_BLE_HEADSET,
      AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_USB_HEADSET
    )
    return if (types.any { it in headset }) "auricolari" else if (AudioDeviceInfo.TYPE_BUILTIN_MIC in types) "telefono" else ""
  }

  private fun notifyHeadset() {
    sendEvent("onHeadsetChange", describe(findHeadset()))
  }

  private fun describe(device: AudioDeviceInfo?): Bundle = Bundle().apply {
    putBoolean("connected", device != null)
    putString("name", device?.productName?.toString() ?: "")
    putString(
      "type",
      when (device?.type) {
        null -> ""
        AudioDeviceInfo.TYPE_WIRED_HEADSET, AudioDeviceInfo.TYPE_USB_HEADSET -> "wired"
        else -> "bluetooth"
      }
    )
  }

  /** Auricolari con microfono. Gli orologi Bluetooth si presentano come vivavoce: vanno esclusi. */
  private fun findHeadset(): AudioDeviceInfo? {
    val manager = audio ?: return null
    val outputs = manager.getDevices(AudioManager.GET_DEVICES_OUTPUTS).toList()
    outputs.firstOrNull {
      it.type == AudioDeviceInfo.TYPE_WIRED_HEADSET || it.type == AudioDeviceInfo.TYPE_USB_HEADSET
    }?.let { return it }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      outputs.firstOrNull { it.type == AudioDeviceInfo.TYPE_BLE_HEADSET }?.let { return it }
    }
    val handsFree = outputs.filter {
      it.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO && !it.productName.toString().contains("watch", ignoreCase = true)
    }
    val music = outputs.filter { it.type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP }.map { it.productName.toString() }
    return handsFree.firstOrNull { it.productName.toString() in music } ?: handsFree.firstOrNull()
  }

  private fun route(on: Boolean): Boolean {
    val manager = audio ?: return false
    try {
      val device = if (on) findHeadset() else null
      if (device == null) {
        if (!routed) return false
        routed = false
        link?.released()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          manager.clearCommunicationDevice()
        } else {
          @Suppress("DEPRECATION")
          manager.stopBluetoothSco()
        }
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        if (link?.lost == true) {
          link?.released()
          manager.clearCommunicationDevice()
        }
        routed = manager.setCommunicationDevice(device)
      } else {
        // auricolari a filo: Android 11 e precedenti li usa già da solo
        if (device.type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO && !routed) {
          @Suppress("DEPRECATION")
          manager.startBluetoothSco()
        }
        routed = true
      }
    } catch (e: Exception) {
      routed = false
    }
    return routed
  }

  private fun stopService() {
    context?.let { it.stopService(Intent(it, ListenService::class.java)) }
  }

  // ---- voce: con il microfono degli auricolari attivo il canale della musica può finire sull'altoparlante,
  // quindi le risposte passano dal canale delle chiamate, che segue gli auricolari ----
  private fun speak(id: String, text: String, rate: Float) {
    val engine = tts
    if (engine == null) {
      waiting.add(Triple(id, text, rate))
      val ctx = context ?: return failWaiting()
      tts = TextToSpeech(ctx) { status ->
        main.post {
          ttsReady = status == TextToSpeech.SUCCESS
          if (!ttsReady) {
            failWaiting()
          } else {
            tts?.setOnUtteranceProgressListener(progress)
            val queued = waiting.toList()
            waiting.clear()
            queued.forEach { speak(it.first, it.second, it.third) }
          }
        }
      }
      return
    }
    if (!ttsReady) {
      waiting.add(Triple(id, text, rate))
      return
    }
    engine.language = Locale.ITALY
    engine.setSpeechRate(rate)
    engine.setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(if (routed) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
        .build()
    )
    if (engine.speak(text, TextToSpeech.QUEUE_ADD, null, id) != TextToSpeech.SUCCESS) speechEnd(id)
  }

  private fun failWaiting() {
    waiting.forEach { speechEnd(it.first) }
    waiting.clear()
    tts?.shutdown()
    tts = null
  }

  private fun speechEnd(id: String) {
    sendEvent("onSpeechEnd", Bundle().apply { putString("id", id) })
  }

  private val progress = object : UtteranceProgressListener() {
    override fun onStart(utteranceId: String) = Unit
    override fun onDone(utteranceId: String) = speechEnd(utteranceId)
    override fun onStop(utteranceId: String, interrupted: Boolean) = speechEnd(utteranceId)

    @Deprecated("Deprecated in Java")
    override fun onError(utteranceId: String) = speechEnd(utteranceId)
  }
}
