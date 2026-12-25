import { useState } from 'react'
import { Check, Minus, Plus, X } from 'lucide-react'
import {
  DEFAULT_ARCHETYPE_BY_MUSCLE,
  EQUIPMENT_CHOICES,
  INCREMENT_CHOICES,
  MUSCLE_CHOICES,
} from '../constants'
import { clampKg } from '../progression'
import type { EquipmentType, Exercise, ExerciseCategory, MuscleGroup } from '../types'

interface CreateExerciseModalProps {
  onSave: (exercise: Exercise) => Promise<void>
  onClose: () => void
}

export function CreateExerciseModal({ onSave, onClose }: CreateExerciseModalProps) {
  const [newName, setNewName] = useState('')
  const [newMuscle, setNewMuscle] = useState<MuscleGroup>('chest')
  const [newCategory, setNewCategory] = useState<ExerciseCategory>('weighted')
  const [newEquipment, setNewEquipment] = useState<EquipmentType>('dumbbell')
  const [newStartKg, setNewStartKg] = useState(12)
  const [newIncrementKg, setNewIncrementKg] = useState(2)
  const [newCue, setNewCue] = useState('')
  const [newMediaUrl, setNewMediaUrl] = useState('')

  const handleSaveCustomExercise = async () => {
    const cleanName = newName.trim()
    if (!cleanName) return

    const id = `custom-${cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now()}`

    const archetype = DEFAULT_ARCHETYPE_BY_MUSCLE[newMuscle]
    const media: Exercise['media'] = []
    if (newMediaUrl.trim()) {
      const lower = newMediaUrl.trim().toLowerCase()
      media.push({
        type: lower.endsWith('.gif') ? 'gif' : 'image',
        src: newMediaUrl.trim(),
        caption: cleanName,
      })
    }
    media.push({ type: 'svg', src: archetype, caption: cleanName })

    const created: Exercise = {
      id,
      name: cleanName,
      category: newCategory,
      equipment: newCategory === 'bodyweight' ? 'bodyweight' : newEquipment,
      primaryMuscle: newMuscle,
      secondaryMuscles: [],
      cues: [
        newCue.trim() || 'Move through a controlled full range of motion.',
        'Keep core braced and maintain steady tempo.',
      ],
      commonMistake: 'Rushing repetitions with momentum instead of controlled form.',
      media,
      defaultProgression: {
        targetSets: 3,
        minReps: 8,
        maxReps: 12,
        weightIncrementKg: newCategory === 'bodyweight' ? 0 : newIncrementKg,
        defaultStartKg: newCategory === 'bodyweight' ? 0 : newStartKg,
        restSeconds: 90,
      },
      isCustom: true,
    }

    await onSave(created)
    onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Add custom exercise"
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h3 className="modal-title">Create Custom Exercise</h3>
          <button
            type="button"
            className="btn btn-ghost btn-icon-sm"
            aria-label="Close custom exercise modal"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div>
          <label
            htmlFor="custom-ex-name"
            className="control-label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Exercise Name
          </label>
          <input
            id="custom-ex-name"
            type="text"
            className="text-input"
            placeholder="e.g. Bulgarian Split Squat"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </div>

        <div>
          <div className="control-label" style={{ marginBottom: 6 }}>
            Target Muscle
          </div>
          <div className="filter-strip" style={{ marginBottom: 0 }}>
            {MUSCLE_CHOICES.map((m) => (
              <button
                key={m}
                type="button"
                className={`pill-btn ${newMuscle === m ? 'is-active' : ''}`}
                style={{ textTransform: 'capitalize' }}
                onClick={() => setNewMuscle(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="control-label" style={{ marginBottom: 6 }}>
            Type &amp; Equipment
          </div>
          <div className="filter-strip" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={`pill-btn ${newCategory === 'weighted' ? 'is-active' : ''}`}
              onClick={() => setNewCategory('weighted')}
            >
              Weighted (kg)
            </button>
            <button
              type="button"
              className={`pill-btn ${newCategory === 'bodyweight' ? 'is-active' : ''}`}
              onClick={() => setNewCategory('bodyweight')}
            >
              Bodyweight
            </button>
          </div>

          {newCategory === 'weighted' && (
            <div className="filter-strip" style={{ marginBottom: 0 }}>
              {EQUIPMENT_CHOICES.filter((eq) => eq !== 'bodyweight').map((eq) => (
                <button
                  key={eq}
                  type="button"
                  className={`pill-btn ${newEquipment === eq ? 'is-active' : ''}`}
                  style={{ textTransform: 'capitalize' }}
                  onClick={() => setNewEquipment(eq)}
                >
                  {eq}
                </button>
              ))}
            </div>
          )}
        </div>

        {newCategory === 'weighted' && (
          <div className="rule-editor-box">
            <div className="rule-stepper-line">
              <span className="control-label">Default Start (kg)</span>
              <div className="rule-stepper-controls">
                <button
                  type="button"
                  className="btn btn-secondary btn-icon-sm"
                  onClick={() => setNewStartKg((v) => Math.max(0, clampKg(v - 2.5)))}
                >
                  <Minus size={14} />
                </button>
                <span className="rule-val">{newStartKg} kg</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-icon-sm"
                  onClick={() => setNewStartKg((v) => clampKg(v + 2.5))}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div>
              <div className="control-label" style={{ marginBottom: 6 }}>
                Progression Jump (kg)
              </div>
              <div className="quick-row">
                {INCREMENT_CHOICES.map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    className={`btn-quick ${newIncrementKg === inc ? 'is-current' : ''}`}
                    onClick={() => setNewIncrementKg(inc)}
                  >
                    +{inc} kg
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="custom-ex-cue"
            className="control-label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Form Cue (optional)
          </label>
          <input
            id="custom-ex-cue"
            type="text"
            className="text-input"
            placeholder="e.g. Keep front shin vertical and brace core"
            value={newCue}
            onChange={(e) => setNewCue(e.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="custom-ex-media"
            className="control-label"
            style={{ display: 'block', marginBottom: 6 }}
          >
            Picture / GIF URL (optional)
          </label>
          <input
            id="custom-ex-media"
            type="url"
            className="text-input"
            placeholder="https://... (.jpg, .png, .gif)"
            value={newMediaUrl}
            onChange={(e) => setNewMediaUrl(e.target.value)}
          />
        </div>

        <button
          type="button"
          id="btn-save-custom-exercise"
          className="btn btn-primary btn-full"
          disabled={!newName.trim()}
          onClick={() => void handleSaveCustomExercise()}
        >
          <Check size={17} /> Save Exercise
        </button>
      </div>
    </div>
  )
}
