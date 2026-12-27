# Woofer for phones

One app for Android and iPhone, playing through the same Rust engine as the
desktop. It needs Spotify Premium, like the desktop.

| Path | What it is |
| --- | --- |
| `src/app` | The pages, by route |
| `src/ui` | The pieces they are made of |
| `src/engine` | The orders and news the engine speaks, and the sample engine |
| `src/playback`, `src/library` | What is playing, and what is saved |
| `modules/woofer-engine` | Kotlin and Swift: media session, audio focus, background playback |
| `engine` | The Rust crate that wraps Woofer without its window |

```bash
bun install
bun run check && bun run test
bun run web                # the interface over sample records, no phone needed

# Android, with the SDK, an NDK and cargo-ndk
bun run engine:android     # or: bash scripts/engine-android.sh x86_64
bun run android

# iPhone, on a Mac with Xcode
bun run engine:ios
bun run ios
```

`EXPO_PUBLIC_SAMPLE=1` uses the sample records on a phone too. GitHub builds
both apps on every push that touches them; the `Mobile` workflow keeps the
Android APKs and the simulator app as artifacts.
