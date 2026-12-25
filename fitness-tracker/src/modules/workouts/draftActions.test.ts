import { describe, expect, it } from 'vitest'
import {
  adjustDraftSetWeight,
  buildDraftFromRoutine,
  buildFreestyleDraft,
  uncheckDraftSet,
} from './draftActions'
import type { Exercise, ProgressionSuggestion, RoutineTemplate, WorkoutSet } from './types'

const bench: Exercise = {
  id: 'bb-bench-press',
  name: 'Barbell Bench Press',
  category: 'weighted',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['arms'],
  cues: ['Pin shoulder blades back'],
  commonMistake: 'Bouncing bar',
  media: [{ type: 'svg', src: 'horizontal_push' }],
  defaultProgression: {
    targetSets: 3,
    minReps: 8,
    maxReps: 12,
    weightIncrementKg: 2.5,
    defaultStartKg: 40,
    restSeconds: 120,
  },
}

const squat: Exercise = {
  id: 'bb-back-squat',
  name: 'Barbell Back Squat',
  category: 'weighted',
  equipment: 'barbell',
  primaryMuscle: 'legs',
  secondaryMuscles: ['core'],
  cues: ['Brace core'],
  commonMistake: 'Knees caving',
  media: [{ type: 'svg', src: 'squat' }],
  defaultProgression: {
    targetSets: 4,
    minReps: 6,
    maxReps: 10,
    weightIncrementKg: 2.5,
    defaultStartKg: 60,
    restSeconds: 150,
  },
}

describe('draftActions', () => {
  it('builds a routine draft using progression suggestions and fallback defaults', () => {
    const routine: RoutineTemplate = {
      id: 'push-a',
      name: 'Push A',
      subtitle: 'Chest & Shoulders',
      order: 1,
      exercises: [
        { exerciseId: bench.id, targetSets: 3 },
        { exerciseId: 'missing-ex', targetSets: 3 },
        { exerciseId: squat.id, targetSets: 2 },
      ],
    }

    const suggestions: Record<string, ProgressionSuggestion> = {
      [bench.id]: {
        status: 'level_up',
        suggestedWeightKg: 62.5,
        suggestedReps: [8, 8, 8],
        headline: 'Level Up',
        explanation: 'Add 2.5 kg',
        lastSummary: '60 kg × 12, 12, 12',
      },
    }

    const draft = buildDraftFromRoutine(
      routine,
      new Map([
        [bench.id, bench],
        [squat.id, squat],
      ]),
      suggestions,
      1_700_000_000_000,
    )

    expect(draft.sessionId).toBe('session-1700000000000')
    expect(draft.routineId).toBe('push-a')
    expect(draft.exercises).toHaveLength(2)
    expect(draft.exercises[0].sets.map((s) => [s.weightKg, s.reps, s.completed])).toEqual([
      [62.5, 8, false],
      [62.5, 8, false],
      [62.5, 8, false],
    ])
    expect(draft.exercises[1].sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [60, 6],
      [60, 6],
    ])
  })

  it('builds a freestyle draft with the first exercise', () => {
    const draft = buildFreestyleDraft(bench, {}, 1_700_000_001_000)
    expect(draft.routineName).toBe('Freestyle Workout')
    expect(draft.routineId).toBeUndefined()
    expect(draft.exercises).toHaveLength(1)
    expect(draft.exercises[0].sets).toHaveLength(3)
  })

  it('carries weight changes forward only to matching uncompleted subsequent sets', () => {
    const initialSets: WorkoutSet[] = [
      { id: 's1', sessionId: 'sess', exerciseId: bench.id, setNumber: 1, weightKg: 60, reps: 8, completed: false },
      { id: 's2', sessionId: 'sess', exerciseId: bench.id, setNumber: 2, weightKg: 60, reps: 8, completed: false },
      { id: 's3', sessionId: 'sess', exerciseId: bench.id, setNumber: 3, weightKg: 55, reps: 10, completed: false },
    ]

    const afterSet1Bump = adjustDraftSetWeight(initialSets, 's1', 2.5)
    expect(afterSet1Bump.map((s) => s.weightKg)).toEqual([62.5, 62.5, 55])

    const withCompletedSet1 = afterSet1Bump.map((s) =>
      s.id === 's1' ? { ...s, completed: true } : s,
    )
    const afterSet2Drop = adjustDraftSetWeight(withCompletedSet1, 's2', -2.5)
    expect(afterSet2Drop.map((s) => s.weightKg)).toEqual([62.5, 60, 55])
  })

  it('unchecks only the targeted set when undoing the last logged set', () => {
    const draft = buildFreestyleDraft(bench, {}, 1_700_000_002_000)
    const completedDraft = {
      ...draft,
      exercises: draft.exercises.map((e) => ({
        ...e,
        sets: e.sets.map((s, idx) => (idx < 2 ? { ...s, completed: true } : s)),
      })),
    }

    const updated = uncheckDraftSet(completedDraft, bench.id, completedDraft.exercises[0].sets[1].id)
    expect(updated.exercises[0].sets.map((s) => s.completed)).toEqual([true, false, false])
  })
})
