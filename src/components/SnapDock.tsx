import type { ChangeEvent } from 'react'

function take(onFile: (file: File) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }
}

export function SnapDock({ busy, onFile }: { busy: boolean; onFile: (file: File) => void }) {
  const onChange = take(onFile)
  return (
    <footer className={busy ? 'dock is-busy' : 'dock'}>
      <label className="act act-primary">
        <PhotoIcon />
        相簿
        <input
          data-testid="pick-input"
          type="file"
          accept="image/*"
          aria-label="相簿"
          disabled={busy}
          onChange={onChange}
        />
      </label>
      <label className="act">
        <CameraIcon />
        影相
        <input
          data-testid="snap-input"
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="影相"
          disabled={busy}
          onChange={onChange}
        />
      </label>
    </footer>
  )
}

function PhotoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 7.5 9.2 5h5.6L16 7.5H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9.5a2 2 0 0 1 2-2h3Z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}
