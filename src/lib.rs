//! Woofer's internals, exposed so diagnostics and tests can reach them.

pub mod api;
#[cfg(feature = "desktop")]
pub mod app;
pub mod artist_overview;
pub mod auth;
pub mod backend;
#[cfg(feature = "desktop")]
pub mod bidi;
#[cfg(all(feature = "desktop", any(test, feature = "demo")))]
pub mod demo;
#[cfg(all(feature = "desktop", any(test, feature = "demo")))]
mod demo_records;
pub mod eq;
pub mod images;
pub mod limiter;
pub mod lyrics;
#[cfg(all(feature = "desktop", target_os = "macos"))]
pub mod mac_menu;
#[cfg(feature = "desktop")]
pub mod media;
#[cfg(all(feature = "desktop", target_os = "linux"))]
#[path = "mpris.rs"]
pub mod media_controls;
#[cfg(all(feature = "desktop", not(target_os = "linux")))]
#[path = "media_native.rs"]
pub mod media_controls;
pub mod model;
#[cfg(feature = "desktop")]
pub mod opener;
pub mod paths;
pub mod player;
pub mod plugins;
pub mod resample;
pub mod settings;
#[cfg(feature = "desktop")]
pub mod single_instance;
pub mod sink;
#[cfg(feature = "desktop")]
pub mod skin;
#[cfg(feature = "desktop")]
pub mod system_fonts;
#[cfg(feature = "desktop")]
pub mod theme;
pub mod translate;
#[cfg(all(feature = "desktop", target_os = "linux"))]
pub mod tray;
#[cfg(all(feature = "desktop", not(target_os = "linux")))]
#[path = "tray_native.rs"]
pub mod tray;
#[cfg(feature = "desktop")]
pub mod ui;
#[cfg(feature = "desktop")]
pub mod updates;
pub mod util;
pub mod vis;
#[cfg(feature = "desktop")]
pub mod winamp;
pub mod zeroconf;
