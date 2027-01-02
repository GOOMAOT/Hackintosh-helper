#!/bin/bash
T="Hackintosh Helper"
G='NVRAM.Add.7C436110-AB2A-4BBB-A880-FE41995C9F82.boot-args'
UI="$(cd "$(dirname "$0")" && pwd)/app.js"
ui() { osascript -l JavaScript "$UI" dialog "$@"; }
say_() { ui info "$1" >/dev/null; }
yes_() { [ "$(ui confirm "$1")" = Yes ]; }
pick() { ui list "$@"; }
view() { ui view "$1" >/dev/null; }
get() { plutil -extract "$1" raw -o - "$CFG" 2>/dev/null; }
mnt() { diskutil info "$1" | sed -n 's/^ *Mount Point: *//p'; }

# save TMPFILE: check, back up, then replace config
save() {
  plutil -lint "$1" >/dev/null || { say_ "Invalid result. Nothing changed."; return 1; }
  a=$(mktemp); b=$(mktemp); cp "$CFG" "$a"; cp "$1" "$b"
  plutil -convert xml1 "$a"; plutil -convert xml1 "$b"
  d=$(diff "$a" "$b" | grep '^[<>]' | head -30); rm -f "$a" "$b"
  [ -z "$d" ] && { say_ "Nothing would change."; return 1; }
  yes_ "Preview (< old, > new):"$'\n'"$d"$'\n\n'"Save these changes?" || return 1
  cp "$CFG" "$(dirname "$CFG")/config-backup-$(date +%Y%m%d-%H%M%S).plist" || { say_ "Backup failed. Nothing changed."; return 1; }
  cp "$1" "$CFG"
}
edit() { t=$(mktemp); cp "$CFG" "$t"; if plutil -replace "$1" "$2" "$3" "$t"; then save "$t"; else say_ "That setting could not be changed."; fi; rm -f "$t"; }

open_drive() {
  # EFI partitions, plus FAT partitions and whole FAT sticks (many USBs have no EFI partition)
  parts=$(diskutil list | awk '($2=="EFI" || $2 ~ /^(DOS_FAT|Windows_FAT)/ || ($2=="Microsoft" && $3=="Basic")) && $NF ~ /^disk[0-9]+(s[0-9]+)?$/ {print $NF}')
  c=""; for p in $parts; do c="${c}diskutil mount $p; "; done
  [ -n "$c" ] && { osascript -e "do shell script \"$c true\" with administrator privileges" >/dev/null || exit 1; }
  items=(); paths=()
  for p in $parts; do
    m=$(mnt $p); [ -n "$m" ] && [ -f "$m/EFI/OC/config.plist" ] || continue
    items+=("${#paths[@]}: $p - $(diskutil info $p | sed -n 's/^ *Device Location: *//p') drive - $m")
    paths+=("$m/EFI/OC")
  done
  d=$(pick "Which drive? Test on an External USB first." "${items[@]}" "Choose the EFI folder myself"); [ -z "$d" ] && exit 0
  case "$d" in
    Choose*) m=$(osascript -e 'POSIX path of (choose folder with prompt "Choose the EFI folder (the one that contains OC)")' 2>/dev/null) || exit 0; OC="${m%/}/OC";;
    *) OC="${paths[${d%%:*}]}";;
  esac
  CFG="$OC/config.plist"
  [ -f "$CFG" ] || { say_ "No OpenCore config found there."; exit 1; }
}

# kexts that must not be on together
rivals() {
  case "$1" in
    WhateverXe.kext|WhateverGreen.kext|NootedGreen.kext) echo "WhateverXe.kext WhateverGreen.kext NootedGreen.kext";;
    itlwm.kext|AirportItlwm.kext|ForbiddenItlwm.kext) echo "itlwm.kext AirportItlwm.kext ForbiddenItlwm.kext";;
    IntelBTPatcher.kext|BTLEAdvFixup.kext) echo "IntelBTPatcher.kext BTLEAdvFixup.kext";;
    AppleALC.kext|SimpleHDA.kext) echo "AppleALC.kext SimpleHDA.kext";;
  esac
}

kexts() {
  n=$(get Kernel.Add); list=(); i=0
  while [ $i -lt $n ]; do
    s=OFF; [ "$(get Kernel.Add.$i.Enabled)" = true ] && s=ON
    list+=("$i: [$s] $(get Kernel.Add.$i.BundlePath)"); i=$((i+1))
  done
  c=$(pick "Choose a kext to switch on or off." "${list[@]}"); [ -z "$c" ] && return
  i=${c%%:*}; name=$(get Kernel.Add.$i.BundlePath)
  if [ "$(get Kernel.Add.$i.Enabled)" = true ]; then
    yes_ "Turn OFF $name? Removing a needed kext can stop macOS booting." && edit Kernel.Add.$i.Enabled -bool NO
    return
  fi
  [ -e "$OC/Kexts/$name" ] || { say_ "$name is not in the Kexts folder, so it cannot be turned on."; return; }
  yes_ "Turn ON $name? Any kext that clashes with it will be turned off." || return
  t=$(mktemp); cp "$CFG" "$t"; r=" $(rivals "$name") "; j=0
  while [ $j -lt $n ]; do
    case "$r" in *" $(get Kernel.Add.$j.BundlePath) "*) plutil -replace Kernel.Add.$j.Enabled -bool NO "$t";; esac
    j=$((j+1))
  done
  plutil -replace Kernel.Add.$i.Enabled -bool YES "$t" && save "$t"; rm -f "$t"
}

add_kext() {
  src=$(osascript -e 'POSIX path of (choose file with prompt "Choose a .kext" of type {"kext"})' 2>/dev/null) || return
  src=${src%/}; name=$(basename "$src")
  [ -e "$OC/Kexts/$name" ] && { say_ "$name is already there. Use On/Off instead."; return; }
  exe=$(plutil -extract CFBundleExecutable raw -o - "$src/Contents/Info.plist" 2>/dev/null) && exe="Contents/MacOS/$exe" || exe=""
  cp -R "$src" "$OC/Kexts/" || { say_ "Copy failed. Is the drive full?"; return; }
  t=$(mktemp); cp "$CFG" "$t"
  j="{\"Arch\":\"x86_64\",\"BundlePath\":\"$name\",\"Comment\":\"$name\",\"Enabled\":false,\"ExecutablePath\":\"$exe\",\"MaxKernel\":\"\",\"MinKernel\":\"\",\"PlistPath\":\"Contents/Info.plist\"}"
  plutil -insert Kernel.Add.$(get Kernel.Add) -json "$j" "$t" && save "$t" && say_ "Added, but OFF. Check what it needs, then turn it on."
  rm -f "$t"
}

graphics() {
  args=$(get "$G"); list=()
  for f in -allow3d -disablegfxfirmware -igfxdvmt -wex-edp-keep gfxrst=3 -v; do
    s=OFF; case " $args " in *" $f "*) s=ON;; esac; list+=("[$s] $f")
  done
  c=$(pick "Graphics boot options (what works depends on your driver)." "${list[@]}"); [ -z "$c" ] && return
  f=${c#*] }
  case "$c" in
    "[ON]"*) new=$(echo "$args" | tr ' ' '\n' | grep -vx -e "$f" | tr '\n' ' ');;
    *) new="$args $f";;
  esac
  edit "$G" -string "$new"
}

layout() {
  n=$(pick "Audio layout number:" 5 11 13 21 56 57 66 97); [ -z "$n" ] && return
  args=$(get "$G" | tr ' ' '\n' | grep -v '^shdaid=' | grep -v '^alcid=' | tr '\n' ' ')
  k=shdaid; yes_ "Do you use AppleALC (not SimpleHDA)?" && k=alcid
  edit "$G" -string "$args $k=$n"
}

restore() {
  list=(); for f in "$OC"/config-backup-*.plist; do [ -f "$f" ] && list+=("$(basename "$f")"); done
  [ ${#list[@]} -eq 0 ] && { say_ "No backups yet."; return; }
  b=$(pick "Restore which backup?" "${list[@]}"); [ -n "$b" ] && t=$(mktemp) && cp "$OC/$b" "$t" && save "$t" && say_ "Restored."
}

S="${TMPDIR:-/tmp}/efitoolbox.state"

# entries: config list | name key | folder
LISTS="Kernel.Add|BundlePath|Kexts ACPI.Add|Path|ACPI UEFI.Drivers|Path|Drivers Misc.Tools|Path|Tools"

# scan first, show the result, and only then offer to fix
scanfix() {
  plutil -lint "$CFG" >/dev/null || { say_ "config.plist is damaged. Use Restore config. Nothing changed."; return; }
  report=""; fixes=()
  for l in $LISTS; do
    IFS='|' read -r key field dir <<< "$l"
    n=$(get $key) || continue; i=0
    while [ $i -lt ${n:-0} ]; do
      f=$(get $key.$i.$field)
      if [ "$(get $key.$i.Enabled)" = true ] && [ ! -e "$OC/$dir/$f" ]; then
        report="${report}Turned on but missing: $dir/$f"$'\n'; fixes+=("$key.$i.Enabled")
      fi
      i=$((i+1))
    done
  done
  on=" "; n=$(get Kernel.Add); i=0
  while [ $i -lt ${n:-0} ]; do
    [ "$(get Kernel.Add.$i.Enabled)" = true ] && on="$on$(get Kernel.Add.$i.BundlePath) "
    i=$((i+1))
  done
  warn=""
  for k in $on; do for r in $(rivals "$k"); do
    [ "$r" != "$k" ] && case "$on" in *" $r "*) warn="${warn}Possible clash: $k and $r"$'\n';; esac
  done; done
  [ -f "$OC/OpenCore.efi" ] || warn="${warn}OpenCore.efi is missing."$'\n'
  junk_n=$(find "$(dirname "$OC")" \( -name '._*' -o -name .DS_Store \) -type f | wc -l | tr -d ' ')
  [ "$junk_n" != 0 ] && report="${report}Hidden clutter files: $junk_n"$'\n'
  [ -z "$report$warn" ] && { say_ "Scan finished. No problems found by these checks."; return; }
  [ -z "$report" ] && { say_ "Scan finished. Check these yourself:"$'\n'"$warn"; return; }
  yes_ "Scan result:"$'\n'"$report$warn"$'\n'"Fix what can be fixed? Missing entries are turned off and clutter is deleted. Clashes are left for you." || return
  if [ ${#fixes[@]} -gt 0 ]; then
    t=$(mktemp); cp "$CFG" "$t"
    for x in "${fixes[@]}"; do plutil -replace "$x" -bool NO "$t" || { say_ "Fix failed. Config unchanged."; rm -f "$t"; return; }; done
    save "$t" || { rm -f "$t"; return; }; rm -f "$t"
  fi
  find "$(dirname "$OC")" \( -name '._*' -o -name .DS_Store \) -type f -delete
  say_ "Fixed. Reboot from a USB first to test."
}

quirks() {
  sec=$(pick "Which quirks? Change these only if a guide tells you to." Booter Kernel UEFI); [ -z "$sec" ] && return
  list=()
  while IFS=: read -r k v; do
    s=OFF; [ "$v" = true ] && s=ON; list+=("[$s] $k")
  done < <(plutil -extract $sec.Quirks json -o - "$CFG" | grep -oE '"[A-Za-z0-9]+":(true|false)' | tr -d '"' | sort)
  [ ${#list[@]} -eq 0 ] && { say_ "No on/off quirks found."; return; }
  c=$(pick "Switch a quirk. A wrong one can stop booting." "${list[@]}"); [ -z "$c" ] && return
  k=${c#*] }; v=YES; case "$c" in "[ON]"*) v=NO;; esac
  yes_ "Set $sec quirk $k to $v?" && edit "$sec.Quirks.$k" -bool $v
}

options() {
  list=()
  for k in Misc.Boot.ShowPicker Misc.Boot.HideAuxiliary Misc.Boot.PollAppleHotKeys Misc.Debug.AppleDebug Misc.Debug.ApplePanic Misc.Debug.DisableWatchDog; do
    v=$(get $k); [ -z "$v" ] && continue
    s=OFF; [ "$v" = true ] && s=ON; list+=("[$s] $k")
  done
  c=$(pick "Switch a boot or debug option." "${list[@]}"); [ -z "$c" ] && return
  k=${c#*] }; v=YES; case "$c" in "[ON]"*) v=NO;; esac
  yes_ "Set $k to $v?" && edit "$k" -bool $v
}

# switch a driver or OpenCore tool entry on or off: toggle_list KEY FOLDER
toggle_list() {
  n=$(get $1); list=(); i=0
  while [ $i -lt ${n:-0} ]; do
    s=OFF; [ "$(get $1.$i.Enabled)" = true ] && s=ON
    list+=("$i: [$s] $(get $1.$i.Path)"); i=$((i+1))
  done
  [ ${#list[@]} -eq 0 ] && { say_ "No entries found."; return; }
  c=$(pick "Switch an entry. A wrong one can stop booting." "${list[@]}"); [ -z "$c" ] && return
  i=${c%%:*}; f=$(get $1.$i.Path); v=YES; [ "$(get $1.$i.Enabled)" = true ] && v=NO
  [ $v = YES ] && [ ! -e "$OC/$2/$f" ] && { say_ "$f is not in the $2 folder."; return; }
  yes_ "Set $f to $v?" && edit $1.$i.Enabled -bool $v
}
drivers() { toggle_list UEFI.Drivers Drivers; }
oc_tools() { toggle_list Misc.Tools Tools; }

remove_arg() {
  args=$(get "$G"); list=()
  set -f; for a in $args; do list+=("$a"); done; set +f
  [ ${#list[@]} -eq 0 ] && { say_ "No boot-args set."; return; }
  c=$(pick "Remove which boot-arg?" "${list[@]}"); [ -z "$c" ] && return
  yes_ "Remove $c?" && edit "$G" -string "$(echo "$args" | tr ' ' '\n' | grep -vxF -e "$c" | tr '\n' ' ' | sed 's/ *$//')"
}

zip_backup() {
  o="$HOME/Desktop/EFI-backup-$(date +%Y%m%d-%H%M%S).zip"
  ditto -c -k --keepParent "$(dirname "$OC")" "$o" && say_ "Saved to your Desktop. It contains your serials, so keep it private." || say_ "Could not create the zip."
}

undo() {
  last=""; for f in "$OC"/config-backup-*.plist; do [ -f "$f" ] && last=$f; done
  [ -z "$last" ] && { say_ "No backups yet."; return; }
  t=$(mktemp); cp "$last" "$t"; save "$t" && say_ "Restored $(basename "$last"). This undoes config changes only, not kext files."; rm -f "$t"
}

rescue_check() {
  out=""
  [ "$(diskutil info "$(df "$OC" | awk 'NR==2{print $1}')" | sed -n 's/^ *Device Location: *//p')" = External ] || out="The chosen drive is not external. Choose your rescue USB first."$'\n'
  [ -f "$(dirname "$OC")/BOOT/BOOTx64.efi" ] || out="${out}EFI/BOOT/BOOTx64.efi is missing."$'\n'
  [ -f "$OC/OpenCore.efi" ] || out="${out}OpenCore.efi is missing."$'\n'
  plutil -lint "$CFG" >/dev/null || out="${out}config.plist is damaged."$'\n'
  say_ "${out:-The main boot files are present. Only a test boot proves the USB works.}"
}

smbios() {
  say_ "Keep your current serials if iCloud already works. Choose the macserial file from an OpenCorePkg download (Utilities/macserial)."
  tool=$(osascript -e 'POSIX path of (choose file with prompt "Choose macserial")' 2>/dev/null) || return
  [ "$(basename "$tool")" = macserial ] && [ -x "$tool" ] || { say_ "That is not a runnable macserial file."; return; }
  model=$(pick "Mac model (use the one your guide gives for your hardware):" iMac19,1 iMac20,1 iMac20,2 iMacPro1,1 MacPro7,1 Macmini8,1 MacBookPro15,2 MacBookPro16,1 MacBookPro16,2 MacBookAir9,1); [ -z "$model" ] && return
  line=$("$tool" -m "$model" -g -n 1 | head -1)
  sn=$(echo "$line" | awk -F'|' '{gsub(/ /,"",$1); print $1}'); mlb=$(echo "$line" | awk -F'|' '{gsub(/ /,"",$2); print $2}')
  [ -n "$sn" ] && [ -n "$mlb" ] || { say_ "macserial gave no result."; return; }
  uuid=$(uuidgen)
  rom=$(ifconfig en0 | awk '/ether/{print $2}' | tr -d ':' | xxd -r -p | base64)
  [ -n "$rom" ] || { say_ "Could not read the network address for ROM."; return; }
  t=$(mktemp); cp "$CFG" "$t"; p=PlatformInfo.Generic
  plutil -replace $p.SystemProductName -string "$model" "$t" &&
  plutil -replace $p.SystemSerialNumber -string "$sn" "$t" &&
  plutil -replace $p.MLB -string "$mlb" "$t" &&
  plutil -replace $p.SystemUUID -string "$uuid" "$t" &&
  plutil -replace $p.ROM -data "$rom" "$t" || { say_ "Could not write the values."; rm -f "$t"; return; }
  save "$t" && say_ "Saved. Check the serial at checkcoverage.apple.com. If Apple shows it as a real, valid device, generate another. Then reset NVRAM."
  rm -f "$t"
}

hardware_check() {
  loaded=$(kmutil showloaded 2>/dev/null)
  out="CPU: $(sysctl -n machdep.cpu.brand_string)"$'\n'
  for k in Lilu VirtualSMC; do echo "$loaded" | grep -qi "$k" || out="$out$k is not loaded."$'\n'; done
  echo "$loaded" | grep -qiE 'AppleALC|SimpleHDA' || out="${out}No AppleALC or SimpleHDA loaded (audio may not work)."$'\n'
  echo "$loaded" | grep -qiE 'whatever|noot' || out="${out}No graphics helper kext loaded (some hardware does not need one)."$'\n'
  say_ "$out"
}

prune() {
  list=(); for f in "$OC"/config-backup-*.plist; do [ -f "$f" ] && list+=("$f"); done
  n=$((${#list[@]}-5)); [ $n -le 0 ] && { say_ "5 or fewer backups. Nothing removed."; return; }
  yes_ "Delete the $n oldest config backups and keep the newest 5?" || return
  for ((i=0;i<n;i++)); do rm -f "${list[$i]}"; done
  say_ "Removed $n."
}

bootargs() {
  new=$(ui input "Edit boot-args (startup options):" "$(get "$G")"); [ -n "$new" ] || return
  edit "$G" -string "$new"
}

health() {
  out=""; plutil -lint "$CFG" >/dev/null || out="config.plist is damaged."$'\n'
  n=$(get Kernel.Add); i=0
  while [ $i -lt $n ]; do
    k=$(get Kernel.Add.$i.BundlePath)
    [ "$(get Kernel.Add.$i.Enabled)" = true ] && [ ! -e "$OC/Kexts/$k" ] && out="$out Missing kext: $k"$'\n'
    i=$((i+1))
  done
  [ -f "$OC/OpenCore.efi" ] || out="$out OpenCore.efi is missing."$'\n'
  say_ "${out:-No missing files found. This does not guarantee it will boot.}"
}

to_internal() {
  src="$(dirname "$OC")"
  [ "$(diskutil info "$(df "$OC" | awk 'NR==2{print $1}')" | sed -n 's/^ *Device Location: *//p')" = External ] || { say_ "First choose your USB as the drive."; return; }
  list=(); for p in $(diskutil list internal | awk '$2=="EFI"{print $NF}'); do [ -n "$(mnt $p)" ] && list+=("$p"); done
  [ ${#list[@]} -eq 0 ] && { say_ "No mounted internal EFI."; return; }
  d=$(pick "Internal EFI to copy to:" "${list[@]}"); [ -z "$d" ] && return
  dst="$(mnt $d)/EFI"
  yes_ "Replace OC and BOOT on $d with the USB copy? Only do this if the USB boots reliably. The old EFI is saved to your Desktop." || return
  if [ -d "$dst" ]; then cp -R "$dst" "$HOME/Desktop/EFI-internal-backup-$(date +%Y%m%d-%H%M%S)" || { say_ "Backup failed. Nothing changed."; return; }; fi
  mkdir -p "$dst"; ok=1
  for f in OC BOOT; do rm -rf "$dst/$f.new"; cp -R "$src/$f" "$dst/$f.new" || ok=0; done
  if [ $ok = 0 ]; then rm -rf "$dst/OC.new" "$dst/BOOT.new"; say_ "Not enough space or copy failed. Nothing replaced."; return; fi
  for f in OC BOOT; do rm -rf "$dst/$f" && mv "$dst/$f.new" "$dst/$f"; done
  say_ "Copied. Keep the USB as your rescue."
}

public_copy() {
  o="$HOME/Desktop/EFI-public-$(date +%H%M%S)"; mkdir -p "$o" && cp -R "$(dirname "$OC")" "$o/EFI" || return
  c="$o/EFI/OC/config.plist"
  # remove every other plist copy, which may hold serial numbers
  find "$o/EFI/OC" -maxdepth 1 -type f -iname '*.plist*' ! -name config.plist -delete
  find "$o/EFI" -type f -iname '*config*plist*' ! -path "$c" -delete
  for k in SystemSerialNumber MLB SystemUUID; do plutil -replace PlatformInfo.Generic.$k -string "" "$c"; done
  plutil -replace PlatformInfo.Generic.ROM -data AAAAAAAA "$c"
  for f in "$o"/EFI/OC/Kexts/*tlwm.kext/Contents/Info.plist; do
    [ -f "$f" ] && plutil -convert xml1 "$f" && sed -i '' -E '/<key>(ssid|password)<\/key>/{n;s#<string>.*</string>#<string></string>#;}' "$f"
  done
  left=""
  for k in SystemSerialNumber MLB SystemUUID; do
    v=$(plutil -extract PlatformInfo.Generic.$k raw -o - "$c") || left=1
    [ -n "$v" ] && left=1
  done
  [ "$(plutil -extract PlatformInfo.Generic.ROM raw -o - "$c")" = AAAAAAAA ] || left=1
  [ -n "$left" ] && { rm -rf "$o"; say_ "Could not blank the serials. Public copy deleted."; return; }
  say_ "Saved to your Desktop with serials and itlwm Wi-Fi entries blanked. Check it yourself before sharing."
}

report() {
  f="$HOME/Desktop/hack-report.txt"
  { sw_vers; nvram boot-args; kmutil showloaded 2>/dev/null | grep -v com.apple; system_profiler SPDisplaysDataType SPAudioDataType SPBluetoothDataType; } > "$f" 2>&1
  view "$f"
}

update_kext() {
  src=$(osascript -e 'POSIX path of (choose file with prompt "Choose the NEW version of a .kext" of type {"kext"})' 2>/dev/null) || return
  src=${src%/}; name=$(basename "$src")
  [ -d "$OC/Kexts/$name" ] || { say_ "$name is not installed. Use Add a kext."; return; }
  yes_ "Replace $name? The old one is saved to your Desktop." || return
  mv_to="$HOME/Desktop/$name.old-$(date +%H%M%S)"
  cp -R "$OC/Kexts/$name" "$mv_to" || { say_ "Backup failed."; return; }
  if cp -R "$src" "$OC/Kexts/$name.new"; then rm -rf "$OC/Kexts/$name"; mv "$OC/Kexts/$name.new" "$OC/Kexts/$name"; say_ "Updated $name."
  else rm -rf "$OC/Kexts/$name.new"; say_ "Copy failed. Old kext kept."; fi
}

versions() {
  out=""; for k in "$OC"/Kexts/*.kext; do
    v=$(plutil -extract CFBundleShortVersionString raw -o - "$k/Contents/Info.plist" 2>/dev/null)
    out="$out$(basename "$k" .kext)  ${v:-?}"$'\n'
  done; say_ "$out"
}

acpi() {
  n=$(get ACPI.Add); list=(); i=0
  while [ $i -lt $n ]; do
    s=OFF; [ "$(get ACPI.Add.$i.Enabled)" = true ] && s=ON
    list+=("$i: [$s] $(get ACPI.Add.$i.Path)"); i=$((i+1))
  done
  c=$(pick "Switch an ACPI file. A wrong one can stop booting." "${list[@]}"); [ -z "$c" ] && return
  i=${c%%:*}; v=YES; [ "$(get ACPI.Add.$i.Enabled)" = true ] && v=NO
  yes_ "Change $(get ACPI.Add.$i.Path)?" && edit ACPI.Add.$i.Enabled -bool $v
}

boot_menu() {
  c=$(pick "OpenCore boot menu:" "Show menu" "Hide menu" "Wait 5 seconds" "Wait 15 seconds" "Wait until I choose")
  case "$c" in
    Show*) edit Misc.Boot.ShowPicker -bool YES;;
    Hide*) yes_ "Hide the menu? Picking another drive gets harder." && edit Misc.Boot.ShowPicker -bool NO;;
    *5*) edit Misc.Boot.Timeout -integer 5;;
    *15*) edit Misc.Boot.Timeout -integer 15;;
    *until*) edit Misc.Boot.Timeout -integer 0;;
  esac
}

downloads() {
  c=$(pick "Open an official download page:" acidanthera/OpenCorePkg acidanthera/Lilu acidanthera/VirtualSMC acidanthera/AppleALC acidanthera/WhateverGreen b00t0x/WhateverXe b00t0x/WhateverXe-Graphics laobamac/SimpleHDA OpenIntelWireless/itlwm OpenIntelWireless/HeliPort OpenIntelWireless/IntelBluetoothFirmware retropineaple/ForbiddenItlwm corpnewt/ProperTree)
  [ -n "$c" ] && open "https://github.com/$c/releases"
}

full_backup() {
  o="$HOME/Desktop/EFI-full-backup-$(date +%Y%m%d-%H%M%S)"
  cp -R "$(dirname "$OC")" "$o" && say_ "Saved to your Desktop. It contains your serials, so keep it private."
}

unmount_efi() {
  dev=$(df "$OC" | awk 'NR==2{print $1}')
  diskutil unmount "$dev" >/dev/null && rm -f "$S" && say_ "EFI unmounted." || say_ "Could not unmount. Close Finder windows and retry."
}

compare() {
  list=(); for f in "$OC"/config-backup-*.plist; do [ -f "$f" ] && list+=("$(basename "$f")"); done
  [ ${#list[@]} -eq 0 ] && { say_ "No backups yet."; return; }
  b=$(pick "Compare current config with:" "${list[@]}"); [ -z "$b" ] && return
  f="${TMPDIR:-/tmp}/efi-diff.txt"; diff -u "$OC/$b" "$CFG" > "$f" && say_ "No differences." || view "$f"
}

unused() {
  used=""; n=$(get Kernel.Add); i=0
  while [ $i -lt $n ]; do p=$(get Kernel.Add.$i.BundlePath); used="$used|${p%%/*}|"; i=$((i+1)); done
  list=""; for k in "$OC"/Kexts/*.kext; do b=$(basename "$k"); case "$used" in *"|$b|"*) ;; *) list="$list$b"$'\n';; esac; done
  [ -z "$list" ] && { say_ "No unused kexts."; return; }
  yes_ "Move these unlisted kexts to your Desktop?"$'\n'"$list" || return
  o="$HOME/Desktop/unused-kexts-$(date +%H%M%S)"; mkdir -p "$o" || return
  printf '%s' "$list" | while read -r b; do cp -R "$OC/Kexts/$b" "$o/" && rm -rf "$OC/Kexts/$b"; done
  say_ "Moved."
}

junk() {
  yes_ "Delete hidden macOS clutter (._ files and .DS_Store) from this EFI?" || return
  find "$(dirname "$OC")" \( -name '._*' -o -name .DS_Store \) -type f -delete && say_ "Cleaned."
}

disks() { f="${TMPDIR:-/tmp}/disks.txt"; diskutil list > "$f"; view "$f"; }

eject() {
  d=$(df "$OC" | awk 'NR==2{print $1}')
  [ "$(diskutil info "$d" | sed -n 's/^ *Device Location: *//p')" = External ] || { say_ "The chosen drive is not a USB."; return; }
  diskutil eject "$(echo "$d" | sed 's/s[0-9]*$//')" >/dev/null && rm -f "$S" && say_ "Safe to unplug." || say_ "Could not eject. Close open files and retry."
}

restart() { yes_ "Restart now? Save your work first." && osascript -e 'tell application "System Events" to restart'; }

show_() { f="${TMPDIR:-/tmp}/efi-$1.txt"; cat > "$f"; view "$f"; }
panics() { { ls -t /Library/Logs/DiagnosticReports/*.panic 2>/dev/null | head -3 | while read -r p; do echo "== $p"; head -60 "$p"; done; } | { t=$(cat); echo "${t:-No saved panic reports found.}"; } | show_ panics; }
gpu() { { system_profiler SPDisplaysDataType; echo "Loaded graphics kexts:"; kmutil showloaded 2>/dev/null | grep -iE 'whatever|noot|IntelTGL|IntelICL'; } | show_ gpu; }
codec() { { ioreg -l -w0 | grep -E '"IOHDACodec(VendorID|RevisionID)"' | sort -u; system_profiler SPAudioDataType; } | show_ audio; }

explain_args() {
  out=""; set -f
  for a in $(get "$G"); do
    case "$a" in
      -v) d="Shows text while starting, useful for finding problems.";;
      keepsyms=1) d="Makes crash reports readable.";;
      debug=*) d="Debug behaviour, often keeps the crash screen visible.";;
      alcid=*) d="Audio layout number for AppleALC.";;
      shdaid=*) d="Audio layout number for SimpleHDA.";;
      -liludbgall) d="Extra logging from Lilu plugins.";;
      -igfxdvmt) d="Intel laptop graphics memory fix.";;
      npci=*) d="PCI setting used on some desktop boards.";;
      agdpmod=*) d="Fixes a black screen on some AMD cards.";;
      -wegnoegpu) d="Turns off the extra graphics card.";;
      -igfxvesa|-radvesa|nv_disable=1) d="Runs graphics without acceleration, for troubleshooting.";;
      amfi_get_out_of_my_way=*) d="Turns off a macOS security check. Lowers security.";;
      *) d="Not in this app's list. Look it up before changing it.";;
    esac
    out="$out$a"$'\n'"   $d"$'\n'
  done; set +f
  say_ "${out:-You have no boot-args set.}"
}

checkup() {
  loaded=$(kmutil showloaded 2>/dev/null); out="CHECK UP"$'\n\n'
  for k in Lilu VirtualSMC; do
    if echo "$loaded" | grep -qi "$k"; then out="${out}OK    $k is running."$'\n'; else out="${out}LOOK  $k is not running."$'\n'; fi
  done
  if system_profiler SPDisplaysDataType | grep -qi metal; then out="${out}OK    Graphics acceleration is reported."$'\n'; else out="${out}LOOK  No graphics acceleration reported."$'\n'; fi
  if system_profiler SPAudioDataType | grep -qi output; then out="${out}OK    A sound output was found."$'\n'; else out="${out}LOOK  No sound output found. Try another audio layout."$'\n'; fi
  if networksetup -listallhardwareports | grep -q 'en0'; then out="${out}OK    A network adapter was found."$'\n'; else out="${out}LOOK  No network adapter found."$'\n'; fi
  free=$(df -g / | awk 'NR==2{print $4}')
  if [ "${free:-0}" -ge 20 ]; then out="${out}OK    ${free} GB free."$'\n'; else out="${out}LOOK  Only ${free} GB free."$'\n'; fi
  say_ "$out"$'\n'"These are quick checks, not a guarantee."
}

explain_crash() {
  p=$(ls -t /Library/Logs/DiagnosticReports/*.panic 2>/dev/null | head -1)
  [ -z "$p" ] && { say_ "No saved kernel panic found."; return; }
  k=$(grep -oiE '(Lilu|VirtualSMC|WhateverGreen|WhateverXe|AppleALC|itlwm|AirportItlwm|IntelMausi|NootedRed|NootedGreen|RealtekCardReader|RealtekRTL[0-9]+|VoodooPS2|VoodooI2C|USBToolBox|IOBluetoothFamily|AppleIntel[A-Za-z]+|AMDRadeon[A-Za-z0-9]+)' "$p" | sort -u | head -8)
  say_ "Newest crash: $(basename "$p")"$'\n\n'"Drivers named in it (a clue, not proof of the cause):"$'\n'"${k:-none I recognise}"
}

case "$1" in
  checkup|explain_crash) "$1"; exit;;
esac
case "$1" in
  linux) exec /bin/bash "$(dirname "$0")/linux.sh";;
  panics) panics; exit;;
  gpu) gpu; exit;;
  codec) codec; exit;;
  disks) disks; exit;;
  restart) restart; exit;;
  downloads) downloads; exit;;
  drive) open_drive; echo "$CFG" > "$S"; say_ "Drive selected."; exit;;
  guide) view "$(dirname "$0")/GUIDE.txt"; exit;;
  report) report; exit;;
esac
CFG=$(cat "$S" 2>/dev/null); [ -f "$CFG" ] || { say_ "Use Choose my drive first."; exit; }
OC=$(dirname "$CFG")
case "$1" in
  folder) open "$OC";;
  *) "$1";;
esac
