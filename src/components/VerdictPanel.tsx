import { forwardRef } from 'react'
import { formatAperture, formatEv, formatIso, formatLux, formatShutter } from '../lib/format'
import { judgeMeasurement } from '../lib/judge'
import type { ActiveSettings } from '../lib/profiles'
import type { Measurement } from '../lib/types'
import type { VerdictTone } from '../lib/recommend'

export const VerdictPanel = forwardRef<
  HTMLElement,
  {
    measurement: Measurement | null
    settings: ActiveSettings
    profileLabel: string
    phase: 'idle' | 'reading'
  }
>(function VerdictPanel({ measurement, settings, profileLabel, phase }, ref) {
  const verdict = measurement ? judgeMeasurement(measurement, settings) : null
  const tone: VerdictTone | 'idle' | 'busy' = phase === 'reading' ? 'busy' : (verdict?.tone ?? 'idle')
  const evText = measurement?.ev100 == null ? '--.-' : formatEv(measurement.ev100)
  const luxText = measurement?.lux == null ? '---' : formatLux(measurement.lux)
  const basis =
    settings.flashMode === 'dual'
      ? `低檔 EV ${settings.lowThresholdEv.toFixed(1)} · 高檔 EV ${settings.highThresholdEv.toFixed(1)} · ${profileLabel}`
      : `門檻 EV ${settings.lowThresholdEv.toFixed(1)} · ${profileLabel}`

  return (
    <section className="bezel" ref={ref} data-testid="lcd" data-tone={tone}>
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <div className="lcd">
        <p className="status-kicker">{measurement ? 'METER' : 'READY'}</p>
        <p
          className={verdict ? `verdict-zh tone-${verdict.tone}` : 'verdict-zh is-ready'}
          data-testid="verdict"
          role="status"
          aria-live="polite"
        >
          {phase === 'reading' && !measurement ? '計數中…' : (verdict?.zh ?? '未測光')}
        </p>
        <p className="verdict-en" data-testid="verdict-en">
          {phase === 'reading' && !measurement ? 'READING' : (verdict?.en ?? 'Snap to meter')}
        </p>
        <div className="meters">
          <div>
            <span className="kicker" title="log2(N² / t) − log2(ISO / 100)">
              EV<sub>100</sub>
            </span>
            <strong className="ev-num" data-testid="ev">
              {evText}
            </strong>
          </div>
          <div>
            <span className="kicker" title="2.5 × 2^EV100">
              LUX
            </span>
            <strong className="lux-num" data-testid="lux">
              {luxText}
            </strong>
          </div>
        </div>
        <div className="exif-vals">
          <span data-testid="aperture">{formatAperture(measurement?.fNumber ?? null)}</span>
          <span data-testid="shutter">{formatShutter(measurement?.exposureTime ?? null)}</span>
          <span data-testid="iso">{formatIso(measurement?.iso ?? null)}</span>
        </div>
        <p className="hint">
          {verdict ? verdict.hintZh : '撳下面影一張，即刻知道開邊檔閃光燈。'}
          <span className="en" lang="en">
            {verdict ? verdict.hintEn : 'Snap once. The meter says which flash setting to use.'}
          </span>
        </p>
        <p className="basis" data-testid="basis">
          {basis}
        </p>
      </div>
    </section>
  )
})
