//! The words the engine and the interface share.

use serde::Deserialize;
use serde_json::{Value, json};
use woofer::backend::{
    ApiRequest, ApiResponse, AuthStatus, Command, Event, LocalPlayback, LyricsRequest,
    TranslateRequest,
};
use woofer::player::{LoadSpec, PlayerCommand, RepeatMode};
use woofer::settings::ProviderChains;
use woofer::zeroconf::Receiver;

/// How the phone wants the engine set up.
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    /// Private to the app, and kept: the sign-in lives here. Only the first
    /// set-up names the folders; later ones keep them.
    #[serde(default)]
    pub files_dir: String,
    /// Private to the app, and the system may empty it.
    #[serde(default)]
    pub cache_dir: String,
    /// The name other Spotify devices see.
    pub device_name: String,
    #[serde(default = "bitrate")]
    pub bitrate: u16,
    #[serde(default)]
    pub normalisation: bool,
    #[serde(default = "yes")]
    pub autoplay: bool,
    #[serde(default = "yes")]
    pub gapless: bool,
    #[serde(default = "cache_mb")]
    pub cache_mb: u64,
    #[serde(default)]
    pub web_client_id: Option<String>,
}

fn bitrate() -> u16 {
    320
}
fn cache_mb() -> u64 {
    512
}
fn yes() -> bool {
    true
}

/// Everything the interface can ask for.
#[derive(Debug, Deserialize)]
#[serde(tag = "do", rename_all = "camelCase", rename_all_fields = "camelCase")]
pub enum Order {
    /// A question for Spotify's Web API; the answer carries the same `id`.
    Ask {
        id: u64,
        request: ApiRequest,
    },
    SignIn,
    CancelSignIn,
    SignOut,
    /// Get this phone's own player going.
    StartPlayback,
    Toggle,
    Next,
    Previous,
    Seek {
        ms: u32,
    },
    /// Drop the session and make a new one, when Spotify's audio service falters.
    Reconnect,
    /// On librespot's scale, 0 to 65535.
    Volume {
        volume: u16,
    },
    Shuffle {
        on: bool,
    },
    Repeat {
        mode: RepeatMode,
    },
    Load {
        spec: LoadSpec,
    },
    /// Bring the music here from the device that has it.
    TakeOver,
    FindReceivers,
    ActivateReceiver {
        receiver: Box<Receiver>,
    },
    Lyrics {
        uri: String,
        artist: String,
        title: String,
        album: String,
        duration_ms: u32,
    },
    Translate {
        uri: String,
        lines: Vec<String>,
        target: String,
    },
    Accent {
        url: String,
    },
    UserNames {
        ids: Vec<String>,
    },
    ArtistOverview {
        id: String,
    },
    Meter {
        on: bool,
    },
    Configure {
        config: Config,
    },
    ClearCache,
}

impl Order {
    /// The engine's command for an order that is only that.
    pub fn command(self) -> Option<Command> {
        let player = |command| Some(Command::Player(command));
        match self {
            Self::SignIn => Some(Command::SignIn),
            Self::CancelSignIn => Some(Command::CancelSignIn),
            Self::SignOut => Some(Command::SignOut),
            Self::StartPlayback => Some(Command::StartPlayback),
            Self::Reconnect => Some(Command::Reconnect),
            Self::Toggle => player(PlayerCommand::Toggle),
            Self::Next => player(PlayerCommand::Next),
            Self::Previous => player(PlayerCommand::Previous),
            Self::Seek { ms } => player(PlayerCommand::Seek(ms)),
            Self::Volume { volume } => player(PlayerCommand::Volume(volume)),
            Self::Shuffle { on } => player(PlayerCommand::Shuffle(on)),
            Self::Repeat { mode } => player(PlayerCommand::Repeat(mode)),
            Self::Load { spec } => player(PlayerCommand::Load(spec)),
            Self::TakeOver => player(PlayerCommand::Transfer),
            Self::FindReceivers => Some(Command::DiscoverReceivers),
            Self::ActivateReceiver { receiver } => Some(Command::ActivateReceiver(receiver)),
            Self::Lyrics {
                uri,
                artist,
                title,
                album,
                duration_ms,
            } => Some(Command::Lyrics(Box::new(LyricsRequest {
                provider_revision: 0,
                uri,
                query: woofer::lyrics::Query {
                    artist,
                    title,
                    album,
                    duration_ms,
                },
                chains: ProviderChains::default(),
            }))),
            Self::Translate { uri, lines, target } => {
                Some(Command::Translate(Box::new(TranslateRequest {
                    provider_revision: 0,
                    uri,
                    lines,
                    target,
                    chains: ProviderChains::default(),
                })))
            }
            Self::Accent { url } => Some(Command::Accent { url }),
            Self::UserNames { ids } => Some(Command::UserNames(ids)),
            Self::ArtistOverview { id } => Some(Command::ArtistOverview(id)),
            Self::Ask { .. } | Self::Meter { .. } | Self::Configure { .. } | Self::ClearCache => {
                None
            }
        }
    }
}

/// An answer without the wrapping: `data`, or `error` with a sentence to show.
pub fn answer(id: u64, response: &ApiResponse) -> Value {
    let failed = |message: String| json!({"event": "answer", "id": id, "error": {"message": message, "status": null}});
    let mut body = match serde_json::to_value(response) {
        // the variant's name says only what was asked.
        Ok(Value::Object(variant)) => variant.into_iter().next().map_or(Value::Null, |v| v.1),
        Ok(other) => other,
        Err(error) => return failed(error.to_string()),
    };
    let result = match body.get_mut("result") {
        Some(result) => result.take(),
        None => body,
    };
    match result {
        Value::Object(mut result) if result.contains_key("Err") => {
            json!({"event": "answer", "id": id, "error": result.remove("Err")})
        }
        Value::Object(mut result) if result.contains_key("Ok") => {
            json!({"event": "answer", "id": id, "data": result.remove("Ok")})
        }
        _ => failed("Spotify's answer made no sense".into()),
    }
}

/// One event as the interface hears it, or `None` when it has no use for it.
pub fn news(event: Event) -> Option<Value> {
    Some(match event {
        Event::OpenUrl(url) => json!({"event": "openUrl", "url": url}),
        Event::Auth(status) => match status {
            AuthStatus::Starting => json!({"event": "auth", "status": "starting"}),
            AuthStatus::SignedOut => json!({"event": "auth", "status": "signedOut"}),
            AuthStatus::WaitingForBrowser { url } => {
                json!({"event": "auth", "status": "waiting", "url": url})
            }
            AuthStatus::Connecting => json!({"event": "auth", "status": "connecting"}),
            AuthStatus::Connected { username } => {
                json!({"event": "auth", "status": "connected", "username": username})
            }
            AuthStatus::Failed(message) => {
                json!({"event": "auth", "status": "failed", "message": message})
            }
        },
        Event::Playback(playback) => match playback {
            LocalPlayback::Unavailable => json!({"event": "playback", "status": "unavailable"}),
            LocalPlayback::Authorizing => json!({"event": "playback", "status": "authorizing"}),
            LocalPlayback::Connecting => json!({"event": "playback", "status": "connecting"}),
            LocalPlayback::Ready { device_id } => {
                json!({"event": "playback", "status": "ready", "deviceId": device_id})
            }
            LocalPlayback::Failed(message) => {
                json!({"event": "playback", "status": "failed", "message": message})
            }
        },
        Event::Local(state) => json!({
            "event": "local",
            "playback": state.playback,
            "track": state.track,
            "trackSequence": state.track_sequence,
            "positionMs": state.position_now(),
            "volume": state.volume,
            "shuffle": state.shuffle,
            "repeat": state.repeat,
            "connected": state.connected,
            "error": state.error,
            "seekSequence": state.seek_sequence,
        }),
        Event::RemoteChanged => json!({"event": "remoteChanged"}),
        Event::RemoteVolume { device_id, volume } => {
            json!({"event": "remoteVolume", "deviceId": device_id, "volume": volume})
        }
        Event::Receivers(receivers) => json!({"event": "receivers", "receivers": receivers}),
        Event::ReceiverActivated { name, result } => {
            json!({"event": "receiverActivated", "name": name, "error": result.err()})
        }
        Event::Accent { url, color } => json!({"event": "accent", "url": url, "color": color}),
        Event::Error(message) => json!({"event": "error", "message": message}),
        Event::Lyrics { uri, result, .. } => {
            let (lyrics, error) = split(result);
            json!({"event": "lyrics", "uri": uri, "lyrics": lyrics, "error": error})
        }
        Event::Translate {
            uri,
            target,
            result,
            ..
        } => {
            let (translation, error) = split(result);
            json!({
                "event": "translation", "uri": uri, "target": target,
                "translation": translation, "error": error,
            })
        }
        Event::ArtistOverview { id, result } => {
            let (overview, error) = split(result.map(Some));
            json!({"event": "artistOverview", "id": id, "overview": overview, "error": error})
        }
        Event::UserName { id, name } => json!({"event": "userName", "id": id, "name": name}),
        // the account comes back with the sign-in, unasked for.
        Event::Api(response) => match *response {
            ApiResponse::Me(Ok(user)) => json!({"event": "me", "user": user}),
            _ => return None,
        },
        Event::PlaylistCache { .. }
        | Event::PluginDisabled { .. }
        | Event::PluginRecovered { .. }
        | Event::WebApp { .. } => return None,
    })
}

fn split<T>(result: Result<Option<T>, String>) -> (Option<T>, Option<String>) {
    match result {
        Ok(value) => (value, None),
        Err(error) => (None, Some(error)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_answer_is_only_what_was_asked_for() {
        let response = ApiResponse::Album {
            id: "a".into(),
            result: Ok(woofer::api::models::Album {
                name: "Blue".into(),
                ..Default::default()
            }),
        };
        assert_eq!(answer(3, &response)["data"]["name"], "Blue");
        let plain = ApiResponse::Devices(Ok(Vec::new()));
        assert_eq!(answer(4, &plain)["data"], json!([]));
        let none = ApiResponse::PlaybackState {
            seq: 0,
            result: Ok(None),
        };
        assert_eq!(answer(5, &none)["data"], Value::Null);
    }

    #[test]
    fn orders_read_the_way_the_interface_writes_them() {
        for order in [
            json!({"do": "load", "spec": {"contextUri": "spotify:album:1", "offsetIndex": 2, "play": true}}),
            json!({"do": "repeat", "mode": "context"}),
            json!({"do": "lyrics", "uri": "u", "artist": "a", "title": "t", "album": "b", "durationMs": 9}),
            json!({"do": "takeOver"}),
            json!({"do": "ask", "id": 1, "request": "Devices"}),
            json!({"do": "ask", "id": 1, "request": {"Remote": {
                "action": "Play", "device_id": null, "play": {"uris": ["spotify:track:1"]},
                "position_ms": 0, "percent": 0, "flag": false, "repeat": ""}}}),
        ] {
            serde_json::from_value::<Order>(order.clone())
                .unwrap_or_else(|error| panic!("{order}: {error}"));
        }
    }
}
