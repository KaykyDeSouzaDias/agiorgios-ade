//! Typed errors for the store, serialized to the frontend as `{ "kind": "...", ...fields }`.

use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum StoreError {
    /// Reading or writing the data file failed.
    Io {
        message: String,
    },
    /// The file could not be parsed. It was moved to `backup_path`; the next load starts empty.
    #[serde(rename_all = "camelCase")]
    Corrupt {
        message: String,
        backup_path: String,
    },
    /// The file was written by a newer app. It is left untouched.
    UnsupportedVersion {
        found: u64,
        supported: u32,
    },
    NotFound {
        entity: String,
        id: String,
    },
    /// A field failed validation (empty name, duplicate preset name, ...).
    Validation {
        field: String,
        message: String,
    },
    /// The branch already has a session in this repo (the form points to it).
    #[serde(rename_all = "camelCase")]
    BranchTaken {
        session_id: String,
    },
    /// A workspace with sessions cannot be deleted.
    #[serde(rename_all = "camelCase")]
    WorkspaceNotEmpty {
        session_count: usize,
    },
}

impl StoreError {
    pub fn io(err: impl std::fmt::Display) -> Self {
        Self::Io {
            message: err.to_string(),
        }
    }

    pub fn not_found(entity: &str, id: &str) -> Self {
        Self::NotFound {
            entity: entity.to_string(),
            id: id.to_string(),
        }
    }

    pub fn invalid(field: &str, message: &str) -> Self {
        Self::Validation {
            field: field.to_string(),
            message: message.to_string(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_with_a_kind_tag_and_camel_case_fields() {
        let json = serde_json::to_value(StoreError::BranchTaken {
            session_id: "s1".into(),
        })
        .unwrap();
        assert_eq!(
            json,
            serde_json::json!({ "kind": "branchTaken", "sessionId": "s1" })
        );
        let json = serde_json::to_value(StoreError::not_found("session", "x")).unwrap();
        assert_eq!(json["kind"], "notFound");
    }
}
