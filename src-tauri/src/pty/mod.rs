//! Real PTYs (ConPTY on Windows) via `portable-pty`. This module knows nothing about Tauri: output
//! is delivered through a callback, which keeps it testable with a plain shell.

use portable_pty::{Child, CommandBuilder, MasterPty, PtySize, native_pty_system};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn Child + Send + Sync>,
    /// The folder the shell started in, to find the terminals that hold a folder about to be removed.
    cwd: Option<String>,
}

/// A path in the form used to compare folders: forward slashes, no trailing slash, lower case.
fn folder_key(path: &str) -> String {
    path.replace('\\', "/").trim_end_matches('/').to_lowercase()
}

/// Whether `cwd` is `folder` or somewhere below it.
fn is_inside(cwd: &str, folder: &str) -> bool {
    let (cwd, folder) = (folder_key(cwd), folder_key(folder));
    cwd == folder || cwd.starts_with(&format!("{folder}/"))
}

#[derive(Default)]
pub struct PtyManager {
    sessions: Mutex<HashMap<String, PtySession>>,
    next_id: AtomicU64,
}

fn size(cols: u16, rows: u16) -> PtySize {
    PtySize {
        rows,
        cols,
        pixel_width: 0,
        pixel_height: 0,
    }
}

/// The shell started for a new terminal.
pub fn default_shell() -> CommandBuilder {
    if cfg!(windows) {
        let mut cmd = CommandBuilder::new("powershell.exe");
        cmd.arg("-NoLogo");
        cmd
    } else {
        CommandBuilder::new(std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".into()))
    }
}

/// Decodes a chunk of PTY output as UTF-8 without splitting a multi-byte character that
/// straddles two reads: the incomplete tail stays in `carry` for the next chunk.
fn decode_chunk(carry: &mut Vec<u8>, bytes: &[u8]) -> String {
    carry.extend_from_slice(bytes);
    let valid = match std::str::from_utf8(carry) {
        Ok(_) => carry.len(),
        Err(e) => e.valid_up_to(),
    };
    // An invalid (not merely incomplete) sequence would stall forever; flush it lossily.
    let invalid = std::str::from_utf8(&carry[valid..])
        .err()
        .and_then(|e| e.error_len());
    let take = if invalid.is_some() {
        carry.len()
    } else {
        valid
    };
    let text = String::from_utf8_lossy(&carry[..take]).into_owned();
    carry.drain(..take);
    text
}

impl PtyManager {
    /// Starts `command` in a new PTY and returns its id. `on_data(id, text)` runs on a reader thread.
    pub fn spawn(
        &self,
        command: CommandBuilder,
        cols: u16,
        rows: u16,
        on_data: impl Fn(&str, String) + Send + 'static,
    ) -> Result<String, String> {
        let cwd = command
            .get_cwd()
            .map(|dir| dir.to_string_lossy().into_owned());
        let pair = native_pty_system()
            .openpty(size(cols, rows))
            .map_err(|e| e.to_string())?;
        let child = pair
            .slave
            .spawn_command(command)
            .map_err(|e| e.to_string())?;
        drop(pair.slave);
        let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
        let writer = pair.master.take_writer().map_err(|e| e.to_string())?;

        let id = format!("pty-{}", self.next_id.fetch_add(1, Ordering::Relaxed));
        let thread_id = id.clone();
        std::thread::spawn(move || {
            let mut buf = [0u8; 8192];
            let mut carry = Vec::new();
            while let Ok(n) = reader.read(&mut buf) {
                if n == 0 {
                    break;
                }
                let text = decode_chunk(&mut carry, &buf[..n]);
                if !text.is_empty() {
                    on_data(&thread_id, text);
                }
            }
        });

        self.sessions.lock().map_err(|e| e.to_string())?.insert(
            id.clone(),
            PtySession {
                master: pair.master,
                writer,
                child,
                cwd,
            },
        );
        Ok(id)
    }

    pub fn write(&self, id: &str, data: &str) -> Result<(), String> {
        let mut sessions = self.sessions.lock().map_err(|e| e.to_string())?;
        let session = sessions.get_mut(id).ok_or("unknown terminal")?;
        session
            .writer
            .write_all(data.as_bytes())
            .map_err(|e| e.to_string())?;
        session.writer.flush().map_err(|e| e.to_string())
    }

    pub fn resize(&self, id: &str, cols: u16, rows: u16) -> Result<(), String> {
        let sessions = self.sessions.lock().map_err(|e| e.to_string())?;
        let session = sessions.get(id).ok_or("unknown terminal")?;
        session
            .master
            .resize(size(cols, rows))
            .map_err(|e| e.to_string())
    }

    /// Kills the shell AND everything it started (`claude`, dev servers...), waits for them to
    /// exit, and forgets the terminal. Must happen before removing its folder on Windows: a child
    /// that survives keeps the folder as its working directory and blocks the removal.
    pub fn kill(&self, id: &str) -> Result<(), String> {
        let removed = self.sessions.lock().map_err(|e| e.to_string())?.remove(id);
        if let Some(session) = removed {
            end(session);
        }
        Ok(())
    }

    /// Kills every terminal that started in `folder` (or below it), whether or not the page still
    /// knows it: a page reload forgets its terminals but their processes keep running, and one of
    /// them would hold the folder open.
    pub fn kill_in(&self, folder: &str) -> Result<usize, String> {
        let mut sessions = self.sessions.lock().map_err(|e| e.to_string())?;
        let ids: Vec<String> = sessions
            .iter()
            .filter(|(_, s)| s.cwd.as_deref().is_some_and(|cwd| is_inside(cwd, folder)))
            .map(|(id, _)| id.clone())
            .collect();
        let doomed: Vec<PtySession> = ids.iter().filter_map(|id| sessions.remove(id)).collect();
        drop(sessions);
        let count = doomed.len();
        doomed.into_iter().for_each(end);
        Ok(count)
    }
}

fn end(mut session: PtySession) {
    if let Some(pid) = session.child.process_id() {
        kill_process_tree(pid);
    }
    let _ = session.child.kill();
    let _ = session.child.wait();
}

/// Windows has no process groups to signal, so the tree is killed by `taskkill /T`, which returns
/// once the processes are gone. Elsewhere the child's own kill is all there is for now.
fn kill_process_tree(pid: u32) {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
    }
    #[cfg(not(windows))]
    let _ = pid;
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;
    use std::time::Duration;

    #[test]
    fn a_folder_holds_itself_and_what_is_below_it_only() {
        assert!(is_inside("C:\\wt\\Api-feat", "c:/wt/api-feat/"));
        assert!(is_inside("C:\\wt\\api-feat\\src", "C:\\wt\\api-feat"));
        assert!(!is_inside("C:\\wt\\api-feat-2", "C:\\wt\\api-feat"));
    }

    #[test]
    fn kill_in_ends_only_the_terminals_started_in_that_folder() {
        let (mine, other) = (
            tempfile::TempDir::new().unwrap(),
            tempfile::TempDir::new().unwrap(),
        );
        let manager = PtyManager::default();
        for dir in [&mine, &other] {
            let mut cmd = default_shell();
            cmd.cwd(dir.path());
            manager.spawn(cmd, 80, 24, |_, _| {}).unwrap();
        }
        assert_eq!(manager.kill_in(mine.path().to_str().unwrap()).unwrap(), 1);
        assert_eq!(manager.kill_in(mine.path().to_str().unwrap()).unwrap(), 0);
        assert_eq!(manager.kill_in(other.path().to_str().unwrap()).unwrap(), 1);
    }

    #[test]
    fn decode_keeps_a_split_multibyte_character_for_the_next_chunk() {
        let mut carry = Vec::new();
        let bytes = "ação".as_bytes();
        let (first, second) = bytes.split_at(2); // splits the 'ç' in the middle
        let a = decode_chunk(&mut carry, first);
        let b = decode_chunk(&mut carry, second);
        assert_eq!(format!("{a}{b}"), "ação");
        assert!(carry.is_empty());
    }

    #[test]
    fn decode_flushes_invalid_bytes_instead_of_stalling() {
        let mut carry = Vec::new();
        let text = decode_chunk(&mut carry, &[b'a', 0xFF, b'b']);
        assert_eq!(text, "a\u{FFFD}b");
        assert!(carry.is_empty());
    }

    #[test]
    fn runs_a_real_command_and_streams_its_output() {
        let (tx, rx) = mpsc::channel();
        let mut cmd = if cfg!(windows) {
            let mut c = CommandBuilder::new("cmd");
            c.args(["/C", "echo agiorgios-ok"]);
            c
        } else {
            let mut c = CommandBuilder::new("sh");
            c.args(["-c", "echo agiorgios-ok"]);
            c
        };
        cmd.cwd(std::env::temp_dir());

        let manager = PtyManager::default();
        let id = manager
            .spawn(cmd, 80, 24, move |_, text| {
                let _ = tx.send(text);
            })
            .unwrap();

        // ConPTY asks the terminal for the cursor position (ESC[6n) and waits for the answer;
        // xterm.js answers by itself in the app, so the test plays the terminal's part.
        let mut output = String::new();
        let mut answered = false;
        while !output.contains("agiorgios-ok") {
            match rx.recv_timeout(Duration::from_secs(10)) {
                Ok(text) => output.push_str(&text),
                Err(_) => panic!("no output from the terminal, got: {output:?}"),
            }
            if !answered && output.contains("[6n") {
                manager.write(&id, "[1;1R").unwrap();
                answered = true;
            }
        }
        manager.kill(&id).unwrap();
        assert!(
            manager.write(&id, "x").is_err(),
            "a killed terminal is forgotten"
        );
    }

    /// A child of the shell keeps the folder as its working directory: killing only the shell
    /// left it running and the folder could not be removed (the "Guardar sessão" failure).
    #[cfg(windows)]
    #[test]
    fn killing_a_terminal_also_kills_what_the_shell_started() {
        let dir = tempfile::TempDir::new().unwrap();
        let mut cmd = CommandBuilder::new("cmd");
        cmd.args(["/C", "cmd /C ping -n 60 127.0.0.1 >nul"]);
        cmd.cwd(dir.path());

        let manager = PtyManager::default();
        let id = manager.spawn(cmd, 80, 24, |_, _| {}).unwrap();
        std::thread::sleep(Duration::from_millis(1500)); // let the grandchild start
        manager.kill(&id).unwrap();

        std::fs::remove_dir(dir.path()).expect("the folder is free once the tree is dead");
    }
}
