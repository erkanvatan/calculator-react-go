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

const RESIZE_MS = 1000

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
  await putAppInFrame(page)

  await page.screencast.start({ path: join(DIST, 'demo.webm'), size: SIZE, quality: 100 })
  await showKeypad(page)
  await showKeyboard(page)
  await showSlowConnection(page)
  await showPhone(page)
  await backToStart(page)
  await page.screencast.stop()
}

/** A frame can change size during the recording, and the layout follows it like a window. The video cannot. */
async function putAppInFrame(page: Page) {
  await page.goto(URL)
  // For the font and the colors of the labels.
  const styles = await page.locator('link[rel=stylesheet]').evaluate((link) => link.outerHTML)
  await page.setContent(`
    ${styles}
    <style>
      body { display: grid; place-items: center; height: 100vh }
      iframe { width: 100vw; height: 100vh; border: 0; transition: all ${RESIZE_MS}ms ease-in-out }
      .phone { width: 360px; height: 600px; border-radius: 24px; box-shadow: 0 0 0 8px var(--ink) }
    </style>
    <iframe src="/"></iframe>`)
  await app(page).getByRole('button', { name: 'Equals' }).waitFor()
}

function app(page: Page) {
  return page.frameLocator('iframe')
}

/** From full size to phone size, or back. */
async function resizeApp(page: Page) {
  await page.locator('iframe').evaluate((frame) => frame.classList.toggle('phone'))
  await sleep(RESIZE_MS)
}

/** Says what this part of the demo is about. It is not part of the app. */
function showLabel(page: Page, text: string) {
  return page.screencast.showOverlay(`
    <div style="position: absolute; top: 8px; width: 100%; text-align: center">
      <span style="display: inline-block; padding: 6px 16px; border-radius: 17px;
        background: var(--navy); color: #fff; font: 500 18px/22px Figtree, sans-serif">${text}</span>
    </div>`)
}

async function showKeypad(page: Page) {
  await sleep(700)
  await click(page, ['2', 'Add', '3', 'Multiply', '4', 'Equals'])
  await outcome(page, '14')
}

async function showKeyboard(page: Page) {
  await using _label = await showLabel(page, 'Keyboard')
  await type(page, 'sqrt16)*2^3+10%=')
  await outcome(page, '35.2')
}

/** The calls still go to the real server. Keys pressed meanwhile wait for the answer. */
async function showSlowConnection(page: Page) {
  await using _label = await showLabel(page, 'Slow connection')
  await using _delay = await page.route('**/api/**', async (route) => {
    await sleep(SLOW_CALL_MS)
    await route.continue()
  })
  await type(page, '12*12=')
  await sleep(500)
  await type(page, '+6=')
  await outcome(page, 'Calculating… Then "+6=". Press C to stop.', 0)
  await outcome(page, '150')
}

async function showPhone(page: Page) {
  await using _label = await showLabel(page, 'Phone')
  await resizeApp(page)
  await click(page, ['8', 'Divide', '0', 'Equals'])
  await outcome(page, 'Cannot divide by zero', 2000)
}

/** The video starts like this too, so it repeats without a jump. */
async function backToStart(page: Page) {
  await page.keyboard.press('Escape')
  await resizeApp(page)
}

async function click(page: Page, keys: string[]) {
  const pointer = await page.screencast.showActions({ style: { title: 'display: none' } })
  for (const key of keys) {
    await app(page).getByRole('button', { name: key, exact: true }).click()
  }
  await pointer.dispose()
  // Off the keys, so none of them keeps its hover color.
  await page.mouse.move(0, 0)
}

async function type(page: Page, keys: string) {
  await page.keyboard.type(keys, { delay: KEY_MS })
}

/** Stops the recording if the app shows something else. */
async function outcome(page: Page, text: string, readMs = READ_MS) {
  await app(page).locator('#outcome').getByText(text, { exact: true }).waitFor()
  await sleep(readMs)
}
