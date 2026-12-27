import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Play } from 'lucide-react'
import { BottomNavBar } from './components/BottomNavBar'
import { RestTimerBar, type RestTimerState } from './components/RestTimerBar'
import { WorkoutConflictModal } from './components/WorkoutConflictModal'
import {
  exportBackupJson,
  exportNutritionCsv,
  exportWorkoutsCsv,
  importBackupJson,
} from './core/backup'
import { toISODate } from './core/date'
import { clearSampleHistory, db, seedDatabaseIfEmpty } from './core/db'
import type { AppTab } from './core/types'
import { useNutritionStore } from './modules/nutrition/hooks'
import { summarizeDailyNutrition } from './modules/nutrition/nutritionMath'
import { ActiveWorkoutView } from './modules/workouts/components/ActiveWorkoutView'
import { TrainHomeView } from './modules/workouts/components/TrainHomeView'
import {
  buildDraftFromRoutine,
  buildFreestyleDraft,
  uncheckDraftSet,
} from './modules/workouts/draftActions'
import { useWorkoutStore } from './modules/workouts/hooks'
import { prefetchExercise3DAssets } from './modules/workouts/talktofitCatalog'
import type {
  ActiveWorkoutDraft,
  Exercise,
  ProgressionRule,
  RoutineTemplate,
  WorkoutSession,
} from './modules/workouts/types'

const LazyExercisesView = lazy(() =>
  import('./modules/workouts/components/ExercisesView').then((m) => ({
    default: m.ExercisesView,
  })),
)
const LazyHistoryView = lazy(() =>
  import('./modules/workouts/components/HistoryView').then((m) => ({
    default: m.HistoryView,
  })),
)
const LazyNutritionModuleView = lazy(() =>
  import('./modules/nutrition/NutritionModuleView').then((m) => ({
    default: m.NutritionModuleView,
  })),
)

export function App() {
  const [seeded, setSeeded] = useState(false)
  const [activeTab, setActiveTab] = useState<AppTab>('train')
  const [showActiveWorkout, setShowActiveWorkout] = useState(false)
  const [pendingRoutineReplace, setPendingRoutineReplace] = useState<RoutineTemplate | null>(null)
  const [restTimer, setRestTimer] = useState<RestTimerState | null>(null)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const [todayDate] = useState(() => toISODate(Date.now()))

  const store = useWorkoutStore()
  const nutrition = useNutritionStore()

  const completedSessions = useMemo(
    () => store.sessions.filter((s) => Boolean(s.completedAt)),
    [store.sessions],
  )

  const todayNutritionSummary = useMemo(() => {
    const todayEntries = nutrition.entriesByDate[todayDate] ?? []
    const summary = summarizeDailyNutrition(
      todayEntries,
      nutrition.targets,
      nutrition.hydrationByDate[todayDate] ?? 0,
    )
    return {
      calories: summary.totalCalories,
      targetCalories: nutrition.targets.calories,
      proteinG: summary.proteinG,
      targetProteinG: nutrition.targets.proteinG,
    }
  }, [nutrition.entriesByDate, nutrition.targets, nutrition.hydrationByDate, todayDate])

  useEffect(() => {
    void seedDatabaseIfEmpty().then(() => setSeeded(true))
  }, [])

  useEffect(() => {
    if (!toastMsg) return
    const timer = window.setTimeout(() => setToastMsg(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toastMsg])

  const notify = (message: string) => setToastMsg(message)

  const createDraftFromRoutine = async (routine: RoutineTemplate) => {
    const draft = buildDraftFromRoutine(routine, store.exerciseMap, store.suggestions)
    await db.activeDraft.put(draft)
    setShowActiveWorkout(true)
    setActiveTab('train')
  }

  const handleStartRoutine = async (routine: RoutineTemplate) => {
    const existing = store.activeDraft
    const hasCompletedSets = Boolean(
      existing?.exercises.some((e) => e.sets.some((s) => s.completed)),
    )
    if (existing && hasCompletedSets) {
      setPendingRoutineReplace(routine)
      return
    }
    await createDraftFromRoutine(routine)
  }

  const handleStartEmptyWorkout = async () => {
    const draft = buildFreestyleDraft(store.exercises[0], store.suggestions)
    await db.activeDraft.put(draft)
    setShowActiveWorkout(true)
    setActiveTab('train')
  }

  const handleUpdateDraft = async (updated: ActiveWorkoutDraft) => {
    await db.activeDraft.put(updated)
  }

  const handleFinishWorkout = async (notes?: string) => {
    const draft = store.activeDraft
    if (!draft) return

    const completedAt = Date.now()
    const session: WorkoutSession = {
      id: draft.sessionId,
      date: toISODate(draft.startedAt),
      ...(draft.routineId ? { routineId: draft.routineId } : {}),
      routineName: draft.routineName,
      startedAt: draft.startedAt,
      completedAt,
      ...(notes ? { notes } : {}),
    }

    const allSets = draft.exercises.flatMap((entry) => entry.sets)
    const completedCount = allSets.filter((s) => s.completed).length

    await db.transaction('rw', [db.sessions, db.sets, db.activeDraft], async () => {
      if (completedCount > 0) {
        await db.sessions.put(session)
        await db.sets.bulkPut(allSets)
      }
      await db.activeDraft.delete('current')
    })

    setRestTimer(null)
    setShowActiveWorkout(false)
    if (completedCount > 0) {
      setActiveTab('history')
      notify(`Saved workout (${completedCount} sets) in kg!`)
    } else {
      setActiveTab('train')
      notify('Empty workout closed')
    }
  }

  const handleDiscardWorkout = async () => {
    await db.activeDraft.delete('current')
    setRestTimer(null)
    setShowActiveWorkout(false)
    notify('Workout discarded')
  }

  const handleUndoLastSet = async () => {
    const lastLogged = restTimer?.lastLogged
    const draft = store.activeDraft
    if (!lastLogged || !draft) return

    const updatedDraft = uncheckDraftSet(draft, lastLogged.exerciseId, lastLogged.setId)
    await db.activeDraft.put(updatedDraft)
    setRestTimer(null)
    notify('Undid last logged set')
  }

  const handleUpdateRule = async (exerciseId: string, nextRule: ProgressionRule) => {
    const existing = store.exerciseMap.get(exerciseId)
    if (!existing) return
    await db.exercises.put({ ...existing, defaultProgression: nextRule })
    notify(`Updated ${existing.name} progression rule`)
  }

  const handleAttachMedia = async (exerciseId: string, url: string, type: 'image' | 'gif') => {
    const existing = store.exerciseMap.get(exerciseId)
    if (!existing) return
    await db.exercises.put({
      ...existing,
      media: [{ type, src: url, caption: existing.name }, ...existing.media],
    })
    notify(`Attached ${type.toUpperCase()} guide to ${existing.name}`)
  }

  const handleCreateExercise = async (exercise: Exercise) => {
    await db.exercises.put(exercise)
    if (exercise.talktofit) {
      void prefetchExercise3DAssets(exercise.talktofit.id)
      notify(`Added ${exercise.name} (caching 3D offline)`)
    } else {
      notify(`Added ${exercise.name}`)
    }
  }

  const handleSaveRoutine = async (routine: RoutineTemplate) => {
    await db.routines.put(routine)
    notify(`Saved routine "${routine.name}"`)
  }

  const handleDeleteRoutine = async (routineId: string) => {
    await db.routines.delete(routineId)
    notify('Routine removed')
  }

  const handleDeleteSession = async (sessionId: string) => {
    await db.transaction('rw', [db.sessions, db.sets], async () => {
      await db.sets.where('sessionId').equals(sessionId).delete()
      await db.sessions.delete(sessionId)
    })
    notify('Workout session deleted')
  }

  const handleClearSample = async () => {
    const removed = await clearSampleHistory()
    notify(removed > 0 ? 'Sample history cleared' : 'No sample logs found')
  }

  const handleImportBackup = async (file: File, mode: 'replace' | 'merge' = 'replace') => {
    try {
      const counts = await importBackupJson(file, mode)
      const verb = mode === 'merge' ? 'Merged' : 'Replaced save with'
      notify(
        `${verb} ${counts.sessions} workouts, ${counts.sets} sets & ${counts.nutritionEntries} meals`,
      )
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import JSON backup')
    }
  }

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab)
    if (tab !== 'train') {
      setShowActiveWorkout(false)
    }
  }

  const isViewingActiveWorkout =
    activeTab === 'train' && showActiveWorkout && Boolean(store.activeDraft)

  return (
    <div className={`app-shell ${restTimer ? 'has-rest-timer' : ''}`}>
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-mark">
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt="IronPulse kg logo"
              className="brand-icon"
            />
            <span className="brand-name">
              IronPulse
              <span className="unit-tag">KG</span>
            </span>
          </div>

          {store.activeDraft && !isViewingActiveWorkout && (
            <button
              type="button"
              id="btn-header-resume"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setActiveTab('train')
                setShowActiveWorkout(true)
              }}
            >
              <Play size={14} /> Active Workout
            </button>
          )}
        </div>
      </header>

      {toastMsg && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      <main className="main-container">
        {!seeded || store.loading || nutrition.loading ? (
          <div className="surface-card">
            <p className="page-subtitle" style={{ margin: 0 }}>
              Loading local workout database...
            </p>
          </div>
        ) : isViewingActiveWorkout && store.activeDraft ? (
          <ActiveWorkoutView
            draft={store.activeDraft}
            exercises={store.exercises}
            exerciseMap={store.exerciseMap}
            suggestions={store.suggestions}
            completedSessions={completedSessions}
            setsBySessionId={store.setsBySessionId}
            prBaselines={store.prBaselines}
            onUpdateDraft={handleUpdateDraft}
            onFinishWorkout={handleFinishWorkout}
            onDiscardWorkout={handleDiscardWorkout}
            onAttachMedia={handleAttachMedia}
            onCreateExercise={handleCreateExercise}
            onNotifyPr={notify}
            onStartRest={(seconds, exerciseName, lastLogged) =>
              setRestTimer({ endAtMs: Date.now() + seconds * 1000, exerciseName, lastLogged })
            }
          />
        ) : activeTab === 'train' ? (
          <TrainHomeView
            routines={store.routines}
            exercises={store.exercises}
            exerciseMap={store.exerciseMap}
            suggestions={store.suggestions}
            activeDraft={store.activeDraft}
            todayNutritionSummary={todayNutritionSummary}
            onOpenFood={() => setActiveTab('food')}
            onStartRoutine={handleStartRoutine}
            onStartEmptyWorkout={handleStartEmptyWorkout}
            onResumeDraft={() => setShowActiveWorkout(true)}
            onSaveRoutine={handleSaveRoutine}
            onDeleteRoutine={handleDeleteRoutine}
          />
        ) : (
          <Suspense
            fallback={
              <div className="surface-card">
                <p className="page-subtitle" style={{ margin: 0 }}>
                  Loading view…
                </p>
              </div>
            }
          >
            {activeTab === 'exercises' ? (
              <LazyExercisesView
                exercises={store.exercises}
                suggestions={store.suggestions}
                recordsByExercise={store.recordsByExercise}
                onUpdateRule={handleUpdateRule}
                onAttachMedia={handleAttachMedia}
                onCreateExercise={handleCreateExercise}
              />
            ) : activeTab === 'history' ? (
              <LazyHistoryView
                sessions={store.sessions}
                setsBySessionId={store.setsBySessionId}
                exercises={store.exercises}
                exerciseMap={store.exerciseMap}
                recordsByExercise={store.recordsByExercise}
                prBySessionId={store.prBySessionId}
                onExportJson={async () => {
                  await exportBackupJson()
                  notify('Exported unified JSON backup')
                }}
                onExportCsv={async () => {
                  await exportWorkoutsCsv()
                  notify('Exported workout CSV log (kg)')
                }}
                onExportNutritionCsv={async () => {
                  await exportNutritionCsv()
                  notify('Exported nutrition CSV log')
                }}
                onImportJson={handleImportBackup}
                onClearSampleHistory={handleClearSample}
                onDeleteSession={handleDeleteSession}
              />
            ) : (
              <LazyNutritionModuleView
                nutrition={nutrition}
                sessions={store.sessions}
                setsBySessionId={store.setsBySessionId}
                onGoToTrain={() => setActiveTab('train')}
                onExportNutritionCsv={async () => {
                  await exportNutritionCsv()
                  notify('Exported nutrition CSV log')
                }}
                onNotify={notify}
              />
            )}
          </Suspense>
        )}
      </main>

      {restTimer && (
        <RestTimerBar
          timer={restTimer}
          onSub15={() =>
            setRestTimer((prev) =>
              prev ? { ...prev, endAtMs: Math.max(Date.now(), prev.endAtMs - 15_000) } : null,
            )
          }
          onAdd30={() =>
            setRestTimer((prev) =>
              prev
                ? { ...prev, endAtMs: Math.max(Date.now(), prev.endAtMs) + 30_000 }
                : null,
            )
          }
          onUndoLastSet={() => void handleUndoLastSet()}
          onSkip={() => setRestTimer(null)}
        />
      )}

      {pendingRoutineReplace && (
        <WorkoutConflictModal
          currentRoutineName={store.activeDraft?.routineName}
          pendingRoutine={pendingRoutineReplace}
          onResumeCurrent={() => {
            setPendingRoutineReplace(null)
            setShowActiveWorkout(true)
          }}
          onConfirmReplace={(routine) => {
            setPendingRoutineReplace(null)
            void createDraftFromRoutine(routine)
          }}
          onClose={() => setPendingRoutineReplace(null)}
        />
      )}

      <BottomNavBar
        activeTab={activeTab}
        onTrainClick={() => {
          if (activeTab === 'train' && showActiveWorkout) {
            setShowActiveWorkout(false)
          } else {
            setActiveTab('train')
          }
        }}
        onSelectTab={handleSelectTab}
      />
    </div>
  )
}
