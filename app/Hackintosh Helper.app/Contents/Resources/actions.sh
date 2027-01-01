#!/bin/bash
# Actions that change the Mac. Each one asks first. Format: Name|user or admin|command
A=()
add() { A+=("$1|$2|$3"); }
# pair NAME DOMAIN KEY TYPE ON OFF RESTART
pair() {
  r=""; [ -n "$7" ] && r="; killall $7"
  add "$1: on" user "defaults write $2 $3 $4 $5$r"
  add "$1: off" user "defaults write $2 $3 $4 $6$r"
}
pair "Show hidden files" com.apple.finder AppleShowAllFiles -bool true false Finder
pair "Show file extensions" -g AppleShowAllExtensions -bool true false Finder
pair "Finder path bar" com.apple.finder ShowPathbar -bool true false Finder
pair "Finder status bar" com.apple.finder ShowStatusBar -bool true false Finder
pair "Full path in Finder title" com.apple.finder _FXShowPosixPathInTitle -bool true false Finder
pair "Folders first in Finder" com.apple.finder _FXSortFoldersFirst -bool true false Finder
pair "Auto-hide Dock" com.apple.dock autohide -bool true false Dock
pair "Dock recent apps" com.apple.dock show-recents -bool true false Dock
pair "Dock magnification" com.apple.dock magnification -bool true false Dock
pair "Dim hidden apps in Dock" com.apple.dock showhidden -bool true false Dock
pair "Screenshot window shadows" com.apple.screencapture disable-shadow -bool false true SystemUIServer
pair "No .DS_Store on network drives" com.apple.desktopservices DSDontWriteNetworkStores -bool true false ""
pair "No .DS_Store on USB drives" com.apple.desktopservices DSDontWriteUSBStores -bool true false ""
pair "Expanded save dialogs" -g NSNavPanelExpandedStateForSaveMode -bool true false ""
pair "Key repeat instead of accents" -g ApplePressAndHoldEnabled -bool false true ""
for p in left bottom right; do add "Dock position: $p" user "defaults write com.apple.dock orientation $p; killall Dock"; done
for p in png jpg pdf; do add "Screenshot format: $p" user "defaults write com.apple.screencapture type $p; killall SystemUIServer"; done
# sleep settings often changed on Hackintoshes
for s in "Hibernation|hibernatemode|3|0" "Power Nap|powernap|1|0" "Proximity wake|proximitywake|1|0" "Network keepalive in sleep|tcpkeepalive|1|0" "Standby|standby|1|0" "Wake for network access|womp|1|0"; do
  IFS='|' read -r n k on off <<< "$s"
  add "$n: on" admin "pmset -a $k $on"
  add "$n: off" admin "pmset -a $k $off"
done
add "Restart Finder" user "killall Finder"
add "Restart Dock" user "killall Dock"
add "Restart menu bar" user "killall SystemUIServer"
add "Restart audio service" admin "killall coreaudiod"
add "Flush DNS cache" admin "dscacheutil -flushcache; killall -HUP mDNSResponder"
add "Rebuild Spotlight index" admin "mdutil -E /"
add "Sleep the display now" user "pmset displaysleepnow"
add "Sleep the Mac now" user "pmset sleepnow"

names=(); for a in "${A[@]}"; do names+=("${a%%|*}"); done
ask() { osascript -e 'on run a' -e 'return button returned of (display dialog (item 1 of a) buttons {"No","Yes"} default button "No" with title "Hackintosh Helper")' -e 'end run' "$1"; }
say_() { osascript -e 'on run a' -e 'display dialog (item 1 of a) buttons {"OK"} default button 1 with title "Hackintosh Helper"' -e 'end run' "$1" >/dev/null; }
c=$(osascript -e 'on run a' -e 'set r to choose from list a with prompt "Choose an action (type to jump)" with title "Hackintosh Helper"' -e 'if r is false then return ""' -e 'return item 1 of r' -e 'end run' "${names[@]}")
[ -z "$c" ] && exit 0
for a in "${A[@]}"; do [ "${a%%|*}" = "$c" ] && rest=${a#*|}; done
who=${rest%%|*}; cmd=${rest#*|}
[ "$(ask "$c"$'\n\n'"This will run:"$'\n'"$cmd")" = Yes ] || exit 0
if [ "$who" = admin ]; then
  osascript -e 'on run a' -e 'do shell script (item 1 of a) with administrator privileges' -e 'end run' "$cmd" >/dev/null && say_ "Done: $c" || say_ "It did not work: $c"
else
  bash -c "$cmd" && say_ "Done: $c" || say_ "It did not work: $c"
fi
