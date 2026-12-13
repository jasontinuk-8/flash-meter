import type { ChangeEvent } from 'react'

export function SnapDock({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  function take(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }

  return (
    <footer className="dock">
      <label className={busy ? 'shutter is-busy' : 'shutter'}>
        <span className="shutter-kicker">REAR CAMERA</span>
        <span className="shutter-title">{busy ? '計數中…' : '影相測光'}</span>
        <input
          data-testid="snap-input"
          type="file"
          accept="image/*,.heic,.heif,image/heic,image/heif"
          capture="environment"
          aria-label="影相測光，開後置相機"
          disabled={busy}
          onChange={take}
        />
      </label>
      <label className={busy ? 'pick is-busy' : 'pick'}>
        <span>揀一張現有相片</span>
        <span className="pick-en" lang="en">
          Choose a photo
        </span>
        <input
          data-testid="pick-input"
          type="file"
          accept="image/*,.heic,.heif,image/heic,image/heif"
          aria-label="揀一張現有相片"
          disabled={busy}
          onChange={take}
        />
      </label>
      <p className="privacy">相片只喺呢部手機計數，唔會上傳或儲存。</p>
    </footer>
  )
}
