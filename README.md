# Hackintosh Helper

A small Mac app for looking after your OpenCore EFI: kexts, ACPI, boot-args, audio layout, backups and crash logs.

> **Beta:** newest tools are not yet tested. Try it on a USB drive first and keep a second, working rescue USB.

**[Download the app (.dmg)](Hackintosh-Helper.dmg)** · [Website](https://goomaot.github.io/Hackintosh-helper/)

## Features

| Area | What you can do |
| --- | --- |
| Drive | Mount and choose an EFI, open its folder, unmount, eject a USB, list disks |
| Kexts & ACPI | Switch on or off, add or update kexts, see versions, move unused kexts out |
| Settings | Graphics boot options, audio layout, boot-args, boot menu, boot options, quirks, remove boot-args, drivers, OpenCore tools |
| Actions | 56 changes to Finder, Dock, screenshots, sleep and services |
| Extras | Task monitor with live graphs and End task, SMBIOS maker, undo, rescue USB check, hardware check |
| Preview | Config changes are shown before saving |
| Safety | Scan and fix, Check for missing files, back up, restore, compare, clean macOS clutter, trim old backups, zip backup |
| Diagnostics | Crash logs, graphics status, audio chip |
| Share & help | Copy USB EFI to internal drive, make a public copy, system report, official downloads, mount guide, restart |
| More tools | 400 read-only checks, a self-test, plus a combined report for hardware, storage, power, security and your config |

## Requirements

- macOS 12 or later
- An OpenCore setup (`EFI/OC/config.plist`)
- An administrator password, to mount the EFI partition

## Install

1. Download and open the `.dmg`.
2. Drag **Hackintosh Helper** to Applications.
3. Open it. If macOS blocks it, go to **System Settings → Privacy & Security** and choose **Open Anyway**.

## First use

1. Click **Choose drive** and pick your USB's EFI.
2. Click **Back up EFI**.
3. Change one thing at a time, then reboot and test.

## Safety and privacy

- Changes made to `config.plist` through the settings buttons save a timestamped backup next to it first.
- Adding, updating or removing kext files can't be undone with **Restore config**, so use **Back up EFI** first.
- **Public copy** blanks serial numbers and itlwm Wi-Fi entries. Check the result yourself before sharing it.
- A wrong kext or option can stop macOS from booting. Use at your own risk.

## Linux apps

**Linux apps** opens a Linux terminal in a virtual machine using [Lima](https://lima-vm.io) (`brew install lima`). For desktop apps it links to [UTM](https://mac.getutm.app). Virtualization must be on in your BIOS.

## Open source

Source code is in `app/`; build with `./build.sh`. See [CONTRIBUTING](CONTRIBUTING.md). Released under the [MIT License](LICENSE).

## Signing

`sign.sh` signs and notarizes the app on a Mac. It needs a paid Apple Developer account. The `.dmg` here is not signed.
