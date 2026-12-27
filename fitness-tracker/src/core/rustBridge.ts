import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

function newestMtimeMs(path: string): number {
  if (!existsSync(path)) return 0
  const st = statSync(path)
  if (!st.isDirectory()) return st.mtimeMs
  let newest = st.mtimeMs
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const childMtime = newestMtimeMs(join(path, entry.name))
    if (childMtime > newest) newest = childMtime
  }
  return newest
}

/**
 * Ensures the native Rust release binary exists and is newer than `src/`, `Cargo.toml`,
 * and the shared `public/talktofit-data/catalog.json` before cross-runtime tests execute it.
 */
export function ensureFreshRustBinary(): string {
  const rustDir = resolve(process.cwd(), '../fitness-tracker-rs')
  const binPath = join(rustDir, 'target/release/ironpulse-kg')
  const newestInput = Math.max(
    newestMtimeMs(join(rustDir, 'src')),
    newestMtimeMs(join(rustDir, 'Cargo.toml')),
    newestMtimeMs(resolve(process.cwd(), 'public/talktofit-data/catalog.json')),
  )

  if (!existsSync(binPath) || statSync(binPath).mtimeMs < newestInput) {
    execFileSync('cargo', ['build', '--release'], { cwd: rustDir, stdio: 'inherit' })
  }
  return binPath
}
