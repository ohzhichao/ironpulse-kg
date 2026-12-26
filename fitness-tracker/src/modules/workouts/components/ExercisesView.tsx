import { useMemo, useState } from 'react'
import { Award, BookOpen, Box, Plus, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { MUSCLE_FILTERS } from '../constants'
import type { ExerciseRecordSummary } from '../records'
import type {
  Exercise,
  MuscleGroup,
  ProgressionRule,
  ProgressionSuggestion,
} from '../types'
import { CreateExerciseModal } from './CreateExerciseModal'
import { ExerciseMediaDrawer } from './ExerciseMediaDrawer'
import { ProgressionRuleEditor } from './ProgressionRuleEditor'
import { TalktoFitCatalogModal } from './TalktoFitCatalogModal'

interface ExercisesViewProps {
  exercises: Exercise[]
  suggestions: Record<string, ProgressionSuggestion>
  recordsByExercise: Record<string, ExerciseRecordSummary>
  onUpdateRule: (exerciseId: string, rule: ProgressionRule) => Promise<void>
  onAttachMedia: (exerciseId: string, url: string, type: 'image' | 'gif') => Promise<void>
  onCreateExercise: (exercise: Exercise) => Promise<void>
}

export function ExercisesView({
  exercises,
  suggestions,
  recordsByExercise,
  onUpdateRule,
  onAttachMedia,
  onCreateExercise,
}: ExercisesViewProps) {
  const [selectedMuscle, setSelectedMuscle] = useState<'all' | MuscleGroup>('all')
  const [query, setQuery] = useState('')
  const [openMediaIds, setOpenMediaIds] = useState<Record<string, boolean>>({})
  const [openRuleIds, setOpenRuleIds] = useState<Record<string, boolean>>({})
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showCatalogModal, setShowCatalogModal] = useState(false)
  const [visibleCount, setVisibleCount] = useState(40)

  const existingIds = useMemo(() => new Set(exercises.map((e) => e.id)), [exercises])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return exercises.filter((ex) => {
      if (selectedMuscle !== 'all' && ex.primaryMuscle !== selectedMuscle) return false
      if (q && !ex.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [exercises, selectedMuscle, query])

  const visibleExercises = filtered.slice(0, visibleCount)

  const adjustRule = async (exercise: Exercise, patch: Partial<ProgressionRule>) => {
    const next: ProgressionRule = {
      ...exercise.defaultProgression,
      ...patch,
    }
    if (next.minReps > next.maxReps) {
      next.maxReps = next.minReps
    }
    await onUpdateRule(exercise.id, next)
  }

  return (
    <div>
      <div className="page-hero">
        <div>
          <h1 className="page-title">Exercise Library</h1>
          <p className="page-subtitle">
            {exercises.length} exercises in your library — browse the 680 3D catalog to add more
            anytime.
          </p>
        </div>

        <div className="routine-card-actions">
          <button
            type="button"
            id="btn-browse-3d-catalog"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowCatalogModal(true)}
          >
            <Box size={15} /> Browse 680 3D Catalog
          </button>
          <button
            type="button"
            id="btn-add-custom-exercise"
            className="btn btn-primary btn-sm"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={16} /> Custom Exercise
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: 12 }}>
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
          id="input-search-exercises"
          className="text-input"
          style={{ paddingLeft: 36 }}
          placeholder="Search your library..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setVisibleCount(40)
          }}
        />
      </div>

      <div className="filter-strip" role="group" aria-label="Filter exercises by muscle group">
        {MUSCLE_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            id={`filter-muscle-${f.value}`}
            className={`pill-btn ${selectedMuscle === f.value ? 'is-active' : ''}`}
            onClick={() => {
              setSelectedMuscle(f.value)
              setVisibleCount(40)
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="section-heading-row" style={{ marginTop: 0, marginBottom: 10 }}>
        <span className="exercise-card-meta">
          Showing {visibleExercises.length} of {filtered.length} exercises
        </span>
      </div>

      <div className="exercises-grid">
        {visibleExercises.map((ex) => {
          const suggestion = suggestions[ex.id]
          const rule = ex.defaultProgression
          const isMediaOpen = Boolean(openMediaIds[ex.id])
          const isRuleOpen = Boolean(openRuleIds[ex.id])

          return (
            <article key={ex.id} className="exercise-lib-card" data-testid={`library-card-${ex.id}`}>
              <div className="exercise-card-header">
                <div>
                  <h2 className="exercise-card-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span>{ex.name}</span>
                    {ex.talktofit && <span className="ttf-3d-badge">3D</span>}
                  </h2>
                  <p className="exercise-card-meta">
                    {ex.primaryMuscle} • {ex.equipment} • {rule.targetSets}×{rule.minReps}–
                    {rule.maxReps} reps
                    {rule.weightIncrementKg > 0 ? ` • +${rule.weightIncrementKg} kg step` : ''}
                  </p>
                </div>

                {suggestion && (
                  <span className={`progression-badge progression-badge--${suggestion.status}`}>
                    <Sparkles size={12} />
                    {suggestion.suggestedWeightKg > 0
                      ? `${suggestion.suggestedWeightKg} kg`
                      : 'Bodyweight'}
                  </span>
                )}
              </div>

              {recordsByExercise[ex.id] && (
                <div className="exercise-pr-row" data-testid={`lib-pr-${ex.id}`}>
                  <Award size={14} style={{ color: 'var(--amber)', flexShrink: 0 }} />
                  <span>
                    {recordsByExercise[ex.id].heaviestWeightKg > 0
                      ? `PR: ${recordsByExercise[ex.id].heaviestWeightKg} kg × ${
                          recordsByExercise[ex.id].heaviestReps
                        } • Est. 1RM ${recordsByExercise[ex.id].bestEst1RmKg} kg`
                      : `PR: ${recordsByExercise[ex.id].maxReps} reps`}
                  </span>
                </div>
              )}

              <div className="routine-card-actions">
                <button
                  type="button"
                  id={`btn-lib-how-${ex.id}`}
                  className={`btn btn-sm ${isMediaOpen ? 'btn-amber' : 'btn-secondary'}`}
                  style={{ flex: 1 }}
                  onClick={() =>
                    setOpenMediaIds((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                  }
                >
                  <BookOpen size={15} />
                  {isMediaOpen ? 'Hide Picture' : 'How it works'}
                </button>

                <button
                  type="button"
                  id={`btn-lib-rule-${ex.id}`}
                  className={`btn btn-sm ${isRuleOpen ? 'btn-amber' : 'btn-ghost'}`}
                  onClick={() =>
                    setOpenRuleIds((prev) => ({ ...prev, [ex.id]: !prev[ex.id] }))
                  }
                >
                  <SlidersHorizontal size={15} />
                  Progression
                </button>
              </div>

              {isMediaOpen && (
                <ExerciseMediaDrawer exercise={ex} onAttachMedia={onAttachMedia} />
              )}

              {isRuleOpen && (
                <ProgressionRuleEditor
                  exercise={ex}
                  onAdjustRule={(patch) => void adjustRule(ex, patch)}
                />
              )}
            </article>
          )
        })}
      </div>

      {filtered.length > visibleCount && (
        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            id="btn-load-more-exercises"
            className="btn btn-secondary"
            onClick={() => setVisibleCount((c) => c + 40)}
          >
            Load More (+{Math.min(40, filtered.length - visibleCount)} of{' '}
            {filtered.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {showCreateModal && (
        <CreateExerciseModal
          onSave={onCreateExercise}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showCatalogModal && (
        <TalktoFitCatalogModal
          existingExerciseIds={existingIds}
          onAddExercise={onCreateExercise}
          onClose={() => setShowCatalogModal(false)}
        />
      )}
    </div>
  )
}
