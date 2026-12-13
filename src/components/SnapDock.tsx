import type { ChangeEvent } from 'react'

export function SnapDock({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  function take(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }

  return (
    <footer className="dock">
      <div className="capture-row">
        <label className={busy ? 'shutter is-busy' : 'shutter'}>
          <span className="shutter-kicker">REAR CAMERA</span>
          <span className="shutter-title">{busy ? '計數中…' : '影相測光'}</span>
          <input
            data-testid="snap-input"
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="影相測光，開後置相機"
            disabled={busy}
            onChange={take}
          />
        </label>
        <label className={busy ? 'library is-busy' : 'library'}>
          <span className="shutter-kicker">PHOTOS</span>
          <span className="library-title">{busy ? '計數中…' : '揀相簿相片（保留 EXIF）'}</span>
          <input
            data-testid="pick-input"
            type="file"
            accept="image/*"
            aria-label="揀相簿相片（保留 EXIF）"
            disabled={busy}
            onChange={take}
          />
        </label>
      </div>
      <p className="exif-keep">iPhone 由相簿揀相會保留準確 EXIF。</p>
      <p className="privacy">相片只喺呢部手機計數，唔會上傳或儲存。</p>
    </footer>
  )
}
