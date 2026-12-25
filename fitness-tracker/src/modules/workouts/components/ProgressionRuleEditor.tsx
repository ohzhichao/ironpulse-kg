import { Minus, Plus } from 'lucide-react'
import { clampKg } from '../progression'
import type { Exercise, ProgressionRule } from '../types'

interface ProgressionRuleEditorProps {
  exercise: Exercise
  onAdjustRule: (patch: Partial<ProgressionRule>) => void
}

export function ProgressionRuleEditor({ exercise, onAdjustRule }: ProgressionRuleEditorProps) {
  const rule = exercise.defaultProgression

  return (
    <div className="rule-editor-box" data-testid={`rule-editor-${exercise.id}`}>
      <div className="rule-stepper-line">
        <span className="control-label">Target Sets</span>
        <div className="rule-stepper-controls">
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ targetSets: Math.max(1, rule.targetSets - 1) })}
          >
            <Minus size={14} />
          </button>
          <span className="rule-val">{rule.targetSets} sets</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ targetSets: Math.min(8, rule.targetSets + 1) })}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="rule-stepper-line">
        <span className="control-label">Min Reps</span>
        <div className="rule-stepper-controls">
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ minReps: Math.max(3, rule.minReps - 1) })}
          >
            <Minus size={14} />
          </button>
          <span className="rule-val">{rule.minReps} reps</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ minReps: Math.min(25, rule.minReps + 1) })}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="rule-stepper-line">
        <span className="control-label">Max Reps</span>
        <div className="rule-stepper-controls">
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ maxReps: Math.max(rule.minReps, rule.maxReps - 1) })}
          >
            <Minus size={14} />
          </button>
          <span className="rule-val">{rule.maxReps} reps</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ maxReps: Math.min(35, rule.maxReps + 1) })}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {exercise.category === 'weighted' && (
        <>
          <div className="rule-stepper-line">
            <span className="control-label">Default Start (kg)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  onAdjustRule({
                    defaultStartKg: Math.max(0, clampKg(rule.defaultStartKg - 2.5)),
                  })
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{rule.defaultStartKg} kg</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  onAdjustRule({
                    defaultStartKg: clampKg(rule.defaultStartKg + 2.5),
                  })
                }
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="rule-stepper-line">
          <span className="control-label">Weight Step (kg)</span>
          <div className="rule-stepper-controls">
            <button
              type="button"
              className="btn btn-secondary btn-icon-sm"
              onClick={() =>
                onAdjustRule({
                  weightIncrementKg: Math.max(0.5, clampKg(rule.weightIncrementKg - 0.5)),
                })
              }
            >
              <Minus size={14} />
            </button>
            <span className="rule-val">+{rule.weightIncrementKg} kg</span>
            <button
              type="button"
              className="btn btn-secondary btn-icon-sm"
              onClick={() =>
                onAdjustRule({
                  weightIncrementKg: Math.min(10, clampKg(rule.weightIncrementKg + 0.5)),
                })
              }
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
        </>
      )}

      <div className="rule-stepper-line">
        <span className="control-label">Rest Timer</span>
        <div className="rule-stepper-controls">
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ restSeconds: Math.max(30, rule.restSeconds - 15) })}
          >
            <Minus size={14} />
          </button>
          <span className="rule-val">{rule.restSeconds}s</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon-sm"
            onClick={() => onAdjustRule({ restSeconds: Math.min(300, rule.restSeconds + 15) })}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
