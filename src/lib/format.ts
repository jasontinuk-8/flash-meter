export function formatEv(ev100: number): string {
  if (!Number.isFinite(ev100)) return '--.-'
  return (Math.round(ev100 * 10) / 10).toFixed(1)
}

export function formatLux(lux: number): string {
  if (!Number.isFinite(lux) || lux < 0) return '---'
  if (lux >= 100) return Math.round(lux).toLocaleString('en-US')
  if (lux >= 10) return (Math.round(lux * 10) / 10).toFixed(1)
  return (Math.round(lux * 100) / 100).toFixed(2)
}

export function formatAperture(fNumber: number | null): string {
  if (fNumber === null || !(fNumber > 0)) return 'f/—'
  return `f/${fNumber.toFixed(1)}`
}

export function formatShutter(seconds: number | null): string {
  if (seconds === null || !(seconds > 0)) return '—'
  if (seconds >= 1) {
    const rounded = Math.round(seconds * 10) / 10
    return Number.isInteger(rounded) ? `${rounded.toFixed(0)} s` : `${rounded.toFixed(1)} s`
  }
  const denom = Math.max(1, Math.round(1 / seconds))
  return `1/${denom} s`
}

export function formatIso(iso: number | null): string {
  if (iso === null || !(iso > 0)) return 'ISO —'
  return `ISO ${Math.round(iso)}`
}

export function formatExifSummary(tags: {
  fNumber: number | null
  exposureTime: number | null
  iso: number | null
}): string {
  return `${formatAperture(tags.fNumber)} · ${formatShutter(tags.exposureTime)} · ${formatIso(tags.iso)}`
}

export function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString('zh-HK', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
