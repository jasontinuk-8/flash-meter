import { describe, expect, it } from 'vitest'
import { judgeMeasurement } from './judge'
import {
  PIXEL_DIM,
  PIXEL_VERY_DARK,
  VERY_DARK_MARGIN,
  describeVerdict,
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
