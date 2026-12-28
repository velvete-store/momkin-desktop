# Momkin Desktop 1.1.341 - Beta (unsigned installer, signed updates)

This is the labelled Beta of the Momkin desktop app for Windows, macOS and
Linux. It is the same Momkin app you use on the web, in a native window, plus
one local workspace folder the app may read and write inside the folder you
choose. Same account, same credits, same workspaces.

## Honest beta label

- **Unsigned installer.** There is no operating-system code-signing certificate
  yet on any platform. SmartScreen / Gatekeeper will warn on first install.
- **Signed automatic updates are built in.** A new beta version is offered as
  a calm notice in the app; nothing downloads, installs or restarts until you
  press "Install update", and you can choose "Later". The update package is
  verified with Momkin's own minisign updater keypair (free; no paid
  certificate needed).
- **Beta software.** Early builds; keep your own copy of anything important.

## Update channel decision

One channel: **beta**. Every published `desktop-v*` release is built from the
same source tree, the rolling manifest `latest.json` is hosted on the
`desktop-updater` GitHub release, and the stable-vs-beta split stays unbuilt
until a signed installer is paid for. No forced restarts, no background
installs.

## Install

### Windows (x64)
Download `Momkin-Desktop-1.1.341-beta-windows-x64-setup.exe` (or the `.msi`).
When Windows SmartScreen says "Windows protected your PC" with Publisher: Unknown,
click **More info**, then **Run anyway**. That is expected for an unsigned beta.
After that, signed updates arrive in the app as a calm prompt.

### macOS (universal: Apple silicon and Intel)
Download `Momkin-Desktop-1.1.341-beta-macos-universal.dmg`, open it, and drag
Momkin to Applications. The first launch is blocked because the app is unsigned:
right-click (or Control-click) Momkin and choose **Open**, then confirm **Open**;
on newer macOS you may instead allow it in System Settings -> Privacy & Security -> Open Anyway.

### Linux (x86_64)
Download `Momkin-Desktop-1.1.341-beta-linux-x86_64.AppImage` and run
`chmod +x` on it before launching, or install the `Momkin-Desktop-1.1.341-beta-linux-amd64.deb`
with your package manager. Both are unsigned beta builds.

## What is in the beta

- The real Momkin workspaces, account and credits, signed in through your browser.
- A calm permanent BETA badge in the app chrome.
- Local workspace folder: choose one folder; the app creates `momkin-workspace/`
  inside it and reads/writes only inside it.
- Native preview of text and image files in the side pane (preview stays on your
  computer and is not sent to the model).
- Permission asks above the composer for outside reads/writes, commands and tool
  installs: allow once, allow for this session, or deny.
- Reader-owned device skills saved on this device (built-in skills are automatic
  and never invocable as commands).
- Payments open in your system browser and return through a `momkin://` link.
- Signed automatic updates: check on launch, install only on your click, "Later"
  hides the notice for the session.
- Desktop-only built-in Voice Changer: transform a WAV inside your workspace
  folder (deeper, lighter, distinct); nothing is uploaded and the web app has no
  access to this command.

## What remains paid

Operating-system code signing is a separate paid certificate and is NOT built:
Windows Authenticode removes the SmartScreen warning; Apple Developer
membership + notarisation removes the Gatekeeper warning. The update signature
(minisign) is free and already in use.
