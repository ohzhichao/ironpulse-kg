import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STARTER_EXERCISES } from './seedData'
import { STARTER_TALKTOFIT_REFS } from './starterTalktofitRefs'
import {
  ENRICHED_STARTER_EXERCISES,
  STARTER_TO_TALKTOFIT_ID,
  buildCatalogExercisesFromRaw,
  type RawTalktoFitEntry,
} from './talktofitCatalog'

function loadDiskCatalog(): RawTalktoFitEntry[] {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'public/talktofit-data/catalog.json'), 'utf-8'),
  ) as RawTalktoFitEntry[]
}

describe('TalktoFit 3D Catalog Integration', () => {
  it('keeps default starter library clean at 19 exercises and matches disk catalog.json refs 1:1', () => {
    const rawCatalog = loadDiskCatalog()
    const rawById = new Map(rawCatalog.map((e) => [e.id, e]))

    expect(rawCatalog.length).toBe(680)
    expect(ENRICHED_STARTER_EXERCISES.length).toBe(19)
    expect(Object.keys(STARTER_TALKTOFIT_REFS).length).toBe(19)

    for (const ex of ENRICHED_STARTER_EXERCISES) {
      expect(ex.talktofit?.id).toBeTruthy()
      const disk = ex.talktofit ? rawById.get(ex.talktofit.id) : undefined
      expect(disk, `missing disk entry for ${ex.id}`).toBeDefined()
      expect(ex.talktofit?.muscles).toEqual(disk?.muscles)
      expect(ex.talktofit?.mistakes).toEqual(disk?.mistakes)
    }

    const allCatalog = buildCatalogExercisesFromRaw(rawCatalog)
    expect(allCatalog.length).toBe(680)
    expect(new Set(allCatalog.map((ex) => ex.id)).size).toBe(680)
    expect(
      new Set(allCatalog.map((ex) => ex.talktofit?.id).filter((id): id is string => Boolean(id))).size,
    ).toBe(680)
  })

  it('maps every starter exercise to a valid TalktoFit entry with muscles', () => {
    const rawCatalog = loadDiskCatalog()
    const allCatalog = buildCatalogExercisesFromRaw(rawCatalog)
    for (const starter of STARTER_EXERCISES) {
      const mappedId = STARTER_TO_TALKTOFIT_ID[starter.id]
      expect(mappedId, `missing mapping for ${starter.id}`).toBeTruthy()
      const enriched = allCatalog.find((ex) => ex.id === starter.id)
      expect(enriched?.talktofit?.id).toBe(mappedId)
      expect(enriched?.talktofit?.muscles.length).toBeGreaterThan(0)
    }
  })

  it('ships male and female 3D clip binaries for all 680 exercises', () => {
    const rawCatalog = loadDiskCatalog()
    const clipsDir = resolve(process.cwd(), 'public/talktofit-data/clips')
    const missing: string[] = []
    for (const entry of rawCatalog) {
      if (!existsSync(resolve(clipsDir, `${entry.id}-male.bin`))) {
        missing.push(`${entry.id}-male.bin`)
      }
      if (!existsSync(resolve(clipsDir, `${entry.id}-female.bin`))) {
        missing.push(`${entry.id}-female.bin`)
      }
    }
    expect(missing).toEqual([])
  })
})
