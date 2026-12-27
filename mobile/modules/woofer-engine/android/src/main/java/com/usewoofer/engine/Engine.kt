package com.usewoofer.engine

import android.content.ComponentName
import android.content.Context
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import org.json.JSONObject

/**
 * The one engine of this process. The interface and the lock screen both hear
 * it, and either can go away and come back without the music noticing.
 */
internal object Engine {
  private val main = Handler(Looper.getMainLooper())
  private var session: ListenableFuture<MediaController>? = null
  private var multicast: WifiManager.MulticastLock? = null

  /** The interface, while there is one. */
  @Volatile var interfaceHears: ((String) -> Unit)? = null

  /** The lock screen's player, while its service lives. On the main thread. */
  var mirror: EnginePlayer? = null
    set(value) {
      field = value
      last?.let { value?.follow(it) }
    }

  /** What this phone's own player last said. On the main thread. */
  private var last: Song? = null

  fun start(context: Context, config: String) {
    val app = context.applicationContext
    val whole =
      JSONObject(config)
        .put("filesDir", app.filesDir.resolve("engine").path)
        .put("cacheDir", app.cacheDir.path)
    multicast =
      multicast
        ?: app.getSystemService(WifiManager::class.java)
          .createMulticastLock("woofer-speakers")
          .apply { setReferenceCounted(false) }
    main.post { connect(app) }
    Native.start(app, whole.toString()) { news -> hear(news) }
  }

  fun send(order: String) {
    // phones drop the replies of nearby speakers unless asked not to.
    if (order.contains("\"findReceivers\"")) {
      multicast?.acquire()
      main.removeCallbacks(quieten)
      main.postDelayed(quieten, 12_000)
    }
    Native.send(order)
  }

  fun order(name: String, fill: JSONObject.() -> Unit = {}) =
    Native.send(JSONObject().put("do", name).apply(fill).toString())

  private val quieten = Runnable { multicast?.takeIf { it.isHeld }?.release() }

  private fun hear(news: String) {
    interfaceHears?.invoke(news)
    // the meter speaks 25 times a second and answers can be long; only a
    // short line can be the player's.
    if (news.length > 4_000 || !news.contains("\"event\":\"local\"")) return
    val song = Song.from(JSONObject(news))
    main.post {
      last = song
      mirror?.follow(song)
    }
  }

  /**
   * Holds a line to the service so it lives while the app does. media3 brings
   * it to the foreground when music starts and lets go when it ends.
   */
  private fun connect(app: Context) {
    if (session != null) return
    val token = SessionToken(app, ComponentName(app, PlaybackService::class.java))
    session =
      MediaController.Builder(app, token)
        .setListener(
          object : MediaController.Listener {
            override fun onDisconnected(controller: MediaController) {
              session = null
            }
          }
        )
        .buildAsync()
  }

  /** The service went away with its music; the next start needs a new line. */
  fun reconnect(context: Context) {
    if (session == null) connect(context.applicationContext)
  }
}
