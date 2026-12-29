mod claude;
mod commands;
mod editor;
mod git;
mod insights;
mod jobs;
mod memory;
mod prepare;
mod proc;
mod pty;
mod reveal;
mod store;

pub use jobs::{HOOK_ARG, run_hook};

use insights::activity::{self, ActivityLog, Phase};
use tauri::{Emitter, Manager};

/// Hands the events the hooks leave on disk to the frontend.
fn watch_jobs(app: tauri::AppHandle, events: std::path::PathBuf) {
    std::thread::spawn(move || {
        loop {
            for event in jobs::drain(&events) {
                let _ = app.emit("agent-event", event);
            }
            std::thread::sleep(std::time::Duration::from_millis(300));
        }
    });
}

/// The activity record of this run. Failing to write it only loses numbers, so it is not fatal.
fn open_activity_log(data: &std::path::Path) -> ActivityLog {
    let log = ActivityLog::new(data.join("activity.jsonl"));
    let now = activity::now_ms();
    let _ = log.prune(now);
    let _ = log.append(now, "", Phase::Start);
    log
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(pty::PtyManager::default())
        .setup(|app| {
            app.manage(store::Store::new(app.path().app_data_dir()?));
            let data = app.path().app_data_dir()?;
            app.manage(open_activity_log(&data));
            // Without these files the terminals still work; only the job status is missing.
            if let Ok(files) = jobs::JobFiles::create(
                &data.join("jobs"),
                &std::env::current_exe().unwrap_or_default(),
            ) {
                watch_jobs(app.handle().clone(), files.events.clone());
                app.manage(files);
            }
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
            commands::repo_ignored_files,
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
            commands::workspace_insights,
            commands::activity_record,
            commands::activity_events,
        ])
        .build(tauri::generate_context!())
        .expect("error while running the Agiorgios application")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                let log = app.state::<ActivityLog>();
                let _ = log.append(activity::now_ms(), "", Phase::Stop);
            }
        });
}
