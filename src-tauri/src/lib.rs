mod commands;
// Tested but not yet exposed as commands: the sessions feature wires them next.
#[allow(dead_code)]
mod git;
#[allow(dead_code)]
mod prepare;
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
            commands::diff_changed_files,
            commands::diff_file,
            commands::diff_fingerprint,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Agiorgios application");
}
