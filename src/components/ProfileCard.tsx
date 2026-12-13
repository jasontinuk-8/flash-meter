import { useState, type FormEvent } from 'react'
import {
  THRESHOLD_MAX,
  THRESHOLD_MIN,
  THRESHOLD_STEP,
  type FlashMode,
  type ProfileOption,
} from '../lib/profiles'

export function ProfileCard({
  options,
  activeId,
  flashMode,
  lowThresholdEv,
  highThresholdEv,
  overridden,
  onLow,
  onHigh,
  onSave,
  onDelete,
  onReset,
}: {
  options: ProfileOption[]
  activeId: string
  flashMode: FlashMode
  lowThresholdEv: number
  highThresholdEv: number
  overridden: boolean
  onLow: (value: number) => void
  onHigh: (value: number) => void
  onSave: (name: string, flashMode: FlashMode) => string | null
  onDelete: (id: string) => void
  onReset: () => void
}) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState<FlashMode>(flashMode)
  const [saveError, setSaveError] = useState<string | null>(null)
  const dual = flashMode === 'dual'
  const active = options.find((profile) => profile.id === activeId)

  function submit(event: FormEvent) {
    event.preventDefault()
    const message = onSave(name, mode)
    if (message) {
      setSaveError(message)
      return
    }
    setName('')
    setSaveError(null)
  }

  return (
    <section className="sheet">
      <div className="slider-head">
        <label htmlFor="threshold">{dual ? '低檔' : '門檻'}</label>
        <strong data-testid="threshold">EV {lowThresholdEv.toFixed(1)}</strong>
      </div>
      <input
        id="threshold"
        className="slider"
        type="range"
        min={THRESHOLD_MIN}
        max={THRESHOLD_MAX}
        step={THRESHOLD_STEP}
        value={lowThresholdEv}
        aria-valuetext={`EV ${lowThresholdEv.toFixed(1)}`}
        onChange={(event) => onLow(Number(event.target.value))}
      />
      {dual ? (
        <>
          <div className="slider-head">
            <label htmlFor="high-threshold">高檔</label>
            <strong data-testid="high-threshold">EV {highThresholdEv.toFixed(1)}</strong>
          </div>
          <input
            id="high-threshold"
            className="slider"
            type="range"
            min={THRESHOLD_MIN}
            max={THRESHOLD_MAX}
            step={THRESHOLD_STEP}
            value={highThresholdEv}
            aria-valuetext={`EV ${highThresholdEv.toFixed(1)}`}
            onChange={(event) => onHigh(Number(event.target.value))}
          />
        </>
      ) : null}
      {overridden ? (
        <button type="button" className="text-btn" onClick={onReset}>
          預設
        </button>
      ) : null}
      {active && !active.builtIn ? (
        <button type="button" className="text-btn" onClick={() => onDelete(active.id)}>
          刪除
        </button>
      ) : null}
      <div className="mode-pick" role="group" aria-label="段數">
        <button type="button" aria-pressed={mode === 'single'} onClick={() => setMode('single')}>
          單段
        </button>
        <button type="button" aria-pressed={mode === 'dual'} onClick={() => setMode('dual')}>
          兩段
        </button>
      </div>
      <form className="name-row" onSubmit={submit}>
        <input
          type="text"
          name="camera-name"
          maxLength={24}
          placeholder="相機名"
          aria-label="相機名"
          enterKeyHint="done"
          autoComplete="off"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setSaveError(null)
          }}
        />
        <button type="submit">儲存</button>
      </form>
      {saveError ? <p className="warn-line">{saveError}</p> : null}
    </section>
  )
}
