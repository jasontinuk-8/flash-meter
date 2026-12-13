import { useMemo, useState, type ChangeEvent } from 'react'
import {
  adviseThresholds,
  type CalibrationAdvice,
  type CalibrationLabel,
  type CalibrationSample,
} from '../lib/calibrate'
import { formatEv, formatExifSummary } from '../lib/format'
import type { ActiveSettings, FlashMode } from '../lib/profiles'
import type { Measurement } from '../lib/types'

const CHOICES: Record<FlashMode, { id: CalibrationLabel; zh: string }[]> = {
  dual: [
    { id: 'off', zh: '唔使閃' },
    { id: 'low', zh: '一段光' },
    { id: 'high', zh: '全開閃' },
  ],
  single: [
    { id: 'off', zh: '唔使閃' },
    { id: 'on', zh: '開閃燈' },
  ],
}

const LABEL_TEXT: Record<CalibrationLabel, string> = {
  off: '唔使閃',
  low: '一段光',
  high: '全開閃',
  on: '開閃燈',
}

function canLog(measurement: Measurement | null): measurement is Measurement & { ev100: number } {
  return (
    measurement !== null &&
    !measurement.exifMissing &&
    measurement.ev100 !== null &&
    measurement.source !== 'pixels'
  )
}

export function CalibrateCard({
  settings,
  measurement,
  samples,
  busy,
  error,
  onLog,
  onFile,
  onDelete,
  onClear,
  onApply,
}: {
  settings: ActiveSettings
  measurement: Measurement | null
  samples: CalibrationSample[]
  busy: boolean
  error: string | null
  onLog: (label: CalibrationLabel) => void
  onFile: (file: File) => void
  onDelete: (id: string) => void
  onClear: () => void
  onApply: (advice: CalibrationAdvice) => void
}) {
  const [confirmClear, setConfirmClear] = useState(false)
  const advice = useMemo(
    () =>
      adviseThresholds(samples, settings.flashMode, {
        lowThresholdEv: settings.lowThresholdEv,
        highThresholdEv: settings.highThresholdEv,
      }),
    [samples, settings.flashMode, settings.lowThresholdEv, settings.highThresholdEv],
  )
  const ready = canLog(measurement)
  const choices = CHOICES[settings.flashMode]
  const lowChanges = advice.low.value !== null && advice.low.value !== settings.lowThresholdEv
  const highChanges = advice.high?.value != null && advice.high.value !== settings.highThresholdEv
  const canApply = lowChanges || highChanges

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }

  return (
    <section className="sheet calibrate" data-testid="calibrate">
      <p className="readout">{ready ? `EV ${formatEv(measurement.ev100)}` : '—'}</p>
      {ready ? <p className="exif-line">{formatExifSummary(measurement)}</p> : null}
      <div className="choice-row">
        {choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            className={`choice choice-${choice.id}`}
            disabled={!ready || busy}
            onClick={() => onLog(choice.id)}
          >
            {choice.zh}
          </button>
        ))}
      </div>
      <label className={busy ? 'mini-file is-busy' : 'mini-file'}>
        相簿
        <input
          data-testid="calibrate-input"
          type="file"
          accept="image/*"
          aria-label="相簿"
          disabled={busy}
          onChange={pick}
        />
      </label>
      {error ? <p className="warn-line">{error}</p> : null}

      <div className="section-head">
        <h2>樣本 {samples.length}</h2>
        {samples.length > 0 ? (
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true)
                return
              }
              onClear()
              setConfirmClear(false)
            }}
          >
            {confirmClear ? '確定' : '清除'}
          </button>
        ) : null}
      </div>
      {samples.length > 0 ? (
        <ul className="samples">
          {samples.map((sample) => (
            <li key={sample.id}>
              <div>
                <strong>EV {formatEv(sample.ev100)}</strong>
                <em className={`tag tag-${sample.label}`}>{LABEL_TEXT[sample.label]}</em>
              </div>
              <button type="button" aria-label={`刪除 EV ${formatEv(sample.ev100)}`} onClick={() => onDelete(sample.id)}>
                刪除
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="advice" data-testid="calibration-advice">
        <p>
          {settings.flashMode === 'dual' ? '低檔' : '門檻'}{' '}
          <strong>{advice.low.value === null ? '—' : `EV ${advice.low.value.toFixed(1)}`}</strong>
          {advice.low.overlap ? <span className="badge">重疊</span> : null}
          {advice.low.partial ? <span className="badge">估算</span> : null}
        </p>
        {settings.flashMode === 'dual' ? (
          <p>
            高檔 <strong>{advice.high?.value == null ? '—' : `EV ${advice.high.value.toFixed(1)}`}</strong>
            {advice.high?.overlap ? <span className="badge">重疊</span> : null}
            {advice.high?.partial ? <span className="badge">估算</span> : null}
          </p>
        ) : null}
        <button
          type="button"
          className="apply"
          data-testid="apply-calibration"
          disabled={!canApply}
          onClick={() => onApply(advice)}
        >
          套用
        </button>
      </div>
    </section>
  )
}
