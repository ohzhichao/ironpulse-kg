import { Activity, X } from 'lucide-react'
import type { RoutineTemplate } from '../modules/workouts/types'

interface WorkoutConflictModalProps {
  currentRoutineName?: string | undefined
  pendingRoutine: RoutineTemplate
  onResumeCurrent: () => void
  onConfirmReplace: (routine: RoutineTemplate) => void
  onClose: () => void
}

export function WorkoutConflictModal({
  currentRoutineName,
  pendingRoutine,
  onResumeCurrent,
  onConfirmReplace,
  onClose,
}: WorkoutConflictModalProps) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Active workout conflict"
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Workout Already Active</h3>
          <button type="button" className="btn btn-ghost btn-icon-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="page-subtitle" style={{ margin: 0 }}>
          You already have logged sets in <strong>{currentRoutineName}</strong>. Resume your
          current workout or replace it with <strong>{pendingRoutine.name}</strong>?
        </p>
        <div className="routine-card-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={onResumeCurrent}
          >
            <Activity size={16} /> Resume Current
          </button>
          <button
            type="button"
            className="btn btn-danger"
            style={{ flex: 1 }}
            onClick={() => onConfirmReplace(pendingRoutine)}
          >
            Start {pendingRoutine.name}
          </button>
        </div>
      </div>
    </div>
  )
}
