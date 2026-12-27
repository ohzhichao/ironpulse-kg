use std::collections::HashSet;

use chrono::Utc;
use eframe::egui::{self, Color32, CornerRadius, Stroke};

use crate::media::render_exercise_media_drawer;
use crate::models::{Exercise, ExerciseCategory, EquipmentType, MuscleGroup, WorkoutSet};
use crate::nutrition::{fmt_thousands, format_duration_clock};
use crate::progression::{fmt_kg, format_plate_summary, ProgressionStatus};
use crate::records::SessionPRResult;
use crate::seed::cached_full_catalog;
use crate::theme::{
    self, AMBER, AMBER_SOFT, BG_ELEVATED, BG_INSET, BORDER_SUBTLE, EMERALD, EMERALD_SOFT, INFO,
    INFO_SOFT, TEXT_PRIMARY, TEXT_SECONDARY,
};

use super::IronPulseApp;

struct FinishModalSummary<'a> {
    routine_name: &'a str,
    completed_sets: usize,
    total_sets: usize,
    volume_kg: f64,
    elapsed_sec: i64,
    last_routine_volume_diff: Option<i64>,
    live_prs: &'a SessionPRResult,
}

enum ExAction {
    SelectSet(String, String),
    AddSet(String),
    RemoveSet(String, String),
    AdjustWeight(String, String, f64),
    SetReps(String, String, u32),
    ToggleComplete(String, String, u32, String),
    ApplyDeload(String, f64),
    SwapExercise(String, String),
    RemoveExercise(String),
    AttachMedia(String),
}

impl IronPulseApp {
    pub(super) fn render_active_workout(&mut self, ui: &mut egui::Ui) {
        let (elapsed_sec, completed_sets, total_sets, volume_kg, draft_routine_name, draft_is_empty) = {
            let Some(draft) = self.state.active_draft.as_ref() else {
                self.show_active_workout = false;
                return;
            };
            let elapsed_sec = ((Utc::now().timestamp_millis() - draft.started_at) / 1000).max(0);
            let mut completed_sets = 0_usize;
            let mut total_sets = 0_usize;
            let mut volume_kg = 0.0_f64;
            for entry in &draft.exercises {
                for s in &entry.sets {
                    total_sets += 1;
                    if s.completed {
                        completed_sets += 1;
                        volume_kg += crate::progression::clamp_kg(s.weight_kg) * s.reps as f64;
                    }
                }
            }
            (
                elapsed_sec,
                completed_sets,
                total_sets,
                volume_kg,
                draft.routine_name.clone(),
                draft.exercises.is_empty(),
            )
        };

        let mut discard_clicked = false;
        theme::card_frame().show(ui, |ui| {
            ui.horizontal_wrapped(|ui| {
                ui.vertical(|ui| {
                    ui.label(
                        egui::RichText::new(&draft_routine_name)
                            .size(20.0)
                            .strong()
                            .color(TEXT_PRIMARY),
                    );
                    ui.horizontal(|ui| {
                        theme::badge_chip(
                            ui,
                            &format_duration_clock(elapsed_sec),
                            BG_INSET,
                            TEXT_PRIMARY,
                        );
                        theme::badge_chip(
                            ui,
                            &format!("{completed_sets} / {total_sets} sets"),
                            EMERALD_SOFT,
                            EMERALD,
                        );
                        theme::badge_chip(
                            ui,
                            &format!("{} kg volume", fmt_thousands(volume_kg.round() as i64)),
                            BG_INSET,
                            AMBER,
                        );
                    });
                });

                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if theme::primary_btn(ui, "Finish Workout", egui::vec2(130.0, 36.0)).clicked()
                    {
                        self.workout_ui.show_finish_modal = true;
                    }
                    let discard_btn = if self.workout_ui.confirm_discard_workout {
                        theme::danger_btn(ui, "Tap again to Discard", egui::vec2(150.0, 36.0))
                    } else {
                        theme::ghost_btn(ui, "Discard", egui::vec2(82.0, 36.0))
                    };
                    if discard_btn.clicked() {
                        discard_clicked = true;
                    }
                });
            });
        });

        if discard_clicked {
            if self.workout_ui.confirm_discard_workout {
                self.state.active_draft = None;
                self.workout_ui.confirm_discard_workout = false;
                self.show_active_workout = false;
                self.rest_timer = None;
                self.save_now();
                self.notify("Discarded workout");
                return;
            }
            self.workout_ui.confirm_discard_workout = true;
        }

        ui.add_space(10.0);

        if draft_is_empty {
            theme::card_frame().show(ui, |ui| {
                ui.label(
                    egui::RichText::new("Empty workout started — add your first exercise below.")
                        .color(TEXT_SECONDARY),
                );
            });
            ui.add_space(8.0);
        }

        let mut action: Option<ExAction> = None;
        let Some(draft_ref) = self.state.active_draft.as_ref() else {
            return;
        };
        let draft_ex_count = draft_ref.exercises.len();
        let live_prs = &self.derived.live_draft_prs;

        for entry in &draft_ref.exercises {
            let Some(&ex_idx) = self.derived.exercise_index.get(&entry.exercise_id) else {
                continue;
            };
            let exercise = &self.state.exercises[ex_idx];
            let suggestion = self.derived.suggestions.get(&exercise.id);
            let all_done = !entry.sets.is_empty() && entry.sets.iter().all(|s| s.completed);

            let preferred_id = self.workout_ui.selected_set_ids.get(&exercise.id);
            let active_set = preferred_id
                .and_then(|pid| entry.sets.iter().find(|s| &s.id == pid))
                .or_else(|| entry.sets.iter().find(|s| !s.completed))
                .or_else(|| entry.sets.last())
                .cloned();

            let mut frame = theme::card_frame();
            if all_done {
                frame = frame.stroke(Stroke::new(1.5, EMERALD));
            }

            frame.show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.label(
                            egui::RichText::new(&exercise.name)
                                .size(17.0)
                                .strong()
                                .color(TEXT_PRIMARY),
                        );
                        ui.label(
                            egui::RichText::new(format!(
                                "{} • {} • Target {}×{}–{}",
                                exercise.primary_muscle.label(),
                                exercise.equipment.label(),
                                exercise.default_progression.target_sets,
                                exercise.default_progression.min_reps,
                                exercise.default_progression.max_reps
                            ))
                            .size(12.5)
                            .color(TEXT_SECONDARY),
                        );
                    });

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if draft_ex_count > 1 {
                            let confirming = self.workout_ui.confirm_remove_active_ex_id.as_deref()
                                == Some(exercise.id.as_str());
                            let rbtn = if confirming {
                                theme::danger_btn(ui, "Confirm Remove", egui::vec2(106.0, 30.0))
                            } else {
                                theme::ghost_btn(ui, "Remove", egui::vec2(66.0, 30.0))
                            };
                            if rbtn.clicked() {
                                if confirming {
                                    action = Some(ExAction::RemoveExercise(exercise.id.clone()));
                                    self.workout_ui.confirm_remove_active_ex_id = None;
                                } else {
                                    self.workout_ui.confirm_remove_active_ex_id =
                                        Some(exercise.id.clone());
                                }
                            }
                        }

                        let media_open = self.workout_ui.open_media_ids.contains(&exercise.id);
                        let mbtn = if media_open {
                            theme::amber_btn(ui, "Hide Guide", egui::vec2(96.0, 30.0))
                        } else {
                            theme::secondary_btn(ui, "How it works", egui::vec2(104.0, 30.0))
                        };
                        if mbtn.clicked() {
                            if media_open {
                                self.workout_ui.open_media_ids.remove(&exercise.id);
                            } else {
                                self.workout_ui.open_media_ids.insert(exercise.id.clone());
                            }
                        }
                    });
                });

                if self.workout_ui.open_media_ids.contains(&exercise.id) {
                    ui.add_space(6.0);
                    let motion = self
                        .workout_ui
                        .media_motion_mode
                        .entry(exercise.id.clone())
                        .or_insert(true);
                    let mut attach_clicked = false;
                    render_exercise_media_drawer(
                        ui,
                        &mut self.media_cache,
                        exercise,
                        motion,
                        &mut attach_clicked,
                    );
                    if attach_clicked {
                        action = Some(ExAction::AttachMedia(exercise.id.clone()));
                    }
                }

                if let Some(sug) = suggestion {
                    ui.add_space(6.0);
                    let (b_fill, b_col) = match sug.status {
                        ProgressionStatus::LevelUp | ProgressionStatus::UpgradeVariation => {
                            (EMERALD_SOFT, EMERALD)
                        }
                        ProgressionStatus::DeloadSuggested => (AMBER_SOFT, AMBER),
                        ProgressionStatus::BuildReps => (INFO_SOFT, INFO),
                        _ => (BG_INSET, TEXT_SECONDARY),
                    };
                    theme::banner_frame(b_fill, b_col.gamma_multiply(0.5)).show(ui, |ui| {
                        ui.horizontal_wrapped(|ui| {
                            ui.label(egui::RichText::new(&sug.headline).color(b_col).strong());
                            if let Some(last) = &sug.last_summary {
                                ui.label(
                                    egui::RichText::new(format!("• Last: {last}"))
                                        .color(TEXT_SECONDARY)
                                        .size(12.5),
                                );
                            }
                        });
                        ui.label(
                            egui::RichText::new(&sug.explanation)
                                .color(TEXT_PRIMARY)
                                .size(12.5),
                        );

                        if sug.status == ProgressionStatus::DeloadSuggested {
                            if let Some(dkg) = sug.deload_weight_kg {
                                ui.add_space(4.0);
                                if theme::amber_btn(
                                    ui,
                                    &format!("Apply -10% Deload ({} kg)", fmt_kg(dkg)),
                                    egui::vec2(0.0, 28.0),
                                )
                                .clicked()
                                {
                                    action = Some(ExAction::ApplyDeload(exercise.id.clone(), dkg));
                                }
                            }
                        } else if sug.status == ProgressionStatus::UpgradeVariation {
                            if let Some(next_id) = &sug.next_exercise_id {
                                let next_name = self
                                    .derived
                                    .exercise_index
                                    .get(next_id)
                                    .and_then(|&idx| self.state.exercises.get(idx))
                                    .map(|e| e.name.as_str())
                                    .unwrap_or(next_id);
                                ui.add_space(4.0);
                                if theme::amber_btn(
                                    ui,
                                    &format!("Switch to {next_name}"),
                                    egui::vec2(0.0, 28.0),
                                )
                                .clicked()
                                {
                                    action = Some(ExAction::SwapExercise(
                                        exercise.id.clone(),
                                        next_id.clone(),
                                    ));
                                }
                            }
                        }
                    });
                }

                ui.add_space(8.0);
                let active_id = active_set.as_ref().map(|s| s.id.as_str()).unwrap_or("");
                ui.horizontal_wrapped(|ui| {
                    for s in &entry.sets {
                        let is_selected = s.id == active_id;
                        let is_pr = live_prs.pr_by_set_id.contains_key(&s.id);
                        let check = if s.completed { "✓ " } else { "" };
                        let pr_txt = if is_pr { " ★PR" } else { "" };
                        let w_txt = if s.weight_kg > 0.0 {
                            format!("{}kg×{}", fmt_kg(s.weight_kg), s.reps)
                        } else {
                            format!("BW×{}", s.reps)
                        };
                        let label = format!("S{} {check}{w_txt}{pr_txt}", s.set_number);

                        let (fill, stroke, txt) = if is_selected {
                            (EMERALD_SOFT, EMERALD, TEXT_PRIMARY)
                        } else if s.completed {
                            (Color32::from_rgb(24, 54, 41), EMERALD, EMERALD)
                        } else {
                            (BG_ELEVATED, BORDER_SUBTLE, TEXT_SECONDARY)
                        };
                        let btn = egui::Button::new(
                            egui::RichText::new(label).color(txt).size(12.5).strong(),
                        )
                        .fill(fill)
                        .stroke(Stroke::new(if is_selected { 1.5 } else { 1.0 }, stroke))
                        .corner_radius(CornerRadius::same(18))
                        .min_size(egui::vec2(0.0, 30.0));
                        if ui.add(btn).clicked() {
                            action = Some(ExAction::SelectSet(exercise.id.clone(), s.id.clone()));
                        }
                    }

                    if theme::ghost_btn(ui, "+ Set", egui::vec2(56.0, 30.0)).clicked() {
                        action = Some(ExAction::AddSet(exercise.id.clone()));
                    }
                    if let Some(aset) = &active_set {
                        if entry.sets.len() > 1
                            && !aset.completed
                            && theme::ghost_btn(
                                ui,
                                &format!("- S{}", aset.set_number),
                                egui::vec2(52.0, 30.0),
                            )
                            .clicked()
                        {
                            action =
                                Some(ExAction::RemoveSet(exercise.id.clone(), aset.id.clone()));
                        }
                    }
                });

                if let Some(aset) = &active_set {
                    ui.add_space(8.0);
                    let step_kg = if exercise.default_progression.weight_increment_kg > 0.0 {
                        exercise.default_progression.weight_increment_kg
                    } else {
                        1.25
                    };
                    let show_weight = exercise.category == ExerciseCategory::Weighted
                        || aset.weight_kg > 0.0
                        || self.workout_ui.show_weighted_bw.contains(&exercise.id);

                    theme::inset_frame().show(ui, |ui| {
                        if show_weight {
                            let plate_helper = if exercise.equipment == EquipmentType::Barbell
                                && aset.weight_kg >= 20.0
                            {
                                format_plate_summary(
                                    aset.weight_kg,
                                    self.state.preferences.default_barbell_kg,
                                )
                            } else {
                                None
                            };

                            ui.horizontal(|ui| {
                                ui.label(
                                    egui::RichText::new(format!(
                                        "Weight (kg) • Set {}",
                                        aset.set_number
                                    ))
                                    .color(TEXT_SECONDARY)
                                    .size(12.5)
                                    .strong(),
                                );
                                if let Some(plates) = plate_helper {
                                    ui.with_layout(
                                        egui::Layout::right_to_left(egui::Align::Center),
                                        |ui| {
                                            ui.label(
                                                egui::RichText::new(plates)
                                                    .color(EMERALD)
                                                    .size(12.0),
                                            );
                                        },
                                    );
                                }
                            });

                            ui.horizontal(|ui| {
                                if theme::secondary_btn(
                                    ui,
                                    &format!("-{} kg", fmt_kg(step_kg)),
                                    egui::vec2(96.0, 38.0),
                                )
                                .clicked()
                                {
                                    action = Some(ExAction::AdjustWeight(
                                        exercise.id.clone(),
                                        aset.id.clone(),
                                        -step_kg,
                                    ));
                                }

                                ui.add_space(8.0);
                                theme::mono_heading(
                                    ui,
                                    format!("{} kg", fmt_kg(aset.weight_kg)),
                                    22.0,
                                    TEXT_PRIMARY,
                                );
                                ui.add_space(8.0);

                                if theme::secondary_btn(
                                    ui,
                                    &format!("+{} kg", fmt_kg(step_kg)),
                                    egui::vec2(96.0, 38.0),
                                )
                                .clicked()
                                {
                                    action = Some(ExAction::AdjustWeight(
                                        exercise.id.clone(),
                                        aset.id.clone(),
                                        step_kg,
                                    ));
                                }
                            });

                            ui.add_space(4.0);
                            ui.horizontal_wrapped(|ui| {
                                for delta in [-5.0, -1.25, 1.25, 5.0] {
                                    let lbl = if delta > 0.0 {
                                        format!("+{} kg", fmt_kg(delta))
                                    } else {
                                        format!("{} kg", fmt_kg(delta))
                                    };
                                    if theme::ghost_btn(ui, &lbl, egui::vec2(68.0, 28.0)).clicked()
                                    {
                                        action = Some(ExAction::AdjustWeight(
                                            exercise.id.clone(),
                                            aset.id.clone(),
                                            delta,
                                        ));
                                    }
                                }
                            });
                        } else {
                            ui.horizontal(|ui| {
                                ui.label(
                                    egui::RichText::new(format!(
                                        "Bodyweight Set {}",
                                        aset.set_number
                                    ))
                                    .color(TEXT_SECONDARY)
                                    .strong(),
                                );
                                if theme::ghost_btn(ui, "+ Add Extra kg", egui::vec2(115.0, 28.0))
                                    .clicked()
                                {
                                    self.workout_ui.show_weighted_bw.insert(exercise.id.clone());
                                }
                            });
                        }

                        ui.add_space(8.0);
                        ui.label(
                            egui::RichText::new(format!(
                                "Reps • Set {} (Target {}–{})",
                                aset.set_number,
                                exercise.default_progression.min_reps,
                                exercise.default_progression.max_reps
                            ))
                            .color(TEXT_SECONDARY)
                            .size(12.5)
                            .strong(),
                        );
                        ui.horizontal(|ui| {
                            if theme::secondary_btn(ui, "- 1 rep", egui::vec2(96.0, 38.0))
                                .clicked()
                            {
                                action = Some(ExAction::SetReps(
                                    exercise.id.clone(),
                                    aset.id.clone(),
                                    aset.reps.saturating_sub(1),
                                ));
                            }
                            ui.add_space(8.0);
                            theme::mono_heading(
                                ui,
                                format!("{} reps", aset.reps),
                                22.0,
                                TEXT_PRIMARY,
                            );
                            ui.add_space(8.0);
                            if theme::secondary_btn(ui, "+ 1 rep", egui::vec2(96.0, 38.0))
                                .clicked()
                            {
                                action = Some(ExAction::SetReps(
                                    exercise.id.clone(),
                                    aset.id.clone(),
                                    aset.reps.saturating_add(1),
                                ));
                            }
                        });

                        ui.add_space(4.0);
                        ui.horizontal_wrapped(|ui| {
                            for preset_reps in [6_u32, 8, 10, 12, 15] {
                                if theme::pill_btn(
                                    ui,
                                    &format!("{preset_reps} reps"),
                                    aset.reps == preset_reps,
                                )
                                .clicked()
                                {
                                    action = Some(ExAction::SetReps(
                                        exercise.id.clone(),
                                        aset.id.clone(),
                                        preset_reps,
                                    ));
                                }
                            }
                        });
                    });

                    ui.add_space(8.0);
                    let log_label = if aset.completed {
                        format!("✓ Completed Set {} (Tap to Undo)", aset.set_number)
                    } else {
                        format!(
                            "✓ Log Set {} ({} kg × {})",
                            aset.set_number,
                            fmt_kg(aset.weight_kg),
                            aset.reps
                        )
                    };
                    let log_resp = if aset.completed {
                        theme::secondary_btn(ui, &log_label, egui::vec2(ui.available_width(), 40.0))
                    } else {
                        theme::primary_btn(ui, &log_label, egui::vec2(ui.available_width(), 40.0))
                    };
                    if log_resp.clicked() {
                        action = Some(ExAction::ToggleComplete(
                            exercise.id.clone(),
                            aset.id.clone(),
                            exercise.default_progression.rest_seconds,
                            exercise.name.clone(),
                        ));
                    }
                }
            });
            ui.add_space(10.0);
        }

        if let Some(act) = action {
            match act {
                ExAction::SelectSet(ex_id, set_id) => {
                    self.workout_ui.selected_set_ids.insert(ex_id, set_id);
                }
                ExAction::AddSet(ex_id) => {
                    let uid = self.next_uid(&format!("set-{ex_id}"));
                    if let Some(draft) = &mut self.state.active_draft {
                        let session_id = draft.session_id.clone();
                        if let Some(entry) =
                            draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id)
                        {
                            let next_num = (entry.sets.len() + 1) as u32;
                            let last = entry.sets.last().cloned();
                            entry.sets.push(WorkoutSet {
                                id: uid.clone(),
                                session_id,
                                exercise_id: ex_id.clone(),
                                set_number: next_num,
                                weight_kg: last.as_ref().map_or(0.0, |l| l.weight_kg),
                                reps: last.as_ref().map_or(8, |l| l.reps),
                                completed: false,
                                is_warmup: None,
                            });
                            self.workout_ui.selected_set_ids.insert(ex_id, uid);
                        }
                    }
                    self.save_now();
                }
                ExAction::RemoveSet(ex_id, set_id) => {
                    if let Some(draft) = &mut self.state.active_draft {
                        if let Some(entry) =
                            draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id)
                        {
                            entry.sets.retain(|s| s.id != set_id);
                            for (i, s) in entry.sets.iter_mut().enumerate() {
                                s.set_number = (i + 1) as u32;
                            }
                        }
                    }
                    self.save_now();
                }
                ExAction::AdjustWeight(ex_id, set_id, delta) => {
                    self.adjust_draft_set_weight(&ex_id, &set_id, delta);
                }
                ExAction::SetReps(ex_id, set_id, reps) => {
                    if let Some(draft) = &mut self.state.active_draft {
                        if let Some(entry) =
                            draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id)
                        {
                            if let Some(s) = entry.sets.iter_mut().find(|s| s.id == set_id) {
                                s.reps = reps.clamp(1, 99);
                            }
                        }
                    }
                    self.save_now();
                }
                ExAction::ToggleComplete(ex_id, set_id, rest_secs, ex_name) => {
                    self.toggle_draft_set_complete(&ex_id, &set_id, rest_secs, ex_name);
                }
                ExAction::ApplyDeload(ex_id, deload_kg) => {
                    if let Some(draft) = &mut self.state.active_draft {
                        if let Some(entry) =
                            draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id)
                        {
                            for s in &mut entry.sets {
                                if !s.completed {
                                    s.weight_kg = crate::progression::clamp_kg(deload_kg);
                                }
                            }
                        }
                    }
                    self.save_now();
                    self.notify(format!("Applied -10% deload to {} kg", fmt_kg(deload_kg)));
                }
                ExAction::SwapExercise(old_id, new_id) => {
                    if let Some(new_ex) = self.find_exercise(&new_id).cloned() {
                        let session_id = self
                            .state
                            .active_draft
                            .as_ref()
                            .map(|d| d.session_id.clone())
                            .unwrap_or_default();
                        let replacement = self.build_draft_exercise(
                            &new_ex,
                            new_ex.default_progression.target_sets,
                            &session_id,
                        );
                        if let Some(draft) = &mut self.state.active_draft {
                            if let Some(pos) =
                                draft.exercises.iter().position(|e| e.exercise_id == old_id)
                            {
                                draft.exercises[pos] = replacement;
                            }
                        }
                        self.save_now();
                        self.notify(format!("Upgraded to {}", new_ex.name));
                    }
                }
                ExAction::RemoveExercise(ex_id) => {
                    if let Some(draft) = &mut self.state.active_draft {
                        draft.exercises.retain(|e| e.exercise_id != ex_id);
                    }
                    self.save_now();
                }
                ExAction::AttachMedia(ex_id) => {
                    self.attach_media_dialog(&ex_id);
                }
            }
        }

        if theme::secondary_btn(
            ui,
            "+ Add Exercise to Workout",
            egui::vec2(ui.available_width(), 38.0),
        )
        .clicked()
        {
            self.workout_ui.picker_muscle = None;
            self.workout_ui.picker_query.clear();
            self.workout_ui.picker_visible_limit = 60;
            self.workout_ui.picker_browse_catalog = false;
            self.workout_ui.show_add_exercise_modal = true;
        }

        let draft_routine_id = self
            .state
            .active_draft
            .as_ref()
            .and_then(|d| d.routine_id.clone());
        let last_routine_volume_diff = self
            .state
            .sessions
            .iter()
            .filter(|s| {
                s.completed_at.is_some()
                    && match &draft_routine_id {
                        Some(rid) => s.routine_id.as_deref() == Some(rid.as_str()),
                        None => s.routine_name == draft_routine_name,
                    }
            })
            .max_by_key(|s| s.started_at)
            .map(|prev| {
                let prev_vol: f64 = self
                    .derived
                    .sets_by_session
                    .get(&prev.id)
                    .map(|sets| {
                        sets.iter()
                            .filter(|s| s.completed)
                            .map(|s| crate::progression::clamp_kg(s.weight_kg) * s.reps as f64)
                            .sum()
                    })
                    .unwrap_or(0.0);
                (volume_kg - prev_vol).round() as i64
            });

        self.render_add_exercise_modal(ui);
        let live_prs_snapshot = self.derived.live_draft_prs.clone();
        self.render_finish_workout_modal(
            ui,
            FinishModalSummary {
                routine_name: &draft_routine_name,
                completed_sets,
                total_sets,
                volume_kg,
                elapsed_sec,
                last_routine_volume_diff,
                live_prs: &live_prs_snapshot,
            },
        );
    }

    fn render_add_exercise_modal(&mut self, ui: &mut egui::Ui) {
        if !self.workout_ui.show_add_exercise_modal {
            return;
        }
        let mut add_exercise: Option<Exercise> = None;
        let mut close = false;
        let library_count = self.state.exercises.len();
        let modal_resp = egui::Modal::new(egui::Id::unique("add_exercise_to_workout"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(480.0);
                ui.set_max_width(580.0);
                ui.horizontal(|ui| {
                    ui.label(
                        egui::RichText::new("Add Exercise to Workout")
                            .size(18.0)
                            .strong(),
                    );
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close = true;
                        }
                    });
                });
                ui.add_space(6.0);
                ui.horizontal(|ui| {
                    if theme::pill_btn(
                        ui,
                        &format!("My Library ({library_count})"),
                        !self.workout_ui.picker_browse_catalog,
                    )
                    .clicked()
                    {
                        self.workout_ui.picker_browse_catalog = false;
                        self.workout_ui.picker_visible_limit = 60;
                    }
                    if theme::pill_btn(ui, "680 Catalog", self.workout_ui.picker_browse_catalog)
                        .clicked()
                    {
                        self.workout_ui.picker_browse_catalog = true;
                        self.workout_ui.picker_visible_limit = 60;
                    }
                });
                ui.add_space(6.0);
                let hint = if self.workout_ui.picker_browse_catalog {
                    "Search 680 catalog exercises..."
                } else {
                    "Search your library..."
                };
                let search_resp = ui.add(
                    egui::TextEdit::singleline(&mut self.workout_ui.picker_query)
                        .hint_text(hint)
                        .desired_width(f32::INFINITY),
                );
                if search_resp.changed() {
                    self.workout_ui.picker_visible_limit = 60;
                }
                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    if theme::pill_btn(ui, "All", self.workout_ui.picker_muscle.is_none()).clicked()
                    {
                        self.workout_ui.picker_muscle = None;
                        self.workout_ui.picker_visible_limit = 60;
                    }
                    for m in MuscleGroup::ALL {
                        if theme::pill_btn(
                            ui,
                            m.label(),
                            self.workout_ui.picker_muscle == Some(m),
                        )
                        .clicked()
                        {
                            self.workout_ui.picker_muscle = Some(m);
                            self.workout_ui.picker_visible_limit = 60;
                        }
                    }
                });
                ui.add_space(6.0);

                let q = self.workout_ui.picker_query.trim().to_ascii_lowercase();
                let active_ids: HashSet<String> = self
                    .state
                    .active_draft
                    .as_ref()
                    .map(|d| d.exercises.iter().map(|e| e.exercise_id.clone()).collect())
                    .unwrap_or_default();
                let owned_ids: HashSet<String> =
                    self.state.exercises.iter().map(|e| e.id.clone()).collect();
                let source: &[Exercise] = if self.workout_ui.picker_browse_catalog {
                    cached_full_catalog()
                } else {
                    &self.state.exercises
                };
                let list: Vec<Exercise> = source
                    .iter()
                    .filter(|e| {
                        self.workout_ui
                            .picker_muscle
                            .is_none_or(|m| e.primary_muscle == m)
                            && (q.is_empty()
                                || e.name.to_ascii_lowercase().contains(&q)
                                || e.equipment.label().to_ascii_lowercase().contains(&q))
                    })
                    .cloned()
                    .collect();
                let total_list = list.len();
                let vis = self.workout_ui.picker_visible_limit.min(total_list);

                ui.label(
                    egui::RichText::new(format!("Showing {vis} of {total_list} exercises"))
                        .size(11.5)
                        .color(TEXT_SECONDARY),
                );
                ui.add_space(4.0);

                egui::ScrollArea::vertical()
                    .max_height(320.0)
                    .show(ui, |ui| {
                        for ex in list.into_iter().take(vis) {
                            let already_in = active_ids.contains(&ex.id);
                            let in_library = owned_ids.contains(&ex.id);
                            theme::inset_frame().show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    ui.vertical(|ui| {
                                        ui.label(
                                            egui::RichText::new(&ex.name)
                                                .strong()
                                                .color(TEXT_PRIMARY),
                                        );
                                        let suffix = if self.workout_ui.picker_browse_catalog
                                            && !in_library
                                        {
                                            " • Adds to app"
                                        } else {
                                            ""
                                        };
                                        ui.label(
                                            egui::RichText::new(format!(
                                                "{} • {}{suffix}",
                                                ex.primary_muscle.label(),
                                                ex.equipment.label()
                                            ))
                                            .size(12.0)
                                            .color(TEXT_SECONDARY),
                                        );
                                    });
                                    ui.with_layout(
                                        egui::Layout::right_to_left(egui::Align::Center),
                                        |ui| {
                                            if already_in {
                                                theme::badge_chip(
                                                    ui,
                                                    "In workout",
                                                    EMERALD_SOFT,
                                                    EMERALD,
                                                );
                                            } else {
                                                let btn_label =
                                                    if self.workout_ui.picker_browse_catalog
                                                        && !in_library
                                                    {
                                                        "+ Add & Start"
                                                    } else {
                                                        "+ Add"
                                                    };
                                                let btn_w = if btn_label.len() > 6 {
                                                    108.0
                                                } else {
                                                    76.0
                                                };
                                                if theme::primary_btn(
                                                    ui,
                                                    btn_label,
                                                    egui::vec2(btn_w, 30.0),
                                                )
                                                .clicked()
                                                {
                                                    add_exercise = Some(ex.clone());
                                                }
                                            }
                                        },
                                    );
                                });
                            });
                            ui.add_space(4.0);
                        }
                        if total_list > vis {
                            let rem = total_list - vis;
                            if theme::secondary_btn(
                                ui,
                                &format!("Show More (+{} of {rem} remaining)", rem.min(60)),
                                egui::vec2(ui.available_width(), 30.0),
                            )
                            .clicked()
                            {
                                self.workout_ui.picker_visible_limit += 60;
                            }
                        }
                    });
            });

        if close || modal_resp.should_close() {
            self.workout_ui.show_add_exercise_modal = false;
        }
        if let Some(ex) = add_exercise {
            let added_to_library = if !self.state.exercises.iter().any(|e| e.id == ex.id) {
                self.state.exercises.push(ex.clone());
                true
            } else {
                false
            };
            let sess_id = self
                .state
                .active_draft
                .as_ref()
                .map(|d| d.session_id.clone())
                .unwrap_or_default();
            let new_entry = self.build_draft_exercise(
                &ex,
                ex.default_progression.target_sets,
                &sess_id,
            );
            if let Some(draft) = &mut self.state.active_draft {
                draft.exercises.push(new_entry);
            }
            self.workout_ui.show_add_exercise_modal = false;
            self.save_now();
            if added_to_library {
                self.notify(format!("Added {} to library & workout", ex.name));
            } else {
                self.notify(format!("Added {}", ex.name));
            }
        }
    }

    fn render_finish_workout_modal(&mut self, ui: &mut egui::Ui, summary: FinishModalSummary<'_>) {
        let FinishModalSummary {
            routine_name,
            completed_sets,
            total_sets,
            volume_kg,
            elapsed_sec,
            last_routine_volume_diff,
            live_prs,
        } = summary;
        if !self.workout_ui.show_finish_modal {
            return;
        }
        let mut cancel = false;
        let mut confirm_finish = false;
        let modal_resp = egui::Modal::new(egui::Id::unique("finish_workout_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(440.0);
                ui.set_max_width(540.0);
                ui.label(
                    egui::RichText::new("Finish & Save Workout")
                        .size(19.0)
                        .strong(),
                );
                ui.add_space(6.0);
                ui.label(
                    egui::RichText::new(format!(
                        "{completed_sets} / {total_sets} sets • {} kg total volume • {}",
                        fmt_thousands(volume_kg.round() as i64),
                        format_duration_clock(elapsed_sec)
                    ))
                    .color(TEXT_SECONDARY),
                );

                if completed_sets > 0 {
                    if let Some(diff) = last_routine_volume_diff {
                        ui.add_space(4.0);
                        ui.label(
                            egui::RichText::new(format!(
                                "{}{} kg vs last {routine_name}",
                                if diff >= 0 { "+" } else { "" },
                                diff
                            ))
                            .color(if diff >= 0 { EMERALD } else { AMBER })
                            .size(12.5)
                            .strong(),
                        );
                    }
                }

                if !live_prs.highlights.is_empty() {
                    ui.add_space(8.0);
                    theme::banner_frame(AMBER_SOFT, AMBER).show(ui, |ui| {
                        ui.label(
                            egui::RichText::new("New Personal Records Detected:")
                                .color(AMBER)
                                .strong(),
                        );
                        for hl in &live_prs.highlights {
                            ui.label(
                                egui::RichText::new(format!("• {} ({})", hl.headline, hl.detail))
                                    .color(TEXT_PRIMARY)
                                    .size(12.5),
                            );
                        }
                    });
                }

                if completed_sets == 0 {
                    ui.add_space(8.0);
                    theme::banner_frame(AMBER_SOFT, AMBER).show(ui, |ui| {
                        ui.label(
                            egui::RichText::new(
                                "No sets have been checked off yet. Unchecked sets won't count toward progression suggestions.",
                            )
                            .color(AMBER)
                            .size(12.5),
                        );
                    });
                }

                ui.add_space(8.0);
                ui.label("Workout Notes (optional):");
                ui.add(
                    egui::TextEdit::multiline(&mut self.workout_ui.finish_notes)
                        .hint_text("How did the session feel? Any cues for next time...")
                        .desired_rows(3)
                        .desired_width(f32::INFINITY),
                );
                ui.add_space(10.0);
                ui.horizontal(|ui| {
                    if theme::primary_btn(ui, "Complete & Save", egui::vec2(150.0, 36.0))
                        .clicked()
                    {
                        confirm_finish = true;
                    }
                    if theme::ghost_btn(ui, "Keep Training", egui::vec2(120.0, 36.0)).clicked() {
                        cancel = true;
                    }
                });
            });

        if cancel || modal_resp.should_close() {
            self.workout_ui.show_finish_modal = false;
        }
        if confirm_finish {
            self.finish_active_workout();
        }
    }
}
