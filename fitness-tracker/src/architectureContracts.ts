import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const BANNED_PURPLE_HEX = /#(?:6d28d9|7c3aed|8b5cf6|9333ea|a855f7|c084fc|a78bfa|5b21b6)\b/i

function walkFiles(dir: string, exts: string[]): string[] {
  if (!existsSync(dir)) return []
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts))
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full)
    }
  }
  return out
}

export interface ArchitectureCheckOptions {
  rootDir: string
  extraCssSnippets?: string[]
  extraImportEdges?: Array<{ from: string; specifier: string }>
}

export function verifyArchitectureContracts(opts: ArchitectureCheckOptions): {
  ok: boolean
  violations: string[]
} {
  const { rootDir, extraCssSnippets = [], extraImportEdges = [] } = opts
  const violations: string[] = []

  // 1. Vanilla CSS invariants: no Tailwind, no purple/violet, core tokens present
  const cssFiles = walkFiles(join(rootDir, 'src'), ['.css'])
  for (const file of cssFiles) {
    const css = readFileSync(file, 'utf-8')
    if (/@tailwind\b/i.test(css)) violations.push(`tailwind directive in ${file}`)
    if (BANNED_PURPLE_HEX.test(css)) violations.push(`banned purple/violet color in ${file}`)
  }
  for (const snippet of extraCssSnippets) {
    if (/@tailwind\b/i.test(snippet)) violations.push('tailwind directive in extra CSS snippet')
    if (BANNED_PURPLE_HEX.test(snippet)) violations.push('banned purple/violet color in extra CSS snippet')
  }

  const tokensPath = join(rootDir, 'src/styles/tokens.css')
  if (existsSync(tokensPath)) {
    const tokensCss = readFileSync(tokensPath, 'utf-8')
    for (const token of ['--bg-app', '--emerald', '--amber', '--text-primary']) {
      if (!tokensCss.includes(token)) violations.push(`missing CSS token ${token} in tokens.css`)
    }
  }

  // 2. Domain import boundaries
  const checkEdge = (relFrom: string, spec: string) => {
    const normalized = relFrom.replaceAll('\\', '/')
    if (normalized.startsWith('src/core/') && (spec.includes('/components/') || spec.includes('components/'))) {
      violations.push(`boundary violation: ${normalized} imports ${spec}`)
    }
    if (normalized.startsWith('src/modules/nutrition/') && spec.includes('workouts/components/')) {
      violations.push(`boundary violation: ${normalized} imports ${spec}`)
    }
    if (normalized.startsWith('src/modules/workouts/') && spec.includes('nutrition/components/')) {
      violations.push(`boundary violation: ${normalized} imports ${spec}`)
    }
  }

  const codeFiles = walkFiles(join(rootDir, 'src'), ['.ts', '.tsx'])
  const importRe = /(?:from|import)\s+['"]([^'"]+)['"]/g
  for (const file of codeFiles) {
    const relFrom = file.slice(rootDir.length + 1)
    const content = readFileSync(file, 'utf-8')
    let match: RegExpExecArray | null
    while ((match = importRe.exec(content)) !== null) {
      const spec = match[1]
      if (spec) checkEdge(relFrom, spec)
    }
  }
  for (const edge of extraImportEdges) {
    checkEdge(edge.from, edge.specifier)
  }

  // 3. Bundle & asset efficiency invariants
  if (existsSync(join(rootDir, 'src/modules/workouts/talktofitCatalog.json'))) {
    violations.push('duplicate 412 KB src/modules/workouts/talktofitCatalog.json must not exist')
  }
  for (const rel of [
    'src/modules/workouts/builtInMedia.ts',
    'src/modules/workouts/builtInAnimatedMedia.ts',
  ]) {
    const full = join(rootDir, rel)
    if (existsSync(full) && readFileSync(full, 'utf-8').includes('?inline')) {
      violations.push(`${rel} must not use ?inline (bloats eager startup JS)`)
    }
  }

  // 4. PWA & third-party MIT license invariants
  const viteConfig = join(rootDir, 'vite.config.ts')
  if (existsSync(viteConfig)) {
    const cfg = readFileSync(viteConfig, 'utf-8')
    if (!cfg.includes('VITE_BASE_PATH')) violations.push('vite.config.ts must honor VITE_BASE_PATH')
    if (!cfg.includes('talktofit-data/**')) violations.push('vite.config.ts must ignore talktofit-data/** in precache globs')
  }
  for (const icon of [
    'public/icon-192.png',
    'public/icon-512.png',
    'public/icon-512-maskable.png',
    'public/apple-touch-icon.png',
  ]) {
    if (!existsSync(join(rootDir, icon))) {
      violations.push(`missing required phone PWA icon: ${icon}`)
    }
  }
  for (const lic of [
    'public/talktofit-data/TALKTOFIT-LICENSE.txt',
    'public/talktofit-data/PROVENANCE.md',
    'public/talktofit-data/equipment/gym3d-LICENSE.txt',
  ]) {
    if (!existsSync(join(rootDir, lic))) {
      violations.push(`missing required third-party attribution file: ${lic}`)
    }
  }

  return { ok: violations.length === 0, violations }
}
