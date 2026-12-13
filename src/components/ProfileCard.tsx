import { useState, type FormEvent } from 'react'
import { THRESHOLD_MAX, THRESHOLD_MIN, THRESHOLD_STEP, type ProfileOption } from '../lib/profiles'

export function ProfileCard({
  options,
  activeId,
  threshold,
  overridden,
  defaultThreshold,
  onSelect,
  onThreshold,
  onSave,
  onDelete,
  onReset,
}: {
  options: ProfileOption[]
  activeId: string
  threshold: number
  overridden: boolean
  defaultThreshold: number | null
  onSelect: (id: string) => void
  onThreshold: (value: number) => void
  onSave: (name: string) => string | null
  onDelete: (id: string) => void
  onReset: () => void
}) {
  const [name, setName] = useState('')
  const [saveError, setSaveError] = useState<string | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const message = onSave(name)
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
              <small>EV {profile.threshold.toFixed(1)}</small>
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
          開閃門檻
          <span className="en" lang="en">
            Flash cutoff
          </span>
        </label>
        <strong data-testid="threshold">EV {threshold.toFixed(1)}</strong>
      </div>
      <input
        id="threshold"
        className="slider"
        type="range"
        min={THRESHOLD_MIN}
        max={THRESHOLD_MAX}
        step={THRESHOLD_STEP}
        value={threshold}
        aria-valuetext={`EV ${threshold.toFixed(1)}`}
        onChange={(event) => onThreshold(Number(event.target.value))}
      />
      <div className="slider-scale">
        <span>5.0 寬鬆</span>
        <span>13.0 易開閃</span>
      </div>
      <p className="panel-note">門檻越高，越容易叫你開閃。即棄機 ISO 400 寬容度低，所以門檻高啲。</p>
      {overridden && defaultThreshold !== null ? (
        <button type="button" className="text-btn" onClick={onReset}>
          回復預設 EV {defaultThreshold.toFixed(1)}
        </button>
      ) : null}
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
