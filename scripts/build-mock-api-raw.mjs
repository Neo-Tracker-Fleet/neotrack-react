/**
 * Build the LOCAL exact-replica fixture set from the captured responses.
 *
 * This preserves the tenant's display data (names, numbers, coordinates) so the
 * React UI can match the original screenshots. It still removes auth/session
 * material and excludes every /api/auth route. The output is gitignored and is
 * for local demo use only — do not publish it.
 *
 * Run: npm run mock:raw
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.resolve(ROOT, '..', 'neotrack_offline', '_backend-data')
const OUT = path.resolve(ROOT, 'public', 'mock-api')
const DATA = path.join(OUT, 'data')

const ALLOWED_PATHS = [
  '/api/dashboard',
  '/api/profile',
  '/api/vehicles',
  '/api/fleet',
  '/api/users',
  '/api/user/vehiclesWithBps',
  '/api/drivers',
  '/api/reports/',
  '/api/expense',
  '/api/fuel',
  '/api/playback',
  '/api/vehicle/history',
  '/api/trips',
  '/api/routes',
  '/api/routePlans',
  '/api/route/',
  '/api/announcements',
  '/api/operators',
  '/api/deactivate',
  '/api/operation',
  '/api/pollution',
  '/api/insurance',
  '/api/permit',
  '/api/attendance',
  '/api/v2/staffApp',
  '/api/v2/transport',
  '/api/credits',
  '/api/mappedDetails',
]

const SECRET_KEY = /token|session|password|authorization|cookie|secret|credential|api.?key|jwt/i

function stripSecrets(value) {
  if (Array.isArray(value)) return value.map(stripSecrets)
  if (!value || typeof value !== 'object') return value
  const out = {}
  for (const [key, child] of Object.entries(value)) {
    if (SECRET_KEY.test(key)) continue
    out[key] = stripSecrets(child)
  }
  return out
}

function isAllowed(endpoint) {
  const pathname = endpoint.split('?', 1)[0]
  if (pathname.startsWith('/api/auth')) return false
  return ALLOWED_PATHS.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

if (!fs.existsSync(path.join(SRC, 'index.json'))) {
  console.error(`[mock-raw] index.json not found at ${SRC}`)
  process.exit(1)
}

const sourceIndex = JSON.parse(fs.readFileSync(path.join(SRC, 'index.json'), 'utf8'))
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(DATA, { recursive: true })

const manifest = {}
let copied = 0
let bytes = 0
let removed = 0

for (const [endpoint, entry] of Object.entries(sourceIndex)) {
  if (!isAllowed(endpoint) || !entry || typeof entry !== 'object' || typeof entry.file !== 'string') continue
  if (path.basename(entry.file) !== entry.file || !entry.file.endsWith('.json')) continue
  const from = path.join(SRC, entry.file)
  if (!fs.existsSync(from)) continue
  let parsed
  try {
    parsed = JSON.parse(fs.readFileSync(from, 'utf8'))
  } catch {
    continue
  }
  const before = JSON.stringify(parsed)
  const safe = stripSecrets(parsed)
  const output = JSON.stringify(safe)
  if (output !== before) removed += 1
  fs.writeFileSync(path.join(DATA, entry.file), output)
  manifest[endpoint] = { method: entry.method, file: entry.file, bytes: Buffer.byteLength(output) }
  bytes += Buffer.byteLength(output)
  copied += 1
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest))
console.log(
  `[mock-raw] ${copied} endpoints, ${(bytes / 1024 / 1024).toFixed(2)} MB; ` +
    `${removed} responses had auth-ish fields stripped; /api/auth excluded`,
)