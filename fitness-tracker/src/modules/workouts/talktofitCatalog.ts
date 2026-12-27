import { useEffect, useState } from 'react'
import { STARTER_EXERCISES } from './seedData'
import { STARTER_TALKTOFIT_REFS } from './starterTalktofitRefs'
import { readClip } from './talktofitPlayer/asset'
import type {
  EquipmentType,
  Exercise,
  ExerciseArchetype,
  MuscleGroup,
  TalktoFitMistake,
  TalktoFitMuscleShare,
} from './types'

export interface RawTalktoFitEntry {
  id: string
  name: string
  muscles: TalktoFitMuscleShare[]
  mistakes: TalktoFitMistake[]
  frames: number
  fps: number
  set: string
}

/**
 * Maps IronPulse starter exercise IDs to verified TalktoFit 3D clip IDs.
 * Verified 1:1 against `public/talktofit-data/catalog.json` by `talktofitCatalog.test.ts`.
 */
export const STARTER_TO_TALKTOFIT_ID: Record<string, string> = {
  'bb-bench-press': 'barbell-bench-press',
  'db-incline-press': 'dumbbell-incline-bench-press',
  'bw-pushup': 'push-up',
  'bw-decline-pushup': 'decline-push-up',
  'cable-chest-fly': 'cable-pec-fly',
  'bb-row': 'barbell-bent-over-row',
  'cable-lat-pulldown': 'lat-pulldown',
  'cable-seated-row': 'machine-seated-cable-row',
  'bw-pullup': 'pull-ups',
  'bb-squat': 'barbell-squat',
  'bb-rdl': 'barbell-romanian-deadlift',
  'machine-leg-press': 'machine-leg-press',
  'db-lunge': 'dumbbell-alternating-forward-lunge',
  'bb-ohp': 'barbell-overhead-press',
  'db-lateral-raise': 'dumbbell-lateral-raise',
  'db-bicep-curl': 'dumbbell-curl',
  'cable-tricep-pushdown': 'cable-rope-pushdown',
  'bw-hanging-leg-raise': 'hanging-leg-raise',
  'cable-crunch': 'kneeling-cable-crunch',
}

function mapMuscleName(name: string): MuscleGroup {
  switch (name) {
    case 'Chest':
      return 'chest'
    case 'Lats':
    case 'Upper Back':
    case 'Lower Back':
    case 'Traps':
      return 'back'
    case 'Quads':
    case 'Glutes':
    case 'Hamstrings':
    case 'Calves':
    case 'Adductors':
    case 'Abductors':
    case 'Hip Flexors':
    case 'Tibialis':
      return 'legs'
    case 'Front Delts':
    case 'Side Delts':
    case 'Rear Delts':
    case 'Neck':
      return 'shoulders'
    case 'Biceps':
    case 'Triceps':
    case 'Forearms':
      return 'arms'
    case 'Core':
    case 'Obliques':
      return 'core'
    default:
      return 'core'
  }
}

function inferEquipment(id: string, name: string): EquipmentType {
  const hay = `${id} ${name}`.toLowerCase()
  if (
    hay.includes('barbell') ||
    hay.includes('ez-bar') ||
    hay.includes('ez bar') ||
    hay.includes('trap-bar') ||
    hay.includes('trap bar') ||
    hay.includes('landmine')
  ) {
    return 'barbell'
  }
  if (
    hay.includes('dumbbell') ||
    hay.includes('kettlebell') ||
    hay.includes('plate') ||
    hay.includes('medicine-ball') ||
    hay.includes('medicine ball')
  ) {
    return 'dumbbell'
  }
  if (
    hay.includes('cable') ||
    hay.includes('pulley') ||
    hay.includes('band') ||
    hay.includes('trx') ||
    hay.includes('suspension')
  ) {
    return 'cable'
  }
  if (
    hay.includes('machine') ||
    hay.includes('smith') ||
    hay.includes('sled') ||
    hay.includes('hack') ||
    hay.includes('leg-press') ||
    hay.includes('leg press') ||
    hay.includes('pulldown') ||
    hay.includes('pec-deck') ||
    hay.includes('pec deck') ||
    hay.includes('seated-row') ||
    hay.includes('seated row') ||
    hay.includes('assisted') ||
    hay.includes('treadmill') ||
    hay.includes('bike') ||
    hay.includes('rower') ||
    hay.includes('elliptical') ||
    hay.includes('stair')
  ) {
    return 'machine'
  }
  return 'bodyweight'
}

function inferArchetype(id: string, name: string, primary: MuscleGroup): ExerciseArchetype {
  const hay = `${id} ${name}`.toLowerCase()
  if (hay.includes('squat')) return 'squat'
  if (
    hay.includes('deadlift') ||
    hay.includes('rdl') ||
    hay.includes('hip-thrust') ||
    hay.includes('good-morning')
  ) {
    return 'hinge'
  }
  if (hay.includes('lunge') || hay.includes('split-squat') || hay.includes('step-up')) return 'lunge'
  if (hay.includes('incline') && hay.includes('press')) return 'incline_push'
  if (hay.includes('pull-up') || hay.includes('pulldown') || hay.includes('chin-up')) {
    return 'vertical_pull'
  }
  if (hay.includes('row')) return 'horizontal_pull'
  if (hay.includes('curl')) return 'arm_curl'
  if (hay.includes('tricep') || hay.includes('pushdown') || hay.includes('extension')) {
    return 'tricep_ext'
  }
  if (hay.includes('leg-raise') || hay.includes('knee-raise')) return 'leg_raise'
  if (hay.includes('overhead') || hay.includes('shoulder-press')) return 'vertical_push'
  switch (primary) {
    case 'chest':
      return 'horizontal_push'
    case 'back':
      return 'horizontal_pull'
    case 'legs':
      return 'squat'
    case 'shoulders':
      return 'vertical_push'
    case 'arms':
      return 'arm_curl'
    case 'core':
      return 'core_plank'
  }
}

function defaultProgressionFor(equipment: EquipmentType) {
  switch (equipment) {
    case 'barbell':
      return {
        targetSets: 3,
        minReps: 6,
        maxReps: 10,
        weightIncrementKg: 2.5,
        defaultStartKg: 30,
        restSeconds: 120,
      }
    case 'dumbbell':
      return {
        targetSets: 3,
        minReps: 8,
        maxReps: 12,
        weightIncrementKg: 2,
        defaultStartKg: 10,
        restSeconds: 90,
      }
    case 'cable':
    case 'machine':
      return {
        targetSets: 3,
        minReps: 8,
        maxReps: 12,
        weightIncrementKg: 2.5,
        defaultStartKg: 20,
        restSeconds: 90,
      }
    case 'bodyweight':
      return {
        targetSets: 3,
        minReps: 8,
        maxReps: 15,
        weightIncrementKg: 0,
        defaultStartKg: 0,
        restSeconds: 75,
      }
  }
}

export const ENRICHED_STARTER_EXERCISES: Exercise[] = STARTER_EXERCISES.map((ex) => {
  const mappedId = STARTER_TO_TALKTOFIT_ID[ex.id]
  const ref = mappedId ? STARTER_TALKTOFIT_REFS[mappedId] : undefined
  return ref ? { ...ex, talktofit: ref } : ex
})

export function buildCatalogExercisesFromRaw(entries: RawTalktoFitEntry[]): Exercise[] {
  const usedTalktoFitIds = new Set<string>()
  for (const starter of ENRICHED_STARTER_EXERCISES) {
    if (starter.talktofit) usedTalktoFitIds.add(starter.talktofit.id)
  }

  const extraExercises: Exercise[] = []
  for (const entry of entries) {
    if (usedTalktoFitIds.has(entry.id)) continue

    const sortedMuscles = [...entry.muscles].sort((a, b) => b.share - a.share)
    const primaryMuscle: MuscleGroup = sortedMuscles[0]
      ? mapMuscleName(sortedMuscles[0].name)
      : 'core'
    const secondarySet = new Set<MuscleGroup>()
    for (const m of sortedMuscles.slice(1)) {
      const mapped = mapMuscleName(m.name)
      if (mapped !== primaryMuscle) secondarySet.add(mapped)
    }

    const equipment = inferEquipment(entry.id, entry.name)
    const category = equipment === 'bodyweight' ? 'bodyweight' : 'weighted'
    const archetype = inferArchetype(entry.id, entry.name, primaryMuscle)

    const targetList = sortedMuscles
      .map((m) => `${m.name} (${Math.round(m.share * 100)}%)`)
      .join(', ')
    const commonMistake =
      entry.mistakes.length > 0
        ? entry.mistakes.map((m) => m.label).join(' • ')
        : 'Rushing repetitions with momentum instead of controlled form.'

    extraExercises.push({
      id: `ttf-${entry.id}`,
      name: entry.name,
      category,
      equipment,
      primaryMuscle,
      secondaryMuscles: Array.from(secondarySet),
      cues: [
        targetList
          ? `Focus on target muscles: ${targetList}.`
          : 'Maintain controlled posture throughout the movement.',
        'Use smooth eccentric control and full range of motion — open 3D Interactive to compare form.',
      ],
      commonMistake,
      media: [{ type: 'svg', src: archetype, caption: entry.name }],
      defaultProgression: defaultProgressionFor(equipment),
      talktofit: {
        id: entry.id,
        muscles: entry.muscles,
        mistakes: entry.mistakes,
      },
    })
  }

  return [...ENRICHED_STARTER_EXERCISES, ...extraExercises]
}

let cachedCatalog: Exercise[] | null = null
let catalogPromise: Promise<Exercise[]> | null = null

export function getCachedTalktoFitCatalog(): Exercise[] | null {
  return cachedCatalog
}

/**
 * Lazily fetches `public/talktofit-data/catalog.json` once (instead of bundling 412 KB
 * into the initial JS chunk) and memoizes the parsed 680-exercise catalog.
 */
export function loadFullTalktoFitCatalog(
  baseUrl = import.meta.env.BASE_URL,
): Promise<Exercise[]> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog)
  if (catalogPromise) return catalogPromise

  const root = `${baseUrl.replace(/\/$/, '')}/talktofit-data`
  catalogPromise = fetch(`${root}/catalog.json`)
    .then(async (resp) => {
      if (!resp.ok) {
        throw new Error(`Failed to fetch TalktoFit catalog (${resp.status})`)
      }
      const entries = (await resp.json()) as RawTalktoFitEntry[]
      cachedCatalog = buildCatalogExercisesFromRaw(entries)
      return cachedCatalog
    })
    .catch((err) => {
      catalogPromise = null
      throw err
    })

  return catalogPromise
}

export function useTalktoFitCatalog(enabled = true): {
  catalog: Exercise[]
  loading: boolean
  error: string | null
} {
  const [catalog, setCatalog] = useState<Exercise[]>(() => cachedCatalog ?? ENRICHED_STARTER_EXERCISES)
  const [loading, setLoading] = useState<boolean>(() => enabled && cachedCatalog === null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || cachedCatalog !== null) {
      return
    }
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) {
        setLoading(true)
        setError(null)
      }
    })
    void loadFullTalktoFitCatalog()
      .then((list) => {
        if (!cancelled) {
          setCatalog(list)
          setLoading(false)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load 680 catalog')
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [enabled])

  return { catalog, loading, error }
}

/**
 * Prefetches a single exercise's male/female 3D clips, skins, rigs, and equipment
 * into the Workbox runtime cache (`talktofit-3d-data`) for offline gym usage.
 */
export async function prefetchExercise3DAssets(
  talktofitId: string,
  baseUrl = import.meta.env.BASE_URL,
): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return

  try {
    const cache = await caches.open('talktofit-3d-data')
    const root = `${baseUrl.replace(/\/$/, '')}/talktofit-data`

    const cacheUrl = async (url: string): Promise<Response | null> => {
      try {
        const existing = await cache.match(url)
        if (existing) return existing
        const resp = await fetch(url)
        if (!resp.ok) return null
        await cache.put(url, resp.clone())
        return resp
      } catch {
        return null
      }
    }

    const [maleResp, femaleResp] = await Promise.all([
      cacheUrl(`${root}/clips/${talktofitId}-male.bin`),
      cacheUrl(`${root}/clips/${talktofitId}-female.bin`),
      cacheUrl(`${root}/skins/male.jpg`),
      cacheUrl(`${root}/skins/female.jpg`),
    ])

    const rigs = new Set<string>()
    const equipment = new Set<string>()

    await Promise.all(
      [maleResp, femaleResp].map(async (resp) => {
        if (!resp) return
        try {
          const clip = readClip(await resp.clone().arrayBuffer())
          const h = clip.header
          if (h.rig) rigs.add(h.rig)
          if (h.prop) equipment.add(h.prop)
          if (h.stationary) equipment.add(h.stationary)
          if (h.pieces) {
            for (const piece of h.pieces) {
              if (piece[0]) equipment.add(piece[0])
            }
          }
          if (h.rigid) {
            for (const name of h.rigid) {
              if (name) equipment.add(name)
            }
          }
        } catch {
          // Ignore malformed clip header during best-effort prefetch
        }
      }),
    )

    const extraUrls: string[] = []
    for (const rig of rigs) {
      extraUrls.push(`${root}/rigs/${rig}.json`, `${root}/rigs/${rig}.bin`)
    }
    for (const item of equipment) {
      extraUrls.push(`${root}/equipment/${item}.json`, `${root}/equipment/${item}.bin`)
    }

    await Promise.all(extraUrls.map((url) => cacheUrl(url)))
  } catch {
    // Non-fatal best-effort offline prefetch
  }
}
