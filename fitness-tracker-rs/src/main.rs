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
                            "unit": state.preferences.unit,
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
