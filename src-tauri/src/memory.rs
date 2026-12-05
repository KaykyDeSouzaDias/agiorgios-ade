//! Memory the app costs the user: this process plus everything it started (the WebView, shells,
//! agents). Shown in the status bar, so it is measured, not estimated.

use std::collections::HashMap;
use sysinfo::{Pid, ProcessesToUpdate, System};

/// Sum of `bytes` for `root` and every process below it. Each entry is `(pid, parent, bytes)`.
fn tree_total(processes: &[(u32, Option<u32>, u64)], root: u32) -> u64 {
    let mut children: HashMap<u32, Vec<usize>> = HashMap::new();
    for (index, (_, parent, _)) in processes.iter().enumerate() {
        if let Some(parent) = parent {
            children.entry(*parent).or_default().push(index);
        }
    }
    let mut total = 0;
    let mut pending = vec![root];
    // A pid listed twice in the walk (a recycled parent id) would loop forever without this.
    let mut seen = Vec::new();
    while let Some(pid) = pending.pop() {
        if seen.contains(&pid) {
            continue;
        }
        seen.push(pid);
        if let Some((_, _, bytes)) = processes.iter().find(|(p, _, _)| *p == pid) {
            total += bytes;
        }
        for &index in children.get(&pid).into_iter().flatten() {
            if let Some((child, _, _)) = processes.get(index) {
                pending.push(*child);
            }
        }
    }
    total
}

/// Resident memory of the app and its child processes, in bytes.
pub fn app_memory_bytes() -> u64 {
    // 0 reads as "unknown" to the status bar.
    let Ok(mut system) = System::new() else {
        return 0;
    };
    system.refresh_processes(ProcessesToUpdate::All, true);
    let processes: Vec<(u32, Option<u32>, u64)> = system
        .processes()
        .iter()
        .map(|(pid, process)| {
            (
                pid.as_u32(),
                process.parent().map(Pid::as_u32),
                process.memory(),
            )
        })
        .collect();
    tree_total(&processes, std::process::id())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sums_the_root_and_all_its_descendants_only() {
        let processes = [
            (1, None, 100),
            (2, Some(1), 10),
            (3, Some(2), 1),
            (4, Some(9), 1000),
            (9, None, 5000),
        ];
        assert_eq!(tree_total(&processes, 1), 111);
        assert_eq!(tree_total(&processes, 9), 6000);
        assert_eq!(tree_total(&processes, 77), 0);
    }

    #[test]
    fn survives_a_parent_cycle() {
        let processes = [(1, Some(2), 1), (2, Some(1), 2)];
        assert_eq!(tree_total(&processes, 1), 3);
    }

    #[test]
    fn measures_this_test_process() {
        assert!(app_memory_bytes() > 0);
    }
}
