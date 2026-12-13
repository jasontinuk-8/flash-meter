import type { ActiveSettings } from './profiles'
import type { EvSource, LumaStats } from './types'
import { describeVerdict, recommendFlash, recommendFromPixels, type Verdict } from './recommend'

export function judgeMeasurement(
  measurement: { ev100: number | null; source: EvSource; luma: LumaStats | null },
  settings: number | ActiveSettings,
): Verdict {
  const resolved: ActiveSettings =
    typeof settings === 'number'
      ? { flashMode: 'single', lowThresholdEv: settings, highThresholdEv: settings }
      : settings
  if (measurement.ev100 !== null && measurement.source !== 'pixels') {
    return describeVerdict(recommendFlash(measurement.ev100, resolved, measurement.luma?.backlit ?? false), false)
  }
  if (measurement.luma) {
    return describeVerdict(
      recommendFromPixels(measurement.luma.mean, measurement.luma.backlit, resolved.flashMode),
      true,
    )
  }
  return describeVerdict(resolved.flashMode === 'dual' ? 'high' : 'on', true)
}
