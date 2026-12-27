#!/usr/bin/env bash
# builds the Rust engine for iPhone, as the framework the app links. runs on a
# Mac. `simulator` builds only what a simulator on this Mac needs.
set -euo pipefail
cd "$(dirname "$0")/.."

export IPHONEOS_DEPLOYMENT_TARGET=16.4
case "$(uname -m)" in
  arm64) simulator=aarch64-apple-ios-sim ;;
  *) simulator=x86_64-apple-ios ;;
esac
targets=("$simulator")
[ "${1:-all}" = simulator ] || targets+=(aarch64-apple-ios)

module=modules/woofer-engine/ios
libraries=()
for target in "${targets[@]}"; do
  rustup target add "$target"
  cargo build --release --locked -p woofer-mobile --target "$target"
  libraries+=(-library "../target/$target/release/libwoofer_mobile.a" -headers "$module/include")
done

rm -rf "$module/WooferMobile.xcframework"
xcodebuild -create-xcframework "${libraries[@]}" -output "$module/WooferMobile.xcframework"
