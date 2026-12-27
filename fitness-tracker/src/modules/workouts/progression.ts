import type { Exercise, ProgressionSuggestion, WorkoutSet } from './types'

export interface SessionHistorySlice {
  sessionId: string
  date: string
  sets: WorkoutSet[]
}

export function clampKg(kg: number): number {
  return Math.max(0, Math.round(kg * 100) / 100)
}

export function roundToIncrement(kg: number, step = 1.25): number {
  if (step <= 0) return clampKg(kg)
  const rounded = Math.round(kg / step) * step
  return clampKg(rounded)
}

function formatSetSummary(sets: WorkoutSet[]): string {
  if (sets.length === 0) return ''
  const ordered = [...sets].sort((a, b) => a.setNumber - b.setNumber)
  const weights = ordered.map((s) => clampKg(s.weightKg))
  const firstWeight = weights[0] ?? 0
  const allSameWeight = weights.every((w) => w === firstWeight)

  if (allSameWeight) {
    const repsStr = ordered.map((s) => s.reps).join(', ')
    return firstWeight > 0 ? `${firstWeight} kg × ${repsStr}` : `BW × ${repsStr}`
  }

  return ordered
    .map((s) => `${s.weightKg > 0 ? `${clampKg(s.weightKg)}kg` : 'BW'}×${s.reps}`)
    .join(', ')
}

/**
 * Computes the next-session double-progression target from completed working sets.
 * Expects or sorts history newest-first by ISO date.
 */
export function calculateProgressionSuggestion(
  exercise: Exercise,
  historySessions: SessionHistorySlice[],
): ProgressionSuggestion {
  const rule = exercise.defaultProgression
  const targetSets = Math.max(1, rule.targetSets)

  const workingSessions: Array<{ date: string; sets: WorkoutSet[] }> = []
  for (const session of historySessions) {
    const working = session.sets.filter((s) => s.completed && !s.isWarmup)
    if (working.length === 0) continue
    working.sort((a, b) => a.setNumber - b.setNumber)
    workingSessions.push({ date: session.date, sets: working })
  }
  workingSessions.sort((a, b) => b.date.localeCompare(a.date))

  const latest = workingSessions[0]
  if (!latest) {
    const startKg = clampKg(rule.defaultStartKg)
    return {
      status: 'first_time',
      suggestedWeightKg: startKg,
      suggestedReps: Array.from({ length: targetSets }, () => rule.minReps),
      headline:
        startKg > 0
          ? `Start at ${startKg} kg × ${rule.minReps}`
          : `Start with ${rule.minReps} reps`,
      explanation: `First tracked session — build reps from ${rule.minReps} to ${rule.maxReps} across ${targetSets} sets.`,
      lastSummary: null,
    }
  }

  const latestSets = latest.sets
  const lastWeightKg = clampKg(Math.max(...latestSets.map((s) => s.weightKg)))
  const lastSummary = formatSetSummary(latestSets)

  const hitTopAllSets =
    latestSets.length >= targetSets && latestSets.every((s) => s.reps >= rule.maxReps)

  if (hitTopAllSets) {
    if (exercise.category === 'bodyweight' || rule.weightIncrementKg <= 0) {
      if (rule.nextExerciseId) {
        return {
          status: 'upgrade_variation',
          suggestedWeightKg: lastWeightKg,
          suggestedReps: Array.from({ length: targetSets }, () => rule.minReps),
          headline: `Ready for next variation`,
          explanation: `Hit ${rule.maxReps} reps on all ${targetSets} sets. Upgrade movement or add extra kg.`,
          lastSummary,
          nextExerciseId: rule.nextExerciseId,
        }
      }

      const nextRepCeiling = rule.maxReps + 2
      return {
        status: 'level_up',
        suggestedWeightKg: lastWeightKg,
        suggestedReps: Array.from({ length: targetSets }, () => nextRepCeiling),
        headline: `Level Up: aim for ${nextRepCeiling} reps`,
        explanation: `Completed ${rule.maxReps} reps on all ${targetSets} sets — push past ${rule.maxReps} reps or add extra kg.`,
        lastSummary,
      }
    }

    const nextWeightKg = clampKg(lastWeightKg + rule.weightIncrementKg)
    return {
      status: 'level_up',
      suggestedWeightKg: nextWeightKg,
      suggestedReps: Array.from({ length: targetSets }, () => rule.minReps),
      headline: `Level Up: +${rule.weightIncrementKg} kg → ${nextWeightKg} kg × ${rule.minReps}`,
      explanation: `Hit ${rule.maxReps} reps on all ${targetSets} sets at ${lastWeightKg} kg. Add ${rule.weightIncrementKg} kg and reset to ${rule.minReps} reps.`,
      lastSummary,
    }
  }

  const allMetMinimum = latestSets.every((s) => s.reps >= rule.minReps)
  if (allMetMinimum) {
    const suggestedReps = Array.from({ length: targetSets }, (_, index) => {
      const prevSet = latestSets[index]
      if (!prevSet) return rule.minReps
      return Math.min(rule.maxReps, prevSet.reps + 1)
    })

    return {
      status: 'build_reps',
      suggestedWeightKg: lastWeightKg,
      suggestedReps,
      headline:
        lastWeightKg > 0 ? `Build Reps @ ${lastWeightKg} kg` : `Build Reps toward ${rule.maxReps}`,
      explanation: `Keep ${lastWeightKg > 0 ? `${lastWeightKg} kg` : 'bodyweight'} steady and add +1 rep per set up to ${rule.maxReps}.`,
      lastSummary,
    }
  }

  // At least one working set fell short of minReps
  const previous = workingSessions[1]
  if (previous && lastWeightKg > 0) {
    const prevWeightKg = clampKg(Math.max(...previous.sets.map((s) => s.weightKg)))
    const prevMissedMin = previous.sets.some((s) => s.reps < rule.minReps)
    if (prevMissedMin && Math.abs(prevWeightKg - lastWeightKg) < 0.01) {
      const deloadWeightKg = Math.max(0, roundToIncrement(lastWeightKg * 0.9, 1.25))
      return {
        status: 'deload_suggested',
        suggestedWeightKg: lastWeightKg,
        suggestedReps: Array.from({ length: targetSets }, () => rule.minReps),
        headline: `Hold ${lastWeightKg} kg • Deload option`,
        explanation: `Fell below ${rule.minReps} reps twice at ${lastWeightKg} kg. Hold weight or tap to deload to ${deloadWeightKg} kg.`,
        lastSummary,
        deloadWeightKg,
      }
    }
  }

  return {
    status: 'hold',
    suggestedWeightKg: lastWeightKg,
    suggestedReps: Array.from({ length: targetSets }, () => rule.minReps),
    headline:
      lastWeightKg > 0
        ? `Hold ${lastWeightKg} kg × ${rule.minReps}`
        : `Hold at ${rule.minReps} reps`,
    explanation: `Keep weight steady until all ${targetSets} sets reach at least ${rule.minReps} reps.`,
    lastSummary,
  }
}
