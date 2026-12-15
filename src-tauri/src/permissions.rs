//! OC_11286 P2 - THE PERMISSION LAYER.
//!
//! Project mode (default): everything stays inside the chosen workspace folder.
//! Smart mode: the agent may inspect installed tools/runtimes and search the
//! pre-loaded catalogue, and proposes a route; before installing, executing or
//! touching anything outside the project it asks the user in plain language.
//!
//! THIS MODULE IS THE AUTHORITY, NOT THE MODEL. No model sentence, tool
//! argument or prompt can grant a permission: only the user's explicit
//! response does. Every action attempt is appended to the visible log, a
//! remembered grant lasts for the session and can be revoked, and an untrusted
//! or high-risk action is never remembered.

use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Project,
    Smart,
}

impl Default for Mode {
    fn default() -> Self {
        Mode::Project
    }
}

impl Mode {
    pub fn parse(raw: &str) -> Option<Mode> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "project" => Some(Mode::Project),
            "smart" => Some(Mode::Smart),
            _ => None,
        }
    }
    pub fn as_str(self) -> &'static str {
        match self {
            Mode::Project => "project",
            Mode::Smart => "smart",
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct PendingPermission {
    pub id: String,
    pub key: String,
    pub kind: String,
    pub target: String,
    pub reason: String,
    pub source: Option<String>,
    pub risk_class: Option<String>,
    pub mode: Mode,
    pub rememberable: bool,
    pub requested_at: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct LogEntry {
    pub at: String,
    pub mode: Mode,
    pub kind: String,
    pub target: String,
    pub outcome: String,
    pub detail: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PermissionSnapshot {
    pub mode: Mode,
    pub pending: Vec<PendingPermission>,
    pub session_grants: Vec<String>,
    pub approved_once: Vec<String>,
    pub log: Vec<LogEntry>,
}

pub enum AuthOutcome {
    Allowed { remembered: bool },
    Pending(PendingPermission),
}

pub struct PermissionStore {
    mode: Mode,
    pending: Vec<PendingPermission>,
    grants: HashSet<String>,
    approved_once: HashSet<String>,
    log: Vec<LogEntry>,
    next_id: u64,
}

impl Default for PermissionStore {
    fn default() -> Self {
        PermissionStore {
            mode: Mode::Project,
            pending: Vec::new(),
            grants: HashSet::new(),
            approved_once: HashSet::new(),
            log: Vec::new(),
            next_id: 1,
        }
    }
}

pub fn now_stamp() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("{secs}")
}

impl PermissionStore {
    pub fn mode(&self) -> Mode {
        self.mode
    }

    pub fn set_mode(&mut self, mode: Mode) {
        let from = self.mode;
        self.mode = mode;
        let detail = format!("mode changed from {} to {}", from.as_str(), mode.as_str());
        self.log("mode_change", mode.as_str(), "switched", &detail);
    }

    /// Append one visible log row. The UI shows these in reverse chronological
    /// order; the store keeps the most recent 250 actions.
    pub fn log(&mut self, kind: &str, target: &str, outcome: &str, detail: &str) {
        self.log.push(LogEntry {
            at: now_stamp(),
            mode: self.mode,
            kind: kind.to_string(),
            target: target.to_string(),
            outcome: outcome.to_string(),
            detail: detail.to_string(),
        });
        if self.log.len() > 250 {
            let drop = self.log.len() - 250;
            self.log.drain(0..drop);
        }
    }

    /// The ONE gate every sensitive action asks. It never executes anything:
    /// it returns Allowed only for a live session grant or a just-approved
    /// one-shot; otherwise it creates (or returns) a pending request.
    pub fn authorize(
        &mut self,
        key: &str,
        kind: &str,
        target: &str,
        reason: &str,
        source: Option<&str>,
        risk_class: Option<&str>,
        rememberable: bool,
    ) -> AuthOutcome {
        if let Some(existing) = self.pending.iter().find(|row| row.key == key) {
            return AuthOutcome::Pending(existing.clone());
        }
        let remembered = self.grants.contains(key);
        if remembered || self.approved_once.remove(key) {
            self.log(kind, target, "approved_and_allowed", reason);
            return AuthOutcome::Allowed { remembered };
        }
        let id = format!("perm-{}", self.next_id);
        self.next_id += 1;
        let row = PendingPermission {
            id,
            key: key.to_string(),
            kind: kind.to_string(),
            target: target.to_string(),
            reason: reason.to_string(),
            source: source.map(str::to_string),
            risk_class: risk_class.map(str::to_string),
            mode: self.mode,
            rememberable,
            requested_at: now_stamp(),
        };
        self.pending.push(row.clone());
        self.log(kind, target, "waiting_for_permission", reason);
        AuthOutcome::Pending(row)
    }

    pub fn respond(
        &mut self,
        id: &str,
        allow: bool,
        remember: bool,
    ) -> Result<PermissionSnapshot, String> {
        let index = self
            .pending
            .iter()
            .position(|row| row.id == id)
            .ok_or_else(|| "that permission request is no longer pending".to_string())?;
        let row = self.pending.remove(index);
        if allow {
            let remembered = remember && row.rememberable;
            if remembered {
                self.grants.insert(row.key.clone());
            }
            // One-shot approval covers the very next attempt of this action.
            self.approved_once.insert(row.key.clone());
            let detail = if remembered {
                "approved for this session (revocable)"
            } else {
                "approved once for this exact action"
            };
            self.log(&row.kind, &row.target, "approved", detail);
        } else {
            self.log(&row.kind, &row.target, "denied", "the user refused this action");
        }
        Ok(self.snapshot())
    }

    /// Revoke one remembered action, or every remembered action (`None`).
    pub fn revoke(&mut self, key: Option<&str>) -> PermissionSnapshot {
        match key {
            Some(k) => {
                let removed_grant = self.grants.remove(k);
                let removed_once = self.approved_once.remove(k);
                let detail = if removed_grant || removed_once {
                    "remembered permission revoked"
                } else {
                    "no live grant matched; nothing changed"
                };
                self.log("revoke_permission", k, "revoked", detail);
            }
            None => {
                let count = self.grants.len() + self.approved_once.len();
                self.grants.clear();
                self.approved_once.clear();
                self.log(
                    "revoke_permission",
                    "all",
                    "revoked",
                    &format!("{count} remembered permission(s) revoked"),
                );
            }
        }
        self.snapshot()
    }

    pub fn snapshot(&self) -> PermissionSnapshot {
        let mut grants: Vec<String> = self.grants.iter().cloned().collect();
        grants.sort();
        let mut once: Vec<String> = self.approved_once.iter().cloned().collect();
        once.sort();
        PermissionSnapshot {
            mode: self.mode,
            pending: self.pending.clone(),
            session_grants: grants,
            approved_once: once,
            log: self.log.clone(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_mode_is_project_and_remembered_grants_are_revocable() {
        let mut store = PermissionStore::default();
        assert_eq!(store.mode(), Mode::Project);
        let key = "outside_read:/tmp/example.txt";
        match store.authorize(key, "read_outside", "/tmp/example.txt", "Read a file outside the project", None, None, true) {
            AuthOutcome::Pending(row) => {
                assert_eq!(row.target, "/tmp/example.txt");
                store.respond(&row.id, true, true).unwrap();
            }
            _ => panic!("first attempt must ask permission"),
        }
        match store.authorize(key, "read_outside", "/tmp/example.txt", "Read a file outside the project", None, None, true) {
            AuthOutcome::Allowed { remembered } => assert!(remembered),
            _ => panic!("remembered grant must allow the retry"),
        }
        let snap = store.revoke(Some(key));
        assert!(snap.session_grants.is_empty());
        assert!(matches!(
            store.authorize(key, "read_outside", "/tmp/example.txt", "Read a file outside the project", None, None, true),
            AuthOutcome::Pending(_)
        ));
    }

    #[test]
    fn denial_never_grants_and_is_logged() {
        let mut store = PermissionStore::default();
        let key = "exec:echo hi";
        let id = match store.authorize(key, "execute", "echo hi", "Run a command", None, None, false) {
            AuthOutcome::Pending(row) => row.id,
            _ => panic!("must ask"),
        };
        store.respond(&id, false, true).unwrap();
        assert!(store.snapshot().session_grants.is_empty());
        assert!(store.snapshot().log.iter().any(|row| row.outcome == "denied"));
        assert!(matches!(
            store.authorize(key, "execute", "echo hi", "Run a command", None, None, false),
            AuthOutcome::Pending(_)
        ));
    }
}
