import exifr from 'exifr'
import type { ExposureTags } from './types'

export function emptyTags(): ExposureTags {
  return {
    fNumber: null,
    exposureTime: null,
    iso: null,
    brightnessValue: null,
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return null
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const parsed = asNumber(item)
      if (parsed !== null) return parsed
    }
    return null
  }
  const record = asRecord(value)
  if (record && 'numerator' in record && 'denominator' in record) {
    const numerator = asNumber(record.numerator)
    const denominator = asNumber(record.denominator)
    if (numerator === null || denominator === null || denominator === 0) return null
    return numerator / denominator
  }
  return null
}

function positive(value: unknown): number | null {
  const parsed = asNumber(value)
  return parsed !== null && parsed > 0 ? parsed : null
}

function lookup(top: Record<string, unknown>, key: string): unknown {
  if (top[key] !== undefined && top[key] !== null) return top[key]
  for (const nestKey of ['exif', 'Exif', 'photo', 'Photo']) {
    const nested = asRecord(top[nestKey])
    if (!nested) continue
    if (nested[key] !== undefined && nested[key] !== null) return nested[key]
  }
  return undefined
}

/** Normalize an exifr result object. ISO may arrive as ISO, ISOSpeedRatings, or PhotographicSensitivity. */
export function tagsFromUnknown(input: unknown): ExposureTags {
  const top = asRecord(input) ?? {}
  const brightness = asNumber(lookup(top, 'BrightnessValue'))
  return {
    fNumber: positive(lookup(top, 'FNumber')),
    exposureTime: positive(lookup(top, 'ExposureTime')),
    iso: positive(lookup(top, 'ISO') ?? lookup(top, 'ISOSpeedRatings') ?? lookup(top, 'PhotographicSensitivity')),
    brightnessValue: brightness,
  }
}

const PICK = [
  'FNumber',
  'ExposureTime',
  'ISO',
  'ISOSpeedRatings',
  'PhotographicSensitivity',
  'BrightnessValue',
] as const

export async function parseExposureBlob(input: Blob | ArrayBuffer | Uint8Array): Promise<ExposureTags> {
  try {
    const output: unknown = await exifr.parse(input, {
      pick: [...PICK],
      reviveValues: true,
      mergeOutput: true,
    })
    return tagsFromUnknown(output)
  } catch {
    return emptyTags()
  }
}
