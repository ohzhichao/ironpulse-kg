import { Minus, Plus, RotateCcw, X } from 'lucide-react'
import { formatDurationClock } from '../core/date'

export interface RestTimerState {
  secondsLeft: number
  exerciseName: string
  lastLogged?: {
    exerciseId: string
    setId: string
  }
}

interface RestTimerBarProps {
  timer: RestTimerState
  onSub15: () => void
  onAdd30: () => void
  onUndoLastSet: () => void
  onSkip: () => void
}

export function RestTimerBar({
  timer,
  onSub15,
  onAdd30,
  onUndoLastSet,
  onSkip,
}: RestTimerBarProps) {
  return (
    <div className="rest-timer-bar" role="region" aria-label="Rest timer">
      <div className="rest-timer-info">
        <span className="rest-timer-clock" data-testid="rest-timer-clock">
          {timer.secondsLeft > 0 ? formatDurationClock(timer.secondsLeft) : 'Rest Complete!'}
        </span>
        <span className="rest-timer-label">Rest • {timer.exerciseName}</span>
      </div>

      <div className="rest-timer-controls">
        <button
          type="button"
          id="btn-rest-sub15"
          className="btn btn-secondary btn-sm"
          onClick={onSub15}
        >
          <Minus size={13} /> 15s
        </button>
        <button
          type="button"
          id="btn-rest-add30"
          className="btn btn-secondary btn-sm"
          onClick={onAdd30}
        >
          <Plus size={13} /> 30s
        </button>
        {timer.lastLogged && (
          <button
            type="button"
            id="btn-rest-undo"
            className="btn btn-ghost btn-sm"
            title="Undo last logged set"
            onClick={onUndoLastSet}
          >
            <RotateCcw size={14} /> Undo
          </button>
        )}
        <button
          type="button"
          id="btn-rest-skip"
          className="btn btn-ghost btn-icon-sm"
          aria-label="Skip rest timer"
          onClick={onSkip}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
