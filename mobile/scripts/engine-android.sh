#!/usr/bin/env bash
# builds the Rust engine for Android and puts it where the app looks for it.
# needs cargo-ndk and an NDK. pass ABIs to build only some of them:
#   scripts/engine-android.sh x86_64
set -euo pipefail
cd "$(dirname "$0")/.."

abis=("$@")
[ ${#abis[@]} -eq 0 ] && abis=(arm64-v8a armeabi-v7a x86_64)
targets=()
for abi in "${abis[@]}"; do
  targets+=(-t "$abi")
  case "$abi" in
    arm64-v8a) rustup target add aarch64-linux-android ;;
    armeabi-v7a) rustup target add armv7-linux-androideabi ;;
    x86_64) rustup target add x86_64-linux-android ;;
    *) echo "unknown ABI: $abi" >&2; exit 1 ;;
  esac
done

# 26 is the first Android with AAudio, which is how the engine plays.
cargo ndk "${targets[@]}" --platform 26 \
  -o modules/woofer-engine/android/src/main/jniLibs \
  build --release --locked -p woofer-mobile
