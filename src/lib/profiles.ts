export const THRESHOLD_MIN = 5
export const THRESHOLD_MAX = 13
export const THRESHOLD_STEP = 0.5
export const MAX_CUSTOM = 8
export const STORAGE_KEY = 'flash-meter.profiles.v1'

export interface BuiltinProfile {
  id: string
  nameZh: string
  nameEn: string
  threshold: number
}

export const BUILTIN_PROFILES: readonly BuiltinProfile[] = [
  { id: 'camp-snap', nameZh: 'Camp Snap / 數碼傻瓜機', nameEn: 'Camp Snap', threshold: 9.5 },
  { id: 'disposable-400', nameZh: '即棄菲林機 ISO 400', nameEn: 'Disposable ISO 400', threshold: 11 },
  { id: 'disposable-800', nameZh: '即棄菲林機 ISO 800', nameEn: 'Disposable ISO 800', threshold: 10 },
  { id: 'indoor', nameZh: '低光 / 室內寬鬆模式', nameEn: 'Low light / indoor', threshold: 8 },
]

export interface CustomProfile {
  id: string
  name: string
  threshold: number
}

export interface ProfileState {
  activeId: string
  overrides: Record<string, number>
  custom: CustomProfile[]
}

export interface ProfileOption {
  id: string
  label: string
  detail: string
  threshold: number
  builtIn: boolean
}

export function defaultProfileState(): ProfileState {
  return { activeId: 'camp-snap', overrides: {}, custom: [] }
}

export function snapThreshold(value: number): number {
  if (!Number.isFinite(value)) return BUILTIN_PROFILES[0].threshold
  const clamped = Math.min(THRESHOLD_MAX, Math.max(THRESHOLD_MIN, value))
  const steps = Math.round((clamped - THRESHOLD_MIN) / THRESHOLD_STEP)
  const snapped = THRESHOLD_MIN + steps * THRESHOLD_STEP
  return Math.min(THRESHOLD_MAX, Math.max(THRESHOLD_MIN, snapped))
}

function builtin(id: string): BuiltinProfile | undefined {
  return BUILTIN_PROFILES.find((profile) => profile.id === id)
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
      custom.push({
        id: entry.id.slice(0, 80),
        name,
        threshold: snapThreshold(typeof entry.threshold === 'number' ? entry.threshold : 9.5),
      })
      if (custom.length >= MAX_CUSTOM) break
    }
  }

  const overrides: Record<string, number> = {}
  if (typeof record.overrides === 'object' && record.overrides !== null) {
    const raw = record.overrides as Record<string, unknown>
    for (const profile of BUILTIN_PROFILES) {
      const value = raw[profile.id]
      if (typeof value === 'number' && Number.isFinite(value)) overrides[profile.id] = snapThreshold(value)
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

export function activeThreshold(state: ProfileState): number {
  const custom = state.custom.find((profile) => profile.id === state.activeId)
  if (custom) return snapThreshold(custom.threshold)
  const profile = builtin(state.activeId) ?? BUILTIN_PROFILES[0]
  return snapThreshold(state.overrides[profile.id] ?? profile.threshold)
}

export function activeLabel(state: ProfileState): string {
  const custom = state.custom.find((profile) => profile.id === state.activeId)
  if (custom) return custom.name
  return (builtin(state.activeId) ?? BUILTIN_PROFILES[0]).nameZh
}

export function listProfiles(state: ProfileState): ProfileOption[] {
  const builtins = BUILTIN_PROFILES.map((profile) => ({
    id: profile.id,
    label: profile.nameZh,
    detail: profile.nameEn,
    threshold: state.overrides[profile.id] ?? profile.threshold,
    builtIn: true,
  }))
  const custom = state.custom.map((profile) => ({
    id: profile.id,
    label: profile.name,
    detail: '自訂',
    threshold: profile.threshold,
    builtIn: false,
  }))
  return [...builtins, ...custom]
}

export function isBuiltinOverridden(state: ProfileState): boolean {
  const profile = builtin(state.activeId)
  if (!profile) return false
  const value = state.overrides[profile.id]
  return value !== undefined && value !== profile.threshold
}

export function selectProfile(state: ProfileState, id: string): ProfileState {
  const known = BUILTIN_PROFILES.some((profile) => profile.id === id) || state.custom.some((profile) => profile.id === id)
  if (!known || state.activeId === id) return state
  return { ...state, activeId: id }
}

export function withThreshold(state: ProfileState, value: number): ProfileState {
  const threshold = snapThreshold(value)
  const profile = builtin(state.activeId)
  if (profile) {
    if (threshold === profile.threshold) {
      if (state.overrides[profile.id] === undefined) return state
      const overrides = { ...state.overrides }
      delete overrides[profile.id]
      return { ...state, overrides }
    }
    return { ...state, overrides: { ...state.overrides, [profile.id]: threshold } }
  }
  let changed = false
  const custom = state.custom.map((item) => {
    if (item.id !== state.activeId || item.threshold === threshold) return item
    changed = true
    return { ...item, threshold }
  })
  return changed ? { ...state, custom } : state
}

export function clearOverride(state: ProfileState): ProfileState {
  if (state.overrides[state.activeId] === undefined) return state
  const overrides = { ...state.overrides }
  delete overrides[state.activeId]
  return { ...state, overrides }
}

export function addCustomProfile(state: ProfileState, name: string): ProfileState {
  const trimmed = [...name.trim()].slice(0, 24).join('')
  if (!trimmed || state.custom.length >= MAX_CUSTOM) return state
  const profile: CustomProfile = {
    id: `custom-${crypto.randomUUID()}`,
    name: trimmed,
    threshold: activeThreshold(state),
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
