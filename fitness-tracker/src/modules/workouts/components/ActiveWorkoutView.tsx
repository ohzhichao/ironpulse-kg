import { useEffect, useMemo, useState } from 'react'
import { Check, CheckCircle2, Clock, Flame, Plus, Trash2 } from 'lucide-react'
import { formatDurationClock } from '../../../core/date'
import { adjustDraftSetWeight, buildExerciseDraftSets } from '../draftActions'
import {
  evaluateSessionPRs,
  evaluateSessionPRsAgainstBaseline,
  type PRBaseline,
} from '../records'
import type {
  ActiveWorkoutDraft,
  Exercise,
  ProgressionSuggestion,
  WorkoutSession,
  WorkoutSet,
} from '../types'
import { ActiveExerciseCard } from './ActiveExerciseCard'
import { AddExerciseModal } from './AddExerciseModal'
import { FinishWorkoutModal } from './FinishWorkoutModal'

function WorkoutElapsedClock({ startedAt }: { startedAt: number }) {
  const [elapsedSec, setElapsedSec] = useState(() =>
    Math.max(0, Math.floor((Date.now() - startedAt) / 1000)),
  )

  useEffect(() => {
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  return (
    <span className="stat-chip" data-testid="workout-duration">
      <Clock size={14} /> {formatDurationClock(elapsedSec)}
    </span>
  )
}

interface ActiveWorkoutViewProps {
  draft: ActiveWorkoutDraft
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  suggestions: Record<string, ProgressionSuggestion>
  completedSessions: WorkoutSession[]
  setsBySessionId: Map<string, WorkoutSet[]>
  prBaselines?: ReadonlyMap<string, PRBaseline>
  onUpdateDraft: (updated: ActiveWorkoutDraft) => Promise<void>
  onFinishWorkout: (notes?: string) => Promise<void>
  onDiscardWorkout: () => Promise<void>
  onAttachMedia: (exerciseId: string, url: string, type: 'image' | 'gif') => Promise<void>
  onCreateExercise?: (exercise: Exercise) => Promise<void>
  onNotifyPr?: (message: string) => void
  onStartRest: (
    seconds: number,
    exerciseName: string,
    lastLogged: { exerciseId: string; setId: string },
  ) => void
}

export function ActiveWorkoutView({
  draft,
  exercises,
  exerciseMap,
  suggestions,
  completedSessions,
  setsBySessionId,
  prBaselines,
  onUpdateDraft,
  onFinishWorkout,
  onDiscardWorkout,
  onAttachMedia,
  onCreateExercise,
  onNotifyPr,
  onStartRest,
}: ActiveWorkoutViewProps) {
  const [selectedSetIds, setSelectedSetIds] = useState<Record<string, string>>({})
  const [openHowItWorks, setOpenHowItWorks] = useState<Record<string, boolean>>({})
  const [showWeightedBw, setShowWeightedBw] = useState<Record<string, boolean>>({})
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [confirmRemoveExId, setConfirmRemoveExId] = useState<string | null>(null)
  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false)
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [finishElapsedSec, setFinishElapsedSec] = useState(0)

  useEffect(() => {
    if (!confirmDiscard) return
    const t = window.setTimeout(() => setConfirmDiscard(false), 3200)
    return () => window.clearTimeout(t)
  }, [confirmDiscard])

  useEffect(() => {
    if (!confirmRemoveExId) return
    const t = window.setTimeout(() => setConfirmRemoveExId(null), 3200)
    return () => window.clearTimeout(t)
  }, [confirmRemoveExId])

  const stats = useMemo(() => {
    let totalSets = 0
    let completedSets = 0
    let volumeKg = 0
    for (const entry of draft.exercises) {
      for (const s of entry.sets) {
        totalSets += 1
        if (s.completed) {
          completedSets += 1
          volumeKg += s.weightKg * s.reps
        }
      }
    }
    return {
      totalSets,
      completedSets,
      volumeKg: Math.round(volumeKg * 10) / 10,
    }
  }, [draft.exercises])

  const livePrs = useMemo(() => {
    const allDraftSets = draft.exercises.flatMap((entry) => entry.sets)
    if (prBaselines) {
      return evaluateSessionPRsAgainstBaseline(allDraftSets, prBaselines, exerciseMap)
    }
    return evaluateSessionPRs(
      draft.startedAt,
      allDraftSets,
      completedSessions,
      setsBySessionId,
      exerciseMap,
    )
  }, [draft.startedAt, draft.exercises, completedSessions, setsBySessionId, exerciseMap, prBaselines])

  const lastRoutineVolumeDiff = useMemo(() => {
    const previousSameRoutine = completedSessions.find((s) =>
      draft.routineId ? s.routineId === draft.routineId : s.routineName === draft.routineName,
    )
    if (!previousSameRoutine) return null
    const prevVolume = (setsBySessionId.get(previousSameRoutine.id) ?? []).reduce(
      (sum, s) => (s.completed ? sum + s.weightKg * s.reps : sum),
      0,
    )
    return Math.round(stats.volumeKg - prevVolume)
  }, [completedSessions, draft.routineId, draft.routineName, setsBySessionId, stats.volumeKg])

  const updateExerciseSets = async (
    exerciseId: string,
    updater: (sets: WorkoutSet[]) => WorkoutSet[],
  ) => {
    const nextExercises = draft.exercises.map((entry) =>
      entry.exerciseId === exerciseId ? { ...entry, sets: updater(entry.sets) } : entry,
    )
    await onUpdateDraft({ ...draft, exercises: nextExercises })
  }

  const handleAdjustWeight = async (exerciseId: string, setId: string, deltaKg: number) => {
    await updateExerciseSets(exerciseId, (sets) => adjustDraftSetWeight(sets, setId, deltaKg))
  }

  const handleAdjustReps = async (exerciseId: string, setId: string, nextRepsValue: number) => {
    const clampedReps = Math.max(1, Math.min(99, Math.round(nextRepsValue)))
    await updateExerciseSets(exerciseId, (sets) =>
      sets.map((s) => (s.id === setId ? { ...s, reps: clampedReps } : s)),
    )
  }

  const handleToggleCompleteSet = async (exercise: Exercise, set: WorkoutSet) => {
    const nextCompleted = !set.completed
    let nextSelectedId = set.id

    const nextExercises = draft.exercises.map((entry) => {
      if (entry.exerciseId !== exercise.id) return entry
      const updated = entry.sets.map((s) =>
        s.id === set.id ? { ...s, completed: nextCompleted } : s,
      )
      if (nextCompleted) {
        const nextPending = updated.find((s) => !s.completed)
        if (nextPending) {
          nextSelectedId = nextPending.id
        }
      }
      return { ...entry, sets: updated }
    })

    await onUpdateDraft({ ...draft, exercises: nextExercises })

    setSelectedSetIds((prev) => ({
      ...prev,
      [exercise.id]: nextSelectedId,
    }))

    if (nextCompleted) {
      const nextAllSets = nextExercises.flatMap((entry) => entry.sets)
      const nextPrs = evaluateSessionPRs(
        draft.startedAt,
        nextAllSets,
        completedSessions,
        setsBySessionId,
        exerciseMap,
      )
      const prBadge = nextPrs.prBySetId[set.id]
      if (prBadge) {
        onNotifyPr?.(
          `New ${prBadge.label}! ${exercise.name} (${
            set.weightKg > 0 ? `${set.weightKg} kg × ` : ''
          }${set.reps} reps)`,
        )
      }

      try {
        navigator.vibrate?.(15)
      } catch {
        // Vibration not available on desktop
      }
      onStartRest(exercise.defaultProgression.restSeconds, exercise.name, {
        exerciseId: exercise.id,
        setId: set.id,
      })
    }
  }

  const handleAddSet = async (exerciseId: string) => {
    const newId = `${draft.sessionId}-${exerciseId}-${Date.now()}`
    await updateExerciseSets(exerciseId, (sets) => {
      const last = sets[sets.length - 1]
      const newSet: WorkoutSet = {
        id: newId,
        sessionId: draft.sessionId,
        exerciseId,
        setNumber: sets.length + 1,
        weightKg: last ? last.weightKg : 0,
        reps: last ? last.reps : 8,
        completed: false,
      }
      return [...sets, newSet]
    })
    setSelectedSetIds((prev) => ({ ...prev, [exerciseId]: newId }))
  }

  const handleRemoveSet = async (exerciseId: string, setId: string) => {
    let fallbackId = ''
    await updateExerciseSets(exerciseId, (sets) => {
      if (sets.length <= 1) return sets
      const filtered = sets
        .filter((s) => s.id !== setId)
        .map((s, idx) => ({ ...s, setNumber: idx + 1 }))
      fallbackId = filtered[Math.max(0, filtered.length - 1)]?.id ?? ''
      return filtered
    })
    if (fallbackId) {
      setSelectedSetIds((prev) => ({ ...prev, [exerciseId]: fallbackId }))
    }
  }

  const handleApplyDeload = async (exerciseId: string, deloadKg: number) => {
    await updateExerciseSets(exerciseId, (sets) =>
      sets.map((s) => (s.completed ? s : { ...s, weightKg: deloadKg })),
    )
  }

  const handleSwapExercise = async (oldExerciseId: string, newExerciseId: string) => {
    const newEx = exerciseMap.get(newExerciseId)
    if (!newEx) return
    const newSets = buildExerciseDraftSets(
      draft.sessionId,
      newEx,
      suggestions[newExerciseId],
      undefined,
      String(Date.now()),
    )

    const nextExercises = draft.exercises.map((entry) =>
      entry.exerciseId === oldExerciseId ? { exerciseId: newExerciseId, sets: newSets } : entry,
    )
    await onUpdateDraft({ ...draft, exercises: nextExercises })
  }

  const handleRemoveExercise = async (exerciseId: string) => {
    if (confirmRemoveExId !== exerciseId) {
      setConfirmRemoveExId(exerciseId)
      return
    }
    setConfirmRemoveExId(null)
    const nextExercises = draft.exercises.filter((e) => e.exerciseId !== exerciseId)
    await onUpdateDraft({ ...draft, exercises: nextExercises })
  }

  const handleAddExerciseToWorkout = async (exercise: Exercise) => {
    const existing = draft.exercises.find((e) => e.exerciseId === exercise.id)
    if (existing) {
      await handleAddSet(exercise.id)
      setShowAddExerciseModal(false)
      return
    }
    if (!exerciseMap.has(exercise.id) && onCreateExercise) {
      await onCreateExercise(exercise)
    }
    const newSets = buildExerciseDraftSets(
      draft.sessionId,
      exercise,
      suggestions[exercise.id],
      undefined,
      String(Date.now()),
    )
    await onUpdateDraft({
      ...draft,
      exercises: [...draft.exercises, { exerciseId: exercise.id, sets: newSets }],
    })
    setShowAddExerciseModal(false)
  }

  return (
    <div className="workout-layout">
      <section className="workout-topbar" aria-label="Active workout header">
        <div className="workout-topbar-info">
          <h1 className="workout-title">{draft.routineName}</h1>
          <div className="workout-meta-pills">
            <WorkoutElapsedClock startedAt={draft.startedAt} />
            <span className="stat-chip stat-chip--emerald" data-testid="workout-sets-progress">
              <CheckCircle2 size={14} /> {stats.completedSets} / {stats.totalSets} sets
            </span>
            <span className="stat-chip" data-testid="workout-volume-kg">
              <Flame size={14} /> {stats.volumeKg} kg
            </span>
          </div>
        </div>

        <div className="workout-topbar-actions">
          <button
            type="button"
            id="btn-discard-workout"
            className={`btn btn-sm ${confirmDiscard ? 'btn-danger' : 'btn-ghost'}`}
            onClick={() => {
              if (!confirmDiscard) {
                setConfirmDiscard(true)
                return
              }
              void onDiscardWorkout()
            }}
          >
            <Trash2 size={15} />
            {confirmDiscard ? 'Tap again to discard' : 'Discard'}
          </button>

          <button
            type="button"
            id="btn-finish-workout"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setFinishElapsedSec(Math.max(0, Math.floor((Date.now() - draft.startedAt) / 1000)))
              setShowFinishModal(true)
            }}
          >
            <Check size={16} /> Finish
          </button>
        </div>
      </section>

      <div className="active-exercises-grid">
        {draft.exercises.map((entry) => {
          const exercise = exerciseMap.get(entry.exerciseId)
          if (!exercise) return null
          const suggestion = suggestions[exercise.id]
          const preferredSetId = selectedSetIds[exercise.id]
          const activeSet =
            entry.sets.find((s) => s.id === preferredSetId) ??
            entry.sets.find((s) => !s.completed) ??
            entry.sets[entry.sets.length - 1]
          if (!activeSet) return null

          const nextVariationName = suggestion?.nextExerciseId
            ? exerciseMap.get(suggestion.nextExerciseId)?.name
            : undefined

          return (
            <ActiveExerciseCard
              key={exercise.id}
              exercise={exercise}
              sets={entry.sets}
              activeSet={activeSet}
              suggestion={suggestion}
              {...(nextVariationName ? { nextVariationName } : {})}
              prBySetId={livePrs.prBySetId}
              isMediaOpen={Boolean(openHowItWorks[exercise.id])}
              isWeightedBwVisible={Boolean(showWeightedBw[exercise.id])}
              canRemoveExercise={draft.exercises.length > 1}
              isConfirmingRemove={confirmRemoveExId === exercise.id}
              onToggleMedia={() =>
                setOpenHowItWorks((prev) => ({ ...prev, [exercise.id]: !prev[exercise.id] }))
              }
              onEnableWeightedBw={() =>
                setShowWeightedBw((prev) => ({ ...prev, [exercise.id]: true }))
              }
              onSelectSet={(setId) =>
                setSelectedSetIds((prev) => ({ ...prev, [exercise.id]: setId }))
              }
              onAddSet={() => void handleAddSet(exercise.id)}
              onRemoveSet={(setId) => void handleRemoveSet(exercise.id, setId)}
              onAdjustWeight={(setId, deltaKg) => void handleAdjustWeight(exercise.id, setId, deltaKg)}
              onAdjustReps={(setId, nextReps) => void handleAdjustReps(exercise.id, setId, nextReps)}
              onToggleCompleteSet={(s) => void handleToggleCompleteSet(exercise, s)}
              onApplyDeload={(deloadKg) => void handleApplyDeload(exercise.id, deloadKg)}
              onSwapExercise={(nextId) => void handleSwapExercise(exercise.id, nextId)}
              onRemoveExercise={() => void handleRemoveExercise(exercise.id)}
              onAttachMedia={onAttachMedia}
            />
          )
        })}
      </div>

      <div>
        <button
          type="button"
          id="btn-open-add-exercise"
          className="btn btn-secondary btn-full"
          onClick={() => setShowAddExerciseModal(true)}
        >
          <Plus size={18} /> Add Exercise to Workout
        </button>
      </div>

      {showAddExerciseModal && (
        <AddExerciseModal
          exercises={exercises}
          suggestions={suggestions}
          onSelectExercise={(ex) => void handleAddExerciseToWorkout(ex)}
          onClose={() => setShowAddExerciseModal(false)}
        />
      )}

      {showFinishModal && (
        <FinishWorkoutModal
          routineName={draft.routineName}
          elapsedSec={finishElapsedSec}
          completedSets={stats.completedSets}
          totalSets={stats.totalSets}
          volumeKg={stats.volumeKg}
          lastRoutineVolumeDiff={lastRoutineVolumeDiff}
          prHighlights={livePrs.highlights}
          onConfirm={async (notes) => {
            await onFinishWorkout(notes)
            setShowFinishModal(false)
          }}
          onClose={() => setShowFinishModal(false)}
        />
      )}
    </div>
  )
}
