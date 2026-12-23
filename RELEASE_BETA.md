# Momkin Desktop 1.1.324 - Beta (unsigned)

This is the labelled Beta of the Momkin desktop app for Windows, macOS and
Linux. It is the same Momkin app you use on the web, in a native window, plus
one local workspace folder the app may read and write inside the folder you
choose. Same account, same credits, same workspaces.

## Honest beta label

- **Unsigned.** There is no code-signing certificate yet on any platform.
- **No auto-update.** A new beta release means downloading and installing again.
- **Beta software.** Early builds; keep your own copy of anything important.

## Install

### Windows (x64)
Download `Momkin-Desktop-1.1.324-beta-windows-x64-setup.exe` (or the `.msi`).
When Windows SmartScreen says "Windows protected your PC" with Publisher: Unknown,
click **More info**, then **Run anyway**. That is expected for an unsigned beta.

### macOS (universal: Apple silicon and Intel)
Download `Momkin-Desktop-1.1.324-beta-macos-universal.dmg`, open it, and drag
Momkin to Applications. The first launch is blocked because the app is unsigned:
right-click (or Control-click) Momkin and choose **Open**, then confirm **Open**;
on newer macOS you may instead allow it in System Settings -> Privacy & Security -> Open Anyway.

### Linux (x86_64)
Download `Momkin-Desktop-1.1.324-beta-linux-x86_64.AppImage` and run
`chmod +x` on it before launching, or install the `Momkin-Desktop-1.1.324-beta-linux-amd64.deb`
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

## What changes when we sign

A code-signing certificate removes the unknown-publisher warnings on Windows and
macOS, so the installer opens without the extra steps above. Automatic updates
are separate work (updater signing key and a release manifest) and are not built
yet. Nothing here pretends either one exists today.
