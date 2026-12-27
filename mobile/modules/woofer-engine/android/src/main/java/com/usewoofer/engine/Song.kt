package com.usewoofer.engine

import android.os.SystemClock
import org.json.JSONObject

/** What this phone's own player is doing: the engine's `local` news. */
internal data class Song(
  val playback: String,
  val uri: String,
  val title: String,
  val artists: String,
  val album: String,
  val art: String?,
  val durationMs: Long,
  val positionMs: Long,
  val sequence: Long,
  val shuffle: Boolean,
  val repeat: String,
  /** When this was heard, so the position can be carried forward. */
  val at: Long = SystemClock.elapsedRealtime(),
) {
  val playing
    get() = playback == "playing" || playback == "loading"

  val stopped
    get() = playback == "stopped" || uri.isEmpty()

  fun positionNow(): Long {
    val moved = if (playback == "playing") SystemClock.elapsedRealtime() - at else 0
    return (positionMs + moved).coerceIn(0, durationMs.coerceAtLeast(0))
  }

  companion object {
    fun from(news: JSONObject): Song {
      val track = news.optJSONObject("track")
      val artists = track?.optJSONArray("artists")
      return Song(
        playback = news.optString("playback"),
        uri = track?.optString("uri").orEmpty(),
        title = track?.optString("title").orEmpty(),
        artists = (0 until (artists?.length() ?: 0)).joinToString(", ") { artists!!.getString(it) },
        album = track?.optString("album").orEmpty(),
        art = track?.takeUnless { it.isNull("artUrl") }?.optString("artUrl"),
        durationMs = track?.optLong("durationMs") ?: 0,
        positionMs = news.optLong("positionMs"),
        sequence = news.optLong("trackSequence"),
        shuffle = news.optBoolean("shuffle"),
        repeat = news.optString("repeat"),
      )
    }
  }
}
