import { describe, expect, it } from 'vitest'
import {
  computeAllExerciseRecords,
  estimateOneRepMaxKg,
  evaluateSessionPRs,
} from './records'
import type { Exercise, WorkoutSession, WorkoutSet } from './types'

const benchExercise: Exercise = {
  id: 'bb-bench-press',
  name: 'Barbell Bench Press',
  category: 'weighted',
  equipment: 'barbell',
  primaryMuscle: 'chest',
  secondaryMuscles: ['shoulders', 'arms'],
  cues: ['Pin shoulder blades'],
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
  },
}

const exerciseMap = new Map<string, Exercise>([
  [benchExercise.id, benchExercise],
  [pushupExercise.id, pushupExercise],
])

function makeSession(id: string, startedAt: number): WorkoutSession {
  return {
    id,
    date: '2026-12-09',
    routineName: 'Push Day',
    startedAt,
    completedAt: startedAt + 1800_000,
  }
}

function makeSet(
  id: string,
  sessionId: string,
  exerciseId: string,
  setNumber: number,
  weightKg: number,
  reps: number,
  opts?: { completed?: boolean; isWarmup?: boolean },
): WorkoutSet {
  return {
    id,
    sessionId,
    exerciseId,
    setNumber,
    weightKg,
    reps,
    completed: opts?.completed ?? true,
    isWarmup: opts?.isWarmup ?? false,
  }
}

describe('estimateOneRepMaxKg', () => {
  it('computes Epley 1RM in kg and handles 1-rep and bodyweight cases', () => {
    expect(estimateOneRepMaxKg(60, 12)).toBe(84)
    expect(estimateOneRepMaxKg(100, 1)).toBe(100)
    expect(estimateOneRepMaxKg(0, 15)).toBe(0)
  })
})

describe('computeAllExerciseRecords', () => {
  it('aggregates all-time records while ignoring warmup and uncompleted sets', () => {
    const s1 = makeSession('s1', 1_000_000)
    const s2 = makeSession('s2', 2_000_000)
    const setsBySession = new Map<string, WorkoutSet[]>([
      [
        's1',
        [
          makeSet('w1', 's1', 'bb-bench-press', 0, 90, 10, { isWarmup: true }),
          makeSet('a1', 's1', 'bb-bench-press', 1, 60, 10),
        ],
      ],
      [
        's2',
        [
          makeSet('b1', 's2', 'bb-bench-press', 1, 62.5, 8),
          makeSet('b2', 's2', 'bb-bench-press', 2, 80, 10, { completed: false }),
        ],
      ],
    ])

    const records = computeAllExerciseRecords([s1, s2], setsBySession)
    expect(records['bb-bench-press'].sessionCount).toBe(2)
    expect(records['bb-bench-press'].heaviestWeightKg).toBe(62.5)
    expect(records['bb-bench-press'].bestEst1RmKg).toBe(80) // 60 * (1 + 10/30) = 80
  })
})

describe('evaluateSessionPRs', () => {
  it('does not award PRs when an exercise has no prior completed history', () => {
    const result = evaluateSessionPRs(
      2_000_000,
      [makeSet('t1', 'draft', 'bb-bench-press', 1, 60, 12)],
      [],
      new Map(),
      exerciseMap,
    )

    expect(Object.keys(result.prBySetId)).toHaveLength(0)
    expect(result.highlights).toHaveLength(0)
  })

  it('flags weight, 1RM, and rep PRs cleanly without double-flagging matching sets', () => {
    const prior = makeSession('s1', 1_000_000)
    const setsBySession = new Map<string, WorkoutSet[]>([
      [
        's1',
        [
          makeSet('p1', 's1', 'bb-bench-press', 1, 60, 10),
          makeSet('p2', 's1', 'bw-pushup', 1, 0, 15),
        ],
      ],
    ])

    const targetSets = [
      makeSet('n1', 's2', 'bb-bench-press', 1, 65, 10), // beats 60kg & 80kg 1RM & 600kg vol
      makeSet('n2', 's2', 'bb-bench-press', 2, 65, 10), // matches running best -> no duplicate badge
      makeSet('n3', 's2', 'bb-bench-press', 3, 65, 11), // beats running 1RM and volume
      makeSet('n4', 's2', 'bw-pushup', 1, 0, 17), // beats 15 reps
    ]

    const result = evaluateSessionPRs(
      2_000_000,
      targetSets,
      [prior],
      setsBySession,
      exerciseMap,
    )

    expect(result.prBySetId['n1']?.kinds).toEqual(['weight', '1rm', 'volume'])
    expect(result.prBySetId['n2']).toBeUndefined()
    expect(result.prBySetId['n3']?.kinds).toEqual(['1rm', 'volume'])
    expect(result.prBySetId['n4']?.kinds).toEqual(['reps'])
    expect(result.highlights).toHaveLength(2)
  })
})
