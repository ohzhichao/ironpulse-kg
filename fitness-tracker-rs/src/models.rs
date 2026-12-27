use serde::{Deserialize, Deserializer, Serialize};

fn de_i64_or_f64<'de, D>(deserializer: D) -> Result<i64, D::Error>
where
    D: Deserializer<'de>,
{
    let val = serde_json::Value::deserialize(deserializer)?;
    match val {
        serde_json::Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                Ok(i)
            } else if let Some(f) = n.as_f64() {
                Ok(f.round() as i64)
            } else {
                Err(serde::de::Error::custom("invalid number for i64"))
            }
        }
        _ => Err(serde::de::Error::custom("expected number for i64")),
    }
}

fn de_opt_i64_or_f64<'de, D>(deserializer: D) -> Result<Option<i64>, D::Error>
where
    D: Deserializer<'de>,
{
    let opt = Option::<serde_json::Value>::deserialize(deserializer)?;
    match opt {
        None | Some(serde_json::Value::Null) => Ok(None),
        Some(serde_json::Value::Number(n)) => {
            if let Some(i) = n.as_i64() {
                Ok(Some(i))
            } else if let Some(f) = n.as_f64() {
                Ok(Some(f.round() as i64))
            } else {
                Err(serde::de::Error::custom("invalid number for Option<i64>"))
            }
        }
        _ => Err(serde::de::Error::custom("expected number or null for Option<i64>")),
    }
}

fn de_u32_or_f64<'de, D>(deserializer: D) -> Result<u32, D::Error>
where
    D: Deserializer<'de>,
{
    let val = serde_json::Value::deserialize(deserializer)?;
    match val {
        serde_json::Value::Number(n) => {
            if let Some(u) = n.as_u64() {
                Ok(u as u32)
            } else if let Some(f) = n.as_f64() {
                Ok(f.max(0.0).round() as u32)
            } else {
                Err(serde::de::Error::custom("invalid number for u32"))
            }
        }
        _ => Err(serde::de::Error::custom("expected number for u32")),
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MuscleGroup {
    Chest,
    Back,
    Legs,
    Shoulders,
    Arms,
    Core,
}

impl MuscleGroup {
    pub const ALL: [MuscleGroup; 6] = [
        MuscleGroup::Chest,
        MuscleGroup::Back,
        MuscleGroup::Legs,
        MuscleGroup::Shoulders,
        MuscleGroup::Arms,
        MuscleGroup::Core,
    ];

    pub fn label(self) -> &'static str {
        match self {
            MuscleGroup::Chest => "Chest",
            MuscleGroup::Back => "Back",
            MuscleGroup::Legs => "Legs",
            MuscleGroup::Shoulders => "Shoulders",
            MuscleGroup::Arms => "Arms",
            MuscleGroup::Core => "Core",
        }
    }

    pub fn default_archetype(self) -> ExerciseArchetype {
        match self {
            MuscleGroup::Chest => ExerciseArchetype::HorizontalPush,
            MuscleGroup::Back => ExerciseArchetype::HorizontalPull,
            MuscleGroup::Legs => ExerciseArchetype::Squat,
            MuscleGroup::Shoulders => ExerciseArchetype::VerticalPush,
            MuscleGroup::Arms => ExerciseArchetype::ArmCurl,
            MuscleGroup::Core => ExerciseArchetype::CorePlank,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExerciseCategory {
    Weighted,
    Bodyweight,
}

impl ExerciseCategory {
    pub fn label(self) -> &'static str {
        match self {
            ExerciseCategory::Weighted => "Weighted (kg)",
            ExerciseCategory::Bodyweight => "Bodyweight",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EquipmentType {
    Barbell,
    Dumbbell,
    Cable,
    Machine,
    Bodyweight,
}

impl EquipmentType {
    pub const WEIGHTED_CHOICES: [EquipmentType; 4] = [
        EquipmentType::Barbell,
        EquipmentType::Dumbbell,
        EquipmentType::Cable,
        EquipmentType::Machine,
    ];

    pub fn label(self) -> &'static str {
        match self {
            EquipmentType::Barbell => "Barbell",
            EquipmentType::Dumbbell => "Dumbbell",
            EquipmentType::Cable => "Cable",
            EquipmentType::Machine => "Machine",
            EquipmentType::Bodyweight => "Bodyweight",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExerciseArchetype {
    Squat,
    Hinge,
    HorizontalPush,
    InclinePush,
    VerticalPush,
    HorizontalPull,
    VerticalPull,
    Lunge,
    ArmCurl,
    TricepExt,
    CorePlank,
    LegRaise,
}

impl ExerciseArchetype {
    pub fn from_str_code(s: &str) -> Self {
        match s {
            "squat" => ExerciseArchetype::Squat,
            "hinge" => ExerciseArchetype::Hinge,
            "horizontal_push" => ExerciseArchetype::HorizontalPush,
            "incline_push" => ExerciseArchetype::InclinePush,
            "vertical_push" => ExerciseArchetype::VerticalPush,
            "horizontal_pull" => ExerciseArchetype::HorizontalPull,
            "vertical_pull" => ExerciseArchetype::VerticalPull,
            "lunge" => ExerciseArchetype::Lunge,
            "arm_curl" => ExerciseArchetype::ArmCurl,
            "tricep_ext" => ExerciseArchetype::TricepExt,
            "core_plank" => ExerciseArchetype::CorePlank,
            "leg_raise" => ExerciseArchetype::LegRaise,
            _ => ExerciseArchetype::HorizontalPush,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            ExerciseArchetype::Squat => "squat",
            ExerciseArchetype::Hinge => "hinge",
            ExerciseArchetype::HorizontalPush => "horizontal_push",
            ExerciseArchetype::InclinePush => "incline_push",
            ExerciseArchetype::VerticalPush => "vertical_push",
            ExerciseArchetype::HorizontalPull => "horizontal_pull",
            ExerciseArchetype::VerticalPull => "vertical_pull",
            ExerciseArchetype::Lunge => "lunge",
            ExerciseArchetype::ArmCurl => "arm_curl",
            ExerciseArchetype::TricepExt => "tricep_ext",
            ExerciseArchetype::CorePlank => "core_plank",
            ExerciseArchetype::LegRaise => "leg_raise",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MediaType {
    Image,
    Svg,
    Gif,
    Video,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExerciseMediaItem {
    #[serde(rename = "type")]
    pub media_type: MediaType,
    pub src: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub caption: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressionRule {
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub target_sets: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub min_reps: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub max_reps: u32,
    pub weight_increment_kg: f64,
    pub default_start_kg: f64,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub rest_seconds: u32,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub next_exercise_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TalktoFitMuscleShare {
    pub name: String,
    pub share: f64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TalktoFitMistake {
    pub id: String,
    pub region: String,
    pub label: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TalktoFitExerciseRef {
    pub id: String,
    #[serde(default)]
    pub muscles: Vec<TalktoFitMuscleShare>,
    #[serde(default)]
    pub mistakes: Vec<TalktoFitMistake>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Exercise {
    pub id: String,
    pub name: String,
    pub category: ExerciseCategory,
    pub equipment: EquipmentType,
    pub primary_muscle: MuscleGroup,
    #[serde(default)]
    pub secondary_muscles: Vec<MuscleGroup>,
    #[serde(default)]
    pub cues: Vec<String>,
    #[serde(default)]
    pub common_mistake: String,
    #[serde(default)]
    pub media: Vec<ExerciseMediaItem>,
    pub default_progression: ProgressionRule,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_custom: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub talktofit: Option<TalktoFitExerciseRef>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineExerciseConfig {
    pub exercise_id: String,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub target_sets: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineTemplate {
    pub id: String,
    pub name: String,
    pub subtitle: String,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub order: u32,
    pub exercises: Vec<RoutineExerciseConfig>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkoutSession {
    pub id: String,
    pub date: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routine_id: Option<String>,
    pub routine_name: String,
    #[serde(deserialize_with = "de_i64_or_f64")]
    pub started_at: i64,
    #[serde(default, deserialize_with = "de_opt_i64_or_f64", skip_serializing_if = "Option::is_none")]
    pub completed_at: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_sample: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkoutSet {
    pub id: String,
    pub session_id: String,
    pub exercise_id: String,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub set_number: u32,
    pub weight_kg: f64,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub reps: u32,
    pub completed: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_warmup: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveDraftExercise {
    pub exercise_id: String,
    pub sets: Vec<WorkoutSet>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveWorkoutDraft {
    pub id: String,
    pub session_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub routine_id: Option<String>,
    pub routine_name: String,
    #[serde(deserialize_with = "de_i64_or_f64")]
    pub started_at: i64,
    pub exercises: Vec<ActiveDraftExercise>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub enum WeightUnit {
    #[default]
    #[serde(rename = "kg")]
    Kg,
}

impl WeightUnit {
    pub const fn as_str(self) -> &'static str {
        match self {
            WeightUnit::Kg => "kg",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserPreferences {
    pub id: String,
    pub unit: WeightUnit,
    pub default_barbell_kg: f64,
    pub auto_start_rest_timer: bool,
}

impl Default for UserPreferences {
    fn default() -> Self {
        Self {
            id: "prefs".to_string(),
            unit: WeightUnit::Kg,
            default_barbell_kg: 20.0,
            auto_start_rest_timer: true,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MealSlot {
    Breakfast,
    Lunch,
    Dinner,
    Snack,
}

impl MealSlot {
    pub const ALL: [MealSlot; 4] = [
        MealSlot::Breakfast,
        MealSlot::Lunch,
        MealSlot::Dinner,
        MealSlot::Snack,
    ];

    pub fn label(self) -> &'static str {
        match self {
            MealSlot::Breakfast => "Breakfast",
            MealSlot::Lunch => "Lunch",
            MealSlot::Dinner => "Dinner",
            MealSlot::Snack => "Snack",
        }
    }

    pub fn as_csv(self) -> &'static str {
        match self {
            MealSlot::Breakfast => "breakfast",
            MealSlot::Lunch => "lunch",
            MealSlot::Dinner => "dinner",
            MealSlot::Snack => "snack",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum FoodCategory {
    Protein,
    Meals,
    Carbs,
    FatsSnacks,
}

impl FoodCategory {
    pub fn label(self) -> &'static str {
        match self {
            FoodCategory::Protein => "High Protein",
            FoodCategory::Meals => "Saved Meals",
            FoodCategory::Carbs => "Carbs & Fruit",
            FoodCategory::FatsSnacks => "Snacks & Fats",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FoodPreset {
    pub id: String,
    pub name: String,
    pub portion_label: String,
    pub category: FoodCategory,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub calories: u32,
    pub protein_g: f64,
    pub carbs_g: f64,
    pub fat_g: f64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_favorite: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_custom: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NutritionEntry {
    pub id: String,
    pub date: String,
    pub meal_slot: MealSlot,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preset_id: Option<String>,
    pub name: String,
    pub portion_label: String,
    pub servings: f64,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub calories: u32,
    pub protein_g: f64,
    pub carbs_g: f64,
    pub fat_g: f64,
    #[serde(deserialize_with = "de_i64_or_f64")]
    pub created_at: i64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_sample: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NutritionTargets {
    pub id: String,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub calories: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub protein_g: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub carbs_g: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub fat_g: u32,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub water_ml: u32,
}

impl Default for NutritionTargets {
    fn default() -> Self {
        Self {
            id: "targets".to_string(),
            calories: 2400,
            protein_g: 160,
            carbs_g: 250,
            fat_g: 75,
            water_ml: 2500,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HydrationLog {
    pub date: String,
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub water_ml: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupData {
    pub exercises: Vec<Exercise>,
    pub routines: Vec<RoutineTemplate>,
    pub sessions: Vec<WorkoutSession>,
    pub sets: Vec<WorkoutSet>,
    #[serde(default)]
    pub preferences: Vec<UserPreferences>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub food_presets: Option<Vec<FoodPreset>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub nutrition_entries: Option<Vec<NutritionEntry>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub nutrition_targets: Option<Vec<NutritionTargets>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hydration: Option<Vec<HydrationLog>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub active_draft: Option<Vec<ActiveWorkoutDraft>>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupPayload {
    #[serde(deserialize_with = "de_u32_or_f64")]
    pub version: u32,
    pub exported_at: String,
    pub unit: WeightUnit,
    pub data: BackupData,
}

#[derive(Debug, Clone)]
pub struct AppStateData {
    pub exercises: Vec<Exercise>,
    pub routines: Vec<RoutineTemplate>,
    pub sessions: Vec<WorkoutSession>,
    pub sets: Vec<WorkoutSet>,
    pub active_draft: Option<ActiveWorkoutDraft>,
    pub preferences: UserPreferences,
    pub food_presets: Vec<FoodPreset>,
    pub nutrition_entries: Vec<NutritionEntry>,
    pub nutrition_targets: NutritionTargets,
    pub hydration: Vec<HydrationLog>,
}
