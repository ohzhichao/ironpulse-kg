mod nutrition;
mod talktofit;
mod workouts;

use chrono::{Duration, Local, TimeZone};

use crate::models::{AppStateData, NutritionTargets, UserPreferences};

pub use nutrition::starter_food_presets;
pub use talktofit::{backfill_talktofit_metadata, cached_full_catalog, enriched_starter_exercises};
pub use workouts::{starter_exercises, starter_routines};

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
        exercises: enriched_starter_exercises(starter_exercises()),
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
