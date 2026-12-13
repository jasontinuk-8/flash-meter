import { forwardRef } from 'react'
import { formatAperture, formatEv, formatIso, formatLux, formatShutter } from '../lib/format'
import { judgeMeasurement } from '../lib/judge'
import type { Measurement } from '../lib/types'
import type { VerdictTone } from '../lib/recommend'

export const VerdictPanel = forwardRef<
  HTMLElement,
  {
    measurement: Measurement | null
    threshold: number
    profileLabel: string
    phase: 'idle' | 'reading'
  }
>(function VerdictPanel({ measurement, threshold, profileLabel, phase }, ref) {
  const verdict = measurement ? judgeMeasurement(measurement, threshold) : null
  const tone: VerdictTone | 'idle' | 'busy' = phase === 'reading' ? 'busy' : (verdict?.tone ?? 'idle')
  const evText = measurement?.ev100 == null ? '--.-' : formatEv(measurement.ev100)
  const luxText = measurement?.lux == null ? '---' : formatLux(measurement.lux)
  const luma = measurement?.luma
  const background = luma ? Math.max(luma.upper, luma.outer) : 0
  const showFillNote = Boolean(luma?.backlit && verdict && (verdict.id === 'on' || verdict.id === 'very-dark'))

  return (
    <section className="bezel" ref={ref} data-testid="lcd" data-tone={tone}>
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <span className="screw" aria-hidden="true" />
      <div className="lcd">
        <div className="lcd-top">
          <p className="status-kicker">{measurement ? 'METER' : 'READY'}</p>
          {measurement ? (
            <span className="source" data-testid="source">
              {measurement.source === 'exposure' ? 'EXIF' : measurement.source === 'brightness' ? 'Bv' : 'PIXEL'}
            </span>
          ) : null}
        </div>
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
        <div className="exif-row">
          <div className="exif-vals">
            <span data-testid="aperture">{formatAperture(measurement?.fNumber ?? null)}</span>
            <span data-testid="shutter">{formatShutter(measurement?.exposureTime ?? null)}</span>
            <span data-testid="iso">{formatIso(measurement?.iso ?? null)}</span>
          </div>
          {measurement?.thumbnailUrl ? (
            <img className="thumb" src={measurement.thumbnailUrl} alt="測光畫面縮圖" />
          ) : (
            <div className="thumb placeholder" aria-hidden="true">
              <span />
            </div>
          )}
        </div>
        {measurement?.exifMissing ? (
          <p className="banner" data-testid="exif-note">
            呢張相冇 EXIF（可能已被抽走）。下面係畫面亮度警告，唔係準確測光。
            <span className="en" lang="en">
              EXIF was stripped from this photo. This is a pixel-brightness warning, not a true meter reading.
            </span>
          </p>
        ) : null}
        {measurement?.source === 'brightness' ? (
          <p className="banner" data-testid="bv-note">
            快門、光圈或 ISO 唔齊，所以用 EXIF 亮度值推算 EV₁₀₀。
            <span className="en" lang="en">
              Shutter, aperture, or ISO was missing. EV100 is estimated from BrightnessValue.
            </span>
          </p>
        ) : null}
        <p className="hint">
          {verdict ? verdict.hintZh : '撳下面影一張，即刻知道開唔開閃光燈。'}
          <span className="en" lang="en">
            {verdict ? verdict.hintEn : 'Snap once. The meter says whether to flip the flash on.'}
          </span>
        </p>
        {showFillNote && luma ? (
          <p className="hint fill-note">
            中間主體比背景暗（主體 {Math.round(luma.center)} / 背景 {Math.round(background)}），開閃亦可以補光。
          </p>
        ) : null}
        <p className="basis" data-testid="basis">
          門檻 EV {threshold.toFixed(1)} · {profileLabel}
        </p>
      </div>
    </section>
  )
})
