mod claude;
mod commands;
mod editor;
mod git;
mod memory;
mod prepare;
mod proc;
mod pty;
mod reveal;
mod store;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(pty::PtyManager::default())
        .setup(|app| {
            app.manage(store::Store::new(app.path().app_data_dir()?));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::pty_spawn,
            commands::pty_write,
            commands::pty_resize,
            commands::pty_kill,
            commands::new_session,
            commands::resume_session,
            commands::git_branches,
            commands::conversation_git_state,
            commands::conversation_convert_preview,
            commands::conversation_convert,
            commands::session_ignored_files,
            commands::save_session,
            commands::session_health,
            commands::diff_changed_files,
            commands::diff_file,
            commands::diff_fingerprint,
            commands::store_snapshot,
            commands::store_create_workspace,
            commands::store_update_workspace,
            commands::store_delete_workspace,
            commands::store_create_session,
            commands::store_update_session,
            commands::store_delete_session,
            commands::store_create_conversation,
            commands::store_update_conversation,
            commands::store_delete_conversation,
            commands::store_convert_conversation,
            commands::store_worktree_path,
            commands::store_preview_worktree,
            commands::app_memory,
            commands::claude_conversation_exists,
            commands::claude_conversations_since,
            commands::open_in_vscode,
            commands::reveal_session_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Agiorgios application");
}
