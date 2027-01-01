#!/bin/sh
# Sign and notarize on a Mac. Needs a paid Apple Developer account and Xcode tools.
# First: xcrun notarytool store-credentials hh
# Use:   ./sign.sh "Developer ID Application: Your Name (TEAMID)"
set -e
cd "$(dirname "$0")"
[ -n "$1" ] || { echo 'Give your Developer ID Application identity.'; exit 1; }
t=$(mktemp -d)
cp -R app/. "$t/"
ln -s /Applications "$t/Applications"
app="$t/Hackintosh Helper.app"
chmod +x "$app/Contents/MacOS/run"
codesign --force --options runtime --timestamp --sign "$1" "$app"
rm -f Hackintosh-Helper.dmg
hdiutil create -volname 'Hackintosh Helper' -srcfolder "$t" -format UDZO Hackintosh-Helper.dmg
codesign --timestamp --sign "$1" Hackintosh-Helper.dmg
xcrun notarytool submit Hackintosh-Helper.dmg --keychain-profile hh --wait
xcrun stapler staple Hackintosh-Helper.dmg
spctl -a -t open --context context:primary-signature -v Hackintosh-Helper.dmg
