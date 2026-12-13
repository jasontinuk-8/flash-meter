import { useEffect, useState } from 'react'
import { parseMeterQuery } from '../lib/query'
import {
  MAX_CUSTOM,
  activeLabel,
  activeSettings,
  addCustomProfile,
  builtinDefaults,
  clearOverride,
  isBuiltinOverridden,
  listProfiles,
  loadProfileState,
  removeCustomProfile,
  saveProfileState,
  selectProfile,
  withHighThreshold,
  withLowThreshold,
  withThresholds,
  type FlashMode,
  type ProfileOption,
  type ProfileState,
} from '../lib/profiles'

function safeStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

function initialProfileState(): ProfileState {
  const loaded = loadProfileState(safeStorage())
  if (typeof window === 'undefined') return loaded
  const profileId = parseMeterQuery(window.location.search).profileId
  if (!profileId) return loaded
  const match = listProfiles(loaded).find((profile) => profile.id.toLowerCase() === profileId.toLowerCase())
  return match ? selectProfile(loaded, match.id) : loaded
}

export function useProfiles() {
  const [state, setState] = useState<ProfileState>(initialProfileState)

  useEffect(() => {
    const storage = safeStorage()
    if (!storage) return
    try {
      saveProfileState(storage, state)
    } catch {
      /* Private mode can reject writes. The session still keeps the choice. */
    }
  }, [state])

  const settings = activeSettings(state)
  const defaults = builtinDefaults(state)

  return {
    settings,
    activeLabel: activeLabel(state),
    options: listProfiles(state) satisfies ProfileOption[],
    activeId: state.activeId,
    overridden: isBuiltinOverridden(state),
    defaultLow: defaults?.lowThresholdEv ?? null,
    defaultHigh: defaults?.highThresholdEv ?? null,
    customCount: state.custom.length,
    select(id: string) {
      setState((current) => selectProfile(current, id))
    },
    setLow(value: number) {
      setState((current) => withLowThreshold(current, value))
    },
    setHigh(value: number) {
      setState((current) => withHighThreshold(current, value))
    },
    applyCutoffs(low: number | null, high: number | null) {
      setState((current) =>
        withThresholds(current, {
          ...(low !== null ? { lowThresholdEv: low } : {}),
          ...(high !== null ? { highThresholdEv: high } : {}),
        }),
      )
    },
    saveCustom(name: string, flashMode: FlashMode): string | null {
      const trimmed = name.trim()
      if (!trimmed) return '未有名'
      if ([...trimmed].length > 24) return '太長'
      if (state.custom.length >= MAX_CUSTOM) return '已滿'
      setState((current) => addCustomProfile(current, trimmed, flashMode))
      return null
    },
    removeCustom(id: string) {
      setState((current) => removeCustomProfile(current, id))
    },
    resetThreshold() {
      setState((current) => clearOverride(current))
    },
  }
}
