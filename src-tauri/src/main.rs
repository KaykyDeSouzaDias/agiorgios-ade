// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Claude Code runs this executable as its job status hook (ADR 0018): no window then.
    if std::env::args().nth(1).as_deref() == Some(agiorgios_lib::HOOK_ARG) {
        return agiorgios_lib::run_hook();
    }
    agiorgios_lib::run()
}
