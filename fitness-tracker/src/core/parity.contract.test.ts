import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  buildCatalogExercisesFromRaw,
  type RawTalktoFitEntry,
} from '../modules/workouts/talktofitCatalog'
import {
  INTENTIONAL_PLATFORM_DIFFERENCES,
  verifyCrossRuntimeParity,
  type RustContractsDump,
} from './parityContracts'
import { ensureFreshRustBinary } from './rustBridge'

export { INTENTIONAL_PLATFORM_DIFFERENCES, verifyCrossRuntimeParity }
export type { RustContractsDump }

describe('Cross-Runtime Web PWA <-> Windows Rust Parity Contract', () => {
  it('maintains 1:1 parity across starters, 680 catalog, routines, nutrition, progression, plates, Epley, and CSV headers', () => {
    const rustBin = ensureFreshRustBinary()
    const rawDump = execFileSync(rustBin, ['--dump-contracts'], {
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
    })
    const rustDump = JSON.parse(rawDump) as RustContractsDump
    const rawCatalog = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/talktofit-data/catalog.json'), 'utf-8'),
    ) as RawTalktoFitEntry[]
    const webCatalog = buildCatalogExercisesFromRaw(rawCatalog)

    const result = verifyCrossRuntimeParity(rustDump, webCatalog)
    expect(result.mismatches).toEqual([])
    expect(result.ok).toBe(true)
    expect(INTENTIONAL_PLATFORM_DIFFERENCES.length).toBe(5)
  })
})
