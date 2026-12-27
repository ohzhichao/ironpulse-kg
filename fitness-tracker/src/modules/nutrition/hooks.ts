import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../core/db'
import type { ISODateString } from '../../core/types'
import { clampServings, roundMacro, scalePresetMacros } from './nutritionMath'
import { STARTER_NUTRITION_TARGETS } from './seedNutrition'
import type {
  FoodPreset,
  HydrationLog,
  MealSlot,
  NutritionEntry,
  NutritionTargets,
} from './types'

export interface NutritionStoreState {
  loading: boolean
  presets: FoodPreset[]
  entries: NutritionEntry[]
  targets: NutritionTargets
  hydrationByDate: Record<string, number>
  entriesByDate: Record<string, NutritionEntry[]>
}

export function useNutritionStore(): NutritionStoreState {
  const presets = useLiveQuery(() => db.foodPresets.orderBy('name').toArray(), [])
  const entries = useLiveQuery(() => db.nutritionEntries.orderBy('createdAt').toArray(), [])
  const targetsRecord = useLiveQuery(() => db.nutritionTargets.get('targets'), [])
  const hydrationRows = useLiveQuery(() => db.hydration.toArray(), [])

  const loading =
    presets === undefined || entries === undefined || hydrationRows === undefined

  const hydrationByDate = useMemo(() => {
    const map: Record<string, number> = {}
    for (const row of hydrationRows ?? []) {
      map[row.date] = row.waterMl
    }
    return map
  }, [hydrationRows])

  const entriesByDate = useMemo(() => {
    const map: Record<string, NutritionEntry[]> = {}
    for (const entry of entries ?? []) {
      const existing = map[entry.date]
      if (!existing) {
        map[entry.date] = [entry]
      } else {
        existing.push(entry)
      }
    }
    return map
  }, [entries])

  return {
    loading,
    presets: presets ?? [],
    entries: entries ?? [],
    targets: targetsRecord ?? STARTER_NUTRITION_TARGETS,
    hydrationByDate,
    entriesByDate,
  }
}

export async function logFoodPreset(
  date: ISODateString,
  mealSlot: MealSlot,
  preset: FoodPreset,
  servings: number,
): Promise<NutritionEntry> {
  const scaled = scalePresetMacros(preset, servings)
  const entry: NutritionEntry = {
    id: `food-entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date,
    mealSlot,
    presetId: preset.id,
    name: preset.name,
    portionLabel: preset.portionLabel,
    servings: scaled.servings,
    calories: scaled.calories,
    proteinG: scaled.proteinG,
    carbsG: scaled.carbsG,
    fatG: scaled.fatG,
    createdAt: Date.now(),
  }
  await db.nutritionEntries.put(entry)
  return entry
}

export async function logCustomMacroEntry(
  input: {
    date: ISODateString
    mealSlot: MealSlot
    name: string
    calories: number
    proteinG: number
    carbsG: number
    fatG: number
  },
  saveToFavorites: boolean,
): Promise<NutritionEntry> {
  const cleanName = input.name.trim() || 'Quick Meal'
  const cleanCal = Math.max(0, Math.round(input.calories))
  const cleanP = roundMacro(input.proteinG)
  const cleanC = roundMacro(input.carbsG)
  const cleanF = roundMacro(input.fatG)

  let presetId: string | undefined
  if (saveToFavorites) {
    presetId = `food-custom-${Date.now()}`
    const preset: FoodPreset = {
      id: presetId,
      name: cleanName,
      portionLabel: '1 serving',
      category: 'meals',
      calories: cleanCal,
      proteinG: cleanP,
      carbsG: cleanC,
      fatG: cleanF,
      isFavorite: true,
      isCustom: true,
    }
    await db.foodPresets.put(preset)
  }

  const entry: NutritionEntry = {
    id: `food-entry-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: input.date,
    mealSlot: input.mealSlot,
    ...(presetId ? { presetId } : {}),
    name: cleanName,
    portionLabel: '1 serving',
    servings: 1,
    calories: cleanCal,
    proteinG: cleanP,
    carbsG: cleanC,
    fatG: cleanF,
    createdAt: Date.now(),
  }
  await db.nutritionEntries.put(entry)
  return entry
}

export async function adjustEntryServings(
  entryId: string,
  deltaServings: number,
): Promise<'updated' | 'deleted' | 'missing'> {
  const existing = await db.nutritionEntries.get(entryId)
  if (!existing) return 'missing'

  const nextServingsRaw = existing.servings + deltaServings
  if (nextServingsRaw < 0.25) {
    await db.nutritionEntries.delete(entryId)
    return 'deleted'
  }

  const nextServings = clampServings(nextServingsRaw)
  const ratio = nextServings / Math.max(0.25, existing.servings)
  await db.nutritionEntries.update(entryId, {
    servings: nextServings,
    calories: Math.max(0, Math.round(existing.calories * ratio)),
    proteinG: roundMacro(existing.proteinG * ratio),
    carbsG: roundMacro(existing.carbsG * ratio),
    fatG: roundMacro(existing.fatG * ratio),
  })
  return 'updated'
}

export async function deleteNutritionEntry(entryId: string): Promise<void> {
  await db.nutritionEntries.delete(entryId)
}

export async function copyMealsFromDate(
  fromDate: ISODateString,
  toDate: ISODateString,
): Promise<number> {
  const sourceEntries = await db.nutritionEntries.where('date').equals(fromDate).toArray()
  if (sourceEntries.length === 0) return 0

  const baseTs = Date.now()
  const cloned: NutritionEntry[] = sourceEntries.map((item, idx) => ({
    ...item,
    id: `food-entry-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    date: toDate,
    createdAt: baseTs + idx,
    isSample: false,
  }))
  await db.nutritionEntries.bulkPut(cloned)
  return cloned.length
}

export async function toggleFavoritePreset(presetId: string): Promise<boolean> {
  const preset = await db.foodPresets.get(presetId)
  if (!preset) return false
  const nextFav = !preset.isFavorite
  await db.foodPresets.update(presetId, { isFavorite: nextFav })
  return nextFav
}

export async function updateNutritionTargets(next: NutritionTargets): Promise<void> {
  await db.nutritionTargets.put({
    ...next,
    id: 'targets',
    calories: Math.max(800, Math.round(next.calories)),
    proteinG: Math.max(20, Math.round(next.proteinG)),
    carbsG: Math.max(20, Math.round(next.carbsG)),
    fatG: Math.max(15, Math.round(next.fatG)),
    waterMl: Math.max(500, Math.round(next.waterMl)),
  })
}

export async function adjustWaterMl(date: ISODateString, deltaMl: number): Promise<number> {
  const existing = await db.hydration.get(date)
  const nextMl = Math.max(0, Math.min(8000, Math.round((existing?.waterMl ?? 0) + deltaMl)))
  const record: HydrationLog = { date, waterMl: nextMl }
  await db.hydration.put(record)
  return nextMl
}
