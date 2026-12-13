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
  defaultLow,
  defaultHigh,
  onSelect,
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
  defaultLow: number | null
  defaultHigh: number | null
  onSelect: (id: string) => void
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
    <fieldset className="panel">
      <legend>
        <span className="legend-en">CAMERA</span>
        相機
      </legend>
      <div className="chips">
        {options.map((profile) => (
          <div key={profile.id} className={profile.id === activeId ? 'chip is-on' : 'chip'}>
            <button
              type="button"
              className="chip-main"
              aria-pressed={profile.id === activeId}
              onClick={() => onSelect(profile.id)}
            >
              <span>{profile.label}</span>
              <small>
                {profile.flashMode === 'dual'
                  ? `兩段 ${profile.lowThresholdEv.toFixed(1)} / ${profile.highThresholdEv.toFixed(1)}`
                  : `單段 EV ${profile.lowThresholdEv.toFixed(1)}`}
              </small>
            </button>
            {profile.builtIn ? null : (
              <button
                type="button"
                className="chip-x"
                aria-label={`刪除 ${profile.label}`}
                onClick={() => onDelete(profile.id)}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="slider-head">
        <label htmlFor="threshold">
          {dual ? '低檔門檻' : '開閃門檻'}
          <span className="en" lang="en">
            {dual ? 'OFF / LOW' : 'Flash cutoff'}
          </span>
        </label>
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
            <label htmlFor="high-threshold">
              高檔門檻
              <span className="en" lang="en">
                LOW / HIGH
              </span>
            </label>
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
      <div className="slider-scale">
        <span>5.0 寬鬆</span>
        <span>13.0 易開閃</span>
      </div>
      <p className="panel-note">
        {dual
          ? '高過低檔門檻就唔使閃，中間開低檔，低過高檔門檻就開高檔。高檔一定要比低檔暗至少 0.5 EV。'
          : '門檻越高，越容易叫你開閃。即棄機 ISO 400 寬容度低，所以門檻高啲。'}
      </p>
      {overridden && defaultLow !== null ? (
        <button type="button" className="text-btn" onClick={onReset}>
          {dual && defaultHigh !== null
            ? `回復預設 低 EV ${defaultLow.toFixed(1)} / 高 EV ${defaultHigh.toFixed(1)}`
            : `回復預設 EV ${defaultLow.toFixed(1)}`}
        </button>
      ) : null}
      <div className="mode-pick" role="group" aria-label="自訂相機閃燈段數">
        <button type="button" aria-pressed={mode === 'single'} onClick={() => setMode('single')}>
          單段閃
        </button>
        <button type="button" aria-pressed={mode === 'dual'} onClick={() => setMode('dual')}>
          兩段閃
        </button>
      </div>
      <form className="name-row" onSubmit={submit}>
        <input
          type="text"
          name="camera-name"
          maxLength={24}
          placeholder="自訂相機名"
          aria-label="自訂相機名"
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
      {saveError ? <p className="save-error">{saveError}</p> : null}
    </fieldset>
  )
}
