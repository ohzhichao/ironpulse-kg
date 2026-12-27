mod exercises_view;
mod history_view;
mod nutrition_view;
mod shell;
mod state;
mod train_view;
mod workout_view;

use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::time::{Duration, Instant};

use chrono::{Local, Utc};
use eframe::egui::{self, Margin};

use crate::media::{attach_image_file_to_exercise, MediaCache};
use crate::models::{
    ActiveDraftExercise, ActiveWorkoutDraft, AppStateData, Exercise, RoutineTemplate,
    WorkoutSession, WorkoutSet,
};
use crate::progression::{
    calculate_all_progression_suggestions, calculate_progression_suggestion, clamp_kg, fmt_kg,
    ProgressionSuggestion,
};
use crate::records::{
    compute_all_exercise_records, evaluate_all_session_prs, evaluate_sets_against_baselines,
    ExerciseRecordSummary, PRBaseline, SessionPRResult,
};
use crate::storage::{load_or_init_save, save_state_atomic};
use crate::theme::BG_APP;

pub use state::NUTRITION_GOAL_PRESETS;
use state::{
    ActiveWorkoutUiState, HistoryUiState, LibraryUiState, MainTab, NutritionUiState,
    RestTimerState, ToastState, TrainUiState,
};

#[derive(Default)]
pub struct DerivedWorkoutCache {
    pub dirty: bool,
    pub exercise_index: HashMap<String, usize>,
    pub suggestions: HashMap<String, ProgressionSuggestion>,
    pub records: HashMap<String, ExerciseRecordSummary>,
    pub sets_by_session: HashMap<String, Vec<WorkoutSet>>,
    pub completed_sessions_desc: Vec<WorkoutSession>,
    pub pr_by_session: HashMap<String, SessionPRResult>,
    pub pr_baselines: HashMap<String, PRBaseline>,
    pub live_draft_prs: SessionPRResult,
    pub total_volume_kg: f64,
    pub active_days_count: usize,
}

pub struct IronPulseApp {
    pub(super) save_path: PathBuf,
    pub(super) state: AppStateData,
    pub(super) derived: DerivedWorkoutCache,
    pub(super) media_cache: MediaCache,
    next_id_seq: u64,

    pub(super) active_tab: MainTab,
    pub(super) show_active_workout: bool,
    pub(super) pending_routine_replace: Option<RoutineTemplate>,
    pub(super) rest_timer: Option<RestTimerState>,
    pub(super) toast: Option<ToastState>,

    pub(super) train_ui: TrainUiState,
    pub(super) workout_ui: ActiveWorkoutUiState,
    pub(super) library_ui: LibraryUiState,
    pub(super) history_ui: HistoryUiState,
    pub(super) nutrition_ui: NutritionUiState,
}

impl IronPulseApp {
    pub fn new(save_path: PathBuf) -> Self {
        let (state, warn) = load_or_init_save(&save_path);
        let toast = warn.map(|w| ToastState {
            message: w,
            expires_at: Instant::now() + Duration::from_secs(5),
        });
        let initial_targets = state.nutrition_targets.clone();
        let mut app = Self {
            save_path,
            state,
            derived: DerivedWorkoutCache {
                dirty: true,
                ..Default::default()
            },
            media_cache: MediaCache::default(),
            next_id_seq: 1,

            active_tab: MainTab::Train,
            show_active_workout: false,
            pending_routine_replace: None,
            rest_timer: None,
            toast,

            train_ui: TrainUiState::default(),
            workout_ui: ActiveWorkoutUiState::default(),
            library_ui: LibraryUiState::default(),
            history_ui: HistoryUiState::default(),
            nutrition_ui: NutritionUiState::new(initial_targets),
        };
        app.ensure_derived_cache();
        app
    }

    pub(super) fn next_uid(&mut self, prefix: &str) -> String {
        let seq = self.next_id_seq;
        self.next_id_seq += 1;
        format!("{prefix}-{}-{seq}", Utc::now().timestamp_millis())
    }

    pub(super) fn notify(&mut self, msg: impl Into<String>) {
        self.toast = Some(ToastState {
            message: msg.into(),
            expires_at: Instant::now() + Duration::from_secs(3),
        });
    }

    pub(super) fn refresh_live_draft_prs(&mut self) {
        let Some(draft) = &self.state.active_draft else {
            self.derived.live_draft_prs = SessionPRResult::default();
            return;
        };
        let completed_draft_sets: Vec<WorkoutSet> = draft
            .exercises
            .iter()
            .flat_map(|e| e.sets.iter().filter(|s| s.completed).cloned())
            .collect();
        let ex_refs: HashMap<&str, &Exercise> = self
            .state
            .exercises
            .iter()
            .map(|e| (e.id.as_str(), e))
            .collect();
        self.derived.live_draft_prs = evaluate_sets_against_baselines(
            &completed_draft_sets,
            &self.derived.pr_baselines,
            &ex_refs,
        );
    }

    pub(super) fn ensure_derived_cache(&mut self) {
        if !self.derived.dirty {
            return;
        }
        let mut exercise_index = HashMap::with_capacity(self.state.exercises.len());
        for (idx, ex) in self.state.exercises.iter().enumerate() {
            exercise_index.insert(ex.id.clone(), idx);
        }

        let mut sets_by_session: HashMap<String, Vec<WorkoutSet>> = HashMap::new();
        for s in &self.state.sets {
            sets_by_session
                .entry(s.session_id.clone())
                .or_default()
                .push(s.clone());
        }

        let suggestions = calculate_all_progression_suggestions(
            &self.state.exercises,
            &self.state.sessions,
            &self.state.sets,
        );
        let records = compute_all_exercise_records(&self.state.sessions, &self.state.sets);

        let mut completed_sessions_desc: Vec<WorkoutSession> = self
            .state
            .sessions
            .iter()
            .filter(|s| s.completed_at.is_some())
            .cloned()
            .collect();
        completed_sessions_desc.sort_by_key(|s| Reverse(s.started_at));

        let mut total_volume_kg = 0.0_f64;
        let mut active_days = HashSet::new();
        for sess in &completed_sessions_desc {
            active_days.insert(sess.date.as_str());
            if let Some(list) = sets_by_session.get(&sess.id) {
                for st in list {
                    if st.completed {
                        total_volume_kg += clamp_kg(st.weight_kg) * st.reps as f64;
                    }
                }
            }
        }
        let active_days_count = active_days.len();

        let ex_refs: HashMap<&str, &Exercise> = self
            .state
            .exercises
            .iter()
            .map(|e| (e.id.as_str(), e))
            .collect();
        let (pr_by_session, pr_baselines) =
            evaluate_all_session_prs(&self.state.sessions, &sets_by_session, &ex_refs);

        self.derived.exercise_index = exercise_index;
        self.derived.sets_by_session = sets_by_session;
        self.derived.suggestions = suggestions;
        self.derived.records = records;
        self.derived.completed_sessions_desc = completed_sessions_desc;
        self.derived.pr_by_session = pr_by_session;
        self.derived.pr_baselines = pr_baselines;
        self.derived.total_volume_kg = total_volume_kg;
        self.derived.active_days_count = active_days_count;
        self.derived.dirty = false;

        self.refresh_live_draft_prs();
    }

    pub(super) fn save_now(&mut self) {
        self.derived.dirty = true;
        if let Err(err) = save_state_atomic(&self.save_path, &self.state) {
            self.notify(err);
        }
    }

    pub(super) fn import_state(&mut self, next_state: AppStateData, notice: String) {
        self.state = next_state;
        self.nutrition_ui.draft_targets = self.state.nutrition_targets.clone();
        self.save_now();
        self.notify(notice);
    }

    pub(super) fn find_exercise(&self, id: &str) -> Option<&Exercise> {
        if !self.derived.dirty {
            if let Some(&idx) = self.derived.exercise_index.get(id) {
                return self.state.exercises.get(idx);
            }
            return None;
        }
        self.state.exercises.iter().find(|e| e.id == id)
    }

    pub(super) fn build_draft_exercise(
        &mut self,
        ex: &Exercise,
        sets_count: u32,
        session_id: &str,
    ) -> ActiveDraftExercise {
        self.ensure_derived_cache();
        let sug = self
            .derived
            .suggestions
            .get(&ex.id)
            .cloned()
            .unwrap_or_else(|| {
                calculate_progression_suggestion(ex, &self.state.sessions, &self.state.sets)
            });
        let count = sets_count.max(1) as usize;
        let mut sets = Vec::with_capacity(count);
        for i in 0..count {
            let reps = sug
                .suggested_reps
                .get(i)
                .copied()
                .unwrap_or(ex.default_progression.min_reps);
            sets.push(WorkoutSet {
                id: self.next_uid(&format!("set-{}", ex.id)),
                session_id: session_id.to_string(),
                exercise_id: ex.id.clone(),
                set_number: (i + 1) as u32,
                weight_kg: sug.suggested_weight_kg,
                reps,
                completed: false,
                is_warmup: None,
            });
        }
        ActiveDraftExercise {
            exercise_id: ex.id.clone(),
            sets,
        }
    }

    pub(super) fn start_routine(&mut self, routine: &RoutineTemplate, force_replace: bool) {
        let has_completed = self.state.active_draft.as_ref().is_some_and(|d| {
            d.exercises
                .iter()
                .any(|e| e.sets.iter().any(|s| s.completed))
        });
        if has_completed && !force_replace {
            self.pending_routine_replace = Some(routine.clone());
            return;
        }
        let now_ms = Utc::now().timestamp_millis();
        let session_id = self.next_uid("sess");
        let mut draft_exercises = Vec::new();
        for cfg in &routine.exercises {
            if let Some(ex) = self.find_exercise(&cfg.exercise_id).cloned() {
                draft_exercises.push(self.build_draft_exercise(&ex, cfg.target_sets, &session_id));
            }
        }
        self.state.active_draft = Some(ActiveWorkoutDraft {
            id: "current".to_string(),
            session_id,
            routine_id: Some(routine.id.clone()),
            routine_name: routine.name.clone(),
            started_at: now_ms,
            exercises: draft_exercises,
        });
        self.pending_routine_replace = None;
        self.workout_ui.confirm_discard_workout = false;
        self.show_active_workout = true;
        self.active_tab = MainTab::Train;
        self.save_now();
    }

    pub(super) fn start_empty_workout(&mut self) {
        let now_ms = Utc::now().timestamp_millis();
        let session_id = self.next_uid("sess");
        self.state.active_draft = Some(ActiveWorkoutDraft {
            id: "current".to_string(),
            session_id,
            routine_id: None,
            routine_name: "Quick Freestyle Workout".to_string(),
            started_at: now_ms,
            exercises: Vec::new(),
        });
        self.workout_ui.confirm_discard_workout = false;
        self.show_active_workout = true;
        self.active_tab = MainTab::Train;
        self.save_now();
    }

    pub(super) fn adjust_draft_set_weight(
        &mut self,
        ex_id: &str,
        set_id: &str,
        delta_kg: f64,
    ) {
        if let Some(draft) = &mut self.state.active_draft {
            if let Some(entry) = draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id) {
                if let Some(target_idx) = entry.sets.iter().position(|s| s.id == set_id) {
                    let old_w = entry.sets[target_idx].weight_kg;
                    let target_completed = entry.sets[target_idx].completed;
                    let next_w = clamp_kg(old_w + delta_kg);
                    entry.sets[target_idx].weight_kg = next_w;

                    if !target_completed {
                        for s in entry.sets.iter_mut().skip(target_idx + 1) {
                            if !s.completed && (s.weight_kg - old_w).abs() < 1e-6 {
                                s.weight_kg = next_w;
                            }
                        }
                    }
                }
            }
        }
        self.save_now();
    }

    pub(super) fn toggle_draft_set_complete(
        &mut self,
        ex_id: &str,
        set_id: &str,
        rest_secs: u32,
        ex_name: String,
    ) {
        let mut became_completed = false;
        let mut next_set_id: Option<String> = None;
        let mut toggled_weight = 0.0;
        let mut toggled_reps = 0;

        if let Some(draft) = &mut self.state.active_draft {
            if let Some(entry) = draft.exercises.iter_mut().find(|e| e.exercise_id == ex_id) {
                if let Some(s) = entry.sets.iter_mut().find(|s| s.id == set_id) {
                    s.completed = !s.completed;
                    became_completed = s.completed;
                    toggled_weight = s.weight_kg;
                    toggled_reps = s.reps;
                }
                if became_completed {
                    next_set_id = entry
                        .sets
                        .iter()
                        .find(|s| !s.completed)
                        .map(|s| s.id.clone());
                }
            }
        }

        if became_completed {
            if let Some(nid) = next_set_id {
                self.workout_ui
                    .selected_set_ids
                    .insert(ex_id.to_string(), nid);
            }
            if self.state.preferences.auto_start_rest_timer && rest_secs > 0 {
                self.rest_timer = Some(RestTimerState {
                    seconds_left: rest_secs as i64,
                    last_tick: Instant::now(),
                    exercise_name: ex_name.clone(),
                    last_logged: Some((ex_id.to_string(), set_id.to_string())),
                });
            }

            if let Some(draft) = &self.state.active_draft {
                let completed_draft_sets: Vec<WorkoutSet> = draft
                    .exercises
                    .iter()
                    .flat_map(|e| e.sets.iter().filter(|s| s.completed).cloned())
                    .collect();
                let ex_refs: HashMap<&str, &Exercise> = self
                    .state
                    .exercises
                    .iter()
                    .map(|e| (e.id.as_str(), e))
                    .collect();
                let prs = evaluate_sets_against_baselines(
                    &completed_draft_sets,
                    &self.derived.pr_baselines,
                    &ex_refs,
                );
                if let Some(badge) = prs.pr_by_set_id.get(set_id) {
                    let set_str = if toggled_weight > 0.0 {
                        format!("{} kg × {}", fmt_kg(toggled_weight), toggled_reps)
                    } else {
                        format!("{toggled_reps} reps")
                    };
                    self.notify(format!("New {}! {} ({set_str})", badge.label, ex_name));
                }
            }
        }
        self.save_now();
    }

    pub(super) fn attach_media_dialog(&mut self, ex_id: &str) {
        let result = if let Some(ex) = self.state.exercises.iter_mut().find(|e| e.id == ex_id) {
            attach_image_file_to_exercise(ex).map(|attached| (attached, ex.name.clone()))
        } else {
            return;
        };
        match result {
            Ok((true, name)) => {
                self.save_now();
                self.notify(format!("Attached form media to {name}"));
            }
            Ok((false, _)) => {}
            Err(err) => self.notify(err),
        }
    }

    pub(super) fn finish_active_workout(&mut self) {
        let Some(draft) = self.state.active_draft.take() else {
            return;
        };
        let now_ms = Utc::now().timestamp_millis();
        let new_sets: Vec<WorkoutSet> = draft
            .exercises
            .iter()
            .flat_map(|e| e.sets.iter().filter(|s| s.completed).cloned())
            .collect();

        let ex_refs: HashMap<&str, &Exercise> = self
            .state
            .exercises
            .iter()
            .map(|e| (e.id.as_str(), e))
            .collect();
        let prs = evaluate_sets_against_baselines(
            &new_sets,
            &self.derived.pr_baselines,
            &ex_refs,
        );

        let date = Local::now().date_naive().format("%Y-%m-%d").to_string();
        let trimmed_notes = self.workout_ui.finish_notes.trim().to_string();
        if !new_sets.is_empty() {
            self.state.sessions.push(WorkoutSession {
                id: draft.session_id,
                date,
                routine_id: draft.routine_id,
                routine_name: draft.routine_name,
                started_at: draft.started_at,
                completed_at: Some(now_ms),
                notes: if trimmed_notes.is_empty() {
                    None
                } else {
                    Some(trimmed_notes)
                },
                is_sample: None,
            });
            self.state.sets.extend(new_sets.clone());
        }

        self.workout_ui.finish_notes.clear();
        self.workout_ui.show_finish_modal = false;
        self.show_active_workout = false;
        self.rest_timer = None;
        self.active_tab = if new_sets.is_empty() {
            MainTab::Train
        } else {
            MainTab::History
        };
        self.save_now();
        self.ensure_derived_cache();

        if new_sets.is_empty() {
            self.notify("Empty workout closed");
        } else if !prs.highlights.is_empty() {
            self.notify(format!(
                "Workout saved! {} new Personal Record(s)!",
                prs.highlights.len()
            ));
        } else {
            self.notify(format!("Saved workout ({} sets)", new_sets.len()));
        }
    }
}

impl eframe::App for IronPulseApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        self.tick_timers(ui.ctx());
        self.ensure_derived_cache();
        self.render_top_bar(ui);
        self.render_bottom_bars(ui);

        let central_frame = egui::Frame::new()
            .fill(BG_APP)
            .inner_margin(Margin::symmetric(18, 12));

        egui::CentralPanel::default()
            .frame(central_frame)
            .show(ui, |ui| {
                egui::ScrollArea::vertical()
                    .auto_shrink([false, false])
                    .show(ui, |ui| {
                        let viewing_active = self.active_tab == MainTab::Train
                            && self.show_active_workout
                            && self.state.active_draft.is_some();

                        if viewing_active {
                            self.render_active_workout(ui);
                        } else {
                            match self.active_tab {
                                MainTab::Train => self.render_train_home(ui),
                                MainTab::Exercises => self.render_exercises_view(ui),
                                MainTab::History => self.render_history_view(ui),
                                MainTab::Food => self.render_nutrition_view(ui),
                            }
                        }
                    });
            });
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn app_workflow_routine_weight_carry_forward_and_finish() {
        let dir = std::env::temp_dir().join(format!("ironpulse-app-test-{}", Utc::now().timestamp_millis()));
        let save_path = dir.join("save.json");
        let mut app = IronPulseApp::new(save_path);

        let initial_sessions = app.state.sessions.len();
        let push = app.state.routines[0].clone();
        app.start_routine(&push, false);
        assert!(app.state.active_draft.is_some());
        assert!(app.show_active_workout);

        let (ex_id, s1_id, s2_id, orig_w) = {
            let ex = &app.state.active_draft.as_ref().unwrap().exercises[0];
            (
                ex.exercise_id.clone(),
                ex.sets[0].id.clone(),
                ex.sets[1].id.clone(),
                ex.sets[0].weight_kg,
            )
        };

        // Adjust set 1 weight -> should carry forward to set 2 & set 3
        app.adjust_draft_set_weight(&ex_id, &s1_id, 2.5);
        {
            let ex = &app.state.active_draft.as_ref().unwrap().exercises[0];
            assert_eq!(ex.sets[0].weight_kg, clamp_kg(orig_w + 2.5));
            assert_eq!(ex.sets[1].weight_kg, clamp_kg(orig_w + 2.5));
        }

        // Complete set 1 then adjust set 2 -> set 1 must remain unaffected
        app.toggle_draft_set_complete(&ex_id, &s1_id, 90, "Bench".to_string());
        app.adjust_draft_set_weight(&ex_id, &s2_id, -2.5);
        {
            let ex = &app.state.active_draft.as_ref().unwrap().exercises[0];
            assert_eq!(ex.sets[0].weight_kg, clamp_kg(orig_w + 2.5));
            assert_eq!(ex.sets[1].weight_kg, clamp_kg(orig_w));
        }

        app.finish_active_workout();
        assert!(app.state.active_draft.is_none());
        assert_eq!(app.state.sessions.len(), initial_sessions + 1);
        assert!(!app.derived.dirty);

        let _ = std::fs::remove_dir_all(&dir);
    }
}
