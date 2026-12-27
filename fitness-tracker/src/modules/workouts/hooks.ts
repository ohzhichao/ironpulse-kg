import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { calculateProgressionSuggestion, type SessionHistorySlice } from './progression'
import {
  computeAllExerciseRecords,
  evaluateAllSessionPRs,
  type ExerciseRecordSummary,
  type PRBaseline,
  type SessionPRResult,
} from './records'
import type {
  ActiveWorkoutDraft,
  Exercise,
  ProgressionSuggestion,
  RoutineTemplate,
  WorkoutSession,
  WorkoutSet,
} from './types'

export interface WorkoutStoreState {
  loading: boolean
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  routines: RoutineTemplate[]
  sessions: WorkoutSession[]
  sets: WorkoutSet[]
  activeDraft: ActiveWorkoutDraft | undefined
  suggestions: Record<string, ProgressionSuggestion>
  setsBySessionId: Map<string, WorkoutSet[]>
  recordsByExercise: Record<string, ExerciseRecordSummary>
  prBySessionId: Record<string, SessionPRResult>
  prBaselines: ReadonlyMap<string, PRBaseline>
}

export function useWorkoutStore(): WorkoutStoreState {
  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.orderBy('startedAt').reverse().toArray(), [])
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  const activeDraft = useLiveQuery(() => db.activeDraft.get('current'), [])

  const loading =
    exercises === undefined ||
    routines === undefined ||
    sessions === undefined ||
    sets === undefined

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>()
    for (const ex of exercises ?? []) {
      map.set(ex.id, ex)
    }
    return map
  }, [exercises])

  const setsBySessionId = useMemo(() => {
    const map = new Map<string, WorkoutSet[]>()
    for (const set of sets ?? []) {
      const list = map.get(set.sessionId)
      if (list) {
        list.push(set)
      } else {
        map.set(set.sessionId, [set])
      }
    }
    return map
  }, [sets])

  const suggestions = useMemo(() => {
    const record: Record<string, ProgressionSuggestion> = {}
    if (!exercises || !sessions || !sets) return record

    // Single linear pass grouping working sets into exercise -> session slices
    const slicesByExercise = new Map<string, SessionHistorySlice[]>()
    for (const session of sessions) {
      if (!session.completedAt) continue
      const sessionSets = setsBySessionId.get(session.id)
      if (!sessionSets || sessionSets.length === 0) continue

      const perExercise = new Map<string, WorkoutSet[]>()
      for (const s of sessionSets) {
        let bucket = perExercise.get(s.exerciseId)
        if (!bucket) {
          bucket = [s]
          perExercise.set(s.exerciseId, bucket)
        } else {
          bucket.push(s)
        }
      }

      for (const [exerciseId, matchingSets] of perExercise) {
        let slices = slicesByExercise.get(exerciseId)
        const slice: SessionHistorySlice = {
          sessionId: session.id,
          date: session.date,
          sets: matchingSets,
        }
        if (!slices) {
          slices = [slice]
          slicesByExercise.set(exerciseId, slices)
        } else {
          slices.push(slice)
        }
      }
    }

    for (const ex of exercises) {
      record[ex.id] = calculateProgressionSuggestion(ex, slicesByExercise.get(ex.id) ?? [])
    }

    return record
  }, [exercises, sessions, sets, setsBySessionId])

  const recordsByExercise = useMemo(() => {
    if (!sessions || !sets) return {}
    return computeAllExerciseRecords(sessions, setsBySessionId)
  }, [sessions, sets, setsBySessionId])

  const { prBySessionId, baselinesByExercise } = useMemo(() => {
    if (!sessions || !sets) {
      return {
        prBySessionId: {} as Record<string, SessionPRResult>,
        baselinesByExercise: new Map<string, PRBaseline>(),
      }
    }
    return evaluateAllSessionPRs(sessions, setsBySessionId, exerciseMap)
  }, [sessions, sets, setsBySessionId, exerciseMap])

  return {
    loading,
    exercises: exercises ?? [],
    exerciseMap,
    routines: routines ?? [],
    sessions: sessions ?? [],
    sets: sets ?? [],
    activeDraft,
    suggestions,
    setsBySessionId,
    recordsByExercise,
    prBySessionId,
    prBaselines: baselinesByExercise,
  }
}
