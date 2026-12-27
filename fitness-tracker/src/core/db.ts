import { Dexie, type Table } from 'dexie'
import type { UserPreferences } from './types'
import {
  STARTER_FOOD_PRESETS,
  STARTER_NUTRITION_TARGETS,
  buildSampleNutritionHistory,
} from '../modules/nutrition/seedNutrition'
import type {
  FoodPreset,
  HydrationLog,
  NutritionEntry,
  NutritionTargets,
} from '../modules/nutrition/types'
import {
  STARTER_ROUTINES,
  buildBaselineSampleSession,
  buildSampleHistory,
} from '../modules/workouts/seedData'
import {
  ENRICHED_STARTER_EXERCISES,
  STARTER_TO_TALKTOFIT_ID,
  loadFullTalktoFitCatalog,
} from '../modules/workouts/talktofitCatalog'
import { STARTER_TALKTOFIT_REFS } from '../modules/workouts/starterTalktofitRefs'
import type {
  ActiveWorkoutDraft,
  Exercise,
  RoutineTemplate,
  WorkoutSession,
  WorkoutSet,
} from '../modules/workouts/types'

export class FitnessTrackerDB extends Dexie {
  exercises!: Table<Exercise, string>
  routines!: Table<RoutineTemplate, string>
  sessions!: Table<WorkoutSession, string>
  sets!: Table<WorkoutSet, string>
  activeDraft!: Table<ActiveWorkoutDraft, string>
  preferences!: Table<UserPreferences, string>
  foodPresets!: Table<FoodPreset, string>
  nutritionEntries!: Table<NutritionEntry, string>
  nutritionTargets!: Table<NutritionTargets, string>
  hydration!: Table<HydrationLog, string>

  constructor() {
    super('IronPulseKgDB')
    this.version(1).stores({
      exercises: 'id, primaryMuscle, category, name',
      routines: 'id, order',
      sessions: 'id, date, routineId, startedAt, completedAt',
      sets: 'id, sessionId, exerciseId, [exerciseId+sessionId]',
      activeDraft: 'id',
      preferences: 'id',
    })
    this.version(2).stores({
      exercises: 'id, primaryMuscle, category, name',
      routines: 'id, order',
      sessions: 'id, date, routineId, startedAt, completedAt',
      sets: 'id, sessionId, exerciseId, [exerciseId+sessionId]',
      activeDraft: 'id',
      preferences: 'id',
      foodPresets: 'id, category, name',
      nutritionEntries: 'id, date, mealSlot, createdAt',
      nutritionTargets: 'id',
      hydration: 'date',
    })
  }
}

export const db = new FitnessTrackerDB()

let seedPromise: Promise<void> | null = null

export function seedDatabaseIfEmpty(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      let needsCatalogBackfill = false
      await db.transaction(
        'rw',
        [
          db.exercises,
          db.routines,
          db.sessions,
          db.sets,
          db.preferences,
          db.foodPresets,
          db.nutritionEntries,
          db.nutritionTargets,
          db.hydration,
        ],
        async () => {
          const existingCount = await db.exercises.count()
          if (existingCount === 0) {
            await db.exercises.bulkPut(ENRICHED_STARTER_EXERCISES)
          } else {
            const existingExercises = await db.exercises.toArray()
            const toPut: Exercise[] = []
            for (const ex of existingExercises) {
              if (!ex.talktofit) {
                const mappedId = STARTER_TO_TALKTOFIT_ID[ex.id]
                const starterRef = mappedId ? STARTER_TALKTOFIT_REFS[mappedId] : undefined
                if (starterRef) {
                  toPut.push({ ...ex, talktofit: starterRef })
                } else if (ex.id.startsWith('ttf-')) {
                  needsCatalogBackfill = true
                }
              }
            }
            if (toPut.length > 0) {
              await db.exercises.bulkPut(toPut)
            }
          }

          const routineCount = await db.routines.count()
          if (routineCount === 0) {
            await db.routines.bulkPut(STARTER_ROUTINES)
          }

          const sessionCount = await db.sessions.count()
          let hasSampleWorkouts = false
          if (sessionCount === 0 && existingCount === 0) {
            const { sessions, sets } = buildSampleHistory()
            await db.sessions.bulkPut(sessions)
            await db.sets.bulkPut(sets)
            hasSampleWorkouts = true
          } else {
            const hasRecentSample = await db.sessions.get('sample-session-2d')
            const hasBaselineSample = await db.sessions.get('sample-session-8d')
            hasSampleWorkouts = Boolean(hasRecentSample)
            if (hasRecentSample && !hasBaselineSample) {
              const baseline = buildBaselineSampleSession()
              await db.sessions.put(baseline.session)
              await db.sets.bulkPut(baseline.sets)
            }
          }

          const prefs = await db.preferences.get('prefs')
          if (!prefs) {
            await db.preferences.put({
              id: 'prefs',
              unit: 'kg',
              defaultBarbellKg: 20,
              autoStartRestTimer: true,
            })
          }

          const foodPresetCount = await db.foodPresets.count()
          if (foodPresetCount === 0) {
            await db.foodPresets.bulkPut(STARTER_FOOD_PRESETS)
          }

          const targets = await db.nutritionTargets.get('targets')
          if (!targets) {
            await db.nutritionTargets.put(STARTER_NUTRITION_TARGETS)
          }

          const nutritionCount = await db.nutritionEntries.count()
          if (nutritionCount === 0 && (existingCount === 0 || hasSampleWorkouts)) {
            const sampleNutrition = buildSampleNutritionHistory()
            await db.nutritionEntries.bulkPut(sampleNutrition.entries)
            await db.hydration.bulkPut(sampleNutrition.hydration)
          }
        },
      )

      if (needsCatalogBackfill) {
        try {
          const catalog = await loadFullTalktoFitCatalog()
          const byId = new Map(catalog.map((ex) => [ex.id, ex]))
          const allExercises = await db.exercises.toArray()
          const toPut: Exercise[] = []
          for (const ex of allExercises) {
            if (!ex.talktofit && ex.id.startsWith('ttf-')) {
              const match = byId.get(ex.id)
              if (match?.talktofit) {
                toPut.push({ ...ex, talktofit: match.talktofit })
              }
            }
          }
          if (toPut.length > 0) {
            await db.exercises.bulkPut(toPut)
          }
        } catch {
          // Non-fatal when offline before catalog.json is cached
        }
      }
    })()
  }
  return seedPromise
}

export async function clearSampleHistory(): Promise<number> {
  return db.transaction('rw', [db.sessions, db.sets, db.nutritionEntries], async () => {
    const allSessions = await db.sessions.toArray()
    const sampleSessions = allSessions.filter(
      (s) => s.isSample || s.id.startsWith('sample-session-'),
    )
    const sampleIds = sampleSessions.map((s) => s.id)
    if (sampleIds.length > 0) {
      await db.sets.where('sessionId').anyOf(sampleIds).delete()
      await db.sessions.bulkDelete(sampleIds)
    }

    const allFood = await db.nutritionEntries.toArray()
    const sampleFoodIds = allFood
      .filter((e) => e.isSample || e.id.startsWith('sample-food-'))
      .map((e) => e.id)
    if (sampleFoodIds.length > 0) {
      await db.nutritionEntries.bulkDelete(sampleFoodIds)
    }

    return sampleIds.length + sampleFoodIds.length
  })
}
