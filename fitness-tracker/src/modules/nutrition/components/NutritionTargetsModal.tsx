import { useState } from 'react'
import { Check, Minus, Plus, X } from 'lucide-react'
import { GOAL_PRESETS } from '../constants'
import type { NutritionTargets } from '../types'

interface NutritionTargetsModalProps {
  initialTargets: NutritionTargets
  onSave: (next: NutritionTargets) => Promise<void>
  onClose: () => void
}

export function NutritionTargetsModal({
  initialTargets,
  onSave,
  onClose,
}: NutritionTargetsModalProps) {
  const [draftTargets, setDraftTargets] = useState<NutritionTargets>(initialTargets)

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Edit nutrition targets"
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Daily Fuel Targets</h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Close targets modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div>
          <div className="control-label" style={{ marginBottom: 6 }}>
            1-Tap Goal Presets
          </div>
          <div className="filter-strip" style={{ marginBottom: 0 }}>
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                id={preset.btnId}
                className={`pill-btn ${
                  draftTargets.calories === preset.targets.calories ? 'is-active' : ''
                }`}
                onClick={() => setDraftTargets(preset.targets)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rule-editor-box">
          <div className="rule-stepper-line">
            <span className="control-label">Calories</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  setDraftTargets((t) => ({ ...t, calories: Math.max(800, t.calories - 100) }))
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{draftTargets.calories}</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() => setDraftTargets((t) => ({ ...t, calories: t.calories + 100 }))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="rule-stepper-line">
            <span className="control-label">Protein (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  setDraftTargets((t) => ({ ...t, proteinG: Math.max(20, t.proteinG - 5) }))
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{draftTargets.proteinG} g</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() => setDraftTargets((t) => ({ ...t, proteinG: t.proteinG + 5 }))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="rule-stepper-line">
            <span className="control-label">Carbs (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  setDraftTargets((t) => ({ ...t, carbsG: Math.max(20, t.carbsG - 10) }))
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{draftTargets.carbsG} g</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() => setDraftTargets((t) => ({ ...t, carbsG: t.carbsG + 10 }))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="rule-stepper-line">
            <span className="control-label">Fat (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  setDraftTargets((t) => ({ ...t, fatG: Math.max(15, t.fatG - 5) }))
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{draftTargets.fatG} g</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() => setDraftTargets((t) => ({ ...t, fatG: t.fatG + 5 }))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          <div className="rule-stepper-line">
            <span className="control-label">Water (ml)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() =>
                  setDraftTargets((t) => ({ ...t, waterMl: Math.max(500, t.waterMl - 250) }))
                }
              >
                <Minus size={14} />
              </button>
              <span className="rule-val">{draftTargets.waterMl} ml</span>
              <button
                type="button"
                className="btn btn-secondary btn-icon-sm"
                onClick={() => setDraftTargets((t) => ({ ...t, waterMl: t.waterMl + 250 }))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          id="btn-save-targets"
          className="btn btn-primary btn-full"
          onClick={() => void onSave(draftTargets)}
        >
          <Check size={17} /> Save Targets
        </button>
      </div>
    </div>
  )
}
