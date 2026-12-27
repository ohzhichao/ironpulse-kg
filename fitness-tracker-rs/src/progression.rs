use std::collections::HashMap;

use crate::models::{Exercise, ExerciseCategory, WorkoutSession, WorkoutSet};

pub const STANDARD_KG_PLATES: [f64; 7] = [25.0, 20.0, 15.0, 10.0, 5.0, 2.5, 1.25];

pub fn clamp_kg(kg: f64) -> f64 {
    let v = ((kg * 100.0).round() / 100.0).max(0.0);
    if v.abs() < 1e-9 { 0.0 } else { v }
}

pub fn round_to_increment(kg: f64, step: f64) -> f64 {
    if step <= 0.0 {
        return clamp_kg(kg);
    }
    clamp_kg((kg / step).round() * step)
}

pub fn fmt_kg(kg: f64) -> String {
    let v = clamp_kg(kg);
    if v.fract().abs() < 1e-6 {
        format!("{}", v.round() as i64)
    } else {
        format!("{v}")
    }
}

pub fn get_barbell_plates_per_side(total_kg: f64, bar_kg: f64) -> Option<Vec<f64>> {
    let total_hundredths = (total_kg * 100.0).round() as i64;
    let bar_hundredths = (bar_kg * 100.0).round() as i64;

    if total_hundredths < bar_hundredths {
        return None;
    }
    if total_hundredths == bar_hundredths {
        return Some(Vec::new());
    }

    let diff_hundredths = total_hundredths - bar_hundredths;
    if diff_hundredths % 2 != 0 {
        return None;
    }

    let mut remaining = diff_hundredths / 2;
    let mut plates = Vec::new();

    for &plate in &STANDARD_KG_PLATES {
        let plate_h = (plate * 100.0).round() as i64;
        while remaining >= plate_h {
            plates.push(plate);
            remaining -= plate_h;
        }
    }

    if remaining != 0 {
        return None;
    }

    Some(plates)
}

pub fn format_plate_summary(total_kg: f64, bar_kg: f64) -> Option<String> {
    let plates = get_barbell_plates_per_side(total_kg, bar_kg)?;
    let bar_str = fmt_kg(bar_kg);
    if plates.is_empty() {
        return Some(format!("Empty {bar_str} kg bar"));
    }
    let joined: Vec<String> = plates.into_iter().map(fmt_kg).collect();
    Some(format!("{bar_str}kg bar + [{}] / side", joined.join(" + ")))
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProgressionStatus {
    FirstTime,
    LevelUp,
    BuildReps,
    Hold,
    DeloadSuggested,
    UpgradeVariation,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ProgressionSuggestion {
    pub status: ProgressionStatus,
    pub suggested_weight_kg: f64,
    pub suggested_reps: Vec<u32>,
    pub headline: String,
    pub explanation: String,
    pub last_summary: Option<String>,
    pub deload_weight_kg: Option<f64>,
    pub next_exercise_id: Option<String>,
}

fn format_set_summary(sets: &[&WorkoutSet]) -> String {
    if sets.is_empty() {
        return String::new();
    }
    let first_w = clamp_kg(sets[0].weight_kg);
    let all_same = sets.iter().all(|s| (clamp_kg(s.weight_kg) - first_w).abs() < 1e-6);
    if all_same {
        let reps: Vec<String> = sets.iter().map(|s| s.reps.to_string()).collect();
        if first_w > 0.0 {
            format!("{} kg × {}", fmt_kg(first_w), reps.join(", "))
        } else {
            format!("BW × {}", reps.join(", "))
        }
    } else {
        sets.iter()
            .map(|s| {
                let w = clamp_kg(s.weight_kg);
                if w > 0.0 {
                    format!("{}kg×{}", fmt_kg(w), s.reps)
                } else {
                    format!("BW×{}", s.reps)
                }
            })
            .collect::<Vec<_>>()
            .join(", ")
    }
}

pub fn calculate_all_progression_suggestions(
    exercises: &[Exercise],
    completed_sessions: &[WorkoutSession],
    all_sets: &[WorkoutSet],
) -> HashMap<String, ProgressionSuggestion> {
    let session_by_id: HashMap<&str, &WorkoutSession> = completed_sessions
        .iter()
        .filter(|s| s.completed_at.is_some())
        .map(|s| (s.id.as_str(), s))
        .collect();

    let mut sets_by_ex_and_session: HashMap<&str, HashMap<&str, Vec<&WorkoutSet>>> = HashMap::new();
    for s in all_sets {
        if !s.completed || s.is_warmup.unwrap_or(false) || !session_by_id.contains_key(s.session_id.as_str()) {
            continue;
        }
        sets_by_ex_and_session
            .entry(s.exercise_id.as_str())
            .or_default()
            .entry(s.session_id.as_str())
            .or_default()
            .push(s);
    }

    let mut out = HashMap::with_capacity(exercises.len());
    for ex in exercises {
        let mut working_sessions: Vec<(&WorkoutSession, Vec<&WorkoutSet>)> =
            if let Some(by_sess) = sets_by_ex_and_session.remove(ex.id.as_str()) {
                by_sess
                    .into_iter()
                    .filter_map(|(sid, mut ex_sets)| {
                        let session = *session_by_id.get(sid)?;
                        if ex_sets.is_empty() {
                            return None;
                        }
                        ex_sets.sort_by_key(|s| s.set_number);
                        Some((session, ex_sets))
                    })
                    .collect()
            } else {
                Vec::new()
            };
        working_sessions.sort_by(|a, b| {
            b.0.date
                .cmp(&a.0.date)
                .then_with(|| b.0.started_at.cmp(&a.0.started_at))
        });
        out.insert(
            ex.id.clone(),
            compute_suggestion_from_working_sessions(ex, working_sessions),
        );
    }
    out
}

pub fn calculate_progression_suggestion(
    exercise: &Exercise,
    completed_sessions: &[WorkoutSession],
    all_sets: &[WorkoutSet],
) -> ProgressionSuggestion {
    let mut sets_by_session: HashMap<&str, Vec<&WorkoutSet>> = HashMap::new();
    for s in all_sets {
        if s.exercise_id == exercise.id && s.completed && !s.is_warmup.unwrap_or(false) {
            sets_by_session.entry(s.session_id.as_str()).or_default().push(s);
        }
    }

    let mut working_sessions: Vec<(&WorkoutSession, Vec<&WorkoutSet>)> = completed_sessions
        .iter()
        .filter(|s| s.completed_at.is_some())
        .filter_map(|session| {
            let mut ex_sets = sets_by_session.remove(session.id.as_str())?;
            if ex_sets.is_empty() {
                return None;
            }
            ex_sets.sort_by_key(|s| s.set_number);
            Some((session, ex_sets))
        })
        .collect();

    working_sessions.sort_by(|a, b| {
        b.0.date
            .cmp(&a.0.date)
            .then_with(|| b.0.started_at.cmp(&a.0.started_at))
    });

    compute_suggestion_from_working_sessions(exercise, working_sessions)
}

fn compute_suggestion_from_working_sessions(
    exercise: &Exercise,
    working_sessions: Vec<(&WorkoutSession, Vec<&WorkoutSet>)>,
) -> ProgressionSuggestion {
    let rule = &exercise.default_progression;
    let target_sets = rule.target_sets.max(1) as usize;

    if working_sessions.is_empty() {
        let start_kg = clamp_kg(rule.default_start_kg);
        return ProgressionSuggestion {
            status: ProgressionStatus::FirstTime,
            suggested_weight_kg: start_kg,
            suggested_reps: vec![rule.min_reps; target_sets],
            headline: if start_kg > 0.0 {
                format!("Start at {} kg × {}", fmt_kg(start_kg), rule.min_reps)
            } else {
                format!("Start with {} reps", rule.min_reps)
            },
            explanation: format!(
                "First tracked session — build reps from {} to {} across {} sets.",
                rule.min_reps, rule.max_reps, target_sets
            ),
            last_summary: None,
            deload_weight_kg: None,
            next_exercise_id: None,
        };
    }

    let latest_sets = &working_sessions[0].1;
    let last_weight_kg = clamp_kg(
        latest_sets
            .iter()
            .map(|s| s.weight_kg)
            .fold(0.0_f64, f64::max),
    );
    let last_summary = Some(format_set_summary(latest_sets));

    let hit_top_all =
        latest_sets.len() >= target_sets && latest_sets.iter().all(|s| s.reps >= rule.max_reps);

    if hit_top_all {
        if exercise.category == ExerciseCategory::Bodyweight || rule.weight_increment_kg <= 0.0 {
            if let Some(next_id) = &rule.next_exercise_id {
                return ProgressionSuggestion {
                    status: ProgressionStatus::UpgradeVariation,
                    suggested_weight_kg: last_weight_kg,
                    suggested_reps: vec![rule.min_reps; target_sets],
                    headline: "Ready for next variation".to_string(),
                    explanation: format!(
                        "Hit {} reps on all {} sets. Upgrade movement or add extra kg.",
                        rule.max_reps, target_sets
                    ),
                    last_summary,
                    deload_weight_kg: None,
                    next_exercise_id: Some(next_id.clone()),
                };
            }
            let next_ceiling = rule.max_reps + 2;
            return ProgressionSuggestion {
                status: ProgressionStatus::LevelUp,
                suggested_weight_kg: last_weight_kg,
                suggested_reps: vec![next_ceiling; target_sets],
                headline: format!("Level Up: aim for {} reps", next_ceiling),
                explanation: format!(
                    "Completed {} reps on all {} sets — push past {} reps or add extra kg.",
                    rule.max_reps, target_sets, rule.max_reps
                ),
                last_summary,
                deload_weight_kg: None,
                next_exercise_id: None,
            };
        }

        let next_weight_kg = clamp_kg(last_weight_kg + rule.weight_increment_kg);
        return ProgressionSuggestion {
            status: ProgressionStatus::LevelUp,
            suggested_weight_kg: next_weight_kg,
            suggested_reps: vec![rule.min_reps; target_sets],
            headline: format!(
                "Level Up: +{} kg -> {} kg × {}",
                fmt_kg(rule.weight_increment_kg),
                fmt_kg(next_weight_kg),
                rule.min_reps
            ),
            explanation: format!(
                "Hit {} reps on all {} sets at {} kg. Add {} kg and reset to {} reps.",
                rule.max_reps,
                target_sets,
                fmt_kg(last_weight_kg),
                fmt_kg(rule.weight_increment_kg),
                rule.min_reps
            ),
            last_summary,
            deload_weight_kg: None,
            next_exercise_id: None,
        };
    }

    if latest_sets.iter().all(|s| s.reps >= rule.min_reps) {
        let suggested_reps: Vec<u32> = (0..target_sets)
            .map(|idx| {
                latest_sets
                    .get(idx)
                    .map(|s| (s.reps + 1).min(rule.max_reps))
                    .unwrap_or(rule.min_reps)
            })
            .collect();
        return ProgressionSuggestion {
            status: ProgressionStatus::BuildReps,
            suggested_weight_kg: last_weight_kg,
            suggested_reps,
            headline: if last_weight_kg > 0.0 {
                format!("Build Reps @ {} kg", fmt_kg(last_weight_kg))
            } else {
                format!("Build Reps toward {}", rule.max_reps)
            },
            explanation: format!(
                "Keep {} steady and add +1 rep per set up to {} reps.",
                if last_weight_kg > 0.0 {
                    format!("{} kg", fmt_kg(last_weight_kg))
                } else {
                    "bodyweight".to_string()
                },
                rule.max_reps
            ),
            last_summary,
            deload_weight_kg: None,
            next_exercise_id: None,
        };
    }

    if working_sessions.len() >= 2 && last_weight_kg > 0.0 {
        let prev_sets = &working_sessions[1].1;
        let prev_weight = clamp_kg(
            prev_sets
                .iter()
                .map(|s| s.weight_kg)
                .fold(0.0_f64, f64::max),
        );
        let prev_missed = prev_sets.iter().any(|s| s.reps < rule.min_reps);
        if prev_missed && (prev_weight - last_weight_kg).abs() < 0.01 {
            let deload_kg = round_to_increment(last_weight_kg * 0.9, 1.25).max(0.0);
            return ProgressionSuggestion {
                status: ProgressionStatus::DeloadSuggested,
                suggested_weight_kg: last_weight_kg,
                suggested_reps: vec![rule.min_reps; target_sets],
                headline: format!("Hold {} kg • Deload option", fmt_kg(last_weight_kg)),
                explanation: format!(
                    "Fell below {} reps twice at {} kg. Hold weight or tap to deload to {} kg.",
                    rule.min_reps,
                    fmt_kg(last_weight_kg),
                    fmt_kg(deload_kg)
                ),
                last_summary,
                deload_weight_kg: Some(deload_kg),
                next_exercise_id: None,
            };
        }
    }

    ProgressionSuggestion {
        status: ProgressionStatus::Hold,
        suggested_weight_kg: last_weight_kg,
        suggested_reps: vec![rule.min_reps; target_sets],
        headline: if last_weight_kg > 0.0 {
            format!("Hold {} kg × {}", fmt_kg(last_weight_kg), rule.min_reps)
        } else {
            format!("Hold at {} reps", rule.min_reps)
        },
        explanation: format!(
            "Keep weight steady until all {} sets reach at least {} reps.",
            target_sets, rule.min_reps
        ),
        last_summary,
        deload_weight_kg: None,
        next_exercise_id: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::seed::starter_exercises;

    fn bench() -> Exercise {
        starter_exercises()
            .into_iter()
            .find(|e| e.id == "bb-bench-press")
            .unwrap()
    }

    fn pushup() -> Exercise {
        starter_exercises()
            .into_iter()
            .find(|e| e.id == "bw-pushup")
            .unwrap()
    }

    fn mk_session(id: &str, date: &str, started_at: i64) -> WorkoutSession {
        WorkoutSession {
            id: id.into(),
            date: date.into(),
            routine_id: None,
            routine_name: "Push Day".into(),
            started_at,
            completed_at: Some(started_at + 1_000_000),
            notes: None,
            is_sample: None,
        }
    }

    fn mk_set(
        id: &str,
        session_id: &str,
        ex_id: &str,
        num: u32,
        w: f64,
        reps: u32,
    ) -> WorkoutSet {
        WorkoutSet {
            id: id.into(),
            session_id: session_id.into(),
            exercise_id: ex_id.into(),
            set_number: num,
            weight_kg: w,
            reps,
            completed: true,
            is_warmup: None,
        }
    }

    #[test]
    fn first_time_and_level_up_progression() {
        let b = bench();
        let s0 = calculate_progression_suggestion(&b, &[], &[]);
        assert_eq!(s0.status, ProgressionStatus::FirstTime);
        assert_eq!(s0.suggested_weight_kg, 40.0);
        assert_eq!(s0.suggested_reps, vec![8, 8, 8]);

        let sess = vec![mk_session("s1", "2026-12-09", 100)];
        let mut warmup = mk_set("w", "s1", "bb-bench-press", 0, 20.0, 12);
        warmup.is_warmup = Some(true);
        let sets = vec![
            warmup,
            mk_set("1", "s1", "bb-bench-press", 1, 60.0, 12),
            mk_set("2", "s1", "bb-bench-press", 2, 60.0, 12),
            mk_set("3", "s1", "bb-bench-press", 3, 60.0, 12),
        ];
        let s1 = calculate_progression_suggestion(&b, &sess, &sets);
        assert_eq!(s1.status, ProgressionStatus::LevelUp);
        assert_eq!(s1.suggested_weight_kg, 62.5);
        assert_eq!(s1.suggested_reps, vec![8, 8, 8]);
        assert_eq!(s1.last_summary.as_deref(), Some("60 kg × 12, 12, 12"));
    }

    #[test]
    fn build_reps_hold_and_two_session_deload() {
        let b = bench();
        let sess1 = vec![mk_session("s1", "2026-12-09", 100)];
        let build_sets = vec![
            mk_set("1", "s1", "bb-bench-press", 1, 60.0, 12),
            mk_set("2", "s1", "bb-bench-press", 2, 60.0, 10),
            mk_set("3", "s1", "bb-bench-press", 3, 60.0, 9),
        ];
        let br = calculate_progression_suggestion(&b, &sess1, &build_sets);
        assert_eq!(br.status, ProgressionStatus::BuildReps);
        assert_eq!(br.suggested_reps, vec![12, 11, 10]);

        let hold_sets = vec![
            mk_set("1", "s1", "bb-bench-press", 1, 60.0, 8),
            mk_set("2", "s1", "bb-bench-press", 2, 60.0, 8),
            mk_set("3", "s1", "bb-bench-press", 3, 60.0, 6),
        ];
        let h = calculate_progression_suggestion(&b, &sess1, &hold_sets);
        assert_eq!(h.status, ProgressionStatus::Hold);
        assert_eq!(h.deload_weight_kg, None);

        let sess2 = vec![
            mk_session("s1", "2026-12-05", 100),
            mk_session("s2", "2026-12-09", 200),
        ];
        let deload_sets = vec![
            mk_set("1", "s1", "bb-bench-press", 1, 60.0, 8),
            mk_set("2", "s1", "bb-bench-press", 2, 60.0, 7),
            mk_set("3", "s1", "bb-bench-press", 3, 60.0, 6),
            mk_set("4", "s2", "bb-bench-press", 1, 60.0, 8),
            mk_set("5", "s2", "bb-bench-press", 2, 60.0, 7),
            mk_set("6", "s2", "bb-bench-press", 3, 60.0, 7),
        ];
        let dl = calculate_progression_suggestion(&b, &sess2, &deload_sets);
        assert_eq!(dl.status, ProgressionStatus::DeloadSuggested);
        assert_eq!(dl.deload_weight_kg, Some(53.75));
    }

    #[test]
    fn bodyweight_variation_and_plate_math() {
        let p = pushup();
        let sess = vec![mk_session("s1", "2026-12-08", 100)];
        let mut incomplete = mk_set("4", "s1", "bw-pushup", 4, 0.0, 3);
        incomplete.completed = false;
        let sets = vec![
            mk_set("1", "s1", "bw-pushup", 1, 0.0, 15),
            mk_set("2", "s1", "bw-pushup", 2, 0.0, 15),
            mk_set("3", "s1", "bw-pushup", 3, 0.0, 15),
            incomplete,
        ];
        let up = calculate_progression_suggestion(&p, &sess, &sets);
        assert_eq!(up.status, ProgressionStatus::UpgradeVariation);
        assert_eq!(up.next_exercise_id.as_deref(), Some("bw-decline-pushup"));

        assert_eq!(get_barbell_plates_per_side(20.0, 20.0), Some(vec![]));
        assert_eq!(get_barbell_plates_per_side(62.5, 20.0), Some(vec![20.0, 1.25]));
        assert_eq!(get_barbell_plates_per_side(100.0, 20.0), Some(vec![25.0, 15.0]));
        assert_eq!(get_barbell_plates_per_side(15.0, 20.0), None);
        assert_eq!(
            format_plate_summary(62.5, 20.0).as_deref(),
            Some("20kg bar + [20 + 1.25] / side")
        );
    }
}
