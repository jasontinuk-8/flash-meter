import { describe, expect, it } from 'vitest'
import {
  addSample,
  adviseThresholds,
  clearSamples,
  loadCalibration,
  removeSample,
  sanitizeCalibration,
  saveCalibration,
  type CalibrationSample,
} from './calibrate'
import { activeSettings, sanitizeProfileState, snapThreshold, withThresholds, type ProfileState } from './profiles'

const CAMP = { lowThresholdEv: 10, highThresholdEv: 7.5 }

function sample(id: string, label: CalibrationSample['label'], ev100: number): CalibrationSample {
  return { id, at: 1, ev100, label, fNumber: 1.8, exposureTime: 1 / 120, iso: 100 }
}

describe('calibration thresholds', () => {
  it('places each dual cutoff at the midpoint of the adjacent class edges', () => {
    const advice = adviseThresholds(
      [
        sample('a', 'off', 12),
        sample('b', 'off', 11),
        sample('c', 'low', 9),
        sample('d', 'low', 8),
        sample('e', 'high', 6),
        sample('f', 'high', 5),
      ],
      'dual',
    )
    expect(advice.low).toMatchObject({ value: 10, overlap: false, partial: false, brighterMin: 11, darkerMax: 9 })
    expect(advice.high).toMatchObject({ value: 7, overlap: false, partial: false, brighterMin: 8, darkerMax: 6 })
    expect(advice.low.noteZh).toContain('門檻取中間 EV 10.0')
    expect(advice.high?.noteZh).toContain('門檻取中間 EV 7.0')
  })

  it('still uses the midpoint when adjacent classes overlap, and says so', () => {
    const advice = adviseThresholds(
      [sample('a', 'off', 12), sample('b', 'off', 9), sample('c', 'low', 8), sample('d', 'low', 10), sample('e', 'high', 7)],
      'dual',
    )
    expect(advice.low).toMatchObject({ value: 9.5, overlap: true })
    expect(advice.low.noteZh).toContain('樣本有重疊')
    expect(advice.high).toMatchObject({ value: 7.5, overlap: false })
  })

  it('returns only the boundary that has samples on both sides', () => {
    const lowOnly = adviseThresholds([sample('a', 'off', 12), sample('b', 'low', 8)], 'dual')
    expect(lowOnly.low.value).toBe(10)
    expect(lowOnly.high?.value).toBeNull()
    expect(lowOnly.high?.noteZh).toContain('未有相鄰檔位')

    const highOnly = adviseThresholds([sample('a', 'low', 9), sample('b', 'high', 6)], 'dual')
    expect(highOnly.low.value).toBeNull()
    expect(highOnly.high?.value).toBe(7.5)

    const oneClass = adviseThresholds([sample('a', 'off', 12), sample('b', 'off', 11)], 'dual')
    expect(oneClass.low.value).toBeNull()
    expect(oneClass.high?.value).toBeNull()
  })

  it('splits the OFF-to-HIGH span when the low-flash class is missing', () => {
    const advice = adviseThresholds(
      [sample('a', 'off', 14), sample('b', 'off', 12), sample('c', 'high', 6), sample('d', 'high', 4)],
      'dual',
    )
    expect(advice.low).toMatchObject({ value: 10, partial: true })
    expect(advice.high).toMatchObject({ value: 8, partial: true })
    expect(advice.low.noteZh).toContain('未有低檔樣本')
    expect(advice.low.noteZh).toContain('EV 12.0')
    expect(advice.low.noteZh).toContain('EV 6.0')
  })

  it('keeps a tight partial span at least 0.5 EV apart', () => {
    const advice = adviseThresholds([sample('a', 'off', 8.4), sample('b', 'high', 7.6)], 'dual')
    expect(advice.low.partial).toBe(true)
    expect(advice.low.value).not.toBeNull()
    expect(advice.high?.value).not.toBeNull()
    expect((advice.low.value ?? 0) - (advice.high?.value ?? 0)).toBeGreaterThanOrEqual(0.5)
  })

  it('separates overlapping dual cutoffs that would land on top of each other', () => {
    const advice = adviseThresholds(
      [sample('a', 'off', 8), sample('b', 'low', 8), sample('c', 'high', 8)],
      'dual',
    )
    expect(advice.low.overlap).toBe(true)
    expect(advice.high?.overlap).toBe(true)
    expect((advice.low.value ?? 0) - (advice.high?.value ?? 0)).toBeGreaterThanOrEqual(0.5)
    expect(advice.low.noteZh).toContain('最少相差 0.5 EV')
  })

  it('moves the high cutoff for one low sample that is currently read as full flash', () => {
    const advice = adviseThresholds([sample('a', 'low', 5.3)], 'dual', CAMP)
    expect(snapThreshold(5.3 - 0.5)).toBe(5)
    expect(advice.low.value).toBe(10)
    expect(advice.low.partial).toBe(false)
    expect(advice.high?.value).toBe(5)
    expect(advice.high?.value).not.toBe(5.5)
    expect(advice.high?.partial).toBe(true)
    const differs = advice.low.value !== CAMP.lowThresholdEv || advice.high?.value !== CAMP.highThresholdEv
    expect(differs).toBe(true)
  })

  it('lowers the off cutoff for one off sample and raises the high cutoff for one high sample', () => {
    const off = adviseThresholds([sample('a', 'off', 9)], 'dual', CAMP)
    expect(off.low.value).toBe(8.5)
    expect(off.high?.value).toBe(7.5)
    expect(off.low.partial).toBe(true)

    const full = adviseThresholds([sample('a', 'high', 8)], 'dual', CAMP)
    expect(full.low.value).toBe(10)
    expect(full.high?.value).toBe(8.5)
    expect(full.high?.partial).toBe(true)
  })

  it('uses the darkest and brightest low samples together', () => {
    const advice = adviseThresholds([sample('a', 'low', 5.3), sample('b', 'low', 11)], 'dual', CAMP)
    expect(advice.high?.value).toBe(5)
    expect(advice.low.value).toBe(11.5)
  })

  it('nudges a single-flash cutoff from one off or on sample', () => {
    const off = adviseThresholds([sample('a', 'off', 9)], 'single', { lowThresholdEv: 11, highThresholdEv: 8.5 })
    expect(off.high).toBeNull()
    expect(off.low.value).toBe(8.5)
    expect(off.low.partial).toBe(true)

    const on = adviseThresholds([sample('a', 'on', 11)], 'single', { lowThresholdEv: 10, highThresholdEv: 7.5 })
    expect(on.low.value).toBe(11.5)
  })

  it('ignores dual labels when the profile is single flash', () => {
    const advice = adviseThresholds(
      [sample('a', 'off', 12), sample('b', 'off', 11), sample('c', 'on', 9), sample('d', 'low', 4), sample('e', 'high', 3)],
      'single',
    )
    expect(advice.high).toBeNull()
    expect(advice.low).toMatchObject({ value: 10, overlap: false })
    expect(adviseThresholds([sample('a', 'off', 11)], 'single').low.value).toBeNull()
  })

  it('applies the suggested cutoffs onto the active profile', () => {
    const advice = adviseThresholds(
      [sample('a', 'off', 12), sample('b', 'low', 8), sample('c', 'high', 5)],
      'dual',
    )
    let state: ProfileState = { activeId: 'camp-snap', overrides: {}, custom: [] }
    state = withThresholds(state, {
      ...(advice.low.value !== null ? { lowThresholdEv: advice.low.value } : {}),
      ...(advice.high?.value != null ? { highThresholdEv: advice.high.value } : {}),
    })
    expect(advice.low.value).toBe(10)
    expect(advice.high?.value).toBe(6.5)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 10, highThresholdEv: 6.5 })

    const partial = adviseThresholds([sample('a', 'off', 9), sample('b', 'low', 7)], 'dual')
    const fresh: ProfileState = { activeId: 'camp-snap', overrides: {}, custom: [] }
    const applied = withThresholds(fresh, {
      ...(partial.low.value !== null ? { lowThresholdEv: partial.low.value } : {}),
    })
    expect(partial.high?.value).toBeNull()
    expect(activeSettings(applied)).toMatchObject({ lowThresholdEv: 8, highThresholdEv: 7.5 })
  })
})

describe('calibration storage', () => {
  it('keeps samples per profile and drops corrupt entries', () => {
    const storage = new Map<string, string>()
    const memory = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value)
      },
    }
    let store = addSample(loadCalibration(null), 'camp-snap', {
      id: 's1',
      ev100: 8.2,
      label: 'low',
      fNumber: 1.6,
      exposureTime: 1 / 40,
      iso: 200,
      at: 10,
    })
    store = addSample(store, 'camp-snap', {
      id: 's2',
      ev100: 11,
      label: 'off',
      fNumber: null,
      exposureTime: null,
      iso: 80,
    })
    store = addSample(store, 'indoor', {
      id: 's3',
      ev100: 6,
      label: 'on',
      fNumber: 2,
      exposureTime: 1 / 30,
      iso: 400,
    })
    saveCalibration(memory, store)
    const loaded = loadCalibration(memory)
    expect(loaded.byProfile['camp-snap']?.map((item) => item.id)).toEqual(['s2', 's1'])
    expect(loaded.byProfile['camp-snap']?.[1]).toMatchObject({ ev100: 8.2, label: 'low', iso: 200 })
    expect(removeSample(loaded, 'camp-snap', 's1').byProfile['camp-snap']?.map((item) => item.id)).toEqual(['s2'])
    expect(clearSamples(loaded, 'camp-snap').byProfile['camp-snap']).toBeUndefined()
    expect(clearSamples(loaded, 'missing')).toBe(loaded)

    storage.set('flash-meter.calibration.v1', '{')
    expect(loadCalibration(memory).byProfile).toEqual({})
    expect(
      sanitizeCalibration({
        byProfile: {
          'camp-snap': [{ id: 'ok', ev100: 9, label: 'off' }, { id: 'bad', ev100: 'x', label: 'off' }, { label: 'nope' }],
        },
      }).byProfile['camp-snap'],
    ).toEqual([expect.objectContaining({ id: 'ok', ev100: 9, label: 'off', fNumber: null })])
    expect(sanitizeProfileState(null).activeId).toBe('camp-snap')
  })
})
