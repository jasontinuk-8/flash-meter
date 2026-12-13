import { describe, expect, it } from 'vitest'
import { deriveEv, ev100FromBrightnessValue, ev100FromExposure, luxFromEv100 } from './ev'
import { formatAperture, formatEv, formatIso, formatLux, formatShutter } from './format'
import { emptyTags } from './exif'

describe('EV100', () => {
  it('computes log2(N² / t) − log2(ISO / 100)', () => {
    expect(ev100FromExposure(2, 0.01, 100)).toBeCloseTo(Math.log2(400), 10)
    expect(ev100FromExposure(2, 1 / 100, 200)).toBeCloseTo(Math.log2(400) - 1, 10)
    expect(ev100FromExposure(4, 1 / 60, 400)).toBeCloseTo(Math.log2(960) - 2, 10)
    expect(ev100FromExposure(2, 1 / 128, 100)).toBeCloseTo(9, 10)
    expect(ev100FromExposure(1.4, 1 / 30, 800)).toBeCloseTo(
      Math.log2((1.4 * 1.4) / (1 / 30)) - Math.log2(8),
      10,
    )
  })

  it('raises ISO by one stop for each doubling', () => {
    const base = ev100FromExposure(2.8, 1 / 125, 100)
    expect(ev100FromExposure(2.8, 1 / 125, 200)).toBeCloseTo(base - 1, 10)
    expect(ev100FromExposure(2.8, 1 / 125, 400)).toBeCloseTo(base - 2, 10)
  })
})

describe('lux', () => {
  it('estimates 2.5 × 2^EV100', () => {
    expect(luxFromEv100(0)).toBe(2.5)
    expect(luxFromEv100(1)).toBe(5)
    expect(luxFromEv100(ev100FromExposure(2, 1 / 100, 200))).toBeCloseTo(500, 6)
    expect(luxFromEv100(-1)).toBeCloseTo(1.25, 10)
  })
})

describe('BrightnessValue fallback', () => {
  it('converts APEX Bv to EV100 with +5', () => {
    expect(ev100FromBrightnessValue(0)).toBe(5)
    expect(ev100FromBrightnessValue(4.5)).toBe(9.5)
    expect(ev100FromBrightnessValue(-1)).toBe(4)
  })

  it('prefers the exposure triplet and falls back when it is incomplete', () => {
    const both = deriveEv({
      fNumber: 2,
      exposureTime: 0.01,
      iso: 200,
      brightnessValue: 0,
    })
    expect(both?.source).toBe('exposure')
    expect(both?.ev100).toBeCloseTo(Math.log2(400) - 1, 8)
    expect(both?.lux).toBeCloseTo(500, 4)

    const fallback = deriveEv({
      fNumber: 2,
      exposureTime: 0,
      iso: 100,
      brightnessValue: 4.5,
    })
    expect(fallback).toEqual({
      ev100: 9.5,
      lux: luxFromEv100(9.5),
      source: 'brightness',
    })

    expect(deriveEv(emptyTags())).toBeNull()
    expect(
      deriveEv({ fNumber: null, exposureTime: null, iso: null, brightnessValue: Number.NaN }),
    ).toBeNull()
  })
})

describe('readout formatting', () => {
  it('renders one decimal EV, grouped lux, and classic exposure labels', () => {
    expect(formatEv(7.643856)).toBe('7.6')
    expect(formatEv(9.45)).toBe('9.5')
    expect(formatLux(500)).toBe('500')
    expect(formatLux(1810.19)).toBe('1,810')
    expect(formatLux(2.5)).toBe('2.50')
    expect(formatLux(12.34)).toBe('12.3')
    expect(formatAperture(1.78)).toBe('f/1.8')
    expect(formatAperture(2)).toBe('f/2.0')
    expect(formatShutter(null)).toBe('—')
    expect(formatShutter(1 / 100)).toBe('1/100 s')
    expect(formatShutter(1 / 125)).toBe('1/125 s')
    expect(formatShutter(2)).toBe('2 s')
    expect(formatIso(200)).toBe('ISO 200')
    expect(formatIso(null)).toBe('ISO —')
  })
})
