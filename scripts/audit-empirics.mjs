import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { register } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, '..')
const webAppDir = resolve(repoRoot, 'fitness-tracker')
const webBuildDir = existsSync(join(webAppDir, 'node_modules'))
  ? webAppDir
  : resolve(repoRoot, '../fitness-tracker')
const rustDir = existsSync(join(repoRoot, 'fitness-tracker-rs/target/release/ironpulse-kg'))
  ? resolve(repoRoot, 'fitness-tracker-rs')
  : resolve(repoRoot, '../fitness-tracker-rs')
const rustBin = join(rustDir, 'target/release/ironpulse-kg')

const tsExtensionHook = `
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (specifier.startsWith('.') || specifier.startsWith('file:')) {
      return nextResolve(specifier + '.ts', context);
    }
    throw err;
  }
}
`
register(`data:text/javascript,${encodeURIComponent(tsExtensionHook)}`)

function assert(cond, message) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`)
  }
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
}

function countFileMetrics(text) {
  const bytes = Buffer.byteLength(text, 'utf-8')
  const words = text.trim() ? text.trim().split(/\s+/).length : 0
  const lines = text.length === 0 ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0)
  return { lines, words, bytes, estTokens: Math.ceil(bytes / 4) }
}

function readGitBlob(commit, relPath) {
  try {
    return execFileSync('git', ['-C', repoRoot, 'show', `${commit}:${relPath}`], {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return null
  }
}

function runContextAudit() {
  console.log('\n=== 1. Context Window Audit (Baseline 3c730d0 vs Current) ===')
  const baselineFiles = [
    'FEATURE_COMPARISON.md',
    'fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md',
    'README.md',
    'fitness-tracker/README.md',
  ]
  const fallbackBaselineBytes = {
    'FEATURE_COMPARISON.md': 10652,
    'fitness-tracker-rs/PARITY_AND_SAVE_TRANSFER.md': 11887,
    'README.md': 6972,
    'fitness-tracker/README.md': 1378,
  }

  let baseBytes = 0
  let baseLines = 0
  let usedGitHistory = true
  for (const rel of baselineFiles) {
    const content = readGitBlob('3c730d0', rel)
    if (content !== null) {
      const m = countFileMetrics(content)
      baseBytes += m.bytes
      baseLines += m.lines
      console.log(`  baseline  ${rel}: ${m.lines} lines | ${m.bytes} B | ~${m.estTokens} tok`)
    } else {
      usedGitHistory = false
      const b = fallbackBaselineBytes[rel]
      baseBytes += b
      console.log(`  baseline* ${rel}: ${b} B | ~${Math.ceil(b / 4)} tok (git history unavailable)`)
    }
  }

  const currentFiles = ['AGENTS.md', 'README.md']
  let curBytes = 0
  let curLines = 0
  for (const rel of currentFiles) {
    const full = join(repoRoot, rel)
    const content = readFileSync(full, 'utf-8')
    const m = countFileMetrics(content)
    curBytes += m.bytes
    curLines += m.lines
    console.log(`  current   ${rel}: ${m.lines} lines | ${m.bytes} B | ~${m.estTokens} tok`)
  }

  const humanDocs = ['HOW_TO_USE.md', 'LICENSE']
  for (const rel of humanDocs) {
    const full = join(repoRoot, rel)
    if (existsSync(full)) {
      const m = countFileMetrics(readFileSync(full, 'utf-8'))
      console.log(`  preserved ${rel} (human-facing): ${m.lines} lines | ${m.bytes} B`)
    }
  }

  const reductionPct = ((baseBytes - curBytes) / baseBytes) * 100
  const baseLabel = usedGitHistory ? 'git 3c730d0' : 'recorded 3c730d0'
  console.log(
    `  TOTAL dev/agent prose (${baseLabel}): ${baseBytes} B (~${Math.ceil(baseBytes / 4)} tok, ${baseLines || 'n/a'} lines) -> ${curBytes} B (~${Math.ceil(curBytes / 4)} tok, ${curLines} lines) | -${reductionPct.toFixed(1)}%`,
  )

  assert(curBytes < 5000, `current AGENTS.md + README.md (${curBytes} B) must be < 5,000 B`)
  assert(reductionPct >= 80, `context reduction (${reductionPct.toFixed(1)}%) must be >= 80%`)
}

function runBundleAudit() {
  console.log('\n=== 2. Bundle & Cold-Start Audit ===')
  const distDir = join(webBuildDir, 'dist')
  const indexHtmlPath = join(distDir, 'index.html')
  if (!existsSync(indexHtmlPath)) {
    console.log('  dist/index.html missing — running npm run build...')
    execFileSync('npm', ['run', 'build'], { cwd: webBuildDir, stdio: 'inherit' })
  }

  const html = readFileSync(indexHtmlPath, 'utf-8')
  const eagerSet = new Set()
  const scriptRe = /<script[^>]*type=["']module["'][^>]*src=["']([^"']+)["']/gi
  const preloadRe = /<link[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["']/gi
  for (const re of [scriptRe, preloadRe]) {
    let m
    while ((m = re.exec(html)) !== null) {
      eagerSet.add(m[1])
    }
  }

  let rawTotal = 0
  let gzipTotal = 0
  const eagerFiles = [...eagerSet].sort()
  for (const href of eagerFiles) {
    const cleanRel = href.replace(/^\//, '').replace(/^[^/]+\//, (seg) => {
      return existsSync(join(distDir, href.replace(/^\//, ''))) ? seg : ''
    })
    const diskPath = existsSync(join(distDir, href.replace(/^\//, '')))
      ? join(distDir, href.replace(/^\//, ''))
      : join(distDir, cleanRel)
    assert(existsSync(diskPath), `eager asset missing on disk: ${href} (${diskPath})`)
    const buf = readFileSync(diskPath)
    const gz = gzipSync(buf).length
    rawTotal += buf.length
    gzipTotal += gz
    console.log(`  eager chunk: ${href} -> ${formatKb(buf.length)} raw | ${formatKb(gz)} gzip`)
  }

  const baseRawBytes = Math.round(1882.32 * 1024)
  const baseGzipBytes = Math.round(685.76 * 1024)
  const rawDropPct = ((baseRawBytes - rawTotal) / baseRawBytes) * 100
  const gzDropPct = ((baseGzipBytes - gzipTotal) / baseGzipBytes) * 100
  console.log(
    `  TOTAL eager JS: ${formatKb(rawTotal)} raw (-${rawDropPct.toFixed(1)}% vs 1,882.32 kB) | ${formatKb(gzipTotal)} gzip (-${gzDropPct.toFixed(1)}% vs 685.76 kB)`,
  )

  assert(rawTotal < 550 * 1024, `eager raw JS (${formatKb(rawTotal)}) must be < 550 kB`)
  assert(gzipTotal < 180 * 1024, `eager gzip JS (${formatKb(gzipTotal)}) must be < 180 kB`)

  const assetFiles = readdirSync(join(distDir, 'assets'))
  const lazyPrefixes = [
    'three-',
    'TalktoFit3DViewer-',
    'ExercisesView-',
    'HistoryView-',
    'NutritionModuleView-',
  ]
  for (const prefix of lazyPrefixes) {
    const match = assetFiles.find((name) => name.startsWith(prefix) && name.endsWith('.js'))
    assert(Boolean(match), `expected lazy chunk starting with ${prefix} in dist/assets/`)
    assert(!html.includes(match), `lazy chunk ${match} must NOT be referenced in dist/index.html`)
    const sz = readFileSync(join(distDir, 'assets', match)).length
    console.log(`  lazy  chunk: assets/${match} (${formatKb(sz)} raw, not eager-loaded)`)
  }

  const swPath = join(distDir, 'sw.js')
  assert(existsSync(swPath), 'dist/sw.js must exist')
  const swText = readFileSync(swPath, 'utf-8')
  assert(swText.includes('talktofit-data/catalog.json'), 'dist/sw.js must precache talktofit-data/catalog.json')
  const binPrecacheMatches = swText.match(/url:"[^"]*\.bin"/g) ?? []
  assert(binPrecacheMatches.length === 0, `dist/sw.js must precache 0 .bin files, found ${binPrecacheMatches.length}`)
  console.log(`  sw.js precache: talktofit-data/catalog.json present | ${binPrecacheMatches.length} .bin entries`)

  const dupCatalog = join(webAppDir, 'src/modules/workouts/talktofitCatalog.json')
  assert(!existsSync(dupCatalog), 'duplicate src/modules/workouts/talktofitCatalog.json must not exist')
  console.log('  duplicate catalog: src/modules/workouts/talktofitCatalog.json absent')
}

async function runPrBenchmark() {
  console.log('\n=== 3. Algorithmic O(N^2) -> O(N) PR Sweep Microbenchmark ===')
  const recordsMod = await import(pathToFileURL(join(webBuildDir, 'src/modules/workouts/records.ts')).href)
  const catalogMod = await import(pathToFileURL(join(webBuildDir, 'src/modules/workouts/talktofitCatalog.ts')).href)
  const { evaluateSessionPRs, evaluateAllSessionPRs } = recordsMod
  const starters = catalogMod.ENRICHED_STARTER_EXERCISES.slice(0, 15)
  const exerciseMap = new Map(starters.map((ex) => [ex.id, ex]))

  const SESSION_COUNT = 250
  const EXERCISES_PER_SESSION = 6
  const SETS_PER_EXERCISE = 3
  const sessions = []
  const setsBySessionId = new Map()
  let totalSets = 0

  for (let i = 0; i < SESSION_COUNT; i += 1) {
    const id = `bench-s-${i}`
    const startedAt = 1_700_000_000_000 + i * 86_400_000
    sessions.push({
      id,
      date: `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
      routineName: `Block ${i % 4}`,
      startedAt,
      completedAt: startedAt + 3_600_000,
    })

    const sessSets = []
    for (let e = 0; e < EXERCISES_PER_SESSION; e += 1) {
      const ex = starters[(i * 3 + e) % starters.length]
      const baseWeight = ex.category === 'bodyweight' ? 0 : 20 + Math.floor(i / 5) * 2.5 + e * 5
      for (let st = 1; st <= SETS_PER_EXERCISE; st += 1) {
        sessSets.push({
          id: `${id}-e${e}-s${st}`,
          sessionId: id,
          exerciseId: ex.id,
          setNumber: st,
          weightKg: baseWeight,
          reps: 8 + ((i + st) % 5),
          completed: true,
        })
        totalSets += 1
      }
    }
    setsBySessionId.set(id, sessSets)
  }

  const runLegacy = () => {
    let badgeCount = 0
    for (const s of sessions) {
      const res = evaluateSessionPRs(
        s.startedAt,
        setsBySessionId.get(s.id) ?? [],
        sessions,
        setsBySessionId,
        exerciseMap,
        s.id,
      )
      badgeCount += Object.keys(res.prBySetId).length
    }
    return badgeCount
  }

  const runSinglePass = () => {
    const { prBySessionId } = evaluateAllSessionPRs(sessions, setsBySessionId, exerciseMap)
    let badgeCount = 0
    for (const s of sessions) {
      badgeCount += Object.keys(prBySessionId[s.id]?.prBySetId ?? {}).length
    }
    return badgeCount
  }

  // Warmup
  const legacyCount = runLegacy()
  const singleCount = runSinglePass()
  assert(
    legacyCount === singleCount,
    `PR badge parity mismatch: legacy=${legacyCount} singlePass=${singleCount}`,
  )

  const ITERATIONS = 5
  const legacyTimes = []
  const singleTimes = []
  for (let it = 0; it < ITERATIONS; it += 1) {
    const t0 = performance.now()
    runLegacy()
    legacyTimes.push(performance.now() - t0)

    const t1 = performance.now()
    runSinglePass()
    singleTimes.push(performance.now() - t1)
  }

  const legacyMed = median(legacyTimes)
  const singleMed = median(singleTimes)
  const speedup = legacyMed / singleMed
  console.log(`  dataset: ${SESSION_COUNT} sessions | ${totalSets} working sets | ${legacyCount} PR badges (100% identical)`)
  console.log(`  legacy O(N^2) median: ${legacyMed.toFixed(2)} ms | single-pass O(N) median: ${singleMed.toFixed(2)} ms | speedup: ${speedup.toFixed(1)}x`)
  assert(speedup > 5, `expected speedup > 5x, got ${speedup.toFixed(2)}x`)
}

async function runMutationProof() {
  console.log('\n=== 4. 7/7 Mutation-Kill Proof (isolated tmpdir) ===')
  assert(existsSync(rustBin), `Rust release binary not found at ${rustBin}`)
  const oxlintBin = join(webBuildDir, 'node_modules/.bin/oxlint')
  const tscBin = join(webBuildDir, 'node_modules/.bin/tsc')
  assert(existsSync(oxlintBin), `oxlint binary not found at ${oxlintBin}`)
  assert(existsSync(tscBin), `tsc binary not found at ${tscBin}`)

  const backupMod = await import(pathToFileURL(join(webBuildDir, 'src/core/backup.ts')).href)
  const parityMod = await import(pathToFileURL(join(webBuildDir, 'src/core/parityContracts.ts')).href)
  const archMod = await import(pathToFileURL(join(webBuildDir, 'src/architectureContracts.ts')).href)
  const catalogMod = await import(pathToFileURL(join(webBuildDir, 'src/modules/workouts/talktofitCatalog.ts')).href)

  const rawDump = execFileSync(rustBin, ['--dump-contracts'], {
    encoding: 'utf-8',
    maxBuffer: 10 * 1024 * 1024,
  })
  const baselineDump = JSON.parse(rawDump)
  const rawCatalog = JSON.parse(
    readFileSync(join(webAppDir, 'public/talktofit-data/catalog.json'), 'utf-8'),
  )
  const webCatalog = catalogMod.buildCatalogExercisesFromRaw(rawCatalog)

  const tempDir = mkdtempSync(join(tmpdir(), 'ironpulse-audit-'))
  try {
    const results = []
    const record = (id, label, killed, detail) => {
      results.push({ id, label, killed, detail })
      console.log(`  [${killed ? 'KILLED' : 'SURVIVED'}] ${id}: ${label} — ${detail}`)
    }

    // M1: unit: "lbs" backup JSON rejected by Rust CLI AND Web parseBackupPayload
    const badBackup = JSON.stringify({
      version: 2,
      exportedAt: '2026-12-27T00:00:00.000Z',
      unit: 'lbs',
      data: { exercises: [], routines: [], sessions: [], sets: [], preferences: [] },
    })
    const badBackupPath = join(tempDir, 'bad-lbs.json')
    writeFileSync(badBackupPath, badBackup)
    let rustRejected = false
    try {
      execFileSync(rustBin, ['--verify-import', badBackupPath], { stdio: 'pipe' })
    } catch {
      rustRejected = true
    }
    let webRejected = false
    try {
      backupMod.parseBackupPayload(badBackup)
    } catch {
      webRejected = true
    }
    record('M1', 'unit: "lbs" backup JSON', rustRejected && webRejected, `rustRejected=${rustRejected}, webRejected=${webRejected}`)

    // M2: window.confirm() rejected by oxlint
    const m2Path = join(tempDir, 'm2.ts')
    writeFileSync(m2Path, 'window.confirm("Discard?");\n')
    let m2Killed = false
    let m2Detail = ''
    try {
      execFileSync(oxlintBin, ['-c', join(webAppDir, '.oxlintrc.json'), m2Path], { encoding: 'utf-8', stdio: 'pipe' })
    } catch (err) {
      const out = `${err.stdout ?? ''}\n${err.stderr ?? ''}`
      m2Killed = out.includes('no-alert')
      m2Detail = m2Killed ? 'oxlint eslint(no-alert)' : out.trim().split('\n')[0]
    }
    record('M2', 'window.confirm("Discard?")', m2Killed, m2Detail)

    // M3: any + @ts-ignore rejected by oxlint
    const m3Path = join(tempDir, 'm3.ts')
    writeFileSync(m3Path, '// @ts-ignore\nexport const x: any = 1;\n')
    let m3Killed = false
    let m3Detail = ''
    try {
      execFileSync(oxlintBin, ['-c', join(webAppDir, '.oxlintrc.json'), m3Path], { encoding: 'utf-8', stdio: 'pipe' })
    } catch (err) {
      const out = `${err.stdout ?? ''}\n${err.stderr ?? ''}`
      const hasAny = out.includes('no-explicit-any')
      const hasIgnore = out.includes('ban-ts-comment')
      m3Killed = hasAny && hasIgnore
      m3Detail = `no-explicit-any=${hasAny}, ban-ts-comment=${hasIgnore}`
    }
    record('M3', 'any + @ts-ignore', m3Killed, m3Detail)

    // M4: routineId: undefined rejected by tsc under exactOptionalPropertyTypes
    const m4Path = join(tempDir, 'm4.ts')
    const m4CfgPath = join(tempDir, 'tsconfig.json')
    const typesImportPath = join(webBuildDir, 'src/modules/workouts/types').replaceAll('\\', '/')
    writeFileSync(
      m4Path,
      `import type { WorkoutSession } from '${typesImportPath}'\nexport const bad: WorkoutSession = {\n  id: 's1',\n  date: '2026-12-27',\n  routineName: 'Push',\n  startedAt: 1,\n  routineId: undefined,\n}\n`,
    )
    writeFileSync(
      m4CfgPath,
      JSON.stringify({
        extends: join(webBuildDir, 'tsconfig.app.json'),
        compilerOptions: { noEmit: true, types: [] },
        include: [m4Path],
      }),
    )
    let m4Killed = false
    let m4Detail = ''
    try {
      execFileSync(tscBin, ['-p', m4CfgPath, '--pretty', 'false'], { encoding: 'utf-8', stdio: 'pipe' })
    } catch (err) {
      const out = `${err.stdout ?? ''}\n${err.stderr ?? ''}`
      m4Killed = out.includes('TS2375')
      m4Detail = m4Killed ? 'tsc TS2375 (exactOptionalPropertyTypes)' : out.trim().split('\n')[0]
    }
    record('M4', 'WorkoutSession { routineId: undefined }', m4Killed, m4Detail)

    // M5: Drift bb-bench-press weightIncrementKg 2.5 -> 5.0
    const m5Dump = structuredClone(baselineDump)
    const bench = m5Dump.starters.find((e) => e.id === 'bb-bench-press')
    assert(Boolean(bench), 'bb-bench-press starter missing in Rust dump')
    bench.defaultProgression.weightIncrementKg = 5.0
    const m5Res = parityMod.verifyCrossRuntimeParity(m5Dump, webCatalog)
    record('M5', 'bb-bench-press weightIncrementKg 2.5 -> 5.0', !m5Res.ok, m5Res.mismatches.join('; '))

    // M6: Drift workoutsCsvHeader weight_kg -> weight_lbs
    const m6Dump = structuredClone(baselineDump)
    m6Dump.workoutsCsvHeader = m6Dump.workoutsCsvHeader.replace('weight_kg', 'weight_lbs')
    const m6Res = parityMod.verifyCrossRuntimeParity(m6Dump, webCatalog)
    record('M6', 'workoutsCsvHeader weight_kg -> weight_lbs', !m6Res.ok, m6Res.mismatches.join('; '))

    // M7: Tailwind + banned purple hex + core -> components boundary violation
    const m7Res = archMod.verifyArchitectureContracts({
      rootDir: webAppDir,
      extraCssSnippets: ['@tailwind utilities; .x { color: #8b5cf6; }'],
      extraImportEdges: [{ from: 'src/core/x.ts', specifier: '../components/RestTimerBar' }],
    })
    record(
      'M7',
      '@tailwind + #8b5cf6 + core->components edge',
      !m7Res.ok && m7Res.violations.length === 3,
      `${m7Res.violations.length} violations`,
    )

    const killedCount = results.filter((r) => r.killed).length
    console.log(`  TOTAL mutations killed: ${killedCount}/${results.length}`)
    assert(killedCount === 7, `expected 7/7 mutations killed, got ${killedCount}/7`)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}

async function main() {
  console.log('IronPulse kg Empirical Audit')
  runContextAudit()
  runBundleAudit()
  await runPrBenchmark()
  await runMutationProof()
  console.log('\nALL EMPIRICAL AUDIT ASSERTIONS PASSED.')
}

main().catch((err) => {
  console.error(`\n${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
})
