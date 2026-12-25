import { clampKg } from './progression'
import type { Exercise, WorkoutSession, WorkoutSet } from './types'

export type PRKind = 'weight' | '1rm' | 'volume' | 'reps'

export interface ExerciseRecordSummary {
  exerciseId: string
  sessionCount: number
  heaviestWeightKg: number
  heaviestReps: number
  bestEst1RmKg: number
  best1RmLabel: string
  bestSetVolumeKg: number
  bestVolumeLabel: string
  maxReps: number
}

export interface SetPRBadge {
  setId: string
  exerciseId: string
  kinds: PRKind[]
  label: string
}

export interface ExercisePRHighlight {
  exerciseId: string
  headline: string
  detail: string
  kinds: PRKind[]
}

export interface SessionPRResult {
  prBySetId: Record<string, SetPRBadge>
  highlights: ExercisePRHighlight[]
}

/**
 * Epley 1RM estimation in kg, returning 0 for bodyweight/zero-kg sets.
 */
export function estimateOneRepMaxKg(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  if (reps === 1) return clampKg(weightKg)
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export function computeAllExerciseRecords(
  sessions: WorkoutSession[],
  setsBySessionId: Map<string, WorkoutSet[]>,
): Record<string, ExerciseRecordSummary> {
  const completedSessions = sessions.filter((s) => Boolean(s.completedAt))
  const sessionIdsByExercise = new Map<string, Set<string>>()
  const records: Record<string, ExerciseRecordSummary> = {}

  for (const session of completedSessions) {
    const sessionSets = setsBySessionId.get(session.id) ?? []
    for (const s of sessionSets) {
      if (!s.completed || s.isWarmup) continue

      let seenSessions = sessionIdsByExercise.get(s.exerciseId)
      if (!seenSessions) {
        seenSessions = new Set()
        sessionIdsByExercise.set(s.exerciseId, seenSessions)
      }
      seenSessions.add(session.id)

      const weightKg = clampKg(s.weightKg)
      const est1Rm = estimateOneRepMaxKg(weightKg, s.reps)
      const setVolume = Math.round(weightKg * s.reps * 10) / 10

      const existing = records[s.exerciseId]
      if (!existing) {
        records[s.exerciseId] = {
          exerciseId: s.exerciseId,
          sessionCount: seenSessions.size,
          heaviestWeightKg: weightKg,
          heaviestReps: s.reps,
          bestEst1RmKg: est1Rm,
          best1RmLabel: est1Rm > 0 ? `${weightKg} kg × ${s.reps}` : '',
          bestSetVolumeKg: setVolume,
          bestVolumeLabel: setVolume > 0 ? `${weightKg} kg × ${s.reps}` : '',
          maxReps: s.reps,
        }
        continue
      }

      existing.sessionCount = seenSessions.size
      if (
        weightKg > existing.heaviestWeightKg ||
        (weightKg === existing.heaviestWeightKg && s.reps > existing.heaviestReps)
      ) {
        existing.heaviestWeightKg = weightKg
        existing.heaviestReps = s.reps
      }
      if (est1Rm > existing.bestEst1RmKg) {
        existing.bestEst1RmKg = est1Rm
        existing.best1RmLabel = `${weightKg} kg × ${s.reps}`
      }
      if (setVolume > existing.bestSetVolumeKg) {
        existing.bestSetVolumeKg = setVolume
        existing.bestVolumeLabel = `${weightKg} kg × ${s.reps}`
      }
      if (s.reps > existing.maxReps) {
        existing.maxReps = s.reps
      }
    }
  }

  return records
}

export function evaluateSessionPRs(
  targetStartedAt: number,
  targetSets: WorkoutSet[],
  completedSessions: WorkoutSession[],
  setsBySessionId: Map<string, WorkoutSet[]>,
  exerciseMap: Map<string, Exercise>,
  excludeSessionId?: string,
): SessionPRResult {
  interface Baseline {
    hasPrior: boolean
    bestWeightKg: number
    bestEst1RmKg: number
    bestVolumeKg: number
    bestReps: number
  }

  const baselineByEx = new Map<string, Baseline>()

  for (const session of completedSessions) {
    if (!session.completedAt) continue
    if (session.id === excludeSessionId) continue
    if (session.startedAt >= targetStartedAt) continue

    for (const s of setsBySessionId.get(session.id) ?? []) {
      if (!s.completed || s.isWarmup) continue
      const weightKg = clampKg(s.weightKg)
      const est1Rm = estimateOneRepMaxKg(weightKg, s.reps)
      const vol = Math.round(weightKg * s.reps * 10) / 10

      const cur = baselineByEx.get(s.exerciseId) ?? {
        hasPrior: true,
        bestWeightKg: 0,
        bestEst1RmKg: 0,
        bestVolumeKg: 0,
        bestReps: 0,
      }
      cur.hasPrior = true
      if (weightKg > cur.bestWeightKg) cur.bestWeightKg = weightKg
      if (est1Rm > cur.bestEst1RmKg) cur.bestEst1RmKg = est1Rm
      if (vol > cur.bestVolumeKg) cur.bestVolumeKg = vol
      if (s.reps > cur.bestReps) cur.bestReps = s.reps
      baselineByEx.set(s.exerciseId, cur)
    }
  }

  const prBySetId: Record<string, SetPRBadge> = {}
  const bestSetPerExercise = new Map<
    string,
    { kinds: Set<PRKind>; bestSet: WorkoutSet; badgeLabel: string }
  >()

  const workingTargetSets = targetSets
    .filter((s) => s.completed && !s.isWarmup)
    .sort((a, b) => {
      if (a.exerciseId !== b.exerciseId) return a.exerciseId.localeCompare(b.exerciseId)
      return a.setNumber - b.setNumber
    })

  for (const s of workingTargetSets) {
    const base = baselineByEx.get(s.exerciseId)
    if (!base || !base.hasPrior) continue

    const weightKg = clampKg(s.weightKg)
    const kinds: PRKind[] = []

    if (weightKg > 0) {
      const est1Rm = estimateOneRepMaxKg(weightKg, s.reps)
      const vol = Math.round(weightKg * s.reps * 10) / 10

      if (weightKg > base.bestWeightKg) {
        kinds.push('weight')
        base.bestWeightKg = weightKg
      }
      if (est1Rm > base.bestEst1RmKg) {
        kinds.push('1rm')
        base.bestEst1RmKg = est1Rm
      }
      if (vol > base.bestVolumeKg) {
        kinds.push('volume')
        base.bestVolumeKg = vol
      }
      if (s.reps > base.bestReps) {
        base.bestReps = s.reps
      }
    } else if (s.reps > base.bestReps) {
      kinds.push('reps')
      base.bestReps = s.reps
    }

    if (kinds.length === 0) continue

    const label = kinds.includes('weight')
      ? 'Weight PR'
      : kinds.includes('1rm')
        ? '1RM PR'
        : kinds.includes('reps')
          ? 'Rep PR'
          : 'Volume PR'

    prBySetId[s.id] = {
      setId: s.id,
      exerciseId: s.exerciseId,
      kinds,
      label,
    }

    const prevExHighlight = bestSetPerExercise.get(s.exerciseId)
    if (!prevExHighlight) {
      bestSetPerExercise.set(s.exerciseId, {
        kinds: new Set(kinds),
        bestSet: s,
        badgeLabel: label,
      })
    } else {
      for (const k of kinds) prevExHighlight.kinds.add(k)
      prevExHighlight.bestSet = s
      if (kinds.includes('weight')) prevExHighlight.badgeLabel = 'Weight PR'
    }
  }

  const highlights: ExercisePRHighlight[] = []
  for (const [exerciseId, info] of bestSetPerExercise.entries()) {
    const exName = exerciseMap.get(exerciseId)?.name ?? exerciseId
    const s = info.bestSet
    const kindArr = Array.from(info.kinds)
    const weightKg = clampKg(s.weightKg)
    const detail =
      weightKg > 0
        ? `${weightKg} kg × ${s.reps} (Est. 1RM ${estimateOneRepMaxKg(weightKg, s.reps)} kg)`
        : `${s.reps} reps`

    highlights.push({
      exerciseId,
      headline: `${exName} — ${info.badgeLabel}`,
      detail,
      kinds: kindArr,
    })
  }

  return { prBySetId, highlights }
}
