use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};

use eframe::egui::{self, CornerRadius, FontId, Pos2, Sense, Shape, Stroke};

use crate::models::{Exercise, ExerciseCategory, WorkoutSession, WorkoutSet};
use crate::nutrition::{
    fmt_thousands, format_duration_clock, format_relative_date, today_iso_date,
};
use crate::progression::{clamp_kg, fmt_kg};
use crate::records::{estimate_one_rep_max_kg, evaluate_session_prs, ExerciseRecordSummary};
use crate::storage::{
    clear_sample_history, export_backup_json, export_nutrition_csv, export_workouts_csv,
    import_backup_json,
};
use crate::theme::{
    self, AMBER, AMBER_SOFT, BG_INSET, BORDER_SUBTLE, EMERALD, EMERALD_SOFT, TEXT_MUTED,
    TEXT_PRIMARY, TEXT_SECONDARY,
};

use super::state::{ChartMetric, RangePreset};
use super::IronPulseApp;

impl IronPulseApp {
    pub(super) fn render_history_view(&mut self, ui: &mut egui::Ui) {
        ui.label(
            egui::RichText::new("Progress, Insights & Save Transfer")
                .size(22.0)
                .strong(),
        );
        ui.label(
            egui::RichText::new(
                "Track kg progression charts, PRs, and transfer unified .json saves with Web PWA.",
            )
            .size(13.0)
            .color(TEXT_SECONDARY),
        );
        ui.add_space(10.0);

        let mut completed_sessions: Vec<WorkoutSession> = self
            .state
            .sessions
            .iter()
            .filter(|s| s.completed_at.is_some())
            .cloned()
            .collect();
        completed_sessions.sort_by_key(|s| Reverse(s.started_at));

        let sets_by_session = self.derived.sets_by_session.clone();
        let records = self.derived.records.clone();

        let mut total_vol_kg = 0.0_f64;
        let mut active_days = HashSet::new();
        for sess in &completed_sessions {
            active_days.insert(sess.date.clone());
            if let Some(list) = sets_by_session.get(&sess.id) {
                for st in list {
                    if st.completed {
                        total_vol_kg += clamp_kg(st.weight_kg) * st.reps as f64;
                    }
                }
            }
        }

        let col_w = ((ui.available_width() - 20.0) / 3.0).max(120.0);
        ui.horizontal(|ui| {
            for (lbl, val, col) in [
                ("Workouts", completed_sessions.len().to_string(), TEXT_PRIMARY),
                (
                    "Total Volume",
                    format!("{} kg", fmt_thousands(total_vol_kg.round() as i64)),
                    EMERALD,
                ),
                ("Active Days", active_days.len().to_string(), AMBER),
            ] {
                theme::card_frame().show(ui, |ui| {
                    ui.set_min_width(col_w - 28.0);
                    ui.label(egui::RichText::new(lbl).color(TEXT_SECONDARY).size(12.0));
                    theme::mono_heading(ui, val, 20.0, col);
                });
            }
        });

        ui.add_space(12.0);

        let ex_with_history: Vec<Exercise> = self
            .state
            .exercises
            .iter()
            .filter(|e| records.contains_key(&e.id))
            .cloned()
            .collect();

        if !ex_with_history.is_empty() {
            self.render_progression_chart(
                ui,
                &ex_with_history,
                &completed_sessions,
                &sets_by_session,
                &records,
            );
            ui.add_space(12.0);
        }

        self.render_backup_transfer_card(ui, &completed_sessions);

        ui.add_space(12.0);
        ui.label(
            egui::RichText::new(format!("Completed Sessions ({})", completed_sessions.len()))
                .size(16.0)
                .strong(),
        );
        ui.add_space(6.0);

        let ex_refs: HashMap<&str, &Exercise> = self
            .state
            .exercises
            .iter()
            .map(|e| (e.id.as_str(), e))
            .collect();
        let mut delete_session_id: Option<String> = None;

        for sess in &completed_sessions {
            let sess_sets = sets_by_session.get(&sess.id).cloned().unwrap_or_default();
            let pr_res = evaluate_session_prs(
                sess.started_at,
                &sess_sets,
                &self.state.sessions,
                &self.state.sets,
                &ex_refs,
                Some(&sess.id),
            );
            let dur_sec = sess
                .completed_at
                .map(|c| ((c - sess.started_at) / 1000).max(0))
                .unwrap_or(0);
            let sess_vol: f64 = sess_sets
                .iter()
                .filter(|s| s.completed)
                .map(|s| clamp_kg(s.weight_kg) * s.reps as f64)
                .sum();

            theme::card_frame().show(ui, |ui| {
                ui.horizontal(|ui| {
                    ui.vertical(|ui| {
                        ui.horizontal(|ui| {
                            ui.label(egui::RichText::new(&sess.routine_name).size(16.0).strong());
                            if sess.is_sample == Some(true) {
                                theme::badge_chip(ui, "Sample", BG_INSET, TEXT_MUTED);
                            }
                            if !pr_res.highlights.is_empty() {
                                theme::badge_chip(
                                    ui,
                                    &format!("{} PR", pr_res.highlights.len()),
                                    AMBER_SOFT,
                                    AMBER,
                                );
                            }
                        });
                        ui.label(
                            egui::RichText::new(format!(
                                "{} ({}) • {} • {} kg volume",
                                format_relative_date(&sess.date),
                                sess.date,
                                format_duration_clock(dur_sec),
                                fmt_thousands(sess_vol.round() as i64)
                            ))
                            .size(12.5)
                            .color(TEXT_SECONDARY),
                        );
                    });

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let confirming = self.history_ui.confirm_delete_session_id.as_deref()
                            == Some(sess.id.as_str());
                        let dbtn = if confirming {
                            theme::danger_btn(ui, "Tap to Delete", egui::vec2(100.0, 28.0))
                        } else {
                            theme::ghost_btn(ui, "Delete", egui::vec2(64.0, 28.0))
                        };
                        if dbtn.clicked() {
                            if confirming {
                                delete_session_id = Some(sess.id.clone());
                                self.history_ui.confirm_delete_session_id = None;
                            } else {
                                self.history_ui.confirm_delete_session_id = Some(sess.id.clone());
                            }
                        }
                    });
                });

                let mut grouped: Vec<(String, Vec<WorkoutSet>)> = Vec::new();
                for s in &sess_sets {
                    if !s.completed {
                        continue;
                    }
                    if let Some((_, list)) = grouped.iter_mut().find(|(id, _)| id == &s.exercise_id)
                    {
                        list.push(s.clone());
                    } else {
                        grouped.push((s.exercise_id.clone(), vec![s.clone()]));
                    }
                }
                for (ex_id, mut list) in grouped {
                    list.sort_by_key(|s| s.set_number);
                    let ex_name = ex_refs
                        .get(ex_id.as_str())
                        .map(|e| e.name.as_str())
                        .unwrap_or(&ex_id);
                    ui.horizontal_wrapped(|ui| {
                        ui.label(
                            egui::RichText::new(format!("{ex_name}:"))
                                .color(TEXT_PRIMARY)
                                .strong()
                                .size(13.0),
                        );
                        for st in list {
                            let is_pr = pr_res.pr_by_set_id.contains_key(&st.id);
                            let txt = if st.weight_kg > 0.0 {
                                format!("{}kg×{}", fmt_kg(st.weight_kg), st.reps)
                            } else {
                                format!("BW×{}", st.reps)
                            };
                            if is_pr {
                                theme::badge_chip(ui, &format!("{txt} PR"), AMBER_SOFT, AMBER);
                            } else {
                                theme::badge_chip(ui, &txt, BG_INSET, TEXT_SECONDARY);
                            }
                        }
                    });
                }

                if let Some(notes) = &sess.notes {
                    if !notes.trim().is_empty() {
                        ui.add_space(4.0);
                        ui.label(
                            egui::RichText::new(format!("Notes: {notes}"))
                                .color(TEXT_MUTED)
                                .italics()
                                .size(12.5),
                        );
                    }
                }
            });
            ui.add_space(8.0);
        }

        if let Some(id) = delete_session_id {
            self.state.sessions.retain(|s| s.id != id);
            self.state.sets.retain(|s| s.session_id != id);
            self.save_now();
            self.notify("Session deleted");
        }
    }

    fn render_backup_transfer_card(
        &mut self,
        ui: &mut egui::Ui,
        completed_sessions: &[WorkoutSession],
    ) {
        let has_samples = completed_sessions
            .iter()
            .any(|s| s.is_sample == Some(true) || s.id.starts_with("sample-session-"));

        theme::card_frame().show(ui, |ui| {
            ui.label(
                egui::RichText::new("Backup & Bidirectional Web <-> Windows Save Transfer")
                    .size(16.0)
                    .strong(),
            );
            ui.label(
                egui::RichText::new(format!(
                    "Autosave path: {} • 1:1 compatible with IronPulse Web PWA (.json)",
                    self.save_path.display()
                ))
                .size(12.0)
                .color(TEXT_SECONDARY),
            );
            ui.add_space(8.0);
            ui.horizontal_wrapped(|ui| {
                if theme::primary_btn(ui, "Export Save JSON", egui::vec2(142.0, 34.0)).clicked() {
                    let date_tag = today_iso_date();
                    if let Some(path) = rfd::FileDialog::new()
                        .set_file_name(format!("ironpulse-kg-backup-{date_tag}.json"))
                        .add_filter("IronPulse JSON", &["json"])
                        .save_file()
                    {
                        match export_backup_json(&self.state)
                            .and_then(|j| std::fs::write(&path, j).map_err(|e| e.to_string()))
                        {
                            Ok(()) => self.notify(format!("Exported save to {}", path.display())),
                            Err(e) => self.notify(format!("Export failed: {e}")),
                        }
                    }
                }

                if theme::secondary_btn(ui, "Import Save (Replace)", egui::vec2(156.0, 34.0))
                    .clicked()
                {
                    if let Some(path) = rfd::FileDialog::new()
                        .add_filter("IronPulse JSON", &["json"])
                        .pick_file()
                    {
                        match std::fs::read_to_string(&path)
                            .map_err(|e| e.to_string())
                            .and_then(|raw| import_backup_json(&raw, Some(&self.state), false))
                        {
                            Ok((new_state, counts)) => {
                                self.import_state(
                                    new_state,
                                    format!(
                                        "Replaced save: {} workouts, {} sets, {} meals",
                                        counts.sessions, counts.sets, counts.nutrition_entries
                                    ),
                                );
                            }
                            Err(e) => self.notify(e),
                        }
                    }
                }

                if theme::secondary_btn(ui, "Merge Save JSON", egui::vec2(138.0, 34.0)).clicked() {
                    if let Some(path) = rfd::FileDialog::new()
                        .add_filter("IronPulse JSON", &["json"])
                        .pick_file()
                    {
                        match std::fs::read_to_string(&path)
                            .map_err(|e| e.to_string())
                            .and_then(|raw| import_backup_json(&raw, Some(&self.state), true))
                        {
                            Ok((merged, counts)) => {
                                self.import_state(
                                    merged,
                                    format!(
                                        "Merged {} workouts & {} meals without losing local logs",
                                        counts.sessions, counts.nutrition_entries
                                    ),
                                );
                            }
                            Err(e) => self.notify(e),
                        }
                    }
                }

                if theme::ghost_btn(ui, "Export Workouts CSV (kg)", egui::vec2(0.0, 34.0)).clicked()
                {
                    let date_tag = today_iso_date();
                    if let Some(path) = rfd::FileDialog::new()
                        .set_file_name(format!("ironpulse-kg-workouts-{date_tag}.csv"))
                        .add_filter("CSV", &["csv"])
                        .save_file()
                    {
                        let csv = export_workouts_csv(&self.state);
                        match std::fs::write(&path, csv) {
                            Ok(()) => self.notify("Exported workouts CSV (kg)"),
                            Err(e) => self.notify(format!("CSV error: {e}")),
                        }
                    }
                }

                if theme::ghost_btn(ui, "Export Nutrition CSV", egui::vec2(0.0, 34.0)).clicked() {
                    let date_tag = today_iso_date();
                    if let Some(path) = rfd::FileDialog::new()
                        .set_file_name(format!("ironpulse-nutrition-{date_tag}.csv"))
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

                if has_samples {
                    let cbtn = if self.history_ui.confirm_clear_sample {
                        theme::danger_btn(ui, "Tap again to Clear Samples", egui::vec2(0.0, 34.0))
                    } else {
                        theme::ghost_btn(ui, "Clear Sample Data", egui::vec2(0.0, 34.0))
                    };
                    if cbtn.clicked() {
                        if self.history_ui.confirm_clear_sample {
                            let removed = clear_sample_history(&mut self.state);
                            self.history_ui.confirm_clear_sample = false;
                            self.save_now();
                            self.notify(format!("Removed {removed} sample logs"));
                        } else {
                            self.history_ui.confirm_clear_sample = true;
                        }
                    }
                }
            });
        });
    }

    fn render_progression_chart(
        &mut self,
        ui: &mut egui::Ui,
        ex_with_history: &[Exercise],
        completed_sessions: &[WorkoutSession],
        sets_by_session: &HashMap<String, Vec<WorkoutSet>>,
        records: &HashMap<String, ExerciseRecordSummary>,
    ) {
        let active_ex = ex_with_history
            .iter()
            .find(|e| e.id == self.history_ui.chart_exercise_id)
            .unwrap_or(&ex_with_history[0])
            .clone();
        self.history_ui.chart_exercise_id = active_ex.id.clone();

        #[derive(Clone)]
        struct Pt {
            session_id: String,
            date_iso: String,
            date_label: String,
            top_kg: f64,
            est_1rm: f64,
            volume_kg: f64,
            max_reps: u32,
            total_reps: u32,
            top_set_label: String,
        }

        let mut chronological = completed_sessions.to_vec();
        chronological.sort_by_key(|s| s.started_at);
        let mut points = Vec::new();
        for sess in &chronological {
            let working: Vec<&WorkoutSet> = sets_by_session
                .get(&sess.id)
                .map(|v| {
                    v.iter()
                        .filter(|s| {
                            s.exercise_id == active_ex.id
                                && s.completed
                                && !s.is_warmup.unwrap_or(false)
                        })
                        .collect()
                })
                .unwrap_or_default();
            if working.is_empty() {
                continue;
            }
            let mut top_kg = 0.0;
            let mut best_1rm: f64 = 0.0;
            let mut vol_kg = 0.0;
            let mut max_reps = 0_u32;
            let mut total_reps = 0_u32;
            let mut top_label = String::new();
            for s in working {
                let w = clamp_kg(s.weight_kg);
                if w > top_kg || ((w - top_kg).abs() < 1e-6 && s.reps >= max_reps) {
                    top_kg = w;
                    top_label = if w > 0.0 {
                        format!("{} kg × {}", fmt_kg(w), s.reps)
                    } else {
                        format!("{} reps", s.reps)
                    };
                }
                best_1rm = best_1rm.max(estimate_one_rep_max_kg(w, s.reps));
                vol_kg += w * s.reps as f64;
                max_reps = max_reps.max(s.reps);
                total_reps += s.reps;
            }
            points.push(Pt {
                session_id: sess.id.clone(),
                date_iso: sess.date.clone(),
                date_label: format_relative_date(&sess.date),
                top_kg,
                est_1rm: best_1rm,
                volume_kg: vol_kg.round(),
                max_reps,
                total_reps,
                top_set_label: top_label,
            });
        }

        if points.is_empty() {
            return;
        }

        let is_bw_only = active_ex.category == ExerciseCategory::Bodyweight
            && points.iter().all(|p| p.top_kg == 0.0);
        if is_bw_only
            && !matches!(
                self.history_ui.chart_metric,
                ChartMetric::MaxReps | ChartMetric::TotalReps
            )
        {
            self.history_ui.chart_metric = ChartMetric::MaxReps;
        } else if !is_bw_only
            && matches!(
                self.history_ui.chart_metric,
                ChartMetric::MaxReps | ChartMetric::TotalReps
            )
        {
            self.history_ui.chart_metric = ChartMetric::TopKg;
        }

        let visible: Vec<Pt> = match self.history_ui.chart_range {
            RangePreset::Last5 => {
                let start = points.len().saturating_sub(5);
                points[start..].to_vec()
            }
            RangePreset::Last10 => {
                let start = points.len().saturating_sub(10);
                points[start..].to_vec()
            }
            RangePreset::All => points,
        };

        let chart_metric = self.history_ui.chart_metric;
        let val_of = move |p: &Pt| -> f64 {
            match chart_metric {
                ChartMetric::TopKg => p.top_kg,
                ChartMetric::Est1Rm => p.est_1rm,
                ChartMetric::VolumeKg => p.volume_kg,
                ChartMetric::MaxReps => p.max_reps as f64,
                ChartMetric::TotalReps => p.total_reps as f64,
            }
        };
        let unit = match chart_metric {
            ChartMetric::MaxReps | ChartMetric::TotalReps => "reps",
            _ => "kg",
        };

        theme::card_frame().show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.label(
                    egui::RichText::new(format!("{} Insights", active_ex.name))
                        .size(16.5)
                        .strong(),
                );
                let first_v = val_of(&visible[0]);
                let last_v = val_of(visible.last().unwrap());
                let delta = ((last_v - first_v) * 10.0).round() / 10.0;
                let delta_lbl = if visible.len() < 2 {
                    format!("{} {unit}", fmt_kg(last_v))
                } else {
                    format!(
                        "{}{} {unit}",
                        if delta >= 0.0 { "+" } else { "" },
                        fmt_kg(delta)
                    )
                };
                theme::badge_chip(
                    ui,
                    &delta_lbl,
                    if delta >= 0.0 { EMERALD_SOFT } else { AMBER_SOFT },
                    if delta >= 0.0 { EMERALD } else { AMBER },
                );
            });

            ui.add_space(6.0);
            ui.horizontal_wrapped(|ui| {
                for ex in ex_with_history {
                    if theme::pill_btn(ui, &ex.name, ex.id == active_ex.id).clicked() {
                        self.history_ui.chart_exercise_id = ex.id.clone();
                        self.history_ui.chart_selected_session_id = None;
                    }
                }
            });

            ui.add_space(6.0);
            ui.horizontal_wrapped(|ui| {
                if is_bw_only {
                    for (m, lbl) in [
                        (ChartMetric::MaxReps, "Best Set Reps"),
                        (ChartMetric::TotalReps, "Total Reps"),
                    ] {
                        if theme::pill_btn(ui, lbl, self.history_ui.chart_metric == m).clicked() {
                            self.history_ui.chart_metric = m;
                        }
                    }
                } else {
                    for (m, lbl) in [
                        (ChartMetric::TopKg, "Top Weight (kg)"),
                        (ChartMetric::Est1Rm, "Est. 1RM (kg)"),
                        (ChartMetric::VolumeKg, "Volume (kg)"),
                    ] {
                        if theme::pill_btn(ui, lbl, self.history_ui.chart_metric == m).clicked() {
                            self.history_ui.chart_metric = m;
                        }
                    }
                }
                ui.add_space(12.0);
                for (r, lbl) in [
                    (RangePreset::Last5, "Last 5"),
                    (RangePreset::Last10, "Last 10"),
                    (RangePreset::All, "All"),
                ] {
                    if theme::pill_btn(ui, lbl, self.history_ui.chart_range == r).clicked() {
                        self.history_ui.chart_range = r;
                    }
                }
            });

            ui.add_space(8.0);

            let chart_size = egui::vec2(ui.available_width().max(260.0), 175.0);
            let (rect, response) = ui.allocate_exact_size(chart_size, Sense::click());
            let painter = ui.painter_at(rect);
            painter.rect_filled(rect, CornerRadius::same(12), BG_INSET);

            let pad_l = 48.0_f32;
            let pad_r = 22.0_f32;
            let pad_t = 22.0_f32;
            let pad_b = 28.0_f32;
            let inner_w = (rect.width() - pad_l - pad_r).max(40.0);
            let inner_h = (rect.height() - pad_t - pad_b).max(40.0);

            let raw_min = visible.iter().map(&val_of).fold(f64::MAX, f64::min);
            let raw_max = visible.iter().map(&val_of).fold(0.0_f64, f64::max);
            let span = (raw_max - raw_min).max(1.0);
            let min_v = (raw_min - span * 0.25).max(0.0);
            let max_v = raw_max + span * 0.2;

            for i in 0..=2 {
                let frac = i as f32 / 2.0;
                let y = rect.min.y + pad_t + (1.0 - frac) * inner_h;
                painter.line_segment(
                    [
                        Pos2::new(rect.min.x + pad_l, y),
                        Pos2::new(rect.max.x - pad_r, y),
                    ],
                    Stroke::new(1.0, BORDER_SUBTLE),
                );
                let grid_val = min_v + (max_v - min_v) * frac as f64;
                painter.text(
                    Pos2::new(rect.min.x + 6.0, y),
                    egui::Align2::LEFT_CENTER,
                    fmt_kg(grid_val),
                    FontId::monospace(10.5),
                    TEXT_MUTED,
                );
            }

            let mut coords = Vec::with_capacity(visible.len());
            for (idx, p) in visible.iter().enumerate() {
                let x = if visible.len() == 1 {
                    rect.min.x + pad_l + inner_w * 0.5
                } else {
                    rect.min.x + pad_l + (idx as f32 / (visible.len() - 1) as f32) * inner_w
                };
                let v = val_of(p);
                let ratio = ((v - min_v) / (max_v - min_v).max(0.001)) as f32;
                let y = rect.min.y + pad_t + inner_h - ratio * inner_h;
                coords.push((Pos2::new(x, y), p, v));
            }

            if coords.len() >= 2 {
                let line_pts: Vec<Pos2> = coords.iter().map(|c| c.0).collect();
                painter.add(Shape::line(line_pts, Stroke::new(2.5, EMERALD)));
            }

            if response.clicked() {
                if let Some(pointer) = response.interact_pointer_pos() {
                    if let Some((_, p, _)) = coords
                        .iter()
                        .min_by(|a, b| a.0.distance(pointer).total_cmp(&b.0.distance(pointer)))
                    {
                        self.history_ui.chart_selected_session_id = Some(p.session_id.clone());
                    }
                }
            }

            let focused_id = self
                .history_ui
                .chart_selected_session_id
                .as_deref()
                .filter(|id| visible.iter().any(|p| &p.session_id == id))
                .map(str::to_string)
                .unwrap_or_else(|| visible.last().unwrap().session_id.clone());

            for (pos, p, v) in &coords {
                let is_sel = p.session_id == focused_id;
                painter.circle_filled(
                    *pos,
                    if is_sel { 6.0 } else { 4.2 },
                    if is_sel { AMBER } else { EMERALD },
                );
                painter.text(
                    Pos2::new(pos.x, rect.max.y - 10.0),
                    egui::Align2::CENTER_CENTER,
                    &p.date_label,
                    FontId::proportional(10.0),
                    TEXT_MUTED,
                );
                if is_sel {
                    painter.text(
                        Pos2::new(pos.x, pos.y - 12.0),
                        egui::Align2::CENTER_CENTER,
                        format!("{} {unit}", fmt_kg(*v)),
                        FontId::monospace(11.0),
                        AMBER,
                    );
                }
            }

            if let Some(focused) = visible.iter().find(|p| p.session_id == focused_id) {
                ui.add_space(6.0);
                ui.horizontal_wrapped(|ui| {
                    ui.label(
                        egui::RichText::new(format!(
                            "Selected: {} ({}) • Top Set: {}",
                            focused.date_label, focused.date_iso, focused.top_set_label
                        ))
                        .color(TEXT_PRIMARY)
                        .size(12.5),
                    );
                    if let Some(rec) = records.get(&active_ex.id) {
                        ui.label(
                            egui::RichText::new(format!(
                                "• All-Time PR: {} kg × {} (Est. 1RM {} kg)",
                                fmt_kg(rec.heaviest_weight_kg),
                                rec.heaviest_reps,
                                rec.best_est_1rm_kg
                            ))
                            .color(AMBER)
                            .size(12.5),
                        );
                    }
                });
            }
        });
    }
}
