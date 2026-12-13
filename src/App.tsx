import { useState } from 'react'
import { CalibrateCard } from './components/CalibrateCard'
import { ProfileCard } from './components/ProfileCard'
import { SnapDock } from './components/SnapDock'
import { VerdictPanel } from './components/VerdictPanel'
import { useCalibration } from './hooks/useCalibration'
import { useProfiles } from './hooks/useProfiles'
import type { CalibrationAdvice, CalibrationLabel } from './lib/calibrate'
import { parseMeterQuery } from './lib/query'
import { readPhoto } from './lib/readPhoto'
import type { ProfileOption } from './lib/profiles'
import type { Measurement } from './lib/types'

const SHORT: Record<string, string> = {
  'camp-snap': 'Camp Snap',
  'disposable-400': 'ISO 400',
  'disposable-800': 'ISO 800',
  indoor: '室內',
}

function pillLabel(profile: ProfileOption): string {
  return SHORT[profile.id] ?? profile.label
}

function bootQuery() {
  if (typeof window === 'undefined') return { measurement: null as Measurement | null, error: null as string | null, profileId: null as string | null }
  return parseMeterQuery(window.location.search)
}

export function App() {
  const profiles = useProfiles()
  const calibration = useCalibration()
  const [boot] = useState(bootQuery)
  const [tab, setTab] = useState<'meter' | 'calibrate' | 'settings'>('meter')
  const [measurement, setMeasurement] = useState<Measurement | null>(boot.measurement)
  const [phase, setPhase] = useState<'idle' | 'reading'>('idle')
  const [error, setError] = useState<string | null>(boot.error)

  const settings = profiles.settings
  const samples = calibration.samplesFor(profiles.activeId)

  async function read(file: File) {
    setPhase('reading')
    setError(null)
    try {
      const next = await readPhoto(file)
      setMeasurement(next)
      if (next.exifMissing || next.ev100 === null) setError('冇 EXIF，請用「相簿」')
    } catch {
      setError('讀唔到')
    } finally {
      setPhase('idle')
    }
  }

  function logSample(label: CalibrationLabel) {
    if (!measurement || measurement.exifMissing || measurement.ev100 === null || measurement.source === 'pixels') return
    calibration.add(profiles.activeId, {
      ev100: measurement.ev100,
      label,
      fNumber: measurement.fNumber,
      exposureTime: measurement.exposureTime,
      iso: measurement.iso,
      at: measurement.at,
    })
    setError(null)
  }

  function applyAdvice(advice: CalibrationAdvice) {
    profiles.applyCutoffs(advice.low.value, advice.high?.value ?? null)
  }

  return (
    <div className="device">
      <header className="top">
        <div className="pills" role="listbox" aria-label="相機">
          {profiles.options.map((profile) => (
            <button
              key={profile.id}
              type="button"
              className={profile.id === profiles.activeId ? 'pill is-on' : 'pill'}
              aria-pressed={profile.id === profiles.activeId}
              data-testid={profile.id === profiles.activeId ? 'profile' : undefined}
              onClick={() => profiles.select(profile.id)}
            >
              {pillLabel(profile)}
            </button>
          ))}
        </div>
        <div className="tabs" role="tablist" aria-label="畫面">
          <button type="button" role="tab" aria-selected={tab === 'meter'} onClick={() => setTab('meter')}>
            測光
          </button>
          <button type="button" role="tab" aria-selected={tab === 'calibrate'} onClick={() => setTab('calibrate')}>
            校準
          </button>
          <button type="button" role="tab" aria-selected={tab === 'settings'} onClick={() => setTab('settings')}>
            設定
          </button>
        </div>
      </header>
      <div className={tab === 'meter' ? 'stage is-meter' : 'stage'}>
        {tab === 'meter' ? (
          <>
            <VerdictPanel
              measurement={measurement}
              settings={settings}
              phase={phase}
              onCalibrate={() => setTab('calibrate')}
            />
            {error && !measurement?.exifMissing ? (
              <p className="warn-line" role="alert">
                {error}
              </p>
            ) : null}
          </>
        ) : null}
        {tab === 'calibrate' ? (
          <CalibrateCard
            settings={settings}
            measurement={measurement}
            samples={samples}
            busy={phase === 'reading'}
            error={error}
            onLog={logSample}
            onFile={(file) => void read(file)}
            onDelete={(id) => calibration.remove(profiles.activeId, id)}
            onClear={() => calibration.clear(profiles.activeId)}
            onApply={applyAdvice}
          />
        ) : null}
        {tab === 'settings' ? (
          <ProfileCard
            options={profiles.options}
            activeId={profiles.activeId}
            flashMode={settings.flashMode}
            lowThresholdEv={settings.lowThresholdEv}
            highThresholdEv={settings.highThresholdEv}
            overridden={profiles.overridden}
            onLow={profiles.setLow}
            onHigh={profiles.setHigh}
            onSave={profiles.saveCustom}
            onDelete={(id) => {
              profiles.removeCustom(id)
              calibration.clear(id)
            }}
            onReset={profiles.resetThreshold}
          />
        ) : null}
      </div>
      {tab === 'meter' ? <SnapDock busy={phase === 'reading'} onFile={(file) => void read(file)} /> : null}
    </div>
  )
}
