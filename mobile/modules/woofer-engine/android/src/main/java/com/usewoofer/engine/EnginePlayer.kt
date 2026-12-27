package com.usewoofer.engine

import android.net.Uri
import android.os.Looper
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.SimpleBasePlayer
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/**
 * The engine, as Android's media controls see it: the notification, the lock
 * screen, headphones, watches and cars all press these buttons.
 */
internal class EnginePlayer(looper: Looper) : SimpleBasePlayer(looper) {
  private var song: Song? = null

  fun follow(next: Song) {
    song = next
    invalidateState()
  }

  override fun getState(): State {
    val song = song
    if (song == null || song.stopped) {
      return State.Builder()
        .setAvailableCommands(Player.Commands.Builder().add(Player.COMMAND_PLAY_PAUSE).build())
        .setPlaybackState(Player.STATE_IDLE)
        .build()
    }
    val details =
      MediaMetadata.Builder()
        .setTitle(song.title)
        .setArtist(song.artists)
        .setAlbumTitle(song.album)
        .setArtworkUri(song.art?.let(Uri::parse))
        .setMediaType(MediaMetadata.MEDIA_TYPE_MUSIC)
        .build()
    // the engine keeps the queue itself, so there is only ever the one song.
    val item =
      MediaItemData.Builder(song.sequence)
        .setMediaItem(MediaItem.Builder().setMediaId(song.uri).setMediaMetadata(details).build())
        .setMediaMetadata(details)
        .setDurationUs(if (song.durationMs > 0) song.durationMs * 1_000 else C.TIME_UNSET)
        .setIsSeekable(true)
        .build()
    return State.Builder()
      .setAvailableCommands(COMMANDS)
      .setPlaylist(ImmutableList.of(item))
      .setCurrentMediaItemIndex(0)
      .setPlaybackState(if (song.playback == "loading") Player.STATE_BUFFERING else Player.STATE_READY)
      .setPlayWhenReady(song.playing, Player.PLAY_WHEN_READY_CHANGE_REASON_USER_REQUEST)
      .setContentPositionMs { song.positionNow() }
      .setShuffleModeEnabled(song.shuffle)
      .setRepeatMode(
        when (song.repeat) {
          "track" -> Player.REPEAT_MODE_ONE
          "context" -> Player.REPEAT_MODE_ALL
          else -> Player.REPEAT_MODE_OFF
        }
      )
      .build()
  }

  override fun handleSetPlayWhenReady(playWhenReady: Boolean): ListenableFuture<*> {
    setPlaying(playWhenReady)
    return done
  }

  /** The engine only knows a toggle, so it is pressed when it would help. */
  fun setPlaying(play: Boolean) {
    val song = song ?: return
    if (!song.stopped && song.playing != play) Engine.order("toggle")
  }

  override fun handlePrepare(): ListenableFuture<*> = done

  override fun handleStop(): ListenableFuture<*> {
    setPlaying(false)
    return done
  }

  override fun handleRelease(): ListenableFuture<*> = done

  override fun handleSetShuffleModeEnabled(shuffleModeEnabled: Boolean): ListenableFuture<*> {
    Engine.order("shuffle") { put("on", shuffleModeEnabled) }
    return done
  }

  override fun handleSetRepeatMode(repeatMode: Int): ListenableFuture<*> {
    val mode =
      when (repeatMode) {
        Player.REPEAT_MODE_ONE -> "track"
        Player.REPEAT_MODE_ALL -> "context"
        else -> "off"
      }
    Engine.order("repeat") { put("mode", mode) }
    return done
  }

  override fun handleSeek(
    mediaItemIndex: Int,
    positionMs: Long,
    seekCommand: Int,
  ): ListenableFuture<*> {
    when (seekCommand) {
      Player.COMMAND_SEEK_TO_NEXT,
      Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM -> Engine.order("next")
      Player.COMMAND_SEEK_TO_PREVIOUS,
      Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM ->
        // early in a song this steps back; later it starts the song again.
        if ((song?.positionNow() ?: 0) > RESTART_BEFORE_PREVIOUS_MS) seek(0)
        else Engine.order("previous")
      else -> seek(if (positionMs == C.TIME_UNSET) 0 else positionMs)
    }
    return done
  }

  private fun seek(ms: Long) = Engine.order("seek") { put("ms", ms.coerceAtLeast(0)) }

  private companion object {
    const val RESTART_BEFORE_PREVIOUS_MS = 3_000L
    val done: ListenableFuture<*> = Futures.immediateVoidFuture()
    val COMMANDS: Player.Commands =
      Player.Commands.Builder()
        .addAll(
          Player.COMMAND_PLAY_PAUSE,
          Player.COMMAND_PREPARE,
          Player.COMMAND_STOP,
          Player.COMMAND_SEEK_IN_CURRENT_MEDIA_ITEM,
          Player.COMMAND_SEEK_TO_NEXT,
          Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
          Player.COMMAND_SEEK_TO_PREVIOUS,
          Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM,
          Player.COMMAND_SET_SHUFFLE_MODE,
          Player.COMMAND_SET_REPEAT_MODE,
          Player.COMMAND_GET_CURRENT_MEDIA_ITEM,
          Player.COMMAND_GET_TIMELINE,
          Player.COMMAND_GET_METADATA,
          Player.COMMAND_RELEASE,
        )
        .build()
  }
}
