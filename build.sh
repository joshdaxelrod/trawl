#!/bin/sh
# Packs extension/ twice: trawl.zip to share directly, with the README and in a
# folder, and trawl-store.zip for the Chrome Web Store, which wants only the
# extension's own files, with manifest.json at the top.
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
cp -R extension "$tmp/trawl"
(cd "$tmp/trawl" && zip -qrX ../store.zip . -x '*.DS_Store')
cp README.md "$tmp/trawl/"
(cd "$tmp" && zip -qrX share.zip trawl -x '*.DS_Store')
mv "$tmp/share.zip" trawl.zip
mv "$tmp/store.zip" trawl-store.zip
rm -r "$tmp"
echo "Built trawl.zip and trawl-store.zip"
