/**
 * Minimal JPEG (16×16 white, from an encoder) plus a hand-built Exif APP1
 * segment. Used by tests and the browser fixture so EXIF parsing is exercised
 * against a real JPEG structure, not a mocked parser.
 */
const MINIMAL_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYwLjMxLjEwMgD/2wBDAAgGBgcGBwgICAgICAkJCQoKCgkJCQkKCgoKCgoMDAwKCgoKCgoKDAwMDA0ODQ0NDA0ODg8PDxISEREVFRUZGR//xABLAAEBAAAAAAAAAAAAAAAAAAAABwEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIABAAEAMBIgACEQADEQD/2gAMAwEAAhEDEQA/AL+AD//Z'

export interface Rational {
  num: number
  den: number
}

export interface ExifFields {
  fNumber?: Rational
  exposure?: Rational
  iso?: number
  brightness?: Rational
}

export function minimalJpegBytes(): Uint8Array {
  const binary = atob(MINIMAL_JPEG_BASE64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

interface TiffEntry {
  tag: number
  type: number
  count: number
  inline?: number
  rational?: Rational & { signed: boolean }
}

function buildTiff(fields: ExifFields): Uint8Array | null {
  const entries: TiffEntry[] = []
  if (fields.exposure && fields.exposure.den !== 0) {
    entries.push({ tag: 0x829a, type: 5, count: 1, rational: { ...fields.exposure, signed: false } })
  }
  if (fields.fNumber && fields.fNumber.den !== 0) {
    entries.push({ tag: 0x829d, type: 5, count: 1, rational: { ...fields.fNumber, signed: false } })
  }
  if (fields.iso && fields.iso > 0) {
    const iso = Math.min(65535, Math.round(fields.iso))
    entries.push({ tag: 0x8827, type: 3, count: 1, inline: iso })
    entries.push({ tag: 0x8832, type: 3, count: 1, inline: iso })
  }
  if (fields.brightness && fields.brightness.den !== 0) {
    entries.push({ tag: 0x9203, type: 10, count: 1, rational: { ...fields.brightness, signed: true } })
  }
  if (entries.length === 0) return null
  entries.sort((a, b) => a.tag - b.tag)

  const exifIfdOffset = 26
  const valueStart = exifIfdOffset + 2 + entries.length * 12 + 4
  let valueBytes = 0
  for (const entry of entries) if (entry.rational) valueBytes += 8

  const buffer = new ArrayBuffer(valueStart + valueBytes)
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  bytes[0] = 0x49
  bytes[1] = 0x49
  view.setUint16(2, 42, true)
  view.setUint32(4, 8, true)

  view.setUint16(8, 1, true)
  view.setUint16(10, 0x8769, true)
  view.setUint16(12, 4, true)
  view.setUint32(14, 1, true)
  view.setUint32(18, exifIfdOffset, true)
  view.setUint32(22, 0, true)

  view.setUint16(exifIfdOffset, entries.length, true)
  let cursor = exifIfdOffset + 2
  let valueCursor = valueStart
  for (const entry of entries) {
    view.setUint16(cursor, entry.tag, true)
    view.setUint16(cursor + 2, entry.type, true)
    view.setUint32(cursor + 4, entry.count, true)
    if (entry.rational) {
      view.setUint32(cursor + 8, valueCursor, true)
      if (entry.rational.signed) {
        view.setInt32(valueCursor, entry.rational.num, true)
        view.setInt32(valueCursor + 4, entry.rational.den, true)
      } else {
        view.setUint32(valueCursor, entry.rational.num, true)
        view.setUint32(valueCursor + 4, entry.rational.den, true)
      }
      valueCursor += 8
    } else {
      view.setUint16(cursor + 8, entry.inline ?? 0, true)
    }
    cursor += 12
  }
  view.setUint32(cursor, 0, true)
  return bytes
}

/** Insert an Exif APP1 segment immediately after SOI. */
export function injectExif(jpeg: Uint8Array, fields: ExifFields): Uint8Array {
  if (jpeg.length < 2 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) {
    throw new Error('Expected a JPEG')
  }
  const tiff = buildTiff(fields)
  if (!tiff) return jpeg.slice()

  const exifHeader = new Uint8Array([0x45, 0x78, 0x69, 0x66, 0x00, 0x00])
  const payloadLength = exifHeader.length + tiff.length
  const segmentLength = payloadLength + 2
  const app1 = new Uint8Array(4 + payloadLength)
  app1[0] = 0xff
  app1[1] = 0xe1
  app1[2] = (segmentLength >> 8) & 0xff
  app1[3] = segmentLength & 0xff
  app1.set(exifHeader, 4)
  app1.set(tiff, 4 + exifHeader.length)

  const out = new Uint8Array(jpeg.length + app1.length)
  out[0] = 0xff
  out[1] = 0xd8
  out.set(app1, 2)
  out.set(jpeg.subarray(2), 2 + app1.length)
  return out
}

export function buildSampleJpeg(fields: ExifFields): Uint8Array {
  return injectExif(minimalJpegBytes(), fields)
}
