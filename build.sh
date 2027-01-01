#!/bin/sh
# Builds Hackintosh-Helper.dmg from app/. Needs genisoimage (Linux).
set -e
cd "$(dirname "$0")"
t=$(mktemp -d)
cp -R app/. "$t/"
ln -s /Applications "$t/Applications"
chmod +x "$t/Hackintosh Helper.app/Contents/MacOS/run"
genisoimage -quiet -V 'Hackintosh Helper' -r -J -o Hackintosh-Helper.dmg "$t"
rm -rf "$t"
