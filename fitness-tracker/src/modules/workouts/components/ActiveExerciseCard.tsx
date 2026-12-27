import {
  ArrowUpRight,
  BookOpen,
  Check,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react'
import { QUICK_REP_PRESETS, WEIGHT_QUICK_DELTAS } from '../constants'
import { formatPlateSummary } from '../plateMath'
import type { SetPRBadge } from '../records'
import type { Exercise, ProgressionSuggestion, WorkoutSet } from '../types'
import { ExerciseMediaDrawer } from './ExerciseMediaDrawer'

interface ActiveExerciseCardProps {
  exercise: Exercise
  sets: WorkoutSet[]
  activeSet: WorkoutSet
  suggestion?: ProgressionSuggestion | undefined
  nextVariationName?: string
  prBySetId: Record<string, SetPRBadge>
  isMediaOpen: boolean
  isWeightedBwVisible: boolean
  canRemoveExercise: boolean
  isConfirmingRemove: boolean
  onToggleMedia: () => void
  onEnableWeightedBw: () => void
  onSelectSet: (setId: string) => void
  onAddSet: () => void
  onRemoveSet: (setId: string) => void
  onAdjustWeight: (setId: string, deltaKg: number) => void
  onAdjustReps: (setId: string, nextRepsValue: number) => void
  onToggleCompleteSet: (set: WorkoutSet) => void
  onApplyDeload: (deloadKg: number) => void
  onSwapExercise: (nextExerciseId: string) => void
  onRemoveExercise: () => void
  onAttachMedia: (exerciseId: string, url: string, type: 'image' | 'gif') => Promise<void>
}

export function ActiveExerciseCard({
  exercise,
  sets,
  activeSet,
  suggestion,
  nextVariationName,
  prBySetId,
  isMediaOpen,
  isWeightedBwVisible,
  canRemoveExercise,
  isConfirmingRemove,
  onToggleMedia,
  onEnableWeightedBw,
  onSelectSet,
  onAddSet,
  onRemoveSet,
  onAdjustWeight,
  onAdjustReps,
  onToggleCompleteSet,
  onApplyDeload,
  onSwapExercise,
  onRemoveExercise,
  onAttachMedia,
}: ActiveExerciseCardProps) {
  const allDone = sets.length > 0 && sets.every((s) => s.completed)
  const stepKg =
    exercise.defaultProgression.weightIncrementKg > 0
      ? exercise.defaultProgression.weightIncrementKg
      : 1.25

  const showWeightControls =
    exercise.category === 'weighted' || activeSet.weightKg > 0 || isWeightedBwVisible

  const plateHelper =
    exercise.equipment === 'barbell' && activeSet.weightKg >= 20
      ? formatPlateSummary(activeSet.weightKg, 20)
      : null

  return (
    <article
      data-testid={`active-exercise-${exercise.id}`}
      className={`active-exercise-card ${allDone ? 'is-all-done' : ''}`}
    >
      <div className="exercise-card-header">
        <div>
          <h2 className="exercise-card-title">{exercise.name}</h2>
          <p className="exercise-card-meta">
            {exercise.primaryMuscle} • {exercise.equipment} • Target{' '}
            {exercise.defaultProgression.targetSets}×{exercise.defaultProgression.minReps}–
            {exercise.defaultProgression.maxReps}
          </p>
        </div>

        <div className="exercise-card-tools">
          <button
            type="button"
            id={`btn-how-${exercise.id}`}
            className={`btn btn-sm ${isMediaOpen ? 'btn-amber' : 'btn-secondary'}`}
            onClick={onToggleMedia}
          >
            <BookOpen size={15} />
            {isMediaOpen ? 'Hide Guide' : 'How it works'}
          </button>

          {canRemoveExercise && (
            <button
              type="button"
              className={`btn btn-sm ${isConfirmingRemove ? 'btn-danger' : 'btn-ghost'}`}
              aria-label={`Remove ${exercise.name}`}
              onClick={onRemoveExercise}
            >
              {isConfirmingRemove ? 'Confirm?' : <X size={15} />}
            </button>
          )}
        </div>
      </div>

      {isMediaOpen && <ExerciseMediaDrawer exercise={exercise} onAttachMedia={onAttachMedia} />}

      {suggestion && (
        <div className="progression-banner" data-testid={`progression-${exercise.id}`}>
          <div className="progression-top-row">
            <span className={`progression-badge progression-badge--${suggestion.status}`}>
              <Sparkles size={13} />
              {suggestion.headline}
            </span>

            {suggestion.lastSummary && (
              <span className="last-session-text">Last: {suggestion.lastSummary}</span>
            )}
          </div>

          <p className="progression-explain">{suggestion.explanation}</p>

          {suggestion.status === 'deload_suggested' && suggestion.deloadWeightKg !== undefined && (
            <div>
              <button
                type="button"
                id={`btn-deload-${exercise.id}`}
                className="btn btn-amber btn-sm"
                onClick={() => onApplyDeload(suggestion.deloadWeightKg!)}
              >
                Apply -10% Deload ({suggestion.deloadWeightKg} kg)
              </button>
            </div>
          )}

          {suggestion.status === 'upgrade_variation' &&
            suggestion.nextExerciseId &&
            nextVariationName && (
              <div>
                <button
                  type="button"
                  id={`btn-upgrade-${exercise.id}`}
                  className="btn btn-amber btn-sm"
                  onClick={() => onSwapExercise(suggestion.nextExerciseId!)}
                >
                  <ArrowUpRight size={15} />
                  Switch to {nextVariationName}
                </button>
              </div>
            )}
        </div>
      )}

      {/* Set Selector Pills */}
      <div className="set-pills-row" role="tablist" aria-label={`${exercise.name} sets`}>
        {sets.map((s) => {
          const isSelected = s.id === activeSet.id
          const summary = s.weightKg > 0 ? `${s.weightKg}kg×${s.reps}` : `BW×${s.reps}`
          const isPr = Boolean(prBySetId[s.id])
          return (
            <button
              key={s.id}
              type="button"
              id={`set-pill-${exercise.id}-${s.setNumber}`}
              role="tab"
              aria-selected={isSelected}
              className={`set-pill ${s.completed ? 'is-completed' : ''} ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectSet(s.id)}
            >
              <span>S{s.setNumber}</span>
              {s.completed && <Check size={13} />}
              <span>{summary}</span>
              {isPr && (
                <span className="pr-tag" data-testid={`pr-badge-${s.id}`}>
                  PR
                </span>
              )}
            </button>
          )
        })}

        <button
          type="button"
          id={`btn-add-set-${exercise.id}`}
          className="btn btn-ghost btn-sm"
          onClick={onAddSet}
        >
          <Plus size={14} /> Set
        </button>

        {sets.length > 1 && !activeSet.completed && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={`Remove Set ${activeSet.setNumber}`}
            onClick={() => onRemoveSet(activeSet.id)}
          >
            <Minus size={14} /> S{activeSet.setNumber}
          </button>
        )}
      </div>

      {/* Tactile Button Control Deck */}
      <div className="control-deck">
        {showWeightControls ? (
          <div className="control-group">
            <div className="control-header">
              <span className="control-label">Weight (kg) • Set {activeSet.setNumber}</span>
              {plateHelper && <span className="plate-helper-text">{plateHelper}</span>}
            </div>

            <div className="stepper-row">
              <button
                type="button"
                id={`btn-weight-dec-${exercise.id}`}
                className="btn-stepper"
                aria-label={`Decrease weight by ${stepKg} kg`}
                onClick={() => onAdjustWeight(activeSet.id, -stepKg)}
              >
                <Minus size={18} />
                <span>{stepKg}</span>
              </button>

              <div className="stepper-readout" data-testid={`readout-weight-${exercise.id}`}>
                <span className="stepper-value">{activeSet.weightKg}</span>
                <span className="stepper-unit">kg</span>
              </div>

              <button
                type="button"
                id={`btn-weight-inc-${exercise.id}`}
                className="btn-stepper"
                aria-label={`Increase weight by ${stepKg} kg`}
                onClick={() => onAdjustWeight(activeSet.id, stepKg)}
              >
                <Plus size={18} />
                <span>{stepKg}</span>
              </button>
            </div>

            <div className="quick-row">
              {WEIGHT_QUICK_DELTAS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  id={`btn-weight-quick-${exercise.id}-${delta}`}
                  className="btn-quick"
                  onClick={() => onAdjustWeight(activeSet.id, delta)}
                >
                  {delta > 0 ? `+${delta}` : delta} kg
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="control-header">
            <span className="control-label">Bodyweight Set {activeSet.setNumber}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onEnableWeightedBw}>
              <Plus size={14} /> Add Extra kg
            </button>
          </div>
        )}

        <div className="control-group">
          <div className="control-header">
            <span className="control-label">Reps • Set {activeSet.setNumber}</span>
            <span className="last-session-text">
              Target: {exercise.defaultProgression.minReps}–{exercise.defaultProgression.maxReps}{' '}
              reps
            </span>
          </div>

          <div className="stepper-row">
            <button
              type="button"
              id={`btn-reps-dec-${exercise.id}`}
              className="btn-stepper"
              aria-label="Decrease reps by 1"
              onClick={() => onAdjustReps(activeSet.id, activeSet.reps - 1)}
            >
              <Minus size={18} />
              <span>1</span>
            </button>

            <div className="stepper-readout" data-testid={`readout-reps-${exercise.id}`}>
              <span className="stepper-value">{activeSet.reps}</span>
              <span className="stepper-unit">reps</span>
            </div>

            <button
              type="button"
              id={`btn-reps-inc-${exercise.id}`}
              className="btn-stepper"
              aria-label="Increase reps by 1"
              onClick={() => onAdjustReps(activeSet.id, activeSet.reps + 1)}
            >
              <Plus size={18} />
              <span>1</span>
            </button>
          </div>

          <div className="quick-row quick-row--five">
            {QUICK_REP_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                id={`btn-reps-preset-${exercise.id}-${preset}`}
                className={`btn-quick ${activeSet.reps === preset ? 'is-current' : ''}`}
                onClick={() => onAdjustReps(activeSet.id, preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="deck-submit-row">
          <button
            type="button"
            id={`btn-complete-set-${exercise.id}`}
            className={`btn btn-complete-set ${
              activeSet.completed ? 'btn-secondary' : 'btn-primary'
            }`}
            onClick={() => onToggleCompleteSet(activeSet)}
          >
            <Check size={19} />
            {activeSet.completed
              ? `Completed S${activeSet.setNumber} • Tap to Uncheck`
              : `Log Set ${activeSet.setNumber} • ${
                  activeSet.weightKg > 0 ? `${activeSet.weightKg} kg × ` : ''
                }${activeSet.reps} reps`}
          </button>
        </div>
      </div>
    </article>
  )
}
