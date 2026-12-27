package com.usewoofer.engine

import android.content.Context

/** Hears the engine's news, as JSON, on the engine's own thread. */
fun interface Listener {
  fun onNews(news: String)
}

/** The doors in `mobile/engine/src/ffi.rs`. */
internal object Native {
  init {
    System.loadLibrary("woofer_mobile")
  }

  @JvmStatic external fun start(context: Context, config: String, listener: Listener): Boolean

  @JvmStatic external fun send(order: String)

  @JvmStatic external fun stop()
}
