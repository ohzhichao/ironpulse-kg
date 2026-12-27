use std::collections::{HashMap, HashSet};

use crate::models::{Exercise, WorkoutSession, WorkoutSet};
use crate::progression::{clamp_kg, fmt_kg};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum PRKind {
    Weight,
    OneRm,
    Volume,
    Reps,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ExerciseRecordSummary {
    pub exercise_id: String,
    pub session_count: usize,
    pub heaviest_weight_kg: f64,
    pub heaviest_reps: u32,
    pub best_est_1rm_kg: f64,
    pub best_set_volume_kg: f64,
    pub max_reps: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SetPRBadge {
    pub set_id: String,
    pub exercise_id: String,
    pub kinds: Vec<PRKind>,
    pub label: &'static str,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ExercisePRHighlight {
    pub exercise_id: String,
    pub headline: String,
    pub detail: String,
    pub kinds: Vec<PRKind>,
}

#[derive(Debug, Clone, Default)]
pub struct SessionPRResult {
    pub pr_by_set_id: HashMap<String, SetPRBadge>,
    pub highlights: Vec<ExercisePRHighlight>,
}

pub fn estimate_one_rep_max_kg(weight_kg: f64, reps: u32) -> f64 {
    if weight_kg <= 0.0 || reps == 0 {
        return 0.0;
    }
    if reps == 1 {
        return clamp_kg(weight_kg);
    }
    ((weight_kg * (1.0 + reps as f64 / 30.0)) * 10.0).round() / 10.0
}

pub fn compute_all_exercise_records(
    sessions: &[WorkoutSession],
    sets: &[WorkoutSet],
) -> HashMap<String, ExerciseRecordSummary> {
    let completed_ids: HashSet<&str> = sessions
        .iter()
        .filter(|s| s.completed_at.is_some())
        .map(|s| s.id.as_str())
        .collect();

    let mut sessions_by_ex: HashMap<String, HashSet<String>> = HashMap::new();
    let mut records: HashMap<String, ExerciseRecordSummary> = HashMap::new();

    for s in sets {
        if !completed_ids.contains(s.session_id.as_str()) || !s.completed || s.is_warmup.unwrap_or(false) {
            continue;
        }

        let seen = sessions_by_ex.entry(s.exercise_id.clone()).or_default();
        seen.insert(s.session_id.clone());

        let w = clamp_kg(s.weight_kg);
        let est_1rm = estimate_one_rep_max_kg(w, s.reps);
        let vol = ((w * s.reps as f64) * 10.0).round() / 10.0;

        let entry = records
            .entry(s.exercise_id.clone())
            .or_insert_with(|| ExerciseRecordSummary {
                exercise_id: s.exercise_id.clone(),
                session_count: seen.len(),
                heaviest_weight_kg: w,
                heaviest_reps: s.reps,
                best_est_1rm_kg: est_1rm,
                best_set_volume_kg: vol,
                max_reps: s.reps,
            });

        entry.session_count = seen.len();
        if w > entry.heaviest_weight_kg
            || ((w - entry.heaviest_weight_kg).abs() < 1e-6 && s.reps > entry.heaviest_reps)
        {
            entry.heaviest_weight_kg = w;
            entry.heaviest_reps = s.reps;
        }
        if est_1rm > entry.best_est_1rm_kg {
            entry.best_est_1rm_kg = est_1rm;
        }
        if vol > entry.best_set_volume_kg {
            entry.best_set_volume_kg = vol;
        }
        if s.reps > entry.max_reps {
            entry.max_reps = s.reps;
        }
    }

    records
}

#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct PRBaseline {
    pub best_weight_kg: f64,
    pub best_est_1rm_kg: f64,
    pub best_volume_kg: f64,
    pub best_reps: u32,
}

impl PRBaseline {
    fn fold_set(&mut self, s: &WorkoutSet) {
        let w = clamp_kg(s.weight_kg);
        let est_1rm = estimate_one_rep_max_kg(w, s.reps);
        let vol = ((w * s.reps as f64) * 10.0).round() / 10.0;
        if w > self.best_weight_kg {
            self.best_weight_kg = w;
        }
        if est_1rm > self.best_est_1rm_kg {
            self.best_est_1rm_kg = est_1rm;
        }
        if vol > self.best_volume_kg {
            self.best_volume_kg = vol;
        }
        if s.reps > self.best_reps {
            self.best_reps = s.reps;
        }
    }
}

pub fn evaluate_sets_against_baselines(
    target_sets: &[WorkoutSet],
    baselines: &HashMap<String, PRBaseline>,
    exercise_map: &HashMap<&str, &Exercise>,
) -> SessionPRResult {
    let mut working_target: Vec<&WorkoutSet> = target_sets
        .iter()
        .filter(|s| s.completed && !s.is_warmup.unwrap_or(false))
        .collect();
    if working_target.is_empty() {
        return SessionPRResult::default();
    }
    working_target.sort_by(|a, b| {
        a.exercise_id
            .cmp(&b.exercise_id)
            .then_with(|| a.set_number.cmp(&b.set_number))
    });

    let mut working_bases: HashMap<&str, PRBaseline> = HashMap::new();
    let mut pr_by_set_id: HashMap<String, SetPRBadge> = HashMap::new();
    struct BestHighlight<'a> {
        kinds: Vec<PRKind>,
        best_set: &'a WorkoutSet,
        badge_label: &'static str,
    }
    let mut best_per_ex: HashMap<&str, BestHighlight<'_>> = HashMap::new();

    for s in working_target {
        let ex_key = s.exercise_id.as_str();
        let base = if let Some(b) = working_bases.get_mut(ex_key) {
            b
        } else if let Some(&prior) = baselines.get(ex_key) {
            working_bases.entry(ex_key).or_insert(prior)
        } else {
            continue;
        };

        let w = clamp_kg(s.weight_kg);
        let mut kinds = Vec::new();
        if w > 0.0 {
            let est_1rm = estimate_one_rep_max_kg(w, s.reps);
            let vol = ((w * s.reps as f64) * 10.0).round() / 10.0;

            if w > base.best_weight_kg {
                kinds.push(PRKind::Weight);
                base.best_weight_kg = w;
            }
            if est_1rm > base.best_est_1rm_kg {
                kinds.push(PRKind::OneRm);
                base.best_est_1rm_kg = est_1rm;
            }
            if vol > base.best_volume_kg {
                kinds.push(PRKind::Volume);
                base.best_volume_kg = vol;
            }
            if s.reps > base.best_reps {
                base.best_reps = s.reps;
            }
        } else if s.reps > base.best_reps {
            kinds.push(PRKind::Reps);
            base.best_reps = s.reps;
        }

        if kinds.is_empty() {
            continue;
        }

        let label = if kinds.contains(&PRKind::Weight) {
            "Weight PR"
        } else if kinds.contains(&PRKind::OneRm) {
            "1RM PR"
        } else if kinds.contains(&PRKind::Reps) {
            "Rep PR"
        } else {
            "Volume PR"
        };

        pr_by_set_id.insert(
            s.id.clone(),
            SetPRBadge {
                set_id: s.id.clone(),
                exercise_id: s.exercise_id.clone(),
                kinds: kinds.clone(),
                label,
            },
        );

        let entry = best_per_ex.entry(ex_key).or_insert_with(|| BestHighlight {
            kinds: Vec::new(),
            best_set: s,
            badge_label: label,
        });
        for k in &kinds {
            if !entry.kinds.contains(k) {
                entry.kinds.push(*k);
            }
        }
        entry.best_set = s;
        if kinds.contains(&PRKind::Weight) {
            entry.badge_label = "Weight PR";
        }
    }

    let mut highlights = Vec::with_capacity(best_per_ex.len());
    for (ex_id, info) in best_per_ex {
        let ex_name = exercise_map.get(ex_id).map(|e| e.name.as_str()).unwrap_or(ex_id);
        let w = clamp_kg(info.best_set.weight_kg);
        let detail = if w > 0.0 {
            format!(
                "{} kg × {} (Est. 1RM {} kg)",
                fmt_kg(w),
                info.best_set.reps,
                estimate_one_rep_max_kg(w, info.best_set.reps)
            )
        } else {
            format!("{} reps", info.best_set.reps)
        };
        let headline = format!("{ex_name} — {}", info.badge_label);
        highlights.push(ExercisePRHighlight {
            exercise_id: ex_id.to_string(),
            headline,
            detail,
            kinds: info.kinds,
        });
    }
    highlights.sort_by(|a, b| a.headline.cmp(&b.headline));

    SessionPRResult {
        pr_by_set_id,
        highlights,
    }
}

pub fn evaluate_all_session_prs(
    sessions: &[WorkoutSession],
    sets_by_session: &HashMap<String, Vec<WorkoutSet>>,
    exercise_map: &HashMap<&str, &Exercise>,
) -> (HashMap<String, SessionPRResult>, HashMap<String, PRBaseline>) {
    let mut completed: Vec<&WorkoutSession> =
        sessions.iter().filter(|s| s.completed_at.is_some()).collect();
    completed.sort_by_key(|s| s.started_at);

    let mut running_baselines: HashMap<String, PRBaseline> = HashMap::new();
    let mut pr_by_session: HashMap<String, SessionPRResult> = HashMap::with_capacity(completed.len());

    let mut idx = 0;
    while idx < completed.len() {
        let batch_ts = completed[idx].started_at;
        let start = idx;
        while idx < completed.len() && completed[idx].started_at == batch_ts {
            idx += 1;
        }
        let batch = &completed[start..idx];
        for sess in batch {
            if let Some(sess_sets) = sets_by_session.get(&sess.id) {
                let res = evaluate_sets_against_baselines(sess_sets, &running_baselines, exercise_map);
                pr_by_session.insert(sess.id.clone(), res);
            } else {
                pr_by_session.insert(sess.id.clone(), SessionPRResult::default());
            }
        }
        for sess in batch {
            if let Some(sess_sets) = sets_by_session.get(&sess.id) {
                for s in sess_sets {
                    if s.completed && !s.is_warmup.unwrap_or(false) {
                        running_baselines
                            .entry(s.exercise_id.clone())
                            .or_default()
                            .fold_set(s);
                    }
                }
            }
        }
    }

    (pr_by_session, running_baselines)
}

#[cfg(test)]
pub fn evaluate_session_prs(
    target_started_at: i64,
    target_sets: &[WorkoutSet],
    completed_sessions: &[WorkoutSession],
    all_sets: &[WorkoutSet],
    exercise_map: &HashMap<&str, &Exercise>,
    exclude_session_id: Option<&str>,
) -> SessionPRResult {
    let prior_ids: HashSet<&str> = completed_sessions
        .iter()
        .filter(|s| {
            s.completed_at.is_some()
                && Some(s.id.as_str()) != exclude_session_id
                && s.started_at < target_started_at
        })
        .map(|s| s.id.as_str())
        .collect();

    let mut baseline_by_ex: HashMap<String, PRBaseline> = HashMap::new();
    for s in all_sets {
        if !prior_ids.contains(s.session_id.as_str()) || !s.completed || s.is_warmup.unwrap_or(false) {
            continue;
        }
        baseline_by_ex
            .entry(s.exercise_id.clone())
            .or_default()
            .fold_set(s);
    }

    evaluate_sets_against_baselines(target_sets, &baseline_by_ex, exercise_map)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::seed::starter_exercises;

    #[test]
    fn epley_one_rep_max_and_pr_evaluation() {
        assert_eq!(estimate_one_rep_max_kg(60.0, 12), 84.0);
        assert_eq!(estimate_one_rep_max_kg(100.0, 1), 100.0);
        assert_eq!(estimate_one_rep_max_kg(0.0, 15), 0.0);

        let ex_list = starter_exercises();
        let ex_map: HashMap<&str, &Exercise> = ex_list.iter().map(|e| (e.id.as_str(), e)).collect();

        let prior_sess = WorkoutSession {
            id: "s1".into(),
            date: "2026-12-09".into(),
            routine_id: None,
            routine_name: "Push Day".into(),
            started_at: 1_000_000,
            completed_at: Some(2_000_000),
            notes: None,
            is_sample: None,
        };
        let prior_sets = vec![
            WorkoutSet {
                id: "p1".into(),
                session_id: "s1".into(),
                exercise_id: "bb-bench-press".into(),
                set_number: 1,
                weight_kg: 60.0,
                reps: 10,
                completed: true,
                is_warmup: None,
            },
            WorkoutSet {
                id: "p2".into(),
                session_id: "s1".into(),
                exercise_id: "bw-pushup".into(),
                set_number: 1,
                weight_kg: 0.0,
                reps: 15,
                completed: true,
                is_warmup: None,
            },
        ];

        let target_sets = vec![
            WorkoutSet {
                id: "n1".into(),
                session_id: "s2".into(),
                exercise_id: "bb-bench-press".into(),
                set_number: 1,
                weight_kg: 65.0,
                reps: 10,
                completed: true,
                is_warmup: None,
            },
            WorkoutSet {
                id: "n2".into(),
                session_id: "s2".into(),
                exercise_id: "bb-bench-press".into(),
                set_number: 2,
                weight_kg: 65.0,
                reps: 10,
                completed: true,
                is_warmup: None,
            },
            WorkoutSet {
                id: "n3".into(),
                session_id: "s2".into(),
                exercise_id: "bb-bench-press".into(),
                set_number: 3,
                weight_kg: 65.0,
                reps: 11,
                completed: true,
                is_warmup: None,
            },
            WorkoutSet {
                id: "n4".into(),
                session_id: "s2".into(),
                exercise_id: "bw-pushup".into(),
                set_number: 1,
                weight_kg: 0.0,
                reps: 17,
                completed: true,
                is_warmup: None,
            },
        ];

        let res = evaluate_session_prs(
            3_000_000,
            &target_sets,
            &[prior_sess],
            &prior_sets,
            &ex_map,
            None,
        );
        assert_eq!(
            res.pr_by_set_id["n1"].kinds,
            vec![PRKind::Weight, PRKind::OneRm, PRKind::Volume]
        );
        assert!(!res.pr_by_set_id.contains_key("n2"));
        assert_eq!(res.pr_by_set_id["n3"].kinds, vec![PRKind::OneRm, PRKind::Volume]);
        assert_eq!(res.pr_by_set_id["n4"].kinds, vec![PRKind::Reps]);
        assert_eq!(res.highlights.len(), 2);
    }
}
