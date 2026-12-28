#!/usr/bin/env python3
"""Momkin desktop voice changer (DESKTOP-ONLY built-in tool).

Adopted prototype from agents_reports/voice_test + momkin-motion-test/scripts/
r29_voice_disguise.py (OC 1.1.341 P1.2). Applies a Praat "Change speaker"
transform (pitch + formant shift), an 80 Hz highpass and -1.5 dBFS peak
normalisation to a mono/stereo WAV, and prints one JSON object on stdout.

Presets (measured prototype values):
  deeper   formant 0.92, pitch -1.8 semitones
  lighter  formant 1.07, pitch +1.5 semitones
  distinct formant 0.89, pitch -2.6 semitones

Requires: Python 3 with parselmouth + numpy, and ffmpeg on PATH.
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import parselmouth
from parselmouth import SoundFileFormat

PRESETS = {
    "deeper": {"formant_ratio": 0.92, "pitch_st": -1.8},
    "lighter": {"formant_ratio": 1.07, "pitch_st": 1.5},
    "distinct": {"formant_ratio": 0.89, "pitch_st": -2.6},
}


def spectral_centroid(x: np.ndarray, sr: int) -> float:
    x = np.ravel(x)
    freqs = np.fft.rfftfreq(len(x), 1.0 / sr)
    mag = np.abs(np.fft.rfft(x - np.mean(x)))
    return float(np.sum(freqs * mag) / np.sum(mag))


def stats(path: str) -> dict:
    snd = parselmouth.Sound(path)
    a = np.ravel(snd.as_array())
    return {
        "peak": float(np.max(np.abs(a))),
        "rms": float(np.sqrt(np.mean(a ** 2))),
        "centroid_hz": spectral_centroid(a, int(snd.sampling_frequency)),
        "duration_s": float(snd.duration),
        "samples": int(snd.n_samples),
    }


def transform(src: str, dst: str, preset_name: str) -> dict:
    if preset_name not in PRESETS:
        raise SystemExit(f"unknown preset {preset_name!r}; use one of {sorted(PRESETS)}")
    cfg = PRESETS[preset_name]
    t0 = time.time()
    src_stats = stats(src)
    snd = parselmouth.Sound(src)
    pitch_factor = 2.0 ** (cfg["pitch_st"] / 12.0)
    out = parselmouth.praat.call(
        snd, "Change speaker...", 75, 600, cfg["formant_ratio"], pitch_factor, 1.0, 1.0
    )
    tmp_dir = tempfile.mkdtemp(prefix="momkin_voice_")
    tmp_wav = os.path.join(tmp_dir, "raw.wav")
    hp_wav = os.path.join(tmp_dir, "hp.wav")
    try:
        out.save(tmp_wav, SoundFileFormat.WAV)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", tmp_wav, "-af", "highpass=f=80", hp_wav],
            check=True,
        )
        snd2 = parselmouth.Sound(hp_wav)
        arr = np.ravel(snd2.as_array()).copy()
        peak = float(np.max(np.abs(arr)))
        target = 10.0 ** (-1.5 / 20.0)
        scale = target / peak if peak > 0 else 1.0
        arr *= scale
        out_snd = parselmouth.Sound(arr, sampling_frequency=snd2.sampling_frequency)
        Path(dst).parent.mkdir(parents=True, exist_ok=True)
        out_snd.save(dst, SoundFileFormat.WAV)
    finally:
        for f in (tmp_wav, hp_wav):
            try:
                os.remove(f)
            except OSError:
                pass
        try:
            os.rmdir(tmp_dir)
        except OSError:
            pass
    st = stats(dst)
    return {
        "ok": True,
        "preset": preset_name,
        "formant_ratio": cfg["formant_ratio"],
        "pitch_semitones": cfg["pitch_st"],
        "pitch_factor": pitch_factor,
        "wall_s": round(time.time() - t0, 3),
        "scale_used": scale,
        "source": src_stats,
        "stats": st,
        "centroid_delta_hz": st["centroid_hz"] - src_stats["centroid_hz"],
        "output": dst,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True)
    ap.add_argument("--output", required=True)
    ap.add_argument("--preset", default="deeper", choices=sorted(PRESETS))
    args = ap.parse_args()
    try:
        result = transform(args.input, args.output, args.preset)
    except subprocess.CalledProcessError as exc:
        print(json.dumps({"ok": False, "error": f"ffmpeg failed: {exc}"}))
        return 1
    except Exception as exc:  # noqa: BLE001
        print(json.dumps({"ok": False, "error": f"{type(exc).__name__}: {exc}"}))
        return 1
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
