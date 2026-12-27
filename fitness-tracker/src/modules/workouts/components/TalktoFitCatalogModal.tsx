import { useMemo, useState } from 'react'
import { Check, Plus, Search, X } from 'lucide-react'
import { MUSCLE_FILTERS } from '../constants'
import { useTalktoFitCatalog } from '../talktofitCatalog'
import type { Exercise, MuscleGroup } from '../types'

interface TalktoFitCatalogModalProps {
  existingExerciseIds: Set<string>
  onAddExercise: (exercise: Exercise) => Promise<void>
  onClose: () => void
}

export function TalktoFitCatalogModal({
  existingExerciseIds,
  onAddExercise,
  onClose,
}: TalktoFitCatalogModalProps) {
  const { catalog, loading, error } = useTalktoFitCatalog(true)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState<'all' | MuscleGroup>('all')
  const [visibleCount, setVisibleCount] = useState(40)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalog.filter((ex) => {
      if (muscle !== 'all' && ex.primaryMuscle !== muscle) return false
      if (q && !ex.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [catalog, query, muscle])

  const visible = filtered.slice(0, visibleCount)

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Browse 680 3D exercise catalog"
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Browse 680 3D Catalog</h3>
            <p className="exercise-card-meta" style={{ marginTop: 2 }}>
              Exercises and their 3D clips are only added to your app when you tap + Add.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Close 3D catalog browser"
            onClick={onClose}
          >
            <X size={18} />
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
            id="input-search-3d-catalog"
            className="text-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search 680 3D exercises..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setVisibleCount(40)
            }}
          />
        </div>

        <div className="filter-strip" style={{ marginBottom: 0 }}>
          {MUSCLE_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`pill-btn ${muscle === f.value ? 'is-active' : ''}`}
              onClick={() => {
                setMuscle(f.value)
                setVisibleCount(40)
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="exercise-card-meta">
          {loading
            ? 'Loading 680 3D catalog…'
            : error
              ? `Could not load full catalog: ${error}`
              : `Showing ${visible.length} of ${filtered.length} (${catalog.length} total in 3D catalog)`}
        </div>

        <div className="picker-list">
          {visible.map((ex) => {
            const added = existingExerciseIds.has(ex.id)
            const topMuscles = (ex.talktofit?.muscles ?? [])
              .slice(0, 2)
              .map((m) => `${m.name} ${Math.round(m.share * 100)}%`)
              .join(' • ')
            const mistakeCount = ex.talktofit?.mistakes.length ?? 0

            return (
              <div key={ex.id} className="picker-row-btn" style={{ cursor: 'default' }}>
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
                    {topMuscles ? ` • ${topMuscles}` : ''}
                    {mistakeCount > 0 ? ` • ${mistakeCount} mistake guide${mistakeCount > 1 ? 's' : ''}` : ''}
                  </span>
                </div>

                {added ? (
                  <span className="stat-chip stat-chip--emerald" style={{ flexShrink: 0 }}>
                    <Check size={13} /> In My App
                  </span>
                ) : (
                  <button
                    type="button"
                    id={`btn-catalog-add-${ex.id}`}
                    className="btn btn-primary btn-sm"
                    style={{ flexShrink: 0 }}
                    onClick={() => void onAddExercise(ex)}
                  >
                    <Plus size={14} /> Add to App
                  </button>
                )}
              </div>
            )
          })}

          {filtered.length > visibleCount && (
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-full"
              onClick={() => setVisibleCount((c) => c + 40)}
            >
              Show More (+{Math.min(40, filtered.length - visibleCount)} remaining)
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
