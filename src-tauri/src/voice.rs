//! OC_11341 P1.2 - desktop-only built-in Voice Changer.
//!
//! Wraps the adopted prototype `tools/voice-changer/voice_disguise.py`
//! (Praat "Change speaker" pitch + formant shift, 80 Hz highpass, -1.5 dBFS
//! peak normalisation). The script is embedded in the binary; both paths are
//! resolved INSIDE the reader's chosen workspace folder (absolute paths,
//! traversal and escaping symlinks refused). On web there is no bridge
//! command at all, so this feature is desktop-only by construction.

use std::fs;
use std::path::{Component, Path, PathBuf};
use std::process::Command;

use serde_json::{json, Value};

const SCRIPT: &str = include_str!("../../tools/voice-changer/voice_disguise.py");
const PRESETS: [&str; 3] = ["deeper", "lighter", "distinct"];

fn resolve_inside(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let trimmed = rel.trim();
    if trimmed.is_empty() {
        return Err("empty path".into());
    }
    if trimmed.contains('\\') {
        return Err("path traversal is not allowed".into());
    }
    let candidate = Path::new(trimmed);
    if candidate.is_absolute() {
        return Err("absolute paths are not allowed".into());
    }
    for component in candidate.components() {
        match component {
            Component::Normal(_) | Component::CurDir => {}
            _ => return Err("path traversal is not allowed".into()),
        }
    }
    let root_canon = root
        .canonicalize()
        .map_err(|e| format!("workspace root unreadable: {e}"))?;
    let joined = root_canon.join(candidate);
    let resolved = if joined.exists() {
        joined.canonicalize().map_err(|e| format!("unreadable: {e}"))?
    } else {
        let parent = joined.parent().ok_or("no parent directory")?;
        let parent_canon = parent
            .canonicalize()
            .map_err(|e| format!("parent unreadable: {e}"))?;
        let name = joined.file_name().ok_or("no file name")?;
        parent_canon.join(name)
    };
    if !resolved.starts_with(&root_canon) {
        return Err("that path is outside the workspace folder".into());
    }
    Ok(resolved)
}

fn script_path() -> Result<PathBuf, String> {
    let dir = std::env::temp_dir().join("momkin-desktop");
    fs::create_dir_all(&dir).map_err(|e| format!("could not prepare tool cache: {e}"))?;
    let path = dir.join("voice_disguise.py");
    fs::write(&path, SCRIPT).map_err(|e| format!("could not stage voice tool: {e}"))?;
    Ok(path)
}

fn run_python(args: &[String]) -> Result<std::process::Output, std::io::Error> {
    match Command::new("python").args(args).output() {
        Ok(out) => Ok(out),
        Err(first) => Command::new("py").arg("-3").args(args).output().map_err(|_| first),
    }
}

/// Run the voice changer on a workspace-relative WAV -> workspace-relative WAV.
pub fn run(root: &Path, input_rel: &str, output_rel: &str, preset: &str) -> Result<Value, String> {
    let preset = preset.trim().to_lowercase();
    if !PRESETS.contains(&preset.as_str()) {
        return Err(format!(
            "unknown preset '{preset}'; choose one of {}",
            PRESETS.join(", ")
        ));
    }
    if input_rel.trim().is_empty() || output_rel.trim().is_empty() {
        return Err("an input and an output WAV path are required".into());
    }
    let input = resolve_inside(root, input_rel)?;
    if !input.is_file() {
        return Err(format!("input WAV not found in the workspace: {input_rel}"));
    }
    let output = resolve_inside(root, output_rel)?;
    if let Some(parent) = output.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("could not create output folder: {e}"))?;
    }
    let script = script_path()?;
    let args = vec![
        script.to_string_lossy().to_string(),
        "--input".into(),
        input.to_string_lossy().to_string(),
        "--output".into(),
        output.to_string_lossy().to_string(),
        "--preset".into(),
        preset.clone(),
    ];
    let out = run_python(&args).map_err(|e| {
        format!("Python 3 was not found (the voice changer needs python with parselmouth + numpy): {e}")
    })?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).to_string();
    if !out.status.success() {
        let detail = if !stdout.trim().is_empty() { stdout } else { stderr };
        return Err(format!("voice changer failed: {}", detail.trim().chars().take(600).collect::<String>()));
    }
    if !output.is_file() {
        return Err("voice changer finished without writing the output WAV".into());
    }
    let parsed: Value = serde_json::from_str(stdout.trim().lines().last().unwrap_or("{}"))
        .unwrap_or_else(|_| json!({"ok": true}));
    let bytes = fs::metadata(&output).map(|m| m.len()).unwrap_or(0);
    Ok(json!({
        "ok": true,
        "built_in": true,
        "desktop_only": true,
        "preset": preset,
        "input": input_rel,
        "output": output_rel,
        "output_bytes": bytes,
        "result": parsed,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_ws(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "momkin_voice_test_{}_{}",
            tag,
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("assets")).unwrap();
        dir
    }

    fn deps_ready() -> bool {
        let py = run_python(&["-c".into(), "import parselmouth, numpy".into()])
            .map(|o| o.status.success())
            .unwrap_or(false);
        let ff = Command::new("ffmpeg").arg("-version").output().map(|o| o.status.success()).unwrap_or(false);
        py && ff
    }

    #[test]
    fn refuses_traversal_absolute_and_unknown_preset() {
        let ws = temp_ws("guard");
        let err = run(&ws, "../outside.wav", "assets/out.wav", "deeper").unwrap_err();
        assert!(err.contains("traversal"), "{err}");
        let absolute = if cfg!(windows) { "C:/Windows/win.ini" } else { "/etc/passwd" };
        let err = run(&ws, absolute, "assets/out.wav", "deeper").unwrap_err();
        assert!(err.contains("absolute"), "{err}");
        let err = run(&ws, "assets/missing.wav", "assets/out.wav", "deeper").unwrap_err();
        assert!(err.contains("not found"), "{err}");
        fs::write(ws.join("assets/in.wav"), b"not audio").unwrap();
        let err = run(&ws, "assets/in.wav", "assets/out.wav", "robot").unwrap_err();
        assert!(err.contains("unknown preset"), "{err}");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn transforms_the_prototype_sample_when_dependencies_exist() {
        if !deps_ready() {
            eprintln!("skip transform test: Python parselmouth+numpy and ffmpeg are required on this runner");
            return;
        }
        let manifest = Path::new(env!("CARGO_MANIFEST_DIR"));
        let sample = manifest.join("../tools/voice-changer/samples/original_44k.wav");
        let ws = temp_ws("transform");
        fs::copy(&sample, ws.join("assets/voice.wav")).unwrap();
        let value = match run(&ws, "assets/voice.wav", "assets/voice_deeper.wav", "deeper") {
            Ok(value) => value,
            Err(err) if err.contains("Python 3 was not found") => {
                eprintln!("skip transform test: {err}");
                let _ = fs::remove_dir_all(&ws);
                return;
            }
            Err(err) => panic!("voice transform failed: {err}"),
        };
        assert_eq!(value["ok"], true);
        assert_eq!(value["preset"], "deeper");
        assert_eq!(value["desktop_only"], true);
        assert!(ws.join("assets/voice_deeper.wav").is_file());
        let bytes = fs::metadata(ws.join("assets/voice_deeper.wav")).unwrap().len();
        assert!(bytes > 100_000, "output too small: {bytes}");
        let delta = value["result"]["centroid_delta_hz"].as_f64().unwrap_or(0.0);
        assert!(delta < -100.0, "expected a deeper centroid, got {delta}");
        let _ = fs::remove_dir_all(&ws);
    }
}
