import { describe, expect, it } from 'vitest'
import {
  BUILTIN_PROFILES,
  activeSettings,
  activeThreshold,
  addCustomProfile,
  clearOverride,
  loadProfileState,
  removeCustomProfile,
  sanitizeProfileState,
  saveProfileState,
  selectProfile,
  snapThreshold,
  withHighThreshold,
  withLowThreshold,
  withThresholds,
  type ProfileState,
} from './profiles'

function memoryStorage() {
  const storage = new Map<string, string>()
  return {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storage.set(key, value)
    },
    raw: storage,
  }
}

describe('camera profiles', () => {
  it('ships Camp Snap as dual flash and keeps the film presets single', () => {
    expect(BUILTIN_PROFILES.map((profile) => [profile.id, profile.flashMode, profile.lowThresholdEv, profile.highThresholdEv])).toEqual([
      ['camp-snap', 'dual', 10, 7.5],
      ['disposable-400', 'single', 11, 8.5],
      ['disposable-800', 'single', 10, 7.5],
      ['indoor', 'single', 8, 5.5],
    ])
    expect(activeSettings({ activeId: 'camp-snap', overrides: {}, custom: [] })).toEqual({
      flashMode: 'dual',
      lowThresholdEv: 10,
      highThresholdEv: 7.5,
    })
  })

  it('snaps the slider to 0.5 steps inside 5–13', () => {
    expect(snapThreshold(4)).toBe(5)
    expect(snapThreshold(14)).toBe(13)
    expect(snapThreshold(9.2)).toBe(9)
    expect(snapThreshold(9.3)).toBe(9.5)
    expect(snapThreshold(Number.NaN)).toBe(9.5)
  })

  it('keeps the high cutoff at least 0.5 EV below the low cutoff', () => {
    let state: ProfileState = { activeId: 'camp-snap', overrides: {}, custom: [] }
    state = withHighThreshold(state, 10)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 10.5, highThresholdEv: 10 })
    state = withLowThreshold(state, 8)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 8, highThresholdEv: 7.5 })
    state = withHighThreshold(state, 13)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 13, highThresholdEv: 12.5 })
    state = withLowThreshold(state, 5)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 5.5, highThresholdEv: 5 })
  })

  it('remembers a cutoff override and a named custom camera', () => {
    let state: ProfileState = { activeId: 'camp-snap', overrides: {}, custom: [] }
    state = withLowThreshold(state, 8.5)
    expect(activeThreshold(state)).toBe(8.5)
    expect(activeSettings(state).highThresholdEv).toBe(7.5)
    state = clearOverride(state)
    expect(activeSettings(state)).toMatchObject({ lowThresholdEv: 10, highThresholdEv: 7.5 })

    state = selectProfile(state, 'disposable-400')
    expect(activeSettings(state)).toMatchObject({ flashMode: 'single', lowThresholdEv: 11 })
    state = withHighThreshold(state, 6)
    expect(activeSettings(state).lowThresholdEv).toBe(11)
    state = addCustomProfile(state, '  我部傻瓜機  ')
    expect(state.custom).toHaveLength(1)
    expect(state.custom[0]).toMatchObject({ name: '我部傻瓜機', flashMode: 'single', lowThresholdEv: 11 })
    expect(activeThreshold(state)).toBe(11)

    state = addCustomProfile(selectProfile(state, 'camp-snap'), '兩段自訂', 'dual')
    expect(state.custom[1]).toMatchObject({ name: '兩段自訂', flashMode: 'dual', lowThresholdEv: 10, highThresholdEv: 7.5 })

    const removed = removeCustomProfile(state, state.custom[0]!.id)
    expect(removed.custom.map((profile) => profile.name)).toEqual(['兩段自訂'])
    expect(removed.activeId).toBe(state.custom[1]!.id)
    expect(removeCustomProfile(removed, removed.custom[0]!.id).activeId).toBe('camp-snap')
  })

  it('reads a legacy numeric cutoff and old custom cameras as single flash', () => {
    const state = sanitizeProfileState({
      activeId: 'camp-snap',
      overrides: { 'camp-snap': 8.5, indoor: 7.2, 'disposable-400': { threshold: 12 } },
      custom: [{ id: 'old', name: '舊機', threshold: 9 }, { id: 'bad', name: '   ' }, 'nope'],
    })
    expect(state.overrides['camp-snap']).toEqual({ lowThresholdEv: 8.5 })
    expect(state.overrides.indoor).toEqual({ lowThresholdEv: 7 })
    expect(state.overrides['disposable-400']).toEqual({ lowThresholdEv: 12 })
    expect(state.custom).toEqual([
      expect.objectContaining({ id: 'old', name: '舊機', flashMode: 'single', lowThresholdEv: 9 }),
    ])
    expect(activeSettings(state)).toMatchObject({ flashMode: 'dual', lowThresholdEv: 8.5, highThresholdEv: 7.5 })
    expect(activeSettings({ ...state, activeId: 'indoor' }).flashMode).toBe('single')
    expect(activeSettings({ ...state, activeId: 'old' })).toMatchObject({ flashMode: 'single', lowThresholdEv: 9 })
  })

  it('pulls a legacy dual cutoff down when the saved low step leaves no room', () => {
    const state = sanitizeProfileState({ overrides: { 'camp-snap': 5.2 } })
    expect(activeSettings(state)).toMatchObject({ flashMode: 'dual', lowThresholdEv: 5.5, highThresholdEv: 5 })
  })

  it('round-trips localStorage and ignores corrupt data', () => {
    const memory = memoryStorage()
    const saved = addCustomProfile(
      { activeId: 'indoor', overrides: { 'camp-snap': { lowThresholdEv: 8, highThresholdEv: 6.5 } }, custom: [] },
      '夜拍',
      'dual',
    )
    saveProfileState(memory, saved)
    const loaded = loadProfileState(memory)
    expect(loaded.activeId).toBe(saved.activeId)
    expect(loaded.custom[0]).toMatchObject({ name: '夜拍', flashMode: 'dual' })
    expect(loaded.overrides['camp-snap']).toEqual({ lowThresholdEv: 8, highThresholdEv: 6.5 })
    expect(activeSettings({ ...loaded, activeId: 'camp-snap' })).toMatchObject({ lowThresholdEv: 8, highThresholdEv: 6.5 })

    memory.raw.set('flash-meter.profiles.v1', '{')
    expect(loadProfileState(memory).activeId).toBe('camp-snap')
    expect(sanitizeProfileState({ activeId: 'nope', overrides: { indoor: 99 }, custom: 'bad' }).activeId).toBe('camp-snap')
    expect(sanitizeProfileState({ overrides: { indoor: 7.2 } }).overrides.indoor).toEqual({ lowThresholdEv: 7 })
    expect(withThresholds(saved, {})).toBe(saved)
  })
})
