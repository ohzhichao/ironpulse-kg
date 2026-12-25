import { useMemo, useState } from 'react'
import { Calendar, ChevronLeft, ChevronRight, Download, SlidersHorizontal } from 'lucide-react'
import { formatRelativeDate, toISODate } from '../../core/date'
import type { ISODateString } from '../../core/types'
import type { WorkoutSession, WorkoutSet } from '../workouts/types'
import { CustomMacroModal } from './components/CustomMacroModal'
import { DailyFuelCard } from './components/DailyFuelCard'
import { LoggedMealsList } from './components/LoggedMealsList'
import { NutritionTargetsModal } from './components/NutritionTargetsModal'
import { QuickAddFoodDeck } from './components/QuickAddFoodDeck'
import {
  SevenDayConsistencyCard,
  type SevenDayOverviewItem,
} from './components/SevenDayConsistencyCard'
import { inferDefaultMealSlot } from './constants'
import {
  adjustEntryServings,
  adjustWaterMl,
  copyMealsFromDate,
  deleteNutritionEntry,
  logCustomMacroEntry,
  logFoodPreset,
  toggleFavoritePreset,
  updateNutritionTargets,
  type NutritionStoreState,
} from './hooks'
import { shiftISODate, summarizeDailyNutrition } from './nutritionMath'
import type { FoodCategory, FoodPreset, MealSlot, NutritionTargets } from './types'

interface NutritionModuleViewProps {
  nutrition: NutritionStoreState
  sessions: WorkoutSession[]
  setsBySessionId: Map<string, WorkoutSet[]>
  onGoToTrain: () => void
  onExportNutritionCsv: () => Promise<void>
  onNotify: (msg: string) => void
}

export function NutritionModuleView({
  nutrition,
  sessions,
  setsBySessionId,
  onGoToTrain,
  onExportNutritionCsv,
  onNotify,
}: NutritionModuleViewProps) {
  const [today] = useState<ISODateString>(() => toISODate(Date.now()))
  const [selectedDate, setSelectedDate] = useState<ISODateString>(today)
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>(() => inferDefaultMealSlot())
  const [portionMultiplier, setPortionMultiplier] = useState<number>(1)
  const [foodFilter, setFoodFilter] = useState<'favorites' | 'all' | FoodCategory>('favorites')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [showTargetsModal, setShowTargetsModal] = useState(false)

  const selectedEntries = useMemo(
    () => nutrition.entriesByDate[selectedDate] ?? [],
    [nutrition.entriesByDate, selectedDate],
  )
  const selectedWaterMl = nutrition.hydrationByDate[selectedDate] ?? 0
  const dailySummary = useMemo(
    () => summarizeDailyNutrition(selectedEntries, nutrition.targets, selectedWaterMl),
    [selectedEntries, nutrition.targets, selectedWaterMl],
  )

  const yesterdayDate = useMemo(() => shiftISODate(selectedDate, -1), [selectedDate])
  const yesterdayEntries = nutrition.entriesByDate[yesterdayDate] ?? []

  const dayWorkouts = useMemo(() => {
    const matching = sessions.filter((s) => Boolean(s.completedAt) && s.date === selectedDate)
    let volumeKg = 0
    for (const s of matching) {
      for (const set of setsBySessionId.get(s.id) ?? []) {
        if (set.completed) volumeKg += set.weightKg * set.reps
      }
    }
    return {
      count: matching.length,
      names: matching.map((s) => s.routineName).join(', '),
      volumeKg: Math.round(volumeKg),
    }
  }, [sessions, setsBySessionId, selectedDate])

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return nutrition.presets.filter((p) => {
      if (q) return p.name.toLowerCase().includes(q)
      if (foodFilter === 'favorites') return Boolean(p.isFavorite)
      if (foodFilter === 'all') return true
      return p.category === foodFilter
    })
  }, [nutrition.presets, foodFilter, searchQuery])

  const sevenDayOverview = useMemo(() => {
    const days: SevenDayOverviewItem[] = []
    const workoutDays = new Set(sessions.filter((s) => Boolean(s.completedAt)).map((s) => s.date))

    for (let offset = -6; offset <= 0; offset += 1) {
      const d = shiftISODate(selectedDate, offset)
      const dayEntries = nutrition.entriesByDate[d] ?? []
      const calories = Math.round(dayEntries.reduce((sum, e) => sum + e.calories, 0))
      days.push({
        date: d,
        label: d === today ? 'Today' : d.slice(5),
        calories,
        hasWorkout: workoutDays.has(d),
      })
    }
    return days
  }, [selectedDate, today, nutrition.entriesByDate, sessions])

  const handleLogPreset = async (preset: FoodPreset) => {
    const logged = await logFoodPreset(selectedDate, selectedSlot, preset, portionMultiplier)
    onNotify(`Logged ${logged.name} (${logged.calories} kcal • ${logged.proteinG}g P)`)
  }

  const handleSaveCustomEntry = async (
    payload: {
      name: string
      calories: number
      proteinG: number
      carbsG: number
      fatG: number
    },
    saveFavorite: boolean,
  ) => {
    const entry = await logCustomMacroEntry(
      {
        date: selectedDate,
        mealSlot: selectedSlot,
        ...payload,
      },
      saveFavorite,
    )
    setShowCustomModal(false)
    onNotify(`Logged ${entry.name} (${entry.calories} kcal)`)
  }

  const handleCopyYesterday = async () => {
    const count = await copyMealsFromDate(yesterdayDate, selectedDate)
    if (count > 0) {
      onNotify(`Copied ${count} meal entries from ${formatRelativeDate(yesterdayDate)}`)
    }
  }

  const handleSaveTargets = async (next: NutritionTargets) => {
    await updateNutritionTargets(next)
    setShowTargetsModal(false)
    onNotify(`Updated daily target to ${next.calories} kcal`)
  }

  const isSelectedToday = selectedDate === today

  return (
    <div>
      {/* Header */}
      <div className="page-hero">
        <div>
          <h1 className="page-title">Food &amp; Nutrition</h1>
          <p className="page-subtitle">
            Button-first calories, protein, carbs, fats &amp; hydration synced to your daily spine.
          </p>
        </div>

        <div className="routine-card-actions">
          <button
            type="button"
            id="btn-edit-nutrition-targets"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowTargetsModal(true)}
          >
            <SlidersHorizontal size={15} /> Targets
          </button>
          <button
            type="button"
            id="btn-export-nutrition-csv"
            className="btn btn-ghost btn-sm"
            onClick={() => void onExportNutritionCsv()}
          >
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {/* Date Switcher */}
      <div className="date-nav-bar" role="group" aria-label="Select nutrition date">
        <button
          type="button"
          id="btn-food-prev-day"
          className="btn btn-secondary btn-icon-sm"
          aria-label="Previous day"
          onClick={() => setSelectedDate((d) => shiftISODate(d, -1))}
        >
          <ChevronLeft size={18} />
        </button>

        <div className="date-nav-center">
          <Calendar size={15} style={{ color: 'var(--emerald)' }} />
          <span className="mono" data-testid="nutrition-selected-date">
            {formatRelativeDate(selectedDate)} • {selectedDate}
          </span>
          {!isSelectedToday && (
            <button
              type="button"
              id="btn-food-today"
              className="pill-btn is-active"
              style={{ minHeight: 28, padding: '2px 10px', fontSize: '0.74rem' }}
              onClick={() => setSelectedDate(today)}
            >
              Today
            </button>
          )}
        </div>

        <button
          type="button"
          id="btn-food-next-day"
          className="btn btn-secondary btn-icon-sm"
          aria-label="Next day"
          disabled={isSelectedToday}
          onClick={() => setSelectedDate((d) => shiftISODate(d, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <DailyFuelCard
        selectedDate={selectedDate}
        isSelectedToday={isSelectedToday}
        dailySummary={dailySummary}
        targets={nutrition.targets}
        dayWorkouts={dayWorkouts}
        onGoToTrain={onGoToTrain}
        onAdjustWater={(delta) => void adjustWaterMl(selectedDate, delta)}
      />

      <QuickAddFoodDeck
        selectedSlot={selectedSlot}
        portionMultiplier={portionMultiplier}
        searchQuery={searchQuery}
        foodFilter={foodFilter}
        filteredPresets={filteredPresets}
        onSelectSlot={setSelectedSlot}
        onSelectPortion={setPortionMultiplier}
        onChangeSearch={setSearchQuery}
        onSelectFilter={setFoodFilter}
        onOpenCustomModal={() => setShowCustomModal(true)}
        onToggleFavorite={(id) => void toggleFavoritePreset(id)}
        onLogPreset={(preset) => void handleLogPreset(preset)}
      />

      <LoggedMealsList
        selectedDate={selectedDate}
        selectedEntriesCount={selectedEntries.length}
        yesterdayEntriesCount={yesterdayEntries.length}
        byMealSlot={dailySummary.byMealSlot}
        onCopyYesterday={() => void handleCopyYesterday()}
        onAdjustServings={(id, delta) => void adjustEntryServings(id, delta)}
        onDeleteEntry={(id) => void deleteNutritionEntry(id)}
      />

      <SevenDayConsistencyCard
        days={sevenDayOverview}
        selectedDate={selectedDate}
        calorieTarget={nutrition.targets.calories}
        onSelectDate={setSelectedDate}
      />

      {showCustomModal && (
        <CustomMacroModal
          onSave={handleSaveCustomEntry}
          onClose={() => setShowCustomModal(false)}
        />
      )}

      {showTargetsModal && (
        <NutritionTargetsModal
          initialTargets={nutrition.targets}
          onSave={handleSaveTargets}
          onClose={() => setShowTargetsModal(false)}
        />
      )}
    </div>
  )
}
