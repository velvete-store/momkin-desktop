# Voice Changer (desktop-only built-in tool)

Adopted prototype from `agents_reports/voice_test` + `momkin-motion-test/scripts/r29_voice_disguise.py`
(OC 1.1.341 P1.2). This is a **desktop-only** built-in tool: the web app has no
bridge command for it (browsers cannot reach the Tauri bridge).

## Files

- `voice_disguise.py` - CLI entry used by the desktop `voice_disguise` Tauri command.
- `samples/original_44k.wav` - prototype input (10.8 s Arabic speech).
- `samples/audio_praat_{deeper,lighter,distinct}.wav` - prototype outputs.
- `samples/r29_voice_disguise.json`, `samples/r29_whisper.json`, `samples/r29_rvc_probe.json` -
  measured prototype evidence (Praat stats + Whisper transcript + RVC probe stop note).
- `presets.json` - the three measured presets.

## Presets

| preset | formant ratio | pitch (semitones) | measured centroid delta (prototype) |
|---|---:|---:|---:|
| `deeper` | 0.92 | -1.8 | -232.16 Hz |
| `lighter` | 1.07 | +1.5 | +12.99 Hz |
| `distinct` | 0.89 | -2.6 | -241.70 Hz |

## Desktop integration

- Rust command `voice_disguise(workspace, input, output, preset)` in
  `src-tauri/src/voice.rs` resolves both paths inside the chosen workspace
  folder (absolute paths / traversal refused), runs the embedded Python script
  with the system `python` and `ffmpeg`, and returns the measured JSON stats.
- Catalogue entry `voice-changer` (built-in): listed in the desktop surface and
  marked present without an install step.
- Capability `allow-voice-disguise` is granted only to the Momkin web origin.
- The web UI section appears in the desktop surface (`DesktopComposerSurface`)
  and calls the scoped `voice_disguise` bridge command.

## Dependencies

- Python 3 with `parselmouth` and `numpy` (prototype ran with parselmouth 0.4.7,
  numpy 2.5.5).
- `ffmpeg` on PATH (for the 80 Hz highpass).

If either dependency is missing the command returns an honest error; nothing is
faked.

## RVC note

The prototype's RVC probe (`samples/r29_rvc_probe.json`) stopped cleanly: no
authorized lightweight RVC generator under the 600 MB constraint. This voice
changer is the Praat pitch/formant prototype, not RVC.
