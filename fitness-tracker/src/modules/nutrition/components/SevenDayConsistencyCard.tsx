import type { ISODateString } from '../../../core/types'

export interface SevenDayOverviewItem {
  date: ISODateString
  label: string
  calories: number
  hasWorkout: boolean
}

interface SevenDayConsistencyCardProps {
  days: SevenDayOverviewItem[]
  selectedDate: ISODateString
  calorieTarget: number
  onSelectDate: (date: ISODateString) => void
}

export function SevenDayConsistencyCard({
  days,
  selectedDate,
  calorieTarget,
  onSelectDate,
}: SevenDayConsistencyCardProps) {
  return (
    <section className="surface-card">
      <div className="exercise-card-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="exercise-card-title">7-Day Fuel &amp; Training Consistency</h2>
          <p className="exercise-card-meta">
            Daily calories vs {calorieTarget.toLocaleString()} kcal target • green dot = workout
            logged
          </p>
        </div>
      </div>

      <div className="seven-day-strip" data-testid="nutrition-7day-strip">
        {days.map((day) => {
          const pct = Math.min(
            100,
            Math.max(10, Math.round((day.calories / Math.max(1, calorieTarget)) * 100)),
          )
          return (
            <button
              key={day.date}
              type="button"
              className={`seven-day-col ${day.date === selectedDate ? 'is-selected' : ''}`}
              onClick={() => onSelectDate(day.date)}
            >
              <span className="chart-bar-top">{day.calories > 0 ? day.calories : '–'}</span>
              <div className="seven-day-track">
                <div
                  className="seven-day-fill"
                  style={{
                    height: day.calories > 0 ? `${pct}%` : '4px',
                    opacity: day.calories > 0 ? 1 : 0.25,
                  }}
                />
              </div>
              <span className="chart-bar-date">{day.label}</span>
              <span
                className={`workout-dot ${day.hasWorkout ? 'is-active' : ''}`}
                title={day.hasWorkout ? 'Workout completed' : 'Rest day'}
              />
            </button>
          )
        })}
      </div>
    </section>
  )
}
