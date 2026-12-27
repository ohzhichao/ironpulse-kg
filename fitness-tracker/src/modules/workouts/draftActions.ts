import { clampKg } from './progression'
import type {
  ActiveDraftExercise,
  ActiveWorkoutDraft,
  Exercise,
  ProgressionSuggestion,
  RoutineTemplate,
  WorkoutSet,
} from './types'

export function buildExerciseDraftSets(
  sessionId: string,
  exercise: Exercise,
  suggestion: ProgressionSuggestion | undefined,
  targetSetsOverride?: number,
  uniqueSuffix?: string,
): WorkoutSet[] {
  const count = Math.max(1, targetSetsOverride ?? exercise.defaultProgression.targetSets)
  const weightKg = suggestion?.suggestedWeightKg ?? exercise.defaultProgression.defaultStartKg

  return Array.from({ length: count }, (_, idx) => ({
    id: uniqueSuffix
      ? `${sessionId}-${exercise.id}-${uniqueSuffix}-${idx + 1}`
      : `${sessionId}-${exercise.id}-${idx + 1}`,
    sessionId,
    exerciseId: exercise.id,
    setNumber: idx + 1,
    weightKg,
    reps:
      suggestion?.suggestedReps[idx] ??
      suggestion?.suggestedReps[0] ??
      exercise.defaultProgression.minReps,
    completed: false,
  }))
}

export function buildDraftFromRoutine(
  routine: RoutineTemplate,
  exerciseMap: Map<string, Exercise>,
  suggestions: Record<string, ProgressionSuggestion>,
  nowMs = Date.now(),
): ActiveWorkoutDraft {
  const sessionId = `session-${nowMs}`
  const exercises: ActiveDraftExercise[] = routine.exercises
    .map((item) => {
      const ex = exerciseMap.get(item.exerciseId)
      if (!ex) return null
      return {
        exerciseId: ex.id,
        sets: buildExerciseDraftSets(sessionId, ex, suggestions[ex.id], item.targetSets),
      }
    })
    .filter((entry): entry is ActiveDraftExercise => entry !== null)

  return {
    id: 'current',
    sessionId,
    routineId: routine.id,
    routineName: routine.name,
    startedAt: nowMs,
    exercises,
  }
}

export function buildFreestyleDraft(
  firstExercise: Exercise | undefined,
  suggestions: Record<string, ProgressionSuggestion>,
  nowMs = Date.now(),
): ActiveWorkoutDraft {
  const sessionId = `session-${nowMs}`
  const exercises: ActiveDraftExercise[] = firstExercise
    ? [
        {
          exerciseId: firstExercise.id,
          sets: buildExerciseDraftSets(sessionId, firstExercise, suggestions[firstExercise.id]),
        },
      ]
    : []

  return {
    id: 'current',
    sessionId,
    routineName: 'Freestyle Workout',
    startedAt: nowMs,
    exercises,
  }
}

export function adjustDraftSetWeight(
  sets: WorkoutSet[],
  setId: string,
  deltaKg: number,
): WorkoutSet[] {
  const targetIndex = sets.findIndex((s) => s.id === setId)
  if (targetIndex === -1) return sets

  const target = sets[targetIndex]
  if (!target) return sets
  const oldWeight = target.weightKg
  const nextWeight = clampKg(oldWeight + deltaKg)

  return sets.map((s, idx) => {
    if (s.id === setId) {
      return { ...s, weightKg: nextWeight }
    }
    // Carry weight tweak forward to uncompleted subsequent sets that matched the old value
    if (!target.completed && idx > targetIndex && !s.completed && s.weightKg === oldWeight) {
      return { ...s, weightKg: nextWeight }
    }
    return s
  })
}

export function uncheckDraftSet(
  draft: ActiveWorkoutDraft,
  exerciseId: string,
  setId: string,
): ActiveWorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((entry) =>
      entry.exerciseId === exerciseId
        ? {
            ...entry,
            sets: entry.sets.map((s) => (s.id === setId ? { ...s, completed: false } : s)),
          }
        : entry,
    ),
  }
}
