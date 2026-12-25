import { describe, expect, it } from 'vitest'
import {
  estimateCaloriesFromMacros,
  scalePresetMacros,
  shiftISODate,
  summarizeDailyNutrition,
} from './nutritionMath'
import type { NutritionEntry, NutritionTargets } from './types'

const targets: NutritionTargets = {
  id: 'targets',
  calories: 2400,
  proteinG: 160,
  carbsG: 250,
  fatG: 75,
  waterMl: 2500,
}

describe('scalePresetMacros', () => {
  const chicken = {
    calories: 248,
    proteinG: 46,
    carbsG: 0,
    fatG: 5.4,
  }

  it('scales calories and macros cleanly across 0.5x, 1x, 1.5x, and 2x servings', () => {
    expect(scalePresetMacros(chicken, 0.5)).toEqual({
      servings: 0.5,
      calories: 124,
      proteinG: 23,
      carbsG: 0,
      fatG: 2.7,
    })
    expect(scalePresetMacros(chicken, 1)).toEqual({
      servings: 1,
      calories: 248,
      proteinG: 46,
      carbsG: 0,
      fatG: 5.4,
    })
    expect(scalePresetMacros(chicken, 1.5)).toEqual({
      servings: 1.5,
      calories: 372,
      proteinG: 69,
      carbsG: 0,
      fatG: 8.1,
    })
    expect(scalePresetMacros(chicken, 2)).toEqual({
      servings: 2,
      calories: 496,
      proteinG: 92,
      carbsG: 0,
      fatG: 10.8,
    })
  })
})

describe('estimateCaloriesFromMacros', () => {
  it('computes 4/4/9 calories accurately', () => {
    expect(estimateCaloriesFromMacros(40, 50, 10)).toBe(450)
    expect(estimateCaloriesFromMacros(0, 0, 0)).toBe(0)
  })
})

describe('summarizeDailyNutrition', () => {
  it('computes totals, remaining calories (under and over), percentages, and meal groupings', () => {
    const entries: NutritionEntry[] = [
      {
        id: 'e1',
        date: '2026-12-11',
        mealSlot: 'breakfast',
        name: 'Protein Oats',
        portionLabel: '350g bowl',
        servings: 1,
        calories: 520,
        proteinG: 36,
        carbsG: 68,
        fatG: 11,
        createdAt: 100,
      },
      {
        id: 'e2',
        date: '2026-12-11',
        mealSlot: 'lunch',
        name: 'Chicken & Rice',
        portionLabel: '400g bowl',
        servings: 1,
        calories: 650,
        proteinG: 50,
        carbsG: 78,
        fatG: 14,
        createdAt: 200,
      },
    ]

    const under = summarizeDailyNutrition(entries, targets, 1000)
    expect(under.totalCalories).toBe(1170)
    expect(under.remainingCalories).toBe(1230)
    expect(under.caloriePct).toBe(49)
    expect(under.proteinG).toBe(86)
    expect(under.proteinPct).toBe(54)
    expect(under.waterMl).toBe(1000)
    expect(under.waterPct).toBe(40)
    expect(under.byMealSlot.breakfast).toHaveLength(1)
    expect(under.byMealSlot.lunch).toHaveLength(1)
    expect(under.byMealSlot.dinner).toHaveLength(0)

    const overEntries: NutritionEntry[] = [
      ...entries,
      {
        id: 'e3',
        date: '2026-12-11',
        mealSlot: 'dinner',
        name: 'Feast',
        portionLabel: '1 meal',
        servings: 1,
        calories: 1500,
        proteinG: 90,
        carbsG: 120,
        fatG: 60,
        createdAt: 300,
      },
    ]

    const over = summarizeDailyNutrition(overEntries, targets, 3000)
    expect(over.totalCalories).toBe(2670)
    expect(over.remainingCalories).toBe(-270)
    expect(over.caloriePct).toBe(100)
    expect(over.waterPct).toBe(100)
  })
})

describe('shiftISODate', () => {
  it('shifts ISO dates across month and year boundaries cleanly', () => {
    expect(shiftISODate('2026-12-01', -1)).toBe('2026-11-30')
    expect(shiftISODate('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftISODate('2026-12-11', -2)).toBe('2026-12-09')
  })
})
