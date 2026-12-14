#!/bin/sh
# Packs extension/ into trawl.zip for sharing.
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
cp -R extension "$tmp/trawl"
cp README.md "$tmp/trawl/"
rm -f trawl.zip
(cd "$tmp" && zip -qrX out.zip trawl -x '*.DS_Store')
mv "$tmp/out.zip" trawl.zip
rm -r "$tmp"
echo "Built trawl.zip"
