import { forwardRef } from 'react'
import { formatAperture, formatEv, formatIso, formatLux, formatShutter } from '../lib/format'
import { judgeMeasurement } from '../lib/judge'
import { lampDisplay } from '../lib/lamps'
import type { ActiveSettings } from '../lib/profiles'
import type { Measurement } from '../lib/types'

export const VerdictPanel = forwardRef<
  HTMLElement,
  {
    measurement: Measurement | null
    settings: ActiveSettings
    phase: 'idle' | 'reading'
    onCalibrate: () => void
  }
>(function VerdictPanel({ measurement, settings, phase, onCalibrate }, ref) {
  const verdict = measurement ? judgeMeasurement(measurement, settings) : null
  const lamps = lampDisplay(settings.flashMode, phase === 'reading' && !measurement ? null : (verdict?.id ?? null))
  const showReading = Boolean(measurement && phase !== 'reading')
  const evText = measurement?.ev100 == null ? null : formatEv(measurement.ev100)
  const luxText = measurement?.lux == null ? null : formatLux(measurement.lux)
  const backlit = Boolean(measurement?.luma?.backlit && showReading)
  const missingExif = Boolean(measurement?.exifMissing && showReading)
  const canCalibrate = Boolean(measurement && measurement.ev100 !== null && measurement.source !== 'pixels' && showReading)

  return (
    <section className="meter" ref={ref} data-testid="lcd" data-lamps={lamps.lit} data-slots={lamps.slots}>
      <div className={`lamp-bezel${phase === 'reading' ? ' is-busy' : ''}`} aria-hidden="true">
        <div className="lamp-row">
          {Array.from({ length: lamps.slots }, (_, index) => (
            <span key={index} className={index < lamps.lit ? 'socket is-on' : 'socket'}>
              <span className="diode" />
            </span>
          ))}
        </div>
      </div>
      <p className="status-label" data-testid="verdict" role="status" aria-live="polite">
        {phase === 'reading' ? '測光中' : lamps.label}
        {backlit ? (
          <span className="badge" data-testid="backlit">
            背光
          </span>
        ) : null}
      </p>
      {showReading && evText ? (
        <p className="readout">
          <span data-testid="ev">EV {evText}</span>
          {luxText ? (
            <>
              {' · '}
              <span data-testid="lux">{luxText}</span> lux
            </>
          ) : null}
        </p>
      ) : null}
      {showReading && measurement && !measurement.exifMissing ? (
        <p className="exif-line">
          {measurement.fNumber ? <span data-testid="aperture">{formatAperture(measurement.fNumber)}</span> : null}
          {measurement.exposureTime ? (
            <span data-testid="shutter">{formatShutter(measurement.exposureTime).replace(/ s$/, '')}</span>
          ) : null}
          {measurement.iso ? <span data-testid="iso">{formatIso(measurement.iso)}</span> : null}
        </p>
      ) : null}
      {missingExif ? (
        <p className="warn-line" data-testid="exif-warn">
          冇 EXIF，請用「相簿」
        </p>
      ) : null}
      {canCalibrate ? (
        <button type="button" className="jump" onClick={onCalibrate}>
          + 校準
        </button>
      ) : null}
    </section>
  )
})
