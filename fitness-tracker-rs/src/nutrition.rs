use std::collections::HashMap;

use chrono::{Duration, Local, NaiveDate, Timelike};

use crate::models::{MealSlot, NutritionEntry, NutritionTargets};

#[derive(Debug, Clone, PartialEq)]
pub struct ScaledMacroResult {
    pub servings: f64,
    pub calories: u32,
    pub protein_g: f64,
    pub carbs_g: f64,
    pub fat_g: f64,
}

#[derive(Debug, Clone)]
pub struct DailyNutritionSummary {
    pub total_calories: u32,
    pub remaining_calories: i32,
    pub calorie_pct: u32,
    pub protein_g: f64,
    pub protein_pct: u32,
    pub carbs_g: f64,
    pub carbs_pct: u32,
    pub fat_g: f64,
    pub fat_pct: u32,
    pub water_ml: u32,
    pub water_pct: u32,
    pub by_meal_slot: HashMap<MealSlot, Vec<NutritionEntry>>,
}

pub fn round_macro(val: f64) -> f64 {
    let v = ((val * 10.0).round() / 10.0).max(0.0);
    if v.abs() < 1e-9 { 0.0 } else { v }
}

pub fn clamp_servings(servings: f64) -> f64 {
    let stepped = (servings * 4.0).round() / 4.0;
    stepped.clamp(0.25, 10.0)
}

pub fn scale_preset_macros(
    calories: u32,
    protein_g: f64,
    carbs_g: f64,
    fat_g: f64,
    servings: f64,
) -> ScaledMacroResult {
    let s = clamp_servings(servings);
    ScaledMacroResult {
        servings: s,
        calories: (calories as f64 * s).round().max(0.0) as u32,
        protein_g: round_macro(protein_g * s),
        carbs_g: round_macro(carbs_g * s),
        fat_g: round_macro(fat_g * s),
    }
}

pub fn estimate_calories_from_macros(protein_g: f64, carbs_g: f64, fat_g: f64) -> u32 {
    let p = protein_g.max(0.0);
    let c = carbs_g.max(0.0);
    let f = fat_g.max(0.0);
    (p * 4.0 + c * 4.0 + f * 9.0).round() as u32
}

fn to_pct(actual: f64, target: f64) -> u32 {
    if target <= 0.0 {
        return 0;
    }
    ((actual / target) * 100.0).round().clamp(0.0, 100.0) as u32
}

pub fn summarize_daily_nutrition(
    entries: &[NutritionEntry],
    targets: &NutritionTargets,
    water_ml: u32,
) -> DailyNutritionSummary {
    let mut by_meal_slot: HashMap<MealSlot, Vec<NutritionEntry>> = HashMap::new();
    for slot in MealSlot::ALL {
        by_meal_slot.insert(slot, Vec::new());
    }

    let mut ordered = entries.to_vec();
    ordered.sort_by_key(|e| e.created_at);

    let mut total_cal: u32 = 0;
    let mut p = 0.0;
    let mut c = 0.0;
    let mut f = 0.0;

    for e in ordered {
        total_cal = total_cal.saturating_add(e.calories);
        p += e.protein_g;
        c += e.carbs_g;
        f += e.fat_g;
        if let Some(list) = by_meal_slot.get_mut(&e.meal_slot) {
            list.push(e);
        }
    }

    let rp = round_macro(p);
    let rc = round_macro(c);
    let rf = round_macro(f);

    DailyNutritionSummary {
        total_calories: total_cal,
        remaining_calories: targets.calories as i32 - total_cal as i32,
        calorie_pct: to_pct(total_cal as f64, targets.calories as f64),
        protein_g: rp,
        protein_pct: to_pct(rp, targets.protein_g as f64),
        carbs_g: rc,
        carbs_pct: to_pct(rc, targets.carbs_g as f64),
        fat_g: rf,
        fat_pct: to_pct(rf, targets.fat_g as f64),
        water_ml,
        water_pct: to_pct(water_ml as f64, targets.water_ml as f64),
        by_meal_slot,
    }
}

pub fn today_iso_date() -> String {
    Local::now().date_naive().format("%Y-%m-%d").to_string()
}

pub fn shift_iso_date(date_str: &str, delta_days: i64) -> String {
    if let Ok(d) = NaiveDate::parse_from_str(date_str, "%Y-%m-%d") {
        (d + Duration::days(delta_days))
            .format("%Y-%m-%d")
            .to_string()
    } else {
        date_str.to_string()
    }
}

pub fn format_relative_date(date_str: &str) -> String {
    let today = Local::now().date_naive();
    let Ok(d) = NaiveDate::parse_from_str(date_str, "%Y-%m-%d") else {
        return date_str.to_string();
    };
    let diff = (today - d).num_days();
    if diff == 0 {
        "Today".to_string()
    } else if diff == 1 {
        "Yesterday".to_string()
    } else if (2..=7).contains(&diff) {
        format!("{diff} days ago")
    } else {
        d.format("%b %-d").to_string()
    }
}

pub fn format_duration_clock(total_seconds: i64) -> String {
    let s = total_seconds.max(0);
    let hours = s / 3600;
    let mins = (s % 3600) / 60;
    let secs = s % 60;
    if hours > 0 {
        format!("{hours}:{mins:02}:{secs:02}")
    } else {
        format!("{mins:02}:{secs:02}")
    }
}

pub fn infer_default_meal_slot() -> MealSlot {
    let hour = Local::now().hour();
    if hour < 11 {
        MealSlot::Breakfast
    } else if hour < 15 {
        MealSlot::Lunch
    } else if hour < 20 {
        MealSlot::Dinner
    } else {
        MealSlot::Snack
    }
}

pub fn fmt_thousands(n: i64) -> String {
    let neg = n < 0;
    let s = n.abs().to_string();
    let bytes = s.as_bytes();
    let mut out = String::new();
    for (idx, &b) in bytes.iter().enumerate() {
        if idx > 0 && (bytes.len() - idx).is_multiple_of(3) {
            out.push(',');
        }
        out.push(b as char);
    }
    if neg { format!("-{out}") } else { out }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nutrition_scaling_and_date_math_parity() {
        let s15 = scale_preset_macros(248, 46.0, 0.0, 5.4, 1.5);
        assert_eq!(s15.calories, 372);
        assert_eq!(s15.protein_g, 69.0);
        assert_eq!(s15.fat_g, 8.1);

        assert_eq!(estimate_calories_from_macros(40.0, 50.0, 10.0), 450);
        assert_eq!(shift_iso_date("2026-12-01", -1), "2026-11-30");
        assert_eq!(shift_iso_date("2026-12-31", 1), "2027-01-01");
        assert_eq!(fmt_thousands(2400), "2,400");

        let targets = NutritionTargets::default();
        let entry = NutritionEntry {
            id: "e1".into(),
            date: "2026-12-11".into(),
            meal_slot: MealSlot::Lunch,
            preset_id: None,
            name: "Bowl".into(),
            portion_label: "400g".into(),
            servings: 1.0,
            calories: 650,
            protein_g: 50.0,
            carbs_g: 78.0,
            fat_g: 14.0,
            created_at: 100,
            is_sample: None,
        };
        let summary = summarize_daily_nutrition(&[entry], &targets, 500);
        assert_eq!(summary.total_calories, 650);
        assert_eq!(summary.remaining_calories, 1750);
        assert_eq!(summary.water_pct, 20);
    }
}
