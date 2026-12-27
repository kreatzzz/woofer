package com.usewoofer.engine

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import androidx.core.content.ContextCompat

/**
 * How a player behaves among others: it stops for calls and goes on after
 * them, stops when headphones are pulled out, and stays awake only while it
 * plays.
 */
internal class Manners(private val context: Context, private val player: EnginePlayer) {
  private val audio = context.getSystemService(AudioManager::class.java)
  private var asked = false
  private var resumeAfter = false

  private val focus =
    AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build()
      )
      .setOnAudioFocusChangeListener(::focusChanged, Handler(Looper.getMainLooper()))
      .build()

  private val cpu =
    context
      .getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "woofer:playing")
      .apply { setReferenceCounted(false) }

  @Suppress("DEPRECATION")
  private val wifi =
    context
      .applicationContext
      .getSystemService(WifiManager::class.java)
      .createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "woofer:playing")
      .apply { setReferenceCounted(false) }

  private val unplugged =
    object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) player.setPlaying(false)
      }
    }
  private var listening = false

  fun playing(on: Boolean) {
    if (on) {
      cpu.acquire()
      wifi.acquire()
      resumeAfter = false
      if (!asked) {
        asked = audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        // someone is on a call: the music waits.
        if (!asked) player.setPlaying(false)
      }
      if (!listening) {
        listening = true
        ContextCompat.registerReceiver(
          context,
          unplugged,
          IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),
          ContextCompat.RECEIVER_NOT_EXPORTED,
        )
      }
    } else {
      if (cpu.isHeld) cpu.release()
      if (wifi.isHeld) wifi.release()
      if (listening) {
        listening = false
        context.unregisterReceiver(unplugged)
      }
      // a pause that a call asked for keeps its place in the line.
      if (asked && !resumeAfter) {
        audio.abandonAudioFocusRequest(focus)
        asked = false
      }
    }
  }

  private fun focusChanged(change: Int) {
    when (change) {
      AudioManager.AUDIOFOCUS_GAIN ->
        if (resumeAfter) {
          resumeAfter = false
          player.setPlaying(true)
        }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        resumeAfter = player.playWhenReady
        player.setPlaying(false)
      }
      AudioManager.AUDIOFOCUS_LOSS -> {
        resumeAfter = false
        asked = false
        player.setPlaying(false)
      }
      // for a passing sound Android turns the music down by itself.
      else -> {}
    }
  }
}
