import { useState } from 'react'
import { Award, Check, Dumbbell, X } from 'lucide-react'
import { formatDurationClock } from '../../../core/date'
import type { ExercisePRHighlight } from '../records'

interface FinishWorkoutModalProps {
  routineName: string
  elapsedSec: number
  completedSets: number
  totalSets: number
  volumeKg: number
  lastRoutineVolumeDiff: number | null
  prHighlights: ExercisePRHighlight[]
  onConfirm: (notes?: string) => Promise<void>
  onClose: () => void
}

export function FinishWorkoutModal({
  routineName,
  elapsedSec,
  completedSets,
  totalSets,
  volumeKg,
  lastRoutineVolumeDiff,
  prHighlights,
  onConfirm,
  onClose,
}: FinishWorkoutModalProps) {
  const [finishNotes, setFinishNotes] = useState('')
  const [finishing, setFinishing] = useState(false)

  const handleConfirmFinish = async () => {
    setFinishing(true)
    try {
      await onConfirm(finishNotes.trim() || undefined)
    } finally {
      setFinishing(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Finish workout">
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Save Workout Session</h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Back to workout"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="stats-strip" style={{ marginBottom: 0 }}>
          <div className="stat-card">
            <span className="stat-card-label">Time</span>
            <span className="stat-card-value">{formatDurationClock(elapsedSec)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Sets Done</span>
            <span className="stat-card-value">
              {completedSets}/{totalSets}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">Volume</span>
            <span className="stat-card-value">{volumeKg} kg</span>
          </div>
        </div>

        {lastRoutineVolumeDiff !== null && completedSets > 0 && (
          <div className="last-session-text" style={{ textAlign: 'center' }}>
            {lastRoutineVolumeDiff >= 0 ? '+' : ''}
            {lastRoutineVolumeDiff} kg vs last {routineName}
          </div>
        )}

        {prHighlights.length > 0 && (
          <div className="pr-summary-box" data-testid="finish-pr-list">
            <div
              className="control-label"
              style={{ color: 'var(--amber)', display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <Award size={14} /> New Personal Records
            </div>
            {prHighlights.map((h) => (
              <div key={h.exerciseId} className="pr-summary-item">
                <strong>{h.headline}</strong>
                <span className="mono">{h.detail}</span>
              </div>
            ))}
          </div>
        )}

        {completedSets === 0 && (
          <div className="mistake-callout">
            <Dumbbell size={16} className="cue-icon-warn" />
            <span>
              No sets have been checked off yet. Unchecked sets won&apos;t count toward progression
              suggestions.
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="finish-notes-input"
            className="control-label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Session note (optional)
          </label>
          <input
            id="finish-notes-input"
            type="text"
            className="text-input"
            placeholder="e.g. Bench felt explosive, bump next session"
            value={finishNotes}
            onChange={(e) => setFinishNotes(e.target.value)}
          />
        </div>

        <div className="routine-card-actions">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={onClose}
          >
            Keep Training
          </button>
          <button
            type="button"
            id="btn-confirm-finish"
            className="btn btn-primary"
            style={{ flex: 1.5 }}
            disabled={finishing}
            onClick={() => void handleConfirmFinish()}
          >
            <Check size={17} />
            {finishing ? 'Saving...' : 'Save Workout'}
          </button>
        </div>
      </div>
    </div>
  )
}
