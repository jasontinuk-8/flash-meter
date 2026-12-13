import type { ActiveSettings } from './profiles'
import type { EvSource, LumaStats } from './types'
import { describeVerdict, recommendFlash, type Verdict } from './recommend'

/** A verdict exists only for a real exposure reading. Pixel brightness never lights the lamps. */
export function judgeMeasurement(
  measurement: { ev100: number | null; source: EvSource; luma: LumaStats | null },
  settings: number | ActiveSettings,
): Verdict | null {
  if (measurement.ev100 === null || measurement.source !== 'exposure') return null
  const resolved: ActiveSettings =
    typeof settings === 'number'
      ? { flashMode: 'single', lowThresholdEv: settings, highThresholdEv: settings }
      : settings
  return describeVerdict(recommendFlash(measurement.ev100, resolved, measurement.luma?.backlit ?? false), false)
}
