import { GOAL_PRESETS } from '../modules/nutrition/constants'
import {
  STARTER_FOOD_PRESETS,
  STARTER_NUTRITION_TARGETS,
} from '../modules/nutrition/seedNutrition'
import { STANDARD_KG_PLATES, getBarbellPlatesPerSide } from '../modules/workouts/plateMath'
import { calculateProgressionSuggestion } from '../modules/workouts/progression'
import { estimateOneRepMaxKg } from '../modules/workouts/records'
import { STARTER_ROUTINES } from '../modules/workouts/seedData'
import { ENRICHED_STARTER_EXERCISES } from '../modules/workouts/talktofitCatalog'
import type { Exercise, ProgressionRule, RoutineTemplate, WorkoutSet } from '../modules/workouts/types'

/**
 * Exhaustive list of intentional Web PWA <-> Windows Rust divergences.
 * Everything outside this list must pass automated 1:1 parity checks below.
 */
export const INTENTIONAL_PLATFORM_DIFFERENCES = [
  'storage-engine: Browser IndexedDB + Workbox CacheFirst vs atomic local JSON file + portable USB mode',
  '3d-viewer: Interactive Three.js player on Web vs synced metadata/muscle-shares/mistakes on Windows',
  'custom-media-url: Remote URL paste allowed on Web vs local file dialog only on Windows',
  'routine-delete-and-freestyle: Rust deletes any routine & starts empty freestyle with 0 exercises; Web protects starters & preloads 1st exercise',
  'platform-apis: Mobile haptics on Web vs headless CLI flags on Rust binary',
] as const

export interface RustContractsDump {
  unit: string
  preferences: {
    id: string
    unit: string
    defaultBarbellKg: number
    autoStartRestTimer: boolean
  }
  standardKgPlates: number[]
  starters: Exercise[]
  catalog: Exercise[]
  routines: RoutineTemplate[]
  foodPresets: Array<{
    id: string
    name: string
    category: string
    calories: number
    proteinG: number
    carbsG: number
    fatG: number
  }>
  nutritionTargets: {
    calories: number
    proteinG: number
    carbsG: number
    fatG: number
    waterMl: number
  }
  nutritionGoalPresets: Array<{
    label: string
    calories: number
    proteinG: number
    carbsG: number
    fatG: number
    waterMl: number
  }>
  progressionVectors: Record<
    string,
    {
      status: string
      suggestedWeightKg: number
      suggestedReps: number[]
      deloadWeightKg: number | null
      nextExerciseId: string | null
    }
  >
  plateVectors: Array<{ totalKg: number; barKg: number; perSide: number[] | null }>
  epleyVectors: Array<{ weightKg: number; reps: number; est1RmKg: number }>
  workoutsCsvHeader: string
  nutritionCsvHeader: string
}

function rulesEqual(a: ProgressionRule, b: ProgressionRule): boolean {
  return (
    a.targetSets === b.targetSets &&
    a.minReps === b.minReps &&
    a.maxReps === b.maxReps &&
    a.weightIncrementKg === b.weightIncrementKg &&
    a.defaultStartKg === b.defaultStartKg &&
    a.restSeconds === b.restSeconds &&
    (a.nextExerciseId ?? null) === (b.nextExerciseId ?? null)
  )
}

function mkSet(id: string, sessionId: string, exerciseId: string, setNumber: number, weightKg: number, reps: number): WorkoutSet {
  return { id, sessionId, exerciseId, setNumber, weightKg, reps, completed: true }
}

export function verifyCrossRuntimeParity(
  rustDump: RustContractsDump,
  webCatalog: Exercise[],
): { ok: boolean; mismatches: string[] } {
  const mismatches: string[] = []

  if (rustDump.unit !== 'kg') mismatches.push(`unit mismatch: ${rustDump.unit}`)
  if (rustDump.preferences.unit !== 'kg' || rustDump.preferences.defaultBarbellKg !== 20) {
    mismatches.push(`default preferences mismatch: ${JSON.stringify(rustDump.preferences)}`)
  }
  if (JSON.stringify(rustDump.standardKgPlates) !== JSON.stringify([...STANDARD_KG_PLATES])) {
    mismatches.push(`plates mismatch: ${JSON.stringify(rustDump.standardKgPlates)}`)
  }

  // 19 starter exercises
  if (rustDump.starters.length !== ENRICHED_STARTER_EXERCISES.length) {
    mismatches.push(`starter count mismatch: rust=${rustDump.starters.length} web=${ENRICHED_STARTER_EXERCISES.length}`)
  }
  const rustStarterMap = new Map(rustDump.starters.map((e) => [e.id, e]))
  for (const w of ENRICHED_STARTER_EXERCISES) {
    const r = rustStarterMap.get(w.id)
    if (!r) {
      mismatches.push(`missing starter in rust: ${w.id}`)
      continue
    }
    if (
      r.name !== w.name ||
      r.category !== w.category ||
      r.equipment !== w.equipment ||
      r.primaryMuscle !== w.primaryMuscle ||
      (r.talktofit?.id ?? null) !== (w.talktofit?.id ?? null) ||
      !rulesEqual(r.defaultProgression, w.defaultProgression)
    ) {
      mismatches.push(`starter mismatch on ${w.id}`)
    }
  }

  // All 680 catalog exercises
  if (rustDump.catalog.length !== webCatalog.length || webCatalog.length !== 680) {
    mismatches.push(`catalog count mismatch: rust=${rustDump.catalog.length} web=${webCatalog.length}`)
  }
  const rustCatMap = new Map(rustDump.catalog.map((e) => [e.id, e]))
  for (const w of webCatalog) {
    const r = rustCatMap.get(w.id)
    if (!r) {
      mismatches.push(`missing catalog exercise in rust: ${w.id}`)
      continue
    }
    if (
      r.category !== w.category ||
      r.equipment !== w.equipment ||
      r.primaryMuscle !== w.primaryMuscle ||
      !rulesEqual(r.defaultProgression, w.defaultProgression)
    ) {
      mismatches.push(`catalog mismatch on ${w.id}`)
    }
  }

  // 4 starter routines
  if (rustDump.routines.length !== STARTER_ROUTINES.length) {
    mismatches.push(`routine count mismatch: rust=${rustDump.routines.length} web=${STARTER_ROUTINES.length}`)
  }
  for (const w of STARTER_ROUTINES) {
    const r = rustDump.routines.find((rt) => rt.id === w.id)
    if (!r || JSON.stringify(r.exercises) !== JSON.stringify(w.exercises) || r.name !== w.name) {
      mismatches.push(`routine mismatch on ${w.id}`)
    }
  }

  // 16 food presets, targets, goal presets
  if (rustDump.foodPresets.length !== STARTER_FOOD_PRESETS.length) {
    mismatches.push(`foodPreset count mismatch: rust=${rustDump.foodPresets.length} web=${STARTER_FOOD_PRESETS.length}`)
  }
  for (const w of STARTER_FOOD_PRESETS) {
    const r = rustDump.foodPresets.find((fp) => fp.id === w.id)
    if (
      !r ||
      r.name !== w.name ||
      r.category !== w.category ||
      r.calories !== w.calories ||
      r.proteinG !== w.proteinG ||
      r.carbsG !== w.carbsG ||
      r.fatG !== w.fatG
    ) {
      mismatches.push(`foodPreset mismatch on ${w.id}`)
    }
  }
  const wt = STARTER_NUTRITION_TARGETS
  const rt = rustDump.nutritionTargets
  if (
    rt.calories !== wt.calories ||
    rt.proteinG !== wt.proteinG ||
    rt.carbsG !== wt.carbsG ||
    rt.fatG !== wt.fatG ||
    rt.waterMl !== wt.waterMl
  ) {
    mismatches.push(`nutritionTargets mismatch: ${JSON.stringify(rt)}`)
  }
  for (let i = 0; i < GOAL_PRESETS.length; i += 1) {
    const wg = GOAL_PRESETS[i]
    const rg = rustDump.nutritionGoalPresets[i]
    if (
      !wg ||
      !rg ||
      rg.calories !== wg.targets.calories ||
      rg.proteinG !== wg.targets.proteinG ||
      rg.carbsG !== wg.targets.carbsG ||
      rg.fatG !== wg.targets.fatG ||
      rg.waterMl !== wg.targets.waterMl
    ) {
      mismatches.push(`nutritionGoalPreset mismatch at index ${i}`)
    }
  }

  // 6 canonical Double Progression vectors
  const bench = ENRICHED_STARTER_EXERCISES.find((e) => e.id === 'bb-bench-press')
  const pushup = ENRICHED_STARTER_EXERCISES.find((e) => e.id === 'bw-pushup')
  if (!bench || !pushup) {
    mismatches.push('missing bench or pushup starter')
  } else {
    const webVectors = {
      first_time: calculateProgressionSuggestion(bench, []),
      level_up: calculateProgressionSuggestion(bench, [
        {
          sessionId: 'cs1',
          date: '2026-12-01',
          sets: [
            mkSet('a1', 'cs1', 'bb-bench-press', 1, 60, 12),
            mkSet('a2', 'cs1', 'bb-bench-press', 2, 60, 12),
            mkSet('a3', 'cs1', 'bb-bench-press', 3, 60, 12),
          ],
        },
      ]),
      build_reps: calculateProgressionSuggestion(bench, [
        {
          sessionId: 'cs1',
          date: '2026-12-01',
          sets: [
            mkSet('b1', 'cs1', 'bb-bench-press', 1, 60, 10),
            mkSet('b2', 'cs1', 'bb-bench-press', 2, 60, 9),
            mkSet('b3', 'cs1', 'bb-bench-press', 3, 60, 8),
          ],
        },
      ]),
      hold: calculateProgressionSuggestion(bench, [
        {
          sessionId: 'cs1',
          date: '2026-12-01',
          sets: [
            mkSet('c1', 'cs1', 'bb-bench-press', 1, 60, 8),
            mkSet('c2', 'cs1', 'bb-bench-press', 2, 60, 7),
            mkSet('c3', 'cs1', 'bb-bench-press', 3, 60, 7),
          ],
        },
      ]),
      deload_suggested: calculateProgressionSuggestion(bench, [
        {
          sessionId: 'cs1',
          date: '2026-12-01',
          sets: [
            mkSet('d1', 'cs1', 'bb-bench-press', 1, 60, 7),
            mkSet('d2', 'cs1', 'bb-bench-press', 2, 60, 6),
            mkSet('d3', 'cs1', 'bb-bench-press', 3, 60, 6),
          ],
        },
        {
          sessionId: 'cs2',
          date: '2026-12-05',
          sets: [
            mkSet('d4', 'cs2', 'bb-bench-press', 1, 60, 7),
            mkSet('d5', 'cs2', 'bb-bench-press', 2, 60, 6),
            mkSet('d6', 'cs2', 'bb-bench-press', 3, 60, 6),
          ],
        },
      ]),
      upgrade_variation: calculateProgressionSuggestion(pushup, [
        {
          sessionId: 'cs1',
          date: '2026-12-01',
          sets: [
            mkSet('e1', 'cs1', 'bw-pushup', 1, 0, 15),
            mkSet('e2', 'cs1', 'bw-pushup', 2, 0, 15),
            mkSet('e3', 'cs1', 'bw-pushup', 3, 0, 15),
          ],
        },
      ]),
    }

    for (const [key, wVec] of Object.entries(webVectors)) {
      const rVec = rustDump.progressionVectors[key]
      if (
        !rVec ||
        rVec.status !== wVec.status ||
        rVec.suggestedWeightKg !== wVec.suggestedWeightKg ||
        JSON.stringify(rVec.suggestedReps) !== JSON.stringify(wVec.suggestedReps) ||
        (rVec.deloadWeightKg ?? null) !== (wVec.deloadWeightKg ?? null) ||
        (rVec.nextExerciseId ?? null) !== (wVec.nextExerciseId ?? null)
      ) {
        mismatches.push(`progressionVector mismatch on ${key}`)
      }
    }
  }

  for (const pv of rustDump.plateVectors) {
    const wPlates = getBarbellPlatesPerSide(pv.totalKg, pv.barKg)
    if (JSON.stringify(wPlates) !== JSON.stringify(pv.perSide)) {
      mismatches.push(`plateVector mismatch for ${pv.totalKg}/${pv.barKg}`)
    }
  }

  for (const ev of rustDump.epleyVectors) {
    const w1rm = estimateOneRepMaxKg(ev.weightKg, ev.reps)
    if (w1rm !== ev.est1RmKg) {
      mismatches.push(`epleyVector mismatch for ${ev.weightKg}x${ev.reps}`)
    }
  }

  const expectedWorkoutsHeader = 'date,routine,exercise,set_number,weight_kg,reps,volume_kg,completed,is_warmup'
  const expectedNutritionHeader = 'date,meal_slot,item_name,portion,servings,calories_kcal,protein_g,carbs_g,fat_g'
  if (rustDump.workoutsCsvHeader !== expectedWorkoutsHeader) {
    mismatches.push(`workoutsCsvHeader mismatch: ${rustDump.workoutsCsvHeader}`)
  }
  if (rustDump.nutritionCsvHeader !== expectedNutritionHeader) {
    mismatches.push(`nutritionCsvHeader mismatch: ${rustDump.nutritionCsvHeader}`)
  }

  return { ok: mismatches.length === 0, mismatches }
}
