use std::collections::{HashMap, HashSet};

use serde::Deserialize;

use crate::models::{
    EquipmentType, Exercise, ExerciseArchetype, ExerciseCategory, ExerciseMediaItem, MediaType,
    MuscleGroup, ProgressionRule, TalktoFitExerciseRef, TalktoFitMistake, TalktoFitMuscleShare,
};

const RAW_TALKTOFIT_CATALOG: &str = include_str!(concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../fitness-tracker/public/talktofit-data/catalog.json"
));

#[derive(Debug, Deserialize)]
struct RawTalktoFitEntry {
    id: String,
    name: String,
    muscles: Vec<TalktoFitMuscleShare>,
    mistakes: Vec<TalktoFitMistake>,
}

const STARTER_TO_TALKTOFIT_ID: &[(&str, &str)] = &[
    ("bb-bench-press", "barbell-bench-press"),
    ("db-incline-press", "dumbbell-incline-bench-press"),
    ("bw-pushup", "push-up"),
    ("bw-decline-pushup", "decline-push-up"),
    ("cable-chest-fly", "cable-pec-fly"),
    ("bb-row", "barbell-bent-over-row"),
    ("cable-lat-pulldown", "lat-pulldown"),
    ("cable-seated-row", "machine-seated-cable-row"),
    ("bw-pullup", "pull-ups"),
    ("bb-squat", "barbell-squat"),
    ("bb-rdl", "barbell-romanian-deadlift"),
    ("machine-leg-press", "machine-leg-press"),
    ("db-lunge", "dumbbell-alternating-forward-lunge"),
    ("bb-ohp", "barbell-overhead-press"),
    ("db-lateral-raise", "dumbbell-lateral-raise"),
    ("db-bicep-curl", "dumbbell-curl"),
    ("cable-tricep-pushdown", "cable-rope-pushdown"),
    ("bw-hanging-leg-raise", "hanging-leg-raise"),
    ("cable-crunch", "kneeling-cable-crunch"),
];

fn starter_mapping(id: &str) -> Option<&'static str> {
    STARTER_TO_TALKTOFIT_ID
        .iter()
        .find(|(starter_id, _)| *starter_id == id)
        .map(|(_, ttf_id)| *ttf_id)
}

fn map_muscle_name(name: &str) -> MuscleGroup {
    match name {
        "Chest" => MuscleGroup::Chest,
        "Lats" | "Upper Back" | "Lower Back" | "Traps" => MuscleGroup::Back,
        "Quads" | "Glutes" | "Hamstrings" | "Calves" | "Adductors" | "Abductors"
        | "Hip Flexors" | "Tibialis" => MuscleGroup::Legs,
        "Front Delts" | "Side Delts" | "Rear Delts" | "Neck" => MuscleGroup::Shoulders,
        "Biceps" | "Triceps" | "Forearms" => MuscleGroup::Arms,
        "Core" | "Obliques" => MuscleGroup::Core,
        _ => MuscleGroup::Core,
    }
}

fn infer_equipment(id: &str, name: &str) -> EquipmentType {
    let hay = format!("{id} {name}").to_ascii_lowercase();
    if hay.contains("barbell")
        || hay.contains("ez-bar")
        || hay.contains("ez bar")
        || hay.contains("trap-bar")
        || hay.contains("trap bar")
        || hay.contains("landmine")
    {
        EquipmentType::Barbell
    } else if hay.contains("dumbbell")
        || hay.contains("kettlebell")
        || hay.contains("plate")
        || hay.contains("medicine-ball")
        || hay.contains("medicine ball")
    {
        EquipmentType::Dumbbell
    } else if hay.contains("cable")
        || hay.contains("pulley")
        || hay.contains("band")
        || hay.contains("trx")
        || hay.contains("suspension")
    {
        EquipmentType::Cable
    } else if hay.contains("machine")
        || hay.contains("smith")
        || hay.contains("sled")
        || hay.contains("hack")
        || hay.contains("leg-press")
        || hay.contains("leg press")
        || hay.contains("pulldown")
        || hay.contains("pec-deck")
        || hay.contains("pec deck")
        || hay.contains("seated-row")
        || hay.contains("seated row")
        || hay.contains("assisted")
        || hay.contains("treadmill")
        || hay.contains("bike")
        || hay.contains("rower")
        || hay.contains("elliptical")
        || hay.contains("stair")
    {
        EquipmentType::Machine
    } else {
        EquipmentType::Bodyweight
    }
}

fn infer_archetype(id: &str, name: &str, primary: MuscleGroup) -> ExerciseArchetype {
    let hay = format!("{id} {name}").to_ascii_lowercase();
    if hay.contains("squat") {
        ExerciseArchetype::Squat
    } else if hay.contains("deadlift")
        || hay.contains("rdl")
        || hay.contains("hip-thrust")
        || hay.contains("good-morning")
    {
        ExerciseArchetype::Hinge
    } else if hay.contains("lunge") || hay.contains("split-squat") || hay.contains("step-up") {
        ExerciseArchetype::Lunge
    } else if hay.contains("incline") && hay.contains("press") {
        ExerciseArchetype::InclinePush
    } else if hay.contains("pull-up") || hay.contains("pulldown") || hay.contains("chin-up") {
        ExerciseArchetype::VerticalPull
    } else if hay.contains("row") {
        ExerciseArchetype::HorizontalPull
    } else if hay.contains("curl") {
        ExerciseArchetype::ArmCurl
    } else if hay.contains("tricep") || hay.contains("pushdown") || hay.contains("extension") {
        ExerciseArchetype::TricepExt
    } else if hay.contains("leg-raise") || hay.contains("knee-raise") {
        ExerciseArchetype::LegRaise
    } else if hay.contains("overhead") || hay.contains("shoulder-press") {
        ExerciseArchetype::VerticalPush
    } else {
        primary.default_archetype()
    }
}

fn default_progression_for(equipment: EquipmentType) -> ProgressionRule {
    match equipment {
        EquipmentType::Barbell => ProgressionRule {
            target_sets: 3,
            min_reps: 6,
            max_reps: 10,
            weight_increment_kg: 2.5,
            default_start_kg: 30.0,
            rest_seconds: 120,
            next_exercise_id: None,
        },
        EquipmentType::Dumbbell => ProgressionRule {
            target_sets: 3,
            min_reps: 8,
            max_reps: 12,
            weight_increment_kg: 2.0,
            default_start_kg: 10.0,
            rest_seconds: 90,
            next_exercise_id: None,
        },
        EquipmentType::Cable | EquipmentType::Machine => ProgressionRule {
            target_sets: 3,
            min_reps: 8,
            max_reps: 12,
            weight_increment_kg: 2.5,
            default_start_kg: 20.0,
            rest_seconds: 90,
            next_exercise_id: None,
        },
        EquipmentType::Bodyweight => ProgressionRule {
            target_sets: 3,
            min_reps: 8,
            max_reps: 15,
            weight_increment_kg: 0.0,
            default_start_kg: 0.0,
            rest_seconds: 75,
            next_exercise_id: None,
        },
    }
}

pub fn build_combined_catalog_exercises(starters: Vec<Exercise>) -> Vec<Exercise> {
    let entries: Vec<RawTalktoFitEntry> =
        serde_json::from_str(RAW_TALKTOFIT_CATALOG).expect("valid TalktoFit catalog.json");
    let by_ttf_id: HashMap<&str, &RawTalktoFitEntry> =
        entries.iter().map(|e| (e.id.as_str(), e)).collect();

    let mut used_ttf_ids = HashSet::new();
    let mut out = Vec::with_capacity(entries.len());

    for mut ex in starters {
        if let Some(mapped_id) = starter_mapping(&ex.id) {
            if let Some(entry) = by_ttf_id.get(mapped_id) {
                used_ttf_ids.insert(entry.id.as_str());
                ex.talktofit = Some(TalktoFitExerciseRef {
                    id: entry.id.clone(),
                    muscles: entry.muscles.clone(),
                    mistakes: entry.mistakes.clone(),
                });
            }
        }
        out.push(ex);
    }

    for entry in &entries {
        if used_ttf_ids.contains(entry.id.as_str()) {
            continue;
        }

        let mut sorted_muscles = entry.muscles.clone();
        sorted_muscles.sort_by(|a, b| b.share.total_cmp(&a.share));

        let primary_muscle = sorted_muscles
            .first()
            .map(|m| map_muscle_name(&m.name))
            .unwrap_or(MuscleGroup::Core);

        let mut secondary_muscles = Vec::new();
        for m in sorted_muscles.iter().skip(1) {
            let mapped = map_muscle_name(&m.name);
            if mapped != primary_muscle && !secondary_muscles.contains(&mapped) {
                secondary_muscles.push(mapped);
            }
        }

        let equipment = infer_equipment(&entry.id, &entry.name);
        let category = if equipment == EquipmentType::Bodyweight {
            ExerciseCategory::Bodyweight
        } else {
            ExerciseCategory::Weighted
        };
        let archetype = infer_archetype(&entry.id, &entry.name, primary_muscle);

        let target_list = sorted_muscles
            .iter()
            .map(|m| format!("{} ({}%)", m.name, (m.share * 100.0).round() as i32))
            .collect::<Vec<_>>()
            .join(", ");

        let cue_primary = if target_list.is_empty() {
            "Maintain controlled posture throughout the movement.".to_string()
        } else {
            format!("Focus on target muscles: {target_list}.")
        };

        let common_mistake = if entry.mistakes.is_empty() {
            "Rushing repetitions with momentum instead of controlled form.".to_string()
        } else {
            entry
                .mistakes
                .iter()
                .map(|m| m.label.as_str())
                .collect::<Vec<_>>()
                .join(" • ")
        };

        out.push(Exercise {
            id: format!("ttf-{}", entry.id),
            name: entry.name.clone(),
            category,
            equipment,
            primary_muscle,
            secondary_muscles,
            cues: vec![
                cue_primary,
                "Use smooth eccentric control and full range of motion — check Common Mistakes below.".to_string(),
            ],
            common_mistake,
            media: vec![ExerciseMediaItem {
                media_type: MediaType::Svg,
                src: archetype.as_str().to_string(),
                caption: Some(entry.name.clone()),
            }],
            default_progression: default_progression_for(equipment),
            is_custom: None,
            talktofit: Some(TalktoFitExerciseRef {
                id: entry.id.clone(),
                muscles: entry.muscles.clone(),
                mistakes: entry.mistakes.clone(),
            }),
        });
    }

    out
}

pub fn enriched_starter_exercises(mut starters: Vec<Exercise>) -> Vec<Exercise> {
    let entries: Vec<RawTalktoFitEntry> =
        serde_json::from_str(RAW_TALKTOFIT_CATALOG).expect("valid TalktoFit catalog.json");
    let by_ttf_id: HashMap<&str, &RawTalktoFitEntry> =
        entries.iter().map(|e| (e.id.as_str(), e)).collect();

    for ex in &mut starters {
        if let Some(mapped_id) = starter_mapping(&ex.id) {
            if let Some(entry) = by_ttf_id.get(mapped_id) {
                ex.talktofit = Some(TalktoFitExerciseRef {
                    id: entry.id.clone(),
                    muscles: entry.muscles.clone(),
                    mistakes: entry.mistakes.clone(),
                });
            }
        }
    }

    starters
}

pub fn cached_full_catalog() -> &'static [Exercise] {
    static FULL_CATALOG: std::sync::OnceLock<Vec<Exercise>> = std::sync::OnceLock::new();
    FULL_CATALOG
        .get_or_init(|| build_combined_catalog_exercises(crate::seed::starter_exercises()))
        .as_slice()
}

pub fn backfill_talktofit_metadata(existing: &mut [Exercise], catalog: &[Exercise]) {
    let by_catalog_id: HashMap<&str, &Exercise> =
        catalog.iter().map(|e| (e.id.as_str(), e)).collect();

    for ex in existing.iter_mut() {
        if ex.talktofit.is_none() {
            if let Some(cat) = by_catalog_id.get(ex.id.as_str()) {
                if cat.talktofit.is_some() {
                    ex.talktofit = cat.talktofit.clone();
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::seed::starter_exercises;

    #[test]
    fn talktofit_starters_and_catalog_match_expected_counts() {
        let starters = enriched_starter_exercises(starter_exercises());
        assert_eq!(starters.len(), 19);
        assert!(starters.iter().all(|e| e.talktofit.is_some()));

        let all = cached_full_catalog();
        assert_eq!(all.len(), 680);

        let ids: HashSet<&str> = all.iter().map(|e| e.id.as_str()).collect();
        assert_eq!(ids.len(), 680);

        let ttf_ids: HashSet<&str> = all
            .iter()
            .filter_map(|e| e.talktofit.as_ref().map(|t| t.id.as_str()))
            .collect();
        assert_eq!(ttf_ids.len(), 680);

        for (starter_id, expected_ttf) in STARTER_TO_TALKTOFIT_ID {
            let ex = starters
                .iter()
                .find(|e| e.id == *starter_id)
                .expect("starter exercise exists");
            assert_eq!(
                ex.talktofit.as_ref().map(|t| t.id.as_str()),
                Some(*expected_ttf)
            );
        }
    }
}
