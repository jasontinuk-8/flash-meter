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

function canvasToBlob(canvas: OffscreenCanvas | HTMLCanvasElement): Promise<Blob> {
  if (canvas instanceof OffscreenCanvas) {
    return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.74 })
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('thumbnail'))
      },
      'image/jpeg',
      0.74,
    )
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error ?? new Error('thumbnail'))
    reader.readAsDataURL(blob)
  })
}

async function sampleBitmap(bitmap: ImageBitmap): Promise<{ luma: LumaStats; thumbnailUrl: string }> {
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
  const luma = analyzeLuma(pixels.data, w, h)
  const thumbnailUrl = await blobToDataUrl(await canvasToBlob(canvas))
  return { luma, thumbnailUrl }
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
    let luma: LumaStats | null = null
    let thumbnailUrl: string | null = null
    if (bitmap) {
      try {
        const sampled = await sampleBitmap(bitmap)
        luma = sampled.luma
        thumbnailUrl = sampled.thumbnailUrl
      } catch {
        luma = null
        thumbnailUrl = null
      }
    }
    if (!derived && !luma) throw new MeterError(UNREADABLE)
    return {
      id: newId(),
      at: Date.now(),
      ev100: derived?.ev100 ?? null,
      lux: derived?.lux ?? null,
      source: derived?.source ?? 'pixels',
      fNumber: tags.fNumber,
      exposureTime: tags.exposureTime,
      iso: tags.iso,
      brightnessValue: tags.brightnessValue,
      luma,
      thumbnailUrl,
      exifMissing: derived === null,
    }
  } finally {
    bitmap?.close()
  }
}
