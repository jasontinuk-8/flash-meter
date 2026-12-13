import { describe, expect, it } from 'vitest'
import { analyzeLuma, detectBacklight } from './backlight'

function paint(
  width: number,
  height: number,
  pixel: (x: number, y: number) => [number, number, number],
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b] = pixel(x, y)
      const index = (y * width + x) * 4
      data[index] = r
      data[index + 1] = g
      data[index + 2] = b
      data[index + 3] = 255
    }
  }
  return data
}

const gray = (value: number): [number, number, number] => [value, value, value]

describe('backlight detection', () => {
  it('flags a dark center against a bright upper background', () => {
    expect(detectBacklight({ center: 40, upper: 180, outer: 160 })).toBe(true)
    const image = paint(50, 50, (x, y) => {
      const inCenter = x >= 15 && x < 35 && y >= 15 && y < 35
      return gray(inCenter ? 40 : 180)
    })
    const stats = analyzeLuma(image, 50, 50)
    expect(stats.backlit).toBe(true)
    expect(stats.center).toBeLessThan(60)
    expect(stats.upper).toBeGreaterThan(160)
  })

  it('flags a side window when the outer ring is much brighter than the subject', () => {
    const image = paint(50, 50, (x, y) => {
      const inCenter = x >= 15 && x < 35 && y >= 15 && y < 35
      const upper = y < 14
      if (inCenter || upper) return gray(30)
      return gray(220)
    })
    const stats = analyzeLuma(image, 50, 50)
    expect(stats.upper).toBeLessThan(90)
    expect(stats.backlit).toBe(true)
  })

  it('ignores even frames, dark frames, and a brighter subject', () => {
    expect(analyzeLuma(paint(40, 40, () => gray(180)), 40, 40).backlit).toBe(false)
    expect(analyzeLuma(paint(40, 40, () => gray(20)), 40, 40).backlit).toBe(false)
    expect(detectBacklight({ center: 200, upper: 100, outer: 100 })).toBe(false)
    expect(detectBacklight({ center: 150, upper: 170, outer: 160 })).toBe(false)
    expect(detectBacklight({ center: 100, upper: 130, outer: 120 })).toBe(false)
  })

  it('does not throw on a 1×1 frame', () => {
    const stats = analyzeLuma(paint(1, 1, () => gray(255)), 1, 1)
    expect(stats.backlit).toBe(false)
    expect(stats.mean).toBeCloseTo(255, 5)
    expect(analyzeLuma(new Uint8ClampedArray(0), 0, 0)).toEqual({
      mean: 0,
      center: 0,
      upper: 0,
      outer: 0,
      backlit: false,
    })
  })
})
