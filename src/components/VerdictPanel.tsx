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
  const showReading = Boolean(measurement && phase !== 'reading')
  const missingExif = Boolean(measurement?.exifMissing && showReading)
  const verdict = showReading && measurement && !missingExif ? judgeMeasurement(measurement, settings) : null
  const backlit = Boolean(measurement?.luma?.backlit && verdict)
  const lamps = lampDisplay(settings.flashMode, missingExif || !showReading ? null : (verdict?.id ?? null), backlit)
  const evText = missingExif || measurement?.ev100 == null ? null : formatEv(measurement.ev100)
  const luxText = missingExif || measurement?.lux == null ? null : formatLux(measurement.lux)
  const canCalibrate = Boolean(
    showReading && measurement && !missingExif && measurement.ev100 !== null && measurement.source !== 'pixels',
  )

  return (
    <section
      className="meter"
      ref={ref}
      data-testid="lcd"
      data-lamps={lamps.lit}
      data-slots={lamps.slots}
      data-pulse={lamps.pulse ? 'true' : 'false'}
    >
      <div className={`lamp-bezel${phase === 'reading' ? ' is-busy' : ''}`} aria-hidden="true">
        <div className="lamp-row">
          {Array.from({ length: lamps.slots }, (_, index) => (
            <span
              key={index}
              className={index < lamps.lit ? (lamps.pulse ? 'socket is-on is-backlit' : 'socket is-on') : 'socket'}
            >
              <span className="diode" />
            </span>
          ))}
        </div>
      </div>
      {missingExif ? null : (
        <p className="status-label" data-testid="verdict" role="status" aria-live="polite">
          {phase === 'reading' ? '測光中' : lamps.label}
          {backlit ? (
            <span className="badge" data-testid="backlit">
              背光
            </span>
          ) : null}
        </p>
      )}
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
        <p className="warn-line" data-testid="exif-warn" role="status">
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
