import { CheckCircle2, Droplets, Flame } from 'lucide-react'
import { formatRelativeDate } from '../../../core/date'
import type { ISODateString } from '../../../core/types'
import type { DailyNutritionSummary, NutritionTargets } from '../types'

interface DayWorkoutSummary {
  count: number
  names: string
  volumeKg: number
}

interface DailyFuelCardProps {
  selectedDate: ISODateString
  isSelectedToday: boolean
  dailySummary: DailyNutritionSummary
  targets: NutritionTargets
  dayWorkouts: DayWorkoutSummary
  onGoToTrain: () => void
  onAdjustWater: (deltaMl: number) => void
}

export function DailyFuelCard({
  selectedDate,
  isSelectedToday,
  dailySummary,
  targets,
  dayWorkouts,
  onGoToTrain,
  onAdjustWater,
}: DailyFuelCardProps) {
  return (
    <section className="surface-card" style={{ marginBottom: 16 }}>
      <div className="exercise-card-header" style={{ marginBottom: 12 }}>
        <div>
          <h2 className="exercise-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={18} style={{ color: 'var(--amber)' }} />
            Daily Fuel &amp; Training
          </h2>
          <p className="exercise-card-meta">
            {dayWorkouts.count > 0 ? (
              <span style={{ color: 'var(--emerald)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} />
                {dayWorkouts.names} • {dayWorkouts.volumeKg.toLocaleString()} kg volume
              </span>
            ) : (
              <span>No workout logged on {formatRelativeDate(selectedDate)}</span>
            )}
          </p>
        </div>

        {dayWorkouts.count === 0 && isSelectedToday && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onGoToTrain}>
            Go to Train
          </button>
        )}
      </div>

      {/* Calorie Readout & Bar */}
      <div className="fuel-calorie-box">
        <div className="control-header">
          <span className="control-label">Calories</span>
          <span className="mono" data-testid="nutrition-calories-readout" style={{ fontWeight: 800 }}>
            {dailySummary.totalCalories.toLocaleString()} / {targets.calories.toLocaleString()} kcal •{' '}
            <span
              style={{
                color: dailySummary.remainingCalories >= 0 ? 'var(--emerald)' : 'var(--amber)',
              }}
            >
              {dailySummary.remainingCalories >= 0
                ? `${dailySummary.remainingCalories.toLocaleString()} left`
                : `${Math.abs(dailySummary.remainingCalories).toLocaleString()} over`}
            </span>
          </span>
        </div>
        <div className="macro-progress-track" style={{ height: 10 }}>
          <div
            className="macro-progress-fill"
            style={{
              width: `${dailySummary.caloriePct}%`,
              background:
                dailySummary.remainingCalories >= 0 ? 'var(--emerald)' : 'var(--amber)',
            }}
          />
        </div>
      </div>

      {/* 3 Macro Progress Tiles */}
      <div className="macro-bars-grid" data-testid="nutrition-macro-strip">
        <div className="macro-tile">
          <div className="control-header">
            <span className="control-label">Protein</span>
            <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              {dailySummary.proteinG} / {targets.proteinG} g
            </span>
          </div>
          <div className="macro-progress-track">
            <div
              className="macro-progress-fill"
              style={{ width: `${dailySummary.proteinPct}%`, background: 'var(--emerald)' }}
            />
          </div>
        </div>

        <div className="macro-tile">
          <div className="control-header">
            <span className="control-label">Carbs</span>
            <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              {dailySummary.carbsG} / {targets.carbsG} g
            </span>
          </div>
          <div className="macro-progress-track">
            <div
              className="macro-progress-fill"
              style={{ width: `${dailySummary.carbsPct}%`, background: 'var(--info)' }}
            />
          </div>
        </div>

        <div className="macro-tile">
          <div className="control-header">
            <span className="control-label">Fat</span>
            <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
              {dailySummary.fatG} / {targets.fatG} g
            </span>
          </div>
          <div className="macro-progress-track">
            <div
              className="macro-progress-fill"
              style={{ width: `${dailySummary.fatPct}%`, background: 'var(--amber)' }}
            />
          </div>
        </div>
      </div>

      {/* 1-Tap Hydration Bar */}
      <div className="hydration-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Droplets size={17} style={{ color: 'var(--info)', flexShrink: 0 }} />
          <span className="mono" data-testid="nutrition-water-readout" style={{ fontWeight: 700, fontSize: '0.9rem' }}>
            {dailySummary.waterMl.toLocaleString()} / {targets.waterMl.toLocaleString()} ml (
            {dailySummary.waterPct}%)
          </span>
        </div>

        <div className="hydration-actions">
          <button
            type="button"
            id="btn-water-sub250"
            className="btn btn-secondary btn-sm"
            onClick={() => onAdjustWater(-250)}
          >
            -250 ml
          </button>
          <button
            type="button"
            id="btn-water-add250"
            className="btn btn-secondary btn-sm"
            onClick={() => onAdjustWater(250)}
          >
            +250 ml
          </button>
          <button
            type="button"
            id="btn-water-add500"
            className="btn btn-primary btn-sm"
            onClick={() => onAdjustWater(500)}
          >
            +500 ml
          </button>
        </div>

        <div className="macro-progress-track" style={{ flexBasis: '100%', height: 6 }}>
          <div
            className="macro-progress-fill"
            style={{ width: `${dailySummary.waterPct}%`, background: 'var(--info)' }}
          />
        </div>
      </div>
    </section>
  )
}
