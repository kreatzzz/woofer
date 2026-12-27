//! Woofer's engine for the phone app.
//!
//! The interface is written in TypeScript and the engine is the desktop's own,
//! so what passes between them is JSON: orders go in through [`Bridge::send`],
//! and everything the engine has to say comes out through one listener. Kotlin
//! and Swift read the same news for the lock screen, so the controls there work
//! while the interface sleeps.

mod ffi;
mod wire;

use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use serde_json::{Value, json};
use woofer::backend::{Backend, Command, Waker};
use woofer::paths::AppDirs;
use woofer::player::EngineConfig;
use woofer::vis::{AudioTap, FFT_SAMPLES, LAG, Meter};

pub use wire::{Config, Order};

/// Takes one piece of news, as JSON. It is called from the engine's thread.
pub type Listener = Arc<dyn Fn(String) + Send + Sync>;

/// How often the meter moves while the full player shows it.
const METER_FRAME: Duration = Duration::from_millis(40);
/// A sleep this long costs nothing; news and orders end it early.
const IDLE: Duration = Duration::from_secs(30);

/// The last word on each lasting state, and when it was said.
type Latest = Arc<Mutex<BTreeMap<String, (Instant, Value)>>>;
/// News that stays true until the next of its kind.
const LASTING: [&str; 4] = ["auth", "me", "playback", "local"];

/// A running engine.
pub struct Bridge {
    backend: Arc<Mutex<Backend>>,
    waker: Waker,
    config: Mutex<Config>,
    tap: Arc<AudioTap>,
    metering: Arc<AtomicBool>,
    stopping: Arc<AtomicBool>,
    listener: Listener,
    latest: Latest,
    pump: Option<JoinHandle<()>>,
}

impl Bridge {
    pub fn start(config: Config, listener: Listener) -> Self {
        let dirs = config.dirs();
        if let Err(error) = dirs.ensure() {
            log::error!("unable to create Woofer's folders: {error}");
        }
        let tap = AudioTap::new();
        let waker = Waker::default();
        let backend = Backend::spawn(
            dirs.clone(),
            engine_config(&config, &dirs, &tap),
            config.web_client_id.clone(),
            waker.clone(),
        );
        let backend = Arc::new(Mutex::new(backend));
        let metering = Arc::new(AtomicBool::new(false));
        let stopping = Arc::new(AtomicBool::new(false));
        let latest = Latest::default();
        let pump = {
            let latest = latest.clone();
            let (backend, waker, listener) = (backend.clone(), waker.clone(), listener.clone());
            let (metering, stopping, tap) = (metering.clone(), stopping.clone(), tap.clone());
            std::thread::Builder::new()
                .name("woofer-bridge".into())
                .spawn(move || {
                    let mut meter = Meter::default();
                    let mut stepped = Instant::now();
                    while !stopping.load(Ordering::Acquire) {
                        let moving = metering.load(Ordering::Acquire) || !meter.settled();
                        waker.sleep(if moving { METER_FRAME } else { IDLE });
                        let news = lock(&backend).poll();
                        for event in news {
                            if let Some(news) = wire::news(event) {
                                note(&latest, &news);
                                listener(news.to_string());
                            }
                        }
                        let since = stepped.elapsed();
                        if moving && since >= METER_FRAME {
                            stepped = Instant::now();
                            let samples = if metering.load(Ordering::Acquire) {
                                tap.window(FFT_SAMPLES, LAG)
                            } else {
                                vec![0.0; FFT_SAMPLES]
                            };
                            let levels = meter.step(&samples, since.as_secs_f32().min(0.1));
                            listener(
                                json!({"event": "meter", "levels": coarse(&levels)}).to_string(),
                            );
                        }
                    }
                })
                .expect("unable to start the bridge thread")
        };
        Self {
            backend,
            waker,
            config: Mutex::new(config),
            tap,
            metering,
            stopping,
            listener,
            latest,
            pump: Some(pump),
        }
    }

    /// Carries out one order. A bad one is a bug in the interface, so it is
    /// reported as news rather than lost.
    pub fn send(&self, order: &str) {
        match serde_json::from_str(order) {
            Ok(order) => self.carry_out(order),
            Err(error) => {
                log::error!("unreadable order: {error}");
                (self.listener)(
                    json!({"event": "error", "message": format!("unreadable order: {error}")})
                        .to_string(),
                );
            }
        }
    }

    fn carry_out(&self, order: Order) {
        let command = match order {
            Order::Ask { id, request } => {
                let listener = self.listener.clone();
                Command::Ask {
                    request,
                    reply: Box::new(move |response| {
                        listener(wire::answer(id, &response).to_string());
                    }),
                }
            }
            Order::Meter { on } => {
                self.metering.store(on, Ordering::Release);
                self.waker.wake();
                return;
            }
            Order::Configure { mut config } => {
                {
                    let current = lock(&self.config);
                    config.files_dir.clone_from(&current.files_dir);
                    config.cache_dir.clone_from(&current.cache_dir);
                }
                let dirs = config.dirs();
                let engine = engine_config(&config, &dirs, &self.tap);
                *lock(&self.config) = config;
                Command::RestartEngine(engine)
            }
            Order::ClearCache => {
                let cache = lock(&self.config).dirs().cache;
                let cleared = clear(&cache);
                (self.listener)(json!({"event": "cacheCleared", "bytes": cleared}).to_string());
                return;
            }
            other => match other.command() {
                Some(command) => command,
                None => return,
            },
        };
        lock(&self.backend).send(command);
    }

    /// Says again how things stand, for an interface that started after the
    /// engine did: Android and iOS both restart one without the other.
    pub fn retell(&self) {
        let latest = lock(&self.latest).clone();
        for name in LASTING {
            if let Some((at, news)) = latest.get(name) {
                (self.listener)(caught_up(news, at.elapsed()).to_string());
            }
        }
    }

    pub fn stop(&mut self) {
        self.stopping.store(true, Ordering::Release);
        self.waker.wake();
        if let Some(pump) = self.pump.take() {
            let _ = pump.join();
        }
        lock(&self.backend).shutdown();
    }
}

impl Drop for Bridge {
    fn drop(&mut self) {
        self.stop();
    }
}

fn note(latest: &Latest, news: &Value) {
    let Some(name) = news["event"].as_str().filter(|name| LASTING.contains(name)) else {
        return;
    };
    let mut latest = lock(latest);
    if name == "auth" && news["status"] == "signedOut" {
        latest.clear();
    }
    latest.insert(name.to_string(), (Instant::now(), news.clone()));
}

/// A playing song has moved on since it was last spoken of.
fn caught_up(news: &Value, since: Duration) -> Value {
    let mut news = news.clone();
    if news["playback"] == "playing"
        && let Some(position) = news["positionMs"].as_u64()
    {
        news["positionMs"] = json!(position + since.as_millis() as u64);
    }
    news
}

fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

/// Two decimals are more than a bar on a phone can show.
fn coarse(levels: &[f32]) -> Vec<Value> {
    levels
        .iter()
        .map(|level| json!((level * 100.0).round() / 100.0))
        .collect()
}

/// Empties a folder of things that can be fetched again.
fn clear(folder: &std::path::Path) -> u64 {
    let Ok(entries) = std::fs::read_dir(folder) else {
        return 0;
    };
    let mut bytes = 0;
    for entry in entries.flatten() {
        let Ok(kind) = entry.file_type() else {
            continue;
        };
        if kind.is_dir() {
            bytes += clear(&entry.path());
        } else {
            let size = entry.metadata().map_or(0, |metadata| metadata.len());
            if std::fs::remove_file(entry.path()).is_ok() {
                bytes += size;
            }
        }
    }
    bytes
}

fn engine_config(config: &Config, dirs: &AppDirs, tap: &Arc<AudioTap>) -> EngineConfig {
    EngineConfig {
        device_name: config.device_name.trim().to_string(),
        bitrate_kbps: config.bitrate,
        normalisation: config.normalisation,
        autoplay: config.autoplay,
        gapless: config.gapless,
        backend: None,
        audio_device: None,
        // the phone's own buttons set the level.
        initial_volume: u16::MAX,
        credentials_dir: dirs.credentials_dir(),
        volume_dir: dirs.volume_dir(),
        audio_cache_dir: (config.cache_mb > 0).then(|| dirs.audio_cache_dir()),
        audio_cache_limit: Some(config.cache_mb.max(64) * 1024 * 1024),
        buffer_ms: woofer::sink::DEFAULT_BUFFER_MS,
        tap: Arc::clone(tap),
        eq: woofer::eq::SharedEq::default(),
    }
}

impl Config {
    fn dirs(&self) -> AppDirs {
        let files = PathBuf::from(&self.files_dir);
        AppDirs {
            config: files.join("config"),
            state: files.join("state"),
            cache: PathBuf::from(&self.cache_dir).join("woofer"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;

    fn started(name: &str) -> (Bridge, mpsc::Receiver<Value>, PathBuf) {
        let root =
            std::env::temp_dir().join(format!("woofer-bridge-{name}-{}", std::process::id()));
        let config: Config = serde_json::from_value(json!({
            "filesDir": root.join("files"),
            "cacheDir": root.join("cache"),
            "deviceName": "Test phone",
        }))
        .unwrap();
        let (tx, rx) = mpsc::channel();
        let tx = Mutex::new(tx);
        let listener: Listener = Arc::new(move |news| {
            let _ = lock(&tx).send(serde_json::from_str(&news).unwrap());
        });
        (Bridge::start(config, listener), rx, root)
    }

    fn hear(rx: &mpsc::Receiver<Value>, event: &str) -> Value {
        loop {
            let news = rx.recv_timeout(Duration::from_secs(10)).expect(event);
            if news["event"] == event {
                return news;
            }
        }
    }

    #[test]
    fn an_interface_that_comes_late_hears_how_things_stand() {
        let latest = Latest::default();
        note(&latest, &json!({"event": "auth", "status": "connected"}));
        note(&latest, &json!({"event": "meter", "levels": []}));
        let song = json!({"event": "local", "playback": "playing", "positionMs": 1000});
        note(&latest, &song);
        assert_eq!(lock(&latest).len(), 2, "a meter's level is old at once");
        let later = Duration::from_secs(2);
        assert_eq!(caught_up(&song, later)["positionMs"], 3000);
        let paused = json!({"event": "local", "playback": "paused", "positionMs": 1000});
        assert_eq!(caught_up(&paused, later)["positionMs"], 1000);
        note(&latest, &json!({"event": "auth", "status": "signedOut"}));
        assert_eq!(lock(&latest).len(), 1, "another account starts afresh");
    }

    #[test]
    fn a_new_phone_is_signed_out_and_every_question_gets_an_answer() {
        let (mut bridge, rx, root) = started("answers");
        assert_eq!(hear(&rx, "auth")["status"], "signedOut");

        bridge.send(r#"{"do":"ask","id":7,"request":{"SavedTracks":{"offset":0}}}"#);
        let answer = hear(&rx, "answer");
        assert_eq!(answer["id"], 7);
        assert_eq!(answer["error"]["message"], "not signed in");

        bridge.send(r#"{"do":"dance"}"#);
        assert!(
            hear(&rx, "error")["message"]
                .as_str()
                .unwrap()
                .contains("dance")
        );
        bridge.stop();
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn signing_in_hands_the_page_to_the_phone() {
        let (mut bridge, rx, root) = started("page");
        bridge.send(r#"{"do":"signIn"}"#);
        let page = hear(&rx, "openUrl");
        let url = page["url"].as_str().unwrap();
        assert!(url.starts_with("https://accounts.spotify.com/authorize?"));
        bridge.send(r#"{"do":"cancelSignIn"}"#);
        assert_eq!(hear(&rx, "auth")["status"], "signedOut");
        bridge.stop();
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn the_meter_runs_only_while_it_is_watched() {
        let (mut bridge, rx, root) = started("meter");
        bridge.send(r#"{"do":"meter","on":true}"#);
        let levels = hear(&rx, "meter");
        assert_eq!(levels["levels"].as_array().unwrap().len(), 48);
        bridge.send(r#"{"do":"meter","on":false}"#);
        std::thread::sleep(METER_FRAME * 3);
        while rx.try_recv().is_ok() {}
        std::thread::sleep(METER_FRAME * 4);
        assert!(rx.try_recv().is_err());
        bridge.stop();
        let _ = std::fs::remove_dir_all(root);
    }
}
