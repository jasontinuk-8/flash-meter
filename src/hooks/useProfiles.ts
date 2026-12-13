import { useEffect, useState } from 'react'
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

export function useProfiles() {
  const [state, setState] = useState<ProfileState>(() => loadProfileState(safeStorage()))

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
      if (!trimmed) return '先打個相機名'
      if ([...trimmed].length > 24) return '名太長（最多 24 個字）'
      if (state.custom.length >= MAX_CUSTOM) return '最多儲存 8 個自訂相機'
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
