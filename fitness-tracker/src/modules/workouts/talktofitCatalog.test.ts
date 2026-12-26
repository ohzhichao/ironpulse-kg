import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STARTER_EXERCISES } from './seedData'
import {
  ALL_CATALOG_EXERCISES,
  ENRICHED_STARTER_EXERCISES,
  STARTER_TO_TALKTOFIT_ID,
} from './talktofitCatalog'
import rawCatalog from './talktofitCatalog.json'

describe('TalktoFit 3D Catalog Integration', () => {
  it('keeps default starter library clean at 19 exercises and exposes all 680 catalog entries', () => {
    expect(rawCatalog.length).toBe(680)
    expect(ENRICHED_STARTER_EXERCISES.length).toBe(19)
    for (const ex of ENRICHED_STARTER_EXERCISES) {
      expect(ex.talktofit?.id).toBeTruthy()
      expect(ex.talktofit?.muscles.length).toBeGreaterThan(0)
    }

    expect(ALL_CATALOG_EXERCISES.length).toBe(680)

    const ids = new Set(ALL_CATALOG_EXERCISES.map((ex) => ex.id))
    expect(ids.size).toBe(ALL_CATALOG_EXERCISES.length)

    const ttfIds = new Set(
      ALL_CATALOG_EXERCISES.map((ex) => ex.talktofit?.id).filter((id): id is string => Boolean(id)),
    )
    expect(ttfIds.size).toBe(680)
  })

  it('maps every starter exercise to a valid TalktoFit entry with muscles', () => {
    for (const starter of STARTER_EXERCISES) {
      const mappedId = STARTER_TO_TALKTOFIT_ID[starter.id]
      expect(mappedId, `missing mapping for ${starter.id}`).toBeTruthy()
      const enriched = ALL_CATALOG_EXERCISES.find((ex) => ex.id === starter.id)
      expect(enriched?.talktofit?.id).toBe(mappedId)
      expect(enriched?.talktofit?.muscles.length).toBeGreaterThan(0)
    }
  })

  it('ships male and female 3D clip binaries for all 680 exercises', () => {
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
