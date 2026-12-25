use std::collections::HashSet;

use chrono::Utc;
use eframe::egui::{self, CornerRadius, FontId, Margin, Pos2, Sense, Stroke};

use crate::models::{FoodCategory, FoodPreset, HydrationLog, MealSlot, NutritionEntry};
use crate::nutrition::{
    clamp_servings, estimate_calories_from_macros, fmt_thousands, format_relative_date, round_macro,
    scale_preset_macros, shift_iso_date, summarize_daily_nutrition, today_iso_date,
};
use crate::progression::clamp_kg;
use crate::storage::export_nutrition_csv;
use crate::theme::{
    self, AMBER, BG_APP, BG_ELEVATED, BG_INSET, BORDER_SUBTLE, EMERALD, INFO, TEXT_MUTED,
    TEXT_PRIMARY, TEXT_SECONDARY,
};

use super::state::{FoodFilter, MainTab, NUTRITION_GOAL_PRESETS};
use super::IronPulseApp;

impl IronPulseApp {
    pub(super) fn render_nutrition_view(&mut self, ui: &mut egui::Ui) {
        let today = today_iso_date();
        let is_today = self.nutrition_ui.food_date == today;

        ui.horizontal(|ui| {
            ui.vertical(|ui| {
                ui.label(
                    egui::RichText::new("Food & Nutrition")
                        .size(22.0)
                        .strong(),
                );
                ui.label(
                    egui::RichText::new(
                        "Button-first calories, protein, carbs, fats & hydration synced to your daily spine.",
                    )
                    .size(13.0)
                    .color(TEXT_SECONDARY),
                );
            });

            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                if theme::ghost_btn(ui, "Export CSV", egui::vec2(96.0, 32.0)).clicked() {
                    if let Some(path) = rfd::FileDialog::new()
                        .set_file_name(format!("ironpulse-nutrition-{today}.csv"))
                        .add_filter("CSV", &["csv"])
                        .save_file()
                    {
                        let csv = export_nutrition_csv(&self.state);
                        match std::fs::write(&path, csv) {
                            Ok(()) => self.notify("Exported nutrition CSV"),
                            Err(e) => self.notify(format!("CSV error: {e}")),
                        }
                    }
                }
                if theme::secondary_btn(ui, "Targets", egui::vec2(88.0, 32.0)).clicked() {
                    self.nutrition_ui.draft_targets = self.state.nutrition_targets.clone();
                    self.nutrition_ui.show_targets_modal = true;
                }
            });
        });

        ui.add_space(8.0);

        theme::inset_frame().show(ui, |ui| {
            ui.horizontal(|ui| {
                if theme::secondary_btn(ui, "< Prev", egui::vec2(72.0, 30.0)).clicked() {
                    self.nutrition_ui.food_date = shift_iso_date(&self.nutrition_ui.food_date, -1);
                }
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    let next_btn = ui.add_enabled(
                        !is_today,
                        egui::Button::new(egui::RichText::new("Next >").color(TEXT_PRIMARY))
                            .fill(BG_ELEVATED)
                            .corner_radius(CornerRadius::same(10))
                            .min_size(egui::vec2(72.0, 30.0)),
                    );
                    if next_btn.clicked() {
                        self.nutrition_ui.food_date =
                            shift_iso_date(&self.nutrition_ui.food_date, 1);
                    }
                    ui.centered_and_justified(|ui| {
                        ui.horizontal(|ui| {
                            theme::mono_heading(
                                ui,
                                format!(
                                    "{} • {}",
                                    format_relative_date(&self.nutrition_ui.food_date),
                                    self.nutrition_ui.food_date
                                ),
                                14.0,
                                EMERALD,
                            );
                            if !is_today && theme::pill_btn(ui, "Today", true).clicked() {
                                self.nutrition_ui.food_date = today.clone();
                            }
                        });
                    });
                });
            });
        });

        ui.add_space(10.0);

        let selected_entries: Vec<NutritionEntry> = self
            .state
            .nutrition_entries
            .iter()
            .filter(|e| e.date == self.nutrition_ui.food_date)
            .cloned()
            .collect();
        let selected_water = self
            .state
            .hydration
            .iter()
            .find(|h| h.date == self.nutrition_ui.food_date)
            .map(|h| h.water_ml)
            .unwrap_or(0);
        let summary = summarize_daily_nutrition(
            &selected_entries,
            &self.state.nutrition_targets,
            selected_water,
        );

        let day_workout_ids: Vec<(String, String)> = self
            .state
            .sessions
            .iter()
            .filter(|s| s.completed_at.is_some() && s.date == self.nutrition_ui.food_date)
            .map(|s| (s.id.clone(), s.routine_name.clone()))
            .collect();
        let day_workout_names: Vec<String> =
            day_workout_ids.iter().map(|(_, n)| n.clone()).collect();
        let mut day_workout_vol = 0.0;
        for (wid, _) in &day_workout_ids {
            for st in &self.state.sets {
                if &st.session_id == wid && st.completed {
                    day_workout_vol += clamp_kg(st.weight_kg) * st.reps as f64;
                }
            }
        }

        let mut water_delta: i32 = 0;
        theme::card_frame().show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.vertical(|ui| {
                    ui.label(
                        egui::RichText::new("Daily Fuel & Training")
                            .size(16.5)
                            .strong(),
                    );
                    if !day_workout_names.is_empty() {
                        ui.label(
                            egui::RichText::new(format!(
                                "✓ {} • {} kg volume",
                                day_workout_names.join(", "),
                                fmt_thousands(day_workout_vol.round() as i64)
                            ))
                            .color(EMERALD)
                            .size(12.5),
                        );
                    } else {
                        ui.label(
                            egui::RichText::new(format!(
                                "No workout logged on {}",
                                format_relative_date(&self.nutrition_ui.food_date)
                            ))
                            .color(TEXT_SECONDARY)
                            .size(12.5),
                        );
                    }
                });
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if day_workout_names.is_empty()
                        && is_today
                        && theme::secondary_btn(ui, "Go to Train", egui::vec2(100.0, 30.0))
                            .clicked()
                    {
                        self.active_tab = MainTab::Train;
                    }
                });
            });

            ui.add_space(8.0);
            ui.horizontal(|ui| {
                ui.label(egui::RichText::new("Calories").color(TEXT_SECONDARY).strong());
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    let rem_txt = if summary.remaining_calories >= 0 {
                        format!("{} left", fmt_thousands(summary.remaining_calories as i64))
                    } else {
                        format!(
                            "{} over",
                            fmt_thousands(summary.remaining_calories.abs() as i64)
                        )
                    };
                    ui.label(
                        egui::RichText::new(format!(
                            "{} / {} kcal • {rem_txt}",
                            fmt_thousands(summary.total_calories as i64),
                            fmt_thousands(self.state.nutrition_targets.calories as i64),
                        ))
                        .color(if summary.remaining_calories >= 0 {
                            EMERALD
                        } else {
                            AMBER
                        })
                        .strong(),
                    );
                });
            });
            theme::progress_bar(
                ui,
                summary.calorie_pct as f32 / 100.0,
                if summary.remaining_calories >= 0 {
                    EMERALD
                } else {
                    AMBER
                },
                10.0,
            );

            ui.add_space(8.0);
            let macro_w = ((ui.available_width() - 16.0) / 3.0).max(110.0);
            ui.horizontal(|ui| {
                for (lbl, cur, target, pct, col) in [
                    (
                        "Protein",
                        summary.protein_g,
                        self.state.nutrition_targets.protein_g,
                        summary.protein_pct,
                        EMERALD,
                    ),
                    (
                        "Carbs",
                        summary.carbs_g,
                        self.state.nutrition_targets.carbs_g,
                        summary.carbs_pct,
                        INFO,
                    ),
                    (
                        "Fat",
                        summary.fat_g,
                        self.state.nutrition_targets.fat_g,
                        summary.fat_pct,
                        AMBER,
                    ),
                ] {
                    theme::inset_frame().show(ui, |ui| {
                        ui.set_min_width(macro_w - 22.0);
                        ui.horizontal(|ui| {
                            ui.label(egui::RichText::new(lbl).color(TEXT_SECONDARY).size(12.0));
                            ui.with_layout(
                                egui::Layout::right_to_left(egui::Align::Center),
                                |ui| {
                                    ui.label(
                                        egui::RichText::new(format!("{cur} / {target} g"))
                                            .font(FontId::monospace(12.0))
                                            .strong(),
                                    );
                                },
                            );
                        });
                        theme::progress_bar(ui, pct as f32 / 100.0, col, 6.0);
                    });
                }
            });

            ui.add_space(8.0);
            theme::inset_frame().show(ui, |ui| {
                ui.horizontal(|ui| {
                    theme::mono_heading(
                        ui,
                        format!(
                            "Water: {} / {} ml ({}%)",
                            fmt_thousands(summary.water_ml as i64),
                            fmt_thousands(self.state.nutrition_targets.water_ml as i64),
                            summary.water_pct
                        ),
                        14.0,
                        INFO,
                    );
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::primary_btn(ui, "+500 ml", egui::vec2(78.0, 28.0)).clicked() {
                            water_delta = 500;
                        }
                        if theme::secondary_btn(ui, "+250 ml", egui::vec2(78.0, 28.0)).clicked() {
                            water_delta = 250;
                        }
                        if theme::secondary_btn(ui, "-250 ml", egui::vec2(78.0, 28.0)).clicked() {
                            water_delta = -250;
                        }
                    });
                });
                ui.add_space(4.0);
                theme::progress_bar(ui, summary.water_pct as f32 / 100.0, INFO, 5.0);
            });
        });

        if water_delta != 0 {
            let next_w = ((selected_water as i32) + water_delta).max(0) as u32;
            if let Some(log) = self
                .state
                .hydration
                .iter_mut()
                .find(|h| h.date == self.nutrition_ui.food_date)
            {
                log.water_ml = next_w;
            } else {
                self.state.hydration.push(HydrationLog {
                    date: self.nutrition_ui.food_date.clone(),
                    water_ml: next_w,
                });
            }
            self.save_now();
        }

        ui.add_space(10.0);

        let mut preset_to_log: Option<FoodPreset> = None;
        let mut toggle_fav_id: Option<String> = None;

        theme::card_frame().show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.vertical(|ui| {
                    ui.label(
                        egui::RichText::new("Quick-Add Meal or Staple")
                            .size(16.5)
                            .strong(),
                    );
                    ui.label(
                        egui::RichText::new(
                            "Pick meal slot & portion multiplier, then tap + Log — zero typing required.",
                        )
                        .size(12.5)
                        .color(TEXT_SECONDARY),
                    );
                });
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if theme::amber_btn(ui, "+ Custom Macros", egui::vec2(138.0, 32.0)).clicked() {
                        self.nutrition_ui.custom_food_name = "Quick Meal".to_string();
                        self.nutrition_ui.custom_protein = 30.0;
                        self.nutrition_ui.custom_carbs = 40.0;
                        self.nutrition_ui.custom_fat = 12.0;
                        self.nutrition_ui.custom_calories =
                            estimate_calories_from_macros(30.0, 40.0, 12.0);
                        self.nutrition_ui.save_custom_favorite = false;
                        self.nutrition_ui.show_custom_macro_modal = true;
                    }
                });
            });

            ui.add_space(6.0);
            ui.horizontal_wrapped(|ui| {
                ui.label(egui::RichText::new("1. Slot:").color(TEXT_SECONDARY).strong());
                for slot in MealSlot::ALL {
                    if theme::pill_btn(
                        ui,
                        slot.label(),
                        self.nutrition_ui.selected_slot == slot,
                    )
                    .clicked()
                    {
                        self.nutrition_ui.selected_slot = slot;
                    }
                }
                ui.add_space(12.0);
                ui.label(
                    egui::RichText::new("2. Portion:")
                        .color(TEXT_SECONDARY)
                        .strong(),
                );
                for mult in [0.5, 1.0, 1.5, 2.0] {
                    let active = (self.nutrition_ui.portion_multiplier - mult).abs() < 0.01;
                    if theme::pill_btn(ui, &format!("{mult}×"), active).clicked() {
                        self.nutrition_ui.portion_multiplier = mult;
                    }
                }
            });

            ui.add_space(6.0);
            ui.add(
                egui::TextEdit::singleline(&mut self.nutrition_ui.food_search)
                    .hint_text("Search saved foods (optional)...")
                    .desired_width(f32::INFINITY),
            );
            ui.add_space(6.0);
            ui.horizontal_wrapped(|ui| {
                if theme::pill_btn(
                    ui,
                    "★ Favorites",
                    self.nutrition_ui.food_filter == FoodFilter::Favorites,
                )
                .clicked()
                {
                    self.nutrition_ui.food_filter = FoodFilter::Favorites;
                }
                if theme::pill_btn(
                    ui,
                    "All",
                    self.nutrition_ui.food_filter == FoodFilter::All,
                )
                .clicked()
                {
                    self.nutrition_ui.food_filter = FoodFilter::All;
                }
                for cat in [
                    FoodCategory::Protein,
                    FoodCategory::Meals,
                    FoodCategory::Carbs,
                    FoodCategory::FatsSnacks,
                ] {
                    if theme::pill_btn(
                        ui,
                        cat.label(),
                        self.nutrition_ui.food_filter == FoodFilter::Category(cat),
                    )
                    .clicked()
                    {
                        self.nutrition_ui.food_filter = FoodFilter::Category(cat);
                    }
                }
            });

            ui.add_space(8.0);
            let fq = self.nutrition_ui.food_search.trim().to_ascii_lowercase();
            let presets: Vec<FoodPreset> = self
                .state
                .food_presets
                .iter()
                .filter(|p| {
                    if !fq.is_empty() {
                        return p.name.to_ascii_lowercase().contains(&fq);
                    }
                    match self.nutrition_ui.food_filter {
                        FoodFilter::Favorites => p.is_favorite == Some(true),
                        FoodFilter::All => true,
                        FoodFilter::Category(cat) => p.category == cat,
                    }
                })
                .cloned()
                .collect();

            for preset in presets {
                let scaled = scale_preset_macros(
                    preset.calories,
                    preset.protein_g,
                    preset.carbs_g,
                    preset.fat_g,
                    self.nutrition_ui.portion_multiplier,
                );
                theme::inset_frame().show(ui, |ui| {
                    ui.horizontal(|ui| {
                        ui.vertical(|ui| {
                            ui.label(
                                egui::RichText::new(&preset.name)
                                    .strong()
                                    .color(TEXT_PRIMARY),
                            );
                            ui.label(
                                egui::RichText::new(format!(
                                    "{}{} • {} kcal • {}P • {}C • {}F",
                                    preset.portion_label,
                                    if (self.nutrition_ui.portion_multiplier - 1.0).abs() > 0.01 {
                                        format!(" × {}", self.nutrition_ui.portion_multiplier)
                                    } else {
                                        String::new()
                                    },
                                    scaled.calories,
                                    scaled.protein_g,
                                    scaled.carbs_g,
                                    scaled.fat_g
                                ))
                                .size(12.0)
                                .color(TEXT_SECONDARY),
                            );
                        });
                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            if theme::primary_btn(
                                ui,
                                &format!("+ Log {}", self.nutrition_ui.selected_slot.label()),
                                egui::vec2(118.0, 30.0),
                            )
                            .clicked()
                            {
                                preset_to_log = Some(preset.clone());
                            }
                            let is_fav = preset.is_favorite == Some(true);
                            if theme::ghost_btn(
                                ui,
                                if is_fav { "★" } else { "☆" },
                                egui::vec2(34.0, 30.0),
                            )
                            .clicked()
                            {
                                toggle_fav_id = Some(preset.id.clone());
                            }
                        });
                    });
                });
                ui.add_space(4.0);
            }
        });

        if let Some(p) = preset_to_log {
            let scaled = scale_preset_macros(
                p.calories,
                p.protein_g,
                p.carbs_g,
                p.fat_g,
                self.nutrition_ui.portion_multiplier,
            );
            let entry_id = self.next_uid("food-entry");
            let entry = NutritionEntry {
                id: entry_id,
                date: self.nutrition_ui.food_date.clone(),
                meal_slot: self.nutrition_ui.selected_slot,
                preset_id: Some(p.id.clone()),
                name: p.name.clone(),
                portion_label: p.portion_label.clone(),
                servings: scaled.servings,
                calories: scaled.calories,
                protein_g: scaled.protein_g,
                carbs_g: scaled.carbs_g,
                fat_g: scaled.fat_g,
                created_at: Utc::now().timestamp_millis(),
                is_sample: None,
            };
            self.state.nutrition_entries.push(entry);
            self.save_now();
            self.notify(format!(
                "Logged {} ({} kcal • {}g P)",
                p.name, scaled.calories, scaled.protein_g
            ));
        }

        if let Some(fid) = toggle_fav_id {
            if let Some(p) = self.state.food_presets.iter_mut().find(|p| p.id == fid) {
                p.is_favorite = Some(p.is_favorite != Some(true));
            }
            self.save_now();
        }

        ui.add_space(10.0);

        let yesterday = shift_iso_date(&self.nutrition_ui.food_date, -1);
        let yesterday_entries: Vec<NutritionEntry> = self
            .state
            .nutrition_entries
            .iter()
            .filter(|e| e.date == yesterday)
            .cloned()
            .collect();

        ui.horizontal(|ui| {
            ui.label(
                egui::RichText::new(format!("Logged Meals ({})", selected_entries.len()))
                    .size(16.0)
                    .strong(),
            );
            if selected_entries.is_empty() && !yesterday_entries.is_empty() {
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if theme::secondary_btn(
                        ui,
                        &format!("Copy Yesterday's Meals ({})", yesterday_entries.len()),
                        egui::vec2(0.0, 30.0),
                    )
                    .clicked()
                    {
                        let count = yesterday_entries.len();
                        let now_ms = Utc::now().timestamp_millis();
                        for (i, ye) in yesterday_entries.iter().enumerate() {
                            let entry_id = self.next_uid("food-copy");
                            self.state.nutrition_entries.push(NutritionEntry {
                                id: entry_id,
                                date: self.nutrition_ui.food_date.clone(),
                                meal_slot: ye.meal_slot,
                                preset_id: ye.preset_id.clone(),
                                name: ye.name.clone(),
                                portion_label: ye.portion_label.clone(),
                                servings: ye.servings,
                                calories: ye.calories,
                                protein_g: ye.protein_g,
                                carbs_g: ye.carbs_g,
                                fat_g: ye.fat_g,
                                created_at: now_ms + i as i64,
                                is_sample: None,
                            });
                        }
                        self.save_now();
                        self.notify(format!("Copied {count} meals from yesterday"));
                    }
                });
            }
        });
        ui.add_space(6.0);

        let mut entry_delta: Option<(String, f64)> = None;
        let mut entry_delete: Option<String> = None;

        if selected_entries.is_empty() {
            theme::card_frame().show(ui, |ui| {
                ui.label(
                    egui::RichText::new(
                        "No meals logged for this date yet. Tap a staple above or copy yesterday's meals.",
                    )
                    .color(TEXT_SECONDARY),
                );
            });
        } else {
            for slot in MealSlot::ALL {
                let Some(slot_entries) = summary.by_meal_slot.get(&slot) else {
                    continue;
                };
                if slot_entries.is_empty() {
                    continue;
                }
                let slot_kcal: u32 = slot_entries.iter().map(|e| e.calories).sum();
                let slot_prot = round_macro(slot_entries.iter().map(|e| e.protein_g).sum());

                theme::card_frame().show(ui, |ui| {
                    ui.horizontal(|ui| {
                        ui.label(egui::RichText::new(slot.label()).size(15.5).strong());
                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            theme::badge_chip(
                                ui,
                                &format!("{slot_kcal} kcal • {slot_prot}g P"),
                                BG_INSET,
                                TEXT_SECONDARY,
                            );
                        });
                    });
                    ui.add_space(6.0);
                    for e in slot_entries {
                        theme::inset_frame().show(ui, |ui| {
                            ui.horizontal(|ui| {
                                ui.vertical(|ui| {
                                    ui.horizontal(|ui| {
                                        ui.label(egui::RichText::new(&e.name).strong());
                                        ui.label(
                                            egui::RichText::new(format!("({}×)", e.servings))
                                                .color(AMBER)
                                                .size(12.5),
                                        );
                                    });
                                    ui.label(
                                        egui::RichText::new(format!(
                                            "{} kcal • {}g P • {}g C • {}g F",
                                            e.calories, e.protein_g, e.carbs_g, e.fat_g
                                        ))
                                        .size(12.0)
                                        .color(TEXT_SECONDARY),
                                    );
                                });
                                ui.with_layout(
                                    egui::Layout::right_to_left(egui::Align::Center),
                                    |ui| {
                                        if theme::ghost_btn(ui, "Remove", egui::vec2(66.0, 26.0))
                                            .clicked()
                                        {
                                            entry_delete = Some(e.id.clone());
                                        }
                                        if theme::secondary_btn(ui, "+0.5×", egui::vec2(52.0, 26.0))
                                            .clicked()
                                        {
                                            entry_delta = Some((e.id.clone(), 0.5));
                                        }
                                        if theme::secondary_btn(ui, "-0.5×", egui::vec2(52.0, 26.0))
                                            .clicked()
                                        {
                                            entry_delta = Some((e.id.clone(), -0.5));
                                        }
                                    },
                                );
                            });
                        });
                        ui.add_space(4.0);
                    }
                });
                ui.add_space(8.0);
            }
        }

        if let Some((eid, delta)) = entry_delta {
            let should_remove = self
                .state
                .nutrition_entries
                .iter()
                .find(|e| e.id == eid)
                .is_some_and(|e| e.servings + delta < 0.25);
            if should_remove {
                self.state.nutrition_entries.retain(|e| e.id != eid);
                self.save_now();
                self.notify("Meal entry removed");
            } else {
                if let Some(entry) = self
                    .state
                    .nutrition_entries
                    .iter_mut()
                    .find(|e| e.id == eid)
                {
                    let old_s = entry.servings.max(0.25);
                    let new_s = clamp_servings(old_s + delta);
                    let ratio = new_s / old_s;
                    entry.servings = new_s;
                    entry.calories = ((entry.calories as f64) * ratio).round().max(0.0) as u32;
                    entry.protein_g = round_macro(entry.protein_g * ratio);
                    entry.carbs_g = round_macro(entry.carbs_g * ratio);
                    entry.fat_g = round_macro(entry.fat_g * ratio);
                }
                self.save_now();
            }
        }
        if let Some(eid) = entry_delete {
            self.state.nutrition_entries.retain(|e| e.id != eid);
            self.save_now();
            self.notify("Meal entry removed");
        }

        self.render_seven_day_consistency(ui, &today);
        self.render_custom_macro_modal(ui);
        self.render_targets_modal(ui);
    }

    fn render_seven_day_consistency(&mut self, ui: &mut egui::Ui, today: &str) {
        theme::card_frame().show(ui, |ui| {
            ui.label(
                egui::RichText::new("7-Day Fuel & Training Consistency")
                    .size(16.0)
                    .strong(),
            );
            ui.label(
                egui::RichText::new(format!(
                    "Daily calories vs {} kcal target • tap any day to view/edit • emerald bar = workout logged",
                    fmt_thousands(self.state.nutrition_targets.calories as i64)
                ))
                .size(12.0)
                .color(TEXT_SECONDARY),
            );
            ui.add_space(8.0);

            let workout_days: HashSet<String> = self
                .state
                .sessions
                .iter()
                .filter(|s| s.completed_at.is_some())
                .map(|s| s.date.clone())
                .collect();

            let col_w = ((ui.available_width() - 48.0) / 7.0).max(52.0);
            let mut pick_date: Option<String> = None;
            ui.horizontal(|ui| {
                for offset in -6..=0 {
                    let d = shift_iso_date(&self.nutrition_ui.food_date, offset);
                    let day_kcal: u32 = self
                        .state
                        .nutrition_entries
                        .iter()
                        .filter(|e| e.date == d)
                        .map(|e| e.calories)
                        .sum();
                    let has_wo = workout_days.contains(&d);
                    let is_sel = d == self.nutrition_ui.food_date;
                    let pct = (day_kcal as f32
                        / self.state.nutrition_targets.calories.max(1) as f32)
                        .clamp(0.06, 1.0);
                    let short_lbl = if d == today {
                        "Today".to_string()
                    } else {
                        d.get(5..).unwrap_or(&d).to_string()
                    };

                    let frame = egui::Frame::new()
                        .fill(if is_sel { BG_ELEVATED } else { BG_INSET })
                        .stroke(Stroke::new(
                            if is_sel { 1.4 } else { 1.0 },
                            if is_sel { EMERALD } else { BORDER_SUBTLE },
                        ))
                        .corner_radius(CornerRadius::same(10))
                        .inner_margin(Margin::same(6));

                    frame.show(ui, |ui| {
                        ui.set_min_width(col_w - 14.0);
                        ui.vertical_centered(|ui| {
                            ui.label(
                                egui::RichText::new(if day_kcal > 0 {
                                    day_kcal.to_string()
                                } else {
                                    "–".to_string()
                                })
                                .font(FontId::monospace(11.0))
                                .color(TEXT_PRIMARY),
                            );
                            let bar_h = 54.0_f32;
                            let (bar_rect, _) =
                                ui.allocate_exact_size(egui::vec2(20.0, bar_h), Sense::hover());
                            let p = ui.painter();
                            p.rect_filled(bar_rect, CornerRadius::same(4), BG_APP);
                            let fill_h = if day_kcal > 0 {
                                (bar_h * pct).max(4.0)
                            } else {
                                3.0
                            };
                            let fill_rect = egui::Rect::from_min_max(
                                Pos2::new(bar_rect.min.x, bar_rect.max.y - fill_h),
                                bar_rect.max,
                            );
                            p.rect_filled(
                                fill_rect,
                                CornerRadius::same(4),
                                if has_wo { EMERALD } else { INFO },
                            );
                            if theme::pill_btn(ui, &short_lbl, is_sel).clicked() {
                                pick_date = Some(d.clone());
                            }
                            ui.label(
                                egui::RichText::new(if has_wo { "● Workout" } else { "○ Rest" })
                                    .size(10.0)
                                    .color(if has_wo { EMERALD } else { TEXT_MUTED }),
                            );
                        });
                    });
                }
            });
            if let Some(d) = pick_date {
                self.nutrition_ui.food_date = d;
            }
        });
    }

    fn render_custom_macro_modal(&mut self, ui: &mut egui::Ui) {
        if !self.nutrition_ui.show_custom_macro_modal {
            return;
        }
        let mut close = false;
        let mut save_custom = false;
        let modal_resp = egui::Modal::new(egui::Id::unique("custom_macros_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(440.0);
                ui.horizontal(|ui| {
                    ui.label(egui::RichText::new("Log Custom Macros").size(18.0).strong());
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close = true;
                        }
                    });
                });
                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    for lbl in ["Quick Meal", "Protein Snack", "Post-Workout", "Dining Out"] {
                        if theme::pill_btn(ui, lbl, self.nutrition_ui.custom_food_name == lbl)
                            .clicked()
                        {
                            self.nutrition_ui.custom_food_name = lbl.to_string();
                        }
                    }
                });
                ui.add(
                    egui::TextEdit::singleline(&mut self.nutrition_ui.custom_food_name)
                        .desired_width(f32::INFINITY),
                );
                ui.add_space(6.0);

                theme::inset_frame().show(ui, |ui| {
                    for (lbl, val, step, col) in [
                        ("Protein (g):", &mut self.nutrition_ui.custom_protein, 5.0, EMERALD),
                        ("Carbs (g):", &mut self.nutrition_ui.custom_carbs, 10.0, INFO),
                        ("Fat (g):", &mut self.nutrition_ui.custom_fat, 5.0, AMBER),
                    ] {
                        ui.horizontal(|ui| {
                            ui.label(lbl);
                            ui.with_layout(
                                egui::Layout::right_to_left(egui::Align::Center),
                                |ui| {
                                    if theme::secondary_btn(
                                        ui,
                                        &format!("+{step}g"),
                                        egui::vec2(48.0, 28.0),
                                    )
                                    .clicked()
                                    {
                                        *val = round_macro(*val + step);
                                    }
                                    if theme::secondary_btn(ui, "+1g", egui::vec2(44.0, 28.0))
                                        .clicked()
                                    {
                                        *val = round_macro(*val + 1.0);
                                    }
                                    theme::mono_heading(ui, format!("{val} g"), 15.0, col);
                                    if theme::secondary_btn(ui, "-1g", egui::vec2(44.0, 28.0))
                                        .clicked()
                                    {
                                        *val = round_macro(*val - 1.0).max(0.0);
                                    }
                                    if theme::secondary_btn(
                                        ui,
                                        &format!("-{step}g"),
                                        egui::vec2(48.0, 28.0),
                                    )
                                    .clicked()
                                    {
                                        *val = round_macro(*val - step).max(0.0);
                                    }
                                },
                            );
                        });
                    }
                    ui.horizontal(|ui| {
                        ui.label("Calories:");
                        if theme::ghost_btn(ui, "Sync 4/4/9", egui::vec2(84.0, 26.0)).clicked() {
                            self.nutrition_ui.custom_calories = estimate_calories_from_macros(
                                self.nutrition_ui.custom_protein,
                                self.nutrition_ui.custom_carbs,
                                self.nutrition_ui.custom_fat,
                            );
                        }
                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            if theme::secondary_btn(ui, "+50", egui::vec2(48.0, 28.0)).clicked() {
                                self.nutrition_ui.custom_calories =
                                    self.nutrition_ui.custom_calories.saturating_add(50);
                            }
                            theme::mono_heading(
                                ui,
                                format!("{} kcal", self.nutrition_ui.custom_calories),
                                15.0,
                                TEXT_PRIMARY,
                            );
                            if theme::secondary_btn(ui, "-50", egui::vec2(48.0, 28.0)).clicked() {
                                self.nutrition_ui.custom_calories =
                                    self.nutrition_ui.custom_calories.saturating_sub(50);
                            }
                        });
                    });
                });

                ui.checkbox(
                    &mut self.nutrition_ui.save_custom_favorite,
                    "Save as ★ Favorite Preset",
                );
                ui.add_space(8.0);
                if theme::primary_btn(
                    ui,
                    &format!("Log to {}", self.nutrition_ui.selected_slot.label()),
                    egui::vec2(180.0, 36.0),
                )
                .clicked()
                {
                    save_custom = true;
                }
            });
        if close || modal_resp.should_close() {
            self.nutrition_ui.show_custom_macro_modal = false;
        }
        if save_custom {
            let name = if self.nutrition_ui.custom_food_name.trim().is_empty() {
                "Custom Meal".to_string()
            } else {
                self.nutrition_ui.custom_food_name.trim().to_string()
            };
            let preset_id = if self.nutrition_ui.save_custom_favorite {
                let pid = self.next_uid("food-custom");
                self.state.food_presets.push(FoodPreset {
                    id: pid.clone(),
                    name: name.clone(),
                    portion_label: "1 serving".to_string(),
                    category: FoodCategory::Meals,
                    calories: self.nutrition_ui.custom_calories,
                    protein_g: self.nutrition_ui.custom_protein,
                    carbs_g: self.nutrition_ui.custom_carbs,
                    fat_g: self.nutrition_ui.custom_fat,
                    is_favorite: Some(true),
                    is_custom: Some(true),
                });
                Some(pid)
            } else {
                None
            };
            let entry_id = self.next_uid("food-entry");
            self.state.nutrition_entries.push(NutritionEntry {
                id: entry_id,
                date: self.nutrition_ui.food_date.clone(),
                meal_slot: self.nutrition_ui.selected_slot,
                preset_id,
                name: name.clone(),
                portion_label: "1 serving".to_string(),
                servings: 1.0,
                calories: self.nutrition_ui.custom_calories,
                protein_g: self.nutrition_ui.custom_protein,
                carbs_g: self.nutrition_ui.custom_carbs,
                fat_g: self.nutrition_ui.custom_fat,
                created_at: Utc::now().timestamp_millis(),
                is_sample: None,
            });
            self.nutrition_ui.show_custom_macro_modal = false;
            self.save_now();
            self.notify(format!(
                "Logged {name} ({} kcal)",
                self.nutrition_ui.custom_calories
            ));
        }
    }

    fn render_targets_modal(&mut self, ui: &mut egui::Ui) {
        if !self.nutrition_ui.show_targets_modal {
            return;
        }
        let mut close = false;
        let mut save_t = false;
        let modal_resp = egui::Modal::new(egui::Id::unique("nutrition_targets_modal"))
            .frame(theme::card_frame())
            .show(ui.ctx(), |ui| {
                ui.set_min_width(440.0);
                ui.horizontal(|ui| {
                    ui.label(egui::RichText::new("Daily Fuel Targets").size(18.0).strong());
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        if theme::ghost_btn(ui, "Close", egui::vec2(64.0, 28.0)).clicked() {
                            close = true;
                        }
                    });
                });
                ui.add_space(6.0);
                ui.label(
                    egui::RichText::new("1-Tap Goal Presets")
                        .color(TEXT_SECONDARY)
                        .size(12.5),
                );
                ui.horizontal_wrapped(|ui| {
                    for preset in &NUTRITION_GOAL_PRESETS {
                        let active = self.nutrition_ui.draft_targets.calories == preset.calories;
                        if theme::pill_btn(ui, preset.label, active).clicked() {
                            self.nutrition_ui.draft_targets.calories = preset.calories;
                            self.nutrition_ui.draft_targets.protein_g = preset.protein_g;
                            self.nutrition_ui.draft_targets.carbs_g = preset.carbs_g;
                            self.nutrition_ui.draft_targets.fat_g = preset.fat_g;
                            self.nutrition_ui.draft_targets.water_ml = preset.water_ml;
                        }
                    }
                });
                ui.add_space(6.0);
                theme::inset_frame().show(ui, |ui| {
                    for (lbl, val, step, min_v, suffix, col) in [
                        ("Calories", &mut self.nutrition_ui.draft_targets.calories, 100_u32, 800_u32, "kcal", EMERALD),
                        ("Protein", &mut self.nutrition_ui.draft_targets.protein_g, 5, 20, "g", EMERALD),
                        ("Carbs", &mut self.nutrition_ui.draft_targets.carbs_g, 10, 20, "g", INFO),
                        ("Fat", &mut self.nutrition_ui.draft_targets.fat_g, 5, 15, "g", AMBER),
                        ("Water", &mut self.nutrition_ui.draft_targets.water_ml, 250, 500, "ml", INFO),
                    ] {
                        ui.horizontal(|ui| {
                            ui.label(lbl);
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                if theme::secondary_btn(
                                    ui,
                                    &format!("+{step}"),
                                    egui::vec2(54.0, 28.0),
                                )
                                .clicked()
                                {
                                    *val = val.saturating_add(step);
                                }
                                theme::mono_heading(ui, format!("{val} {suffix}"), 15.0, col);
                                if theme::secondary_btn(
                                    ui,
                                    &format!("-{step}"),
                                    egui::vec2(54.0, 28.0),
                                )
                                .clicked()
                                {
                                    *val = val.saturating_sub(step).max(min_v);
                                }
                            });
                        });
                    }
                });
                ui.add_space(8.0);
                if theme::primary_btn(ui, "Save Daily Targets", egui::vec2(170.0, 36.0)).clicked() {
                    save_t = true;
                }
            });
        if close || modal_resp.should_close() {
            self.nutrition_ui.show_targets_modal = false;
        }
        if save_t {
            self.state.nutrition_targets = self.nutrition_ui.draft_targets.clone();
            self.nutrition_ui.show_targets_modal = false;
            self.save_now();
            self.notify(format!(
                "Updated daily target to {} kcal",
                self.state.nutrition_targets.calories
            ));
        }
    }
}
