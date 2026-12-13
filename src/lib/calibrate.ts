import type { FlashMode } from './profiles'
import { THRESHOLD_GAP, enforceGap, snapThreshold } from './profiles'

export const CALIBRATION_KEY = 'flash-meter.calibration.v1'
export const MAX_SAMPLES = 40

export type CalibrationLabel = 'off' | 'on' | 'low' | 'high'

export interface CalibrationSample {
  id: string
  at: number
  ev100: number
  label: CalibrationLabel
  fNumber: number | null
  exposureTime: number | null
  iso: number | null
}

export interface CalibrationStore {
  byProfile: Record<string, CalibrationSample[]>
}

export interface NewCalibrationSample {
  ev100: number
  label: CalibrationLabel
  fNumber: number | null
  exposureTime: number | null
  iso: number | null
  at?: number
  id?: string
}

export interface CutoffEstimate {
  value: number | null
  overlap: boolean
  partial: boolean
  brighterCount: number
  darkerCount: number
  brighterMin: number | null
  darkerMax: number | null
  noteZh: string
}

export interface CalibrationAdvice {
  flashMode: FlashMode
  /** OFF vs ON for single flash, or OFF vs LOW for dual flash. */
  low: CutoffEstimate
  /** LOW vs HIGH. Null on a single-flash profile. */
  high: CutoffEstimate | null
}

const LABELS = new Set<CalibrationLabel>(['off', 'on', 'low', 'high'])
const MISSING_NOTE = '未有相鄰檔位樣本，暫時計唔到呢道門檻。'

export function emptyCalibration(): CalibrationStore {
  return { byProfile: {} }
}

function formatEv(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1)
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `cal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function readSample(input: unknown): CalibrationSample | null {
  if (typeof input !== 'object' || input === null) return null
  const entry = input as Record<string, unknown>
  if (typeof entry.id !== 'string' || typeof entry.label !== 'string' || !LABELS.has(entry.label as CalibrationLabel)) {
    return null
  }
  if (typeof entry.ev100 !== 'number' || !Number.isFinite(entry.ev100)) return null
  const nullable = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null)
  return {
    id: entry.id.slice(0, 80),
    at: typeof entry.at === 'number' && Number.isFinite(entry.at) ? entry.at : 0,
    ev100: entry.ev100,
    label: entry.label as CalibrationLabel,
    fNumber: nullable(entry.fNumber),
    exposureTime: nullable(entry.exposureTime),
    iso: nullable(entry.iso),
  }
}

export function sanitizeCalibration(input: unknown): CalibrationStore {
  if (typeof input !== 'object' || input === null) return emptyCalibration()
  const source = (input as Record<string, unknown>).byProfile
  if (typeof source !== 'object' || source === null || Array.isArray(source)) return emptyCalibration()
  const byProfile: Record<string, CalibrationSample[]> = {}
  for (const [profileId, items] of Object.entries(source)) {
    if (!profileId || profileId.length > 80 || !Array.isArray(items)) continue
    const samples: CalibrationSample[] = []
    for (const item of items) {
      const sample = readSample(item)
      if (!sample) continue
      samples.push(sample)
      if (samples.length >= MAX_SAMPLES) break
    }
    if (samples.length > 0) byProfile[profileId] = samples
  }
  return { byProfile }
}

export function samplesFor(store: CalibrationStore, profileId: string): CalibrationSample[] {
  return store.byProfile[profileId] ?? []
}

export function addSample(store: CalibrationStore, profileId: string, sample: NewCalibrationSample): CalibrationStore {
  if (!profileId || !LABELS.has(sample.label) || !Number.isFinite(sample.ev100)) return store
  const next: CalibrationSample = {
    id: sample.id?.slice(0, 80) || newId(),
    at: sample.at ?? Date.now(),
    ev100: sample.ev100,
    label: sample.label,
    fNumber: sample.fNumber,
    exposureTime: sample.exposureTime,
    iso: sample.iso,
  }
  const existing = store.byProfile[profileId] ?? []
  return {
    byProfile: {
      ...store.byProfile,
      [profileId]: [next, ...existing].slice(0, MAX_SAMPLES),
    },
  }
}

export function removeSample(store: CalibrationStore, profileId: string, sampleId: string): CalibrationStore {
  const existing = store.byProfile[profileId]
  if (!existing) return store
  const next = existing.filter((sample) => sample.id !== sampleId)
  const byProfile = { ...store.byProfile }
  if (next.length === 0) delete byProfile[profileId]
  else byProfile[profileId] = next
  return { byProfile }
}

export function clearSamples(store: CalibrationStore, profileId: string): CalibrationStore {
  if (!store.byProfile[profileId]) return store
  const byProfile = { ...store.byProfile }
  delete byProfile[profileId]
  return { byProfile }
}

export function loadCalibration(storage: Pick<Storage, 'getItem'> | null): CalibrationStore {
  if (!storage) return emptyCalibration()
  try {
    const raw = storage.getItem(CALIBRATION_KEY)
    if (!raw) return emptyCalibration()
    return sanitizeCalibration(JSON.parse(raw) as unknown)
  } catch {
    return emptyCalibration()
  }
}

export function saveCalibration(storage: Pick<Storage, 'setItem'>, store: CalibrationStore): void {
  storage.setItem(CALIBRATION_KEY, JSON.stringify(store))
}

function evs(samples: CalibrationSample[], label: CalibrationLabel): number[] {
  return samples.filter((sample) => sample.label === label).map((sample) => sample.ev100)
}

function emptyCutoff(brighterCount: number, darkerCount: number): CutoffEstimate {
  return {
    value: null,
    overlap: false,
    partial: false,
    brighterCount,
    darkerCount,
    brighterMin: null,
    darkerMax: null,
    noteZh: MISSING_NOTE,
  }
}

/**
 * Cutoff is the midpoint between the darker edge of the brighter class
 * (its minimum EV) and the brighter edge of the darker class (its maximum EV).
 */
function adjacentCutoff(
  brighter: number[],
  darker: number[],
  brighterName: string,
  darkerName: string,
): CutoffEstimate {
  if (brighter.length === 0 || darker.length === 0) return emptyCutoff(brighter.length, darker.length)
  const brighterMin = Math.min(...brighter)
  const darkerMax = Math.max(...darker)
  const overlap = darkerMax >= brighterMin
  const value = snapThreshold((brighterMin + darkerMax) / 2)
  const noteZh = overlap
    ? `樣本有重疊：${brighterName}最暗 EV ${formatEv(brighterMin)}，${darkerName}最光 EV ${formatEv(darkerMax)}，門檻仍取中間 EV ${formatEv(value)}。`
    : `${brighterName}最暗 EV ${formatEv(brighterMin)}，${darkerName}最光 EV ${formatEv(darkerMax)}，門檻取中間 EV ${formatEv(value)}。`
  return {
    value,
    overlap,
    partial: false,
    brighterCount: brighter.length,
    darkerCount: darker.length,
    brighterMin,
    darkerMax,
    noteZh,
  }
}

function splitMissingMiddle(off: number[], high: number[]): { low: CutoffEstimate; high: CutoffEstimate } {
  const offMin = Math.min(...off)
  const highMax = Math.max(...high)
  const span = offMin - highMax
  let lowRaw: number
  let highRaw: number
  if (span >= 1) {
    highRaw = highMax + span / 3
    lowRaw = highMax + (span * 2) / 3
  } else {
    const mid = (offMin + highMax) / 2
    lowRaw = mid + THRESHOLD_GAP / 2
    highRaw = mid - THRESHOLD_GAP / 2
  }
  const separated = enforceGap(lowRaw, highRaw, 'low')
  const overlap = highMax >= offMin
  const noteZh = `未有低檔樣本。用唔使閃最暗 EV ${formatEv(offMin)} 同高檔最光 EV ${formatEv(highMax)}，將中間分成低檔門檻 EV ${formatEv(separated.low)}、高檔門檻 EV ${formatEv(separated.high)}。`
  return {
    low: {
      value: separated.low,
      overlap,
      partial: true,
      brighterCount: off.length,
      darkerCount: 0,
      brighterMin: offMin,
      darkerMax: highMax,
      noteZh,
    },
    high: {
      value: separated.high,
      overlap,
      partial: true,
      brighterCount: 0,
      darkerCount: high.length,
      brighterMin: offMin,
      darkerMax: highMax,
      noteZh,
    },
  }
}

export interface CurrentThresholds {
  lowThresholdEv: number
  highThresholdEv: number
}

function numberedCutoff(value: number, partial: boolean, noteZh: string): CutoffEstimate {
  return {
    value,
    overlap: false,
    partial,
    brighterCount: 0,
    darkerCount: 0,
    brighterMin: null,
    darkerMax: null,
    noteZh,
  }
}

/**
 * Move the OFF/LOW (or single) cutoff.
 * Darkest off sample below it pulls it down. Brightest low/on sample at or above it pushes it up.
 */
function adjustLowCutoff(current: number, off: number[], darker: number[]): { value: number; moved: boolean } {
  let next = snapThreshold(current)
  let moved = false
  if (off.length > 0) {
    const darkest = Math.min(...off)
    if (darkest < next) {
      next = snapThreshold(darkest - THRESHOLD_GAP)
      moved = true
    }
  }
  if (darker.length > 0) {
    const brightest = Math.max(...darker)
    if (brightest >= next) {
      next = snapThreshold(brightest + THRESHOLD_GAP)
      moved = true
    }
  }
  return { value: next, moved }
}

/** Move the LOW/HIGH cutoff. Darkest low sample below it pulls it down. Brightest high sample at or above it pushes it up. */
function adjustHighCutoff(current: number, low: number[], high: number[]): { value: number; moved: boolean } {
  let next = snapThreshold(current)
  let moved = false
  if (low.length > 0) {
    const darkest = Math.min(...low)
    if (darkest < next) {
      next = snapThreshold(darkest - THRESHOLD_GAP)
      moved = true
    }
  }
  if (high.length > 0) {
    const brightest = Math.max(...high)
    if (brightest >= next) {
      next = snapThreshold(brightest + THRESHOLD_GAP)
      moved = true
    }
  }
  return { value: next, moved }
}

function separateMidpoints(lowCut: CutoffEstimate, highCut: CutoffEstimate): { low: CutoffEstimate; high: CutoffEstimate } {
  if (lowCut.value === null || highCut.value === null) return { low: lowCut, high: highCut }
  const separated = enforceGap(lowCut.value, highCut.value, 'low')
  if (separated.low === lowCut.value && separated.high === highCut.value) return { low: lowCut, high: highCut }
  const extra = '兩道門檻太接近，已拉開到最少相差 0.5 EV。'
  return {
    low: { ...lowCut, value: separated.low, noteZh: `${lowCut.noteZh}${extra}` },
    high: { ...highCut, value: separated.high, noteZh: `${highCut.noteZh}${extra}` },
  }
}

export function adviseThresholds(
  samples: CalibrationSample[],
  flashMode: FlashMode,
  current?: CurrentThresholds,
): CalibrationAdvice {
  if (flashMode === 'single') {
    const off = evs(samples, 'off')
    const on = evs(samples, 'on')
    const midpoint = adjacentCutoff(off, on, '唔使閃', '要開閃')
    if (midpoint.value !== null || !current || (off.length === 0 && on.length === 0)) {
      return { flashMode, low: midpoint, high: null }
    }
    const nudged = adjustLowCutoff(current.lowThresholdEv, off, on)
    return {
      flashMode,
      low: numberedCutoff(nudged.value, true, '估算'),
      high: null,
    }
  }

  const off = evs(samples, 'off')
  const low = evs(samples, 'low')
  const high = evs(samples, 'high')
  if (low.length === 0 && off.length > 0 && high.length > 0) {
    const split = splitMissingMiddle(off, high)
    return { flashMode, low: split.low, high: split.high }
  }

  let lowCut = adjacentCutoff(off, low, '唔使閃', '低檔')
  let highCut = adjacentCutoff(low, high, '低檔', '高檔')
  if (lowCut.value !== null && highCut.value !== null) {
    const separated = separateMidpoints(lowCut, highCut)
    return { flashMode, low: separated.low, high: separated.high }
  }
  if (!current || (off.length === 0 && low.length === 0 && high.length === 0)) {
    return { flashMode, low: lowCut, high: highCut }
  }

  const lowNudge = lowCut.value === null ? adjustLowCutoff(current.lowThresholdEv, off, low) : null
  const highNudge = highCut.value === null ? adjustHighCutoff(current.highThresholdEv, low, high) : null
  let lowValue = lowCut.value ?? lowNudge?.value ?? snapThreshold(current.lowThresholdEv)
  let highValue = highCut.value ?? highNudge?.value ?? snapThreshold(current.highThresholdEv)
  const raisedHigh = highNudge?.moved === true && highValue > snapThreshold(current.highThresholdEv)
  const loweredLow = lowNudge?.moved === true && lowValue < snapThreshold(current.lowThresholdEv)
  const paired = enforceGap(lowValue, highValue, raisedHigh && !loweredLow ? 'high' : 'low')
  lowValue = paired.low
  highValue = paired.high
  if (lowCut.value === null) {
    lowCut = numberedCutoff(lowValue, true, '估算')
  } else if (lowCut.value !== lowValue) {
    lowCut = { ...lowCut, value: lowValue }
  }
  if (highCut.value === null) {
    highCut = numberedCutoff(highValue, true, '估算')
  } else if (highCut.value !== highValue) {
    highCut = { ...highCut, value: highValue }
  }
  return { flashMode, low: lowCut, high: highCut }
}
