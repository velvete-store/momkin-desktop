# Momkin Desktop 1.1.323 - Windows Beta (unsigned)

This is the labelled Windows beta of the Momkin desktop app. It is the same Momkin
app you use on the web, in a native window, plus one local workspace folder the
app may read and write inside the folder you choose.

## Honest beta label

- **Unsigned.** There is no code-signing certificate yet. Windows SmartScreen will
  show "Windows protected your PC" and the publisher will show as Unknown.
- **No auto-update.** A new release means downloading and installing again.
- **Windows x64 only.** macOS and Linux builds are not available yet.

## Install on Windows

1. Download `Momkin-Desktop-1.1.323-beta-windows-x64-setup.exe`.
2. Check its SHA-256 against the checksum file attached to this release (or the
   checksum shown on https://momkin.ly/desktop).
3. Run the installer. When SmartScreen appears, click **More info**, then
   **Run anyway**. This is expected for an unsigned beta.
4. Open Momkin, choose **Sign in**, approve the code in your browser, and the app
   opens signed in.

## What is in the beta

- The real Momkin workspaces, account and credits, signed in through your browser.
- Local workspace folder: choose one folder; the app creates `momkin-workspace/`
  inside it and reads/writes only inside it.
- Native preview of text and image files in the side pane (preview stays on your
  computer and is not sent to the model).
- Permission asks above the composer for outside reads/writes, commands and tool
  installs: allow once, allow for this session, or deny.
- Reader-owned device skills saved on this device (built-in skills are automatic
  and never invocable as commands).
- Payments open in your system browser and return through a `momkin://` link.

## What it needs

- Windows 10 or Windows 11, 64-bit.
- Microsoft Edge WebView2 Runtime (included in Windows 11 and current Windows 10).
- An internet connection: the app loads the live Momkin app and AI turns run on
  your account.

## What changes when we sign

A code-signing certificate removes the "Unknown publisher" label and the
SmartScreen "Windows protected your PC" warning, so the installer opens without
the More info -> Run anyway step. Automatic updates are a separate piece of work
(updater signing key and a release manifest) and are not built yet. Nothing here
pretends either one exists today.
