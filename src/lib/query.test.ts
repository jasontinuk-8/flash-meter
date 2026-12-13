import { describe, expect, it } from 'vitest'
import { ev100FromExposure, luxFromEv100 } from './ev'
import { firstPositiveNumber, parseAperture, parseEv, parseMeterQuery, parseShutter } from './query'

describe('shortcut query numbers', () => {
  it('reads apertures with or without an f prefix', () => {
    expect(parseAperture('1.78')).toBe(1.78)
    expect(parseAperture('f/1.78')).toBe(1.78)
    expect(parseAperture('F1.8')).toBe(1.8)
    expect(parseAperture('f / 1.8')).toBe(1.8)
    expect(parseAperture('nope')).toBeNull()
  })

  it('reads decimal seconds and shutter fractions', () => {
    expect(parseShutter('0.0166667')).toBeCloseTo(0.0166667, 7)
    expect(parseShutter('0.5')).toBe(0.5)
    expect(parseShutter('2')).toBe(2)
    expect(parseShutter('1/60')).toBeCloseTo(1 / 60, 10)
    expect(parseShutter('1/125')).toBeCloseTo(1 / 125, 10)
    expect(parseShutter('1/1000')).toBeCloseTo(0.001, 10)
    expect(parseShutter('1 / 60 s')).toBeCloseTo(1 / 60, 10)
    expect(parseShutter('1/0')).toBeNull()
    expect(parseShutter('0')).toBeNull()
  })

  it('pulls the first positive ISO out of Shortcuts array text', () => {
    expect(firstPositiveNumber('100')).toBe(100)
    expect(firstPositiveNumber('[100]')).toBe(100)
    expect(firstPositiveNumber('(100)')).toBe(100)
    expect(firstPositiveNumber('"100"')).toBe(100)
    expect(firstPositiveNumber(' [100, 200] ')).toBe(100)
    expect(firstPositiveNumber('\n[100]\n')).toBe(100)
    expect(firstPositiveNumber('ISO 80')).toBe(80)
    expect(firstPositiveNumber('[]')).toBeNull()
    expect(firstPositiveNumber('0')).toBeNull()
  })

  it('accepts a signed EV and rejects words', () => {
    expect(parseEv('8.2')).toBe(8.2)
    expect(parseEv('-1.5')).toBe(-1.5)
    expect(parseEv('1/60')).toBeNull()
  })
})

describe('parseMeterQuery', () => {
  it('does nothing when the launch has no meter parameters', () => {
    expect(parseMeterQuery('')).toEqual({ measurement: null, error: null, profileId: null })
    expect(parseMeterQuery('?')).toEqual({ measurement: null, error: null, profileId: null })
    expect(parseMeterQuery('?utm=shortcut')).toEqual({ measurement: null, error: null, profileId: null })
  })

  it('computes the same EV100 and lux as a photo triplet', () => {
    const query = parseMeterQuery('?f=1.78&s=0.01667&iso=100')
    const ev100 = ev100FromExposure(1.78, 0.01667, 100)
    expect(query.error).toBeNull()
    expect(query.measurement).toMatchObject({
      source: 'exposure',
      exifMissing: false,
      fNumber: 1.78,
      exposureTime: 0.01667,
      iso: 100,
      lux: luxFromEv100(ev100),
    })
    expect(query.measurement?.ev100).toBeCloseTo(ev100, 8)
  })

  it('accepts mixed names, fractions, f/ prefixes, and array-like ISO', () => {
    const fraction = parseMeterQuery('?aperture=f/1.8&shutter=1/60&ISO=200')
    expect(fraction.measurement?.ev100).toBeCloseTo(ev100FromExposure(1.8, 1 / 60, 200), 8)
    expect(fraction.measurement?.exposureTime).toBeCloseTo(1 / 60, 10)

    const aliases = parseMeterQuery('?FNumber=F1.8&t=1/125&isoSpeed=(100)')
    expect(aliases.measurement?.fNumber).toBe(1.8)
    expect(aliases.measurement?.exposureTime).toBeCloseTo(1 / 125, 10)
    expect(aliases.measurement?.iso).toBe(100)

    const quoted = parseMeterQuery('?exp=2&f=1.4&isospeedratings="100"')
    expect(quoted.measurement?.iso).toBe(100)
    expect(quoted.measurement?.exposureTime).toBe(2)

    const multiline = parseMeterQuery('?f=2&s=1/100&iso=%0A%5B100%5D%0A')
    expect(multiline.measurement?.iso).toBe(100)
    expect(multiline.measurement?.exposureTime).toBeCloseTo(0.01, 10)

    const list = parseMeterQuery('?exposure=0.5&aperture=2&iso=[100, 200]')
    expect(list.measurement?.iso).toBe(100)
  })

  it('uses a direct EV when aperture, shutter, and ISO are absent', () => {
    const query = parseMeterQuery('?ev=8.2')
    expect(query.error).toBeNull()
    expect(query.measurement).toMatchObject({
      source: 'exposure',
      exifMissing: false,
      ev100: 8.2,
      lux: luxFromEv100(8.2),
      fNumber: null,
      exposureTime: null,
      iso: null,
    })
  })

  it('falls back to EV when the triplet is incomplete, and prefers a complete triplet', () => {
    const fallback = parseMeterQuery('?f=nope&ev=7.5')
    expect(fallback.error).toBeNull()
    expect(fallback.measurement?.ev100).toBe(7.5)

    const triplet = parseMeterQuery('?f=2&s=1/100&iso=100&ev=1')
    expect(triplet.measurement?.ev100).toBeCloseTo(ev100FromExposure(2, 0.01, 100), 8)
    expect(triplet.measurement?.fNumber).toBe(2)
  })

  it('selects a profile id without disturbing a normal launch', () => {
    const both = parseMeterQuery('?profile=disposable-400&f=2&s=1/100&iso=100')
    expect(both.profileId).toBe('disposable-400')
    expect(both.measurement?.iso).toBe(100)

    expect(parseMeterQuery('?profile=camp-snap')).toEqual({
      measurement: null,
      error: null,
      profileId: 'camp-snap',
    })
    expect(parseMeterQuery('?PROFILE=Indoor').profileId).toBe('Indoor')
  })

  it('reports one short error for missing or invalid exposure parameters', () => {
    expect(parseMeterQuery('?f=1.8&s=1/60').error).toBe('參數唔完整')
    expect(parseMeterQuery('?f=1.8&s=1/60').measurement).toBeNull()
    expect(parseMeterQuery('?iso=[100]').error).toBe('參數唔完整')
    expect(parseMeterQuery('?f=abc&s=1/60&iso=100').error).toBe('參數唔完整')
    expect(parseMeterQuery('?s=1/0&f=1.8&iso=100').error).toBe('參數唔完整')
    expect(parseMeterQuery('?ev=fast').error).toBe('參數唔完整')
    expect(parseMeterQuery('?profile=missing&f=1').error).toBe('參數唔完整')
    expect(parseMeterQuery('?profile=camp-snap&f=1').profileId).toBe('camp-snap')
  })
})
