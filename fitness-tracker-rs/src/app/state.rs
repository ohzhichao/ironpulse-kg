use std::collections::{HashMap, HashSet};
use std::time::Instant;

use crate::models::{
    EquipmentType, ExerciseCategory, FoodCategory, MealSlot, MuscleGroup, NutritionTargets,
    RoutineExerciseConfig,
};
use crate::nutrition::{infer_default_meal_slot, today_iso_date};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum MainTab {
    Train,
    Exercises,
    History,
    Food,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChartMetric {
    TopKg,
    Est1Rm,
    VolumeKg,
    MaxReps,
    TotalReps,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RangePreset {
    Last5,
    Last10,
    All,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FoodFilter {
    Favorites,
    All,
    Category(FoodCategory),
}

pub struct RestTimerState {
    pub seconds_left: i64,
    pub last_tick: Instant,
    pub exercise_name: String,
    pub last_logged: Option<(String, String)>,
}

pub struct ToastState {
    pub message: String,
    pub expires_at: Instant,
}

#[derive(Default)]
pub struct TrainUiState {
    pub show_routine_builder: bool,
    pub builder_name: String,
    pub builder_configs: Vec<RoutineExerciseConfig>,
    pub confirm_delete_routine_id: Option<String>,
}

#[derive(Default)]
pub struct ActiveWorkoutUiState {
    pub selected_set_ids: HashMap<String, String>,
    pub open_media_ids: HashSet<String>,
    pub media_motion_mode: HashMap<String, bool>,
    pub show_weighted_bw: HashSet<String>,
    pub confirm_discard_workout: bool,
    pub confirm_remove_active_ex_id: Option<String>,
    pub show_add_exercise_modal: bool,
    pub picker_muscle: Option<MuscleGroup>,
    pub picker_query: String,
    pub show_finish_modal: bool,
    pub finish_notes: String,
}

pub struct LibraryUiState {
    pub lib_muscle: Option<MuscleGroup>,
    pub lib_query: String,
    pub open_rule_ids: HashSet<String>,
    pub open_media_ids: HashSet<String>,
    pub media_motion_mode: HashMap<String, bool>,
    pub show_create_exercise_modal: bool,
    pub new_ex_name: String,
    pub new_ex_muscle: MuscleGroup,
    pub new_ex_category: ExerciseCategory,
    pub new_ex_equipment: EquipmentType,
    pub new_ex_start_kg: f64,
    pub new_ex_increment_kg: f64,
    pub new_ex_cue: String,
}

impl Default for LibraryUiState {
    fn default() -> Self {
        Self {
            lib_muscle: None,
            lib_query: String::new(),
            open_rule_ids: HashSet::new(),
            open_media_ids: HashSet::new(),
            media_motion_mode: HashMap::new(),
            show_create_exercise_modal: false,
            new_ex_name: String::new(),
            new_ex_muscle: MuscleGroup::Chest,
            new_ex_category: ExerciseCategory::Weighted,
            new_ex_equipment: EquipmentType::Dumbbell,
            new_ex_start_kg: 12.0,
            new_ex_increment_kg: 2.0,
            new_ex_cue: String::new(),
        }
    }
}

pub struct HistoryUiState {
    pub chart_exercise_id: String,
    pub chart_metric: ChartMetric,
    pub chart_range: RangePreset,
    pub chart_selected_session_id: Option<String>,
    pub confirm_clear_sample: bool,
    pub confirm_delete_session_id: Option<String>,
}

impl Default for HistoryUiState {
    fn default() -> Self {
        Self {
            chart_exercise_id: String::new(),
            chart_metric: ChartMetric::TopKg,
            chart_range: RangePreset::Last10,
            chart_selected_session_id: None,
            confirm_clear_sample: false,
            confirm_delete_session_id: None,
        }
    }
}

pub struct NutritionUiState {
    pub food_date: String,
    pub selected_slot: MealSlot,
    pub portion_multiplier: f64,
    pub food_filter: FoodFilter,
    pub food_search: String,
    pub show_custom_macro_modal: bool,
    pub custom_food_name: String,
    pub custom_protein: f64,
    pub custom_carbs: f64,
    pub custom_fat: f64,
    pub custom_calories: u32,
    pub save_custom_favorite: bool,
    pub show_targets_modal: bool,
    pub draft_targets: NutritionTargets,
}

impl NutritionUiState {
    pub fn new(initial_targets: NutritionTargets) -> Self {
        Self {
            food_date: today_iso_date(),
            selected_slot: infer_default_meal_slot(),
            portion_multiplier: 1.0,
            food_filter: FoodFilter::Favorites,
            food_search: String::new(),
            show_custom_macro_modal: false,
            custom_food_name: "Quick Meal".to_string(),
            custom_protein: 30.0,
            custom_carbs: 40.0,
            custom_fat: 12.0,
            custom_calories: 388,
            save_custom_favorite: false,
            show_targets_modal: false,
            draft_targets: initial_targets,
        }
    }
}

pub struct GoalPreset {
    pub label: &'static str,
    pub calories: u32,
    pub protein_g: u32,
    pub carbs_g: u32,
    pub fat_g: u32,
    pub water_ml: u32,
}

pub const NUTRITION_GOAL_PRESETS: [GoalPreset; 3] = [
    GoalPreset {
        label: "Cut • 2000 kcal",
        calories: 2000,
        protein_g: 165,
        carbs_g: 190,
        fat_g: 65,
        water_ml: 2500,
    },
    GoalPreset {
        label: "Maintain • 2400 kcal",
        calories: 2400,
        protein_g: 160,
        carbs_g: 250,
        fat_g: 75,
        water_ml: 2500,
    },
    GoalPreset {
        label: "Lean Bulk • 2800 kcal",
        calories: 2800,
        protein_g: 170,
        carbs_g: 335,
        fat_g: 85,
        water_ml: 3000,
    },
];
