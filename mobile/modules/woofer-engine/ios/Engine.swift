import Foundation
import WooferMobile

/// the one engine of this process. the interface and the lock screen both
/// hear it, and either can go away and come back without the music noticing.
final class Engine {
  static let shared = Engine()

  /// the interface, while there is one.
  var hears: ((String) -> Void)?
  private lazy var nowPlaying = NowPlaying(engine: self)

  func start(_ config: String) throws {
    guard var whole = try JSONSerialization.jsonObject(with: Data(config.utf8)) as? [String: Any]
    else { return }
    let files = FileManager.default
    whole["filesDir"] =
      try files.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      .appendingPathComponent("engine").path
    whole["cacheDir"] =
      try files.url(for: .cachesDirectory, in: .userDomainMask, appropriateFor: nil, create: true).path
    let text = String(decoding: try JSONSerialization.data(withJSONObject: whole), as: UTF8.self)
    DispatchQueue.main.async { self.nowPlaying.begin() }
    _ = woofer_start(text) { news in
      guard let news else { return }
      Engine.shared.hear(String(cString: news))
    }
  }

  func send(_ order: String) {
    woofer_send(order)
  }

  func order(_ name: String, _ details: [String: Any] = [:]) {
    var order = details
    order["do"] = name
    guard let data = try? JSONSerialization.data(withJSONObject: order) else { return }
    send(String(decoding: data, as: UTF8.self))
  }

  private func hear(_ news: String) {
    hears?(news)
    // the meter speaks 25 times a second and answers can be long; only a
    // short line can be the player's.
    guard news.utf8.count < 4_000, news.contains("\"event\":\"local\""),
      let song = try? JSONDecoder().decode(Song.self, from: Data(news.utf8))
    else { return }
    DispatchQueue.main.async { self.nowPlaying.follow(song) }
  }
}

/// what this phone's own player is doing: the engine's `local` news.
struct Song: Decodable {
  struct Track: Decodable {
    let uri: String
    let title: String
    let artists: [String]
    let album: String
    let artUrl: String?
    let durationMs: Double
  }

  let playback: String
  let track: Track?
  let positionMs: Double
  let shuffle: Bool
  let `repeat`: String

  var playing: Bool { playback == "playing" || playback == "loading" }
  var stopped: Bool { playback == "stopped" || track == nil }
}
