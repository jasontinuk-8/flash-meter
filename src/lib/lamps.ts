import type { FlashMode } from './profiles'
import type { VerdictId } from './recommend'

export interface LampDisplay {
  /** How many lamp sockets the profile has. */
  slots: 1 | 2
  /** How many lamps glow, from the left. A blinking fill lamp counts. */
  lit: 0 | 1 | 2
  /** Lit lamps breathe when the EXIF scene is backlit. */
  pulse: boolean
  label: string
}

/**
 * Hardware face of a verdict.
 * Dual: 0 唔使閃, 1 一段光, 2 全開閃.
 * Backlight makes the glowing lamps pulse. Fill-flash, when the exposure
 * itself would leave every lamp dark, pulses the first lamp only.
 */
export function lampDisplay(flashMode: FlashMode, verdictId: VerdictId | null, backlit = false): LampDisplay {
  const sceneBacklit = backlit || verdictId === 'backlit'
  if (flashMode === 'single') {
    if (verdictId === null) return { slots: 1, lit: 0, pulse: false, label: '揀相測光' }
    const needsFlash = verdictId !== 'off' && verdictId !== 'backlit'
    if (!needsFlash && sceneBacklit) return { slots: 1, lit: 1, pulse: true, label: '唔使閃' }
    return {
      slots: 1,
      lit: needsFlash ? 1 : 0,
      pulse: sceneBacklit && needsFlash,
      label: needsFlash ? '開閃燈' : '唔使閃',
    }
  }
  if (verdictId === null) return { slots: 2, lit: 0, pulse: false, label: '揀相測光' }
  const lit: 0 | 1 | 2 = verdictId === 'high' || verdictId === 'very-dark' ? 2 : verdictId === 'off' || verdictId === 'backlit' ? 0 : 1
  const label = lit === 2 ? '全開閃' : lit === 1 ? '一段光' : '唔使閃'
  if (lit === 0 && sceneBacklit) return { slots: 2, lit: 1, pulse: true, label: '唔使閃' }
  return { slots: 2, lit, pulse: sceneBacklit && lit > 0, label }
}
