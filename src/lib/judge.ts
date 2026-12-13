import type { EvSource, LumaStats } from './types'
import { describeVerdict, recommendFromEv, recommendFromPixels, type Verdict } from './recommend'

export function judgeMeasurement(
  measurement: { ev100: number | null; source: EvSource; luma: LumaStats | null },
  threshold: number,
): Verdict {
  if (measurement.ev100 !== null && measurement.source !== 'pixels') {
    return describeVerdict(
      recommendFromEv(measurement.ev100, threshold, measurement.luma?.backlit ?? false),
      false,
    )
  }
  if (measurement.luma) {
    return describeVerdict(recommendFromPixels(measurement.luma.mean, measurement.luma.backlit), true)
  }
  return describeVerdict('on', true)
}
