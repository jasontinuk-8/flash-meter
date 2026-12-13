import { createRequire } from 'node:module'
import { existsSync, mkdirSync } from 'node:fs'

function loadPlaywright() {
  const candidates = [
    new URL('../package.json', import.meta.url).pathname,
    '/tmp/pw/package.json',
  ]
  for (const pkg of candidates) {
    if (!existsSync(pkg)) continue
    try {
      return createRequire(pkg)('playwright')
    } catch {
      /* try the next location */
    }
  }
  throw new Error('Install playwright, then run this against `npm run preview`.')
}

const { chromium } = loadPlaywright()
const base = process.env.METER_URL ?? 'http://127.0.0.1:4173/'
const outDir = '/tmp/flash-shots'
mkdirSync(outDir, { recursive: true })

const errors = []
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'zh-HK',
})
page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(`console: ${message.text()}`)
})

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function setThreshold(value) {
  await page.locator('#threshold').evaluate((element, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(element, String(next))
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

await page.goto(base, { waitUntil: 'networkidle' })
assert((await page.getByTestId('verdict').innerText()).includes('未測光'), 'ready state missing')
assert((await page.getByTestId('snap-input').getAttribute('capture')) === 'environment', 'missing capture')
assert((await page.getByTestId('pick-input').getAttribute('capture')) === null, 'picker should not capture')

await page.getByTestId('pick-input').setInputFiles('/tmp/meter-exif.jpg')
await page.getByTestId('ev').filter({ hasText: '7.6' }).waitFor()
assert((await page.getByTestId('verdict').innerText()).includes('建議開低檔閃光燈'), 'expected flash low')
assert((await page.getByTestId('verdict-en').innerText()).includes('Flash LOW'), 'expected Flash LOW')
assert((await page.getByTestId('lux').innerText()).trim() === '500', 'expected 500 lux')
assert((await page.getByTestId('aperture').innerText()).includes('f/2.0'), 'aperture')
assert((await page.getByTestId('shutter').innerText()).includes('1/100'), 'shutter')
assert((await page.getByTestId('iso').innerText()).includes('ISO 200'), 'iso')
assert((await page.locator('.thumb').count()) === 0, 'photo preview should stay hidden')
await page.getByTestId('lcd').evaluate((element) => {
  element.scrollIntoView({ block: 'start', behavior: 'instant' })
})
await page.screenshot({ path: `${outDir}/meter-flash-low.png` })

await page.getByTestId('pick-input').setInputFiles('/tmp/meter-backlit.jpg')
await page.getByTestId('verdict').filter({ hasText: '背光注意' }).waitFor()
assert((await page.getByTestId('verdict-en').innerText()).includes('Fill Flash'), 'expected fill flash')
assert((await page.getByTestId('ev').innerText()).trim() === '10.6', await page.getByTestId('ev').innerText())
assert((await page.getByTestId('lux').innerText()).includes('4,000'), await page.getByTestId('lux').innerText())
await page.getByTestId('lcd').evaluate((element) => {
  element.scrollIntoView({ block: 'start', behavior: 'instant' })
})
await page.screenshot({ path: `${outDir}/meter-backlit.png` })

await page.getByRole('button', { name: '即棄菲林機 ISO 400' }).click()
await setThreshold(13)
await page.getByTestId('pick-input').setInputFiles('/tmp/meter-exif.jpg')
await page.getByTestId('verdict').filter({ hasText: '環境太暗' }).waitFor()
assert((await page.getByTestId('threshold').innerText()).includes('13.0'), 'slider')
await page.getByTestId('lcd').evaluate((element) => {
  element.scrollIntoView({ block: 'start', behavior: 'instant' })
})
await page.screenshot({ path: `${outDir}/meter-very-dark.png` })

await page.setViewportSize({ width: 320, height: 700 })
const narrow = await page.evaluate(() => {
  const scroll = document.querySelector('.scroll')
  const device = document.querySelector('.device')
  return {
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    device: device.scrollWidth - device.clientWidth,
    scroll: scroll.scrollWidth - scroll.clientWidth,
  }
})
assert(narrow.doc <= 1 && narrow.device <= 1 && narrow.scroll <= 1, `overflow ${JSON.stringify(narrow)}`)
await page.setViewportSize({ width: 390, height: 844 })
await page.getByRole('button', { name: '回復預設' }).click()
await page.getByTestId('threshold').filter({ hasText: '11.0' }).waitFor()

await page.getByTestId('pick-input').setInputFiles('/tmp/meter-no-exif.jpg')
assert((await page.getByTestId('ev').innerText()).includes('--.-'), 'pixel path should not invent EV')
assert((await page.getByTestId('verdict').innerText()).includes('環境太暗'), await page.getByTestId('verdict').innerText())
assert((await page.locator('.thumb').count()) === 0, 'no preview on a stripped photo')
await page.getByTestId('lcd').evaluate((element) => {
  element.scrollIntoView({ block: 'start', behavior: 'instant' })
})
await page.screenshot({ path: `${outDir}/meter-no-exif.png` })

await page.getByRole('button', { name: '低光 / 室內寬鬆模式' }).click()
await page.reload({ waitUntil: 'networkidle' })
await page.getByTestId('profile').filter({ hasText: '低光 / 室內寬鬆模式' }).waitFor()
await page.getByTestId('threshold').filter({ hasText: '8.0' }).waitFor()
assert((await page.getByTestId('verdict').innerText()).includes('未測光'), 'history stays in memory only')

assert(errors.length === 0, `console errors:\n${errors.join('\n')}`)
await browser.close()
console.log('browser verification passed')
