export const THRESHOLD_MIN = 5
export const THRESHOLD_MAX = 13
export const THRESHOLD_STEP = 0.5
export const THRESHOLD_GAP = 0.5
export const MAX_CUSTOM = 8
export const STORAGE_KEY = 'flash-meter.profiles.v1'

export type FlashMode = 'single' | 'dual'

export interface BuiltinProfile {
  id: string
  nameZh: string
  nameEn: string
  flashMode: FlashMode
  /** OFF vs ON for single flash, or OFF vs LOW for dual flash. */
  lowThresholdEv: number
  /** LOW vs HIGH. Ignored when `flashMode` is single. */
  highThresholdEv: number
}

export const BUILTIN_PROFILES: readonly BuiltinProfile[] = [
  {
    id: 'camp-snap',
    nameZh: 'Camp Snap / 數碼傻瓜機',
    nameEn: 'Camp Snap',
    flashMode: 'dual',
    lowThresholdEv: 10,
    highThresholdEv: 7.5,
  },
  {
    id: 'disposable-400',
    nameZh: '即棄菲林機 ISO 400',
    nameEn: 'Disposable ISO 400',
    flashMode: 'single',
    lowThresholdEv: 11,
    highThresholdEv: 8.5,
  },
  {
    id: 'disposable-800',
    nameZh: '即棄菲林機 ISO 800',
    nameEn: 'Disposable ISO 800',
    flashMode: 'single',
    lowThresholdEv: 10,
    highThresholdEv: 7.5,
  },
  {
    id: 'indoor',
    nameZh: '低光 / 室內寬鬆模式',
    nameEn: 'Low light / indoor',
    flashMode: 'single',
    lowThresholdEv: 8,
    highThresholdEv: 5.5,
  },
]

export interface CustomProfile {
  id: string
  name: string
  flashMode: FlashMode
  lowThresholdEv: number
  highThresholdEv: number
}

/** Partial override. A legacy stored number is read as `lowThresholdEv`. */
export interface ProfileOverride {
  lowThresholdEv?: number
  highThresholdEv?: number
}

export interface ProfileState {
  activeId: string
  overrides: Record<string, ProfileOverride>
  custom: CustomProfile[]
}

export interface ProfileOption {
  id: string
  label: string
  detail: string
  flashMode: FlashMode
  lowThresholdEv: number
  highThresholdEv: number
  builtIn: boolean
}

export interface ActiveSettings {
  flashMode: FlashMode
  lowThresholdEv: number
  highThresholdEv: number
}

export function defaultProfileState(): ProfileState {
  return { activeId: 'camp-snap', overrides: {}, custom: [] }
}

export function snapThreshold(value: number): number {
  if (!Number.isFinite(value)) return 9.5
  const clamped = Math.min(THRESHOLD_MAX, Math.max(THRESHOLD_MIN, value))
  const steps = Math.round((clamped - THRESHOLD_MIN) / THRESHOLD_STEP)
  const snapped = THRESHOLD_MIN + steps * THRESHOLD_STEP
  return Math.min(THRESHOLD_MAX, Math.max(THRESHOLD_MIN, snapped))
}

/** A stored single cutoff becomes a dual pair with the high step 2.5 EV darker. */
export function defaultHighFor(low: number): number {
  const lowCut = snapThreshold(low)
  let high = snapThreshold(lowCut - 2.5)
  if (lowCut - high < THRESHOLD_GAP) high = snapThreshold(lowCut - THRESHOLD_GAP)
  return Math.max(THRESHOLD_MIN, high)
}

/**
 * Keep the LOW/HIGH cutoff at least 0.5 EV below the OFF/LOW cutoff.
 * The slider that just moved stays put unless it is already on the 5 or 13 wall.
 */
export function enforceGap(
  low: number,
  high: number,
  moved: 'low' | 'high',
): { low: number; high: number } {
  let lowCut = snapThreshold(low)
  let highCut = snapThreshold(high)
  if (lowCut - highCut >= THRESHOLD_GAP) return { low: lowCut, high: highCut }
  if (moved === 'low') {
    highCut = snapThreshold(lowCut - THRESHOLD_GAP)
    if (lowCut - highCut < THRESHOLD_GAP) {
      highCut = THRESHOLD_MIN
      lowCut = snapThreshold(highCut + THRESHOLD_GAP)
    }
  } else {
    lowCut = snapThreshold(highCut + THRESHOLD_GAP)
    if (lowCut - highCut < THRESHOLD_GAP) {
      lowCut = THRESHOLD_MAX
      highCut = snapThreshold(lowCut - THRESHOLD_GAP)
    }
  }
  return { low: lowCut, high: highCut }
}

function builtin(id: string): BuiltinProfile | undefined {
  return BUILTIN_PROFILES.find((profile) => profile.id === id)
}

function readOverride(value: unknown): ProfileOverride | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { lowThresholdEv: snapThreshold(value) }
  }
  if (typeof value !== 'object' || value === null) return null
  const entry = value as Record<string, unknown>
  const override: ProfileOverride = {}
  const lowSource =
    typeof entry.lowThresholdEv === 'number'
      ? entry.lowThresholdEv
      : typeof entry.threshold === 'number'
        ? entry.threshold
        : null
  if (lowSource !== null && Number.isFinite(lowSource)) override.lowThresholdEv = snapThreshold(lowSource)
  if (typeof entry.highThresholdEv === 'number' && Number.isFinite(entry.highThresholdEv)) {
    override.highThresholdEv = snapThreshold(entry.highThresholdEv)
  }
  if (override.lowThresholdEv === undefined && override.highThresholdEv === undefined) return null
  return override
}

export function sanitizeProfileState(input: unknown): ProfileState {
  const base = defaultProfileState()
  const record = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : null
  if (!record) return base

  const custom: CustomProfile[] = []
  if (Array.isArray(record.custom)) {
    for (const item of record.custom) {
      if (typeof item !== 'object' || item === null) continue
      const entry = item as Record<string, unknown>
      if (typeof entry.id !== 'string' || typeof entry.name !== 'string') continue
      const name = [...entry.name.trim()].slice(0, 24).join('')
      if (!name) continue
      const flashMode: FlashMode = entry.flashMode === 'dual' ? 'dual' : 'single'
      const low = snapThreshold(
        typeof entry.lowThresholdEv === 'number'
          ? entry.lowThresholdEv
          : typeof entry.threshold === 'number'
            ? entry.threshold
            : 9.5,
      )
      const high =
        typeof entry.highThresholdEv === 'number' && Number.isFinite(entry.highThresholdEv)
          ? snapThreshold(entry.highThresholdEv)
          : defaultHighFor(low)
      const paired = flashMode === 'dual' ? enforceGap(low, high, 'low') : { low, high }
      custom.push({
        id: entry.id.slice(0, 80),
        name,
        flashMode,
        lowThresholdEv: paired.low,
        highThresholdEv: paired.high,
      })
      if (custom.length >= MAX_CUSTOM) break
    }
  }

  const overrides: Record<string, ProfileOverride> = {}
  if (typeof record.overrides === 'object' && record.overrides !== null && !Array.isArray(record.overrides)) {
    const raw = record.overrides as Record<string, unknown>
    for (const profile of BUILTIN_PROFILES) {
      const override = readOverride(raw[profile.id])
      if (override) overrides[profile.id] = override
    }
  }

  const activeId = typeof record.activeId === 'string' ? record.activeId : base.activeId
  const known =
    BUILTIN_PROFILES.some((profile) => profile.id === activeId) || custom.some((profile) => profile.id === activeId)

  return {
    activeId: known ? activeId : base.activeId,
    overrides,
    custom,
  }
}

function resolveBuiltin(profile: BuiltinProfile, override: ProfileOverride | undefined): { low: number; high: number } {
  const low = override?.lowThresholdEv ?? profile.lowThresholdEv
  const high = override?.highThresholdEv ?? profile.highThresholdEv
  if (profile.flashMode === 'dual') {
    const moved = override?.highThresholdEv !== undefined && override.lowThresholdEv === undefined ? 'high' : 'low'
    return enforceGap(low, high, moved)
  }
  return { low: snapThreshold(low), high: snapThreshold(high) }
}

export function activeSettings(state: ProfileState): ActiveSettings {
  const custom = state.custom.find((profile) => profile.id === state.activeId)
  if (custom) {
    const paired =
      custom.flashMode === 'dual'
        ? enforceGap(custom.lowThresholdEv, custom.highThresholdEv, 'low')
        : { low: snapThreshold(custom.lowThresholdEv), high: snapThreshold(custom.highThresholdEv) }
    return { flashMode: custom.flashMode, lowThresholdEv: paired.low, highThresholdEv: paired.high }
  }
  const profile = builtin(state.activeId) ?? BUILTIN_PROFILES[0]
  const resolved = resolveBuiltin(profile, state.overrides[profile.id])
  return { flashMode: profile.flashMode, lowThresholdEv: resolved.low, highThresholdEv: resolved.high }
}

export function activeThreshold(state: ProfileState): number {
  return activeSettings(state).lowThresholdEv
}

export function activeLabel(state: ProfileState): string {
  const custom = state.custom.find((profile) => profile.id === state.activeId)
  if (custom) return custom.name
  return (builtin(state.activeId) ?? BUILTIN_PROFILES[0]).nameZh
}

function settingsFor(state: ProfileState, id: string): ActiveSettings {
  return activeSettings({ ...state, activeId: id })
}

export function listProfiles(state: ProfileState): ProfileOption[] {
  const builtins = BUILTIN_PROFILES.map((profile) => {
    const settings = settingsFor(state, profile.id)
    return {
      id: profile.id,
      label: profile.nameZh,
      detail: profile.nameEn,
      flashMode: profile.flashMode,
      lowThresholdEv: settings.lowThresholdEv,
      highThresholdEv: settings.highThresholdEv,
      builtIn: true,
    }
  })
  const custom = state.custom.map((profile) => {
    const settings = settingsFor(state, profile.id)
    return {
      id: profile.id,
      label: profile.name,
      detail: profile.flashMode === 'dual' ? '自訂兩段閃' : '自訂單段閃',
      flashMode: profile.flashMode,
      lowThresholdEv: settings.lowThresholdEv,
      highThresholdEv: settings.highThresholdEv,
      builtIn: false,
    }
  })
  return [...builtins, ...custom]
}

export function isBuiltinOverridden(state: ProfileState): boolean {
  const profile = builtin(state.activeId)
  if (!profile) return false
  const current = activeSettings(state)
  if (current.lowThresholdEv !== profile.lowThresholdEv) return true
  return profile.flashMode === 'dual' && current.highThresholdEv !== profile.highThresholdEv
}

export function builtinDefaults(state: ProfileState): { lowThresholdEv: number; highThresholdEv: number } | null {
  const profile = builtin(state.activeId)
  if (!profile) return null
  return { lowThresholdEv: profile.lowThresholdEv, highThresholdEv: profile.highThresholdEv }
}

export function selectProfile(state: ProfileState, id: string): ProfileState {
  const known = BUILTIN_PROFILES.some((profile) => profile.id === id) || state.custom.some((profile) => profile.id === id)
  if (!known || state.activeId === id) return state
  return { ...state, activeId: id }
}

function commitCutoffs(state: ProfileState, low: number, high: number): ProfileState {
  const profile = builtin(state.activeId)
  if (profile) {
    const nextLow = snapThreshold(low)
    const nextHigh = snapThreshold(high)
    const lowSame = nextLow === profile.lowThresholdEv
    const highSame = profile.flashMode !== 'dual' || nextHigh === profile.highThresholdEv
    if (lowSame && highSame) {
      if (state.overrides[profile.id] === undefined) return state
      const overrides = { ...state.overrides }
      delete overrides[profile.id]
      return { ...state, overrides }
    }
    const override: ProfileOverride = {}
    if (!lowSame) override.lowThresholdEv = nextLow
    if (profile.flashMode === 'dual' && !highSame) override.highThresholdEv = nextHigh
    return { ...state, overrides: { ...state.overrides, [profile.id]: override } }
  }

  let changed = false
  const custom = state.custom.map((item) => {
    if (item.id !== state.activeId) return item
    const nextLow = snapThreshold(low)
    const nextHigh = snapThreshold(high)
    if (item.lowThresholdEv === nextLow && item.highThresholdEv === nextHigh) return item
    changed = true
    return { ...item, lowThresholdEv: nextLow, highThresholdEv: nextHigh }
  })
  return changed ? { ...state, custom } : state
}

export function withLowThreshold(state: ProfileState, value: number): ProfileState {
  const current = activeSettings(state)
  const paired =
    current.flashMode === 'dual'
      ? enforceGap(value, current.highThresholdEv, 'low')
      : { low: snapThreshold(value), high: current.highThresholdEv }
  return commitCutoffs(state, paired.low, paired.high)
}

export function withHighThreshold(state: ProfileState, value: number): ProfileState {
  const current = activeSettings(state)
  if (current.flashMode !== 'dual') return state
  const paired = enforceGap(current.lowThresholdEv, value, 'high')
  return commitCutoffs(state, paired.low, paired.high)
}

export function withThresholds(
  state: ProfileState,
  patch: { lowThresholdEv?: number; highThresholdEv?: number },
): ProfileState {
  if (patch.lowThresholdEv === undefined && patch.highThresholdEv === undefined) return state
  const current = activeSettings(state)
  if (current.flashMode !== 'dual') {
    if (patch.lowThresholdEv === undefined) return state
    return withLowThreshold(state, patch.lowThresholdEv)
  }
  const moved = patch.lowThresholdEv === undefined ? 'high' : 'low'
  const paired = enforceGap(
    patch.lowThresholdEv ?? current.lowThresholdEv,
    patch.highThresholdEv ?? current.highThresholdEv,
    moved,
  )
  return commitCutoffs(state, paired.low, paired.high)
}

export function clearOverride(state: ProfileState): ProfileState {
  if (state.overrides[state.activeId] === undefined) return state
  const overrides = { ...state.overrides }
  delete overrides[state.activeId]
  return { ...state, overrides }
}

export function addCustomProfile(state: ProfileState, name: string, flashMode: FlashMode = 'single'): ProfileState {
  const trimmed = [...name.trim()].slice(0, 24).join('')
  if (!trimmed || state.custom.length >= MAX_CUSTOM) return state
  const current = activeSettings(state)
  const mode: FlashMode = flashMode === 'dual' ? 'dual' : 'single'
  const high = mode === 'dual' && current.flashMode === 'dual' ? current.highThresholdEv : defaultHighFor(current.lowThresholdEv)
  const paired = mode === 'dual' ? enforceGap(current.lowThresholdEv, high, 'low') : { low: snapThreshold(current.lowThresholdEv), high }
  const profile: CustomProfile = {
    id: `custom-${crypto.randomUUID()}`,
    name: trimmed,
    flashMode: mode,
    lowThresholdEv: paired.low,
    highThresholdEv: paired.high,
  }
  return { ...state, activeId: profile.id, custom: [...state.custom, profile] }
}

export function removeCustomProfile(state: ProfileState, id: string): ProfileState {
  if (!state.custom.some((profile) => profile.id === id)) return state
  const custom = state.custom.filter((profile) => profile.id !== id)
  return {
    ...state,
    custom,
    activeId: state.activeId === id ? 'camp-snap' : state.activeId,
  }
}

export function loadProfileState(storage: Pick<Storage, 'getItem'> | null): ProfileState {
  if (!storage) return defaultProfileState()
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return defaultProfileState()
    return sanitizeProfileState(JSON.parse(raw) as unknown)
  } catch {
    return defaultProfileState()
  }
}

export function saveProfileState(storage: Pick<Storage, 'setItem'>, state: ProfileState): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(state))
}
