#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod app;
mod media;
mod models;
mod nutrition;
mod progression;
mod records;
mod seed;
mod storage;
mod theme;

use std::path::PathBuf;
use std::process::ExitCode;
use std::sync::Arc;

use eframe::egui;

fn build_programmatic_icon() -> egui::IconData {
    let w = 32_u32;
    let h = 32_u32;
    let mut rgba = vec![0_u8; (w * h * 4) as usize];
    for y in 0..h {
        for x in 0..w {
            let idx = ((y * w + x) * 4) as usize;
            let in_pulse_bar = (6..=25).contains(&x) && (14..=17).contains(&y);
            let left_plate = (7..=10).contains(&x) && (10..=21).contains(&y);
            let right_plate = (21..=24).contains(&x) && (10..=21).contains(&y);
            if in_pulse_bar || left_plate || right_plate {
                // Signal Emerald (#27bf79)
                rgba[idx] = 39;
                rgba[idx + 1] = 191;
                rgba[idx + 2] = 121;
                rgba[idx + 3] = 255;
            } else {
                // Warm Graphite (#14171c)
                rgba[idx] = 20;
                rgba[idx + 1] = 23;
                rgba[idx + 2] = 28;
                rgba[idx + 3] = 255;
            }
        }
    }
    egui::IconData {
        rgba,
        width: w,
        height: h,
    }
}

fn handle_cli_args() -> Option<ExitCode> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--export-default-save" => {
                let Some(out_path) = args.get(i + 1) else {
                    eprintln!("Missing output path after --export-default-save");
                    return Some(ExitCode::from(2));
                };
                let state = seed::build_default_app_state();
                match storage::export_backup_json(&state)
                    .and_then(|json| std::fs::write(out_path, json).map_err(|e| e.to_string()))
                {
                    Ok(()) => {
                        println!("Exported default IronPulse v2 JSON save to {out_path}");
                        return Some(ExitCode::SUCCESS);
                    }
                    Err(err) => {
                        eprintln!("Failed to export default save: {err}");
                        return Some(ExitCode::from(1));
                    }
                }
            }
            "--verify-import" => {
                let Some(in_path) = args.get(i + 1) else {
                    eprintln!("Missing file path after --verify-import");
                    return Some(ExitCode::from(2));
                };
                let raw = match std::fs::read_to_string(in_path) {
                    Ok(s) => s,
                    Err(e) => {
                        eprintln!("Failed to read {in_path}: {e}");
                        return Some(ExitCode::from(1));
                    }
                };
                match storage::import_backup_json(&raw, None, false) {
                    Ok((state, counts)) => {
                        let summary = serde_json::json!({
                            "ok": true,
                            "exercises": counts.exercises,
                            "routines": counts.routines,
                            "sessions": counts.sessions,
                            "sets": counts.sets,
                            "nutritionEntries": counts.nutrition_entries,
                            "hasActiveDraft": state.active_draft.is_some(),
                            "unit": state.preferences.unit.as_str(),
                        });
                        println!("{summary}");
                        return Some(ExitCode::SUCCESS);
                    }
                    Err(err) => {
                        eprintln!("Invalid save file: {err}");
                        return Some(ExitCode::from(1));
                    }
                }
            }
            "--dump-contracts" => {
                let state = seed::build_default_app_state();
                let catalog = seed::cached_full_catalog();
                let bench = state
                    .exercises
                    .iter()
                    .find(|e| e.id == "bb-bench-press")
                    .expect("starter bench press");
                let pushup = state
                    .exercises
                    .iter()
                    .find(|e| e.id == "bw-pushup")
                    .expect("starter pushup");

                let mk_sess = |id: &str, date: &str, ts: i64| models::WorkoutSession {
                    id: id.into(),
                    date: date.into(),
                    routine_id: Some("routine-push".into()),
                    routine_name: "Push Day".into(),
                    started_at: ts,
                    completed_at: Some(ts + 2_400_000),
                    notes: None,
                    is_sample: None,
                };
                let mk_set = |id: &str, sid: &str, ex_id: &str, num: u32, w: f64, reps: u32| {
                    models::WorkoutSet {
                        id: id.into(),
                        session_id: sid.into(),
                        exercise_id: ex_id.into(),
                        set_number: num,
                        weight_kg: w,
                        reps,
                        completed: true,
                        is_warmup: None,
                    }
                };

                let s1 = mk_sess("cs1", "2026-12-01", 1000);
                let s2 = mk_sess("cs2", "2026-12-05", 2000);
                let status_str = |st: progression::ProgressionStatus| match st {
                    progression::ProgressionStatus::FirstTime => "first_time",
                    progression::ProgressionStatus::LevelUp => "level_up",
                    progression::ProgressionStatus::BuildReps => "build_reps",
                    progression::ProgressionStatus::Hold => "hold",
                    progression::ProgressionStatus::DeloadSuggested => "deload_suggested",
                    progression::ProgressionStatus::UpgradeVariation => "upgrade_variation",
                };
                let pack_sug = |sug: progression::ProgressionSuggestion| {
                    serde_json::json!({
                        "status": status_str(sug.status),
                        "suggestedWeightKg": sug.suggested_weight_kg,
                        "suggestedReps": sug.suggested_reps,
                        "deloadWeightKg": sug.deload_weight_kg,
                        "nextExerciseId": sug.next_exercise_id,
                    })
                };

                let progression_vectors = serde_json::json!({
                    "first_time": pack_sug(progression::calculate_progression_suggestion(bench, &[], &[])),
                    "level_up": pack_sug(progression::calculate_progression_suggestion(
                        bench,
                        std::slice::from_ref(&s1),
                        &[
                            mk_set("a1", "cs1", "bb-bench-press", 1, 60.0, 12),
                            mk_set("a2", "cs1", "bb-bench-press", 2, 60.0, 12),
                            mk_set("a3", "cs1", "bb-bench-press", 3, 60.0, 12),
                        ],
                    )),
                    "build_reps": pack_sug(progression::calculate_progression_suggestion(
                        bench,
                        std::slice::from_ref(&s1),
                        &[
                            mk_set("b1", "cs1", "bb-bench-press", 1, 60.0, 10),
                            mk_set("b2", "cs1", "bb-bench-press", 2, 60.0, 9),
                            mk_set("b3", "cs1", "bb-bench-press", 3, 60.0, 8),
                        ],
                    )),
                    "hold": pack_sug(progression::calculate_progression_suggestion(
                        bench,
                        std::slice::from_ref(&s1),
                        &[
                            mk_set("c1", "cs1", "bb-bench-press", 1, 60.0, 8),
                            mk_set("c2", "cs1", "bb-bench-press", 2, 60.0, 7),
                            mk_set("c3", "cs1", "bb-bench-press", 3, 60.0, 7),
                        ],
                    )),
                    "deload_suggested": pack_sug(progression::calculate_progression_suggestion(
                        bench,
                        &[s1.clone(), s2],
                        &[
                            mk_set("d1", "cs1", "bb-bench-press", 1, 60.0, 7),
                            mk_set("d2", "cs1", "bb-bench-press", 2, 60.0, 6),
                            mk_set("d3", "cs1", "bb-bench-press", 3, 60.0, 6),
                            mk_set("d4", "cs2", "bb-bench-press", 1, 60.0, 7),
                            mk_set("d5", "cs2", "bb-bench-press", 2, 60.0, 6),
                            mk_set("d6", "cs2", "bb-bench-press", 3, 60.0, 6),
                        ],
                    )),
                    "upgrade_variation": pack_sug(progression::calculate_progression_suggestion(
                        pushup,
                        std::slice::from_ref(&s1),
                        &[
                            mk_set("e1", "cs1", "bw-pushup", 1, 0.0, 15),
                            mk_set("e2", "cs1", "bw-pushup", 2, 0.0, 15),
                            mk_set("e3", "cs1", "bw-pushup", 3, 0.0, 15),
                        ],
                    )),
                });

                let plates = serde_json::json!([
                    { "totalKg": 20.0, "barKg": 20.0, "perSide": progression::get_barbell_plates_per_side(20.0, 20.0) },
                    { "totalKg": 62.5, "barKg": 20.0, "perSide": progression::get_barbell_plates_per_side(62.5, 20.0) },
                    { "totalKg": 100.0, "barKg": 20.0, "perSide": progression::get_barbell_plates_per_side(100.0, 20.0) },
                ]);
                let epley = serde_json::json!([
                    { "weightKg": 60.0, "reps": 10, "est1RmKg": records::estimate_one_rep_max_kg(60.0, 10) },
                    { "weightKg": 100.0, "reps": 1, "est1RmKg": records::estimate_one_rep_max_kg(100.0, 1) },
                    { "weightKg": 0.0, "reps": 15, "est1RmKg": records::estimate_one_rep_max_kg(0.0, 15) },
                ]);
                let goal_presets: Vec<serde_json::Value> = app::NUTRITION_GOAL_PRESETS
                    .iter()
                    .map(|g| {
                        serde_json::json!({
                            "label": g.label,
                            "calories": g.calories,
                            "proteinG": g.protein_g,
                            "carbsG": g.carbs_g,
                            "fatG": g.fat_g,
                            "waterMl": g.water_ml,
                        })
                    })
                    .collect();
                let workouts_csv_header = storage::export_workouts_csv(&state)
                    .lines()
                    .next()
                    .unwrap_or("")
                    .to_string();
                let nutrition_csv_header = storage::export_nutrition_csv(&state)
                    .lines()
                    .next()
                    .unwrap_or("")
                    .to_string();

                let contracts = serde_json::json!({
                    "unit": state.preferences.unit.as_str(),
                    "preferences": state.preferences,
                    "standardKgPlates": progression::STANDARD_KG_PLATES,
                    "starters": state.exercises,
                    "catalog": catalog,
                    "routines": state.routines,
                    "foodPresets": state.food_presets,
                    "nutritionTargets": state.nutrition_targets,
                    "nutritionGoalPresets": goal_presets,
                    "progressionVectors": progression_vectors,
                    "plateVectors": plates,
                    "epleyVectors": epley,
                    "workoutsCsvHeader": workouts_csv_header,
                    "nutritionCsvHeader": nutrition_csv_header,
                });
                println!("{contracts}");
                return Some(ExitCode::SUCCESS);
            }
            _ => i += 1,
        }
    }
    None
}

fn resolve_save_path() -> PathBuf {
    let args: Vec<String> = std::env::args().skip(1).collect();
    for pair in args.windows(2) {
        if pair[0] == "--save-path" {
            return PathBuf::from(&pair[1]);
        }
    }
    storage::default_save_path()
}

fn main() -> ExitCode {
    if let Some(code) = handle_cli_args() {
        return code;
    }

    let save_path = resolve_save_path();
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_title("IronPulse kg — Workout & Nutrition Tracker")
            .with_inner_size([1060.0, 760.0])
            .with_min_inner_size([640.0, 520.0])
            .with_icon(Arc::new(build_programmatic_icon())),
        ..Default::default()
    };

    match eframe::run_native(
        "IronPulse kg",
        options,
        Box::new(move |cc| {
            theme::apply_ironpulse_theme(&cc.egui_ctx);
            Ok(Box::new(app::IronPulseApp::new(save_path)))
        }),
    ) {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("Failed to launch IronPulse kg GUI: {err}");
            ExitCode::from(1)
        }
    }
}
