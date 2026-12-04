mod commands;
mod git;
mod prepare;
mod proc;
mod pty;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(pty::PtyManager::default())
        .invoke_handler(tauri::generate_handler![
            commands::pty_spawn,
            commands::pty_write,
            commands::pty_resize,
            commands::pty_kill,
            commands::new_session,
            commands::resume_session,
            commands::save_session,
            commands::session_health,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Agiorgios application");
}
