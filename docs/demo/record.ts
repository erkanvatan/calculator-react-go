// Records the demo in the README. `make demo` builds the app, runs this and converts the video.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium, type Page } from 'playwright'

const DIST = join(import.meta.dirname, 'dist')
const STATIC_DIR = join(import.meta.dirname, '../../frontend/dist')
/** Not 8080, so this also works while `make dev` runs. */
const PORT = '8099'
const URL = `http://localhost:${PORT}`

const SIZE = { width: 1100, height: 720 }
const KEY_MS = 130
/** Long enough to read an answer. */
const READ_MS = 1500
/** For each call to the API. The app gives up after 5 seconds. */
const SLOW_CALL_MS = 1800

const SLOW_LABEL = `
  <div style="position: absolute; top: 14px; width: 100%; text-align: center">
    <span style="padding: 6px 16px; border-radius: 16px; background: var(--navy); color: #fff;
      font: 500 18px Figtree, sans-serif">Slow connection</span>
  </div>`

using server = spawn(join(DIST, 'server'), {
  env: { ...process.env, PORT, STATIC_DIR },
  stdio: 'inherit',
})
await serverIsUp()
await record()

async function serverIsUp() {
  for (let tries = 0; tries < 50; tries++) {
    await sleep(100)
    if (server.exitCode !== null) {
      throw new Error(`The server stopped. Is port ${PORT} in use?`)
    }
    if (await fetch(URL).then((response) => response.ok, () => false)) {
      return
    }
  }
  throw new Error('The server did not start')
}

async function record() {
  await using browser = await chromium.launch()
  const page = await browser.newPage({ viewport: SIZE })
  page.setDefaultTimeout(10_000)
  await page.goto(URL)
  await page.evaluate(() => document.fonts.ready)

  await page.screencast.start({ path: join(DIST, 'demo.webm'), size: SIZE, quality: 100 })
  await showKeypad(page)
  await showAdvancedOperations(page)
  await showSlowConnection(page)
  await showError(page)
  await page.screencast.stop()
}

async function showKeypad(page: Page) {
  await sleep(700)
  const pointer = await page.screencast.showActions({ style: { title: 'display: none' } })
  for (const key of ['2', 'Add', '3', 'Multiply', '4', 'Equals']) {
    await page.getByRole('button', { name: key, exact: true }).click()
  }
  await outcome(page, '14')
  await pointer.dispose()
  // Off the keys, so none of them keeps its hover color.
  await page.mouse.move(0, 0)
}

async function showAdvancedOperations(page: Page) {
  await type(page, 'sqrt16)*2^3+10%=')
  await outcome(page, '35.2')
}

/** The calls still go to the real server. Keys pressed meanwhile wait for the answer. */
async function showSlowConnection(page: Page) {
  const label = await page.screencast.showOverlay(SLOW_LABEL)
  const delay = await page.route('**/api/**', async (route) => {
    await sleep(SLOW_CALL_MS)
    await route.continue()
  })
  await type(page, '12*12=')
  await sleep(500)
  await type(page, '+6=')
  await outcome(page, 'Calculating… Then "+6=". Press C to stop.', 0)
  await outcome(page, '150')
  await delay.dispose()
  await label.dispose()
}

async function showError(page: Page) {
  await type(page, '8/0=')
  await outcome(page, 'Cannot divide by zero', 2 * READ_MS)
  // The video starts with an empty screen too, so it repeats without a jump.
  await page.keyboard.press('Escape')
  await sleep(300)
}

async function type(page: Page, keys: string) {
  await page.keyboard.type(keys, { delay: KEY_MS })
}

/** Stops the recording if the app shows something else. */
async function outcome(page: Page, text: string, readMs = READ_MS) {
  await page.locator('#outcome').getByText(text, { exact: true }).waitFor()
  await sleep(readMs)
}
