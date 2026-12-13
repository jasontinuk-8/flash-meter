import { analyzeLuma } from './backlight'
import { deriveEv } from './ev'
import { parseExposureBlob } from './exif'
import type { LumaStats, Measurement } from './types'

export class MeterError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MeterError'
  }
}

const UNREADABLE = '讀唔到呢張相。試下另一張 JPEG 或 HEIC。 / Could not read this photo.'

function scaledSize(width: number, height: number, maxEdge: number): { w: number; h: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height))
  return {
    w: Math.max(1, Math.round(width * scale)),
    h: Math.max(1, Math.round(height * scale)),
  }
}

function makeCanvas(width: number, height: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

async function decodeBitmap(file: Blob): Promise<ImageBitmap | null> {
  if (typeof createImageBitmap !== 'function') return null
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    try {
      return await createImageBitmap(file)
    } catch {
      return null
    }
  }
}

async function sampleBitmap(bitmap: ImageBitmap): Promise<LumaStats> {
  const { w, h } = scaledSize(bitmap.width, bitmap.height, 192)
  const canvas = makeCanvas(w, h)
  const context = canvas.getContext('2d', { willReadFrequently: true }) as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null
  if (!context) throw new MeterError(UNREADABLE)
  context.imageSmoothingEnabled = true
  context.drawImage(bitmap, 0, 0, w, h)
  const pixels = context.getImageData(0, 0, w, h)
  return analyzeLuma(pixels.data, w, h)
}

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Read EXIF and a downscaled frame entirely in the browser. Nothing is uploaded or stored. */
export async function readPhoto(file: Blob): Promise<Measurement> {
  const [tags, bitmap] = await Promise.all([
    file.arrayBuffer().then((buffer) => parseExposureBlob(buffer)),
    decodeBitmap(file),
  ])

  try {
    const derived = deriveEv(tags)
    const exposure = derived?.source === 'exposure' ? derived : null
    let luma: LumaStats | null = null
    if (exposure && bitmap) {
      try {
        luma = await sampleBitmap(bitmap)
      } catch {
        luma = null
      }
    }
    if (!exposure && !bitmap) throw new MeterError(UNREADABLE)
    return {
      id: newId(),
      at: Date.now(),
      ev100: exposure?.ev100 ?? null,
      lux: exposure?.lux ?? null,
      source: exposure ? 'exposure' : 'pixels',
      fNumber: exposure ? tags.fNumber : null,
      exposureTime: exposure ? tags.exposureTime : null,
      iso: exposure ? tags.iso : null,
      brightnessValue: exposure ? tags.brightnessValue : null,
      luma,
      exifMissing: exposure === null,
    }
  } finally {
    bitmap?.close()
  }
}
