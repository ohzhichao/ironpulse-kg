import type { ISODateString } from '../../core/types'

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export type FoodCategory = 'protein' | 'meals' | 'carbs' | 'fats_snacks'

export interface FoodPreset {
  id: string
  name: string
  portionLabel: string
  category: FoodCategory
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  isFavorite?: boolean
  isCustom?: boolean
}

export interface NutritionEntry {
  id: string
  date: ISODateString
  mealSlot: MealSlot
  presetId?: string
  name: string
  portionLabel: string
  servings: number
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  createdAt: number
  isSample?: boolean
}

export interface NutritionTargets {
  id: 'targets'
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
}

export interface HydrationLog {
  date: ISODateString
  waterMl: number
}

export interface DailyNutritionSummary {
  totalCalories: number
  remainingCalories: number
  caloriePct: number
  proteinG: number
  proteinPct: number
  carbsG: number
  carbsPct: number
  fatG: number
  fatPct: number
  waterMl: number
  waterPct: number
  byMealSlot: Record<MealSlot, NutritionEntry[]>
}
