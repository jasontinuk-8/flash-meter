import { useEffect, useRef, useState } from 'react'
import { HistoryRow } from './components/HistoryRow'
import { ProfileCard } from './components/ProfileCard'
import { SnapDock } from './components/SnapDock'
import { VerdictPanel } from './components/VerdictPanel'
import { useProfiles } from './hooks/useProfiles'
import { judgeMeasurement } from './lib/judge'
import { readPhoto } from './lib/readPhoto'
import type { Measurement } from './lib/types'

const LED: Record<string, string> = {
  ok: 'OFF',
  warn: 'ON',
  danger: 'DARK',
  fill: 'FILL',
  busy: 'BUSY',
  idle: 'STBY',
}

export function App() {
  const profiles = useProfiles()
  const [history, setHistory] = useState<Measurement[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [phase, setPhase] = useState<'idle' | 'reading'>('idle')
  const [error, setError] = useState<string | null>(null)
  const lcdRef = useRef<HTMLElement>(null)

  const selected = history.find((item) => item.id === selectedId) ?? null
  const verdict = selected ? judgeMeasurement(selected, profiles.threshold) : null
  const tone = phase === 'reading' ? 'busy' : (verdict?.tone ?? 'idle')

  useEffect(() => {
    if (!selectedId || !lcdRef.current) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    lcdRef.current.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }, [selectedId])

  async function onFile(file: File) {
    setPhase('reading')
    setError(null)
    try {
      const measurement = await readPhoto(file)
      setHistory((items) => [measurement, ...items].slice(0, 5))
      setSelectedId(measurement.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : '測光失敗 / Metering failed.')
    } finally {
      setPhase('idle')
    }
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
          <span className="led-caption">{LED[tone] ?? 'STBY'}</span>
        </div>
      </header>
      <div className="scroll">
        <VerdictPanel
          ref={lcdRef}
          measurement={selected}
          threshold={profiles.threshold}
          profileLabel={profiles.activeLabel}
          phase={phase}
        />
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        <ProfileCard
          options={profiles.options}
          activeId={profiles.activeId}
          threshold={profiles.threshold}
          overridden={profiles.overridden}
          defaultThreshold={profiles.defaultThreshold}
          onSelect={profiles.select}
          onThreshold={profiles.setThreshold}
          onSave={profiles.saveCustom}
          onDelete={profiles.removeCustom}
          onReset={profiles.resetThreshold}
        />
        <HistoryRow
          items={history}
          selectedId={selectedId}
          threshold={profiles.threshold}
          onSelect={setSelectedId}
          onClear={() => {
            setHistory([])
            setSelectedId(null)
          }}
        />
      </div>
      <SnapDock busy={phase === 'reading'} onFile={onFile} />
    </div>
  )
}
