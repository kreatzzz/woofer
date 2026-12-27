import AVFoundation
import MediaPlayer
import UIKit

/// the lock screen, control centre, headphones and calls. everything here
/// runs on the main thread.
final class NowPlaying {
  private unowned let engine: Engine
  private var begun = false
  private var song: Song?
  private var heardAt = Date()
  private var resumeAfter = false
  private var artwork: (url: String, image: MPMediaItemArtwork)?
  private var fetching: URLSessionDataTask?

  init(engine: Engine) {
    self.engine = engine
  }

  func begin() {
    guard !begun else { return }
    begun = true
    // the category alone lets sound play with the screen off; the session is
    // only taken when a song starts, so opening the app stops nobody's music.
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, policy: .longFormAudio)
    let news = NotificationCenter.default
    news.addObserver(
      self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: nil)
    news.addObserver(
      self, selector: #selector(rerouted), name: AVAudioSession.routeChangeNotification, object: nil)
    takeCommands()
  }

  func follow(_ next: Song) {
    let began = next.playing && song?.playing != true
    song = next
    heardAt = Date()
    if began {
      try? AVAudioSession.sharedInstance().setActive(true)
      resumeAfter = false
    }
    show()
  }

  /// the engine only knows a toggle, so it is pressed when it would help.
  private func setPlaying(_ play: Bool) {
    guard let song, !song.stopped, song.playing != play else { return }
    // the session is taken before the engine opens the speaker again.
    if play { try? AVAudioSession.sharedInstance().setActive(true) }
    engine.order("toggle")
  }

  private var position: Double {
    guard let song else { return 0 }
    let moved = song.playback == "playing" ? Date().timeIntervalSince(heardAt) * 1000 : 0
    return min(song.positionMs + moved, song.track?.durationMs ?? 0)
  }

  // MARK: buttons

  private func takeCommands() {
    let center = MPRemoteCommandCenter.shared()
    let answer = { (command: MPRemoteCommand, act: @escaping (NowPlaying) -> Void) in
      command.isEnabled = true
      command.addTarget { [weak self] _ in
        guard let self, self.song?.stopped == false else { return .noActionableNowPlayingItem }
        act(self)
        return .success
      }
    }
    answer(center.playCommand) { $0.setPlaying(true) }
    answer(center.pauseCommand) { $0.setPlaying(false) }
    answer(center.togglePlayPauseCommand) { $0.setPlaying(!($0.song?.playing ?? false)) }
    answer(center.nextTrackCommand) { $0.engine.order("next") }
    answer(center.previousTrackCommand) {
      // early in a song this steps back; later it starts the song again.
      if $0.position > 3000 { $0.engine.order("seek", ["ms": 0]) } else { $0.engine.order("previous") }
    }
    center.changePlaybackPositionCommand.isEnabled = true
    center.changePlaybackPositionCommand.addTarget { [weak self] event in
      guard let self, let event = event as? MPChangePlaybackPositionCommandEvent else {
        return .commandFailed
      }
      self.engine.order("seek", ["ms": Int(max(0, event.positionTime) * 1000)])
      return .success
    }
  }

  // MARK: the card

  private func show() {
    let center = MPNowPlayingInfoCenter.default()
    guard let song, let track = song.track, !song.stopped else {
      center.nowPlayingInfo = nil
      center.playbackState = .stopped
      return
    }
    var info: [String: Any] = [
      MPMediaItemPropertyTitle: track.title,
      MPMediaItemPropertyArtist: track.artists.joined(separator: ", "),
      MPMediaItemPropertyAlbumTitle: track.album,
      MPMediaItemPropertyPlaybackDuration: track.durationMs / 1000,
      MPNowPlayingInfoPropertyElapsedPlaybackTime: position / 1000,
      MPNowPlayingInfoPropertyPlaybackRate: song.playback == "playing" ? 1.0 : 0.0,
      MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
    ]
    if let artwork, artwork.url == track.artUrl {
      info[MPMediaItemPropertyArtwork] = artwork.image
    } else if let url = track.artUrl {
      fetch(url)
    }
    center.nowPlayingInfo = info
    center.playbackState = song.playing ? .playing : .paused
  }

  private func fetch(_ address: String) {
    guard fetching?.originalRequest?.url?.absoluteString != address, let url = URL(string: address)
    else { return }
    fetching?.cancel()
    fetching = URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
      let image = data.flatMap(UIImage.init(data:))
      DispatchQueue.main.async {
        guard let self else { return }
        self.fetching = nil
        guard let image, self.song?.track?.artUrl == address else { return }
        self.artwork = (address, MPMediaItemArtwork(boundsSize: image.size) { _ in image })
        self.show()
      }
    }
    fetching?.resume()
  }

  // MARK: manners

  /// a call stops the music, and the end of it starts it again.
  @objc private func interrupted(_ note: Notification) {
    guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
      let kind = AVAudioSession.InterruptionType(rawValue: raw)
    else { return }
    let options = (note.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt)
      .map(AVAudioSession.InterruptionOptions.init(rawValue:))
    DispatchQueue.main.async {
      switch kind {
      case .began:
        self.resumeAfter = self.song?.playing ?? false
        self.setPlaying(false)
      case .ended:
        let resume = self.resumeAfter && options?.contains(.shouldResume) ?? false
        self.resumeAfter = false
        if resume { self.setPlaying(true) }
      @unknown default:
        break
      }
    }
  }

  /// headphones pulled out: the music does not carry on out loud.
  @objc private func rerouted(_ note: Notification) {
    guard let raw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
      AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable
    else { return }
    DispatchQueue.main.async { self.setPlaying(false) }
  }
}
