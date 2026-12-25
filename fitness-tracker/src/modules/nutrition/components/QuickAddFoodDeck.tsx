import { Plus, Search, Star, Utensils } from 'lucide-react'
import { FOOD_FILTERS, MEAL_SLOTS, PORTION_MULTIPLIERS } from '../constants'
import { scalePresetMacros } from '../nutritionMath'
import type { FoodCategory, FoodPreset, MealSlot } from '../types'

interface QuickAddFoodDeckProps {
  selectedSlot: MealSlot
  portionMultiplier: number
  searchQuery: string
  foodFilter: 'favorites' | 'all' | FoodCategory
  filteredPresets: FoodPreset[]
  onSelectSlot: (slot: MealSlot) => void
  onSelectPortion: (multiplier: number) => void
  onChangeSearch: (query: string) => void
  onSelectFilter: (filter: 'favorites' | 'all' | FoodCategory) => void
  onOpenCustomModal: () => void
  onToggleFavorite: (presetId: string) => void
  onLogPreset: (preset: FoodPreset) => void
}

export function QuickAddFoodDeck({
  selectedSlot,
  portionMultiplier,
  searchQuery,
  foodFilter,
  filteredPresets,
  onSelectSlot,
  onSelectPortion,
  onChangeSearch,
  onSelectFilter,
  onOpenCustomModal,
  onToggleFavorite,
  onLogPreset,
}: QuickAddFoodDeckProps) {
  return (
    <section className="surface-card" style={{ marginBottom: 16 }}>
      <div className="exercise-card-header" style={{ marginBottom: 10 }}>
        <div>
          <h2 className="exercise-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Utensils size={18} style={{ color: 'var(--emerald)' }} />
            Quick-Add Meal or Staple
          </h2>
          <p className="exercise-card-meta">
            Pick meal slot &amp; portion, then tap + Log — zero typing required
          </p>
        </div>

        <button
          type="button"
          id="btn-open-macro-stepper"
          className="btn btn-amber btn-sm"
          onClick={onOpenCustomModal}
        >
          <Plus size={15} /> Custom Macros
        </button>
      </div>

      {/* Meal Slot & Portion Multipliers */}
      <div className="quick-deck-controls">
        <div>
          <span className="control-label" style={{ display: 'block', marginBottom: 6 }}>
            1. Meal Slot
          </span>
          <div className="filter-strip" style={{ marginBottom: 0 }}>
            {MEAL_SLOTS.map((slot) => (
              <button
                key={slot.value}
                type="button"
                id={`btn-slot-${slot.value}`}
                className={`pill-btn ${selectedSlot === slot.value ? 'is-active' : ''}`}
                onClick={() => onSelectSlot(slot.value)}
              >
                {slot.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="control-label" style={{ display: 'block', marginBottom: 6 }}>
            2. Portion Size
          </span>
          <div className="filter-strip" style={{ marginBottom: 0 }}>
            {PORTION_MULTIPLIERS.map((mult) => (
              <button
                key={mult}
                type="button"
                id={`btn-portion-${mult}`}
                className={`pill-btn mono ${portionMultiplier === mult ? 'is-active' : ''}`}
                onClick={() => onSelectPortion(mult)}
              >
                {mult}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Search + Category Pills */}
      <div style={{ position: 'relative', margin: '12px 0 10px' }}>
        <Search
          size={16}
          style={{
            position: 'absolute',
            left: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--text-muted)',
          }}
        />
        <input
          type="text"
          id="input-search-foods"
          className="text-input"
          style={{ paddingLeft: 36 }}
          placeholder="Search saved meals or foods (optional)..."
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
        />
      </div>

      <div className="filter-strip" style={{ marginBottom: 12 }}>
        {FOOD_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            id={`filter-food-${f.value}`}
            className={`pill-btn ${foodFilter === f.value ? 'is-active' : ''}`}
            onClick={() => onSelectFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* 1-Tap Food Presets Grid */}
      <div className="food-presets-grid">
        {filteredPresets.map((preset) => {
          const scaled = scalePresetMacros(preset, portionMultiplier)
          return (
            <div
              key={preset.id}
              className="food-preset-card"
              data-testid={`food-preset-${preset.id}`}
            >
              <div className="exercise-card-header">
                <div>
                  <div className="picker-row-name">{preset.name}</div>
                  <div className="picker-row-sub">
                    {preset.portionLabel}
                    {portionMultiplier !== 1 ? ` × ${portionMultiplier}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon-sm"
                  aria-label={`Toggle favorite ${preset.name}`}
                  onClick={() => onToggleFavorite(preset.id)}
                >
                  <Star
                    size={16}
                    fill={preset.isFavorite ? 'var(--amber)' : 'none'}
                    style={{ color: preset.isFavorite ? 'var(--amber)' : 'var(--text-muted)' }}
                  />
                </button>
              </div>

              <div className="food-preset-macros mono">
                <span style={{ color: 'var(--text-primary)', fontWeight: 800 }}>
                  {scaled.calories} kcal
                </span>
                <span>
                  {scaled.proteinG}P • {scaled.carbsG}C • {scaled.fatG}F
                </span>
              </div>

              <button
                type="button"
                id={`btn-log-food-${preset.id}`}
                className="btn btn-primary btn-sm btn-full"
                onClick={() => onLogPreset(preset)}
              >
                <Plus size={15} /> Log to{' '}
                {MEAL_SLOTS.find((s) => s.value === selectedSlot)?.label}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
