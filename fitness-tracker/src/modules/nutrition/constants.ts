import type { FoodCategory, MealSlot, NutritionTargets } from './types'

export const MEAL_SLOTS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
]

export const PORTION_MULTIPLIERS = [0.5, 1, 1.5, 2] as const

export const FOOD_FILTERS: Array<{ value: 'favorites' | 'all' | FoodCategory; label: string }> = [
  { value: 'favorites', label: 'Favorites' },
  { value: 'all', label: 'All' },
  { value: 'protein', label: 'High Protein' },
  { value: 'meals', label: 'Saved Meals' },
  { value: 'carbs', label: 'Carbs & Fruit' },
  { value: 'fats_snacks', label: 'Snacks & Fats' },
]

export const QUICK_CUSTOM_LABELS = [
  'Quick Meal',
  'Protein Snack',
  'Post-Workout',
  'Dining Out',
] as const

export const GOAL_PRESETS: Array<{
  id: string
  btnId: string
  label: string
  targets: NutritionTargets
}> = [
  {
    id: 'cut',
    btnId: 'btn-preset-cut',
    label: 'Cut • 2000 kcal',
    targets: { id: 'targets', calories: 2000, proteinG: 165, carbsG: 190, fatG: 65, waterMl: 2500 },
  },
  {
    id: 'maintain',
    btnId: 'btn-preset-maintain',
    label: 'Maintain • 2400 kcal',
    targets: { id: 'targets', calories: 2400, proteinG: 160, carbsG: 250, fatG: 75, waterMl: 2500 },
  },
  {
    id: 'bulk',
    btnId: 'btn-preset-bulk',
    label: 'Lean Bulk • 2800 kcal',
    targets: { id: 'targets', calories: 2800, proteinG: 170, carbsG: 335, fatG: 85, waterMl: 3000 },
  },
]

export function inferDefaultMealSlot(): MealSlot {
  const hour = new Date().getHours()
  if (hour < 11) return 'breakfast'
  if (hour < 15) return 'lunch'
  if (hour < 20) return 'dinner'
  return 'snack'
}
