import { describe, expect, it } from 'vitest'
import { deriveEv } from './ev'
import { emptyTags, parseExposureBlob, tagsFromUnknown } from './exif'
import { buildSampleJpeg, minimalJpegBytes } from './sampleJpeg'

describe('tagsFromUnknown', () => {
  it('reads ISO aliases and rational exposure values', () => {
    expect(
      tagsFromUnknown({
        FNumber: 2.8,
        ExposureTime: { numerator: 1, denominator: 60 },
        ISOSpeedRatings: [200],
        BrightnessValue: 3,
      }),
    ).toEqual({
      fNumber: 2.8,
      exposureTime: 1 / 60,
      iso: 200,
      brightnessValue: 3,
    })

    expect(tagsFromUnknown({ PhotographicSensitivity: 800 }).iso).toBe(800)
    expect(tagsFromUnknown({ exif: { ISO: 100, FNumber: 1.8 } })).toMatchObject({
      iso: 100,
      fNumber: 1.8,
    })
    expect(tagsFromUnknown(null)).toEqual(emptyTags())
    expect(tagsFromUnknown({ FNumber: 0, ExposureTime: -1, ISO: 'nope' })).toEqual({
      fNumber: null,
      exposureTime: null,
      iso: null,
      brightnessValue: null,
    })
  })
})

describe('EXIF JPEG parsing', () => {
  it('reads a synthetic JPEG with a real Exif sub-IFD', async () => {
    const jpeg = buildSampleJpeg({
      fNumber: { num: 2, den: 1 },
      exposure: { num: 1, den: 100 },
      iso: 200,
      brightness: { num: 5, den: 1 },
    })
    expect(jpeg[0]).toBe(0xff)
    expect(jpeg[1]).toBe(0xd8)
    expect(jpeg[2]).toBe(0xff)
    expect(jpeg[3]).toBe(0xe1)
    expect(new TextDecoder('latin1').decode(jpeg)).toContain('Exif')

    const tags = await parseExposureBlob(jpeg)
    expect(tags.fNumber).toBeCloseTo(2, 5)
    expect(tags.exposureTime).toBeCloseTo(0.01, 5)
    expect(tags.iso).toBe(200)
    expect(tags.brightnessValue).toBeCloseTo(5, 5)

    const derived = deriveEv(tags)
    expect(derived?.source).toBe('exposure')
    expect(derived?.ev100).toBeCloseTo(Math.log2(400) - 1, 5)
    expect(derived?.lux).toBeCloseTo(500, 3)
  })

  it('falls back to BrightnessValue when the exposure triplet is absent', async () => {
    const jpeg = buildSampleJpeg({ brightness: { num: 45, den: 10 } })
    const tags = await parseExposureBlob(jpeg)
    expect(tags.fNumber).toBeNull()
    expect(tags.exposureTime).toBeNull()
    expect(tags.iso).toBeNull()
    expect(tags.brightnessValue).toBeCloseTo(4.5, 2)
    const derived = deriveEv(tags)
    expect(derived?.source).toBe('brightness')
    expect(derived?.ev100).toBeCloseTo(9.5, 5)
  })

  it('returns empty tags when the JPEG has no EXIF or is not a photo', async () => {
    expect(await parseExposureBlob(minimalJpegBytes())).toEqual(emptyTags())
    expect(deriveEv(await parseExposureBlob(minimalJpegBytes()))).toBeNull()
    expect(await parseExposureBlob(new Uint8Array([1, 2, 3, 4]))).toEqual(emptyTags())
  })
})
