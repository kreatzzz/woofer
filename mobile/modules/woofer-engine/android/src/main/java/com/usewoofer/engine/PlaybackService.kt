package com.usewoofer.engine

import android.app.PendingIntent
import androidx.media3.common.Player
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/** Keeps the music going with the app out of sight, and puts it on the lock screen. */
class PlaybackService : MediaSessionService() {
  private var session: MediaSession? = null
  private var manners: Manners? = null

  override fun onCreate() {
    super.onCreate()
    setMediaNotificationProvider(
      DefaultMediaNotificationProvider.Builder(this).build().apply {
        setSmallIcon(R.drawable.woofer_mark)
      }
    )
    val player = EnginePlayer(mainLooper)
    val manners = Manners(this, player)
    player.addListener(
      object : Player.Listener {
        override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
          manners.playing(playWhenReady)
        }
      }
    )
    val open =
      packageManager.getLaunchIntentForPackage(packageName)?.let {
        PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE)
      }
    session =
      MediaSession.Builder(this, player).apply { open?.let(::setSessionActivity) }.build()
    this.manners = manners
    Engine.mirror = player
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

  override fun onDestroy() {
    Engine.mirror = null
    manners?.playing(false)
    session?.run {
      player.release()
      release()
    }
    session = null
    super.onDestroy()
  }
}
