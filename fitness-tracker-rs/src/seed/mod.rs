mod nutrition;
mod talktofit;
mod workouts;

use chrono::{Duration, Local, TimeZone};

use crate::models::{AppStateData, Exercise, NutritionTargets, UserPreferences};

pub use nutrition::starter_food_presets;
pub use talktofit::hydrate_missing_catalog_exercises;
pub use workouts::{starter_exercises, starter_routines};

pub fn all_catalog_exercises() -> Vec<Exercise> {
    talktofit::build_combined_catalog_exercises(starter_exercises())
}

pub(crate) fn days_ago_timestamp(days_ago: i64, hour: u32, minute: u32) -> (String, i64) {
    let target_date = (Local::now().date_naive() - Duration::days(days_ago))
        .and_hms_opt(hour, minute, 0)
        .expect("valid local hms");
    let dt = Local
        .from_local_datetime(&target_date)
        .single()
        .unwrap_or_else(Local::now);
    (target_date.date().format("%Y-%m-%d").to_string(), dt.timestamp_millis())
}

pub fn build_default_app_state() -> AppStateData {
    let (sessions, sets) = workouts::starter_sample_workouts();
    let (nutrition_entries, hydration) = nutrition::starter_sample_nutrition();

    AppStateData {
        exercises: all_catalog_exercises(),
        routines: starter_routines(),
        sessions,
        sets,
        active_draft: None,
        preferences: UserPreferences::default(),
        food_presets: starter_food_presets(),
        nutrition_entries,
        nutrition_targets: NutritionTargets::default(),
        hydration,
    }
}
