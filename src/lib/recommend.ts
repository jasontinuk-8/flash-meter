export const VERY_DARK_MARGIN = 2.5

/** Mean luma (0–255) cutoffs used only when EXIF is missing. */
export const PIXEL_VERY_DARK = 42
export const PIXEL_DIM = 100
export const PIXEL_BACKLIT_MIN_MEAN = 80

export type VerdictId = 'off' | 'on' | 'very-dark' | 'backlit' | 'low' | 'high'
export type VerdictTone = 'ok' | 'warn' | 'danger' | 'fill'

export interface Verdict {
  id: VerdictId
  tone: VerdictTone
  zh: string
  en: string
  hintZh: string
  hintEn: string
  approximate: boolean
}

const COPY: Record<VerdictId, Omit<Verdict, 'id' | 'approximate'>> = {
  off: {
    tone: 'ok',
    zh: '唔使開閃光燈',
    en: 'Flash OFF',
    hintZh: '環境光足夠。',
    hintEn: 'Sufficient ambient light.',
  },
  on: {
    tone: 'warn',
    zh: '建議開閃光燈',
    en: 'Flash ON',
    hintZh: '主體保持大約 1–3 米。太遠閃光燈照唔到。',
    hintEn: 'Keep the subject within about 1–3 m.',
  },
  'very-dark': {
    tone: 'danger',
    zh: '環境太暗・必開閃光燈',
    en: 'Very Dark — Flash ON',
    hintZh: '場景好暗。閃光只照到近嘅主體，遠景會黑。',
    hintEn: 'Distant background will stay dark.',
  },
  backlit: {
    tone: 'fill',
    zh: '背光注意・建議補光',
    en: 'Backlit — Fill Flash',
    hintZh: '背景夠光，主體偏暗。開閃光燈補光。',
    hintEn: 'Overall light is OK. The subject needs fill.',
  },
  low: {
    tone: 'warn',
    zh: '建議開低檔閃光燈',
    en: 'Flash LOW',
    hintZh: '場景偏暗，低檔閃光已經夠。',
    hintEn: 'Dim scene. Low flash is enough.',
  },
  high: {
    tone: 'danger',
    zh: '建議開高檔閃光燈',
    en: 'Flash HIGH',
    hintZh: '主體保持大約 1–3 米。太遠閃光燈照唔到。',
    hintEn: 'Keep the subject within about 1–3 m.',
  },
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Compare the displayed 1-decimal EV with the profile cutoff.
 * Very dark is strictly below cutoff − 2.5.
 * Fill-flash only when ambient light is already at or above the cutoff.
 */
export function recommendFromEv(ev100: number, threshold: number, backlit: boolean): VerdictId {
  const ev = round1(ev100)
  const cutoff = round1(threshold)
  const darkCutoff = round1(threshold - VERY_DARK_MARGIN)
  if (ev < darkCutoff) return 'very-dark'
  if (backlit && ev >= cutoff) return 'backlit'
  if (ev < cutoff) return 'on'
  return 'off'
}

export interface FlashCutoffs {
  flashMode: 'single' | 'dual'
  lowThresholdEv: number
  highThresholdEv: number
}

/**
 * Dual flash: OFF at or above the low cutoff, LOW between the cutoffs, HIGH below the high cutoff.
 * Fill-flash only replaces OFF, when the scene is already bright enough and the subject is backlit.
 */
export function recommendDual(
  ev100: number,
  lowThresholdEv: number,
  highThresholdEv: number,
  backlit: boolean,
): VerdictId {
  const ev = round1(ev100)
  const lowCut = round1(lowThresholdEv)
  const highCut = round1(highThresholdEv)
  if (ev >= lowCut) return backlit ? 'backlit' : 'off'
  if (ev >= highCut) return 'low'
  return 'high'
}

export function recommendFlash(ev100: number, settings: FlashCutoffs, backlit: boolean): VerdictId {
  if (settings.flashMode === 'dual') {
    return recommendDual(ev100, settings.lowThresholdEv, settings.highThresholdEv, backlit)
  }
  return recommendFromEv(ev100, settings.lowThresholdEv, backlit)
}

export function recommendFromPixels(
  meanLuma: number,
  backlit: boolean,
  flashMode: 'single' | 'dual' = 'single',
): VerdictId {
  if (flashMode === 'dual') {
    if (meanLuma < PIXEL_VERY_DARK) return 'high'
    if (backlit && meanLuma >= PIXEL_BACKLIT_MIN_MEAN) return 'backlit'
    if (meanLuma < PIXEL_DIM) return 'low'
    return 'off'
  }
  if (meanLuma < PIXEL_VERY_DARK) return 'very-dark'
  if (backlit && meanLuma >= PIXEL_BACKLIT_MIN_MEAN) return 'backlit'
  if (meanLuma < PIXEL_DIM) return 'on'
  return 'off'
}

export function describeVerdict(id: VerdictId, approximate: boolean): Verdict {
  const copy = COPY[id]
  if (!approximate) return { id, ...copy, approximate: false }
  return {
    id,
    ...copy,
    approximate: true,
    hintZh: `${copy.hintZh}呢個係畫面亮度估算。`,
    hintEn: `${copy.hintEn} Pixel estimate only.`,
  }
}

export function verdictCopy(id: VerdictId): { zh: string; en: string } {
  return { zh: COPY[id].zh, en: COPY[id].en }
}
