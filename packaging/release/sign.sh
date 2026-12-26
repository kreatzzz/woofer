#!/usr/bin/env bash
# Sign a drafted release and publish it. Krish runs this on his own computer,
# the only place the key is. It needs gh, signed in, and minisign; on Windows
# run it from Git Bash.
#
#   sign.sh VERSION [SECRET-KEY]
set -euo pipefail

(($# >= 1 && $# <= 2)) || {
    echo "usage: sign.sh VERSION [SECRET-KEY]" >&2
    exit 2
}
version=${1#v}
key=${2:-$HOME/woofer.key}
repo=kreatzzz/woofer
public="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/woofer.pub"
[[ -f "$key" ]] || {
    echo "no key at $key" >&2
    exit 1
}
[[ "$(gh release view "v$version" --repo "$repo" --json isDraft --jq .isDraft)" == true ]] || {
    echo "v$version is not a draft; a published release is never changed" >&2
    exit 1
}

key="$(cd "$(dirname "$key")" && pwd)/$(basename "$key")"

work="$(mktemp -d)"
# windows can't remove the folder a program is in.
trap 'cd / && rm -rf "$work"' EXIT
cd "$work"
gh release download "v$version" --repo "$repo"
sha256sum -c checksums.txt
# the files have to be exactly the ones on the list, or one goes unsigned.
diff <(sed 's/^[0-9a-f]*[ *]*//' checksums.txt | LC_ALL=C sort) \
    <(find . -type f ! -name 'checksums.txt*' | sed 's|^\./||' | LC_ALL=C sort)

minisign -S -s "$key" -m checksums.txt -x checksums.txt.minisig \
    -t "Woofer $version, signed by Krish Gupta"
# installed copies hold this public key, so another key would strand them.
minisign -V -p "$public" -m checksums.txt -x checksums.txt.minisig

gh release upload "v$version" checksums.txt.minisig --repo "$repo" --clobber
gh release edit "v$version" --repo "$repo" --draft=false
echo "Woofer $version is signed and published."
