import { toISODate } from '../../core/date'
import type { ISODateString } from '../../core/types'
import type {
  DailyNutritionSummary,
  MealSlot,
  NutritionEntry,
  NutritionTargets,
} from './types'

export interface MacroTuple {
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
}

export function roundMacro(val: number): number {
  return Math.max(0, Math.round(val * 10) / 10)
}

export function clampServings(servings: number): number {
  const stepped = Math.round(servings * 4) / 4
  return Math.max(0.25, Math.min(10, stepped))
}

export function scalePresetMacros(
  base: MacroTuple,
  servings: number,
): MacroTuple & { servings: number } {
  const cleanServings = clampServings(servings)
  return {
    servings: cleanServings,
    calories: Math.max(0, Math.round(base.calories * cleanServings)),
    proteinG: roundMacro(base.proteinG * cleanServings),
    carbsG: roundMacro(base.carbsG * cleanServings),
    fatG: roundMacro(base.fatG * cleanServings),
  }
}

export function estimateCaloriesFromMacros(
  proteinG: number,
  carbsG: number,
  fatG: number,
): number {
  const p = Math.max(0, proteinG)
  const c = Math.max(0, carbsG)
  const f = Math.max(0, fatG)
  return Math.round(p * 4 + c * 4 + f * 9)
}

function toPct(actual: number, target: number): number {
  if (target <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((actual / target) * 100)))
}

export function summarizeDailyNutrition(
  entries: NutritionEntry[],
  targets: NutritionTargets,
  waterMl = 0,
): DailyNutritionSummary {
  const byMealSlot: Record<MealSlot, NutritionEntry[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  }

  let totalCalories = 0
  let proteinG = 0
  let carbsG = 0
  let fatG = 0

  const ordered = [...entries].sort((a, b) => a.createdAt - b.createdAt)
  for (const entry of ordered) {
    totalCalories += entry.calories
    proteinG += entry.proteinG
    carbsG += entry.carbsG
    fatG += entry.fatG
    byMealSlot[entry.mealSlot].push(entry)
  }

  const roundedCal = Math.round(totalCalories)
  const roundedP = roundMacro(proteinG)
  const roundedC = roundMacro(carbsG)
  const roundedF = roundMacro(fatG)
  const cleanWater = Math.max(0, Math.round(waterMl))

  return {
    totalCalories: roundedCal,
    remainingCalories: Math.round(targets.calories - roundedCal),
    caloriePct: toPct(roundedCal, targets.calories),
    proteinG: roundedP,
    proteinPct: toPct(roundedP, targets.proteinG),
    carbsG: roundedC,
    carbsPct: toPct(roundedC, targets.carbsG),
    fatG: roundedF,
    fatPct: toPct(roundedF, targets.fatG),
    waterMl: cleanWater,
    waterPct: toPct(cleanWater, targets.waterMl),
    byMealSlot,
  }
}

export function shiftISODate(dateStr: ISODateString, deltaDays: number): ISODateString {
  const [year = 1970, month = 1, day = 1] = dateStr.split('-').map(Number)
  const shifted = new Date(year, month - 1, day + deltaDays)
  return toISODate(shifted.getTime())
}
