import type { LumaStats } from './types'

/** Center box is the middle 40% of width and height. Upper band is the top 28%. */
export const CENTER_INSET = 0.3
export const UPPER_BAND = 0.28

export const BACKLIGHT = {
  minBackground: 90,
  minDeltaUpper: 32,
  minDeltaOuter: 40,
  maxCenterRatioUpper: 0.75,
  maxCenterRatioOuter: 0.7,
} as const

export function detectBacklight(regions: { center: number; upper: number; outer: number }): boolean {
  const upperHit =
    regions.upper >= BACKLIGHT.minBackground &&
    regions.upper - regions.center >= BACKLIGHT.minDeltaUpper &&
    regions.center <= regions.upper * BACKLIGHT.maxCenterRatioUpper
  const outerHit =
    regions.outer >= BACKLIGHT.minBackground &&
    regions.outer - regions.center >= BACKLIGHT.minDeltaOuter &&
    regions.center <= regions.outer * BACKLIGHT.maxCenterRatioOuter
  return upperHit || outerHit
}

function lumaOf(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Sample a downscaled RGBA buffer. Upper band is the sky/window; outer is everything outside the center box. */
export function analyzeLuma(rgba: ArrayLike<number>, width: number, height: number): LumaStats {
  const empty: LumaStats = { mean: 0, center: 0, upper: 0, outer: 0, backlit: false }
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return empty

  const cx0 = Math.floor(width * CENTER_INSET)
  const cx1 = Math.max(cx0 + 1, Math.ceil(width * (1 - CENTER_INSET)))
  const cy0 = Math.floor(height * CENTER_INSET)
  const cy1 = Math.max(cy0 + 1, Math.ceil(height * (1 - CENTER_INSET)))
  const upperY = Math.max(1, Math.ceil(height * UPPER_BAND))

  let sum = 0
  let count = 0
  let centerSum = 0
  let centerCount = 0
  let upperSum = 0
  let upperCount = 0
  let outerSum = 0
  let outerCount = 0

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4
      const value = lumaOf(rgba[index] ?? 0, rgba[index + 1] ?? 0, rgba[index + 2] ?? 0)
      sum += value
      count += 1
      const inCenter = x >= cx0 && x < cx1 && y >= cy0 && y < cy1
      if (inCenter) {
        centerSum += value
        centerCount += 1
      } else {
        outerSum += value
        outerCount += 1
      }
      if (y < upperY) {
        upperSum += value
        upperCount += 1
      }
    }
  }

  const mean = count ? sum / count : 0
  const center = centerCount ? centerSum / centerCount : mean
  const upper = upperCount ? upperSum / upperCount : mean
  const outer = outerCount ? outerSum / outerCount : mean
  return {
    mean,
    center,
    upper,
    outer,
    backlit: detectBacklight({ center, upper, outer }),
  }
}
