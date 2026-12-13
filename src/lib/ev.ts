import type { ExposureTags } from './types'

export type ExposureSource = 'exposure' | 'brightness'

export interface DerivedExposure {
  ev100: number
  lux: number
  source: ExposureSource
}

/**
 * Scene exposure value at ISO 100.
 * EV100 = log2(N² / t) − log2(ISO / 100)
 */
export function ev100FromExposure(fNumber: number, exposureTime: number, iso: number): number {
  return Math.log2((fNumber * fNumber) / exposureTime) - Math.log2(iso / 100)
}

/** Approximate incident illuminance in lux: 2.5 × 2^EV100. */
export function luxFromEv100(ev100: number): number {
  return 2.5 * 2 ** ev100
}

/**
 * APEX BrightnessValue is scene luminance, independent of the ISO the
 * camera picked. Sv = log2(ISO / 3.125), and EV100 = Bv + Sv − log2(ISO / 100)
 * simplifies to Bv + log2(32) = Bv + 5.
 */
export function ev100FromBrightnessValue(brightnessValue: number): number {
  return brightnessValue + 5
}

export function hasExposureTriplet(tags: ExposureTags): boolean {
  return (
    tags.fNumber !== null &&
    tags.exposureTime !== null &&
    tags.iso !== null &&
    tags.fNumber > 0 &&
    tags.exposureTime > 0 &&
    tags.iso > 0
  )
}

/** Prefer shutter / aperture / ISO. Fall back to BrightnessValue when those are incomplete. */
export function deriveEv(tags: ExposureTags): DerivedExposure | null {
  if (hasExposureTriplet(tags)) {
    const ev100 = ev100FromExposure(tags.fNumber!, tags.exposureTime!, tags.iso!)
    if (Number.isFinite(ev100)) {
      return { ev100, lux: luxFromEv100(ev100), source: 'exposure' }
    }
  }
  if (tags.brightnessValue !== null && Number.isFinite(tags.brightnessValue)) {
    const ev100 = ev100FromBrightnessValue(tags.brightnessValue)
    if (Number.isFinite(ev100)) {
      return { ev100, lux: luxFromEv100(ev100), source: 'brightness' }
    }
  }
  return null
}
