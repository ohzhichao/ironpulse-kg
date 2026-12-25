import { describe, expect, it } from 'vitest'
import { formatPlateSummary, getBarbellPlatesPerSide } from './plateMath'
import { calculateProgressionSuggestion, roundToIncrement } from './progression'
import type { Exercise, WorkoutSet } from './types'

const benchExercise: Exercise = {
  id: 'bb-bench-press',
  name: 'Barbell Bench Press',
  category: 'weighted',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['shoulders', 'arms'],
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

const pushupExercise: Exercise = {
  id: 'bw-pushup',
  name: 'Standard Push-Up',
  category: 'bodyweight',
  equipment: 'bodyweight',
  primaryMuscle: 'chest',
  secondaryMuscles: ['arms'],
  cues: ['Rigid plank'],
  commonMistake: 'Hips sagging',
  media: [{ type: 'svg', src: 'horizontal_push' }],
  defaultProgression: {
    targetSets: 3,
    minReps: 8,
    maxReps: 15,
    weightIncrementKg: 0,
    defaultStartKg: 0,
    restSeconds: 75,
    nextExerciseId: 'bw-decline-pushup',
  },
}

function makeSet(
  sessionId: string,
  setNumber: number,
  weightKg: number,
  reps: number,
  opts?: { completed?: boolean; isWarmup?: boolean },
): WorkoutSet {
  return {
    id: `${sessionId}-${setNumber}-${Math.random()}`,
    sessionId,
    exerciseId: benchExercise.id,
    setNumber,
    weightKg,
    reps,
    completed: opts?.completed ?? true,
    isWarmup: opts?.isWarmup ?? false,
  }
}

describe('calculateProgressionSuggestion', () => {
  it('returns first_time starter weight in kg when there is no history', () => {
    const result = calculateProgressionSuggestion(benchExercise, [])
    expect(result.status).toBe('first_time')
    expect(result.suggestedWeightKg).toBe(40)
    expect(result.suggestedReps).toEqual([8, 8, 8])
    expect(result.lastSummary).toBeNull()
  })

  it('levels up weight by +2.5 kg and resets reps to minReps when all target sets hit maxReps', () => {
    const result = calculateProgressionSuggestion(benchExercise, [
      {
        sessionId: 's1',
        date: '2026-12-09',
        sets: [
          makeSet('s1', 0, 20, 12, { isWarmup: true }),
          makeSet('s1', 1, 60, 12),
          makeSet('s1', 2, 60, 12),
          makeSet('s1', 3, 60, 12),
        ],
      },
    ])

    expect(result.status).toBe('level_up')
    expect(result.suggestedWeightKg).toBe(62.5)
    expect(result.suggestedReps).toEqual([8, 8, 8])
    expect(result.lastSummary).toBe('60 kg × 12, 12, 12')
  })

  it('builds +1 rep per set capped at maxReps when inside range', () => {
    const result = calculateProgressionSuggestion(benchExercise, [
      {
        sessionId: 's1',
        date: '2026-12-09',
        sets: [makeSet('s1', 1, 60, 12), makeSet('s1', 2, 60, 10), makeSet('s1', 3, 60, 9)],
      },
    ])

    expect(result.status).toBe('build_reps')
    expect(result.suggestedWeightKg).toBe(60)
    expect(result.suggestedReps).toEqual([12, 11, 10])
  })

  it('holds weight when 1 session falls short of minReps', () => {
    const result = calculateProgressionSuggestion(benchExercise, [
      {
        sessionId: 's1',
        date: '2026-12-09',
        sets: [makeSet('s1', 1, 60, 8), makeSet('s1', 2, 60, 8), makeSet('s1', 3, 60, 6)],
      },
    ])

    expect(result.status).toBe('hold')
    expect(result.suggestedWeightKg).toBe(60)
    expect(result.suggestedReps).toEqual([8, 8, 8])
    expect(result.deloadWeightKg).toBeUndefined()
  })

  it('suggests optional -10% deload rounded to 1.25 kg after 2 consecutive stalls at the same weight', () => {
    const result = calculateProgressionSuggestion(benchExercise, [
      {
        sessionId: 's1',
        date: '2026-12-05',
        sets: [makeSet('s1', 1, 60, 8), makeSet('s1', 2, 60, 7), makeSet('s1', 3, 60, 6)],
      },
      {
        sessionId: 's2',
        date: '2026-12-09',
        sets: [makeSet('s2', 1, 60, 8), makeSet('s2', 2, 60, 7), makeSet('s2', 3, 60, 7)],
      },
    ])

    expect(result.status).toBe('deload_suggested')
    expect(result.suggestedWeightKg).toBe(60)
    expect(result.deloadWeightKg).toBe(roundToIncrement(60 * 0.9, 1.25))
    expect(result.deloadWeightKg).toBe(53.75)
  })

  it('ignores uncompleted sets and recommends next bodyweight variation when hitting top reps', () => {
    const result = calculateProgressionSuggestion(pushupExercise, [
      {
        sessionId: 's1',
        date: '2026-12-08',
        sets: [
          makeSet('s1', 1, 0, 15),
          makeSet('s1', 2, 0, 15),
          makeSet('s1', 3, 0, 15),
          makeSet('s1', 4, 0, 3, { completed: false }),
        ],
      },
    ])

    expect(result.status).toBe('upgrade_variation')
    expect(result.nextExerciseId).toBe('bw-decline-pushup')
    expect(result.suggestedReps).toEqual([8, 8, 8])
  })
})

describe('barbell plate math in kg', () => {
  it('computes exact plates per side for 62.5 kg and 100 kg', () => {
    expect(getBarbellPlatesPerSide(20)).toEqual([])
    expect(getBarbellPlatesPerSide(62.5)).toEqual([20, 1.25])
    expect(getBarbellPlatesPerSide(100)).toEqual([25, 15])
    expect(getBarbellPlatesPerSide(15)).toBeNull()
    expect(formatPlateSummary(62.5)).toBe('20kg bar + [20 + 1.25] / side')
  })
})
