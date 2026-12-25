use std::time::{Duration, Instant};

use eframe::egui::{self, Color32, CornerRadius, Margin, Stroke};

use crate::nutrition::format_duration_clock;
use crate::theme::{
    self, AMBER, BG_ELEVATED, BG_SURFACE, BORDER_SUBTLE, EMERALD, EMERALD_SOFT, TEXT_MUTED,
    TEXT_PRIMARY, TEXT_SECONDARY,
};

use super::state::MainTab;
use super::IronPulseApp;

impl IronPulseApp {
    pub(super) fn tick_timers(&mut self, ctx: &egui::Context) {
        let now = Instant::now();
        if let Some(toast) = &self.toast {
            if now >= toast.expires_at {
                self.toast = None;
            }
        }

        if let Some(rt) = &mut self.rest_timer {
            if rt.seconds_left > 0 {
                let elapsed = now.duration_since(rt.last_tick).as_secs() as i64;
                if elapsed >= 1 {
                    rt.seconds_left = (rt.seconds_left - elapsed).max(0);
                    rt.last_tick += Duration::from_secs(elapsed as u64);
                }
                ctx.request_repaint_after(Duration::from_millis(250));
            }
        }

        if self.show_active_workout && self.state.active_draft.is_some() {
            ctx.request_repaint_after(Duration::from_millis(1000));
        }
    }

    pub(super) fn render_top_bar(&mut self, ui: &mut egui::Ui) {
        let top_frame = egui::Frame::new()
            .fill(BG_SURFACE)
            .stroke(Stroke::new(1.0, BORDER_SUBTLE))
            .inner_margin(Margin::symmetric(16, 10));

        egui::Panel::top("ironpulse_topbar")
            .frame(top_frame)
            .show(ui, |ui| {
                ui.horizontal(|ui| {
                    egui::Frame::new()
                        .fill(EMERALD)
                        .corner_radius(CornerRadius::same(8))
                        .inner_margin(Margin::symmetric(8, 4))
                        .show(ui, |ui| {
                            ui.label(
                                egui::RichText::new("IP")
                                    .color(Color32::from_rgb(10, 20, 15))
                                    .strong()
                                    .size(14.0),
                            );
                        });
                    ui.label(
                        egui::RichText::new("IronPulse")
                            .color(TEXT_PRIMARY)
                            .strong()
                            .size(18.0),
                    );
                    theme::badge_chip(ui, "KG", EMERALD_SOFT, EMERALD);
                    ui.label(
                        egui::RichText::new("Windows Desktop Twin")
                            .color(TEXT_MUTED)
                            .size(12.0),
                    );

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        let is_viewing_active = self.active_tab == MainTab::Train
                            && self.show_active_workout
                            && self.state.active_draft.is_some();

                        if self.state.active_draft.is_some()
                            && !is_viewing_active
                            && theme::primary_btn(ui, "> Active Workout", egui::vec2(0.0, 32.0))
                                .clicked()
                        {
                            self.active_tab = MainTab::Train;
                            self.show_active_workout = true;
                        }

                        if theme::secondary_btn(ui, "Save / Backup", egui::vec2(0.0, 30.0))
                            .clicked()
                        {
                            self.show_active_workout = false;
                            self.active_tab = MainTab::History;
                        }
                    });
                });

                if let Some(toast) = &self.toast {
                    ui.add_space(6.0);
                    theme::banner_frame(EMERALD_SOFT, EMERALD).show(ui, |ui| {
                        ui.label(
                            egui::RichText::new(&toast.message)
                                .color(EMERALD)
                                .strong()
                                .size(13.0),
                        );
                    });
                }
            });
    }

    pub(super) fn render_bottom_bars(&mut self, ui: &mut egui::Ui) {
        let nav_frame = egui::Frame::new()
            .fill(BG_SURFACE)
            .stroke(Stroke::new(1.0, BORDER_SUBTLE))
            .inner_margin(Margin::symmetric(14, 8));

        egui::Panel::bottom("ironpulse_nav")
            .frame(nav_frame)
            .show(ui, |ui| {
                let col_w = ((ui.available_width() - 24.0) / 4.0).max(80.0);
                ui.horizontal(|ui| {
                    for (tab, label) in [
                        (MainTab::Train, "Train"),
                        (MainTab::Exercises, "Exercises"),
                        (MainTab::History, "History"),
                        (MainTab::Food, "Food"),
                    ] {
                        let active = self.active_tab == tab;
                        let (fill, stroke_col, txt_col) = if active {
                            (EMERALD_SOFT, EMERALD, EMERALD)
                        } else {
                            (BG_ELEVATED, BORDER_SUBTLE, TEXT_SECONDARY)
                        };
                        let btn = egui::Button::new(
                            egui::RichText::new(label).color(txt_col).strong().size(14.0),
                        )
                        .fill(fill)
                        .stroke(Stroke::new(1.0, stroke_col))
                        .corner_radius(CornerRadius::same(10))
                        .min_size(egui::vec2(col_w, 38.0));
                        if ui.add(btn).clicked() {
                            if tab == MainTab::Train
                                && self.active_tab == MainTab::Train
                                && self.show_active_workout
                            {
                                self.show_active_workout = false;
                            } else {
                                self.active_tab = tab;
                                if tab != MainTab::Train {
                                    self.show_active_workout = false;
                                }
                            }
                        }
                    }
                });
            });

        let mut rt_action: Option<&'static str> = None;
        if let Some(rt) = &self.rest_timer {
            let rt_frame = egui::Frame::new()
                .fill(BG_ELEVATED)
                .stroke(Stroke::new(
                    1.2,
                    if rt.seconds_left == 0 {
                        EMERALD
                    } else {
                        BORDER_SUBTLE
                    },
                ))
                .inner_margin(Margin::symmetric(16, 10));

            egui::Panel::bottom("ironpulse_rest_timer")
                .frame(rt_frame)
                .show(ui, |ui| {
                    ui.horizontal(|ui| {
                        let clock = if rt.seconds_left > 0 {
                            format_duration_clock(rt.seconds_left)
                        } else {
                            "Rest Complete!".to_string()
                        };
                        theme::mono_heading(
                            ui,
                            clock,
                            18.0,
                            if rt.seconds_left > 0 { EMERALD } else { AMBER },
                        );
                        ui.label(
                            egui::RichText::new(format!("Rest • {}", rt.exercise_name))
                                .color(TEXT_SECONDARY)
                                .size(13.0),
                        );

                        ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                            if theme::ghost_btn(ui, "Skip", egui::vec2(58.0, 30.0)).clicked() {
                                rt_action = Some("skip");
                            }
                            if rt.last_logged.is_some()
                                && theme::ghost_btn(ui, "Undo Set", egui::vec2(78.0, 30.0))
                                    .clicked()
                            {
                                rt_action = Some("undo");
                            }
                            if theme::secondary_btn(ui, "+30s", egui::vec2(58.0, 30.0)).clicked() {
                                rt_action = Some("add30");
                            }
                            if theme::secondary_btn(ui, "-15s", egui::vec2(58.0, 30.0)).clicked() {
                                rt_action = Some("sub15");
                            }
                        });
                    });
                });
        }

        if let Some(act) = rt_action {
            match act {
                "skip" => self.rest_timer = None,
                "sub15" => {
                    if let Some(rt) = &mut self.rest_timer {
                        rt.seconds_left = (rt.seconds_left - 15).max(0);
                    }
                }
                "add30" => {
                    if let Some(rt) = &mut self.rest_timer {
                        rt.seconds_left += 30;
                    }
                }
                "undo" => {
                    if let Some((ex_id, set_id)) =
                        self.rest_timer.as_ref().and_then(|r| r.last_logged.clone())
                    {
                        if let Some(draft) = &mut self.state.active_draft {
                            for ex in &mut draft.exercises {
                                if ex.exercise_id == ex_id {
                                    for s in &mut ex.sets {
                                        if s.id == set_id {
                                            s.completed = false;
                                        }
                                    }
                                }
                            }
                        }
                        self.rest_timer = None;
                        self.save_now();
                        self.notify("Undid last logged set");
                    }
                }
                _ => {}
            }
        }
    }
}
