import { Copy, Minus, Plus, Trash2 } from 'lucide-react'
import { formatRelativeDate } from '../../../core/date'
import type { ISODateString } from '../../../core/types'
import { MEAL_SLOTS } from '../constants'
import { roundMacro } from '../nutritionMath'
import type { MealSlot, NutritionEntry } from '../types'

interface LoggedMealsListProps {
  selectedDate: ISODateString
  selectedEntriesCount: number
  yesterdayEntriesCount: number
  byMealSlot: Record<MealSlot, NutritionEntry[]>
  onCopyYesterday: () => void
  onAdjustServings: (entryId: string, deltaServings: number) => void
  onDeleteEntry: (entryId: string) => void
}

export function LoggedMealsList({
  selectedDate,
  selectedEntriesCount,
  yesterdayEntriesCount,
  byMealSlot,
  onCopyYesterday,
  onAdjustServings,
  onDeleteEntry,
}: LoggedMealsListProps) {
  return (
    <>
      <div className="section-heading-row">
        <h2 className="section-heading">Logged Meals ({selectedEntriesCount})</h2>
        {selectedEntriesCount === 0 && yesterdayEntriesCount > 0 && (
          <button
            type="button"
            id="btn-copy-yesterday"
            className="btn btn-secondary btn-sm"
            onClick={onCopyYesterday}
          >
            <Copy size={14} /> Copy Yesterday&apos;s Meals ({yesterdayEntriesCount})
          </button>
        )}
      </div>

      <div className="history-list" data-testid="nutrition-logged-list" style={{ marginBottom: 18 }}>
        {selectedEntriesCount === 0 ? (
          <div className="surface-card">
            <p className="page-subtitle" style={{ margin: 0 }}>
              No meals logged for {formatRelativeDate(selectedDate)} yet. Tap any food card above
              or copy yesterday&apos;s meals in 1 tap.
            </p>
          </div>
        ) : (
          MEAL_SLOTS.map((slot) => {
            const slotEntries = byMealSlot[slot.value]
            if (slotEntries.length === 0) return null
            const slotKcal = Math.round(slotEntries.reduce((s, e) => s + e.calories, 0))
            const slotProtein = roundMacro(slotEntries.reduce((s, e) => s + e.proteinG, 0))

            return (
              <article key={slot.value} className="meal-group-card">
                <div className="exercise-card-header" style={{ marginBottom: 8 }}>
                  <h3 className="routine-name">{slot.label}</h3>
                  <span className="stat-chip">
                    {slotKcal} kcal • {slotProtein}g P
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {slotEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="meal-entry-row"
                      data-testid={`meal-entry-${entry.id}`}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="history-ex-name">
                          {entry.name}{' '}
                          <span className="mono" style={{ color: 'var(--amber)', fontSize: '0.8rem' }}>
                            ({entry.servings}×)
                          </span>
                        </div>
                        <div className="history-ex-sets">
                          {entry.calories} kcal • {entry.proteinG}g P • {entry.carbsG}g C •{' '}
                          {entry.fatG}g F
                        </div>
                      </div>

                      <div className="rule-stepper-controls">
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon-sm"
                          aria-label={`Decrease portion of ${entry.name}`}
                          onClick={() => onAdjustServings(entry.id, -0.5)}
                        >
                          <Minus size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-icon-sm"
                          aria-label={`Increase portion of ${entry.name}`}
                          onClick={() => onAdjustServings(entry.id, 0.5)}
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon-sm"
                          aria-label={`Remove ${entry.name}`}
                          onClick={() => onDeleteEntry(entry.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            )
          })
        )}
      </div>
    </>
  )
}
