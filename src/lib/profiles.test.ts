import { describe, expect, it } from 'vitest'
import {
  BUILTIN_PROFILES,
  activeThreshold,
  addCustomProfile,
  clearOverride,
  loadProfileState,
  removeCustomProfile,
  sanitizeProfileState,
  saveProfileState,
  selectProfile,
  snapThreshold,
  withThreshold,
  type ProfileState,
} from './profiles'

describe('camera profiles', () => {
  it('ships the four built-in flash cutoffs', () => {
    expect(BUILTIN_PROFILES.map((profile) => [profile.id, profile.threshold])).toEqual([
      ['camp-snap', 9.5],
      ['disposable-400', 11],
      ['disposable-800', 10],
      ['indoor', 8],
    ])
  })

  it('snaps the slider to 0.5 steps inside 5–13', () => {
    expect(snapThreshold(4)).toBe(5)
    expect(snapThreshold(14)).toBe(13)
    expect(snapThreshold(9.2)).toBe(9)
    expect(snapThreshold(9.3)).toBe(9.5)
    expect(snapThreshold(Number.NaN)).toBe(9.5)
  })

  it('remembers a cutoff override and a named custom camera', () => {
    let state: ProfileState = { activeId: 'camp-snap', overrides: {}, custom: [] }
    state = withThreshold(state, 8.5)
    expect(activeThreshold(state)).toBe(8.5)
    state = clearOverride(state)
    expect(activeThreshold(state)).toBe(9.5)

    state = selectProfile(state, 'disposable-400')
    expect(activeThreshold(state)).toBe(11)
    state = addCustomProfile(state, '  我部傻瓜機  ')
    expect(state.custom).toHaveLength(1)
    expect(state.custom[0]?.name).toBe('我部傻瓜機')
    expect(state.custom[0]?.threshold).toBe(11)
    expect(activeThreshold(state)).toBe(11)

    const removed = removeCustomProfile(state, state.custom[0]!.id)
    expect(removed.custom).toEqual([])
    expect(removed.activeId).toBe('camp-snap')
  })

  it('round-trips localStorage and ignores corrupt data', () => {
    const storage = new Map<string, string>()
    const memory = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value)
      },
    }
    const saved = addCustomProfile(
      { activeId: 'indoor', overrides: { 'camp-snap': 8 }, custom: [] },
      '夜拍',
    )
    saveProfileState(memory, saved)
    const loaded = loadProfileState(memory)
    expect(loaded.activeId).toBe(saved.activeId)
    expect(loaded.custom[0]?.name).toBe('夜拍')
    expect(loaded.overrides['camp-snap']).toBe(8)

    storage.set('flash-meter.profiles.v1', '{')
    expect(loadProfileState(memory).activeId).toBe('camp-snap')
    expect(sanitizeProfileState({ activeId: 'nope', overrides: { indoor: 99 }, custom: 'bad' }).activeId).toBe(
      'camp-snap',
    )
    expect(sanitizeProfileState({ overrides: { indoor: 7.2 } }).overrides.indoor).toBe(7)
  })
})
