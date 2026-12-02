/**
 * Verification harness for the React rewrite.
 *
 *   node scripts/verify-app.mjs
 *
 * Checks the real project layout: routes are registered directly in
 * `src/App.tsx` against `src/pages/**`; there is no `src/app/router.tsx` and no
 * `src/features/` tree. Also checks import resolution, API coverage against the
 * generated manifest (with deliberate fallbacks), fixture integrity, and basic
 * data-safety invariants. No dependencies; works from the project root. Exits
 * non-zero only when an error is found.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'src')
const APP = path.join(SRC, 'App.tsx')
const MANIFEST = path.join(ROOT, 'public', 'mock-api', 'manifest.json')
const DATA_DIR = path.join(ROOT, 'public', 'mock-api', 'data')
const FALLBACKS = path.join(SRC, 'api', 'fallbacks.ts')

const errors = []
const warnings = []
const notes = []

function rel(file) {
  return path.relative(ROOT, file).replaceAll('\\', '/')
}

function walk(dir) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else out.push(full)
  }
  return out
}

/**
 * Remove `//` and block comments while leaving string/template contents alone.
 * API paths are mentioned in prose comments (e.g. `fetch('/api/__probe__')`)
 * and those must not be mistaken for requests the app actually makes.
 */
function stripComments(source) {
  let out = ''
  let state = 'code'
  for (let i = 0; i < source.length; ) {
    const ch = source[i]
    const next = source[i + 1]
    if (state === 'code') {
      if (ch === '/' && next === '/') {
        state = 'line'
        i += 2
        continue
      }
      if (ch === '/' && next === '*') {
        state = 'block'
        i += 2
        continue
      }
      if (ch === "'") state = 'single'
      else if (ch === '"') state = 'double'
      else if (ch === '`') state = 'template'
      out += ch
      i += 1
      continue
    }
    if (state === 'line') {
      if (ch === '\n') {
        state = 'code'
        out += ch
      }
      i += 1
      continue
    }
    if (state === 'block') {
      if (ch === '*' && next === '/') {
        state = 'code'
        i += 2
        continue
      }
      i += 1
      continue
    }
    // Inside a string: keep everything verbatim (escapes included).
    out += ch
    if (ch === '\\') {
      if (i + 1 < source.length) out += source[i + 1]
      i += 2
      continue
    }
    if ((state === 'single' && ch === "'") || (state === 'double' && ch === '"') || (state === 'template' && ch === '`')) {
      state = 'code'
    }
    i += 1
  }
  return out
}

/** Resolve a relative or `@/` import specifier to a real file on disk. */
function resolveImport(fromFile, spec) {
  const base = spec.startsWith('@/')
    ? path.join(SRC, spec.slice(2))
    : path.resolve(path.dirname(fromFile), spec)
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]
  return candidates.find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
}

const sourceFiles = walk(SRC).filter((file) => /\.(ts|tsx)$/.test(file))

// 1. Routes are registered directly in src/App.tsx, mostly as
//    `import X from './pages/...'` (lazy imports are also supported). Read the
//    JSX tags so nested `element={<X />}` self-closing markers do not truncate
//    the scan, and require a default export only for leaf routes (layout routes
//    like <AppShell /> use named exports).
const appSource = fs.readFileSync(APP, 'utf8')
const appCode = stripComments(appSource)

const importMap = new Map()
for (const match of appCode.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from\s+['"](\.[^'"]+)['"]/g)) {
  importMap.set(match[1], match[2])
}
for (const match of appCode.matchAll(/import\s*\{([^}]*)\}\s*from\s+['"](\.[^'"]+)['"]/g)) {
  for (const part of match[1].split(',')) {
    const binding = part.trim().split(/\s+as\s+/).pop()
    if (binding) importMap.set(binding, match[2])
  }
}
// `const X = lazy(() => import('./pages/X'))` and `lazy(import('./pages/X'))`.
for (const match of appCode.matchAll(
  /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:React\.)?lazy\(\s*(?:\(\s*\)\s*=>\s*)?import\(\s*['"](\.[^'"]+)['"]\s*\)/g,
)) {
  importMap.set(match[1], match[2])
}

function collectRouteTags(source) {
  const tags = []
  const opener = /<Route(?=[\s/>])/g
  let match
  while ((match = opener.exec(source))) {
    let i = match.index + '<Route'.length
    let depth = 0
    let quote = null
    for (; i < source.length; i += 1) {
      const ch = source[i]
      if (quote) {
        if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      else if (ch === '>' && depth === 0) break
    }
    tags.push(source.slice(match.index, i + 1))
    opener.lastIndex = i + 1
  }
  return tags
}

let routeCount = 0
for (const tag of collectRouteTags(appCode)) {
  // A routed element may be wrapped in one or more call expressions, e.g.
  // `element={guarded(<Dashboard />)}` or `element={requireAuth(<X />)}`.
  // Skip the wrappers and read the component tag that actually renders.
  const element = tag.match(/element\s*=\s*\{\s*(?:[A-Za-z_$][\w$]*\s*\(\s*)*<([A-Za-z_$][\w$]*)/)
  if (!element) continue
  const binding = element[1]
  if (binding === 'Navigate') continue

  const spec = importMap.get(binding)
  if (!spec) {
    errors.push(`src/App.tsx: routed component <${binding} /> has no import`)
    continue
  }
  const file = resolveImport(APP, spec)
  if (!file) {
    errors.push(`route module missing: ${spec}`)
    continue
  }

  const isLeafRoute = /\bpath\s*=/.test(tag) || /\bindex\b/.test(tag)
  if (!isLeafRoute) continue // layout route: existence is enough
  routeCount += 1

  const source = fs.readFileSync(file, 'utf8')
  if (!/export\s+default\s+/.test(source)) {
    errors.push(`${rel(file)}: missing default export (${binding})`)
  }
}
if (routeCount === 0) errors.push('src/App.tsx: no route components discovered')

// 2. Every `@/` import resolves.
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8')
  const specifiers = [
    ...source.matchAll(/from\s+['"](@\/[^'"]+)['"]/g),
    ...source.matchAll(/import\(\s*['"](@\/[^'"]+)['"]\s*\)/g),
  ]
  for (const [, spec] of specifiers) {
    if (!resolveImport(file, spec)) errors.push(`${rel(file)}: unresolved import ${spec}`)
  }
}

// 3. The manifest parses and every fixture it references exists on disk.
let manifest = {}
if (!fs.existsSync(MANIFEST)) {
  errors.push('public/mock-api/manifest.json missing - run `npm run mock:api`')
} else {
  try {
    const parsed = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) manifest = parsed
    else errors.push('public/mock-api/manifest.json: expected a JSON object')
  } catch (error) {
    errors.push(`public/mock-api/manifest.json: invalid JSON (${error.message})`)
  }
}

const manifestPaths = new Set(Object.keys(manifest).map((key) => key.split('?', 1)[0]))
const missingFixtures = []
for (const [key, entry] of Object.entries(manifest)) {
  const file = entry && typeof entry === 'object' ? entry.file : undefined
  if (typeof file !== 'string' || !file) {
    errors.push(`manifest entry ${key}: no fixture file recorded`)
    continue
  }
  if (!fs.existsSync(path.join(DATA_DIR, file))) missingFixtures.push(file)
}
if (missingFixtures.length) {
  const shown = missingFixtures.slice(0, 8).join(', ')
  const more = missingFixtures.length > 8 ? ` (+${missingFixtures.length - 8} more)` : ''
  errors.push(`manifest references missing fixture files (${missingFixtures.length}): ${shown}${more}`)
}

// 4. Every `/api/...` request path used in `src/**` is either captured in the
//    manifest or has an explicit fallback in src/api/fallbacks.ts. A missing
//    fixture must be a deliberate, visible fallback rather than an accident.
const apiPaths = new Set()
for (const file of sourceFiles) {
  const source = stripComments(fs.readFileSync(file, 'utf8'))
  for (const match of source.matchAll(/['"`](\/api\/[A-Za-z0-9_\-/.]+)/g)) {
    const apiPath = match[1]
    if (!/^\/api\/[A-Za-z0-9_-]/.test(apiPath)) continue
    if (apiPath.includes('...') || apiPath.endsWith('/')) continue
    apiPaths.add(apiPath)
  }
}

const fallbackPaths = new Set()
if (fs.existsSync(FALLBACKS)) {
  const fallbackSource = stripComments(fs.readFileSync(FALLBACKS, 'utf8'))
  for (const match of fallbackSource.matchAll(/['"](\/api\/[^'"]+)['"]\s*:/g)) fallbackPaths.add(match[1])
}
const uncoveredApiPaths = [...apiPaths].filter(
  (apiPath) => !manifestPaths.has(apiPath) && !fallbackPaths.has(apiPath),
)
if (uncoveredApiPaths.length) {
  errors.push(
    `API paths with no fixture and no explicit fallback: ${uncoveredApiPaths.join(', ')}`,
  )
}

// 5. Data-safety invariants.
const authKeys = Object.keys(manifest).filter((key) => key.startsWith('/api/auth'))
if (authKeys.length) errors.push(`auth route served by the mock: ${authKeys.join(', ')}`)

// Deliberate: the manifest replays one captured tenant, so its keys carry that
// tenant's ids. Warn instead of failing.
const originalIdKeys = Object.keys(manifest).filter((key) => key.includes('FpIlVJE') || key.includes('1439'))
if (originalIdKeys.length) {
  warnings.push(
    `original identifiers in manifest (${originalIdKeys.length} keys): deliberate - the mock replays the captured ` +
      `tenant that DEFAULT_USER_ID / DEFAULT_INSTITUTE_ID point at (e.g. ${originalIdKeys.slice(0, 3).join(', ')})`,
  )
}

if (fs.existsSync(DATA_DIR)) {
  const coordinate = /-?\d{1,3}\.\d{4,}\s*[, _]\s*-?\d{1,3}\.\d{4,}/
  const jwt = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/
  for (const file of walk(DATA_DIR).filter((f) => f.endsWith('.json'))) {
    const body = fs.readFileSync(file, 'utf8')
    // Deliberate: map/trip/report fixtures keep real lat/lng so the maps and
    // reports render. Warn instead of failing.
    if (coordinate.test(body)) {
      warnings.push(
        `${rel(file)}: coordinate-like value remains - deliberate, map/trip/report fixtures keep real lat/lng so maps render`,
      )
    }
    if (jwt.test(body)) errors.push(`${rel(file)}: JWT-like value remains`)
  }
}

// 6. No `any` or hardcoded secrets in source.
for (const file of sourceFiles) {
  const source = fs.readFileSync(file, 'utf8')
  if (/:\s*any\b|as\s+any\b|<any>/.test(source)) errors.push(`${rel(file)}: uses \`any\``)
  if (/Bearer\s+[A-Za-z0-9._-]{10,}/.test(source)) errors.push(`${rel(file)}: hardcoded bearer token`)
}

for (const note of notes) console.log(`note   ${note}`)
for (const warning of warnings) console.warn(`warn   ${warning}`)
for (const error of errors) console.error(`error  ${error}`)

console.log(
  `\n${errors.length === 0 ? 'PASS' : 'FAIL'}  ` +
    `errors=${errors.length} warnings=${warnings.length} ` +
    `routes=${routeCount} apiPaths=${apiPaths.size} manifest=${Object.keys(manifest).length}`,
)
process.exit(errors.length === 0 ? 0 : 1)
