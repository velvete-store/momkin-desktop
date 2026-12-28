//! OC_11308 P0.1 - the real Momkin web origin drives these app commands
//! through the scoped capability. Listing them in the app manifest generates
//! `allow-<command>` permissions; capabilities/default.json grants them ONLY
//! to https://momkin.ly and no other origin.
fn main() {
    const COMMANDS: &[&str] = &[
        "auth_device_start",
        "auth_device_poll",
        "auth_session",
        "auth_sign_out",
        "desktop_session_refresh",
        "desktop_sign_out",
        "memory_status",
        "memory_protocol",
        "memory_read_graph",
        "memory_create_entities",
        "memory_add_observations",
        "memory_create_relations",
        "memory_search_nodes",
        "memory_open_nodes",
        "memory_delete_observations",
        "memory_delete_relations",
        "memory_delete_entities",
        "memory_sync_account",
        "memory_clear_all",
        "open_external_url",
        "workspace_preview",
        "workspace_status",
        "workspace_choose",
        "workspace_set",
        "workspace_list",
        "workspace_read",
        "workspace_write",
        "workspace_note",
        "permission_state",
        "mode_get",
        "mode_set",
        "permission_respond",
        "permission_revoke",
        "permission_log",
        "catalogue_list",
        "smart_catalogue_search",
        "workspace_read_external",
        "workspace_write_external",
        "run_command",
        "smart_inspect",
        "smart_plan",
        "install_tool",
        "voice_disguise",
        "update_check",
        "update_install",
        "update_restart",
    ];
    let attributes = tauri_build::Attributes::new()
        .app_manifest(tauri_build::AppManifest::new().commands(COMMANDS));
    tauri_build::try_build(attributes).expect("failed to run tauri-build");
}
