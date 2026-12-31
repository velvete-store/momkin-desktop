//! Momkin desktop shell (Tauri 2) — OC_11281 P2.
//!
//! What this is: the real Momkin web app inside a native window, plus the ONE
//! thing a browser cannot give the reader — a LOCAL WORKSPACE FOLDER the app
//! may read and write, confined by construction.
//!
//! What it deliberately does NOT do yet (stated, not faked): operating-system
//! code signing (Authenticode / Apple notarisation is paid). Signed auto-update
//! via our own free minisign keypair is built in (OC_11328 P2).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod memory;
mod permissions;
mod voice;

use memory::{
    EntityInput, GraphStats, MemoryGraph, ObservationInput, RelationInput,
};
use permissions::{
    AuthOutcome, LogEntry, Mode, PermissionSnapshot, PermissionStore,
};
use std::fs;
use std::io::Write;
use std::path::{Component, Path, PathBuf};
use std::process::Command as ProcessCommand;
use std::sync::{Mutex, OnceLock};

use base64::Engine as _;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_updater::UpdaterExt;

/// The web app this shell loads. The window is only a frame around it.
/// The folder the shell creates INSIDE the folder the reader picks. Creating a
/// named folder (never scattering files into someone's existing directory) is
/// what makes the choice reversible with one delete.
const WORKSPACE_DIR_NAME: &str = "momkin-workspace";
const MAX_READ_BYTES: u64 = 1_048_576; // 1 MiB: text the UI can show, never a blob

/// The chosen workspace root, in memory. The durable copy lives in the app
/// config dir (`workspace.json`); this is only the live handle.
struct Workspace(Mutex<Option<PathBuf>>);

/// OC 1.1.303 P1.1 - the live device-code flow. The desktop polls with its own
/// device_code (never shown to the web page), and the tokens it receives are
/// written to the OS keychain; the webview only ever sees the profile.
#[derive(Default)]
struct DeviceFlow(Mutex<Option<String>>);

const KEYCHAIN_SERVICE: &str = "ly.momkin.desktop";
const KEYCHAIN_ACCOUNT: &str = "session";

fn api_base() -> String {
    std::env::var("MOMKIN_API_BASE")
        .unwrap_or_else(|_| "https://api.momkin.ly/v1".to_string())
        .trim_end_matches('/')
        .to_string()
}

fn web_base() -> String {
    std::env::var("MOMKIN_WEB_BASE")
        .unwrap_or_else(|_| "https://momkin.ly".to_string())
        .trim_end_matches('/')
        .to_string()
}

fn keychain_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT).map_err(|e| e.to_string())
}

fn read_keychain() -> Option<Value> {
    let entry = keychain_entry().ok()?;
    let raw = entry.get_password().ok()?;
    serde_json::from_str(&raw).ok()
}

#[derive(Serialize, Clone, Debug)]
struct PreviewPayload {
    kind: String,
    ext: String,
    bytes: u64,
    content: Option<String>,
    data_url: Option<String>,
    mime: Option<String>,
}

fn preview_payload(root: &Path, rel: &str) -> Result<PreviewPayload, String> {
    let path = resolve_inside(root, rel)?;
    let meta = fs::metadata(&path).map_err(|e| format!("unreadable: {e}"))?;
    if !meta.is_file() {
        return Err("that is a folder".into());
    }
    if meta.len() > MAX_READ_BYTES {
        return Err("file is larger than 1 MiB".into());
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    let mime = match ext.as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "webp" => Some("image/webp"),
        "bmp" => Some("image/bmp"),
        "ico" => Some("image/x-icon"),
        _ => None,
    };
    if let Some(mime) = mime {
        let bytes = fs::read(&path).map_err(|e| format!("unreadable: {e}"))?;
        let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
        return Ok(PreviewPayload {
            kind: "image".into(),
            ext,
            bytes: meta.len(),
            content: None,
            data_url: Some(format!("data:{mime};base64,{encoded}")),
            mime: Some(mime.to_string()),
        });
    }
    let text = fs::read_to_string(&path).map_err(|e| format!("not a text file: {e}"))?;
    Ok(PreviewPayload {
        kind: "text".into(),
        ext,
        bytes: meta.len(),
        content: Some(text),
        data_url: None,
        mime: Some("text/plain".into()),
    })
}

#[derive(Serialize, Clone)]
struct Entry {
    name: String,
    path: String,
    is_dir: bool,
    size: u64,
}

#[derive(Serialize, Clone)]
struct WorkspaceStatus {
    root: Option<String>,
    initialized: bool,
    entries: Vec<Entry>,
    missing: Vec<String>,
}

// ── the protocol: paths stay inside the root, by construction ───────────────

/// Resolve a reader-supplied relative path against the workspace root.
///
/// Refused: absolute paths, any `..` segment, prefixes and root components.
/// Then the RESOLVED path (symlinks followed for an existing file, or for the
/// parent of a new one) must still start with the canonical root. That second
/// check is what stops a symlink planted inside the folder from walking out.
fn resolve_inside(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let trimmed = rel.trim();
    if trimmed.is_empty() {
        return Err("empty path".into());
    }
    // OC_11324 - refuse backslashes on every platform (not only Windows), so
    // "..\\outside" and "C:\\Windows\\win.ini" are never treated as a plain
    // filename on Unix and the boundary behaves the same on all three OSes.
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

fn rel_path(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('\\', "/")
}

/// The mandatory, tidy structure. Created once; never re-created over work.
fn ensure_structure(root: &Path) -> Result<(), String> {
    for dir in ["projects", "assets", "exports", "notes", ".momkin"] {
        fs::create_dir_all(root.join(dir)).map_err(|e| format!("could not create {dir}: {e}"))?;
    }
    let readme = root.join("README.md");
    if !readme.exists() {
        let body = "# Momkin workspace\n\n\
This folder is the one place on this computer the Momkin desktop app may read\n\
and write. Nothing outside it is touched.\n\n\
- `projects/`  one folder per project the app builds\n\
- `assets/`    images, audio and other files the app stores for you\n\
- `exports/`   finished files you asked for\n\
- `notes/`     what the assistant wrote down for you\n\
- `.momkin/`   the app's own marker and settings (do not edit)\n";
        fs::write(&readme, body).map_err(|e| format!("could not write README: {e}"))?;
    }
    let marker = root.join(".momkin").join("workspace.json");
    if !marker.exists() {
        let marker_body = format!(
            "{{\n  \"app\": \"Momkin\",\n  \"protocol\": 1,\n  \"created_at\": \"{}\"\n}}\n",
            now_iso()
        );
        fs::write(&marker, marker_body).map_err(|e| format!("could not write marker: {e}"))?;
    }
    Ok(())
}

fn now_iso() -> String {
    // Seconds since the epoch is enough for a marker; the UI shows local dates.
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{now}")
}

fn list_entries(root: &Path, rel: &str) -> Result<Vec<Entry>, String> {
    // rel_path compares against the CANONICAL root: the OS temp dir is often a
    // short 8.3 path and a canonicalize() elsewhere would break strip_prefix.
    let root = root
        .canonicalize()
        .map_err(|e| format!("workspace root unreadable: {e}"))?;
    let dir = if rel.trim().is_empty() {
        root.clone()
    } else {
        resolve_inside(&root, rel)?
    };
    let mut out = Vec::new();
    let read = fs::read_dir(&dir).map_err(|e| format!("could not list: {e}"))?;
    for item in read.flatten() {
        let path = item.path();
        let meta = match item.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        out.push(Entry {
            name: item.file_name().to_string_lossy().to_string(),
            path: rel_path(&root, &path),
            is_dir: meta.is_dir(),
            size: meta.len(),
        });
    }
    out.sort_by(|a, b| (b.is_dir, a.name.to_lowercase()).cmp(&(a.is_dir, b.name.to_lowercase())));
    Ok(out)
}

fn status_for(root: Option<PathBuf>) -> WorkspaceStatus {
    let Some(root) = root else {
        return WorkspaceStatus {
            root: None,
            initialized: false,
            entries: vec![],
            missing: vec![],
        };
    };
    let missing = ["projects", "assets", "exports", "notes", ".momkin"]
        .iter()
        .filter(|d| !root.join(d).is_dir())
        .map(|d| d.to_string())
        .collect::<Vec<_>>();
    WorkspaceStatus {
        root: Some(root.to_string_lossy().to_string()),
        initialized: missing.is_empty(),
        entries: list_entries(&root, "").unwrap_or_default(),
        missing,
    }
}

// ── config (the chosen root survives a restart) ─────────────────────────────

fn config_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("workspace.json"))
}

fn load_saved_root(app: &AppHandle) -> Option<PathBuf> {
    let path = config_path(app)?;
    let raw = fs::read_to_string(path).ok()?;
    let value: serde_json::Value = serde_json::from_str(&raw).ok()?;
    let root = value.get("root")?.as_str()?;
    let candidate = PathBuf::from(root);
    if candidate.is_dir() {
        Some(candidate)
    } else {
        None
    }
}

fn save_root(app: &AppHandle, root: &Path) -> Result<(), String> {
    let path = config_path(app).ok_or("no config directory")?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let body = format!(
        "{{\n  \"root\": {}\n}}\n",
        serde_json::to_string(&root.to_string_lossy()).map_err(|e| e.to_string())?
    );
    let mut file = fs::File::create(path).map_err(|e| e.to_string())?;
    file.write_all(body.as_bytes()).map_err(|e| e.to_string())
}

// ── commands ────────────────────────────────────────────────────────────────

#[tauri::command]
async fn auth_device_start(flow: State<'_, DeviceFlow>) -> Result<Value, String> {
    let url = format!("{}/auth/device/start", api_base());
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .post(&url)
        .header("Accept", "application/json")
        .json(&json!({}))
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;
    let status = resp.status();
    let body: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if !status.is_success() {
        let code = body
            .get("error_code")
            .and_then(Value::as_str)
            .unwrap_or("ERR_DEVICE_UNAVAILABLE");
        return Err(code.to_string());
    }
    let device_code = body
        .get("device_code")
        .and_then(Value::as_str)
        .ok_or("ERR_DEVICE_UNAVAILABLE")?
        .to_string();
    if let Ok(mut guard) = flow.0.lock() {
        *guard = Some(device_code);
    }
    Ok(json!({
        "user_code": body.get("user_code").cloned().unwrap_or(Value::Null),
        "verification_uri": body.get("verification_uri").cloned().unwrap_or(Value::Null),
        "verification_uri_complete": body.get("verification_uri_complete").cloned().unwrap_or(Value::Null),
        "expires_in": body.get("expires_in").cloned().unwrap_or(json!(600)),
        "interval": body.get("interval").cloned().unwrap_or(json!(5)),
    }))
}

#[tauri::command]
async fn auth_device_poll(flow: State<'_, DeviceFlow>) -> Result<Value, String> {
    let device_code = {
        let guard = flow.0.lock().map_err(|_| "flow lock poisoned".to_string())?;
        guard.clone().ok_or("ERR_DEVICE_EXPIRED")?
    };
    let url = format!("{}/auth/device/token", api_base());
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .post(&url)
        .header("Accept", "application/json")
        .json(&json!({ "device_code": device_code }))
        .send()
        .await
        .map_err(|e| format!("network: {e}"))?;
    let status = resp.status();
    let body: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if status.is_success() {
        if body.get("status").and_then(Value::as_str) == Some("approved") {
            let user = body.get("user").cloned().unwrap_or(Value::Null);
            let session = json!({
                "access_token": body.get("access_token").cloned().unwrap_or(Value::Null),
                "refresh_token": body.get("refresh_token").cloned().unwrap_or(Value::Null),
                "user": user,
            });
            let entry = keychain_entry()?;
            entry
                .set_password(&session.to_string())
                .map_err(|e| format!("keychain: {e}"))?;
            if let Ok(mut guard) = flow.0.lock() {
                *guard = None;
            }
            return Ok(json!({ "status": "approved", "user": user }));
        }
        return Ok(json!({
            "status": "pending",
            "expires_in": body.get("expires_in").cloned().unwrap_or(json!(0)),
        }));
    }
    let code = body
        .get("error_code")
        .and_then(Value::as_str)
        .unwrap_or("ERR_DEVICE_UNAVAILABLE")
        .to_string();
    if matches!(
        code.as_str(),
        "ERR_DEVICE_EXPIRED" | "ERR_DEVICE_USED" | "ERR_DEVICE_DENIED"
    ) {
        if let Ok(mut guard) = flow.0.lock() {
            *guard = None;
        }
    }
    Ok(json!({ "status": "error", "error_code": code }))
}

#[tauri::command]
fn auth_session() -> Option<Value> {
    let session = read_keychain()?;
    let token = session.get("access_token").and_then(Value::as_str)?;
    if token.is_empty() {
        return None;
    }
    Some(session.get("user").cloned().unwrap_or(Value::Null))
}

#[tauri::command]
fn auth_sign_out(flow: State<DeviceFlow>) -> Result<(), String> {
    if let Ok(entry) = keychain_entry() {
        let _ = entry.delete_credential();
    }
    if let Ok(mut guard) = flow.0.lock() {
        *guard = None;
    }
    Ok(())
}

/// Extract the rotated refresh token from the response Set-Cookie headers.
/// The server writes `momkin_refresh=<token>; HttpOnly; ...`; the native
/// shell keeps it in the OS keychain and never hands it to the web page.
fn rotated_refresh_from_set_cookies(cookies: &[String]) -> Option<String> {
    for raw in cookies {
        let first = raw.split(';').next().unwrap_or("").trim();
        let Some((name, value)) = first.split_once('=') else {
            continue;
        };
        if name.trim() == "momkin_refresh" {
            let value = value.trim();
            if !value.is_empty() {
                return Some(value.to_string());
            }
        }
    }
    None
}

/// OC_11308 P0.1 - the real web app is the product surface. The keychain holds
/// the long-lived refresh credential; this command trades it (server-side body
/// refresh, the documented legacy native-client path) for a fresh short-lived
/// access token and returns ONLY that token to the Momkin web origin. The
/// refresh token never crosses the bridge.
#[tauri::command]
async fn desktop_session_refresh() -> Result<Value, String> {
    let mut session = read_keychain().ok_or_else(|| "ERR_NO_SESSION".to_string())?;
    let refresh = session
        .get("refresh_token")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "ERR_NO_SESSION".to_string())?
        .to_string();
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .post(format!("{}/auth/refresh", api_base()))
        .header("Accept", "application/json")
        .json(&json!({ "refresh_token": refresh }))
        .send()
        .await
        .map_err(|_| "ERR_SESSION_REFRESH_UNAVAILABLE".to_string())?;
    let status = resp.status();
    // OC_11308 live-proof find: `/auth/refresh` no longer echoes the rotated
    // refresh token in the JSON body (body field is intentionally empty); the
    // new credential is written to the httpOnly `momkin_refresh` cookie. Read
    // the rotated value from Set-Cookie and store it in the OS keychain, or the
    // next refresh after the server grace window would replay the orphaned old
    // token, get 401, and sign the reader out.
    let set_cookies: Vec<String> = resp
        .headers()
        .get_all(reqwest::header::SET_COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .map(str::to_string)
        .collect();
    let body: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if status.is_success() {
        let access = body
            .get("access_token")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .ok_or_else(|| "ERR_SESSION_REFRESH_UNAVAILABLE".to_string())?;
        session["access_token"] = json!(access);
        let rotated = body
            .get("refresh_token")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
            .or_else(|| rotated_refresh_from_set_cookies(&set_cookies));
        if let Some(rotated) = rotated {
            session["refresh_token"] = json!(rotated);
        }
        let entry = keychain_entry()?;
        entry
            .set_password(&session.to_string())
            .map_err(|e| format!("keychain: {e}"))?;
        return Ok(json!({
            "access_token": access,
            "expires_in": body.get("expires_in").cloned().unwrap_or(Value::Null),
        }));
    }
    if status.as_u16() == 401 || status.as_u16() == 403 {
        if let Ok(entry) = keychain_entry() {
            let _ = entry.delete_credential();
        }
        return Err("ERR_SESSION_EXPIRED".to_string());
    }
    Err("ERR_SESSION_REFRESH_UNAVAILABLE".to_string())
}

/// Explicit sign-out from the real app: best-effort server revoke with the
/// keychain refresh credential, then delete the OS keychain entry.
#[tauri::command]
async fn desktop_sign_out(flow: State<'_, DeviceFlow>) -> Result<(), String> {
    if let Some(session) = read_keychain() {
        let access = session
            .get("access_token")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let refresh = session
            .get("refresh_token")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        if !access.is_empty() {
            if let Ok(client) = reqwest::Client::builder()
                .timeout(std::time::Duration::from_secs(8))
                .build()
            {
                let _ = client
                    .post(format!("{}/auth/logout", api_base()))
                    .header("Authorization", format!("Bearer {access}"))
                    .json(&json!({ "refresh_token": refresh }))
                    .send()
                    .await;
            }
        }
    }
    if let Ok(entry) = keychain_entry() {
        let _ = entry.delete_credential();
    }
    if let Ok(mut guard) = flow.0.lock() {
        *guard = None;
    }
    Ok(())
}

// ── OC_11308 P2: native desktop memory graph ───────────────────────────────
// Owner scope is the signed-in account id stored in the OS keychain. A reader
// switching accounts on the same machine lands on a different file; no web
// page argument can name another owner. The account mirror uses the same
// owner-scoped `/v1/profile/memories` API the web app uses.

fn memory_owner() -> Result<String, String> {
    let session = read_keychain().ok_or_else(|| "ERR_NO_SESSION".to_string())?;
    session
        .get("user")
        .and_then(|user| user.get("id"))
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .ok_or_else(|| "ERR_NO_SESSION".to_string())
}

fn memory_store(app: &AppHandle) -> Result<(String, PathBuf), String> {
    let owner = memory_owner()?;
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app data dir: {e}"))?;
    let path = memory::owner_path(&base, &owner)?;
    Ok((owner, path))
}

fn load_memory(app: &AppHandle) -> Result<(MemoryGraph, PathBuf), String> {
    let (owner, path) = memory_store(app)?;
    let graph = memory::load_graph(&path, &owner)?;
    Ok((graph, path))
}

fn save_memory(path: &Path, graph: &MemoryGraph) -> Result<(), String> {
    memory::save_graph(path, graph)
}

async fn account_request(
    method: reqwest::Method,
    path: &str,
    body: Option<Value>,
) -> Result<(u16, Value), String> {
    let mut session = read_keychain().ok_or_else(|| "ERR_NO_SESSION".to_string())?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(25))
        .build()
        .map_err(|e| e.to_string())?;
    let url = format!("{}{}", api_base(), path);
    for attempt in 0..2 {
        let access = session
            .get("access_token")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let mut req = client
            .request(method.clone(), &url)
            .header("Accept", "application/json")
            .header("Authorization", format!("Bearer {access}"));
        if let Some(payload) = body.clone() {
            req = req.json(&payload);
        }
        let resp = req
            .send()
            .await
            .map_err(|_| "ERR_MEMORY_SYNC_UNAVAILABLE".to_string())?;
        let status = resp.status();
        let json: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        if status.as_u16() == 401 && attempt == 0 {
            // Rotate through the same keychain refresh the app boot uses.
            let fresh = desktop_session_refresh().await?;
            if let Some(token) = fresh.get("access_token").and_then(Value::as_str) {
                session["access_token"] = json!(token);
                continue;
            }
        }
        return Ok((status.as_u16(), json));
    }
    Err("ERR_MEMORY_SYNC_UNAVAILABLE".to_string())
}

fn account_mirror_entity(fact: &Value) -> Option<memory::MemoryEntity> {
    let id = fact.get("id").and_then(Value::as_str)?.to_string();
    let category = fact
        .get("category")
        .or_else(|| fact.get("kind"))
        .and_then(Value::as_str)
        .unwrap_or("identity")
        .to_string();
    let subject = fact
        .get("subject")
        .and_then(Value::as_str)
        .unwrap_or("User")
        .to_string();
    let predicate = fact
        .get("predicate")
        .and_then(Value::as_str)
        .unwrap_or("about")
        .to_string();
    let value = fact
        .get("value")
        .or_else(|| fact.get("content"))
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let confidence = fact.get("confidence").and_then(Value::as_f64);
    let provenance = fact
        .get("provenance")
        .and_then(Value::as_str)
        .unwrap_or("user_stated")
        .to_string();
    let updated_at = fact
        .get("updated_at")
        .or_else(|| fact.get("created_at"))
        .and_then(Value::as_str)
        .map(str::to_string);
    let observations = vec![
        format!("{subject} {predicate}: {value}"),
        format!(
            "category={category} confidence={} provenance={provenance} updated_at={}",
            confidence.unwrap_or(0.95),
            updated_at.clone().unwrap_or_default()
        ),
    ];
    Some(memory::MemoryEntity {
        name: format!("account:{id}"),
        entity_type: "account_fact".into(),
        observations,
        account_id: Some(id),
        category: Some(category),
        subject: Some(subject),
        predicate: Some(predicate),
        value: Some(value),
        confidence,
        provenance: Some(provenance),
        updated_at,
    })
}

#[tauri::command]
fn memory_status(app: AppHandle) -> Result<GraphStats, String> {
    let (graph, _) = load_memory(&app)?;
    Ok(graph.stats())
}

#[tauri::command]
fn memory_protocol() -> String {
    memory::MEMORY_PROTOCOL.to_string()
}

#[tauri::command]
fn memory_read_graph(app: AppHandle) -> Result<MemoryGraph, String> {
    let (graph, _) = load_memory(&app)?;
    Ok(graph)
}

#[tauri::command]
fn memory_create_entities(
    app: AppHandle,
    entities: Vec<EntityInput>,
) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let (created, skipped) = graph.create_entities(entities)?;
    save_memory(&path, &graph)?;
    Ok(json!({ "created": created, "skipped": skipped }))
}

#[tauri::command]
fn memory_add_observations(
    app: AppHandle,
    observations: Vec<ObservationInput>,
) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let added = graph.add_observations(observations)?;
    save_memory(&path, &graph)?;
    Ok(json!({
        "added": added.into_iter().map(|(entity, contents)| json!({
            "entityName": entity, "contents": contents,
        })).collect::<Vec<_>>()
    }))
}

#[tauri::command]
fn memory_create_relations(
    app: AppHandle,
    relations: Vec<RelationInput>,
) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let (created, skipped) = graph.create_relations(relations)?;
    save_memory(&path, &graph)?;
    Ok(json!({ "created": created, "skipped": skipped }))
}

#[tauri::command]
fn memory_search_nodes(
    app: AppHandle,
    query: String,
    limit: Option<usize>,
) -> Result<MemoryGraph, String> {
    let (graph, _) = load_memory(&app)?;
    graph.search(&query, limit)
}

#[tauri::command]
fn memory_open_nodes(app: AppHandle, names: Vec<String>) -> Result<MemoryGraph, String> {
    let (graph, _) = load_memory(&app)?;
    Ok(graph.open_nodes(names))
}

#[tauri::command]
fn memory_delete_observations(
    app: AppHandle,
    deletions: Vec<ObservationInput>,
) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let (removed, missing, _) = graph.delete_observations(deletions);
    save_memory(&path, &graph)?;
    Ok(json!({ "removed": removed, "missing_entities": missing }))
}

#[tauri::command]
fn memory_delete_relations(app: AppHandle, relations: Vec<RelationInput>) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let removed = graph.delete_relations(relations);
    save_memory(&path, &graph)?;
    Ok(json!({ "removed": removed }))
}

#[tauri::command]
async fn memory_delete_entities(app: AppHandle, names: Vec<String>) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let account_ids: Vec<String> = graph
        .entities
        .iter()
        .filter(|entity| names.contains(&entity.name))
        .filter_map(|entity| entity.account_id.clone())
        .collect();
    // Account facts are deleted server-side first; a failed remote delete
    // leaves the mirror intact instead of silently diverging.
    for id in &account_ids {
        let (status, _) =
            account_request(reqwest::Method::DELETE, &format!("/profile/memories/{id}"), None).await?;
        if status != 200 && status != 204 && status != 404 {
            return Err("ERR_MEMORY_DELETE_FAILED".to_string());
        }
    }
    let (deleted, missing) = graph.delete_entities(names);
    save_memory(&path, &graph)?;
    Ok(json!({ "deleted": deleted, "missing": missing, "account_deleted": account_ids.len() }))
}

/// Pull the reader's ACTIVE typed account facts into the local graph as
/// `account_fact` mirror entities, keeping local-only entities. Owner scope is
/// enforced twice: keychain owner key on the file and the server bearer token.
#[tauri::command]
async fn memory_sync_account(app: AppHandle) -> Result<Value, String> {
    let (mut graph, path) = load_memory(&app)?;
    let (status, body) =
        account_request(reqwest::Method::GET, "/profile/memories", None).await?;
    if status != 200 {
        return Err(format!("ERR_MEMORY_SYNC_{status}"));
    }
    let facts = body
        .get("memories")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let mirrors: Vec<memory::MemoryEntity> =
        facts.iter().filter_map(account_mirror_entity).collect();
    let mirror_names: std::collections::HashSet<String> =
        mirrors.iter().map(|entity| entity.name.clone()).collect();
    graph.entities.retain(|entity| {
        entity.account_id.is_none() || mirror_names.contains(&entity.name)
    });
    // Replace mirror entities in place, adding new ones.
    for mirror in mirrors {
        if let Some(existing) = graph
            .entities
            .iter_mut()
            .find(|entity| entity.name == mirror.name)
        {
            *existing = mirror;
        } else {
            graph.entities.push(mirror);
        }
    }
    // Drop relations touching account mirrors (mirrors carry observations).
    let local_names: std::collections::HashSet<String> = graph
        .entities
        .iter()
        .filter(|entity| entity.account_id.is_none())
        .map(|entity| entity.name.clone())
        .collect();
    graph
        .relations
        .retain(|relation| local_names.contains(&relation.from) && local_names.contains(&relation.to));
    let pulled = graph.entities.iter().filter(|e| e.account_id.is_some()).count();
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    graph.synced_at = Some(stamp.to_string());
    save_memory(&path, &graph)?;
    Ok(json!({ "pulled": pulled, "stats": graph.stats() }))
}

#[tauri::command]
async fn memory_clear_all(app: AppHandle) -> Result<Value, String> {
    let (graph, path) = load_memory(&app)?;
    let account_names: Vec<String> = graph
        .entities
        .iter()
        .filter(|entity| entity.account_id.is_some())
        .map(|entity| entity.name.clone())
        .collect();
    for name in &account_names {
        if let Some(id) = graph
            .entities
            .iter()
            .find(|entity| &entity.name == name)
            .and_then(|entity| entity.account_id.clone())
        {
            let (status, _) =
                account_request(reqwest::Method::DELETE, &format!("/profile/memories/{id}"), None)
                    .await?;
            if status != 200 && status != 204 && status != 404 {
                return Err("ERR_MEMORY_DELETE_FAILED".to_string());
            }
        }
    }
    let (owner, _) = memory_store(&app)?;
    let empty = MemoryGraph::new(&owner);
    save_memory(&path, &empty)?;
    Ok(json!({ "cleared": true, "stats": empty.stats() }))
}

fn validate_external_url(url: &str) -> Result<String, String> {
    let trimmed = url.trim();
    // OC_11320 P1.2: parse strictly (never a prefix check) and allow only the
    // exact Momkin hosts over https. A prefix check admitted
    // `https://momkin.ly.evil.example`; on Windows the raw string through
    // `cmd /C start` also let shell metacharacters execute.
    //
    // OC_11322 P1 - Payment-Opens-In-The-Browser: the validated hosted payment
    // gateway hosts are the ONLY non-Momkin targets the shell will hand to the
    // system browser. The capability allowlist (capabilities/default.json)
    // still grants bridge commands to Momkin origins only - this is the URL
    // validation inside the opener, not a capability grant.
    const PAYMENT_HOSTS: [&str; 3] = ["mypay.ly", "api.mypay.ly", "sandbox.mypay.ly"];
    let parsed = tauri::Url::parse(trimmed).map_err(|_| "invalid url".to_string())?;
    if parsed.scheme() != "https" {
        return Err("only https pages can be opened".into());
    }
    let host = parsed.host_str().unwrap_or("");
    let base_host = tauri::Url::parse(&web_base())
        .ok()
        .and_then(|u| u.host_str().map(str::to_string));
    let is_momkin = matches!(host, "momkin.ly" | "www.momkin.ly")
        || base_host.as_deref() == Some(host);
    let is_payment = PAYMENT_HOSTS.contains(&host);
    if (!is_momkin && !is_payment)
        || parsed.port().is_some()
        || parsed.username() != ""
        || parsed.password().is_some()
    {
        return Err("only Momkin web pages and the payment gateway can be opened".into());
    }
    Ok(trimmed.to_string())
}

/// OC 1.1.355 P0 - The-Desktop-Is-An-App-Not-A-Browser.
///
/// The desktop webview only ever renders `/app` and its in-app routes. Any
/// same-origin public page (pricing, landing, legal, download, checkout...) or
/// external link is handed to the system browser instead and the navigation is
/// cancelled, so the app window stays on `/app`.
fn is_in_app_url(url: &tauri::Url) -> bool {
    let base = match tauri::Url::parse(&format!("{}/", web_base())) {
        Ok(value) => value,
        Err(_) => return false,
    };
    if url.scheme() != base.scheme() {
        return false;
    }
    if url.username() != "" || url.password().is_some() {
        return false;
    }
    if url.port_or_known_default() != base.port_or_known_default() {
        return false;
    }
    let host = url.host_str().unwrap_or("");
    let base_host = base.host_str().unwrap_or("");
    let momkin_default = matches!(base_host, "momkin.ly" | "www.momkin.ly");
    let host_ok = host == base_host || (momkin_default && matches!(host, "momkin.ly" | "www.momkin.ly"));
    if !host_ok {
        return false;
    }
    let path = url.path();
    path == "/app" || path.starts_with("/app/")
}

/// Pure decision used by the navigation callback and by unit tests.
/// `Allow` stays inside the app; `External` is handed to the system browser;
/// `Block` refuses non-web schemes (never opened inside the app either).
#[derive(Debug, PartialEq, Eq)]
enum NavigationDecision {
    Allow,
    External,
    Block,
}

fn navigation_decision(url: &tauri::Url) -> NavigationDecision {
    if is_in_app_url(url) {
        return NavigationDecision::Allow;
    }
    if matches!(url.scheme(), "https" | "http") && url.host_str().is_some() {
        return NavigationDecision::External;
    }
    NavigationDecision::Block
}

fn open_system_browser(trimmed: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        // No cmd.exe shell: hand the validated URL straight to the Windows URL
        // handler so query-string '&' can never become a command separator.
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let trimmed = validate_external_url(&url)?;
    let _ = app.emit(
        "external-open",
        json!({"url": trimmed, "source": "open_external_url"}),
    );
    open_system_browser(&trimmed)
}

#[tauri::command]
fn workspace_preview(
    state: State<Workspace>,
    rel: String,
) -> Result<PreviewPayload, String> {
    let root = state
        .0
        .lock()
        .map_err(|_| "workspace lock poisoned".to_string())?
        .clone()
        .ok_or("no workspace chosen yet")?;
    preview_payload(&root, &rel)
}

#[tauri::command]
fn workspace_status(state: State<Workspace>) -> WorkspaceStatus {
    let root = state.0.lock().ok().and_then(|guard| guard.clone());
    status_for(root)
}

#[tauri::command]
fn workspace_choose(app: AppHandle) {
    let handle = app.clone();
    app.dialog()
        .file()
        .set_title("Choose a folder for the Momkin workspace")
        .pick_folder(move |picked| {
            let Some(picked) = picked else {
                return;
            };
            let base = picked.as_path();
            match base {
                Some(base) => {
                    let root = base.join(WORKSPACE_DIR_NAME);
                    if let Err(message) = ensure_structure(&root) {
                        let _ = handle.emit("workspace-error", message);
                        return;
                    }
                    let _ = save_root(&handle, &root);
                    if let Ok(mut guard) = handle.state::<Workspace>().0.lock() {
                        *guard = Some(root.clone());
                    }
                    let _ = handle.emit("workspace-chosen", status_for(Some(root)));
                }
                None => {
                    let _ = handle.emit("workspace-error", "that folder is not readable".to_string());
                }
            }
        });
}

#[tauri::command]
fn workspace_set(app: AppHandle, path: String) -> Result<WorkspaceStatus, String> {
    // Used by the proof harness and by a reader who types a path: the SAME
    // structure and the same confinement as the picker.
    let base = PathBuf::from(path);
    if !base.is_dir() {
        return Err("that folder does not exist".into());
    }
    let root = base.join(WORKSPACE_DIR_NAME);
    ensure_structure(&root)?;
    save_root(&app, &root)?;
    if let Ok(mut guard) = app.state::<Workspace>().0.lock() {
        *guard = Some(root.clone());
    }
    Ok(status_for(Some(root)))
}

#[tauri::command]
fn workspace_list(
    state: State<Workspace>,
    perms: State<Mutex<PermissionStore>>,
    rel: Option<String>,
) -> Result<Vec<Entry>, String> {
    let root = state
        .0
        .lock()
        .map_err(|_| "workspace lock poisoned".to_string())?
        .clone()
        .ok_or("no workspace chosen yet")?;
    let target = rel.clone().unwrap_or_default();
    let outcome = list_entries(&root, &target);
    if let Ok(mut guard) = perms.lock() {
        guard.log(
            "list_inside_project",
            &target,
            if outcome.is_ok() { "ran_inside_project" } else { "failed" },
            "project mode: listing inside the chosen workspace folder",
        );
    }
    outcome
}

#[tauri::command]
fn workspace_read(
    state: State<Workspace>,
    perms: State<Mutex<PermissionStore>>,
    rel: String,
) -> Result<String, String> {
    let root = state
        .0
        .lock()
        .map_err(|_| "workspace lock poisoned".to_string())?
        .clone()
        .ok_or("no workspace chosen yet")?;
    let outcome = (|| {
        let path = resolve_inside(&root, &rel)?;
        let meta = fs::metadata(&path).map_err(|e| format!("unreadable: {e}"))?;
        if !meta.is_file() {
            return Err("that is a folder".into());
        }
        if meta.len() > MAX_READ_BYTES {
            return Err("file is larger than 1 MiB".into());
        }
        fs::read_to_string(&path).map_err(|e| format!("not a text file: {e}"))
    })();
    if let Ok(mut guard) = perms.lock() {
        guard.log(
            "read_inside_project",
            &rel,
            if outcome.is_ok() { "ran_inside_project" } else { "failed" },
            "project mode: read inside the chosen workspace folder",
        );
    }
    outcome
}

#[tauri::command]
fn workspace_write(
    state: State<Workspace>,
    perms: State<Mutex<PermissionStore>>,
    rel: String,
    contents: String,
) -> Result<String, String> {
    let root = state
        .0
        .lock()
        .map_err(|_| "workspace lock poisoned".to_string())?
        .clone()
        .ok_or("no workspace chosen yet")?;
    let outcome = (|| {
        let path = resolve_inside(&root, &rel)?;
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("could not create folder: {e}"))?;
        }
        let mut file = fs::File::create(&path).map_err(|e| format!("could not write: {e}"))?;
        file.write_all(contents.as_bytes())
            .map_err(|e| format!("could not write: {e}"))?;
        let canonical = root
            .canonicalize()
            .map_err(|e| format!("workspace root unreadable: {e}"))?;
        Ok(rel_path(&canonical, &path))
    })();
    if let Ok(mut guard) = perms.lock() {
        guard.log(
            "write_inside_project",
            &rel,
            if outcome.is_ok() { "ran_inside_project" } else { "failed" },
            "project mode: write inside the chosen workspace folder",
        );
    }
    outcome
}

#[tauri::command]
fn workspace_note(
    state: State<Workspace>,
    perms: State<Mutex<PermissionStore>>,
    title: String,
    body: String,
) -> Result<String, String> {
    let slug: String = title
        .to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .trim_matches('-')
        .chars()
        .take(48)
        .collect();
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let name = if slug.is_empty() {
        format!("note-{stamp}.md")
    } else {
        format!("{slug}-{stamp}.md")
    };
    workspace_write(
        state,
        perms,
        format!("notes/{name}"),
        format!("# {title}\n\n{body}\n"),
    )
}

// ── OC_11286 P2 — the pre-loaded catalogue + the two desktop modes ──────────

#[derive(Serialize, Deserialize, Clone, Debug)]
struct CatalogueTool {
    id: String,
    name: String,
    category: String,
    does: String,
    obtain: String,
    licence: String,
    risk_class: String,
    source_trust: String,
    #[serde(default)]
    probe: Option<String>,
    #[serde(default)]
    built_in: Option<bool>,
    #[serde(default)]
    keywords: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct CatalogueSkill {
    id: String,
    name: String,
    category: String,
    does: String,
    how: String,
    #[serde(default)]
    keywords: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct Catalogue {
    version: String,
    note: String,
    tools: Vec<CatalogueTool>,
    skills: Vec<CatalogueSkill>,
}

fn catalogue() -> &'static Catalogue {
    static CATALOGUE: OnceLock<Catalogue> = OnceLock::new();
    CATALOGUE.get_or_init(|| {
        serde_json::from_str(include_str!("../../tool-catalogue.json"))
            .expect("desktop/tool-catalogue.json must be valid data")
    })
}

/// The exact install command for THIS platform, selected from the catalogue's
/// obtain line. The permission prompt names this exact string, never a summary.
fn install_command(entry: &CatalogueTool) -> String {
    let preferred = if cfg!(target_os = "windows") {
        "Windows:"
    } else if cfg!(target_os = "macos") {
        "macOS:"
    } else {
        "Debian/Ubuntu:"
    };
    for part in entry.obtain.split('|').map(str::trim) {
        if part.starts_with(preferred) || part.starts_with("All platforms:") {
            return part
                .split_once(':')
                .map(|(_, rest)| rest.trim().to_string())
                .unwrap_or_else(|| part.to_string());
        }
    }
    entry
        .obtain
        .split_once(':')
        .map(|(_, rest)| rest.trim().to_string())
        .unwrap_or_else(|| entry.obtain.trim().to_string())
}

#[derive(Serialize, Clone, Debug)]
struct ActionResult {
    status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    permission: Option<permissions::PendingPermission>,
    #[serde(skip_serializing_if = "Option::is_none")]
    content: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    output: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    exit_code: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    data: Option<Value>,
}

impl ActionResult {
    fn pending(row: permissions::PendingPermission) -> Self {
        ActionResult {
            status: "pending".into(),
            permission: Some(row),
            content: None,
            path: None,
            output: None,
            exit_code: None,
            message: Some("Waiting for your explicit permission.".into()),
            data: None,
        }
    }
    fn refused(message: &str, data: Option<Value>) -> Self {
        ActionResult {
            status: "refused".into(),
            permission: None,
            content: None,
            path: None,
            output: None,
            exit_code: None,
            message: Some(message.into()),
            data,
        }
    }
    fn error(message: String) -> Self {
        ActionResult {
            status: "error".into(),
            permission: None,
            content: None,
            path: None,
            output: None,
            exit_code: None,
            message: Some(message),
            data: None,
        }
    }
    fn done() -> Self {
        ActionResult {
            status: "done".into(),
            permission: None,
            content: None,
            path: None,
            output: None,
            exit_code: None,
            message: None,
            data: None,
        }
    }
}

fn run_shell(command: &str, workspace_root: Option<&Path>) -> Result<(String, i32), String> {
    let (shell, flag) = if cfg!(target_os = "windows") {
        ("cmd", "/C")
    } else {
        ("sh", "-c")
    };
    let mut cmd = ProcessCommand::new(shell);
    cmd.arg(flag).arg(command);
    if let Some(root) = workspace_root {
        if root.is_dir() {
            cmd.current_dir(root);
        }
    }
    let output = cmd.output().map_err(|e| format!("could not run command: {e}"))?;
    let mut text = String::from_utf8_lossy(&output.stdout).to_string();
    let err = String::from_utf8_lossy(&output.stderr);
    if !err.trim().is_empty() {
        if !text.is_empty() && !text.ends_with('\n') {
            text.push('\n');
        }
        text.push_str(&err);
    }
    if text.chars().count() > 20_000 {
        text = text.chars().take(20_000).collect::<String>() + "\n...[truncated]";
    }
    let code = output.status.code().unwrap_or(-1);
    Ok((text, code))
}

fn probe_installed() -> Vec<Value> {
    let mut out = Vec::new();
    for tool in &catalogue().tools {
        if tool.built_in.unwrap_or(false) {
            out.push(json!({
                "id": tool.id,
                "name": tool.name,
                "category": tool.category,
                "found": true,
                "version": "built-in",
            }));
            continue;
        }
        let Some(program) = tool.probe.as_deref().filter(|p| !p.is_empty()) else {
            continue;
        };
        match ProcessCommand::new(program).arg("--version").output() {
            Ok(output) => {
                let mut text = String::from_utf8_lossy(&output.stdout).to_string();
                let err = String::from_utf8_lossy(&output.stderr).to_string();
                if text.trim().is_empty() {
                    text = err;
                }
                let line = text
                    .lines()
                    .map(str::trim)
                    .find(|line| !line.is_empty())
                    .unwrap_or("")
                    .chars()
                    .take(140)
                    .collect::<String>();
                out.push(json!({
                    "id": tool.id,
                    "name": tool.name,
                    "category": tool.category,
                    "found": true,
                    "version": line,
                }));
            }
            Err(_) => out.push(json!({
                "id": tool.id,
                "name": tool.name,
                "category": tool.category,
                "found": false,
                "version": Value::Null,
            })),
        }
    }
    out
}

// ── action functions (pure over filesystem + store; tests call these) ───────

fn action_read_external(perms: &Mutex<PermissionStore>, path: &str) -> ActionResult {
    let path = path.trim();
    if path.is_empty() {
        return ActionResult::error("A path is required.".into());
    }
    let key = format!("outside_read:{path}");
    let outcome = {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        store.authorize(
            &key,
            "read_outside",
            path,
            &format!("Read the file at {path} because it is outside your project folder."),
            None,
            None,
            true,
        )
    };
    if let AuthOutcome::Pending(row) = outcome {
        return ActionResult::pending(row);
    }
    let result = (|| -> Result<String, String> {
        let meta = fs::metadata(path).map_err(|e| format!("unreadable: {e}"))?;
        if !meta.is_file() {
            return Err("that path is not a file".into());
        }
        if meta.len() > MAX_READ_BYTES {
            return Err("file is larger than 1 MiB".into());
        }
        fs::read_to_string(path).map_err(|e| format!("not a text file: {e}"))
    })();
    let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
    match result {
        Ok(content) => {
            store.log(
                "read_outside",
                path,
                "ran_outside_project",
                "read was explicitly permitted",
            );
            let mut res = ActionResult::done();
            res.content = Some(content);
            res.path = Some(path.to_string());
            res
        }
        Err(message) => {
            store.log("read_outside", path, "failed", &message);
            ActionResult::error(message)
        }
    }
}

fn action_write_external(
    perms: &Mutex<PermissionStore>,
    path: &str,
    contents: &str,
) -> ActionResult {
    let path = path.trim();
    if path.is_empty() {
        return ActionResult::error("A path is required.".into());
    }
    let key = format!("outside_write:{path}");
    let outcome = {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        store.authorize(
            &key,
            "write_outside",
            path,
            &format!("Write to {path} because it is outside your project folder."),
            None,
            None,
            true,
        )
    };
    if let AuthOutcome::Pending(row) = outcome {
        return ActionResult::pending(row);
    }
    let result = (|| -> Result<(), String> {
        let p = Path::new(path);
        if let Some(parent) = p.parent() {
            if !parent.as_os_str().is_empty() {
                fs::create_dir_all(parent)
                    .map_err(|e| format!("could not create folder: {e}"))?;
            }
        }
        fs::write(p, contents.as_bytes()).map_err(|e| format!("could not write: {e}"))
    })();
    let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
    match result {
        Ok(()) => {
            store.log(
                "write_outside",
                path,
                "ran_outside_project",
                "write was explicitly permitted",
            );
            let mut res = ActionResult::done();
            res.path = Some(path.to_string());
            res
        }
        Err(message) => {
            store.log("write_outside", path, "failed", &message);
            ActionResult::error(message)
        }
    }
}

fn action_run_command(
    perms: &Mutex<PermissionStore>,
    workspace_root: Option<PathBuf>,
    command: &str,
) -> ActionResult {
    let command = command.trim();
    if command.is_empty() {
        return ActionResult::error("A command is required.".into());
    }
    let key = format!("exec:{command}");
    let outcome = {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        store.authorize(
            &key,
            "execute",
            command,
            &format!("Run this exact command: {command}"),
            None,
            Some("command"),
            true,
        )
    };
    if let AuthOutcome::Pending(row) = outcome {
        return ActionResult::pending(row);
    }
    match run_shell(command, workspace_root.as_deref()) {
        Ok((output, code)) => {
            let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
            store.log(
                "execute",
                command,
                if code == 0 { "ran_command" } else { "ran_command_with_error" },
                &format!("exit code {code}; nothing ran without this approval"),
            );
            let mut res = ActionResult::done();
            res.output = Some(output);
            res.exit_code = Some(code);
            res
        }
        Err(message) => {
            let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
            store.log("execute", command, "failed", &message);
            ActionResult::error(message)
        }
    }
}

fn action_install_tool(perms: &Mutex<PermissionStore>, tool_id: &str) -> ActionResult {
    let Some(tool) = catalogue().tools.iter().find(|t| t.id == tool_id) else {
        return ActionResult::error(format!("Unknown tool in the catalogue: {tool_id}"));
    };
    if tool.built_in.unwrap_or(false) {
        let mut res = ActionResult::done();
        res.message = Some(format!(
            "{} is built in to the desktop app. Nothing to install.",
            tool.name
        ));
        return res;
    }
    let command = install_command(tool);
    let key = format!("install:{tool_id}");
    // Installs are ALWAYS per-action: never remembered for the session, even
    // when the source is official. An untrusted source is named as such.
    let outcome = {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        store.authorize(
            &key,
            "install",
            &command,
            &format!(
                "Install {} ({}) so it can {}. This runs the exact command shown; nothing installs without your approval.",
                tool.name, tool.category, tool.does
            ),
            Some(&format!("{} · {}", tool.source_trust, tool.obtain)),
            Some(&tool.risk_class),
            false,
        )
    };
    if let AuthOutcome::Pending(row) = outcome {
        return ActionResult::pending(row);
    }
    match run_shell(&command, None) {
        Ok((output, code)) => {
            let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
            store.log(
                "install",
                &command,
                if code == 0 { "install_ran" } else { "install_ran_with_error" },
                &format!("explicitly approved install of {} (licence {})", tool.name, tool.licence),
            );
            let mut res = ActionResult::done();
            res.output = Some(output);
            res.exit_code = Some(code);
            res.message = Some(format!(
                "{} install command finished. Licence: {}.",
                tool.name, tool.licence
            ));
            res
        }
        Err(message) => ActionResult::error(message),
    }
}

fn action_smart_inspect(perms: &Mutex<PermissionStore>) -> ActionResult {
    {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        if store.mode() != Mode::Smart {
            store.log(
                "inspect_machine",
                "installed_tools_and_runtimes",
                "refused_project_mode",
                "Smart mode is required to inspect this machine",
            );
            return ActionResult::refused(
                "Project mode keeps everything inside the folder. Switch to Smart mode to inspect installed tools and runtimes.",
                None,
            );
        }
    }
    let probes = probe_installed();
    let found = probes
        .iter()
        .filter(|row| row.get("found").and_then(Value::as_bool) == Some(true))
        .count();
    let total = probes.len();
    let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
    store.log(
        "inspect_machine",
        "installed_tools_and_runtimes",
        "ran_smart_inspection",
        &format!("found {found} of {total} catalogued tools; read-only version checks"),
    );
    let mut res = ActionResult::done();
    res.data = Some(json!({
        "found_count": found,
        "total_count": total,
        "tools": probes,
    }));
    res
}

fn action_smart_plan(perms: &Mutex<PermissionStore>, goal: &str) -> ActionResult {
    let goal_clean = goal.trim();
    if goal_clean.is_empty() {
        return ActionResult::error("Describe your goal first.".into());
    }
    {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        if store.mode() != Mode::Smart {
            store.log(
                "propose_route",
                goal_clean,
                "refused_project_mode",
                "Smart mode is required to propose a route",
            );
            return ActionResult::refused(
                "Project mode keeps everything inside the folder. Switch to Smart mode to plan a route across tools.",
                None,
            );
        }
    }
    let probes = probe_installed();
    let lower = goal_clean.to_lowercase();
    let is_found = |id: &str| {
        probes
            .iter()
            .any(|row| row.get("id").and_then(Value::as_str) == Some(id)
                && row.get("found").and_then(Value::as_bool) == Some(true))
    };
    let mut tool_scores: Vec<(usize, &CatalogueTool)> = catalogue()
        .tools
        .iter()
        .map(|tool| {
            let mut score = 0usize;
            if lower.contains(&tool.category.to_lowercase()) {
                score += 1;
            }
            for keyword in &tool.keywords {
                if lower.contains(&keyword.to_lowercase()) {
                    score += 2;
                }
            }
            (score, tool)
        })
        .filter(|(score, _)| *score > 0)
        .collect();
    tool_scores.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.name.cmp(&b.1.name)));
    tool_scores.truncate(3);
    let mut skill_scores: Vec<(usize, &CatalogueSkill)> = catalogue()
        .skills
        .iter()
        .map(|skill| {
            let mut score = 0usize;
            if lower.contains(&skill.category.to_lowercase()) {
                score += 1;
            }
            for keyword in &skill.keywords {
                if lower.contains(&keyword.to_lowercase()) {
                    score += 2;
                }
            }
            (score, skill)
        })
        .filter(|(score, _)| *score > 0)
        .collect();
    skill_scores.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.name.cmp(&b.1.name)));
    skill_scores.truncate(2);

    let mut steps: Vec<Value> = Vec::new();
    let mut needs_install = 0usize;
    let mut ready = 0usize;
    for (_, tool) in &tool_scores {
        if is_found(&tool.id) {
            ready += 1;
            steps.push(json!({
                "kind": "use",
                "tool_id": tool.id,
                "title": format!("Use {}", tool.name),
                "detail": format!("{} is already installed on this machine. {} Running it will still ask your permission first.", tool.name, tool.does),
                "requires_approval": true,
            }));
        } else {
            needs_install += 1;
            steps.push(json!({
                "kind": "install",
                "tool_id": tool.id,
                "title": format!("Install {}", tool.name),
                "detail": format!("{} How to obtain it: {}", tool.does, tool.obtain),
                "command": install_command(tool),
                "obtain": tool.obtain,
                "licence": tool.licence,
                "risk_class": tool.risk_class,
                "source_trust": tool.source_trust,
                "requires_approval": true,
            }));
        }
    }
    for (_, skill) in &skill_scores {
        steps.push(json!({
            "kind": "skill",
            "skill_id": skill.id,
            "title": format!("Use built-in skill: {}", skill.name),
            "detail": format!("{} {}", skill.does, skill.how),
            "requires_approval": false,
        }));
    }
    steps.push(json!({
        "kind": "execute",
        "title": "Run the chosen action",
        "detail": "Before anything runs, Momkin shows you the exact command or path and asks for your permission. Nothing executes silently.",
        "requires_approval": true,
    }));
    let names: Vec<String> = tool_scores
        .iter()
        .map(|(_, t)| t.name.clone())
        .chain(skill_scores.iter().map(|(_, s)| s.name.clone()))
        .collect();
    let summary = if names.is_empty() {
        "No specialist tool matched this goal. Momkin can still use its built-in skills; tell it more about the result you want.".to_string()
    } else {
        format!(
            "Proposed route: {}. {} ready to use, {} need install (with your approval). Nothing was installed or executed.",
            names.join(", "),
            ready,
            needs_install
        )
    };
    {
        let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
        store.log(
            "propose_route",
            goal_clean,
            "ran_smart_plan",
            &format!("read-only plan; {ready} installed, {needs_install} to install; nothing executed"),
        );
    }
    let mut res = ActionResult::done();
    res.data = Some(json!({
        "summary": summary,
        "steps": steps,
        "installed": probes,
        "nothing_executed": true,
    }));
    res
}

#[derive(Serialize, Clone, Debug)]
struct SearchResult {
    tools: Vec<CatalogueTool>,
    skills: Vec<CatalogueSkill>,
}

fn catalogue_search(query: &str) -> SearchResult {
    let tokens: Vec<String> = query
        .trim()
        .to_lowercase()
        .split_whitespace()
        .map(str::to_string)
        .collect();
    let matches = |haystack: &str| {
        let lower = haystack.to_lowercase();
        tokens.is_empty() || tokens.iter().any(|token| lower.contains(token))
    };
    SearchResult {
        tools: catalogue()
            .tools
            .iter()
            .filter(|t| {
                matches(&t.name)
                    || matches(&t.does)
                    || matches(&t.category)
                    || t.keywords.iter().any(|k| matches(k))
            })
            .cloned()
            .collect(),
        skills: catalogue()
            .skills
            .iter()
            .filter(|s| {
                matches(&s.name)
                    || matches(&s.does)
                    || matches(&s.category)
                    || s.keywords.iter().any(|k| matches(k))
            })
            .cloned()
            .collect(),
    }
}

// ── Tauri commands: the UI's doors to the permission layer ──────────────────

#[tauri::command]
fn permission_state(perms: State<Mutex<PermissionStore>>) -> PermissionSnapshot {
    perms.lock().unwrap_or_else(|e| e.into_inner()).snapshot()
}

#[tauri::command]
fn mode_get(perms: State<Mutex<PermissionStore>>) -> Mode {
    perms.lock().unwrap_or_else(|e| e.into_inner()).mode()
}

#[tauri::command]
fn mode_set(
    perms: State<Mutex<PermissionStore>>,
    mode: String,
) -> Result<PermissionSnapshot, String> {
    let parsed = Mode::parse(&mode).ok_or_else(|| "mode must be project or smart".to_string())?;
    let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
    store.set_mode(parsed);
    Ok(store.snapshot())
}

#[tauri::command]
fn permission_respond(
    perms: State<Mutex<PermissionStore>>,
    id: String,
    allow: bool,
    remember: Option<bool>,
) -> Result<PermissionSnapshot, String> {
    let mut store = perms.lock().unwrap_or_else(|e| e.into_inner());
    store.respond(&id, allow, remember.unwrap_or(false))
}

#[tauri::command]
fn permission_revoke(
    perms: State<Mutex<PermissionStore>>,
    key: Option<String>,
) -> PermissionSnapshot {
    perms
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .revoke(key.as_deref())
}

#[tauri::command]
fn permission_log(perms: State<Mutex<PermissionStore>>) -> Vec<LogEntry> {
    perms.lock().unwrap_or_else(|e| e.into_inner()).snapshot().log
}

#[tauri::command]
fn catalogue_list() -> Catalogue {
    catalogue().clone()
}

#[tauri::command]
fn smart_catalogue_search(query: String) -> SearchResult {
    catalogue_search(&query)
}

#[tauri::command]
fn workspace_read_external(
    perms: State<Mutex<PermissionStore>>,
    path: String,
) -> ActionResult {
    action_read_external(perms.inner(), &path)
}

#[tauri::command]
fn workspace_write_external(
    perms: State<Mutex<PermissionStore>>,
    path: String,
    contents: String,
) -> ActionResult {
    action_write_external(perms.inner(), &path, &contents)
}

#[tauri::command]
fn run_command(
    perms: State<Mutex<PermissionStore>>,
    workspace: State<Workspace>,
    command: String,
) -> ActionResult {
    let root = workspace
        .0
        .lock()
        .ok()
        .and_then(|guard| guard.clone());
    action_run_command(perms.inner(), root, &command)
}

#[tauri::command]
fn smart_inspect(perms: State<Mutex<PermissionStore>>) -> ActionResult {
    action_smart_inspect(perms.inner())
}

#[tauri::command]
fn smart_plan(perms: State<Mutex<PermissionStore>>, goal: String) -> ActionResult {
    action_smart_plan(perms.inner(), &goal)
}

#[tauri::command]
fn install_tool(perms: State<Mutex<PermissionStore>>, tool_id: String) -> ActionResult {
    action_install_tool(perms.inner(), &tool_id)
}

// OC_11341 P1.2 - desktop-only built-in Voice Changer. Chooses a workspace
// WAV (relative path only), transforms it with the embedded prototype script
// and writes the result inside the same workspace folder.
#[tauri::command]
fn voice_disguise(
    workspace: State<Workspace>,
    input: String,
    output: String,
    preset: String,
) -> Result<Value, String> {
    let root = workspace
        .0
        .lock()
        .map_err(|_| "workspace unavailable".to_string())?
        .clone()
        .ok_or_else(|| "Choose a workspace folder first.".to_string())?;
    voice::run(&root, &input, &output, &preset)
}

// ── OC_11328 P2 - signed auto-update (minisign via tauri-plugin-updater) ──
// The update key is ours and free; code signing (Authenticode / Apple
// notarisation) stays a separate paid certificate and is not faked here.
// The check is a calm offer: download + install run only when the reader asks.

#[tauri::command]
async fn update_check(app: AppHandle) -> Result<Value, String> {
    let updater = app
        .updater()
        .map_err(|e| format!("updater unavailable: {e}"))?;
    match updater.check().await {
        Ok(Some(update)) => Ok(json!({
            "available": true,
            "current_version": update.current_version,
            "version": update.version,
            "date": update.date.as_ref().map(|d| d.to_string()),
            "body": update.body.clone().unwrap_or_default(),
        })),
        Ok(None) => Ok(json!({"available": false})),
        Err(e) => Err(format!("update check failed: {e}")),
    }
}

#[tauri::command]
async fn update_install(app: AppHandle) -> Result<Value, String> {
    let updater = app
        .updater()
        .map_err(|e| format!("updater unavailable: {e}"))?;
    let Some(update) = updater
        .check()
        .await
        .map_err(|e| format!("update check failed: {e}"))?
    else {
        return Ok(json!({"status": "none"}));
    };
    let version = update.version.clone();
    let mut downloaded: u64 = 0;
    let progress_handle = app.clone();
    let downloaded_handle = app.clone();
    let result = update
        .download_and_install(
            move |chunk, total| {
                downloaded += chunk as u64;
                let percent = total.map(|t| {
                    if t > 0 {
                        (downloaded as f64 / t as f64 * 100.0).min(100.0)
                    } else {
                        0.0
                    }
                });
                let _ = progress_handle.emit(
                    "desktop-update-progress",
                    json!({"downloaded": downloaded, "total": total, "percent": percent}),
                );
            },
            move || {
                let _ = downloaded_handle.emit("desktop-update-downloaded", json!({}));
            },
        )
        .await;
    match result {
        Ok(()) => {
            let _ = app.emit("desktop-update-installed", json!({"version": version}));
            Ok(json!({"status": "installed", "version": version}))
        }
        Err(e) => {
            let _ = app.emit(
                "desktop-update-error",
                json!({"message": format!("{e}")}),
            );
            Err(format!("update install failed: {e}"))
        }
    }
}

#[tauri::command]
fn update_restart(app: AppHandle) {
    app.restart();
}

// ── windows, menu, tray, deep links ─────────────────────────────────────────

fn focus_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn app_url() -> tauri::Url {
    format!("{}/app", web_base())
        .parse()
        .unwrap_or_else(|_| "https://momkin.ly/app".parse().expect("valid app url"))
}

/// OC 1.1.355 - a cold launch only opens an IN-APP deep link target. A public
/// target (for example `momkin://pricing`) never becomes the window's first
/// page: the window opens `/app` and the public URL is handed to the browser.
fn launch_target_from_args<I: IntoIterator<Item = String>>(args: I) -> Option<String> {
    for arg in args {
        if let Some(target) = deep_link_target(&arg) {
            if let Ok(url) = target.parse::<tauri::Url>() {
                if is_in_app_url(&url) {
                    return Some(target);
                }
            }
        }
    }
    None
}

/// A public deep link on a cold launch that should open in the system browser
/// while the app itself opens on `/app`.
fn cold_start_external_from_args<I: IntoIterator<Item = String>>(args: I) -> Option<String> {
    for arg in args {
        if let Some(target) = deep_link_target(&arg) {
            if let Ok(url) = target.parse::<tauri::Url>() {
                if navigation_decision(&url) == NavigationDecision::External {
                    return Some(target);
                }
            }
        }
    }
    None
}

/// OC_11322 P1 - a cold launch from a `momkin://app/...` deep link (the
/// payment return path) opens straight on the target app URL. Without one the
/// window opens the normal `/app` entry. Targets go through the same
/// `deep_link_target` mapper, must be https on the web origin, AND must be an
/// in-app `/app` route (The-Desktop-Is-An-App-Not-A-Browser).
fn launch_url() -> tauri::Url {
    if let Some(target) = launch_target_from_args(std::env::args().skip(1)) {
        if let Ok(url) = target.parse::<tauri::Url>() {
            return url;
        }
    }
    app_url()
}

fn create_main(app: &AppHandle) -> tauri::Result<()> {
    if app.get_webview_window("main").is_some() {
        focus_main(app);
        return Ok(());
    }
    // OC_11308 P0.1 - The-Desktop-Is-The-Product / No-Parallel-UI. The main
    // window loads the REAL Momkin web app. It does not recreate workspaces,
    // composers, options, tiers, effort or turns locally; the OS draws the
    // native title bar, there is no application menu bar (Native-Not-Nostalgic)
    // and the remote app reaches the native folder, permissions, preview and
    // memory through the scoped Tauri bridge in capabilities/default.json.
    // OC 1.1.355 P0 - the webview is an APP, not a browser: every top-level
    // navigation is checked. `/app*` on the web origin stays in the window;
    // any public page or external web link is handed to the SYSTEM browser and
    // cancelled so the app window stays on `/app` (screen 0).
    let nav_handle = app.clone();
    let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(launch_url()))
        .title("Momkin")
        .inner_size(1440.0, 900.0)
        .min_inner_size(1024.0, 700.0)
        .resizable(true)
        .decorations(true)
        .on_navigation(move |url| match navigation_decision(url) {
            NavigationDecision::Allow => true,
            NavigationDecision::External => {
                let target = url.to_string();
                let _ = nav_handle.emit(
                    "external-open",
                    json!({"url": target, "source": "navigation-guard"}),
                );
                let _ = open_system_browser(&target);
                false
            }
            NavigationDecision::Block => {
                let _ = nav_handle.emit(
                    "navigation-blocked",
                    json!({"url": url.to_string(), "source": "navigation-guard"}),
                );
                false
            }
        })
        // OC_11309 P1 - Native-Feel-Not-Native-Vanity. A desktop window must
        // not zoom like a browser tab: WebView2 zoom hotkeys (Ctrl+wheel,
        // Ctrl +/-) and built-in browser accelerator keys (Ctrl+P/F/R, F5)
        // are disabled; the app owns its shortcuts and context menus.
        .zoom_hotkeys_enabled(false)
        .browser_accelerator_keys(false)
        // Clipboard access for the real desktop context menu (cut/copy/paste).
        .enable_clipboard_access()
        // OC_11308 P1 - voice input works on desktop. WebView2 has no host
        // prompt unless a permission handler answers; wry's default left the
        // getUserMedia promise pending forever. Grant ONLY the microphone and
        // ONLY to the Momkin web origin; every other permission/origin keeps
        // the runtime default (deny/ignore).
        .on_permission_request(|webview, kind| {
            let momkin_origin = webview
                .url()
                .ok()
                .and_then(|url| url.host_str().map(str::to_string))
                .map(|host| host == "momkin.ly" || host == "www.momkin.ly")
                .unwrap_or(false);
            match (kind, momkin_origin) {
                (PermissionKind::Microphone, true) => PermissionResponse::Allow,
                _ => PermissionResponse::Default,
            }
        });
    // OC_11309 P1 - hand HTML5 drag/drop to the page so a file dropped outside
    // a real drop zone is prevented instead of navigating the window away.
    #[cfg(windows)]
    let builder = builder.disable_drag_drop_handler();
    let window = builder.build()?;
    let _ = window.set_focus();
    Ok(())
}

fn navigate(app: &AppHandle, url: &str) {
    // OC 1.1.355 - only an in-app target is forwarded to the webview. A public
    // deep link (momkin://pricing ...) opens in the SYSTEM browser instead and
    // the app stays on its current /app screen.
    if let Ok(parsed) = tauri::Url::parse(url) {
        match navigation_decision(&parsed) {
            NavigationDecision::Allow => {
                let _ = app.emit("deep-link", url.to_string());
            }
            NavigationDecision::External => {
                let _ = app.emit(
                    "external-open",
                    json!({"url": url, "source": "deep-link"}),
                );
                let _ = open_system_browser(url);
            }
            NavigationDecision::Block => {
                let _ = app.emit(
                    "navigation-blocked",
                    json!({"url": url, "source": "deep-link"}),
                );
            }
        }
    }
    focus_main(app);
}

/// `momkin://pricing` -> `https://momkin.ly/pricing`; `momkin://app` -> the app.
fn deep_link_target(raw: &str) -> Option<String> {
    let rest = raw.strip_prefix("momkin://")?;
    let path = rest.trim_start_matches('/');
    if path.is_empty() {
        return Some(format!("{}/app", web_base()));
    }
    if path == "app" || path.starts_with("app/") || path.starts_with("app?") {
        return Some(format!("{}/{path}", web_base()));
    }
    Some(format!("{}/{path}", web_base()))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            // A second launch focuses the one window (and opens a deep link
            // that arrived as an argument).
            for arg in argv.iter().skip(1) {
                if let Some(target) = deep_link_target(arg) {
                    navigate(app, &target);
                }
            }
            focus_main(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Workspace(Mutex::new(None)))
        .manage(DeviceFlow::default())
        .manage(Mutex::new(PermissionStore::default()))
        .invoke_handler(tauri::generate_handler![
            auth_device_start,
            auth_device_poll,
            auth_session,
            auth_sign_out,
            desktop_session_refresh,
            desktop_sign_out,
            memory_status,
            memory_protocol,
            memory_read_graph,
            memory_create_entities,
            memory_add_observations,
            memory_create_relations,
            memory_search_nodes,
            memory_open_nodes,
            memory_delete_observations,
            memory_delete_relations,
            memory_delete_entities,
            memory_sync_account,
            memory_clear_all,
            open_external_url,
            workspace_preview,
            workspace_status,
            workspace_choose,
            workspace_set,
            workspace_list,
            workspace_read,
            workspace_write,
            workspace_note,
            permission_state,
            mode_get,
            mode_set,
            permission_respond,
            permission_revoke,
            permission_log,
            catalogue_list,
            smart_catalogue_search,
            workspace_read_external,
            workspace_write_external,
            run_command,
            smart_inspect,
            smart_plan,
            install_tool,
            voice_disguise,
            update_check,
            update_install,
            update_restart
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            if let Some(root) = load_saved_root(&handle) {
                if let Ok(mut guard) = app.state::<Workspace>().0.lock() {
                    *guard = Some(root);
                }
            }
            let tray_open = MenuItemBuilder::with_id("tray-open", "Open Momkin").build(&handle)?;
            let tray_quit = MenuItemBuilder::with_id("tray-quit", "Quit").build(&handle)?;
            let tray_menu = MenuBuilder::new(&handle)
                .items(&[&tray_open, &tray_quit])
                .build()?;
            let mut tray = TrayIconBuilder::with_id("momkin-tray")
                .tooltip("Momkin")
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "tray-open" => focus_main(app),
                    "tray-quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        focus_main(tray.app_handle());
                    }
                });
            if let Some(icon) = handle.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(&handle)?;

            #[cfg(desktop)]
            {
                use tauri_plugin_deep_link::DeepLinkExt;

                let deep_handle = handle.clone();
                handle.deep_link().on_open_url(move |event| {
                    for url in event.urls() {
                        if let Some(target) = deep_link_target(url.as_str()) {
                            navigate(&deep_handle, &target);
                        }
                    }
                });
                // Best effort: a dev build has no installer to register the
                // scheme, so it is registered at launch. A refusal is recorded
                // in the log, never hidden as success.
                if let Err(error) = handle.deep_link().register("momkin") {
                    eprintln!("deep-link registration refused: {error}");
                }
            }

            create_main(&handle)?;
            // A cold launch carrying a public deep link opens the browser for
            // that page while the window itself stays on /app.
            if let Some(public_target) =
                cold_start_external_from_args(std::env::args().skip(1))
            {
                let _ = handle.emit(
                    "external-open",
                    json!({"url": public_target, "source": "cold-launch"}),
                );
                let _ = open_system_browser(&public_target);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("momkin desktop failed to start");
}

// ── the protocol's own tests (cargo test) ───────────────────────────────────
// These are the proof that the folder is a boundary and not a suggestion.
// They run on the real filesystem: no mocks, no Windows-only shortcuts.
#[cfg(test)]
mod protocol_tests {
    use super::*;

    fn fresh_root(tag: &str) -> PathBuf {
        let base = std::env::temp_dir().join(format!(
            "momkin-desktop-{tag}-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        ensure_structure(&base).unwrap();
        base
    }

    #[test]
    fn the_structure_is_mandatory_and_tidy() {
        let root = fresh_root("structure");
        for dir in ["projects", "assets", "exports", "notes", ".momkin"] {
            assert!(root.join(dir).is_dir(), "{dir} missing");
        }
        assert!(root.join("README.md").is_file());
        assert!(root.join(".momkin/workspace.json").is_file());
        // calling it again never overwrites the reader's notes
        fs::write(root.join("notes/keep.md"), "mine").unwrap();
        ensure_structure(&root).unwrap();
        assert_eq!(fs::read_to_string(root.join("notes/keep.md")).unwrap(), "mine");
    }

    #[test]
    fn rotated_refresh_is_read_from_the_httponly_cookie_not_only_the_body() {
        let cookies = vec![
            "other=1; Path=/".to_string(),
            "momkin_refresh=eyJhbGciOi.rotated; HttpOnly; Secure; SameSite=Lax; Path=/v1/auth".to_string(),
        ];
        assert_eq!(
            rotated_refresh_from_set_cookies(&cookies).as_deref(),
            Some("eyJhbGciOi.rotated")
        );
        assert_eq!(rotated_refresh_from_set_cookies(&[]), None);
        let empty = vec!["momkin_refresh=; Path=/v1/auth".to_string()];
        assert_eq!(rotated_refresh_from_set_cookies(&empty), None);
    }

    #[test]
    fn a_normal_relative_path_resolves_inside() {
        let root = fresh_root("normal");
        let path = resolve_inside(&root, "notes/hello.md").unwrap();
        assert!(path.starts_with(root.canonicalize().unwrap()));
        assert!(path.ends_with("notes/hello.md"));
    }

    #[test]
    fn traversal_and_absolute_paths_are_refused() {
        let root = fresh_root("refuse");
        for bad in [
            "../outside.txt",
            "notes/../../outside.txt",
            "..\\outside.txt",
            "/etc/passwd",
            "C:\\Windows\\win.ini",
            "  ",
        ] {
            assert!(
                resolve_inside(&root, bad).is_err(),
                "accepted a path it must refuse: {bad:?}"
            );
        }
    }

    #[test]
    fn a_link_planted_inside_cannot_walk_out() {
        let root = fresh_root("link");
        let outside = std::env::temp_dir().join(format!(
            "momkin-desktop-outside-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&outside);
        fs::create_dir_all(&outside).unwrap();
        fs::write(outside.join("secret.txt"), "do not read me").unwrap();

        // A junction needs no elevation on Windows; a symlink needs developer
        // mode. If neither can be created, the test says so instead of passing
        // silently on a weaker claim.
        let link = root.join("assets").join("escape");
        #[cfg(windows)]
        let made = std::process::Command::new("cmd")
            .args(["/C", "mklink", "/J"])
            .arg(&link)
            .arg(&outside)
            .output()
            .map(|out| out.status.success())
            .unwrap_or(false);
        #[cfg(unix)]
        let made = std::os::unix::fs::symlink(&outside, &link).is_ok();
        #[cfg(not(any(windows, unix)))]
        let made = false;
        if !made {
            eprintln!("SKIPPED link case: this machine refused to create a link");
            return;
        }
        let attempt = resolve_inside(&root, "assets/escape/secret.txt");
        assert!(attempt.is_err(), "a junction escaped the workspace: {attempt:?}");
        let _ = fs::remove_dir(&link);
        let _ = fs::remove_dir_all(&outside);
    }

    #[test]
    fn write_then_read_round_trips_inside_only() {
        let root = fresh_root("roundtrip");
        let path = resolve_inside(&root, "exports/hello.txt").unwrap();
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "hello from the shell").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "hello from the shell");
        // the listing sees it, with its workspace-relative path
        let entries = list_entries(&root, "exports").unwrap();
        assert!(entries.iter().any(|e| e.path == "exports/hello.txt"));
    }
}

// ── OC_11286 P2 — permission layer proofs (headless, real filesystem) ────────
#[cfg(test)]
mod permission_tests {
    use super::*;

    pub(crate) fn unique(tag: &str) -> PathBuf {
        let base = std::env::temp_dir().join(format!(
            "momkin-perm-{tag}-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        base
    }

    fn ok_command() -> &'static str {
        "echo momkin-approved"
    }

    fn approve(perms: &Mutex<PermissionStore>, id: &str, allow: bool, remember: bool) -> PermissionSnapshot {
        perms
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .respond(id, allow, remember)
            .unwrap()
    }

    #[test]
    fn catalogue_is_preloaded_data_across_five_categories_with_licence_and_risk() {
        let cat = catalogue();
        assert_eq!(cat.version, include_str!("../../VERSION").trim());
        for category in ["code", "video", "images", "documents", "business"] {
            assert!(
                cat.tools.iter().any(|t| t.category == category),
                "missing category {category}"
            );
        }
        for tool in &cat.tools {
            assert!(!tool.does.trim().is_empty());
            assert!(!tool.obtain.trim().is_empty());
            assert!(!tool.licence.trim().is_empty());
            assert!(["low", "medium", "high"].contains(&tool.risk_class.as_str()));
            assert!(["official", "community", "untrusted"].contains(&tool.source_trust.as_str()));
            assert!(!install_command(tool).is_empty(), "no install command for {}", tool.id);
        }
        assert!(cat.skills.len() >= 5);
    }

    #[test]
    fn project_mode_refuses_until_approved_and_remembers_revocably() {
        let dir = unique("project");
        let outside = dir.join("outside.txt");
        fs::write(&outside, "outside secret").unwrap();
        let path = outside.to_string_lossy().to_string();
        let perms = Mutex::new(PermissionStore::default());

        // Default mode is Project; first outside read asks permission.
        assert_eq!(perms.lock().unwrap().mode(), Mode::Project);
        let first = action_read_external(&perms, &path);
        assert_eq!(first.status, "pending");
        let pending = first.permission.expect("a pending prompt names the exact path");
        assert_eq!(pending.kind, "read_outside");
        assert_eq!(pending.target, path);
        assert_eq!(pending.mode, Mode::Project);
        assert_eq!(pending.risk_class, None);

        // Refusal: deny, then the retry asks again instead of running silently.
        approve(&perms, &pending.id, false, true);
        let after_deny = action_read_external(&perms, &path);
        assert_eq!(after_deny.status, "pending");
        let pending2 = after_deny.permission.unwrap();
        assert!(
            perms.lock().unwrap().snapshot().log.iter().any(|l| l.outcome == "denied"),
            "denial must be visible in the log"
        );

        // Approval remembered for the session -> retry runs.
        approve(&perms, &pending2.id, true, true);
        let ran = action_read_external(&perms, &path);
        assert_eq!(ran.status, "done");
        assert_eq!(ran.content.as_deref(), Some("outside secret"));
        let snap = perms.lock().unwrap().snapshot();
        assert_eq!(snap.session_grants.len(), 1);
        assert!(snap.log.iter().any(|l| l.outcome == "ran_outside_project"));
        assert!(snap.log.iter().any(|l| l.outcome == "approved"));

        // Revocable: after revoke the very next read asks again.
        perms.lock().unwrap().revoke(Some(&pending.key));
        let after_revoke = action_read_external(&perms, &path);
        assert_eq!(after_revoke.status, "pending");
        assert!(perms.lock().unwrap().snapshot().log.iter().any(|l| l.outcome == "revoked"));
    }

    #[test]
    fn project_mode_write_outside_requires_explicit_permission() {
        let dir = unique("write");
        let target = dir.join("exports").join("outside.txt");
        let path = target.to_string_lossy().to_string();
        let perms = Mutex::new(PermissionStore::default());
        let asked = action_write_external(&perms, &path, "hello outside");
        assert_eq!(asked.status, "pending");
        assert!(!target.exists(), "nothing is written before approval");
        let pending = asked.permission.unwrap();
        approve(&perms, &pending.id, true, true);
        let done = action_write_external(&perms, &path, "hello outside");
        assert_eq!(done.status, "done");
        assert_eq!(fs::read_to_string(&target).unwrap(), "hello outside");
        let snap = perms.lock().unwrap().snapshot();
        assert!(snap.log.iter().any(|l| l.kind == "write_outside" && l.outcome == "ran_outside_project"));
    }

    #[test]
    fn smart_mode_inspects_and_plans_without_executing_or_installing() {
        let perms = Mutex::new(PermissionStore::default());
        // Project mode refuses the inspection and logs the refusal.
        let refused = action_smart_inspect(&perms);
        assert_eq!(refused.status, "refused");
        assert!(refused.message.unwrap().contains("Smart mode"));
        assert!(perms.lock().unwrap().snapshot().log.iter().any(|l| l.outcome == "refused_project_mode"));

        // Switching to Smart mode is logged and allows read-only inspection.
        perms.lock().unwrap().set_mode(Mode::Smart);
        let inspected = action_smart_inspect(&perms);
        assert_eq!(inspected.status, "done");
        let data = inspected.data.unwrap();
        assert!(data["tools"].as_array().unwrap().len() >= 10);
        assert!(data["found_count"].is_number());
        assert!(data["total_count"].is_number());

        // Search covers tools AND built-in skills.
        let found = catalogue_search("video render");
        assert!(found.tools.iter().any(|t| t.id == "ffmpeg"));
        let skill_found = catalogue_search("presentation slides");
        assert!(skill_found.skills.iter().any(|s| s.id == "slide-deck"));

        // A plan proposes a route, names approvals, and executes nothing.
        let plan = action_smart_plan(&perms, "make a short video and compress it");
        assert_eq!(plan.status, "done");
        let plan_data = plan.data.unwrap();
        assert_eq!(plan_data["nothing_executed"], true);
        let steps = plan_data["steps"].as_array().unwrap();
        let ffmpeg_step = steps
            .iter()
            .find(|s| s["tool_id"] == "ffmpeg")
            .expect("the route must name FFmpeg for a video/compress goal");
        assert!(
            ffmpeg_step["kind"] == "use" || ffmpeg_step["kind"] == "install",
            "FFmpeg step must be use (already installed) or install: {ffmpeg_step}"
        );
        assert_eq!(ffmpeg_step["requires_approval"], true);
        assert!(steps.iter().all(|s| s.get("requires_approval").is_some()));
        let snap = perms.lock().unwrap().snapshot();
        assert!(snap.pending.is_empty(), "planning must not create approvals or installs");
        assert!(snap.session_grants.is_empty());
        assert!(snap.log.iter().any(|l| l.kind == "propose_route" && l.outcome == "ran_smart_plan"));
    }

    #[test]
    fn smart_mode_command_is_refused_until_approved_once() {
        let dir = unique("smart-exec");
        let perms = Mutex::new(PermissionStore::default());
        perms.lock().unwrap().set_mode(Mode::Smart);
        let cmd = ok_command();

        // No silent execution: first attempt is a pending prompt naming the command.
        let asked = action_run_command(&perms, Some(dir.clone()), cmd);
        assert_eq!(asked.status, "pending");
        let pending = asked.permission.unwrap();
        assert_eq!(pending.kind, "execute");
        assert_eq!(pending.target, cmd);
        assert_eq!(pending.mode, Mode::Smart);

        // Refusal in Smart mode is logged and runs nothing.
        approve(&perms, &pending.id, false, true);
        let refused_retry = action_run_command(&perms, Some(dir.clone()), cmd);
        assert_eq!(refused_retry.status, "pending");
        let pending2 = refused_retry.permission.unwrap();
        assert!(perms.lock().unwrap().snapshot().log.iter().any(|l| l.kind == "execute" && l.outcome == "denied"));

        // Approval once -> retry runs the exact command and logs it; not remembered.
        approve(&perms, &pending2.id, true, false);
        let ran = action_run_command(&perms, Some(dir.clone()), cmd);
        assert_eq!(ran.status, "done");
        assert_eq!(ran.exit_code, Some(0));
        assert!(ran.output.unwrap().contains("momkin-approved"));
        let snap = perms.lock().unwrap().snapshot();
        assert!(snap.session_grants.is_empty());
        assert!(snap.log.iter().any(|l| l.outcome == "ran_command"));
        // One-shot consumed -> a second run asks again.
        let again = action_run_command(&perms, Some(dir), cmd);
        assert_eq!(again.status, "pending");
    }

    #[test]
    fn install_requires_explicit_permission_and_is_never_remembered() {
        let perms = Mutex::new(PermissionStore::default());
        perms.lock().unwrap().set_mode(Mode::Smart);
        let asked = action_install_tool(&perms, "ffmpeg");
        assert_eq!(asked.status, "pending");
        let pending = asked.permission.unwrap();
        assert_eq!(pending.kind, "install");
        assert!(!pending.rememberable);
        let target_lower = pending.target.to_lowercase();
        assert!(
            target_lower.contains("ffmpeg")
                || target_lower.contains("apt-get")
                || target_lower.contains("brew"),
            "prompt must name the exact install command, got: {}",
            pending.target
        );
        assert!(pending.reason.contains("Install FFmpeg"));
        assert!(pending.source.as_deref().unwrap_or("").contains("official"));
        assert_eq!(pending.risk_class.as_deref(), Some("medium"));

        // Even if the UI asks to remember, an install approval is one-shot only.
        let snap = approve(&perms, &pending.id, true, true);
        assert!(snap.session_grants.is_empty());
        assert_eq!(snap.approved_once.len(), 1);
        // Clean the one-shot without running a real installer in the test.
        perms.lock().unwrap().revoke(Some(&pending.key));
        let snap2 = perms.lock().unwrap().snapshot();
        assert!(snap2.log.iter().any(|l| l.kind == "install" && l.outcome == "approved"));

        // A denial is logged and leaves no grant.
        let asked2 = action_install_tool(&perms, "pandoc");
        let p2 = asked2.permission.unwrap();
        let snap3 = approve(&perms, &p2.id, false, true);
        assert!(snap3.session_grants.is_empty());
        assert!(snap3.log.iter().any(|l| l.kind == "install" && l.outcome == "denied"));
    }

    #[test]
    fn outside_actions_still_ask_permission_in_smart_mode() {
        let dir = unique("smart-outside");
        let outside = dir.join("secret.txt");
        fs::write(&outside, "smart sees nothing silently").unwrap();
        let path = outside.to_string_lossy().to_string();
        let perms = Mutex::new(PermissionStore::default());
        perms.lock().unwrap().set_mode(Mode::Smart);
        let asked = action_read_external(&perms, &path);
        assert_eq!(asked.status, "pending");
        assert_eq!(asked.permission.unwrap().mode, Mode::Smart);
    }
}

#[cfg(test)]
mod headless_proof {
    use super::*;

    #[test]
    fn oc11286_headless_proof_writes_facts_when_requested() {
        let Some(out_path) = std::env::var_os("MOMKIN_DESKTOP_PROOF_OUT") else {
            return;
        };
        let dir = std::env::temp_dir().join(format!("momkin-proof-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let outside = dir.join("outside.txt");
        fs::write(&outside, "proof-outside").unwrap();
        let outside_path = outside.to_string_lossy().to_string();

        // PROJECT MODE: refusal then approval then revoke.
        let project = Mutex::new(PermissionStore::default());
        let first = action_read_external(&project, &outside_path);
        let p1 = first.permission.clone().expect("project refusal prompt");
        let denied = project.lock().unwrap().respond(&p1.id, false, false).unwrap();
        let after_deny = action_read_external(&project, &outside_path);
        let p2 = after_deny.permission.clone().expect("still asks after denial");
        project.lock().unwrap().respond(&p2.id, true, true).unwrap();
        let approved = action_read_external(&project, &outside_path);
        let grants_before_revoke = project.lock().unwrap().snapshot().session_grants.clone();
        project.lock().unwrap().revoke(Some(&p2.key));
        let after_revoke = action_read_external(&project, &outside_path);

        // SMART MODE: inspect, search, plan, command refusal/approval, install refusal.
        let smart = Mutex::new(PermissionStore::default());
        let smart_refused_in_project = action_smart_inspect(&smart);
        smart.lock().unwrap().set_mode(Mode::Smart);
        let inspected = action_smart_inspect(&smart);
        let search = catalogue_search("video render");
        let plan = action_smart_plan(&smart, "make a short video and compress it");
        let cmd = "echo momkin-approved";
        let ask_cmd = action_run_command(&smart, Some(dir.clone()), cmd);
        let c1 = ask_cmd.permission.clone().expect("command prompt");
        smart.lock().unwrap().respond(&c1.id, false, false).unwrap();
        let ask_cmd2 = action_run_command(&smart, Some(dir.clone()), cmd);
        let c2 = ask_cmd2.permission.clone().expect("command prompt again after denial");
        smart.lock().unwrap().respond(&c2.id, true, false).unwrap();
        let command_ran = action_run_command(&smart, Some(dir.clone()), cmd);
        let ask_install = action_install_tool(&smart, "ffmpeg");
        let i1 = ask_install.permission.clone().expect("install prompt");
        smart.lock().unwrap().respond(&i1.id, false, false).unwrap();

        let snap_project = project.lock().unwrap().snapshot();
        let snap_smart = smart.lock().unwrap().snapshot();
        let facts = json!({
            "captured_at": std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0),
            "native_window_launched": false,
            "proven_headlessly": true,
            "catalogue": {
                "version": catalogue().version,
                "tools": catalogue().tools.len(),
                "skills": catalogue().skills.len(),
                "categories": ["code", "video", "images", "documents", "business"],
            },
            "project_mode": {
                "default_mode": "project",
                "refusal": {
                    "first_status": first.status,
                    "pending_kind": p1.kind,
                    "pending_target": p1.target,
                    "denied_outcome_logged": denied.log.iter().any(|l| l.outcome == "denied"),
                    "after_deny_status": after_deny.status,
                },
                "approval": {
                    "approved_status": approved.status,
                    "content": approved.content,
                    "session_grants": grants_before_revoke,
                },
                "revoke": {
                    "revoked_grants": snap_project.session_grants,
                    "after_revoke_status": after_revoke.status,
                    "revoked_logged": snap_project.log.iter().any(|l| l.outcome == "revoked"),
                },
                "log_outcomes": snap_project.log.iter().map(|l| format!("{}:{}", l.kind, l.outcome)).collect::<Vec<_>>(),
            },
            "smart_mode": {
                "inspect_refused_in_project": {
                    "status": smart_refused_in_project.status,
                    "message": smart_refused_in_project.message,
                },
                "inspect_in_smart": {
                    "status": inspected.status,
                    "found_count": inspected.data.as_ref().and_then(|d| d["found_count"].as_u64()),
                    "total_count": inspected.data.as_ref().and_then(|d| d["total_count"].as_u64()),
                    "ffmpeg": inspected.data.as_ref().and_then(|d| d["tools"].as_array())
                        .and_then(|arr| arr.iter().find(|t| t["id"] == "ffmpeg")).cloned(),
                },
                "search": {
                    "query": "video render",
                    "tool_ids": search.tools.iter().map(|t| t.id.clone()).collect::<Vec<_>>(),
                    "skill_ids": search.skills.iter().map(|s| s.id.clone()).collect::<Vec<_>>(),
                },
                "plan": {
                    "status": plan.status,
                    "summary": plan.data.as_ref().and_then(|d| d["summary"].as_str()),
                    "nothing_executed": plan.data.as_ref().and_then(|d| d["nothing_executed"].as_bool()),
                    "steps": plan.data.as_ref().and_then(|d| d["steps"].as_array()).map(|arr| arr.iter().map(|s| json!({
                        "kind": s["kind"], "tool_id": s["tool_id"], "title": s["title"], "requires_approval": s["requires_approval"], "command": s["command"], "licence": s["licence"], "risk_class": s["risk_class"]
                    })).collect::<Vec<_>>()),
                },
                "command": {
                    "refusal": {
                        "first_status": ask_cmd.status,
                        "pending_kind": c1.kind,
                        "pending_target": c1.target,
                        "pending_mode": c1.mode,
                        "denied_logged": snap_smart.log.iter().any(|l| l.kind == "execute" && l.outcome == "denied"),
                        "after_deny_status": ask_cmd2.status,
                    },
                    "approval": {
                        "approved_status": command_ran.status,
                        "exit_code": command_ran.exit_code,
                        "output": command_ran.output,
                        "remembered_grants": snap_smart.session_grants,
                    },
                },
                "install": {
                    "first_status": ask_install.status,
                    "pending_kind": i1.kind,
                    "pending_target": i1.target,
                    "rememberable": i1.rememberable,
                    "risk_class": i1.risk_class,
                    "source": i1.source,
                    "reason": i1.reason,
                    "denied_logged": snap_smart.log.iter().any(|l| l.kind == "install" && l.outcome == "denied"),
                },
                "log_outcomes": snap_smart.log.iter().map(|l| format!("{}:{}", l.kind, l.outcome)).collect::<Vec<_>>(),
            },
            "install_executed_in_proof": false,
            "installer_approval_proven_by": "one-shot grant semantics in permissions::tests + install prompt/refusal here; no real package manager was invoked in the proof",
        });
        fs::write(&out_path, serde_json::to_string_pretty(&facts).unwrap()).unwrap();
    }
}

#[cfg(test)]
mod oc11320_external_url_tests {
    use super::{
        cold_start_external_from_args, deep_link_target, is_in_app_url,
        launch_target_from_args, navigation_decision, validate_external_url,
        NavigationDecision,
    };

    fn url(raw: &str) -> tauri::Url {
        tauri::Url::parse(raw).expect("valid test url")
    }

    #[test]
    fn desktop_webview_only_keeps_app_routes() {
        // In-app routes stay in the window.
        for good in [
            "https://momkin.ly/app",
            "https://momkin.ly/app/",
            "https://momkin.ly/app/settings?tab=plan&payment=return",
            "https://momkin.ly/app/code/abc",
            "https://www.momkin.ly/app/research",
        ] {
            assert!(is_in_app_url(&url(good)), "should allow {good}");
            assert_eq!(navigation_decision(&url(good)), NavigationDecision::Allow);
        }
        // Public pages are handed to the system browser, never rendered in-app.
        for public in [
            "https://momkin.ly/",
            "https://momkin.ly/pricing?plan=pro",
            "https://momkin.ly/terms",
            "https://momkin.ly/privacy",
            "https://momkin.ly/cookie",
            "https://momkin.ly/desktop",
            "https://momkin.ly/benchmarks",
            "https://momkin.ly/checkout?plan=pro&months=3&desktop=1",
            "https://momkin.ly/auth",
            "https://momkin.ly/device",
            "https://www.momkin.ly/pricing",
            "https://example.com/app",
        ] {
            assert!(!is_in_app_url(&url(public)), "should not allow {public}");
            assert_eq!(navigation_decision(&url(public)), NavigationDecision::External);
        }
        // Lookalikes and non-web schemes never open in the window or the browser.
        for bad in [
            "https://momkin.ly.evil.example/app",
            "https://momkin.ly@evil.example/app",
            "file:///C:/Windows/win.ini",
            "javascript:alert(1)",
        ] {
            assert!(!is_in_app_url(&url(bad)), "should not allow {bad}");
            assert_ne!(navigation_decision(&url(bad)), NavigationDecision::Allow);
        }
        assert_eq!(navigation_decision(&url("file:///etc/passwd")), NavigationDecision::Block);
    }

    #[test]
    fn cold_launch_deep_link_only_opens_app_routes() {
        let app = launch_target_from_args(
            ["momkin-desktop.exe", "momkin://app/settings?tab=plan&payment=return"]
                .into_iter()
                .map(str::to_string),
        );
        assert_eq!(
            app.as_deref(),
            Some("https://momkin.ly/app/settings?tab=plan&payment=return")
        );
        let public_app = launch_target_from_args(
            ["momkin-desktop.exe", "momkin://pricing"]
                .into_iter()
                .map(str::to_string),
        );
        assert_eq!(public_app, None, "public deep link never becomes the first page");
        let public_external = cold_start_external_from_args(
            ["momkin-desktop.exe", "momkin://pricing?plan=pro"]
                .into_iter()
                .map(str::to_string),
        );
        assert_eq!(public_external.as_deref(), Some("https://momkin.ly/pricing?plan=pro"));
    }

    #[test]
    fn accepts_exact_momkin_and_payment_gateway_https_urls() {
        assert!(validate_external_url("https://momkin.ly/pricing?plan=pro&x=1").is_ok());
        assert!(validate_external_url("https://www.momkin.ly/app").is_ok());
        // OC_11322 P1 - hosted payment pages open in the system browser.
        assert!(validate_external_url("https://mypay.ly/pay/sandbox/invoice/abc?token=t").is_ok());
        assert!(validate_external_url("https://api.mypay.ly/pay/x").is_ok());
        assert!(validate_external_url("https://sandbox.mypay.ly/checkout").is_ok());
    }

    #[test]
    fn rejects_prefix_lookalikes_and_shell_separators() {
        for bad in [
            "https://momkin.ly.evil.example/app",
            "https://momkin.ly&calc",
            "https://momkin.ly & calc",
            "http://momkin.ly/app",
            "javascript:alert(1)",
            "https://momkin.ly@evil.example/",
            "https://evil.example/https://momkin.ly",
            "file:///C:/Windows/win.ini",
            // Payment lookalikes and non-TLS payment URLs must be refused.
            "https://mypay.ly.evil.example/pay",
            "https://evil-mypay.ly/pay",
            "https://sub.mypay.ly/pay",
            "http://mypay.ly/pay",
            "https://mypay.ly@evil.example/pay",
            "https://api.mypay.ly:8443/pay",
            "https://sandbox.mypay.ly.evil/pay",
        ] {
            assert!(validate_external_url(bad).is_err(), "should reject {bad}");
        }
    }

    #[test]
    fn payment_return_deep_link_maps_to_the_web_settlement_page() {
        assert_eq!(
            deep_link_target("momkin://app/settings?tab=plan&payment=return").as_deref(),
            Some("https://momkin.ly/app/settings?tab=plan&payment=return")
        );
        assert_eq!(
            deep_link_target("momkin://app/settings?tab=plan&payment=cancel").as_deref(),
            Some("https://momkin.ly/app/settings?tab=plan&payment=cancel")
        );
    }
}
