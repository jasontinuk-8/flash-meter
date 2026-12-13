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
    { id: 'off', zh: '唔使閃 OFF' },
    { id: 'low', zh: '低檔閃 LOW' },
    { id: 'high', zh: '高檔閃 HIGH' },
  ],
  single: [
    { id: 'off', zh: '唔使閃 OFF' },
    { id: 'on', zh: '要開閃 ON' },
  ],
}

const LABEL_TEXT: Record<CalibrationLabel, string> = {
  off: '唔使閃 OFF',
  low: '低檔閃 LOW',
  high: '高檔閃 HIGH',
  on: '要開閃 ON',
}

function canLog(measurement: Measurement | null): measurement is Measurement & { ev100: number } {
  return measurement !== null && measurement.ev100 !== null && measurement.source !== 'pixels'
}

export function CalibrateCard({
  profileLabel,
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
  profileLabel: string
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
  const [applied, setApplied] = useState(false)
  const advice = useMemo(() => adviseThresholds(samples, settings.flashMode), [samples, settings.flashMode])
  const ready = canLog(measurement)
  const choices = CHOICES[settings.flashMode]
  const notes = [advice.low.noteZh, advice.high?.noteZh ?? ''].filter((note, index, all) => note && all.indexOf(note) === index)
  const lowChanges = advice.low.value !== null && advice.low.value !== settings.lowThresholdEv
  const highChanges = advice.high?.value != null && advice.high.value !== settings.highThresholdEv
  const canApply = lowChanges || highChanges

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }

  return (
    <section className="panel calibrate" data-testid="calibrate">
      <div className="section-head">
        <h2>
          校準 <span>CALIBRATE</span>
        </h2>
        <p className="cal-profile">{profileLabel}</p>
      </div>
      <p className="panel-note">
        {settings.flashMode === 'dual'
          ? '標記呢個場景部相機實際要 OFF、低檔定高檔。有 EXIF 先計到門檻。'
          : '標記呢個場景部相機實際要唔使閃，定係要開閃。有 EXIF 先計到門檻。'}
      </p>

      <div className="cal-now">
        {ready ? (
          <p>
            今次測光 <strong>EV {formatEv(measurement.ev100)}</strong>
            <span>{formatExifSummary(measurement)}</span>
          </p>
        ) : (
          <p>未有可校準嘅 EXIF 讀數。由相簿揀一張相，或者先喺測光頁影一張有 EXIF 嘅相。</p>
        )}
        <div className="choice-row">
          {choices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              className={`choice choice-${choice.id}`}
              disabled={!ready || busy}
              onClick={() => {
                setApplied(false)
                onLog(choice.id)
              }}
            >
              {choice.zh}
            </button>
          ))}
        </div>
      </div>

      <label className={busy ? 'library is-busy' : 'library'}>
        <span className="shutter-kicker">PHOTOS</span>
        <span className="library-title">{busy ? '計數中…' : '揀相簿相片（保留 EXIF）'}</span>
        <input
          data-testid="calibrate-input"
          type="file"
          accept="image/*"
          aria-label="揀相簿相片（保留 EXIF）"
          disabled={busy}
          onChange={pick}
        />
      </label>
      <p className="exif-keep">iPhone 由相簿揀相會保留準確 EXIF。</p>
      {error ? <p className="save-error">{error}</p> : null}

      <div className="section-head sample-head">
        <h2>
          樣本 <span>{samples.length}</span>
        </h2>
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
              setApplied(false)
            }}
          >
            {confirmClear ? '確定清除全部' : '清除全部'}
          </button>
        ) : null}
      </div>
      {samples.length === 0 ? (
        <p className="panel-note">未有樣本。</p>
      ) : (
        <ul className="samples">
          {samples.map((sample) => (
            <li key={sample.id}>
              <div>
                <strong>EV {formatEv(sample.ev100)}</strong>
                <span>{formatExifSummary(sample)}</span>
                <em className={`tag tag-${sample.label}`}>{LABEL_TEXT[sample.label]}</em>
              </div>
              <button type="button" aria-label={`刪除 EV ${formatEv(sample.ev100)} 樣本`} onClick={() => onDelete(sample.id)}>
                刪除
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="advice" data-testid="calibration-advice">
        <p>
          {settings.flashMode === 'dual' ? '建議低檔門檻' : '建議開閃門檻'}{' '}
          <strong>{advice.low.value === null ? '—' : `EV ${advice.low.value.toFixed(1)}`}</strong>
        </p>
        {settings.flashMode === 'dual' ? (
          <p>
            建議高檔門檻 <strong>{advice.high?.value == null ? '—' : `EV ${advice.high.value.toFixed(1)}`}</strong>
          </p>
        ) : null}
        <p className="panel-note">
          目前{' '}
          {settings.flashMode === 'dual'
            ? `低檔 EV ${settings.lowThresholdEv.toFixed(1)} · 高檔 EV ${settings.highThresholdEv.toFixed(1)}`
            : `EV ${settings.lowThresholdEv.toFixed(1)}`}
        </p>
        {notes.map((note) => (
          <p key={note} className="panel-note">
            {note}
          </p>
        ))}
        <button
          type="button"
          className="apply"
          data-testid="apply-calibration"
          disabled={!canApply}
          onClick={() => {
            onApply(advice)
            setApplied(true)
          }}
        >
          套用校準結果
        </button>
        {applied ? <p className="panel-note">已套用到呢部相機。</p> : null}
      </div>
    </section>
  )
}
