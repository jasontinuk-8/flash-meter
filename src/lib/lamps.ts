import type { FlashMode } from './profiles'
import type { VerdictId } from './recommend'

export interface LampDisplay {
  /** How many lamp sockets the profile has. */
  slots: 1 | 2
  /** How many of those lamps are lit, from the left. */
  lit: 0 | 1 | 2
  label: string
}

/**
 * Hardware face of a verdict.
 * Dual: 0 唔使閃, 1 一段光, 2 全開閃. Fill-flash lights the first lamp.
 * Single: one lamp, off or 開閃燈.
 */
export function lampDisplay(flashMode: FlashMode, verdictId: VerdictId | null): LampDisplay {
  if (flashMode === 'single') {
    const lit = verdictId !== null && verdictId !== 'off' ? 1 : 0
    return { slots: 1, lit, label: verdictId === null ? '揀相測光' : lit ? '開閃燈' : '唔使閃' }
  }
  if (verdictId === null) return { slots: 2, lit: 0, label: '揀相測光' }
  if (verdictId === 'off') return { slots: 2, lit: 0, label: '唔使閃' }
  if (verdictId === 'high' || verdictId === 'very-dark') return { slots: 2, lit: 2, label: '全開閃' }
  return { slots: 2, lit: 1, label: '一段光' }
}
