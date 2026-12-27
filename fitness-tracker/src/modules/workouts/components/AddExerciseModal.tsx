import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { MUSCLE_FILTERS } from '../constants'
import { useTalktoFitCatalog } from '../talktofitCatalog'
import type { Exercise, MuscleGroup, ProgressionSuggestion } from '../types'

interface AddExerciseModalProps {
  exercises: Exercise[]
  suggestions: Record<string, ProgressionSuggestion>
  onSelectExercise: (exercise: Exercise) => void
  onClose: () => void
}

export function AddExerciseModal({
  exercises,
  suggestions,
  onSelectExercise,
  onClose,
}: AddExerciseModalProps) {
  const [sourceMode, setSourceMode] = useState<'library' | 'catalog'>('library')
  const [pickerMuscle, setPickerMuscle] = useState<'all' | MuscleGroup>('all')
  const [pickerQuery, setPickerQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(60)
  const { catalog } = useTalktoFitCatalog(sourceMode === 'catalog')

  const existingIds = useMemo(() => new Set(exercises.map((e) => e.id)), [exercises])
  const sourceList = sourceMode === 'library' ? exercises : catalog

  const filteredPickerExercises = useMemo(() => {
    const query = pickerQuery.trim().toLowerCase()
    return sourceList.filter((ex) => {
      if (pickerMuscle !== 'all' && ex.primaryMuscle !== pickerMuscle) return false
      if (query && !ex.name.toLowerCase().includes(query)) return false
      return true
    })
  }, [sourceList, pickerMuscle, pickerQuery])

  const visiblePickerExercises = filteredPickerExercises.slice(0, visibleCount)

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add exercise">
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Add Exercise ({filteredPickerExercises.length})</h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Close add exercise picker"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="filter-strip" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`pill-btn ${sourceMode === 'library' ? 'is-active' : ''}`}
            onClick={() => {
              setSourceMode('library')
              setVisibleCount(60)
            }}
          >
            My Library ({exercises.length})
          </button>
          <button
            type="button"
            className={`pill-btn ${sourceMode === 'catalog' ? 'is-active' : ''}`}
            onClick={() => {
              setSourceMode('catalog')
              setVisibleCount(60)
            }}
          >
            680 3D Catalog
          </button>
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
            placeholder={
              sourceMode === 'library'
                ? 'Search your library...'
                : 'Search all 680 3D exercises...'
            }
            value={pickerQuery}
            onChange={(e) => {
              setPickerQuery(e.target.value)
              setVisibleCount(60)
            }}
          />
        </div>

        <div className="filter-strip" style={{ marginBottom: 0 }}>
          {MUSCLE_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`pill-btn ${pickerMuscle === filter.value ? 'is-active' : ''}`}
              onClick={() => {
                setPickerMuscle(filter.value)
                setVisibleCount(60)
              }}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="picker-list">
          {visiblePickerExercises.map((ex) => {
            const suggestion = suggestions[ex.id]
            const inLibrary = existingIds.has(ex.id)
            return (
              <button
                key={ex.id}
                type="button"
                className="picker-row-btn"
                onClick={() => onSelectExercise(ex)}
              >
                <div className="picker-row-main">
                  <span
                    className="picker-row-name"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                  >
                    {ex.name}
                    {ex.talktofit && <span className="ttf-3d-badge">3D</span>}
                  </span>
                  <span className="picker-row-sub">
                    {ex.primaryMuscle} • {ex.equipment}
                    {sourceMode === 'catalog' && !inLibrary ? ' • Adds to app' : ''}
                  </span>
                </div>
                <span className="routine-exercise-hint">
                  {sourceMode === 'catalog' && !inLibrary
                    ? '+ Add & Start'
                    : suggestion
                      ? suggestion.headline
                      : `${ex.defaultProgression.defaultStartKg} kg`}
                </span>
              </button>
            )
          })}
          {filteredPickerExercises.length > visibleCount && (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-full"
              onClick={() => setVisibleCount((c) => c + 60)}
            >
              Show More (+{Math.min(60, filteredPickerExercises.length - visibleCount)} remaining)
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
