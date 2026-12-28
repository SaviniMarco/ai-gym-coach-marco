package com.marcosavini.headsetvoice

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager

/**
 * Servizio in primo piano "microfono": senza, Android toglie il microfono all'app appena si spegne lo schermo.
 * Ogni secondo chiama onTick: a schermo spento i timer JavaScript sono fermi, gli eventi nativi no.
 */
class ListenService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var wakeLock: PowerManager.WakeLock? = null

  private val ticker = object : Runnable {
    override fun run() {
      onTick?.invoke()
      handler.postDelayed(this, 1000)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    try {
      val notification = buildNotification()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE)
      } else {
        startForeground(NOTIFICATION_ID, notification)
      }
    } catch (e: Exception) {
      // permesso microfono mancante o app non in primo piano: si ascolta solo con l'app aperta
      stopSelf()
      return START_NOT_STICKY
    }
    if (wakeLock == null) {
      val power = getSystemService(Context.POWER_SERVICE) as PowerManager
      wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "GymCoach:ascolto").apply {
        setReferenceCounted(false)
        acquire(MAX_SESSION_MS)
      }
    }
    current = this
    handler.removeCallbacks(ticker)
    handler.post(ticker)
    return START_NOT_STICKY
  }

  /** App chiusa dalle recenti: il microfono si spegne. */
  override fun onTaskRemoved(rootIntent: Intent?) {
    stopSelf()
  }

  override fun onDestroy() {
    if (current === this) current = null
    handler.removeCallbacks(ticker)
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    super.onDestroy()
  }

  private fun buildNotification(): Notification {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Comandi vocali", NotificationManager.IMPORTANCE_LOW)
      )
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      builder.setContentIntent(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE))
    }
    return builder
      .setContentTitle("Allenamento in corso")
      .setContentText(if (listening) "Ti ascolto: di' \"fatto\", \"avanti\", \"quanto manca\"" else "Microfono spento: tocca il tasto degli auricolari per parlare")
      .setSmallIcon(android.R.drawable.ic_btn_speak_now)
      .setOngoing(true)
      .build()
  }

  companion object {
    private const val CHANNEL_ID = "voice-listen"
    private const val NOTIFICATION_ID = 7423
    private const val MAX_SESSION_MS = 4 * 60 * 60 * 1000L

    private var current: ListenService? = null
    private var listening = true

    /** Solo il testo: riavviare il servizio a schermo spento farebbe togliere il microfono all'app. */
    fun setListening(on: Boolean) {
      if (listening == on) return
      listening = on
      current?.let {
        (it.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(NOTIFICATION_ID, it.buildNotification())
      }
    }

    @Volatile
    var onTick: (() -> Unit)? = null
  }
}
