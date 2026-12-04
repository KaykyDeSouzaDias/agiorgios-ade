//! One migration step per schema bump, applied to raw JSON before it is parsed into the model.

use super::error::StoreError;
use super::model::SCHEMA_VERSION;
use super::paths::unique_slug;
use serde_json::{Value, json};

type Step = fn(&mut Value);

/// `STEPS[n - 1]` upgrades a file from version `n` to `n + 1`.
const STEPS: [Step; 1] = [v1_to_v2];

/// Synthetic v1: it was never released. It exists so the migration mechanism is exercised from day
/// one (see ADR 0010). v1 had no workspace `rule` or `slug` and no session `baseBranch`.
fn v1_to_v2(data: &mut Value) {
    let mut taken: Vec<String> = Vec::new();
    for ws in array_mut(data, "workspaces") {
        let name = ws["name"].as_str().unwrap_or("").to_string();
        let slug = unique_slug(&name, &taken);
        taken.push(slug.clone());
        ws["rule"] = ws.get("rule").cloned().unwrap_or(json!("careful"));
        ws["slug"] = ws.get("slug").cloned().unwrap_or(json!(slug));
    }
    for session in array_mut(data, "sessions") {
        session["baseBranch"] = session.get("baseBranch").cloned().unwrap_or(json!("main"));
    }
}

fn array_mut<'a>(data: &'a mut Value, key: &str) -> impl Iterator<Item = &'a mut Value> {
    data.get_mut(key)
        .and_then(Value::as_array_mut)
        .into_iter()
        .flatten()
}

fn corrupt(message: &str) -> StoreError {
    StoreError::Corrupt {
        message: message.to_string(),
        backup_path: String::new(),
    }
}

/// Brings `data` to `SCHEMA_VERSION`. Missing or zero version is corrupt; a newer one is unsupported.
pub fn migrate(mut data: Value) -> Result<Value, StoreError> {
    let found = data
        .get("schemaVersion")
        .and_then(Value::as_u64)
        .filter(|v| *v >= 1)
        .ok_or_else(|| corrupt("missing or invalid schemaVersion"))?;
    if found > u64::from(SCHEMA_VERSION) {
        return Err(StoreError::UnsupportedVersion {
            found,
            supported: SCHEMA_VERSION,
        });
    }
    for step in &STEPS[(found as usize - 1)..] {
        step(&mut data);
    }
    data["schemaVersion"] = json!(SCHEMA_VERSION);
    Ok(data)
}

#[cfg(test)]
mod tests {
    use super::*;

    const V1: &str = include_str!("fixtures/store_v1.json");

    #[test]
    fn migrates_a_v1_fixture_to_the_current_version() {
        let value = migrate(serde_json::from_str(V1).unwrap()).unwrap();
        assert_eq!(value["schemaVersion"], SCHEMA_VERSION);
        let data: super::super::model::StoreData = serde_json::from_value(value).unwrap();
        assert_eq!(data.workspaces[0].slug, "work");
        assert_eq!(data.workspaces[1].slug, "work-2");
        assert_eq!(data.sessions[0].base_branch, "main");
        assert_eq!(data.sessions[0].notes, "keep the limiter in-memory");
        assert_eq!(data.sessions[0].conversations.len(), 1);
    }

    #[test]
    fn current_version_passes_through_unchanged() {
        let value = json!({ "schemaVersion": SCHEMA_VERSION, "workspaces": [], "sessions": [] });
        assert_eq!(migrate(value.clone()).unwrap(), value);
    }

    #[test]
    fn rejects_future_and_missing_versions() {
        let future = json!({ "schemaVersion": SCHEMA_VERSION + 1 });
        assert!(matches!(
            migrate(future),
            Err(StoreError::UnsupportedVersion { .. })
        ));
        assert!(matches!(
            migrate(json!({})),
            Err(StoreError::Corrupt { .. })
        ));
        assert!(matches!(
            migrate(json!({ "schemaVersion": 0 })),
            Err(StoreError::Corrupt { .. })
        ));
    }
}
