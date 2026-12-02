/**
 * Time formatting helpers shared by the Live / Trips / History panels.
 *
 * Every timestamp in the captured payloads is printed in the fleet's local
 * time (Asia/Kolkata, UTC+05:30), so the helpers shift the epoch by that fixed
 * offset and read the UTC fields. That keeps the output identical no matter
 * which timezone the browser or CI runner happens to be in.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface IstParts {
  year: number
  month: number
  day: number
  hours: number
  minutes: number
  seconds: number
}

function istParts(ms: number): IstParts {
  const d = new Date(ms + IST_OFFSET_MS)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hours: d.getUTCHours(),
    minutes: d.getUTCMinutes(),
    seconds: d.getUTCSeconds(),
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function h12(hours: number): string {
  return String(hours % 12 || 12).padStart(2, '0')
}

/** `07:31 AM` — the exact format the vendor cards print. */
export function hhmm(ms?: number | null): string {
  if (!ms) return 'N/A'
  const p = istParts(ms)
  return `${h12(p.hours)}:${pad2(p.minutes)} ${p.hours >= 12 ? 'PM' : 'AM'}`
}

/** `Nov 25, 05:10 PM` — the Live rail "Since …" stamp. */
export function since(ms?: number | null): string {
  if (!ms) return '—'
  const p = istParts(ms)
  return `${MONTHS[p.month]} ${pad2(p.day)}, ${h12(p.hours)}:${pad2(p.minutes)} ${
    p.hours >= 12 ? 'PM' : 'AM'
  }`
}

/** `11 / 30 / 2026` — the History date-range box. */
export function slashDate(ms: number): string {
  const p = istParts(ms)
  return `${pad2(p.month + 1)} / ${pad2(p.day)} / ${p.year}`
}

/** `YYYY-MM-DD` for native date inputs. */
export function isoDate(ms: number): string {
  const p = istParts(ms)
  return `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`
}

/** `00:00` / `23:59` for native time inputs. */
export function isoTime(ms: number): string {
  const p = istParts(ms)
  return `${pad2(p.hours)}:${pad2(p.minutes)}`
}

/** Midnight (IST) of the day `ms` falls in, as an epoch. */
export function startOfIstDay(ms: number): number {
  const p = istParts(ms)
  return Date.UTC(p.year, p.month, p.day) - IST_OFFSET_MS
}

/** Epoch for an IST wall-clock date (`month` is 1-based), midnight by default. */
export function fromIstDate(year: number, month: number, day: number, hours = 0, minutes = 0): number {
  return Date.UTC(year, month - 1, day, hours, minutes) - IST_OFFSET_MS
}

/** First letters of the first two words (`PERSON NAME` → `SP`). */
export function initials(name?: string): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean)
  const out = words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return out || '--'
}

/** `4-A` → `4`; `SR KG` → `SR KG` (the class pill on a student row). */
export function classBadge(studentClass?: string): string {
  const s = (studentClass ?? '').trim()
  if (!s) return '—'
  return s.split('-')[0]
}
