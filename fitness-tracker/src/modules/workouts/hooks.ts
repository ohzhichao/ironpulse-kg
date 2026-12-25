import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import { calculateProgressionSuggestion, type SessionHistorySlice } from './progression'
import {
  computeAllExerciseRecords,
  evaluateSessionPRs,
  type ExerciseRecordSummary,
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

    const completedSessions = sessions.filter((s) => Boolean(s.completedAt))

    for (const ex of exercises) {
      const historySlices: SessionHistorySlice[] = []
      for (const session of completedSessions) {
        const sessionSets = setsBySessionId.get(session.id) ?? []
        const matchingSets = sessionSets.filter((s) => s.exerciseId === ex.id)
        if (matchingSets.length > 0) {
          historySlices.push({
            sessionId: session.id,
            date: session.date,
            sets: matchingSets,
          })
        }
      }
      record[ex.id] = calculateProgressionSuggestion(ex, historySlices)
    }

    return record
  }, [exercises, sessions, sets, setsBySessionId])

  const recordsByExercise = useMemo(() => {
    if (!sessions || !sets) return {}
    return computeAllExerciseRecords(sessions, setsBySessionId)
  }, [sessions, sets, setsBySessionId])

  const prBySessionId = useMemo(() => {
    const map: Record<string, SessionPRResult> = {}
    if (!sessions || !sets) return map
    const completed = sessions.filter((s) => Boolean(s.completedAt))
    for (const session of completed) {
      map[session.id] = evaluateSessionPRs(
        session.startedAt,
        setsBySessionId.get(session.id) ?? [],
        completed,
        setsBySessionId,
        exerciseMap,
        session.id,
      )
    }
    return map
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
  }
}
