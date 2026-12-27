use std::collections::HashSet;

use eframe::egui::{self, Color32, CornerRadius};

use crate::media::render_exercise_media_drawer;
use crate::models::{
    EquipmentType, Exercise, ExerciseCategory, ExerciseMediaItem, MediaType, MuscleGroup,
    ProgressionRule,
};
use crate::progression::{clamp_kg, fmt_kg};
use crate::seed::cached_full_catalog;
use crate::theme::{
    self, AMBER, AMBER_SOFT, EMERALD, EMERALD_SOFT, TEXT_PRIMARY, TEXT_SECONDARY,
};

use super::IronPulseApp;

impl IronPulseApp {
    pub(super) fn render_exercises_view(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            ui.vertical(|ui| {
                ui.label(
                    egui::RichText::new("Exercise Library & Progression")
                        .size(22.0)
                        .strong(),
                );
                ui.label(
                    egui::RichText::new(
                        "Keep your library focused — add more anytime from the 680-exercise 3D catalog.",
                    )
                    .size(13.0)
                    .color(TEXT_SECONDARY),
                );
            });
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                if theme::primary_btn(ui, "+ Custom Exercise", egui::vec2(150.0, 34.0)).clicked() {
                    self.library_ui.new_ex_name.clear();
                    self.library_ui.new_ex_cue.clear();
                    self.library_ui.new_ex_muscle = MuscleGroup::Chest;
                    self.library_ui.new_ex_category = ExerciseCategory::Weighted;
                    self.library_ui.new_ex_equipment = EquipmentType::Dumbbell;
                    self.library_ui.new_ex_start_kg = 12.0;
                    self.library_ui.new_ex_increment_kg = 2.0;
                    self.library_ui.show_create_exercise_modal = true;
                }
                if theme::secondary_btn(ui, "+ Browse 680 Catalog", egui::vec2(168.0, 34.0))
                    .clicked()
                {
                    self.library_ui.catalog_query.clear();
                    self.library_ui.catalog_muscle = None;
                    self.library_ui.catalog_visible_limit = 40;
                    self.library_ui.show_catalog_modal = true;
                }
            });
        });

        ui.add_space(8.0);
        let search_resp = ui.add(
            egui::TextEdit::singleline(&mut self.library_ui.lib_query)
                .hint_text("Search your library...")
                .desired_width(f32::INFINITY),
        );
        if search_resp.changed() {
            self.library_ui.lib_visible_limit = 40;
        }
        ui.add_space(6.0);
        ui.horizontal_wrapped(|ui| {
            if theme::pill_btn(ui, "All", self.library_ui.lib_muscle.is_none()).clicked() {
                self.library_ui.lib_muscle = None;
                self.library_ui.lib_visible_limit = 40;
            }
            for m in MuscleGroup::ALL {
                if theme::pill_btn(ui, m.label(), self.library_ui.lib_muscle == Some(m)).clicked() {
                    self.library_ui.lib_muscle = Some(m);
                    self.library_ui.lib_visible_limit = 40;
                }
            }
        });
        ui.add_space(8.0);

        let q = self.library_ui.lib_query.trim().to_ascii_lowercase();
        let filtered_indices: Vec<usize> = self
            .state
            .exercises
            .iter()
            .enumerate()
            .filter(|(_, e)| {
                self.library_ui
                    .lib_muscle
                    .is_none_or(|m| e.primary_muscle == m)
                    && (q.is_empty() || e.name.to_ascii_lowercase().contains(&q))
            })
            .map(|(idx, _)| idx)
            .collect();
        let total_filtered = filtered_indices.len();
        let visible_limit = self.library_ui.lib_visible_limit.min(total_filtered);

        ui.label(
            egui::RichText::new(format!(
                "Showing {visible_limit} of {total_filtered} exercises ({} total in library)",
                self.state.exercises.len()
            ))
            .size(12.0)
            .color(TEXT_SECONDARY),
        );
        ui.add_space(6.0);

        let mut updated_rule: Option<(String, ProgressionRule)> = None;
        let mut attach_media_for: Option<String> = None;

        for ex_idx in filtered_indices.into_iter().take(visible_limit) {
            let ex = &self.state.exercises[ex_idx];
            let sug = self.derived.suggestions.get(&ex.id);
            let rec = self.derived.records.get(&ex.id);

            theme::card_frame().show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.label(
                            egui::RichText::new(&ex.name)
                                .size(16.5)
                                .strong()
                                .color(TEXT_PRIMARY),
                        );
                        ui.label(
                            egui::RichText::new(format!(
                                "{} • {} • {}×{}–{} (+{} kg)",
                                ex.primary_muscle.label(),
                                ex.equipment.label(),
                                ex.default_progression.target_sets,
                                ex.default_progression.min_reps,
                                ex.default_progression.max_reps,
                                fmt_kg(ex.default_progression.weight_increment_kg)
                            ))
                            .size(12.5)
                            .color(TEXT_SECONDARY),
                        );
                    });

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let rules_open = self.library_ui.open_rule_ids.contains(&ex.id);
                        if theme::pill_btn(ui, "Progression Rules", rules_open).clicked() {
                            if rules_open {
                                self.library_ui.open_rule_ids.remove(&ex.id);
                            } else {
                                self.library_ui.open_rule_ids.insert(ex.id.clone());
                            }
                        }
                        let media_open = self.library_ui.open_media_ids.contains(&ex.id);
                        if theme::pill_btn(
                            ui,
                            if media_open { "Hide Guide" } else { "How it works" },
                            media_open,
                        )
                        .clicked()
                        {
                            if media_open {
                                self.library_ui.open_media_ids.remove(&ex.id);
                            } else {
                                self.library_ui.open_media_ids.insert(ex.id.clone());
                            }
                        }
                    });
                });

                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    if let Some(s) = sug {
                        theme::badge_chip(ui, &s.headline, EMERALD_SOFT, EMERALD);
                    }
                    if let Some(r) = rec {
                        let pr_txt = if r.heaviest_weight_kg > 0.0 {
                            format!(
                                "PR: {} kg × {} • Est. 1RM {} kg",
                                fmt_kg(r.heaviest_weight_kg),
                                r.heaviest_reps,
                                r.best_est_1rm_kg
                            )
                        } else {
                            format!("PR: Max {} reps ({} sessions)", r.max_reps, r.session_count)
                        };
                        theme::badge_chip(ui, &pr_txt, AMBER_SOFT, AMBER);
                    }
                });

                if self.library_ui.open_media_ids.contains(&ex.id) {
                    ui.add_space(6.0);
                    let motion = self
                        .library_ui
                        .media_motion_mode
                        .entry(ex.id.clone())
                        .or_insert(true);
                    let mut attach = false;
                    render_exercise_media_drawer(
                        ui,
                        &mut self.media_cache,
                        ex,
                        motion,
                        &mut attach,
                    );
                    if attach {
                        attach_media_for = Some(ex.id.clone());
                    }
                }

                if self.library_ui.open_rule_ids.contains(&ex.id) {
                    ui.add_space(8.0);
                    let mut rule = ex.default_progression.clone();
                    let mut changed = false;
                    theme::inset_frame().show(ui, |ui| {
                        ui.label(
                            egui::RichText::new("Double Progression Settings")
                                .color(TEXT_SECONDARY)
                                .strong(),
                        );
                        ui.horizontal_wrapped(|ui| {
                            ui.label("Sets:");
                            if theme::secondary_btn(ui, "-", egui::vec2(28.0, 26.0)).clicked() {
                                rule.target_sets = rule.target_sets.saturating_sub(1).max(1);
                                changed = true;
                            }
                            ui.label(format!("{}", rule.target_sets));
                            if theme::secondary_btn(ui, "+", egui::vec2(28.0, 26.0)).clicked() {
                                rule.target_sets = (rule.target_sets + 1).min(8);
                                changed = true;
                            }

                            ui.add_space(12.0);
                            ui.label("Min Reps:");
                            if theme::secondary_btn(ui, "-", egui::vec2(28.0, 26.0)).clicked() {
                                rule.min_reps = rule.min_reps.saturating_sub(1).max(3);
                                changed = true;
                            }
                            ui.label(format!("{}", rule.min_reps));
                            if theme::secondary_btn(ui, "+", egui::vec2(28.0, 26.0)).clicked() {
                                rule.min_reps = (rule.min_reps + 1).min(25);
                                if rule.min_reps > rule.max_reps {
                                    rule.max_reps = rule.min_reps;
                                }
                                changed = true;
                            }

                            ui.add_space(12.0);
                            ui.label("Max Reps:");
                            if theme::secondary_btn(ui, "-", egui::vec2(28.0, 26.0)).clicked() {
                                rule.max_reps = rule.max_reps.saturating_sub(1).max(rule.min_reps);
                                changed = true;
                            }
                            ui.label(format!("{}", rule.max_reps));
                            if theme::secondary_btn(ui, "+", egui::vec2(28.0, 26.0)).clicked() {
                                rule.max_reps = (rule.max_reps + 1).min(35);
                                changed = true;
                            }
                        });

                        ui.horizontal_wrapped(|ui| {
                            ui.label("Start kg:");
                            if theme::secondary_btn(ui, "-2.5", egui::vec2(44.0, 26.0)).clicked() {
                                rule.default_start_kg = clamp_kg(rule.default_start_kg - 2.5);
                                changed = true;
                            }
                            ui.label(format!("{} kg", fmt_kg(rule.default_start_kg)));
                            if theme::secondary_btn(ui, "+2.5", egui::vec2(44.0, 26.0)).clicked() {
                                rule.default_start_kg = clamp_kg(rule.default_start_kg + 2.5);
                                changed = true;
                            }

                            ui.add_space(12.0);
                            ui.label("Step kg:");
                            for inc in [0.0, 1.0, 2.0, 2.5, 5.0] {
                                let lbl = if inc == 0.0 {
                                    "BW".to_string()
                                } else {
                                    format!("+{} kg", fmt_kg(inc))
                                };
                                if theme::pill_btn(
                                    ui,
                                    &lbl,
                                    (rule.weight_increment_kg - inc).abs() < 0.01,
                                )
                                .clicked()
                                {
                                    rule.weight_increment_kg = inc;
                                    changed = true;
                                }
                            }
                        });

                        ui.horizontal_wrapped(|ui| {
                            ui.label("Rest:");
                            if theme::secondary_btn(ui, "-15s", egui::vec2(44.0, 26.0)).clicked() {
                                rule.rest_seconds = rule.rest_seconds.saturating_sub(15).max(30);
                                changed = true;
                            }
                            ui.label(format!("{}s", rule.rest_seconds));
                            if theme::secondary_btn(ui, "+15s", egui::vec2(44.0, 26.0)).clicked() {
                                rule.rest_seconds = (rule.rest_seconds + 15).min(300);
                                changed = true;
                            }
                        });
                    });
                    if changed {
                        updated_rule = Some((ex.id.clone(), rule));
                    }
                }
            });
            ui.add_space(8.0);
        }

        if total_filtered > visible_limit {
            let remaining = total_filtered - visible_limit;
            let step = remaining.min(40);
            if theme::secondary_btn(
                ui,
                &format!("Show More (+{step} of {remaining} remaining)"),
                egui::vec2(ui.available_width().min(320.0), 34.0),
            )
            .clicked()
            {
                self.library_ui.lib_visible_limit += 40;
            }
            ui.add_space(8.0);
        }

        if let Some((ex_id, rule)) = updated_rule {
            if let Some(ex) = self.state.exercises.iter_mut().find(|e| e.id == ex_id) {
                ex.default_progression = rule;
            }
            self.save_now();
        }
        if let Some(ex_id) = attach_media_for {
            self.attach_media_dialog(&ex_id);
        }

        self.render_catalog_modal(ui);
        self.render_create_exercise_modal(ui);
    }

    fn render_catalog_modal(&mut self, ui: &mut egui::Ui) {
        if !self.library_ui.show_catalog_modal {
            return;
        }
        let mut close = false;
        let mut add_exercise: Option<Exercise> = None;
        let modal_resp = egui::Modal::new(egui::Id::unique("talktofit_catalog_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(520.0);
                ui.set_max_width(640.0);
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.label(
                            egui::RichText::new("Browse 680 3D Catalog")
                                .size(18.0)
                                .strong(),
                        );
                        ui.label(
                            egui::RichText::new(
                                "Exercises are only added to your app when you click + Add to App.",
                            )
                            .size(12.0)
                            .color(TEXT_SECONDARY),
                        );
                    });
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close = true;
                        }
                    });
                });
                ui.add_space(8.0);
                let search_resp = ui.add(
                    egui::TextEdit::singleline(&mut self.library_ui.catalog_query)
                        .hint_text("Search 680 catalog exercises...")
                        .desired_width(f32::INFINITY),
                );
                if search_resp.changed() {
                    self.library_ui.catalog_visible_limit = 40;
                }
                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    if theme::pill_btn(ui, "All", self.library_ui.catalog_muscle.is_none()).clicked()
                    {
                        self.library_ui.catalog_muscle = None;
                        self.library_ui.catalog_visible_limit = 40;
                    }
                    for m in MuscleGroup::ALL {
                        if theme::pill_btn(ui, m.label(), self.library_ui.catalog_muscle == Some(m))
                            .clicked()
                        {
                            self.library_ui.catalog_muscle = Some(m);
                            self.library_ui.catalog_visible_limit = 40;
                        }
                    }
                });
                ui.add_space(6.0);

                let catalog = cached_full_catalog();
                let owned_ids: HashSet<&str> =
                    self.state.exercises.iter().map(|e| e.id.as_str()).collect();
                let owned_ttf_ids: HashSet<&str> = self
                    .state
                    .exercises
                    .iter()
                    .filter_map(|e| e.talktofit.as_ref().map(|t| t.id.as_str()))
                    .collect();
                let q = self.library_ui.catalog_query.trim().to_ascii_lowercase();
                let filtered: Vec<&Exercise> = catalog
                    .iter()
                    .filter(|e| {
                        self.library_ui
                            .catalog_muscle
                            .is_none_or(|m| e.primary_muscle == m)
                            && (q.is_empty()
                                || e.name.to_ascii_lowercase().contains(&q)
                                || e.equipment.label().to_ascii_lowercase().contains(&q))
                    })
                    .collect();
                let total_filtered = filtered.len();
                let vis = self.library_ui.catalog_visible_limit.min(total_filtered);

                ui.label(
                    egui::RichText::new(format!(
                        "Showing {vis} of {total_filtered} of {} catalog exercises",
                        catalog.len()
                    ))
                    .size(11.5)
                    .color(TEXT_SECONDARY),
                );
                ui.add_space(4.0);

                egui::ScrollArea::vertical()
                    .max_height(380.0)
                    .show(ui, |ui| {
                        if total_filtered == 0 {
                            ui.label(
                                egui::RichText::new("No catalog exercises match that filter.")
                                    .size(13.0)
                                    .color(TEXT_SECONDARY),
                            );
                        }
                        for ex in filtered.into_iter().take(vis) {
                            let in_app = owned_ids.contains(ex.id.as_str())
                                || ex
                                    .talktofit
                                    .as_ref()
                                    .is_some_and(|t| owned_ttf_ids.contains(t.id.as_str()));
                            theme::inset_frame().show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    ui.vertical(|ui| {
                                        ui.label(
                                            egui::RichText::new(&ex.name)
                                                .strong()
                                                .color(TEXT_PRIMARY),
                                        );
                                        let mut meta = format!(
                                            "{} • {}",
                                            ex.primary_muscle.label(),
                                            ex.equipment.label()
                                        );
                                        if let Some(ttf) = &ex.talktofit {
                                            if !ttf.mistakes.is_empty() {
                                                let count = ttf.mistakes.len();
                                                let noun = if count == 1 {
                                                    "mistake"
                                                } else {
                                                    "mistakes"
                                                };
                                                meta.push_str(&format!(" • {count} {noun}"));
                                            }
                                        }
                                        ui.label(
                                            egui::RichText::new(meta)
                                                .size(12.0)
                                                .color(TEXT_SECONDARY),
                                        );
                                        if let Some(ttf) = &ex.talktofit {
                                            let mut sorted_m = ttf.muscles.clone();
                                            sorted_m.sort_by(|a, b| b.share.total_cmp(&a.share));
                                            let shares: Vec<String> = sorted_m
                                                .iter()
                                                .take(3)
                                                .map(|m| {
                                                    format!(
                                                        "{} {}%",
                                                        m.name,
                                                        (m.share * 100.0).round() as i32
                                                    )
                                                })
                                                .collect();
                                            if !shares.is_empty() {
                                                ui.label(
                                                    egui::RichText::new(shares.join(" · "))
                                                        .size(11.0)
                                                        .color(TEXT_SECONDARY),
                                                );
                                            }
                                        }
                                    });
                                    ui.with_layout(
                                        egui::Layout::right_to_left(egui::Align::Center),
                                        |ui| {
                                            if in_app {
                                                theme::badge_chip(
                                                    ui,
                                                    "In My App",
                                                    EMERALD_SOFT,
                                                    EMERALD,
                                                );
                                            } else if theme::primary_btn(
                                                ui,
                                                "+ Add to App",
                                                egui::vec2(106.0, 30.0),
                                            )
                                            .clicked()
                                            {
                                                add_exercise = Some(ex.clone());
                                            }
                                        },
                                    );
                                });
                            });
                            ui.add_space(4.0);
                        }
                        if total_filtered > vis {
                            let rem = total_filtered - vis;
                            if theme::secondary_btn(
                                ui,
                                &format!("Show More (+{} of {rem} remaining)", rem.min(40)),
                                egui::vec2(ui.available_width(), 30.0),
                            )
                            .clicked()
                            {
                                self.library_ui.catalog_visible_limit += 40;
                            }
                        }
                    });
            });

        if close || modal_resp.should_close() {
            self.library_ui.show_catalog_modal = false;
        }
        if let Some(ex) = add_exercise {
            let name = ex.name.clone();
            if !self.state.exercises.iter().any(|e| e.id == ex.id) {
                self.state.exercises.push(ex);
                self.save_now();
            }
            self.notify(format!("Added {name} to your library"));
        }
    }

    fn render_create_exercise_modal(&mut self, ui: &mut egui::Ui) {
        if !self.library_ui.show_create_exercise_modal {
            return;
        }
        let mut close = false;
        let mut create = false;
        let modal_resp = egui::Modal::new(egui::Id::unique("create_custom_exercise_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(480.0);
                ui.horizontal(|ui| {
                    ui.label(egui::RichText::new("Add Custom Exercise").size(18.0).strong());
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close = true;
                        }
                    });
                });
                ui.add_space(6.0);
                ui.label("Exercise Name:");
                ui.add(
                    egui::TextEdit::singleline(&mut self.library_ui.new_ex_name)
                        .hint_text("e.g., Bulgarian Split Squat")
                        .desired_width(f32::INFINITY),
                );
                ui.add_space(6.0);
                ui.label("Primary Muscle:");
                ui.horizontal_wrapped(|ui| {
                    for m in MuscleGroup::ALL {
                        if theme::pill_btn(ui, m.label(), self.library_ui.new_ex_muscle == m)
                            .clicked()
                        {
                            self.library_ui.new_ex_muscle = m;
                        }
                    }
                });
                ui.add_space(6.0);
                ui.label("Category & Equipment:");
                ui.horizontal_wrapped(|ui| {
                    if theme::pill_btn(
                        ui,
                        ExerciseCategory::Weighted.label(),
                        self.library_ui.new_ex_category == ExerciseCategory::Weighted,
                    )
                    .clicked()
                    {
                        self.library_ui.new_ex_category = ExerciseCategory::Weighted;
                        if self.library_ui.new_ex_equipment == EquipmentType::Bodyweight {
                            self.library_ui.new_ex_equipment = EquipmentType::Dumbbell;
                        }
                    }
                    if theme::pill_btn(
                        ui,
                        ExerciseCategory::Bodyweight.label(),
                        self.library_ui.new_ex_category == ExerciseCategory::Bodyweight,
                    )
                    .clicked()
                    {
                        self.library_ui.new_ex_category = ExerciseCategory::Bodyweight;
                        self.library_ui.new_ex_equipment = EquipmentType::Bodyweight;
                        self.library_ui.new_ex_start_kg = 0.0;
                        self.library_ui.new_ex_increment_kg = 0.0;
                    }
                });

                if self.library_ui.new_ex_category == ExerciseCategory::Weighted {
                    ui.horizontal_wrapped(|ui| {
                        for eq in EquipmentType::WEIGHTED_CHOICES {
                            if theme::pill_btn(
                                ui,
                                eq.label(),
                                self.library_ui.new_ex_equipment == eq,
                            )
                            .clicked()
                            {
                                self.library_ui.new_ex_equipment = eq;
                            }
                        }
                    });
                    ui.horizontal_wrapped(|ui| {
                        ui.label("Start weight:");
                        if theme::secondary_btn(ui, "-2.5", egui::vec2(44.0, 28.0)).clicked() {
                            self.library_ui.new_ex_start_kg =
                                clamp_kg(self.library_ui.new_ex_start_kg - 2.5);
                        }
                        ui.label(format!("{} kg", fmt_kg(self.library_ui.new_ex_start_kg)));
                        if theme::secondary_btn(ui, "+2.5", egui::vec2(44.0, 28.0)).clicked() {
                            self.library_ui.new_ex_start_kg =
                                clamp_kg(self.library_ui.new_ex_start_kg + 2.5);
                        }
                        ui.add_space(10.0);
                        ui.label("Step:");
                        for inc in [1.0, 2.0, 2.5, 5.0] {
                            if theme::pill_btn(
                                ui,
                                &format!("+{} kg", fmt_kg(inc)),
                                (self.library_ui.new_ex_increment_kg - inc).abs() < 0.01,
                            )
                            .clicked()
                            {
                                self.library_ui.new_ex_increment_kg = inc;
                            }
                        }
                    });
                }

                ui.add_space(6.0);
                ui.label("Coaching Cue (optional):");
                ui.add(
                    egui::TextEdit::singleline(&mut self.library_ui.new_ex_cue)
                        .hint_text("Key posture or tempo cue")
                        .desired_width(f32::INFINITY),
                );
                ui.add_space(10.0);
                let valid = !self.library_ui.new_ex_name.trim().is_empty();
                if ui
                    .add_enabled(
                        valid,
                        egui::Button::new(
                            egui::RichText::new("Save Exercise")
                                .color(Color32::from_rgb(10, 20, 15))
                                .strong(),
                        )
                        .fill(EMERALD)
                        .corner_radius(CornerRadius::same(10))
                        .min_size(egui::vec2(160.0, 36.0)),
                    )
                    .clicked()
                {
                    create = true;
                }
            });

        if close || modal_resp.should_close() {
            self.library_ui.show_create_exercise_modal = false;
        }
        if create {
            let name = self.library_ui.new_ex_name.trim().to_string();
            let slug: String = name
                .to_ascii_lowercase()
                .chars()
                .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
                .collect();
            let id = self.next_uid(&format!("custom-{}", slug.trim_matches('-')));
            let arch = self.library_ui.new_ex_muscle.default_archetype();
            let cue = if self.library_ui.new_ex_cue.trim().is_empty() {
                "Use controlled eccentric tempo and full range of motion.".to_string()
            } else {
                self.library_ui.new_ex_cue.trim().to_string()
            };
            self.state.exercises.push(Exercise {
                id,
                name: name.clone(),
                category: self.library_ui.new_ex_category,
                equipment: self.library_ui.new_ex_equipment,
                primary_muscle: self.library_ui.new_ex_muscle,
                secondary_muscles: Vec::new(),
                cues: vec![cue],
                common_mistake: "Rushing reps with momentum instead of controlled tension."
                    .to_string(),
                media: vec![ExerciseMediaItem {
                    media_type: MediaType::Svg,
                    src: arch.as_str().to_string(),
                    caption: Some(name.clone()),
                }],
                default_progression: ProgressionRule {
                    target_sets: 3,
                    min_reps: 8,
                    max_reps: 12,
                    weight_increment_kg: self.library_ui.new_ex_increment_kg,
                    default_start_kg: self.library_ui.new_ex_start_kg,
                    rest_seconds: 90,
                    next_exercise_id: None,
                },
                is_custom: Some(true),
                talktofit: None,
            });
            self.library_ui.show_create_exercise_modal = false;
            self.save_now();
            self.notify(format!("Added custom exercise {name}"));
        }
    }
}
