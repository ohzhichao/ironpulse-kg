import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseBackupPayload, serializeBackupPayload } from './backup'

describe('Bidirectional Web <-> Windows Rust Save Transfer', () => {
  it('parses v1 workout-only JSON and hydrates default nutrition/preferences cleanly', () => {
    const v1Json = JSON.stringify({
      version: 1,
      exportedAt: '2026-12-11T10:00:00.000Z',
      unit: 'kg',
      data: {
        exercises: [
          {
            id: 'bb-bench-press',
            name: 'Barbell Bench Press',
            category: 'weighted',
            equipment: 'barbell',
            primaryMuscle: 'chest',
            secondaryMuscles: ['shoulders'],
            cues: ['Pin shoulder blades'],
            commonMistake: 'Bouncing',
            media: [{ type: 'svg', src: 'horizontal_push' }],
            defaultProgression: {
              targetSets: 3,
              minReps: 8,
              maxReps: 12,
              weightIncrementKg: 2.5,
              defaultStartKg: 40,
              restSeconds: 120,
            },
          },
        ],
        routines: [],
        sessions: [
          {
            id: 's1',
            date: '2026-12-10',
            routineName: 'Push Day',
            startedAt: 1796900000000,
            completedAt: 1796902000000,
          },
        ],
        sets: [
          {
            id: 'set1',
            sessionId: 's1',
            exerciseId: 'bb-bench-press',
            setNumber: 1,
            weightKg: 62.5,
            reps: 10,
            completed: true,
          },
        ],
        preferences: [],
      },
    })

    const parsed = parseBackupPayload(v1Json)
    expect(parsed.version).toBe(1)
    expect(parsed.unit).toBe('kg')
    expect(parsed.data.sessions).toHaveLength(1)
    expect(parsed.data.sets[0].weightKg).toBe(62.5)
    expect(parsed.data.foodPresets?.length).toBeGreaterThanOrEqual(16)
    expect(parsed.data.nutritionTargets?.[0].calories).toBe(2400)
    expect(parsed.data.preferences[0].unit).toBe('kg')
  })

  it('round-trips JSON directly with the Rust desktop binary (CLI --export-default-save & --verify-import)', () => {
    const rustBin = resolve(process.cwd(), '../fitness-tracker-rs/target/release/ironpulse-kg')
    expect(existsSync(rustBin)).toBe(true)

    const dir = mkdtempSync(join(tmpdir(), 'ironpulse-xfer-'))
    try {
      const rustExportPath = join(dir, 'from-windows-rust.json')
      const webExportPath = join(dir, 'from-web-pwa.json')

      // 1. Rust binary exports default save (Windows -> Web direction)
      execFileSync(rustBin, ['--export-default-save', rustExportPath], { encoding: 'utf-8' })
      const rustRaw = readFileSync(rustExportPath, 'utf-8')
      const webParsed = parseBackupPayload(rustRaw)

      expect(webParsed.version).toBe(2)
      expect(webParsed.unit).toBe('kg')
      expect(webParsed.data.exercises.length).toBe(19)
      const bench = webParsed.data.exercises.find((e) => e.id === 'bb-bench-press')
      expect(bench?.talktofit?.id).toBe('barbell-bench-press')
      expect(webParsed.data.routines.length).toBe(4)
      expect(webParsed.data.sessions.length).toBe(3)
      expect(webParsed.data.foodPresets?.length).toBe(16)

      // 2. Web PWA mutates save (adds an on-demand catalog exercise, float-timestamp session, activeDraft, and custom meal) -> exports back to Rust
      const modified = serializeBackupPayload({
        ...webParsed.data,
        exercises: [
          ...webParsed.data.exercises,
          {
            id: 'ttf-bodyweight-squat',
            name: 'Bodyweight Squat',
            category: 'bodyweight',
            equipment: 'bodyweight',
            primaryMuscle: 'legs',
            secondaryMuscles: ['core'],
            cues: ['Sit back and down with knees tracking over toes.'],
            commonMistake: 'Heels lifting off the floor.',
            media: [{ type: 'svg', src: 'squat', caption: 'Bodyweight Squat' }],
            defaultProgression: {
              targetSets: 3,
              minReps: 10,
              maxReps: 15,
              weightIncrementKg: 0,
              defaultStartKg: 0,
              restSeconds: 75,
            },
            talktofit: {
              id: 'bodyweight-squat',
              muscles: [{ name: 'Quads', share: 1 }],
              mistakes: [],
            },
          },
        ],
        sessions: [
          ...webParsed.data.sessions,
          {
            id: 'web-session-99',
            date: '2026-12-16',
            routineName: 'Push Day',
            startedAt: 1797406380123.5,
            completedAt: 1797409980456.0,
            notes: 'Transferred from Web PWA',
          },
        ],
        sets: [
          ...webParsed.data.sets,
          {
            id: 'web-set-99',
            sessionId: 'web-session-99',
            exerciseId: 'bb-bench-press',
            setNumber: 1,
            weightKg: 67.5,
            reps: 10,
            completed: true,
          },
        ],
        nutritionEntries: [
          ...(webParsed.data.nutritionEntries ?? []),
          {
            id: 'web-food-99',
            date: '2026-12-16',
            mealSlot: 'lunch',
            name: 'Salmon Rice & Greens',
            portionLabel: '420g plate',
            servings: 1,
            calories: 680,
            proteinG: 39,
            carbsG: 68,
            fatG: 25,
            createdAt: 1797407000000,
          },
        ],
        activeDraft: [
          {
            id: 'current',
            sessionId: 'draft-web-1',
            routineName: 'Leg Day',
            startedAt: 1797410000000,
            exercises: [
              {
                exerciseId: 'bb-squat',
                sets: [
                  {
                    id: 'draft-set-1',
                    sessionId: 'draft-web-1',
                    exerciseId: 'bb-squat',
                    setNumber: 1,
                    weightKg: 82.5,
                    reps: 8,
                    completed: false,
                  },
                ],
              },
            ],
          },
        ],
      })

      writeFileSync(webExportPath, JSON.stringify(modified, null, 2), 'utf-8')

      // 3. Rust binary verifies & imports Web-authored JSON (Web -> Windows direction)
      const cliOut = execFileSync(rustBin, ['--verify-import', webExportPath], {
        encoding: 'utf-8',
      })
      const summary = JSON.parse(cliOut.trim()) as {
        ok: boolean
        exercises: number
        routines: number
        sessions: number
        sets: number
        nutritionEntries: number
        hasActiveDraft: boolean
        unit: string
      }

      expect(summary.ok).toBe(true)
      expect(summary.exercises).toBe(20)
      expect(summary.routines).toBe(4)
      expect(summary.sessions).toBe(4)
      expect(summary.sets).toBe(webParsed.data.sets.length + 1)
      expect(summary.nutritionEntries).toBe((webParsed.data.nutritionEntries?.length ?? 0) + 1)
      expect(summary.hasActiveDraft).toBe(true)
      expect(summary.unit).toBe('kg')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
