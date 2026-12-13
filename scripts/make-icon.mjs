import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const name = Buffer.from(type)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])))
  return Buffer.concat([length, name, data, checksum])
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function blend(rgba, size, x, y, r, g, b, a) {
  const px = Math.round(x)
  const py = Math.round(y)
  if (px < 0 || py < 0 || px >= size || py >= size) return
  const index = (py * size + px) * 4
  const src = a / 255
  const dst = rgba[index + 3] / 255
  const out = src + dst * (1 - src)
  if (out <= 0) return
  rgba[index] = Math.round((r * src + rgba[index] * dst * (1 - src)) / out)
  rgba[index + 1] = Math.round((g * src + rgba[index + 1] * dst * (1 - src)) / out)
  rgba[index + 2] = Math.round((b * src + rgba[index + 2] * dst * (1 - src)) / out)
  rgba[index + 3] = Math.round(out * 255)
}

function disc(rgba, size, cx, cy, radius, r, g, b) {
  const y0 = Math.max(0, Math.floor(cy - radius - 1))
  const y1 = Math.min(size - 1, Math.ceil(cy + radius + 1))
  const x0 = Math.max(0, Math.floor(cx - radius - 1))
  const x1 = Math.min(size - 1, Math.ceil(cx + radius + 1))
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      if (distance <= radius) blend(rgba, size, x, y, r, g, b, 255)
      else if (distance < radius + 1) blend(rgba, size, x, y, r, g, b, Math.round((1 - (distance - radius)) * 255))
    }
  }
}

function ring(rgba, size, cx, cy, radius, thickness, r, g, b) {
  const y0 = Math.max(0, Math.floor(cy - radius - 1))
  const y1 = Math.min(size - 1, Math.ceil(cy + radius + 1))
  const x0 = Math.max(0, Math.floor(cx - radius - 1))
  const x1 = Math.min(size - 1, Math.ceil(cx + radius + 1))
  const inner = radius - thickness
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - cy)
      const outerAlpha = distance <= radius ? 1 : distance < radius + 1 ? 1 - (distance - radius) : 0
      const innerAlpha = distance <= inner ? 1 : distance < inner + 1 ? 1 - (distance - inner) : 0
      const alpha = Math.max(0, outerAlpha - innerAlpha)
      if (alpha > 0) blend(rgba, size, x, y, r, g, b, Math.round(alpha * 255))
    }
  }
}

function line(rgba, size, x0, y0, x1, y1, width, r, g, b) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2))
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps
    disc(rgba, size, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, width, r, g, b)
  }
}

function draw(size) {
  const rgba = Buffer.alloc(size * size * 4, 0)
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 22
    rgba[i + 1] = 19
    rgba[i + 2] = 15
    rgba[i + 3] = 255
  }
  const cx = size / 2
  const cy = size / 2 + size * 0.02
  const dial = size * 0.34
  disc(rgba, size, cx, cy, dial, 12, 11, 10)
  ring(rgba, size, cx, cy, dial, Math.max(2, size * 0.018), 196, 164, 106)
  for (let deg = 200; deg <= 340; deg += 14) {
    const angle = (deg * Math.PI) / 180
    const inner = dial * 0.74
    const outer = dial * 0.9
    line(
      rgba,
      size,
      cx + Math.cos(angle) * inner,
      cy + Math.sin(angle) * inner,
      cx + Math.cos(angle) * outer,
      cy + Math.sin(angle) * outer,
      Math.max(1, size * 0.007),
      196,
      164,
      106,
    )
  }
  const needle = (300 * Math.PI) / 180
  line(
    rgba,
    size,
    cx,
    cy,
    cx + Math.cos(needle) * dial * 0.68,
    cy + Math.sin(needle) * dial * 0.68,
    Math.max(1.5, size * 0.014),
    255,
    176,
    0,
  )
  disc(rgba, size, cx, cy, size * 0.035, 244, 236, 223)
  disc(rgba, size, cx, cy, size * 0.014, 28, 24, 20)
  const ledAngle = (270 * Math.PI) / 180
  const ledR = dial + size * 0.09
  disc(rgba, size, cx + Math.cos(ledAngle) * ledR, cy + Math.sin(ledAngle) * ledR, size * 0.028, 255, 176, 0)
  return encodePng(size, rgba)
}

mkdirSync(root, { recursive: true })
const files = [
  ['favicon.png', 32],
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]
for (const [name, size] of files) {
  writeFileSync(join(root, name), draw(size))
}
