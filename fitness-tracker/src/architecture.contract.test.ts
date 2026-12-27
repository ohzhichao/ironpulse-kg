import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  verifyArchitectureContracts,
  type ArchitectureCheckOptions,
} from './architectureContracts'

export { verifyArchitectureContracts }
export type { ArchitectureCheckOptions }

describe('Architecture & Bundle Efficiency Contracts', () => {
  it('enforces Vanilla CSS, domain boundaries, no duplicate/inlined bloat, PWA config, and MIT licenses', () => {
    const result = verifyArchitectureContracts({ rootDir: resolve(process.cwd()) })
    expect(result.violations).toEqual([])
    expect(result.ok).toBe(true)
  })
})
