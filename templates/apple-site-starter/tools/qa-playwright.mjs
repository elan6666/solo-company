// Multi-viewport Playwright Visual & Interaction QA Gate.
// Verifies desktop, tablet, and phone viewports across light/dark themes and languages.
// Usage: node tools/qa-playwright.mjs [--screenshots]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startPreviewServer } from './preview.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const require = createRequire(import.meta.url)

function loadPlaywright() {
  const candidates = [
    'playwright',
    'playwright-core',
    resolve(root, 'node_modules/playwright'),
    resolve(root, 'node_modules/playwright-core'),
    '/Users/elan/code/跨境电商/node_modules/playwright-core'
  ]
  for (const mod of candidates) {
    try {
      return require(mod)
    } catch {}
  }
  return null
}

function findChromeExecutable() {
  const paths = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser'
  ].filter(Boolean)
  return paths.find(p => existsSync(p))
}

const CASES = [
  { page: 'index.html', w: 1440, h: 900, lang: 'en', theme: 'light' },
  { page: 'index.html', w: 1440, h: 900, lang: 'zh-CN', theme: 'dark' },
  { page: 'index.html', w: 820, h: 1180, lang: 'zh-HK', theme: 'light' },
  { page: 'index.html', w: 390, h: 844, lang: 'en', theme: 'dark' },
  { page: 'index.html', w: 320, h: 667, lang: 'zh-CN', theme: 'light' },
  { page: 'products.html', w: 1440, h: 900, lang: 'en', theme: 'dark' },
  { page: 'compare.html', w: 390, h: 844, lang: 'zh-CN', theme: 'light' },
  { page: 'cases.html', w: 1440, h: 900, lang: 'en', theme: 'light' },
  { page: 'contact.html', w: 390, h: 844, lang: 'en', theme: 'dark' }
]

const saveScreens = process.argv.includes('--screenshots')

async function main() {
  const pw = loadPlaywright()
  if (!pw) {
    console.error('Playwright not installed. Install with: npm i -D playwright-core (or playwright) and ensure Chrome/Chromium is available.')
    process.exit(2)
  }

  const { server, url } = await startPreviewServer(0)
  const executablePath = findChromeExecutable()
  const launchOpts = executablePath ? { executablePath, headless: true } : { headless: true }
  const browser = await pw.chromium.launch(launchOpts)
  const reportDir = join(root, '.qa-report')
  if (saveScreens && !existsSync(reportDir)) mkdirSync(reportDir, { recursive: true })

  const issues = []
  const results = []

  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    let currentTag = ''
    page.on('pageerror', err => issues.push({ tag: currentTag, kind: 'pageerror', detail: err.message }))
    page.on('response', res => {
      if (res.status() >= 400 && !res.url().includes('404')) {
        issues.push({ tag: currentTag, kind: 'http', detail: `${res.status()} ${res.url()}` })
      }
    })

    for (const c of CASES) {
      currentTag = `${c.page} ${c.w}x${c.h} ${c.lang} ${c.theme}`
      await page.setViewportSize({ width: c.w, height: c.h })
      await page.goto(`${url}${c.page}?lang=${c.lang}&theme=${c.theme}`, { waitUntil: 'networkidle' })

      const check = await page.evaluate(async () => {
        const imgs = [...document.images]
        const brokenImages = []
        for (const img of imgs) {
          img.loading = 'eager'
          try { await img.decode() } catch { brokenImages.push(img.getAttribute('src')) }
          if (!img.complete || img.naturalWidth === 0) brokenImages.push(img.getAttribute('src'))
        }
        const overflowX = document.documentElement.scrollWidth - window.innerWidth
        const problems = []
        if (overflowX > 2) problems.push(`Horizontal overflow: +${overflowX}px`)

        for (const el of document.querySelectorAll('h1, h2, .btn, .stage-card, .card')) {
          if (el.closest('[hidden], .rail-track, .compare-wrap')) continue
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          if (r.left < -2 || r.right > window.innerWidth + 2) {
            problems.push(`Clipped element <${el.tagName}> (${Math.round(r.left)}..${Math.round(r.right)} > ${window.innerWidth})`)
          }
        }
        return {
          lang: document.documentElement.lang,
          theme: document.documentElement.dataset.theme,
          overflowX,
          brokenImages: [...new Set(brokenImages)],
          problems
        }
      })

      results.push({ tag: currentTag, ...check })
      if (check.brokenImages.length) issues.push({ tag: currentTag, kind: 'image', detail: check.brokenImages })
      if (check.problems.length) issues.push({ tag: currentTag, kind: 'layout', detail: check.problems })
      if (check.theme !== c.theme) issues.push({ tag: currentTag, kind: 'theme', detail: `expected ${c.theme}, got ${check.theme}` })
      if (check.lang !== c.lang) issues.push({ tag: currentTag, kind: 'lang', detail: `expected ${c.lang}, got ${check.lang}` })

      if (saveScreens && c.page === 'index.html' && [1440, 390].includes(c.w)) {
        const shotName = `index-${c.w}-${c.lang}-${c.theme}.png`
        await page.screenshot({ path: join(reportDir, shotName), fullPage: true })
      }
    }

    // Functional interaction tests on desktop index
    currentTag = 'interactions'
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${url}index.html?lang=en&theme=dark`, { waitUntil: 'networkidle' })
    const secondTab = page.locator('.stage-tab').nth(1)
    await secondTab.click()
    const selected = await secondTab.getAttribute('aria-selected')
    if (selected !== 'true') issues.push({ tag: currentTag, kind: 'stage-tab', detail: 'Second stage tab did not activate' })

    await page.locator('[aria-controls="appearance-menu"]').click()
    await page.locator('#appearance-menu button[data-appearance="light"]').click()
    const switchedTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    if (switchedTheme !== 'light') issues.push({ tag: currentTag, kind: 'theme-switch', detail: `Expected light, got ${switchedTheme}` })

    await page.locator('[aria-controls="lang-menu"]').click()
    await page.locator('#lang-menu button[data-lang="zh-CN"]').click()
    const switchedLang = await page.evaluate(() => document.documentElement.lang)
    if (switchedLang !== 'zh-CN') issues.push({ tag: currentTag, kind: 'lang-switch', detail: `Expected zh-CN, got ${switchedLang}` })

    if (saveScreens) {
      writeFileSync(join(reportDir, 'qa-report.json'), JSON.stringify({ results, issues }, null, 2))
    }

    console.log(`Playwright QA verified ${CASES.length} viewport/theme/lang matrix cases + 3 live interactions.`)
    if (issues.length) {
      console.error('PLAYWRIGHT QA FAILED:\n' + JSON.stringify(issues, null, 2))
      process.exitCode = 1
    } else {
      console.log('PLAYWRIGHT QA PASSED (0 layout/image/interaction alerts).')
    }
  } finally {
    await browser.close()
    server.close()
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
