//! Job status of the agents and commands running in the terminals (ADR 0018). Claude Code reports
//! through its own hooks, which run this executable as `agiorgios agent-hook`; PowerShell reports
//! through escape sequences read by the frontend. Only event names, task types and the command of a
//! background task leave a hook: never prompts, answers or file contents.

mod event;
mod setup;

pub use event::{drain, record};
pub use setup::{JobFiles, PaneEnv, shell_integration};

/// Argument that makes the executable act as a Claude Code hook instead of opening the app.
pub const HOOK_ARG: &str = "agent-hook";

/// The pane a terminal belongs to, set in its environment and read back by the hook.
pub const PANE_VAR: &str = "AGIORGIOS_PANE";
/// Where the hook writes its events.
pub const EVENTS_VAR: &str = "AGIORGIOS_EVENTS";
/// The settings file that registers the hooks, passed to `claude --settings`.
pub const SETTINGS_VAR: &str = "AGIORGIOS_HOOKS";

/// Runs one hook call: the payload comes on stdin. Nothing is printed, because Claude Code reads
/// the output of some hooks as context, and a failure never blocks Claude.
pub fn run_hook() {
    let (Ok(pane), Some(dir)) = (std::env::var(PANE_VAR), std::env::var_os(EVENTS_VAR)) else {
        return;
    };
    let mut payload = String::new();
    if std::io::Read::read_to_string(&mut std::io::stdin(), &mut payload).is_ok() {
        let _ = record(&payload, &pane, std::path::Path::new(&dir));
    }
}
