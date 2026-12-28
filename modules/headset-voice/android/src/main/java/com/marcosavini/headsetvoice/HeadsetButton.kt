package com.marcosavini.headsetvoice

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.media.AudioTrack
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.Build
import android.os.Handler
import android.os.SystemClock
import android.view.KeyEvent

/**
 * Tasto (o sensore) degli auricolari. Android manda il play/pausa all'ultima app che ha riprodotto audio:
 * per riceverlo l'app tiene una sessione multimediale e riproduce silenzio, senza chiedere l'audio e quindi senza fermare la musica.
 * Il play/pausa va a onPress; brano avanti e indietro tornano all'app della musica.
 */
class HeadsetButton(private val context: Context, private val main: Handler, private val onPress: (String) -> Unit) {
  private var session: MediaSession? = null
  private var silence: AudioTrack? = null
  var lastPress = 0L
    private set
  private var forwardingUntil = 0L
  private var claimedAt = 0L
  private var players = 0

  private val audio: AudioManager
    get() = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private val claim = Runnable { playSilence() }

  /** Se parte la musica dopo di noi, il tasto passerebbe a lei: si riavvia il silenzio per riprenderlo. */
  private val playback = object : AudioManager.AudioPlaybackCallback() {
    override fun onPlaybackConfigChanged(configs: MutableList<AudioPlaybackConfiguration>?) {
      val now = configs?.size ?: 0
      val more = now > players
      players = now
      if (!more || session == null || SystemClock.elapsedRealtime() - claimedAt < 2000) return
      main.removeCallbacks(claim)
      main.postDelayed(claim, 1000)
    }
  }

  fun start() {
    if (session != null) return
    val created = MediaSession(context, "GymCoachTasto")
    created.setCallback(object : MediaSession.Callback() {
      override fun onMediaButtonEvent(intent: Intent): Boolean {
        keyOf(intent)?.let { handle(it) }
        return true
      }
    }, main)
    created.setPlaybackState(
      PlaybackState.Builder()
        .setActions(PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or PlaybackState.ACTION_PLAY_PAUSE)
        .setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
        .build()
    )
    created.isActive = true
    session = created
    playSilence()
    audio.registerAudioPlaybackCallback(playback, main)
  }

  fun stop() {
    if (session == null) return
    main.removeCallbacks(claim)
    audio.unregisterAudioPlaybackCallback(playback)
    stopSilence()
    session?.release()
    session = null
  }

  private fun keyOf(intent: Intent): KeyEvent? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT, KeyEvent::class.java)
    } else {
      @Suppress("DEPRECATION")
      intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT)
    }

  private fun handle(event: KeyEvent) {
    if (event.action != KeyEvent.ACTION_DOWN || event.repeatCount > 0) return
    val now = SystemClock.elapsedRealtime()
    when (event.keyCode) {
      KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
      KeyEvent.KEYCODE_MEDIA_STOP, KeyEvent.KEYCODE_HEADSETHOOK -> {
        // alcuni auricolari mandano due eventi per un tocco solo
        if (now - lastPress < 700) return
        lastPress = now
        onPress(KeyEvent.keyCodeToString(event.keyCode).removePrefix("KEYCODE_"))
      }
      KeyEvent.KEYCODE_MEDIA_NEXT, KeyEvent.KEYCODE_MEDIA_PREVIOUS -> {
        if (now < forwardingUntil) return
        forwardingUntil = now + 1500
        forward(event.keyCode)
      }
    }
  }

  /** L'app si fa da parte un attimo, così il tasto arriva a chi riproduce la musica. */
  private fun forward(code: Int) {
    main.removeCallbacks(claim)
    session?.isActive = false
    stopSilence()
    main.postDelayed({
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
      audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }, 200)
    main.postDelayed({
      session?.let {
        it.isActive = true
        playSilence()
      }
    }, 900)
  }

  private fun playSilence() {
    if (session == null) return
    claimedAt = SystemClock.elapsedRealtime()
    stopSilence()
    try {
      val frames = 8000
      val track = AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(frames)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setTransferMode(AudioTrack.MODE_STATIC)
        .setBufferSizeInBytes(frames * 2)
        .build()
      silence = track
      track.write(ShortArray(frames), 0, frames)
      track.setLoopPoints(0, frames, -1)
      track.play()
    } catch (e: Exception) {
      // nessun canale audio libero: il tasto resta all'app della musica
      stopSilence()
    }
  }

  private fun stopSilence() {
    try {
      silence?.release()
    } catch (e: Exception) {
      // già chiuso
    }
    silence = null
  }
}
