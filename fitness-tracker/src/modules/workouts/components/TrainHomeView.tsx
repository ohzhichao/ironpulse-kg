import { useMemo, useState } from 'react'
import { Check, Minus, Play, Plus, Search, Sparkles, Trash2, Utensils, X } from 'lucide-react'
import type {
  ActiveWorkoutDraft,
  Exercise,
  ProgressionSuggestion,
  RoutineExerciseConfig,
  RoutineTemplate,
} from '../types'

interface TodayNutritionChip {
  calories: number
  targetCalories: number
  proteinG: number
  targetProteinG: number
}

interface TrainHomeViewProps {
  routines: RoutineTemplate[]
  exercises: Exercise[]
  exerciseMap: Map<string, Exercise>
  suggestions: Record<string, ProgressionSuggestion>
  activeDraft: ActiveWorkoutDraft | undefined
  todayNutritionSummary?: TodayNutritionChip
  onOpenFood?: () => void
  onStartRoutine: (routine: RoutineTemplate) => Promise<void>
  onStartEmptyWorkout: () => Promise<void>
  onResumeDraft: () => void
  onSaveRoutine: (routine: RoutineTemplate) => Promise<void>
  onDeleteRoutine: (routineId: string) => Promise<void>
}

export function TrainHomeView({
  routines,
  exercises,
  exerciseMap,
  suggestions,
  activeDraft,
  todayNutritionSummary,
  onOpenFood,
  onStartRoutine,
  onStartEmptyWorkout,
  onResumeDraft,
  onSaveRoutine,
  onDeleteRoutine,
}: TrainHomeViewProps) {
  const [showBuilder, setShowBuilder] = useState(false)
  const [routineName, setRoutineName] = useState('')
  const [selectedConfigs, setSelectedConfigs] = useState<RoutineExerciseConfig[]>([])
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [builderQuery, setBuilderQuery] = useState('')
  const [builderVisibleCount, setBuilderVisibleCount] = useState(60)

  const filteredBuilderExercises = useMemo(() => {
    const q = builderQuery.trim().toLowerCase()
    if (!q) return exercises
    return exercises.filter((ex) => ex.name.toLowerCase().includes(q))
  }, [exercises, builderQuery])

  const visibleBuilderExercises = filteredBuilderExercises.slice(0, builderVisibleCount)

  const toggleExerciseInBuilder = (exerciseId: string) => {
    setSelectedConfigs((prev) => {
      const exists = prev.find((c) => c.exerciseId === exerciseId)
      if (exists) {
        return prev.filter((c) => c.exerciseId !== exerciseId)
      }
      const ex = exerciseMap.get(exerciseId)
      return [...prev, { exerciseId, targetSets: ex?.defaultProgression.targetSets ?? 3 }]
    })
  }

  const adjustConfigSets = (exerciseId: string, delta: number) => {
    setSelectedConfigs((prev) =>
      prev.map((c) =>
        c.exerciseId === exerciseId
          ? { ...c, targetSets: Math.max(1, Math.min(8, c.targetSets + delta)) }
          : c,
      ),
    )
  }

  const handleSaveNewRoutine = async () => {
    if (selectedConfigs.length === 0) return
    const cleanName = routineName.trim() || `Custom Routine ${routines.length + 1}`
    const subtitle = selectedConfigs
      .slice(0, 3)
      .map((c) => exerciseMap.get(c.exerciseId)?.primaryMuscle ?? '')
      .filter(Boolean)
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .map((m) => m.charAt(0).toUpperCase() + m.slice(1))
      .join(' • ')

    const newRoutine: RoutineTemplate = {
      id: `routine-custom-${Date.now()}`,
      name: cleanName,
      subtitle: subtitle || `${selectedConfigs.length} exercises`,
      order: routines.length + 1,
      exercises: selectedConfigs,
    }

    await onSaveRoutine(newRoutine)
    setRoutineName('')
    setSelectedConfigs([])
    setShowBuilder(false)
  }

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1 className="page-title">Ready to Train</h1>
          <p className="page-subtitle">
            Tap a routine to open pre-filled kg targets — zero keyboard required.
          </p>
        </div>

        <div className="routine-card-actions">
          <button
            type="button"
            id="btn-new-routine"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowBuilder(true)}
          >
            <Plus size={16} /> Build Routine
          </button>
          <button
            type="button"
            id="btn-quick-empty-workout"
            className="btn btn-primary btn-sm"
            onClick={() => void onStartEmptyWorkout()}
          >
            <Plus size={16} /> Empty Workout
          </button>
        </div>
      </div>

      {activeDraft && (
        <section className="resume-banner" data-testid="resume-workout-banner">
          <div className="resume-banner-meta">
            <span className="resume-kicker">Workout in progress</span>
            <span className="resume-title">{activeDraft.routineName}</span>
            <span className="resume-sub">
              {activeDraft.exercises.reduce(
                (acc, e) => acc + e.sets.filter((s) => s.completed).length,
                0,
              )}{' '}
              sets completed • Saved locally offline
            </span>
          </div>
          <button
            type="button"
            id="btn-resume-workout"
            className="btn btn-primary"
            onClick={onResumeDraft}
          >
            <Play size={17} /> Resume Workout
          </button>
        </section>
      )}

      {todayNutritionSummary && onOpenFood && (
        <section className="fuel-summary-bar" data-testid="train-today-fuel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Utensils size={17} style={{ color: 'var(--amber)', flexShrink: 0 }} />
            <div>
              <div className="control-label">Today&apos;s Fuel</div>
              <div className="mono" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                {todayNutritionSummary.calories.toLocaleString()} /{' '}
                {todayNutritionSummary.targetCalories.toLocaleString()} kcal •{' '}
                {todayNutritionSummary.proteinG} / {todayNutritionSummary.targetProteinG} g P
              </div>
            </div>
          </div>
          <button
            type="button"
            id="btn-train-open-food"
            className="btn btn-secondary btn-sm"
            onClick={onOpenFood}
          >
            Log Food
          </button>
        </section>
      )}

      <div className="section-heading-row">
        <h2 className="section-heading">Workout Routines</h2>
        <span className="stat-chip">{routines.length} templates</span>
      </div>

      <div className="routines-grid">
        {routines.map((routine) => {
          const totalSets = routine.exercises.reduce((sum, item) => sum + item.targetSets, 0)
          const levelUps = routine.exercises.filter(
            (item) => suggestions[item.exerciseId]?.status === 'level_up',
          ).length

          return (
            <article
              key={routine.id}
              className="routine-card"
              data-testid={`routine-card-${routine.id}`}
            >
              <div>
                <div className="routine-card-top">
                  <div>
                    <h3 className="routine-name">{routine.name}</h3>
                    <p className="routine-subtitle">{routine.subtitle}</p>
                  </div>
                  <div className="workout-meta-pills">
                    {levelUps > 0 && (
                      <span className="progression-badge progression-badge--level_up">
                        <Sparkles size={12} /> {levelUps} Level Up
                      </span>
                    )}
                    <span className="stat-chip">{totalSets} sets</span>
                  </div>
                </div>

                <div className="routine-exercise-list" style={{ marginTop: 12 }}>
                  {routine.exercises.map((item) => {
                    const ex = exerciseMap.get(item.exerciseId)
                    const suggestion = suggestions[item.exerciseId]
                    if (!ex) return null
                    const targetText = suggestion
                      ? suggestion.suggestedWeightKg > 0
                        ? `${suggestion.suggestedWeightKg} kg × ${suggestion.suggestedReps[0]}`
                        : `BW × ${suggestion.suggestedReps[0]}`
                      : `${ex.defaultProgression.defaultStartKg} kg`

                    return (
                      <div key={item.exerciseId} className="routine-exercise-row">
                        <span className="routine-exercise-name">
                          {item.targetSets}× {ex.name}
                        </span>
                        <span className="routine-exercise-hint">{targetText}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="routine-card-actions">
                <button
                  type="button"
                  id={`btn-start-${routine.id}`}
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => void onStartRoutine(routine)}
                >
                  <Play size={16} /> Start {routine.name}
                </button>

                {routine.id.startsWith('routine-custom-') && (
                  <button
                    type="button"
                    className={`btn btn-sm ${confirmDeleteId === routine.id ? 'btn-danger' : 'btn-ghost'}`}
                    onClick={() => {
                      if (confirmDeleteId !== routine.id) {
                        setConfirmDeleteId(routine.id)
                        return
                      }
                      setConfirmDeleteId(null)
                      void onDeleteRoutine(routine.id)
                    }}
                  >
                    <Trash2 size={15} />
                    {confirmDeleteId === routine.id ? 'Confirm?' : ''}
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {/* Button-Driven Routine Builder Modal */}
      {showBuilder && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Build routine">
          <div className="modal-sheet">
            <div className="modal-header">
              <h3 className="modal-title">Build Custom Routine</h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon-sm"
                aria-label="Close routine builder"
                onClick={() => setShowBuilder(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label
                htmlFor="routine-name-input"
                className="control-label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                Routine Name
              </label>
              <input
                id="routine-name-input"
                type="text"
                className="text-input"
                placeholder="e.g. Upper Body Power"
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
              />
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={16}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="text"
                className="text-input"
                style={{ paddingLeft: 36 }}
                placeholder="Search all 680+ exercises..."
                value={builderQuery}
                onChange={(e) => {
                  setBuilderQuery(e.target.value)
                  setBuilderVisibleCount(60)
                }}
              />
            </div>

            <div className="control-label">
              Tap exercises to include ({selectedConfigs.length} selected • showing{' '}
              {visibleBuilderExercises.length} of {filteredBuilderExercises.length})
            </div>

            <div className="picker-list">
              {visibleBuilderExercises.map((ex) => {
                const found = selectedConfigs.find((c) => c.exerciseId === ex.id)
                return (
                  <div
                    key={ex.id}
                    className={`picker-row-btn ${found ? 'is-selected' : ''}`}
                    style={{ cursor: 'default' }}
                  >
                    <button
                      type="button"
                      style={{
                        flex: 1,
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                      }}
                      onClick={() => toggleExerciseInBuilder(ex.id)}
                    >
                      <span
                        className={`pill-btn ${found ? 'is-active' : ''}`}
                        style={{ minHeight: 32, padding: '4px 8px' }}
                      >
                        {found ? <Check size={14} /> : <Plus size={14} />}
                      </span>
                      <div className="picker-row-main">
                        <span className="picker-row-name">{ex.name}</span>
                        <span className="picker-row-sub">{ex.primaryMuscle}</span>
                      </div>
                    </button>

                    {found && (
                      <div className="rule-stepper-controls">
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon-sm"
                          aria-label={`Decrease sets for ${ex.name}`}
                          onClick={() => adjustConfigSets(ex.id, -1)}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="mono" style={{ minWidth: 44, textAlign: 'center' }}>
                          {found.targetSets} sets
                        </span>
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon-sm"
                          aria-label={`Increase sets for ${ex.name}`}
                          onClick={() => adjustConfigSets(ex.id, 1)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
              {filteredBuilderExercises.length > builderVisibleCount && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm btn-full"
                  onClick={() => setBuilderVisibleCount((c) => c + 60)}
                >
                  Show More (+
                  {Math.min(60, filteredBuilderExercises.length - builderVisibleCount)} remaining)
                </button>
              )}
            </div>

            <button
              type="button"
              id="btn-save-routine"
              className="btn btn-primary btn-full"
              disabled={selectedConfigs.length === 0}
              onClick={() => void handleSaveNewRoutine()}
            >
              <Check size={17} /> Save Routine ({selectedConfigs.length} exercises)
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
