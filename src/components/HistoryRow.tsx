import { formatEv, formatTime } from '../lib/format'
import { judgeMeasurement } from '../lib/judge'
import type { VerdictId } from '../lib/recommend'
import type { Measurement } from '../lib/types'

const SHORT: Record<VerdictId, string> = {
  off: 'OFF',
  on: 'ON',
  'very-dark': 'DARK',
  backlit: 'FILL',
}

export function HistoryRow({
  items,
  selectedId,
  threshold,
  onSelect,
  onClear,
}: {
  items: Measurement[]
  selectedId: string | null
  threshold: number
  onSelect: (id: string) => void
  onClear: () => void
}) {
  if (items.length === 0) return null
  return (
    <section className="history" data-testid="history">
      <div className="section-head">
        <h2>
          今次記錄 <span>SESSION</span>
        </h2>
        <button type="button" className="text-btn" onClick={onClear}>
          清除
        </button>
      </div>
      <ol>
        {items.map((item) => {
          const verdict = judgeMeasurement(item, threshold)
          return (
            <li key={item.id}>
              <button
                type="button"
                className={item.id === selectedId ? 'is-on' : undefined}
                title={item.exifMissing ? `${verdict.zh}（畫面估算）` : verdict.zh}
                onClick={() => onSelect(item.id)}
              >
                <i className={`dot tone-${verdict.tone}`} aria-hidden="true" />
                <b>{item.ev100 == null ? '—' : formatEv(item.ev100)}</b>
                <span>
                  {SHORT[verdict.id]} · {formatTime(item.at)}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
