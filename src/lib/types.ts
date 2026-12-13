export interface ExposureTags {
  fNumber: number | null
  exposureTime: number | null
  iso: number | null
  brightnessValue: number | null
}

export interface LumaStats {
  mean: number
  center: number
  upper: number
  outer: number
  backlit: boolean
}

/** How the EV reading was produced. `pixels` means EXIF could not be used. */
export type EvSource = 'exposure' | 'brightness' | 'pixels'

export interface Measurement {
  id: string
  at: number
  ev100: number | null
  lux: number | null
  source: EvSource
  fNumber: number | null
  exposureTime: number | null
  iso: number | null
  brightnessValue: number | null
  luma: LumaStats | null
  thumbnailUrl: string | null
  exifMissing: boolean
}
