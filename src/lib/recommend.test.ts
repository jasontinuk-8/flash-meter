import { describe, expect, it } from 'vitest'
import { judgeMeasurement } from './judge'
import {
  PIXEL_DIM,
  PIXEL_VERY_DARK,
  VERY_DARK_MARGIN,
  describeVerdict,
  recommendDual,
  recommendFlash,
  recommendFromEv,
  recommendFromPixels,
  verdictCopy,
} from './recommend'

const CAMP = 9.5

describe('flash recommendation thresholds', () => {
  it('uses the four named verdicts', () => {
    expect(verdictCopy('off')).toEqual({ zh: '唔使開閃光燈', en: 'Flash OFF' })
    expect(verdictCopy('on')).toEqual({ zh: '建議開閃光燈', en: 'Flash ON' })
    expect(verdictCopy('very-dark')).toEqual({
      zh: '環境太暗・必開閃光燈',
      en: 'Very Dark — Flash ON',
    })
    expect(verdictCopy('backlit')).toEqual({
      zh: '背光注意・建議補光',
      en: 'Backlit — Fill Flash',
    })
    expect(VERY_DARK_MARGIN).toBe(2.5)
  })

  it('turns flash off at the cutoff and on just below it', () => {
    expect(recommendFromEv(9.5, CAMP, false)).toBe('off')
    expect(recommendFromEv(9.45, CAMP, false)).toBe('off')
    expect(recommendFromEv(9.44, CAMP, false)).toBe('on')
    expect(recommendFromEv(7, CAMP, false)).toBe('on')
  })

  it('marks very dark only when EV is below cutoff − 2.5', () => {
    expect(recommendFromEv(7, CAMP, false)).toBe('on')
    expect(recommendFromEv(6.95, CAMP, false)).toBe('on')
    expect(recommendFromEv(6.94, CAMP, false)).toBe('very-dark')
    expect(recommendFromEv(4, CAMP, false)).toBe('very-dark')
  })

  it('asks for fill flash only when ambient light already clears the cutoff', () => {
    expect(recommendFromEv(10, CAMP, true)).toBe('backlit')
    expect(recommendFromEv(9.5, CAMP, true)).toBe('backlit')
    expect(recommendFromEv(8, CAMP, true)).toBe('on')
    expect(recommendFromEv(6, CAMP, true)).toBe('very-dark')
  })

  it('follows each built-in cutoff', () => {
    expect(recommendFromEv(11, 11, false)).toBe('off')
    expect(recommendFromEv(10.9, 11, false)).toBe('on')
    expect(recommendFromEv(8.4, 11, false)).toBe('very-dark')
    expect(recommendFromEv(8, 8, false)).toBe('off')
    expect(recommendFromEv(5.5, 8, false)).toBe('on')
    expect(recommendFromEv(5.4, 8, false)).toBe('very-dark')
  })
})

describe('dual flash recommendations', () => {
  const low = 10
  const high = 7.5
  const dual = { flashMode: 'dual' as const, lowThresholdEv: low, highThresholdEv: high }
  const flat = (mean: number, backlit = false) => ({
    mean,
    center: mean,
    upper: mean,
    outer: mean,
    backlit,
  })

  it('names the three dual-flash verdicts', () => {
    expect(verdictCopy('off')).toEqual({ zh: '唔使開閃光燈', en: 'Flash OFF' })
    expect(verdictCopy('low')).toEqual({ zh: '建議開低檔閃光燈', en: 'Flash LOW' })
    expect(verdictCopy('high')).toEqual({ zh: '建議開高檔閃光燈', en: 'Flash HIGH' })
    expect(describeVerdict('high', false).hintZh).toContain('1–3 米')
    expect(describeVerdict('high', false).hintEn).toContain('1–3 m')
  })

  it('splits OFF, LOW, and HIGH on the two cutoffs', () => {
    expect(recommendDual(10, low, high, false)).toBe('off')
    expect(recommendDual(9.95, low, high, false)).toBe('off')
    expect(recommendDual(9.94, low, high, false)).toBe('low')
    expect(recommendDual(7.5, low, high, false)).toBe('low')
    expect(recommendDual(7.45, low, high, false)).toBe('low')
    expect(recommendDual(7.44, low, high, false)).toBe('high')
    expect(recommendDual(4, low, high, false)).toBe('high')
  })

  it('warns about backlight only when the scene is already in the OFF band', () => {
    expect(recommendDual(10, low, high, true)).toBe('backlit')
    expect(recommendDual(11, low, high, true)).toBe('backlit')
    expect(recommendDual(9, low, high, true)).toBe('low')
    expect(recommendDual(6, low, high, true)).toBe('high')
  })

  it('keeps a single-flash profile on the on/off cutoff', () => {
    expect(recommendFlash(11, { flashMode: 'single', lowThresholdEv: 11, highThresholdEv: 8.5 }, false)).toBe('off')
    expect(recommendFlash(10.9, { flashMode: 'single', lowThresholdEv: 11, highThresholdEv: 8.5 }, false)).toBe('on')
    expect(recommendFlash(9, dual, false)).toBe('low')
  })

  it('maps a missing-EXIF frame onto the same three bands', () => {
    expect(recommendFromPixels(PIXEL_VERY_DARK - 1, false, 'dual')).toBe('high')
    expect(recommendFromPixels(70, false, 'dual')).toBe('low')
    expect(recommendFromPixels(PIXEL_DIM, false, 'dual')).toBe('off')
    expect(recommendFromPixels(160, true, 'dual')).toBe('backlit')
    expect(recommendFromPixels(50, true, 'dual')).toBe('low')
  })

  it('judges a dual-flash profile without treating brightness value as stripped EXIF', () => {
    const lowFlash = judgeMeasurement({ ev100: 8.2, source: 'exposure', luma: flat(40) }, dual)
    expect(lowFlash).toMatchObject({ id: 'low', approximate: false, en: 'Flash LOW' })
    const bright = judgeMeasurement({ ev100: 10.4, source: 'brightness', luma: flat(40, true) }, dual)
    expect(bright.id).toBe('backlit')
    expect(bright.approximate).toBe(false)
    const stripped = judgeMeasurement({ ev100: null, source: 'pixels', luma: flat(18) }, dual)
    expect(stripped.id).toBe('high')
    expect(stripped.approximate).toBe(true)
  })
})

describe('pixel brightness warning', () => {
  it('warns from luma when EXIF is missing', () => {
    expect(recommendFromPixels(PIXEL_VERY_DARK - 1, false)).toBe('very-dark')
    expect(recommendFromPixels(70, false)).toBe('on')
    expect(recommendFromPixels(PIXEL_DIM, false)).toBe('off')
    expect(recommendFromPixels(160, true)).toBe('backlit')
    expect(recommendFromPixels(50, true)).toBe('on')
    expect(recommendFromPixels(20, true)).toBe('very-dark')
  })
})

describe('judgeMeasurement', () => {
  const flat = (mean: number, backlit = false) => ({
    mean,
    center: mean,
    upper: mean,
    outer: mean,
    backlit,
  })

  it('keeps an EXIF reading exact and a stripped photo approximate', () => {
    const metered = judgeMeasurement(
      { ev100: 10.2, source: 'exposure', luma: { ...flat(40), upper: 180, backlit: true } },
      CAMP,
    )
    expect(metered.id).toBe('backlit')
    expect(metered.approximate).toBe(false)

    const stripped = judgeMeasurement({ ev100: null, source: 'pixels', luma: flat(18) }, CAMP)
    expect(stripped.id).toBe('very-dark')
    expect(stripped.approximate).toBe(true)
    expect(stripped.hintZh).toContain('畫面亮度估算')
    expect(describeVerdict('off', true).hintEn).toContain('Pixel estimate only.')
  })

  it('does not treat a BrightnessValue reading as stripped EXIF', () => {
    const verdict = judgeMeasurement({ ev100: 9.5, source: 'brightness', luma: flat(40) }, CAMP)
    expect(verdict.id).toBe('off')
    expect(verdict.approximate).toBe(false)
  })
})
