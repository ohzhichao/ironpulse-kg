import { useEffect, useState } from 'react'
import { Minus, Plus, RotateCcw, X } from 'lucide-react'
import { formatDurationClock } from '../core/date'

export interface RestTimerState {
  endAtMs: number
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

function remainingSeconds(endAtMs: number): number {
  return Math.max(0, Math.ceil((endAtMs - Date.now()) / 1000))
}

/**
 * Isolated 1 Hz countdown bar backed by a wall-clock deadline (`endAtMs`)
 * so backgrounded tabs stay accurate and `App.tsx` never re-renders per second.
 */
export function RestTimerBar({
  timer,
  onSub15,
  onAdd30,
  onUndoLastSet,
  onSkip,
}: RestTimerBarProps) {
  const [secondsLeft, setSecondsLeft] = useState(() => remainingSeconds(timer.endAtMs))

  useEffect(() => {
    let buzzed = false
    const sync = () => {
      const next = remainingSeconds(timer.endAtMs)
      setSecondsLeft(next)
      if (next === 0 && !buzzed) {
        buzzed = true
        try {
          navigator.vibrate?.([40, 40, 40])
        } catch {
          // Ignore when unsupported
        }
      }
      return next
    }

    if (sync() === 0) return

    const interval = window.setInterval(() => {
      if (sync() === 0) {
        window.clearInterval(interval)
      }
    }, 1000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [timer.endAtMs])

  return (
    <div className="rest-timer-bar" role="region" aria-label="Rest timer">
      <div className="rest-timer-info">
        <span className="rest-timer-clock" data-testid="rest-timer-clock">
          {secondsLeft > 0 ? formatDurationClock(secondsLeft) : 'Rest Complete!'}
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
