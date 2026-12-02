/**
 * Build local demo fixtures from selected captured API responses.
 *
 * This intentionally does NOT copy the capture directory wholesale: auth routes
 * are excluded, personal fields/precise coordinates are removed, identity
 * fields and endpoint query IDs are pseudonymized, and free-form text is
 * omitted. The source tree is read-only. Generated files live under public/.
 *
 * Run: npm run mock:api
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.resolve(ROOT, '..', 'neotrack_offline', '_backend-data')
const OUT = path.resolve(ROOT, 'public', 'mock-api')
const DATA = path.join(OUT, 'data')

// Only include API families used by the reconstructed app. In particular, do
// not serve /api/auth/session or unrelated captures from the static app.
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

const SECRET_KEY = /token|secret|password|authorization|cookie|session|credential|api.?key|jwt/i
const PRIVATE_KEY = /phone|mobile|telephone|contact.?no|secondary|drivernumber|emergency|guardian|parent|email|mail|address|dob|birth|admission|rfid|uhf|student.?class|student.?section|class.?name|section.?name|^section$|userclass|userdetails|gender|image|photo|avatar|salary|account.?no|institute.?name|institution.?name|sch.?name|school.?name|registration|reg.?no|reg.?authority|policy|permit|pucc|chassis|engine.?no|owner/i
const COORDINATE_KEY = /^(lat|lon|lng|latitude|longitude|gps|coordinates?|bp.?lat|bp.?lng)$|(lat|lng|lon)$/i
const NAME_KEY = /name/i
const FREE_TEXT_KEY = /^(message|msg|description|remarks?|notes?|comment|text|content|body|subject|title)$/i
const IDENTITY_KEY = /^(user|client|tracker|vehicle|route|ins|institute).*id$|^id$/i
const EMAIL_VALUE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const JWT_VALUE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g
const PHONE_VALUE = /\b\+?\d[\d ()-]{8,}\d\b/g
/** "10.93396660, 76.97957160" or "10.91666990_76.97390660". */
const COORD_VALUE = /-?\d{1,3}\.\d{4,}\s*[, _]\s*-?\d{1,3}\.\d{4,}/g

if (!fs.existsSync(path.join(SRC, 'index.json'))) {
  console.error(`[mock-api] index.json not found at ${SRC}`)
  process.exit(1)
}

const sourceIndex = JSON.parse(fs.readFileSync(path.join(SRC, 'index.json'), 'utf8'))
if (!sourceIndex || typeof sourceIndex !== 'object' || Array.isArray(sourceIndex)) {
  console.error('[mock-api] index.json must contain an object')
  process.exit(1)
}

const identityMaps = new Map()
const nameMap = new Map()
const nameCounters = new Map()
const pseudonymSalt = createHash('sha256')
  .update(`${process.pid}:${Date.now()}:${Math.random()}`)
  .digest('hex')
let redactedFields = 0
let anonymizedNames = 0

function pseudonym(namespace, value) {
  const original = String(value)
  let map = identityMaps.get(namespace)
  if (!map) {
    map = new Map()
    identityMaps.set(namespace, map)
  }
  if (!map.has(original)) {
    const digest = createHash('sha256')
      .update(`${pseudonymSalt}:${namespace}:${original}`)
      .digest('hex')
      .slice(0, 12)
    map.set(original, `demo-${namespace}-${digest}`)
  }
  return map.get(original)
}

function namePrefix(key, parentKey = '') {
  const normalized = key.toLowerCase()
  const context = parentKey.toLowerCase()
  if (
    normalized.includes('institute') ||
    normalized.includes('school') ||
    normalized.includes('sch') ||
    (normalized === 'name' && context.includes('usersmeta'))
  ) {
    return 'Institute'
  }
  if (normalized.includes('route')) return 'Route'
  if (normalized.includes('driver')) return 'Driver'
  if (normalized.includes('vehicle') || normalized.includes('tracker') || normalized.includes('short')) {
    return 'Vehicle'
  }
  if (normalized.includes('stop') || normalized.includes('bp')) return 'Stop'
  if (normalized.includes('parent') || normalized.includes('guardian') || normalized.includes('student') || normalized.includes('user')) {
    return 'User'
  }
  return 'Record'
}

function demoName(value, key = 'name', parentKey = '') {
  const original = String(value)
  if (!nameMap.has(original)) {
    const prefix = namePrefix(key, parentKey)
    const next = (nameCounters.get(prefix) ?? 0) + 1
    nameCounters.set(prefix, next)
    nameMap.set(original, `${prefix} ${next}`)
  }
  anonymizedNames += 1
  return nameMap.get(original)
}

function identityNamespace(key, parentKey = '') {
  const normalized = key.toLowerCase()
  if (/^(ins|institute).*id$/.test(normalized)) return 'institute'
  if (/^route.*id$/.test(normalized)) return 'route'
  if (/^(tracker|vehicle|client).*id$/.test(normalized)) return 'vehicle'
  if (/^(user|driver|loginuser|createdby|updatedby).*id$/.test(normalized)) return 'user'
  if (/^(branch|branches|createdby|updatedby)$/i.test(normalized)) return 'user'
  if (/^(bp|stop).*id$/.test(normalized)) return 'stop'
  if (/^trip.*id$/.test(normalized)) return 'trip'
  if (normalized === 'id') {
    const parent = parentKey.toLowerCase()
    if (parent.includes('route')) return 'route'
    if (parent.includes('vehicle') || parent.includes('tracker')) return 'vehicle'
    if (parent.includes('institute')) return 'institute'
    if (parent.includes('stop') || parent.includes('bp')) return 'stop'
    if (parent.includes('trip')) return 'trip'
    return 'record'
  }
  if (/^(uid|user_id|studentid|staffid)$/i.test(normalized)) return 'user'
  return null
}

function cleanString(value) {
  return value
    .replace(EMAIL_VALUE, '[redacted]')
    .replace(JWT_VALUE, '[redacted]')
    .replace(PHONE_VALUE, '[redacted]')
    .replace(COORD_VALUE, '[redacted]')
}

function sanitize(value, parentKey = '') {
  if (Array.isArray(value)) {
    const primitive = value.every((item) => typeof item === 'string' || typeof item === 'number')
    if (primitive && /^(vehicles|trackers|trackerids|vehicleids)$/i.test(parentKey)) {
      return value.map((item) => pseudonym('vehicle', item))
    }
    if (primitive && /^(users|userids|driverids|branch|branches)$/i.test(parentKey)) {
      return value.map((item) => pseudonym('user', item))
    }
    if (/^(groupid|staffclassid|rfid|uhf)$/i.test(parentKey)) {
      redactedFields += value.length
      return []
    }
    return value.map((item) => sanitize(item, parentKey))
  }
  if (value === null || typeof value !== 'object') {
    if (typeof value !== 'string') return value
    if (NAME_KEY.test(parentKey)) return demoName(value, parentKey)
    return cleanString(value)
  }

  const output = {}
  const descriptor = /^columns$/i.test(parentKey)
  for (const [key, child] of Object.entries(value)) {
    // Table column descriptors are field metadata, not personal data.
    if (descriptor && /^(uid|name|type)$/i.test(key)) {
      output[key] = child
      continue
    }
    if (SECRET_KEY.test(key) || PRIVATE_KEY.test(key) || COORDINATE_KEY.test(key) || /^(groupid|staffclassid)$/i.test(key)) {
      redactedFields += 1
      continue
    }

    const namespace = identityNamespace(key, parentKey)
    if (namespace && (typeof child === 'string' || typeof child === 'number')) {
      output[key] = pseudonym(namespace, child)
      continue
    }

    // Keep only a coarse state label from this captured status field. Never
    // publish the captured duration or arbitrary text accompanying it.
    if (/^usermessage$/i.test(key) && typeof child === 'string') {
      const state = child.match(/offline|moving|stopped|online/i)?.[0]
      if (state) output[key] = state[0].toUpperCase() + state.slice(1).toLowerCase()
      redactedFields += 1
      continue
    }

    if (NAME_KEY.test(key) && typeof child === 'string' && child.length > 0) {
      output[key] = demoName(child, key, parentKey)
      continue
    }
    if (FREE_TEXT_KEY.test(key)) {
      // Free-form content can contain names, contact details, or credentials.
      redactedFields += 1
      continue
    }
    output[key] = sanitize(child, key)
  }
  return output
}

function isAllowed(endpoint) {
  const pathname = endpoint.split('?', 1)[0]
  return ALLOWED_PATHS.some((prefix) =>
    prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

function sanitizeEndpoint(endpoint) {
  const [pathname, query = ''] = endpoint.split('?', 2)
  if (!query) return pathname
  const params = new URLSearchParams(query)
  for (const [key, value] of params.entries()) {
    const namespace = identityNamespace(key)
    if (namespace) params.set(key, String(pseudonym(namespace, value)))
  }
  params.sort()
  return `${pathname}?${params.toString()}`
}

function assertSanitized(value, endpoint, trail = '$') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertSanitized(item, endpoint, `${trail}[${index}]`))
    return
  }
  if (!value || typeof value !== 'object') {
    if (typeof value === 'string') {
      if (value.startsWith('demo-') || value.startsWith('fixture-')) return
      EMAIL_VALUE.lastIndex = 0
      JWT_VALUE.lastIndex = 0
      PHONE_VALUE.lastIndex = 0
      COORD_VALUE.lastIndex = 0
      const kind = EMAIL_VALUE.test(value)
        ? 'email-like'
        : JWT_VALUE.test(value)
          ? 'JWT-like'
          : PHONE_VALUE.test(value)
            ? 'phone-like'
            : COORD_VALUE.test(value)
              ? 'coordinate-like'
              : null
      EMAIL_VALUE.lastIndex = 0
      JWT_VALUE.lastIndex = 0
      PHONE_VALUE.lastIndex = 0
      COORD_VALUE.lastIndex = 0
      if (kind) throw new Error(`[mock-api] ${kind} string remained at ${trail} in ${endpoint}`)
    }
    return
  }
  for (const [key, child] of Object.entries(value)) {
    if (SECRET_KEY.test(key) || PRIVATE_KEY.test(key) || COORDINATE_KEY.test(key) || FREE_TEXT_KEY.test(key)) {
      throw new Error(`[mock-api] sensitive field '${key}' remained at ${trail} in ${endpoint}`)
    }
    assertSanitized(child, endpoint, `${trail}.${key}`)
  }
}

const manifest = {}
const missing = []
let copied = 0
let bytes = 0

// Generated files are gitignored. Recreate to avoid leaving stale, unfiltered
// files from an earlier build in the public directory.
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(DATA, { recursive: true })

for (const [endpoint, entry] of Object.entries(sourceIndex)) {
  if (!isAllowed(endpoint) || !entry || typeof entry !== 'object' || typeof entry.file !== 'string') continue
  if (path.basename(entry.file) !== entry.file || !entry.file.endsWith('.json')) {
    console.warn(`[mock-api] skipped unsafe filename for ${endpoint}`)
    continue
  }

  const from = path.join(SRC, entry.file)
  if (!fs.existsSync(from)) {
    missing.push(entry.file)
    continue
  }

  let source
  try {
    source = JSON.parse(fs.readFileSync(from, 'utf8'))
  } catch {
    console.warn(`[mock-api] skipped invalid JSON: ${entry.file}`)
    continue
  }

  const safe = sanitize(source)
  const safeEndpoint = sanitizeEndpoint(endpoint)
  assertSanitized(safe, safeEndpoint)
  const output = JSON.stringify(safe)
  const file = `fixture-${String(copied + 1).padStart(4, '0')}.json`
  fs.writeFileSync(path.join(DATA, file), output)
  manifest[safeEndpoint] = { method: entry.method, file, bytes: Buffer.byteLength(output) }
  bytes += Buffer.byteLength(output)
  copied += 1
}

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest))
if (missing.length) fs.writeFileSync(path.join(OUT, 'MISSING.txt'), missing.join('\n'))

console.log(
  `[mock-api] ${copied} allowlisted endpoints, ${(bytes / 1024 / 1024).toFixed(2)} MB; ` +
    `${redactedFields} sensitive fields removed, ${anonymizedNames} name values anonymized`,
)
if (missing.length) console.warn(`[mock-api] ${missing.length} source files were missing`)
console.log('[mock-api] personal fields, precise coordinates, original IDs, auth/session routes, and free-form text are not served')
