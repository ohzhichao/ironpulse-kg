use std::collections::HashMap;

use eframe::egui::{self, Color32};

use crate::models::{Exercise, NutritionEntry, RoutineExerciseConfig, RoutineTemplate};
use crate::nutrition::{fmt_thousands, summarize_daily_nutrition, today_iso_date};
use crate::theme::{
    self, AMBER, AMBER_SOFT, BG_INSET, EMERALD, EMERALD_SOFT, TEXT_MUTED, TEXT_PRIMARY,
    TEXT_SECONDARY,
};

use super::state::MainTab;
use super::IronPulseApp;

impl IronPulseApp {
    pub(super) fn render_train_home(&mut self, ui: &mut egui::Ui) {
        let today = today_iso_date();
        let today_entries: Vec<NutritionEntry> = self
            .state
            .nutrition_entries
            .iter()
            .filter(|e| e.date == today)
            .cloned()
            .collect();
        let today_water = self
            .state
            .hydration
            .iter()
            .find(|h| h.date == today)
            .map(|h| h.water_ml)
            .unwrap_or(0);
        let today_summary =
            summarize_daily_nutrition(&today_entries, &self.state.nutrition_targets, today_water);

        ui.horizontal(|ui| {
            ui.vertical(|ui| {
                ui.label(
                    egui::RichText::new("Ready to Train")
                        .size(24.0)
                        .strong()
                        .color(TEXT_PRIMARY),
                );
                ui.label(
                    egui::RichText::new(
                        "Pick a routine card to launch your kg progression session.",
                    )
                    .size(13.5)
                    .color(TEXT_SECONDARY),
                );
            });

            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                let chip_label = format!(
                    "Food: {} / {} kcal • {}g P",
                    fmt_thousands(today_summary.total_calories as i64),
                    fmt_thousands(self.state.nutrition_targets.calories as i64),
                    today_summary.protein_g
                );
                if theme::secondary_btn(ui, &chip_label, egui::vec2(0.0, 34.0)).clicked() {
                    self.active_tab = MainTab::Food;
                }
            });
        });

        ui.add_space(10.0);

        let mut clicked_resume = false;
        let mut clicked_discard_draft = false;
        if let Some(draft) = &self.state.active_draft {
            let done_sets = draft
                .exercises
                .iter()
                .flat_map(|e| &e.sets)
                .filter(|s| s.completed)
                .count();
            let total_sets: usize = draft.exercises.iter().map(|e| e.sets.len()).sum();
            theme::banner_frame(EMERALD_SOFT, EMERALD).show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.label(
                            egui::RichText::new(format!("In-Progress: {}", draft.routine_name))
                                .color(TEXT_PRIMARY)
                                .strong()
                                .size(15.0),
                        );
                        ui.label(
                            egui::RichText::new(format!(
                                "{done_sets} / {total_sets} sets completed • {} exercises",
                                draft.exercises.len()
                            ))
                            .color(TEXT_SECONDARY)
                            .size(12.5),
                        );
                    });
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::primary_btn(ui, "Resume Workout", egui::vec2(130.0, 34.0))
                            .clicked()
                        {
                            clicked_resume = true;
                        }
                        if theme::ghost_btn(ui, "Discard", egui::vec2(70.0, 34.0)).clicked() {
                            clicked_discard_draft = true;
                        }
                    });
                });
            });
            ui.add_space(10.0);
        }
        if clicked_resume {
            self.show_active_workout = true;
            return;
        }
        if clicked_discard_draft {
            self.state.active_draft = None;
            self.save_now();
            self.notify("Discarded active workout draft");
        }

        if let Some(pending) = self.pending_routine_replace.clone() {
            theme::banner_frame(AMBER_SOFT, AMBER).show(ui, |ui| {
                ui.horizontal_wrapped(|ui| {
                    ui.label(
                        egui::RichText::new(format!(
                            "You have an active workout in progress. Replace it with \"{}\"?",
                            pending.name
                        ))
                        .color(AMBER)
                        .strong(),
                    );
                    if theme::amber_btn(ui, "Replace & Start", egui::vec2(0.0, 32.0)).clicked() {
                        self.start_routine(&pending, true);
                    }
                    if theme::ghost_btn(ui, "Keep Current", egui::vec2(0.0, 32.0)).clicked() {
                        self.pending_routine_replace = None;
                    }
                });
            });
            ui.add_space(10.0);
        }

        ui.horizontal(|ui| {
            if theme::primary_btn(ui, "+ Start Empty Workout", egui::vec2(190.0, 38.0)).clicked()
            {
                self.start_empty_workout();
                return;
            }
            if theme::secondary_btn(ui, "+ New Routine", egui::vec2(140.0, 38.0)).clicked() {
                self.train_ui.builder_name.clear();
                self.train_ui.builder_query.clear();
                self.train_ui.builder_visible_limit = 60;
                self.train_ui.builder_configs.clear();
                self.train_ui.show_routine_builder = true;
            }
        });

        ui.add_space(12.0);

        let ex_map: HashMap<&str, &Exercise> = self
            .state
            .exercises
            .iter()
            .map(|e| (e.id.as_str(), e))
            .collect();
        let mut routines = self.state.routines.clone();
        routines.sort_by_key(|r| r.order);

        let mut start_routine_clicked: Option<RoutineTemplate> = None;
        let mut delete_routine_id: Option<String> = None;

        for routine in &routines {
            let total_sets: u32 = routine.exercises.iter().map(|c| c.target_sets).sum();
            let level_ups = routine
                .exercises
                .iter()
                .filter(|c| {
                    self.derived
                        .suggestions
                        .get(&c.exercise_id)
                        .is_some_and(|s| s.status == crate::progression::ProgressionStatus::LevelUp)
                })
                .count();

            theme::card_frame().show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.horizontal_wrapped(|ui| {
                            ui.label(
                                egui::RichText::new(&routine.name)
                                    .size(17.0)
                                    .strong()
                                    .color(TEXT_PRIMARY),
                            );
                            if level_ups > 0 {
                                theme::badge_chip(
                                    ui,
                                    &format!("{level_ups} Level Up"),
                                    EMERALD_SOFT,
                                    EMERALD,
                                );
                            }
                            theme::badge_chip(
                                ui,
                                &format!("{total_sets} sets"),
                                BG_INSET,
                                TEXT_SECONDARY,
                            );
                        });
                        ui.label(
                            egui::RichText::new(&routine.subtitle)
                                .size(12.5)
                                .color(TEXT_SECONDARY),
                        );
                    });
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::primary_btn(ui, "Start Routine", egui::vec2(126.0, 34.0))
                            .clicked()
                        {
                            start_routine_clicked = Some(routine.clone());
                        }
                        let confirming = self.train_ui.confirm_delete_routine_id.as_deref()
                            == Some(routine.id.as_str());
                        let del_resp = if confirming {
                            theme::danger_btn(ui, "Tap to Delete", egui::vec2(105.0, 34.0))
                        } else {
                            theme::ghost_btn(ui, "Delete", egui::vec2(70.0, 34.0))
                        };
                        if del_resp.clicked() {
                            if confirming {
                                delete_routine_id = Some(routine.id.clone());
                                self.train_ui.confirm_delete_routine_id = None;
                            } else {
                                self.train_ui.confirm_delete_routine_id = Some(routine.id.clone());
                            }
                        }
                    });
                });

                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    for cfg in &routine.exercises {
                        let name = ex_map
                            .get(cfg.exercise_id.as_str())
                            .map(|e| e.name.as_str())
                            .unwrap_or(&cfg.exercise_id);
                        let hint = self
                            .derived
                            .suggestions
                            .get(&cfg.exercise_id)
                            .map(|s| s.headline.as_str())
                            .unwrap_or("");
                        let pill_txt = format!("{}× {} ({})", cfg.target_sets, name, hint);
                        theme::badge_chip(ui, &pill_txt, BG_INSET, TEXT_SECONDARY);
                    }
                });
            });
            ui.add_space(8.0);
        }

        if let Some(r) = start_routine_clicked {
            self.start_routine(&r, false);
        }
        if let Some(id) = delete_routine_id {
            self.state.routines.retain(|r| r.id != id);
            self.save_now();
            self.notify("Routine deleted");
        }

        self.render_routine_builder_modal(ui);
    }

    fn render_routine_builder_modal(&mut self, ui: &mut egui::Ui) {
        if !self.train_ui.show_routine_builder {
            return;
        }
        let mut close_modal = false;
        let mut save_modal = false;
        let exercises_snapshot = self.state.exercises.clone();

        let modal_resp = egui::Modal::new(egui::Id::unique("routine_builder_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(500.0);
                ui.set_max_width(600.0);
                ui.horizontal(|ui| {
                    ui.label(
                        egui::RichText::new("Build New Routine")
                            .size(18.0)
                            .strong()
                            .color(TEXT_PRIMARY),
                    );
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close_modal = true;
                        }
                    });
                });
                ui.add_space(6.0);
                ui.horizontal(|ui| {
                    ui.label("Routine Name (optional):");
                    ui.add(
                        egui::TextEdit::singleline(&mut self.train_ui.builder_name)
                            .hint_text("e.g., Upper Power Day")
                            .desired_width(280.0),
                    );
                });
                ui.add_space(6.0);
                let b_search = ui.add(
                    egui::TextEdit::singleline(&mut self.train_ui.builder_query)
                        .hint_text("Search all 680+ exercises...")
                        .desired_width(f32::INFINITY),
                );
                if b_search.changed() {
                    self.train_ui.builder_visible_limit = 60;
                }
                let bq = self.train_ui.builder_query.trim().to_ascii_lowercase();
                let filtered_builder: Vec<&Exercise> = exercises_snapshot
                    .iter()
                    .filter(|e| bq.is_empty() || e.name.to_ascii_lowercase().contains(&bq))
                    .collect();
                let total_b = filtered_builder.len();
                let vis_b = self.train_ui.builder_visible_limit.min(total_b);

                ui.add_space(4.0);
                ui.label(
                    egui::RichText::new(format!(
                        "Tap exercises below to include and adjust target sets ({vis_b} of {total_b} shown):"
                    ))
                    .color(TEXT_SECONDARY)
                    .size(12.5),
                );
                ui.add_space(4.0);

                egui::ScrollArea::vertical()
                    .max_height(320.0)
                    .show(ui, |ui| {
                        for ex in filtered_builder.into_iter().take(vis_b) {
                            let existing_idx = self
                                .train_ui
                                .builder_configs
                                .iter()
                                .position(|c| c.exercise_id == ex.id);
                            theme::inset_frame().show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    let selected = existing_idx.is_some();
                                    if theme::pill_btn(
                                        ui,
                                        if selected { "✓ Selected" } else { "+ Add" },
                                        selected,
                                    )
                                    .clicked()
                                    {
                                        if let Some(idx) = existing_idx {
                                            self.train_ui.builder_configs.remove(idx);
                                        } else {
                                            self.train_ui.builder_configs.push(
                                                RoutineExerciseConfig {
                                                    exercise_id: ex.id.clone(),
                                                    target_sets: ex
                                                        .default_progression
                                                        .target_sets,
                                                },
                                            );
                                        }
                                    }
                                    ui.label(
                                        egui::RichText::new(&ex.name)
                                            .strong()
                                            .color(TEXT_PRIMARY),
                                    );
                                    ui.label(
                                        egui::RichText::new(ex.primary_muscle.label())
                                            .color(TEXT_MUTED)
                                            .size(12.0),
                                    );

                                    if let Some(idx) = existing_idx {
                                        ui.with_layout(
                                            egui::Layout::right_to_left(egui::Align::Center),
                                            |ui| {
                                                if theme::secondary_btn(
                                                    ui,
                                                    "+",
                                                    egui::vec2(28.0, 26.0),
                                                )
                                                .clicked()
                                                {
                                                    let c = &mut self.train_ui.builder_configs[idx];
                                                    c.target_sets = (c.target_sets + 1).min(8);
                                                }
                                                ui.label(
                                                    egui::RichText::new(format!(
                                                        "{} sets",
                                                        self.train_ui.builder_configs[idx]
                                                            .target_sets
                                                    ))
                                                    .color(EMERALD)
                                                    .strong(),
                                                );
                                                if theme::secondary_btn(
                                                    ui,
                                                    "-",
                                                    egui::vec2(28.0, 26.0),
                                                )
                                                .clicked()
                                                {
                                                    let c = &mut self.train_ui.builder_configs[idx];
                                                    c.target_sets =
                                                        c.target_sets.saturating_sub(1).max(1);
                                                }
                                            },
                                        );
                                    }
                                });
                            });
                            ui.add_space(4.0);
                        }
                        if total_b > vis_b {
                            let rem = total_b - vis_b;
                            if theme::secondary_btn(
                                ui,
                                &format!("Show More (+{} of {rem} remaining)", rem.min(60)),
                                egui::vec2(ui.available_width(), 30.0),
                            )
                            .clicked()
                            {
                                self.train_ui.builder_visible_limit += 60;
                            }
                        }
                    });

                ui.add_space(10.0);
                let count = self.train_ui.builder_configs.len();
                let save_btn = ui.add_enabled(
                    count > 0,
                    egui::Button::new(
                        egui::RichText::new(format!("Save Routine ({count} exercises)"))
                            .color(Color32::from_rgb(10, 20, 15))
                            .strong(),
                    )
                    .fill(EMERALD)
                    .corner_radius(egui::CornerRadius::same(10))
                    .min_size(egui::vec2(200.0, 36.0)),
                );
                if save_btn.clicked() {
                    save_modal = true;
                }
            });

        if close_modal || modal_resp.should_close() {
            self.train_ui.show_routine_builder = false;
        }
        if save_modal && !self.train_ui.builder_configs.is_empty() {
            let name = if self.train_ui.builder_name.trim().is_empty() {
                format!("Custom Routine {}", self.state.routines.len() + 1)
            } else {
                self.train_ui.builder_name.trim().to_string()
            };
            let mut muscle_labels = Vec::new();
            for cfg in &self.train_ui.builder_configs {
                if let Some(ex) = self.find_exercise(&cfg.exercise_id) {
                    let lbl = ex.primary_muscle.label();
                    if !muscle_labels.contains(&lbl) {
                        muscle_labels.push(lbl);
                    }
                    if muscle_labels.len() >= 3 {
                        break;
                    }
                }
            }
            let subtitle = if muscle_labels.is_empty() {
                format!("{} exercises", self.train_ui.builder_configs.len())
            } else {
                muscle_labels.join(" • ")
            };
            let id = self.next_uid("routine-custom");
            let order = (self.state.routines.len() + 1) as u32;
            let configs = std::mem::take(&mut self.train_ui.builder_configs);
            self.state.routines.push(RoutineTemplate {
                id,
                name: name.clone(),
                subtitle,
                order,
                exercises: configs,
            });
            self.train_ui.show_routine_builder = false;
            self.save_now();
            self.notify(format!("Saved routine \"{name}\""));
        }
    }
}
