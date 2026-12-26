use crate::models::{
    EquipmentType, Exercise, ExerciseCategory, ExerciseMediaItem, MediaType, MuscleGroup,
    ProgressionRule, RoutineExerciseConfig, RoutineTemplate, WorkoutSession, WorkoutSet,
};
use crate::seed::days_ago_timestamp;

fn media_img(src: &str, caption: &str) -> ExerciseMediaItem {
    ExerciseMediaItem {
        media_type: MediaType::Image,
        src: src.to_string(),
        caption: Some(caption.to_string()),
    }
}

fn media_svg(archetype: &str, caption: Option<&str>) -> ExerciseMediaItem {
    ExerciseMediaItem {
        media_type: MediaType::Svg,
        src: archetype.to_string(),
        caption: caption.map(str::to_string),
    }
}

fn make_sets(
    prefix: &str,
    session_id: &str,
    exercise_id: &str,
    weight_kg: f64,
    reps_list: &[u32],
) -> Vec<WorkoutSet> {
    reps_list
        .iter()
        .enumerate()
        .map(|(i, &reps)| WorkoutSet {
            id: format!("{prefix}-{}", i + 1),
            session_id: session_id.to_string(),
            exercise_id: exercise_id.to_string(),
            set_number: (i + 1) as u32,
            weight_kg,
            reps,
            completed: true,
            is_warmup: None,
        })
        .collect()
}

pub fn starter_exercises() -> Vec<Exercise> {
    vec![
        Exercise {
            id: "bb-bench-press".into(),
            name: "Barbell Bench Press".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Barbell,
            primary_muscle: MuscleGroup::Chest,
            secondary_muscles: vec![MuscleGroup::Shoulders, MuscleGroup::Arms],
            cues: vec![
                "Pin shoulder blades back and down into the bench before unracking.".into(),
                "Lower the bar with control to mid-chest with elbows tucked ~45 degrees.".into(),
                "Drive feet into the floor and press smoothly up over the shoulders.".into(),
            ],
            common_mistake: "Flaring elbows to 90 degrees or bouncing the bar off the chest.".into(),
            media: vec![
                media_img("/exercises/bench-press.jpg", "Barbell Bench Press"),
                media_svg("horizontal_push", None),
            ],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.5,
                default_start_kg: 40.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "db-incline-press".into(),
            name: "Incline Dumbbell Press".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Dumbbell,
            primary_muscle: MuscleGroup::Chest,
            secondary_muscles: vec![MuscleGroup::Shoulders, MuscleGroup::Arms],
            cues: vec![
                "Set bench to a 30-degree incline; keep ribs down and upper back tight.".into(),
                "Lower dumbbells outside upper chest until forearms stay vertical.".into(),
                "Press up in a slight inward arc without clanking bells at the top.".into(),
            ],
            common_mistake: "Setting the bench too steep (45-60 deg), shifting work to front delts.".into(),
            media: vec![media_svg("incline_push", Some("Incline Dumbbell Press"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.0,
                default_start_kg: 16.0,
                rest_seconds: 90,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bw-pushup".into(),
            name: "Standard Push-Up".into(),
            category: ExerciseCategory::Bodyweight,
            equipment: EquipmentType::Bodyweight,
            primary_muscle: MuscleGroup::Chest,
            secondary_muscles: vec![MuscleGroup::Arms, MuscleGroup::Core],
            cues: vec![
                "Stack hands slightly wider than shoulders and squeeze glutes + abs.".into(),
                "Lower chest toward the floor in one rigid plank line.".into(),
                "Push away cleanly until elbows lock without sagging hips.".into(),
            ],
            common_mistake: "Letting hips sag or flaring elbows straight out to the sides.".into(),
            media: vec![
                media_img("/exercises/push-up.jpg", "Standard Push-Up"),
                media_svg("horizontal_push", None),
            ],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 15,
                weight_increment_kg: 0.0,
                default_start_kg: 0.0,
                rest_seconds: 75,
                next_exercise_id: Some("bw-decline-pushup".into()),
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bw-decline-pushup".into(),
            name: "Decline Push-Up".into(),
            category: ExerciseCategory::Bodyweight,
            equipment: EquipmentType::Bodyweight,
            primary_muscle: MuscleGroup::Chest,
            secondary_muscles: vec![MuscleGroup::Shoulders, MuscleGroup::Arms, MuscleGroup::Core],
            cues: vec![
                "Elevate toes on a low bench or box while keeping spine neutral.".into(),
                "Shift shoulders slightly forward over wrists as you descend.".into(),
                "Press explosively upward while keeping core braced.".into(),
            ],
            common_mistake: "Dropping the chin first instead of bringing upper chest down.".into(),
            media: vec![
                media_img("/exercises/push-up.jpg", "Decline Push-Up"),
                media_svg("incline_push", None),
            ],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 15,
                weight_increment_kg: 0.0,
                default_start_kg: 0.0,
                rest_seconds: 90,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "cable-chest-fly".into(),
            name: "Cable Chest Fly".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Cable,
            primary_muscle: MuscleGroup::Chest,
            secondary_muscles: vec![MuscleGroup::Shoulders],
            cues: vec![
                "Step forward into a staggered stance with a soft bend in the elbows.".into(),
                "Open arms wide until you feel a clean chest stretch.".into(),
                "Sweep hands together at sternum height and pause for 1 second.".into(),
            ],
            common_mistake: "Turning the fly into a heavy press by bending elbows deeply.".into(),
            media: vec![media_svg("horizontal_push", Some("Cable Chest Fly"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 15,
                weight_increment_kg: 2.5,
                default_start_kg: 10.0,
                rest_seconds: 75,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bb-row".into(),
            name: "Barbell Bent-Over Row".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Barbell,
            primary_muscle: MuscleGroup::Back,
            secondary_muscles: vec![MuscleGroup::Arms, MuscleGroup::Core],
            cues: vec![
                "Hinge hips back to roughly 45 degrees with a flat, braced lower back.".into(),
                "Pull the barbell toward your lower ribcage / navel by driving elbows back.".into(),
                "Lower under control for a full lat stretch without jerking torso up.".into(),
            ],
            common_mistake: "Standing too upright and shrugging with momentum.".into(),
            media: vec![
                media_img("/exercises/barbell-row.jpg", "Barbell Bent-Over Row"),
                media_svg("horizontal_pull", None),
            ],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.5,
                default_start_kg: 45.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "cable-lat-pulldown".into(),
            name: "Lat Pulldown".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Cable,
            primary_muscle: MuscleGroup::Back,
            secondary_muscles: vec![MuscleGroup::Arms],
            cues: vec![
                "Grip slightly wider than shoulder width and secure thighs under the pad.".into(),
                "Pull elbows straight down toward your hips, bringing bar to upper chest.".into(),
                "Control the return until arms reach full overhead stretch.".into(),
            ],
            common_mistake: "Leaning far backward and swinging torso to yank the weight down.".into(),
            media: vec![media_svg("vertical_pull", Some("Lat Pulldown"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.5,
                default_start_kg: 45.0,
                rest_seconds: 90,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "cable-seated-row".into(),
            name: "Seated Cable Row".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Cable,
            primary_muscle: MuscleGroup::Back,
            secondary_muscles: vec![MuscleGroup::Arms],
            cues: vec![
                "Sit tall with knees slightly bent and chest proud.".into(),
                "Initiate pull by squeezing shoulder blades together, elbows grazing ribs.".into(),
                "Let shoulder blades protract slightly on the return for full range.".into(),
            ],
            common_mistake: "Rounding the lower back forward at the end of every rep.".into(),
            media: vec![media_svg("horizontal_pull", Some("Seated Cable Row"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 14,
                weight_increment_kg: 2.5,
                default_start_kg: 40.0,
                rest_seconds: 90,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bw-pullup".into(),
            name: "Pull-Up".into(),
            category: ExerciseCategory::Bodyweight,
            equipment: EquipmentType::Bodyweight,
            primary_muscle: MuscleGroup::Back,
            secondary_muscles: vec![MuscleGroup::Arms, MuscleGroup::Core],
            cues: vec![
                "Start from a dead hang with shoulders active (pulled gently away from ears).".into(),
                "Lead chest toward the bar until chin clears cleanly.".into(),
                "Lower smoothly all the way back to straight arms.".into(),
            ],
            common_mistake: "Kicking legs or stopping halfway down instead of full extension.".into(),
            media: vec![media_svg("vertical_pull", Some("Pull-Up"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 5,
                max_reps: 10,
                weight_increment_kg: 0.0,
                default_start_kg: 0.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bb-squat".into(),
            name: "Barbell Back Squat".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Barbell,
            primary_muscle: MuscleGroup::Legs,
            secondary_muscles: vec![MuscleGroup::Core],
            cues: vec![
                "Rest bar across upper traps, take a deep 360-degree belly breath before descending.".into(),
                "Sit hips down and back while keeping knees tracking over toes to parallel.".into(),
                "Drive through mid-foot and keep chest angle steady on the ascent.".into(),
            ],
            common_mistake: "Knees caving inward or heels lifting off the floor.".into(),
            media: vec![
                media_img("/exercises/barbell-squat.jpg", "Barbell Back Squat"),
                media_svg("squat", None),
            ],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 6,
                max_reps: 10,
                weight_increment_kg: 2.5,
                default_start_kg: 60.0,
                rest_seconds: 150,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bb-rdl".into(),
            name: "Romanian Deadlift".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Barbell,
            primary_muscle: MuscleGroup::Legs,
            secondary_muscles: vec![MuscleGroup::Back, MuscleGroup::Core],
            cues: vec![
                "Unlock knees slightly and keep that exact knee bend throughout the rep.".into(),
                "Push hips straight back while sliding the barbell close along your thighs.".into(),
                "Stop once hips stop moving back (mid-shin) and drive hips forward.".into(),
            ],
            common_mistake: "Squatting the weight down or letting the bar drift away from shins.".into(),
            media: vec![media_svg("hinge", Some("Romanian Deadlift"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.5,
                default_start_kg: 60.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "machine-leg-press".into(),
            name: "Leg Press".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Machine,
            primary_muscle: MuscleGroup::Legs,
            secondary_muscles: vec![MuscleGroup::Core],
            cues: vec![
                "Place feet shoulder-width on the sled; keep lower back flat against the pad.".into(),
                "Lower sled until thighs reach chest/90+ degrees without pelvis curling up.".into(),
                "Press evenly through full foot without snapping knees into hyperextension.".into(),
            ],
            common_mistake: "Letting tailbone lift off the seat pad at the bottom.".into(),
            media: vec![media_svg("squat", Some("Leg Press"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 15,
                weight_increment_kg: 5.0,
                default_start_kg: 80.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "db-lunge".into(),
            name: "Walking Dumbbell Lunge".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Dumbbell,
            primary_muscle: MuscleGroup::Legs,
            secondary_muscles: vec![MuscleGroup::Core],
            cues: vec![
                "Take a comfortable stride long enough for a vertical front shin.".into(),
                "Lower back knee gently toward the floor while keeping torso tall.".into(),
                "Drive through front heel to step smoothly into the next stride.".into(),
            ],
            common_mistake: "Walking on a tightrope stance that makes balance wobbly.".into(),
            media: vec![media_svg("lunge", Some("Walking Dumbbell Lunge"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 12,
                weight_increment_kg: 2.0,
                default_start_kg: 12.0,
                rest_seconds: 90,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bb-ohp".into(),
            name: "Overhead Barbell Press".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Barbell,
            primary_muscle: MuscleGroup::Shoulders,
            secondary_muscles: vec![MuscleGroup::Arms, MuscleGroup::Core],
            cues: vec![
                "Grip just outside shoulders, squeeze glutes and abs to lock lower back.".into(),
                "Tuck chin slightly back and press barbell straight upward.".into(),
                "Push head slightly forward once bar clears forehead to lock out overhead.".into(),
            ],
            common_mistake: "Overarching the lower back to turn it into a standing incline press.".into(),
            media: vec![media_svg("vertical_push", Some("Overhead Barbell Press"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 6,
                max_reps: 10,
                weight_increment_kg: 2.5,
                default_start_kg: 35.0,
                rest_seconds: 120,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "db-lateral-raise".into(),
            name: "Dumbbell Lateral Raise".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Dumbbell,
            primary_muscle: MuscleGroup::Shoulders,
            secondary_muscles: vec![],
            cues: vec![
                "Lean torso forward very slightly with arms hanging just in front of hips.".into(),
                "Sweep dumbbells out wide to shoulder height, leading with elbows.".into(),
                "Lower slowly for 2 seconds without letting traps shrug upward.".into(),
            ],
            common_mistake: "Swinging heavy weights with the hips and raising past ear level.".into(),
            media: vec![media_svg("vertical_push", Some("Dumbbell Lateral Raise"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 12,
                max_reps: 15,
                weight_increment_kg: 1.0,
                default_start_kg: 8.0,
                rest_seconds: 60,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "db-bicep-curl".into(),
            name: "Dumbbell Bicep Curl".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Dumbbell,
            primary_muscle: MuscleGroup::Arms,
            secondary_muscles: vec![],
            cues: vec![
                "Pin upper arms calmly against your ribs with palms facing forward.".into(),
                "Curl dumbbells smoothly without swinging elbows forward.".into(),
                "Control the eccentric lowering all the way to full elbow extension.".into(),
            ],
            common_mistake: "Using lower-back swing to heave the dumbbell past the sticking point.".into(),
            media: vec![media_svg("arm_curl", Some("Dumbbell Bicep Curl"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 14,
                weight_increment_kg: 2.0,
                default_start_kg: 10.0,
                rest_seconds: 60,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "cable-tricep-pushdown".into(),
            name: "Cable Tricep Pushdown".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Cable,
            primary_muscle: MuscleGroup::Arms,
            secondary_muscles: vec![],
            cues: vec![
                "Keep upper arms locked vertically at your sides like hinges.".into(),
                "Extend elbows down until arms straighten completely and squeeze triceps.".into(),
                "Let forearms travel up past 90 degrees for a full stretch without moving shoulders.".into(),
            ],
            common_mistake: "Letting elbows flare forward and pushing down with body weight.".into(),
            media: vec![media_svg("tricep_ext", Some("Cable Tricep Pushdown"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 15,
                weight_increment_kg: 2.5,
                default_start_kg: 20.0,
                rest_seconds: 60,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "bw-hanging-leg-raise".into(),
            name: "Hanging Knee / Leg Raise".into(),
            category: ExerciseCategory::Bodyweight,
            equipment: EquipmentType::Bodyweight,
            primary_muscle: MuscleGroup::Core,
            secondary_muscles: vec![MuscleGroup::Arms],
            cues: vec![
                "Grip pull-up bar firmly without swinging; depress shoulders slightly.".into(),
                "Curl pelvis upward toward ribs rather than only flexing hips.".into(),
                "Lower legs with control to prevent pendulum momentum.".into(),
            ],
            common_mistake: "Swinging legs up quickly using hip flexors without curling the pelvis.".into(),
            media: vec![media_svg("leg_raise", Some("Hanging Leg Raise"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 8,
                max_reps: 15,
                weight_increment_kg: 0.0,
                default_start_kg: 0.0,
                rest_seconds: 60,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
        Exercise {
            id: "cable-crunch".into(),
            name: "Kneeling Cable Crunch".into(),
            category: ExerciseCategory::Weighted,
            equipment: EquipmentType::Cable,
            primary_muscle: MuscleGroup::Core,
            secondary_muscles: vec![],
            cues: vec![
                "Hold rope beside your temples and lock hips stationary over knees.".into(),
                "Round your upper spine downward, pulling ribs toward pelvis.".into(),
                "Pause at full contraction before returning slowly with tension.".into(),
            ],
            common_mistake: "Sitting hips back toward heels instead of flexing the abs.".into(),
            media: vec![media_svg("core_plank", Some("Kneeling Cable Crunch"))],
            default_progression: ProgressionRule {
                target_sets: 3,
                min_reps: 10,
                max_reps: 15,
                weight_increment_kg: 2.5,
                default_start_kg: 25.0,
                rest_seconds: 60,
                next_exercise_id: None,
            },
            is_custom: None,
            talktofit: None,
        },
    ]
}

pub fn starter_routines() -> Vec<RoutineTemplate> {
    vec![
        RoutineTemplate {
            id: "routine-push".into(),
            name: "Push Day".into(),
            subtitle: "Chest • Shoulders • Triceps".into(),
            order: 1,
            exercises: vec![
                RoutineExerciseConfig { exercise_id: "bb-bench-press".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "db-incline-press".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "bb-ohp".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "cable-tricep-pushdown".into(), target_sets: 3 },
            ],
        },
        RoutineTemplate {
            id: "routine-pull".into(),
            name: "Pull Day".into(),
            subtitle: "Back • Lats • Biceps".into(),
            order: 2,
            exercises: vec![
                RoutineExerciseConfig { exercise_id: "bb-row".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "cable-lat-pulldown".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "cable-seated-row".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "db-bicep-curl".into(), target_sets: 3 },
            ],
        },
        RoutineTemplate {
            id: "routine-legs".into(),
            name: "Leg Day".into(),
            subtitle: "Quads • Hamstrings • Core".into(),
            order: 3,
            exercises: vec![
                RoutineExerciseConfig { exercise_id: "bb-squat".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "bb-rdl".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "db-lunge".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "bw-hanging-leg-raise".into(), target_sets: 3 },
            ],
        },
        RoutineTemplate {
            id: "routine-fullbody".into(),
            name: "Full Body Express".into(),
            subtitle: "Squat • Press • Pull • Core".into(),
            order: 4,
            exercises: vec![
                RoutineExerciseConfig { exercise_id: "bb-squat".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "bw-pushup".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "bb-row".into(), target_sets: 3 },
                RoutineExerciseConfig { exercise_id: "db-lateral-raise".into(), target_sets: 3 },
            ],
        },
    ]
}

pub fn starter_sample_workouts() -> (Vec<WorkoutSession>, Vec<WorkoutSet>) {
    let (d8, s0_start) = days_ago_timestamp(8, 17, 50);
    let s0_end = s0_start + 40 * 60 * 1000;

    let (d4, s1_start) = days_ago_timestamp(4, 18, 0);
    let s1_end = s1_start + 42 * 60 * 1000;

    let (d2, s2_start) = days_ago_timestamp(2, 17, 45);
    let s2_end = s2_start + 46 * 60 * 1000;

    let sessions = vec![
        WorkoutSession {
            id: "sample-session-8d".into(),
            date: d8,
            routine_id: Some("routine-fullbody".into()),
            routine_name: "Full Body Express".into(),
            started_at: s0_start,
            completed_at: Some(s0_end),
            notes: Some("Sample baseline — steady technique across compound lifts.".into()),
            is_sample: Some(true),
        },
        WorkoutSession {
            id: "sample-session-4d".into(),
            date: d4,
            routine_id: Some("routine-fullbody".into()),
            routine_name: "Full Body Express".into(),
            started_at: s1_start,
            completed_at: Some(s1_end),
            notes: Some("Sample log — smooth tempo on squats and push-ups.".into()),
            is_sample: Some(true),
        },
        WorkoutSession {
            id: "sample-session-2d".into(),
            date: d2,
            routine_id: Some("routine-push".into()),
            routine_name: "Push Day".into(),
            started_at: s2_start,
            completed_at: Some(s2_end),
            notes: Some("Sample log — hit top reps on Bench and Pushdowns.".into()),
            is_sample: Some(true),
        },
    ];

    let mut sets = Vec::new();
    sets.extend(make_sets("sample-s0-squat", "sample-session-8d", "bb-squat", 77.5, &[10, 10, 9]));
    sets.extend(make_sets("sample-s0-bench", "sample-session-8d", "bb-bench-press", 57.5, &[12, 11, 10]));
    sets.extend(make_sets("sample-s0-row", "sample-session-8d", "bb-row", 52.5, &[10, 10, 10]));
    sets.extend(make_sets("sample-s0-pushup", "sample-session-8d", "bw-pushup", 0.0, &[13, 13, 12]));

    sets.extend(make_sets("sample-s1-squat", "sample-session-4d", "bb-squat", 80.0, &[10, 10, 10]));
    sets.extend(make_sets("sample-s1-pushup", "sample-session-4d", "bw-pushup", 0.0, &[15, 15, 15]));
    sets.extend(make_sets("sample-s1-row", "sample-session-4d", "bb-row", 55.0, &[10, 9, 9]));
    sets.extend(make_sets("sample-s1-ohp", "sample-session-4d", "bb-ohp", 40.0, &[6, 5, 5]));

    sets.extend(make_sets("sample-s2-bench", "sample-session-2d", "bb-bench-press", 60.0, &[12, 12, 12]));
    sets.extend(make_sets("sample-s2-incline", "sample-session-2d", "db-incline-press", 20.0, &[11, 10, 10]));
    sets.extend(make_sets("sample-s2-ohp", "sample-session-2d", "bb-ohp", 40.0, &[6, 5, 5]));
    sets.extend(make_sets("sample-s2-pushdown", "sample-session-2d", "cable-tricep-pushdown", 25.0, &[15, 15, 15]));
    sets.extend(make_sets("sample-s2-pulldown", "sample-session-2d", "cable-lat-pulldown", 50.0, &[12, 12, 12]));

    (sessions, sets)
}
