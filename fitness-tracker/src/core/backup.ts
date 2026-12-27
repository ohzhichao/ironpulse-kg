import { toISODate } from './date'
import { db } from './db'
import type { UserPreferences } from './types'
import { STARTER_FOOD_PRESETS, STARTER_NUTRITION_TARGETS } from '../modules/nutrition/seedNutrition'
import type {
  FoodPreset,
  HydrationLog,
  NutritionEntry,
  NutritionTargets,
} from '../modules/nutrition/types'
import type {
  ActiveWorkoutDraft,
  Exercise,
  RoutineTemplate,
  WorkoutSession,
  WorkoutSet,
} from '../modules/workouts/types'

export type ImportMode = 'replace' | 'merge'

export interface BackupPayload {
  version: number
  exportedAt: string
  unit: 'kg'
  data: {
    exercises: Exercise[]
    routines: RoutineTemplate[]
    sessions: WorkoutSession[]
    sets: WorkoutSet[]
    preferences: UserPreferences[]
    foodPresets?: FoodPreset[]
    nutritionEntries?: NutritionEntry[]
    nutritionTargets?: NutritionTargets[]
    hydration?: HydrationLog[]
    activeDraft?: ActiveWorkoutDraft[]
  }
}

const DEFAULT_PREFS: UserPreferences = {
  id: 'prefs',
  unit: 'kg',
  defaultBarbellKg: 20,
  autoStartRestTimer: true,
}

export function serializeBackupPayload(data: BackupPayload['data']): BackupPayload {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    unit: 'kg',
    data: {
      exercises: data.exercises,
      routines: data.routines,
      sessions: data.sessions,
      sets: data.sets,
      preferences: data.preferences.length > 0 ? data.preferences : [DEFAULT_PREFS],
      foodPresets: data.foodPresets ?? STARTER_FOOD_PRESETS,
      nutritionEntries: data.nutritionEntries ?? [],
      nutritionTargets:
        data.nutritionTargets && data.nutritionTargets.length > 0
          ? data.nutritionTargets
          : [STARTER_NUTRITION_TARGETS],
      hydration: data.hydration ?? [],
      ...(data.activeDraft && data.activeDraft.length > 0 ? { activeDraft: data.activeDraft } : {}),
    },
  }
}

export function parseBackupPayload(raw: string): BackupPayload {
  const parsed = JSON.parse(raw) as Partial<BackupPayload>
  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Invalid backup file format.')
  }

  const d = parsed.data
  if (
    !Array.isArray(d.exercises) ||
    !Array.isArray(d.routines) ||
    !Array.isArray(d.sessions) ||
    !Array.isArray(d.sets)
  ) {
    throw new Error('Backup file is missing required workout tables.')
  }

  if (parsed.unit !== undefined && parsed.unit !== 'kg') {
    throw new Error(`Unsupported unit "${String(parsed.unit)}". IronPulse kg strictly requires "kg".`)
  }

  const version = typeof parsed.version === 'number' ? parsed.version : 1
  const foodPresets =
    Array.isArray(d.foodPresets) && (d.foodPresets.length > 0 || version >= 2)
      ? d.foodPresets
      : STARTER_FOOD_PRESETS

  return {
    version,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    unit: 'kg',
    data: {
      exercises: d.exercises,
      routines: d.routines,
      sessions: d.sessions,
      sets: d.sets,
      preferences:
        Array.isArray(d.preferences) && d.preferences.length > 0 ? d.preferences : [DEFAULT_PREFS],
      foodPresets,
      nutritionEntries: Array.isArray(d.nutritionEntries) ? d.nutritionEntries : [],
      nutritionTargets:
        Array.isArray(d.nutritionTargets) && d.nutritionTargets.length > 0
          ? d.nutritionTargets
          : [STARTER_NUTRITION_TARGETS],
      hydration: Array.isArray(d.hydration) ? d.hydration : [],
      ...(Array.isArray(d.activeDraft) ? { activeDraft: d.activeDraft } : {}),
    },
  }
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export async function exportBackupJson(): Promise<void> {
  const [
    exercises,
    routines,
    sessions,
    sets,
    preferences,
    foodPresets,
    nutritionEntries,
    nutritionTargets,
    hydration,
    activeDraft,
  ] = await Promise.all([
    db.exercises.toArray(),
    db.routines.toArray(),
    db.sessions.toArray(),
    db.sets.toArray(),
    db.preferences.toArray(),
    db.foodPresets.toArray(),
    db.nutritionEntries.toArray(),
    db.nutritionTargets.toArray(),
    db.hydration.toArray(),
    db.activeDraft.toArray(),
  ])

  const payload = serializeBackupPayload({
    exercises,
    routines,
    sessions,
    sets,
    preferences,
    foodPresets,
    nutritionEntries,
    nutritionTargets,
    hydration,
    activeDraft,
  })

  const dateTag = toISODate(Date.now())
  triggerFileDownload(
    `ironpulse-kg-backup-${dateTag}.json`,
    JSON.stringify(payload, null, 2),
    'application/json',
  )
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value)
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export async function exportWorkoutsCsv(): Promise<void> {
  const [exercises, sessions, sets] = await Promise.all([
    db.exercises.toArray(),
    db.sessions.orderBy('startedAt').reverse().toArray(),
    db.sets.toArray(),
  ])

  const exerciseMap = new Map(exercises.map((e) => [e.id, e.name]))
  const sessionMap = new Map(sessions.map((s) => [s.id, s]))

  const header = [
    'date',
    'routine',
    'exercise',
    'set_number',
    'weight_kg',
    'reps',
    'volume_kg',
    'completed',
    'is_warmup',
  ]

  const rows: string[] = [header.join(',')]

  const sortedSets = [...sets].sort((a, b) => {
    const sa = sessionMap.get(a.sessionId)?.startedAt ?? 0
    const sb = sessionMap.get(b.sessionId)?.startedAt ?? 0
    if (sb !== sa) return sb - sa
    if (a.exerciseId !== b.exerciseId) return a.exerciseId.localeCompare(b.exerciseId)
    return a.setNumber - b.setNumber
  })

  for (const s of sortedSets) {
    const session = sessionMap.get(s.sessionId)
    if (!session) continue
    const exName = exerciseMap.get(s.exerciseId) ?? s.exerciseId
    const volumeKg = Math.round(s.weightKg * s.reps * 100) / 100
    rows.push(
      [
        session.date,
        session.routineName,
        exName,
        s.setNumber,
        s.weightKg,
        s.reps,
        volumeKg,
        s.completed,
        Boolean(s.isWarmup),
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }

  const dateTag = toISODate(Date.now())
  triggerFileDownload(`ironpulse-kg-workouts-${dateTag}.csv`, rows.join('\n'), 'text/csv;charset=utf-8')
}

export async function exportNutritionCsv(): Promise<void> {
  const entries = await db.nutritionEntries.orderBy('createdAt').reverse().toArray()
  const header = [
    'date',
    'meal_slot',
    'item_name',
    'portion',
    'servings',
    'calories_kcal',
    'protein_g',
    'carbs_g',
    'fat_g',
  ]
  const rows: string[] = [header.join(',')]

  const sorted = [...entries].sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date)
    return a.createdAt - b.createdAt
  })

  for (const entry of sorted) {
    rows.push(
      [
        entry.date,
        entry.mealSlot,
        entry.name,
        entry.portionLabel,
        entry.servings,
        entry.calories,
        entry.proteinG,
        entry.carbsG,
        entry.fatG,
      ]
        .map(escapeCsvCell)
        .join(','),
    )
  }

  const dateTag = toISODate(Date.now())
  triggerFileDownload(`ironpulse-nutrition-${dateTag}.csv`, rows.join('\n'), 'text/csv;charset=utf-8')
}

export async function importBackupJson(
  file: File,
  mode: ImportMode = 'replace',
): Promise<{ sessions: number; sets: number; exercises: number; nutritionEntries: number }> {
  const raw = await file.text()
  const payload = parseBackupPayload(raw)
  const {
    exercises,
    routines,
    sessions,
    sets,
    preferences,
    foodPresets = [],
    nutritionEntries = [],
    nutritionTargets = [],
    hydration = [],
    activeDraft,
  } = payload.data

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
      db.activeDraft,
    ],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.exercises.clear(),
          db.routines.clear(),
          db.sessions.clear(),
          db.sets.clear(),
          db.preferences.clear(),
          db.foodPresets.clear(),
          db.nutritionEntries.clear(),
          db.nutritionTargets.clear(),
          db.hydration.clear(),
          db.activeDraft.clear(),
        ])
      }
      if (exercises.length > 0) await db.exercises.bulkPut(exercises)
      if (routines.length > 0) await db.routines.bulkPut(routines)
      if (sessions.length > 0) await db.sessions.bulkPut(sessions)
      if (sets.length > 0) await db.sets.bulkPut(sets)
      if (preferences.length > 0) await db.preferences.bulkPut(preferences)
      if (foodPresets.length > 0) await db.foodPresets.bulkPut(foodPresets)
      if (nutritionEntries.length > 0) await db.nutritionEntries.bulkPut(nutritionEntries)
      if (nutritionTargets.length > 0) await db.nutritionTargets.bulkPut(nutritionTargets)
      if (hydration.length > 0) await db.hydration.bulkPut(hydration)
      if (Array.isArray(activeDraft) && activeDraft.length > 0) {
        await db.activeDraft.bulkPut(activeDraft)
      }
    },
  )

  return {
    exercises: exercises.length,
    sessions: sessions.length,
    sets: sets.length,
    nutritionEntries: nutritionEntries.length,
  }
}
