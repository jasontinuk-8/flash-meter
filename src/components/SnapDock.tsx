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

