import { deriveEv, luxFromEv100 } from './ev'
import type { Measurement } from './types'

const APERTURE_KEYS = ['f', 'aperture', 'fnumber']
const SHUTTER_KEYS = ['s', 'shutter', 't', 'exp', 'exposure']
const ISO_KEYS = ['iso', 'isospeed', 'isospeedratings']
const EV_KEYS = ['ev']
const PROFILE_KEYS = ['profile']

export interface MeterQuery {
  measurement: Measurement | null
  error: string | null
  profileId: string | null
}

const EMPTY: MeterQuery = { measurement: null, error: null, profileId: null }
const INCOMPLETE: MeterQuery = { measurement: null, error: '參數唔完整', profileId: null }

function paramMap(search: string): Map<string, string> {
  const query = search.startsWith('?') ? search.slice(1) : search
  const map = new Map<string, string>()
  for (const [key, value] of new URLSearchParams(query)) {
    const name = key.trim().toLowerCase()
    if (!map.has(name) && value.trim()) map.set(name, value.trim())
  }
  return map
}

function pick(map: Map<string, string>, names: string[]): string | undefined {
  for (const name of names) {
    const value = map.get(name)
    if (value) return value
  }
  return undefined
}

/** First positive number inside Shortcuts text such as `[100]`, `(100)`, or `"100"`. */
export function firstPositiveNumber(raw: string): number | null {
  const matches = raw.match(/\d+(?:\.\d+)?/g)
  if (!matches) return null
  for (const token of matches) {
    const value = Number(token)
    if (value > 0 && Number.isFinite(value)) return value
  }
  return null
}

export function parseAperture(raw: string): number | null {
  const text = raw.trim().replace(/^f\s*\/?\s*/i, '')
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return value > 0 ? value : null
}

export function parseShutter(raw: string): number | null {
  const text = raw
    .trim()
    .replace(/\s*s(ec(onds)?)?$/i, '')
    .trim()
  const fraction = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/)
  if (fraction) {
    const numerator = Number(fraction[1])
    const denominator = Number(fraction[2])
    if (numerator > 0 && denominator > 0) return numerator / denominator
    return null
  }
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return value > 0 ? value : null
}

export function parseEv(raw: string): number | null {
  const text = raw.trim()
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return Number.isFinite(value) ? value : null
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `url-${crypto.randomUUID()}`
  return `url-${Date.now().toString(36)}`
}

function reading(ev100: number, tags: { fNumber: number | null; exposureTime: number | null; iso: number | null }): Measurement {
  return {
    id: newId(),
    at: Date.now(),
    ev100,
    lux: luxFromEv100(ev100),
    source: 'exposure',
    fNumber: tags.fNumber,
    exposureTime: tags.exposureTime,
    iso: tags.iso,
    brightnessValue: null,
    luma: null,
    exifMissing: false,
  }
}

/**
 * Apple Shortcut entry: `?f=1.78&s=0.01667&iso=100` or `?ev=8.2`.
 * No recognised keys is a normal launch. A partial exposure is `參數唔完整`.
 */
export function parseMeterQuery(search: string): MeterQuery {
  let map: Map<string, string>
  try {
    map = paramMap(search)
  } catch {
    return INCOMPLETE
  }

  const profileId = pick(map, PROFILE_KEYS) ?? null
  const apertureRaw = pick(map, APERTURE_KEYS)
  const shutterRaw = pick(map, SHUTTER_KEYS)
  const isoRaw = pick(map, ISO_KEYS)
  const evRaw = pick(map, EV_KEYS)
  const attempted = apertureRaw !== undefined || shutterRaw !== undefined || isoRaw !== undefined || evRaw !== undefined
  if (!attempted) return { ...EMPTY, profileId }

  const fNumber = apertureRaw === undefined ? null : parseAperture(apertureRaw)
  const exposureTime = shutterRaw === undefined ? null : parseShutter(shutterRaw)
  const iso = isoRaw === undefined ? null : firstPositiveNumber(isoRaw)
  const triplet =
    apertureRaw !== undefined && shutterRaw !== undefined && isoRaw !== undefined
      ? deriveEv({ fNumber, exposureTime, iso, brightnessValue: null })
      : null
  if (triplet) {
    return { measurement: reading(triplet.ev100, { fNumber, exposureTime, iso }), error: null, profileId }
  }

  const ev = evRaw === undefined ? null : parseEv(evRaw)
  if (ev !== null) {
    return { measurement: reading(ev, { fNumber, exposureTime, iso }), error: null, profileId }
  }

  return { ...INCOMPLETE, profileId }
}
