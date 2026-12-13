import { useEffect, useRef, useState } from 'react'
import { CalibrateCard } from './components/CalibrateCard'
import { ProfileCard } from './components/ProfileCard'
import { SnapDock } from './components/SnapDock'
import { VerdictPanel } from './components/VerdictPanel'
import { useCalibration } from './hooks/useCalibration'
import { useProfiles } from './hooks/useProfiles'
import type { CalibrationAdvice, CalibrationLabel } from './lib/calibrate'
import { judgeMeasurement } from './lib/judge'
import { readPhoto } from './lib/readPhoto'
import type { Measurement } from './lib/types'

const LED: Record<string, string> = {
  off: 'OFF',
  on: 'ON',
  'very-dark': 'DARK',
  backlit: 'FILL',
  low: 'LOW',
  high: 'HIGH',
  busy: 'BUSY',
  idle: 'STBY',
}

export function App() {
  const profiles = useProfiles()
  const calibration = useCalibration()
  const [tab, setTab] = useState<'meter' | 'calibrate'>('meter')
  const [measurement, setMeasurement] = useState<Measurement | null>(null)
  const [phase, setPhase] = useState<'idle' | 'reading'>('idle')
  const [error, setError] = useState<string | null>(null)
  const lcdRef = useRef<HTMLElement>(null)

  const settings = profiles.settings
  const verdict = measurement ? judgeMeasurement(measurement, settings) : null
  const ledKey = phase === 'reading' ? 'busy' : (verdict?.id ?? 'idle')
  const tone = phase === 'reading' ? 'busy' : (verdict?.tone ?? 'idle')
  const samples = calibration.samplesFor(profiles.activeId)

  useEffect(() => {
    if (!measurement || tab !== 'meter' || !lcdRef.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    lcdRef.current.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }, [measurement, tab])

  async function read(file: File, target: 'meter' | 'calibrate') {
    setPhase('reading')
    setError(null)
    try {
      const next = await readPhoto(file)
      if (target === 'calibrate' && (next.ev100 === null || next.source === 'pixels')) {
        setError('呢張相冇 EXIF，校準需要準確 EV。請由相簿揀相。')
        return
      }
      setMeasurement(next)
      if (target === 'calibrate') setTab('calibrate')
    } catch (err) {
      setError(err instanceof Error ? err.message : '測光失敗 / Metering failed.')
    } finally {
      setPhase('idle')
    }
  }

  function logSample(label: CalibrationLabel) {
    if (!measurement || measurement.ev100 === null || measurement.source === 'pixels') return
    calibration.add(profiles.activeId, {
      ev100: measurement.ev100,
      label,
      fNumber: measurement.fNumber,
      exposureTime: measurement.exposureTime,
      iso: measurement.iso,
      at: measurement.at,
    })
  }

  function applyAdvice(advice: CalibrationAdvice) {
    profiles.applyCutoffs(advice.low.value, advice.high?.value ?? null)
  }

  return (
    <div className="device">
      <header className="top">
        <div>
          <p className="brand-kicker">LIGHT METER</p>
          <h1>閃光測光</h1>
          <p className="profile-name" data-testid="profile">
            {profiles.activeLabel}
          </p>
        </div>
        <div className="led-wrap" data-tone={tone} aria-hidden="true">
          <span className="led" />
          <span className="led-caption">{LED[ledKey] ?? 'STBY'}</span>
        </div>
      </header>
      <div className="tabs" role="tablist" aria-label="畫面">
        <button type="button" role="tab" aria-selected={tab === 'meter'} onClick={() => setTab('meter')}>
          測光
        </button>
        <button type="button" role="tab" aria-selected={tab === 'calibrate'} onClick={() => setTab('calibrate')}>
          校準
        </button>
      </div>
      <div className="scroll">
        {tab === 'meter' ? (
          <>
            <VerdictPanel ref={lcdRef} measurement={measurement} settings={settings} profileLabel={profiles.activeLabel} phase={phase} />
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
            <ProfileCard
              options={profiles.options}
              activeId={profiles.activeId}
              flashMode={settings.flashMode}
              lowThresholdEv={settings.lowThresholdEv}
              highThresholdEv={settings.highThresholdEv}
              overridden={profiles.overridden}
              defaultLow={profiles.defaultLow}
              defaultHigh={profiles.defaultHigh}
              onSelect={profiles.select}
              onLow={profiles.setLow}
              onHigh={profiles.setHigh}
              onSave={profiles.saveCustom}
              onDelete={(id) => {
                profiles.removeCustom(id)
                calibration.clear(id)
              }}
              onReset={profiles.resetThreshold}
            />
          </>
        ) : (
          <CalibrateCard
            profileLabel={profiles.activeLabel}
            settings={settings}
            measurement={measurement}
            samples={samples}
            busy={phase === 'reading'}
            error={error}
            onLog={logSample}
            onFile={(file) => void read(file, 'calibrate')}
            onDelete={(id) => calibration.remove(profiles.activeId, id)}
            onClear={() => calibration.clear(profiles.activeId)}
            onApply={applyAdvice}
          />
        )}
      </div>
      {tab === 'meter' ? <SnapDock busy={phase === 'reading'} onFile={(file) => void read(file, 'meter')} /> : null}
    </div>
  )
}
