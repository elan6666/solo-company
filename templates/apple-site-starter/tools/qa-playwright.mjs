// Multi-viewport Playwright Visual & Interaction QA Gate.
// Verifies desktop, tablet, and phone viewports across light/dark themes and languages.
// Usage: node tools/qa-playwright.mjs [--screenshots]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startPreviewServer } from './preview.mjs'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const require = createRequire(import.meta.url)

function resolveSoloRepoFromInstall() {
  const home = homedir()
  const manifests = [
    join(home, '.workbuddy', 'skills', '.solo-company-install.json'),
    join(home, '.agents', 'skills', '.solo-company-install.json')
  ]
  for (const manifest of manifests) {
    if (!existsSync(manifest)) continue
    try {
      const data = JSON.parse(readFileSync(manifest, 'utf8'))
      if (data?.sourceRepo && existsSync(data.sourceRepo)) return data.sourceRepo
    } catch {}
  }
  return null
}

function loadPlaywright() {
  const candidates = [
    'playwright',
    'playwright-core',
    resolve(root, 'node_modules/playwright'),
    resolve(root, 'node_modules/playwright-core'),
    resolve(root, '../node_modules/playwright'),
    resolve(root, '../node_modules/playwright-core'),
    resolve(root, '../../node_modules/playwright'),
    resolve(root, '../../node_modules/playwright-core')
  ]
  const soloRepo = resolveSoloRepoFromInstall()
  if (soloRepo) {
    candidates.push(join(soloRepo, 'node_modules/playwright'), join(soloRepo, 'node_modules/playwright-core'))
  }
  for (const mod of candidates) {
    try {
      return require(mod)
    } catch {}
  }
  return null
}

function findChromeExecutable() {
  const paths = [process.env.CHROME_PATH]
  if (process.platform === 'win32') {
    const pf = process.env.PROGRAMFILES || 'C:\\Program Files'
    const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)'
    const localApp = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
    paths.push(
      join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(localApp, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
    )
  } else {
    paths.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    )
  }
  return paths.filter(Boolean).find(p => existsSync(p))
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
  { page: 'support.html', w: 390, h: 844, lang: 'en', theme: 'dark' },
  { page: 'about.html', w: 1440, h: 900, lang: 'zh-HK', theme: 'light' },
  { page: 'privacy.html', w: 390, h: 844, lang: 'en', theme: 'light' },
  { page: 'contact.html', w: 390, h: 844, lang: 'en', theme: 'dark' }
]
if (existsSync(join(root, 'zh-cn/index.html'))) {
  CASES.push({ page: 'zh-cn/index.html', w: 390, h: 844, lang: 'zh-CN', theme: 'dark', preRendered: true })
}

const saveScreens = process.argv.includes('--screenshots')

async function main() {
  const pw = loadPlaywright()
  if (!pw) {
    const soloRepo = resolveSoloRepoFromInstall()
    const fixHint = soloRepo
      ? `node "${join(soloRepo, 'install.mjs')}" --with-qa`
      : 'npm install --no-save --no-package-lock playwright-core'
    console.error(`Playwright not installed. Run once: ${fixHint} (and ensure Chrome or Edge is installed).`)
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
      const targetUrl = c.preRendered ? `${url}${c.page}?theme=${c.theme}` : `${url}${c.page}?lang=${c.lang}&theme=${c.theme}`
      await page.goto(targetUrl, { waitUntil: 'networkidle' })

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

        for (const el of document.querySelectorAll('h1, h2, .btn, .stage-card, .card, .billboard, .duet, .wordmark')) {
          if (el.closest('[hidden], .slide-track, .rail-track, .compare-wrap')) continue
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          if (r.left < -2 || r.right > window.innerWidth + 2) {
            problems.push(`Clipped element <${el.tagName}.${el.className}> (${Math.round(r.left)}..${Math.round(r.right)} > ${window.innerWidth})`)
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
    currentTag = 'interactions-index'
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`${url}index.html?lang=en&theme=dark`, { waitUntil: 'networkidle' })

    // 1. Flyout menu hover/click
    await page.locator('.topic[data-topic="products"]').click()
    const flyOpen = await page.locator('#fly-products').isVisible()
    const mastExpanded = await page.locator('.masthead').evaluate(el => el.classList.contains('expanded'))
    if (!flyOpen || !mastExpanded) issues.push({ tag: currentTag, kind: 'flyout', detail: `Flyout failed (visible=${flyOpen}, expanded=${mastExpanded})` })

    // 2. Search modal + live filtering
    await page.locator('.search-key[data-dialog="search"]').click()
    const searchOpen = await page.locator('dialog#search').evaluate(el => el.open)
    await page.locator('dialog#search input[type="search"]').fill('sample')
    const resultCount = await page.locator('dialog#search .directory-results .result').count()
    if (!searchOpen || resultCount < 1) issues.push({ tag: currentTag, kind: 'search', detail: `Search modal failed (open=${searchOpen}, results=${resultCount})` })
    await page.locator('dialog#search [data-close]').click()

    // 3. Stage tab activation
    const secondTab = page.locator('.stage-tab').nth(1)
    if (await secondTab.count()) {
      await secondTab.click()
      const selected = await secondTab.getAttribute('aria-selected')
      if (selected !== 'true') issues.push({ tag: currentTag, kind: 'stage-tab', detail: 'Second stage tab did not activate' })
    }

    // 4. Appearance switch
    await page.locator('.appearance-key[aria-controls="appearance"]').click()
    await page.locator('#appearance button[data-appearance="light"]').click()
    const switchedTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    if (switchedTheme !== 'light') issues.push({ tag: currentTag, kind: 'theme-switch', detail: `Expected light, got ${switchedTheme}` })

    // 5. Language switch
    await page.locator('.language-key[aria-controls="languages"]').click()
    await page.locator('#languages button[data-lang="zh-CN"]').click()
    const switchedLang = await page.evaluate(() => document.documentElement.lang)
    if (switchedLang !== 'zh-CN') issues.push({ tag: currentTag, kind: 'lang-switch', detail: `Expected zh-CN, got ${switchedLang}` })

    // 6. Compare column swapper
    currentTag = 'interactions-compare'
    await page.goto(`${url}compare.html?lang=en&theme=dark`, { waitUntil: 'networkidle' })
    const firstColBefore = await page.locator('.comparison-columns .system-column').nth(0).getAttribute('data-compare')
    const secondOptionVal = await page.locator('.comparison-columns .system-column').nth(0).locator('select option').nth(1).getAttribute('value')
    if (firstColBefore && secondOptionVal && firstColBefore !== secondOptionVal) {
      await page.locator('.comparison-columns .system-column').nth(0).locator('select').selectOption(secondOptionVal)
      const firstColAfter = await page.locator('.comparison-columns .system-column').nth(0).getAttribute('data-compare')
      if (firstColAfter !== secondOptionVal) {
        issues.push({ tag: currentTag, kind: 'compare-swap', detail: `Expected column 0 swap to ${secondOptionVal}, got ${firstColAfter}` })
      }
    }

    // 7. UTM attribution passthrough on contact.html
    currentTag = 'interactions-utm'
    await page.goto(`${url}contact.html?utm_source=linkedin&utm_campaign=b2b_launch&theme=dark`, { waitUntil: 'networkidle' })
    const briefTxt = await page.locator('#brief-preview-text').textContent()
    if (!briefTxt || !briefTxt.includes('utm_source=linkedin')) {
      issues.push({ tag: currentTag, kind: 'utm', detail: 'UTM attribution was not reflected in #brief-preview-text' })
    }

    if (saveScreens) {
      writeFileSync(join(reportDir, 'qa-report.json'), JSON.stringify({ results, issues }, null, 2))
    }

    console.log(`Playwright QA verified ${CASES.length} viewport/theme/lang matrix cases + 7 live interactions.`)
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
