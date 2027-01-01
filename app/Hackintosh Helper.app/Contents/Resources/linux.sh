#!/bin/bash
# Run Linux apps inside a virtual machine (Lima for commands, UTM for desktops).
PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"
say_() { osascript -e 'on run a' -e 'display dialog (item 1 of a) buttons {"OK"} default button 1 with title "Hackintosh Helper"' -e 'end run' "$1" >/dev/null; }
c=$(osascript -e 'set r to choose from list {"Open a Linux terminal", "Stop the Linux machine", "Get UTM (Linux desktop apps)"} with prompt "Linux apps" with title "Hackintosh Helper"' -e 'if r is false then return ""' -e 'return item 1 of r')
[ -z "$c" ] && exit 0
case "$c" in
  Get*) open "https://mac.getutm.app"; exit;;
esac
command -v limactl >/dev/null || { say_ "Lima is not installed. Install Homebrew from brew.sh, then run: brew install lima"; open "https://lima-vm.io/docs/installation/"; exit; }
[ "$(sysctl -n kern.hv_support)" = 1 ] || { say_ "Virtualization is not available. Turn on VT-x (or SVM) in your BIOS."; exit; }
case "$c" in
  Stop*) if limactl stop default; then say_ "Linux machine stopped."; else say_ "Could not stop it. It may not be running."; fi;;
  Open*)
    f="${TMPDIR:-/tmp}/hh-linux.command"
    printf '#!/bin/bash\nexport PATH="$PATH:/usr/local/bin:/opt/homebrew/bin"\necho "The first start downloads Linux and can take a while."\nlimactl start default && limactl shell default\n' > "$f"
    chmod +x "$f"; open "$f";;
esac
