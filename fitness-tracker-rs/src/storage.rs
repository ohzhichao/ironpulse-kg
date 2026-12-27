use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufWriter, Write};
use std::path::{Path, PathBuf};

use chrono::Utc;

use crate::models::{AppStateData, BackupData, BackupPayload, WeightUnit};
use crate::seed::{
    backfill_talktofit_metadata, build_default_app_state, cached_full_catalog,
    starter_food_presets,
};

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ImportCounts {
    pub exercises: usize,
    pub routines: usize,
    pub sessions: usize,
    pub sets: usize,
    pub nutrition_entries: usize,
}

pub fn default_save_path() -> PathBuf {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(dir) = exe_path.parent() {
            let portable = dir.join("ironpulse-kg-save.json");
            if portable.exists() {
                return portable;
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        let base = std::env::var_os("APPDATA")
            .map(PathBuf::from)
            .or_else(|| std::env::var_os("USERPROFILE").map(PathBuf::from))
            .unwrap_or_else(|| PathBuf::from("."));
        base.join("IronPulseKg").join("ironpulse-kg-save.json")
    }

    #[cfg(not(target_os = "windows"))]
    {
        let base = std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".local").join("share"))
            })
            .unwrap_or_else(|| PathBuf::from("."));
        base.join("IronPulseKg").join("ironpulse-kg-save.json")
    }
}

pub fn to_backup_payload(data: &AppStateData) -> BackupPayload {
    let active_draft = data.active_draft.as_ref().map(|d| vec![d.clone()]);
    BackupPayload {
        version: 2,
        exported_at: Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
        unit: WeightUnit::Kg,
        data: BackupData {
            exercises: data.exercises.clone(),
            routines: data.routines.clone(),
            sessions: data.sessions.clone(),
            sets: data.sets.clone(),
            preferences: vec![data.preferences.clone()],
            food_presets: Some(data.food_presets.clone()),
            nutrition_entries: Some(data.nutrition_entries.clone()),
            nutrition_targets: Some(vec![data.nutrition_targets.clone()]),
            hydration: Some(data.hydration.clone()),
            active_draft,
        },
    }
}

pub fn write_backup_json_streaming<W: Write>(mut writer: W, data: &AppStateData) -> Result<(), String> {
    let payload = to_backup_payload(data);
    serde_json::to_writer_pretty(&mut writer, &payload)
        .map_err(|e| format!("Failed to serialize backup: {e}"))?;
    writer
        .flush()
        .map_err(|e| format!("Failed to flush backup output: {e}"))
}

pub fn export_backup_json(data: &AppStateData) -> Result<String, String> {
    let payload = to_backup_payload(data);
    serde_json::to_string_pretty(&payload).map_err(|e| format!("Failed to serialize backup: {e}"))
}

fn upsert_by_id<T: Clone>(target: &mut Vec<T>, incoming: Vec<T>, id_of: impl Fn(&T) -> &str) {
    let mut index_by_id: HashMap<String, usize> = HashMap::with_capacity(target.len());
    for (idx, item) in target.iter().enumerate() {
        index_by_id.insert(id_of(item).to_string(), idx);
    }
    for item in incoming {
        let key = id_of(&item).to_string();
        if let Some(&idx) = index_by_id.get(&key) {
            target[idx] = item;
        } else {
            index_by_id.insert(key, target.len());
            target.push(item);
        }
    }
}

pub fn import_backup_json(
    raw: &str,
    existing: Option<&AppStateData>,
    merge: bool,
) -> Result<(AppStateData, ImportCounts), String> {
    let payload: BackupPayload =
        serde_json::from_str(raw).map_err(|e| format!("Invalid IronPulse JSON save file: {e}"))?;

    let d = payload.data;
    let counts = ImportCounts {
        exercises: d.exercises.len(),
        routines: d.routines.len(),
        sessions: d.sessions.len(),
        sets: d.sets.len(),
        nutrition_entries: d.nutrition_entries.as_ref().map_or(0, Vec::len),
    };

    if merge {
        if let Some(base) = existing {
            let mut merged = base.clone();
            upsert_by_id(&mut merged.exercises, d.exercises, |x| &x.id);
            upsert_by_id(&mut merged.routines, d.routines, |x| &x.id);
            upsert_by_id(&mut merged.sessions, d.sessions, |x| &x.id);
            upsert_by_id(&mut merged.sets, d.sets, |x| &x.id);

            if let Some(pref) = d.preferences.into_iter().next() {
                merged.preferences = pref;
            }
            if let Some(presets) = d.food_presets {
                upsert_by_id(&mut merged.food_presets, presets, |x| &x.id);
            }
            if let Some(entries) = d.nutrition_entries {
                upsert_by_id(&mut merged.nutrition_entries, entries, |x| &x.id);
            }
            if let Some(targets) = d.nutrition_targets.and_then(|v| v.into_iter().next()) {
                merged.nutrition_targets = targets;
            }
            if let Some(hydration) = d.hydration {
                upsert_by_id(&mut merged.hydration, hydration, |x| &x.date);
            }
            if let Some(mut drafts) = d.active_draft {
                if let Some(draft) = drafts.pop() {
                    merged.active_draft = Some(draft);
                }
            }
            return Ok((merged, counts));
        }
    }

    let food_presets = match d.food_presets {
        Some(v) if !v.is_empty() || payload.version >= 2 => v,
        _ => starter_food_presets(),
    };

    let state = AppStateData {
        exercises: d.exercises,
        routines: d.routines,
        sessions: d.sessions,
        sets: d.sets,
        active_draft: d.active_draft.and_then(|mut v| v.pop()),
        preferences: d
            .preferences
            .into_iter()
            .next()
            .unwrap_or_default(),
        food_presets,
        nutrition_entries: d.nutrition_entries.unwrap_or_default(),
        nutrition_targets: d
            .nutrition_targets
            .and_then(|v| v.into_iter().next())
            .unwrap_or_default(),
        hydration: d.hydration.unwrap_or_default(),
    };

    Ok((state, counts))
}

pub fn save_state_atomic(path: &Path, data: &AppStateData) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Could not create save directory: {e}"))?;
        }
    }
    let tmp_path = path.with_extension("json.tmp");
    let file = File::create(&tmp_path)
        .map_err(|e| format!("Could not create temporary save file: {e}"))?;
    let writer = BufWriter::new(file);
    write_backup_json_streaming(writer, data)?;
    fs::rename(&tmp_path, path)
        .map_err(|e| format!("Could not commit save file {}: {e}", path.display()))?;
    Ok(())
}

pub fn load_or_init_save(path: &Path) -> (AppStateData, Option<String>) {
    if path.exists() {
        match fs::read_to_string(path) {
            Ok(raw) => match import_backup_json(&raw, None, false) {
                Ok((mut data, _)) => {
                    backfill_talktofit_metadata(&mut data.exercises, cached_full_catalog());
                    return (data, None);
                }
                Err(err) => {
                    let fallback = build_default_app_state();
                    return (
                        fallback,
                        Some(format!("Save parse error ({err}); started with defaults")),
                    );
                }
            },
            Err(err) => {
                let fallback = build_default_app_state();
                return (
                    fallback,
                    Some(format!("Save read error ({err}); started with defaults")),
                );
            }
        }
    }

    let initial = build_default_app_state();
    let warn = save_state_atomic(path, &initial).err();
    (initial, warn)
}

fn escape_csv_cell(value: &str) -> String {
    if value.contains(',') || value.contains('"') || value.contains('\n') {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_string()
    }
}

pub fn export_workouts_csv(data: &AppStateData) -> String {
    let ex_map: HashMap<&str, &str> = data
        .exercises
        .iter()
        .map(|e| (e.id.as_str(), e.name.as_str()))
        .collect();
    let session_map: HashMap<&str, &crate::models::WorkoutSession> = data
        .sessions
        .iter()
        .map(|s| (s.id.as_str(), s))
        .collect();

    let mut rows = vec![
        "date,routine,exercise,set_number,weight_kg,reps,volume_kg,completed,is_warmup"
            .to_string(),
    ];

    let mut sorted_sets: Vec<&crate::models::WorkoutSet> = data.sets.iter().collect();
    sorted_sets.sort_by(|a, b| {
        let sa = session_map.get(a.session_id.as_str()).map_or(0, |s| s.started_at);
        let sb = session_map.get(b.session_id.as_str()).map_or(0, |s| s.started_at);
        sb.cmp(&sa)
            .then_with(|| a.exercise_id.cmp(&b.exercise_id))
            .then_with(|| a.set_number.cmp(&b.set_number))
    });

    for s in sorted_sets {
        let Some(session) = session_map.get(s.session_id.as_str()) else {
            continue;
        };
        let ex_name = ex_map.get(s.exercise_id.as_str()).copied().unwrap_or(&s.exercise_id);
        let volume_kg = ((s.weight_kg * s.reps as f64) * 100.0).round() / 100.0;
        let cols = [
            escape_csv_cell(&session.date),
            escape_csv_cell(&session.routine_name),
            escape_csv_cell(ex_name),
            s.set_number.to_string(),
            format!("{}", s.weight_kg),
            s.reps.to_string(),
            format!("{volume_kg}"),
            s.completed.to_string(),
            s.is_warmup.unwrap_or(false).to_string(),
        ];
        rows.push(cols.join(","));
    }

    rows.join("\n")
}

pub fn export_nutrition_csv(data: &AppStateData) -> String {
    let mut rows = vec![
        "date,meal_slot,item_name,portion,servings,calories_kcal,protein_g,carbs_g,fat_g"
            .to_string(),
    ];

    let mut sorted = data.nutrition_entries.clone();
    sorted.sort_by(|a, b| b.date.cmp(&a.date).then_with(|| a.created_at.cmp(&b.created_at)));

    for entry in sorted {
        let cols = [
            escape_csv_cell(&entry.date),
            escape_csv_cell(entry.meal_slot.as_csv()),
            escape_csv_cell(&entry.name),
            escape_csv_cell(&entry.portion_label),
            format!("{}", entry.servings),
            entry.calories.to_string(),
            format!("{}", entry.protein_g),
            format!("{}", entry.carbs_g),
            format!("{}", entry.fat_g),
        ];
        rows.push(cols.join(","));
    }

    rows.join("\n")
}

pub fn clear_sample_history(data: &mut AppStateData) -> usize {
    let sample_session_ids: Vec<String> = data
        .sessions
        .iter()
        .filter(|s| s.is_sample == Some(true) || s.id.starts_with("sample-session-"))
        .map(|s| s.id.clone())
        .collect();
    let removed_sessions = sample_session_ids.len();

    data.sessions.retain(|s| !sample_session_ids.contains(&s.id));
    data.sets.retain(|st| !sample_session_ids.contains(&st.session_id));

    let before_food = data.nutrition_entries.len();
    data.nutrition_entries
        .retain(|e| e.is_sample != Some(true) && !e.id.starts_with("sample-food-"));
    let removed_food = before_food - data.nutrition_entries.len();

    removed_sessions + removed_food
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_v2_save_preserves_all_records() {
        let state = build_default_app_state();
        let json = export_backup_json(&state).expect("serialize");
        let (restored, counts) = import_backup_json(&json, None, false).expect("deserialize");
        assert_eq!(counts.exercises, state.exercises.len());
        assert_eq!(counts.routines, state.routines.len());
        assert_eq!(counts.sessions, state.sessions.len());
        assert_eq!(counts.sets, state.sets.len());
        assert_eq!(counts.nutrition_entries, state.nutrition_entries.len());
        assert_eq!(restored.nutrition_targets.calories, 2400);
        assert_eq!(restored.food_presets.len(), state.food_presets.len());
    }

    #[test]
    fn imports_v1_workout_only_json_from_web_pwa() {
        let v1_json = r#"{
          "version": 1,
          "exportedAt": "2026-12-11T10:00:00.000Z",
          "unit": "kg",
          "data": {
            "exercises": [{
              "id": "bb-bench-press",
              "name": "Barbell Bench Press",
              "category": "weighted",
              "equipment": "barbell",
              "primaryMuscle": "chest",
              "secondaryMuscles": ["shoulders"],
              "cues": ["Pin blades"],
              "commonMistake": "Bouncing",
              "media": [{"type": "svg", "src": "horizontal_push"}],
              "defaultProgression": {
                "targetSets": 3,
                "minReps": 8,
                "maxReps": 12,
                "weightIncrementKg": 2.5,
                "defaultStartKg": 40,
                "restSeconds": 120
              }
            }],
            "routines": [],
            "sessions": [{
              "id": "s1",
              "date": "2026-12-10",
              "routineName": "Push Day",
              "startedAt": 1796900000000.0,
              "completedAt": 1796902000000.0
            }],
            "sets": [{
              "id": "set1",
              "sessionId": "s1",
              "exerciseId": "bb-bench-press",
              "setNumber": 1,
              "weightKg": 62.5,
              "reps": 10,
              "completed": true
            }],
            "preferences": []
          }
        }"#;

        let (restored, counts) = import_backup_json(v1_json, None, false).expect("import v1");
        assert_eq!(counts.sessions, 1);
        assert_eq!(counts.sets, 1);
        assert_eq!(restored.sets[0].weight_kg, 62.5);
        assert_eq!(restored.food_presets.len(), 16);
        assert_eq!(restored.nutrition_targets.calories, 2400);
    }

    #[test]
    fn merge_mode_upserts_without_dropping_existing() {
        let mut base = build_default_app_state();
        let initial_sessions = base.sessions.len();
        base.sessions.truncate(1);
        let full = build_default_app_state();
        let full_json = export_backup_json(&full).expect("json");
        let (merged, _) = import_backup_json(&full_json, Some(&base), true).expect("merge");
        assert_eq!(merged.sessions.len(), initial_sessions);
    }
}
