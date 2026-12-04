//! Reading and writing the data file: atomic writes, corrupt files quarantined, never a panic.

use super::error::StoreError;
use super::migrate::migrate;
use super::model::StoreData;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::thread::sleep;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

fn sibling(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(suffix);
    path.with_file_name(name)
}

fn unix_ms() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis())
}

fn parse(bytes: &[u8]) -> Result<StoreData, StoreError> {
    let corrupt = |message: String| StoreError::Corrupt {
        message,
        backup_path: String::new(),
    };
    let text = std::str::from_utf8(bytes).map_err(|e| corrupt(e.to_string()))?;
    let value = serde_json::from_str(text).map_err(|e| corrupt(e.to_string()))?;
    serde_json::from_value(migrate(value)?).map_err(|e| corrupt(e.to_string()))
}

/// A missing file is an empty store. A corrupt file is moved to `<file>.<unix_ms>.bak` (so the next load
/// starts empty instead of failing forever) and reported once as `Corrupt`.
pub fn read(path: &Path) -> Result<StoreData, StoreError> {
    let bytes = match fs::read(path) {
        Ok(bytes) => bytes,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(StoreData::default()),
        Err(e) => return Err(StoreError::io(e)),
    };
    match parse(&bytes) {
        Err(StoreError::Corrupt { message, .. }) => {
            let backup = sibling(path, &format!(".{}.bak", unix_ms()));
            fs::rename(path, &backup).map_err(StoreError::io)?;
            Err(StoreError::Corrupt {
                message,
                backup_path: backup.display().to_string(),
            })
        }
        other => other,
    }
}

/// Renaming over an existing file can fail briefly on Windows (antivirus, indexers): retry.
fn rename_with_retry(from: &Path, to: &Path) -> std::io::Result<()> {
    let mut attempt = 0;
    loop {
        match fs::rename(from, to) {
            Err(_) if attempt < 4 => {
                attempt += 1;
                sleep(Duration::from_millis(25));
            }
            result => return result,
        }
    }
}

fn write_temp(tmp: &Path, bytes: &[u8]) -> std::io::Result<()> {
    let mut file = File::create(tmp)?;
    file.write_all(bytes)?;
    file.sync_all()
}

/// Writes to `<file>.tmp`, flushes, then renames over the target. A failure leaves the old file intact.
pub fn write(path: &Path, data: &StoreData) -> Result<(), StoreError> {
    let bytes = serde_json::to_vec_pretty(data).map_err(StoreError::io)?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(StoreError::io)?;
    }
    let tmp = sibling(path, ".tmp");
    let result = write_temp(&tmp, &bytes).and_then(|()| rename_with_retry(&tmp, path));
    if let Err(e) = result {
        let _ = fs::remove_file(&tmp);
        return Err(StoreError::io(e));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn missing_file_reads_as_empty() {
        let dir = tempdir().unwrap();
        assert_eq!(
            read(&dir.path().join("store.json")).unwrap(),
            StoreData::default()
        );
    }

    #[test]
    fn write_then_read_round_trips_and_leaves_no_temp_file() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("nested").join("store.json");
        let data = StoreData::default();
        write(&path, &data).unwrap();
        write(&path, &data).unwrap();
        assert_eq!(read(&path).unwrap(), data);
        assert!(!sibling(&path, ".tmp").exists());
    }

    #[test]
    fn failed_write_cleans_up_and_keeps_the_target() {
        let dir = tempdir().unwrap();
        // A directory at the target path makes the final rename fail.
        let path = dir.path().join("store.json");
        fs::create_dir(&path).unwrap();
        let err = write(&path, &StoreData::default()).unwrap_err();
        assert!(matches!(err, StoreError::Io { .. }));
        assert!(path.is_dir());
        assert!(!sibling(&path, ".tmp").exists());
    }

    #[test]
    fn corrupt_file_is_backed_up_and_reported_once() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("store.json");
        fs::write(&path, "{ not json").unwrap();
        let err = read(&path).unwrap_err();
        let StoreError::Corrupt { backup_path, .. } = err else {
            panic!("expected Corrupt");
        };
        assert_eq!(fs::read_to_string(&backup_path).unwrap(), "{ not json");
        assert!(!path.exists());
        assert_eq!(read(&path).unwrap(), StoreData::default());
        // A second corruption keeps the first backup.
        std::thread::sleep(Duration::from_millis(5));
        fs::write(&path, "second").unwrap();
        let Err(StoreError::Corrupt {
            backup_path: second,
            ..
        }) = read(&path)
        else {
            panic!("expected Corrupt");
        };
        assert_ne!(second, backup_path);
        assert_eq!(fs::read_to_string(&backup_path).unwrap(), "{ not json");
    }

    #[test]
    fn invalid_utf8_and_wrong_shape_count_as_corrupt() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("store.json");
        fs::write(&path, [0xff, 0xfe, 0x00]).unwrap();
        assert!(matches!(read(&path), Err(StoreError::Corrupt { .. })));
        fs::write(
            &path,
            r#"{"schemaVersion":2,"workspaces":"x","sessions":[]}"#,
        )
        .unwrap();
        assert!(matches!(read(&path), Err(StoreError::Corrupt { .. })));
    }

    #[test]
    fn newer_version_is_reported_and_left_in_place() {
        let dir = tempdir().unwrap();
        let path = dir.path().join("store.json");
        fs::write(&path, r#"{"schemaVersion":99}"#).unwrap();
        assert!(matches!(
            read(&path),
            Err(StoreError::UnsupportedVersion { found: 99, .. })
        ));
        assert!(path.exists());
    }
}
