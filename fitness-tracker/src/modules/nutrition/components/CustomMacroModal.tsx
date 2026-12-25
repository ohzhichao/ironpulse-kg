import { useState } from 'react'
import { Calculator, Check, Star, X } from 'lucide-react'
import { QUICK_CUSTOM_LABELS } from '../constants'
import { estimateCaloriesFromMacros, roundMacro } from '../nutritionMath'

interface CustomMacroModalProps {
  onSave: (
    payload: {
      name: string
      calories: number
      proteinG: number
      carbsG: number
      fatG: number
    },
    saveFavorite: boolean,
  ) => Promise<void>
  onClose: () => void
}

export function CustomMacroModal({ onSave, onClose }: CustomMacroModalProps) {
  const [customName, setCustomName] = useState('Quick Meal')
  const [customProtein, setCustomProtein] = useState(30)
  const [customCarbs, setCustomCarbs] = useState(40)
  const [customFat, setCustomFat] = useState(12)
  const [customCalories, setCustomCalories] = useState(388)
  const [saveCustomFavorite, setSaveCustomFavorite] = useState(false)

  const handleSave = () => {
    void onSave(
      {
        name: customName,
        calories: customCalories,
        proteinG: customProtein,
        carbsG: customCarbs,
        fatG: customFat,
      },
      saveCustomFavorite,
    )
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Custom macros">
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Log Custom Macros</h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Close custom macros modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div>
          <div className="control-label" style={{ marginBottom: 6 }}>
            Quick Label (or type custom)
          </div>
          <div className="filter-strip" style={{ marginBottom: 8 }}>
            {QUICK_CUSTOM_LABELS.map((lbl) => (
              <button
                key={lbl}
                type="button"
                className={`pill-btn ${customName === lbl ? 'is-active' : ''}`}
                onClick={() => setCustomName(lbl)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <input
            type="text"
            id="input-custom-food-name"
            className="text-input"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Meal description"
          />
        </div>

        <div className="rule-editor-box">
          {/* Protein Stepper */}
          <div className="rule-stepper-line">
            <span className="control-label">Protein (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                id="btn-custom-protein-dec"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomProtein((v) => Math.max(0, roundMacro(v - 5)))}
              >
                -5
              </button>
              <span className="rule-val" data-testid="custom-protein-val">
                {customProtein} g
              </span>
              <button
                type="button"
                id="btn-custom-protein-inc"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomProtein((v) => roundMacro(v + 5))}
              >
                +5
              </button>
              <button
                type="button"
                id="btn-custom-protein-add25"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomProtein((v) => roundMacro(v + 25))}
              >
                +25
              </button>
            </div>
          </div>

          {/* Carbs Stepper */}
          <div className="rule-stepper-line">
            <span className="control-label">Carbs (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                id="btn-custom-carbs-dec"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCarbs((v) => Math.max(0, roundMacro(v - 10)))}
              >
                -10
              </button>
              <span className="rule-val" data-testid="custom-carbs-val">
                {customCarbs} g
              </span>
              <button
                type="button"
                id="btn-custom-carbs-inc"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCarbs((v) => roundMacro(v + 10))}
              >
                +10
              </button>
              <button
                type="button"
                id="btn-custom-carbs-add25"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCarbs((v) => roundMacro(v + 25))}
              >
                +25
              </button>
            </div>
          </div>

          {/* Fat Stepper */}
          <div className="rule-stepper-line">
            <span className="control-label">Fat (g)</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                id="btn-custom-fat-dec"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomFat((v) => Math.max(0, roundMacro(v - 5)))}
              >
                -5
              </button>
              <span className="rule-val" data-testid="custom-fat-val">
                {customFat} g
              </span>
              <button
                type="button"
                id="btn-custom-fat-inc"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomFat((v) => roundMacro(v + 5))}
              >
                +5
              </button>
              <button
                type="button"
                id="btn-custom-fat-add10"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomFat((v) => roundMacro(v + 10))}
              >
                +10
              </button>
            </div>
          </div>

          {/* Calories Stepper + Auto-Calc */}
          <div className="rule-stepper-line">
            <span className="control-label">Calories</span>
            <div className="rule-stepper-controls">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCalories((v) => Math.max(0, v - 50))}
              >
                -50
              </button>
              <span className="rule-val" data-testid="custom-calories-val">
                {customCalories}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCalories((v) => v + 50)}
              >
                +50
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCustomCalories((v) => v + 100)}
              >
                +100
              </button>
            </div>
          </div>

          <button
            type="button"
            id="btn-sync-macro-kcal"
            className="btn btn-amber btn-sm btn-full"
            onClick={() =>
              setCustomCalories(estimateCaloriesFromMacros(customProtein, customCarbs, customFat))
            }
          >
            <Calculator size={15} /> Auto-calc kcal (
            {estimateCaloriesFromMacros(customProtein, customCarbs, customFat)} kcal)
          </button>
        </div>

        <button
          type="button"
          className={`pill-btn ${saveCustomFavorite ? 'is-active' : ''}`}
          onClick={() => setSaveCustomFavorite((v) => !v)}
        >
          <Star size={14} /> Save to Favorites for 1-tap reuse
        </button>

        <button
          type="button"
          id="btn-save-custom-macro"
          className="btn btn-primary btn-full"
          onClick={handleSave}
        >
          <Check size={17} /> Log Entry ({customCalories} kcal)
        </button>
      </div>
    </div>
  )
}
