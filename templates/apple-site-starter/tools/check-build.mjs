// Deterministic static build gate. Exits 0 only when all checks pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SITE_ROOT = fileURLToPath(new URL('..', import.meta.url))
process.chdir(SITE_ROOT)

const EXPECTED = ['index.html', 'products.html', 'compare.html', 'cases.html', 'support.html', 'about.html', 'privacy.html', 'contact.html', '404.html']
const FORBIDDEN_PATTERNS = [
  { re: /\bLorem ipsum\b/i, msg: 'Contains Lorem ipsum placeholder' },
  { re: /\bTODO\b|\bTBD\b|\bFIXME\b/, msg: 'Contains unfinished TODO/TBD marker' },
  { re: /\bundefined\b/, msg: 'Contains rendered "undefined"' },
  { re: /\b(?:ChatGPT|AI[- ]generated)\b/i, msg: 'Contains raw AI prompt leakage' },
  { re: /@(?:qq\.com|163\.com|126\.com)\b/i, msg: 'Uses personal QQ/163 email on official site' },
  { re: /Pending\s+Verification|\[待核实\]|\[待核實\]/i, msg: 'Exposes internal [Pending Verification]/[待核实] marker on public page' },
  { re: /\(\[Pending\s+Veri/i, msg: 'Contains truncated field artifact' },
  { re: /\[公司名\]|\[Brand Name\]/i, msg: 'Contains unreplaced placeholder brand string' }
]

const allowExample = process.argv.includes('--allow-example')
const strictPhotos = process.argv.includes('--strict-photos')
if (!allowExample) {
  FORBIDDEN_PATTERNS.push({ re: /example\.com|@apexshield\.example/i, msg: 'Still contains starter example domain/email (replace in site.config.mjs)' })
}

const errors = []
const warnings = []
const fail = (page, msg) => errors.push(`[${page}] ${msg}`)

const present = new Set(readdirSync('.').filter(f => f.endsWith('.html')))
for (const page of EXPECTED) {
  if (!present.has(page)) fail(page, 'Missing generated HTML page')
}

let cfg = {}
try {
  cfg = (await import(pathToFileURL(resolve('site.config.mjs')).href + `?t=${Date.now()}`)).default || {}
} catch (err) {
  fail('site.config.mjs', `Failed to import site.config.mjs: ${err.message}`)
}
const langs = Array.isArray(cfg.languages) && cfg.languages.length ? cfg.languages : ['en']

// Check insights duplication (Jaccard similarity >= 0.7 on English titles)
function tokenSet(s) {
  return new Set(String(s || '').split('|')[0].toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 2))
}
const insights = Array.isArray(cfg.insights) ? cfg.insights : []
for (let i = 0; i < insights.length; i++) {
  for (let j = i + 1; j < insights.length; j++) {
    const a = tokenSet(insights[i].title)
    const b = tokenSet(insights[j].title)
    if (a.size >= 3 && b.size >= 3) {
      const inter = [...a].filter(x => b.has(x)).length
      const union = new Set([...a, ...b]).size
      if (inter / union >= 0.7) {
        fail('site.config.mjs', `Duplicate/near-duplicate insight detected (#${i + 1} vs #${j + 1})`)
      }
    }
  }
}

// Collect all HTML pages (root EXPECTED + secondary pre-rendered language subdirs)
const pagesToCheck = [...EXPECTED.filter(p => present.has(p))]
for (const langCode of langs.slice(1)) {
  const sub = langCode.toLowerCase()
  if (!existsSync(sub)) {
    fail(sub, `Missing pre-rendered language directory for ${langCode}`)
    continue
  }
  for (const page of EXPECTED) {
    if (page === '404.html') continue
    const rel = `${sub}/${page}`
    if (!existsSync(rel)) fail(rel, `Missing pre-rendered page for ${langCode}`)
    else pagesToCheck.push(rel)
  }
}

let refCount = 0
let photoRefCount = 0
for (const page of pagesToCheck) {
  const src = readFileSync(page, 'utf8')
  const pageDir = dirname(resolve(page))

  const h1Count = (src.match(/<h1\b/g) || []).length
  if (h1Count !== 1) fail(page, `Expected exactly 1 <h1>, found ${h1Count}`)

  const ids = [...src.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])
  if (ids.length !== new Set(ids).size) fail(page, 'Duplicate DOM id detected')

  const refs = [...src.matchAll(/\s(?:aria-controls|aria-labelledby|for)="([^"]+)"/g)].map(m => m[1])
  for (const id of refs) {
    if (!ids.includes(id)) fail(page, `Unresolved reference id="${id}"`)
  }

  const enCount = (src.match(/data-en="/g) || []).length
  const cnCount = (src.match(/data-cn="/g) || []).length
  const hkCount = (src.match(/data-hk="/g) || []).length
  if (enCount !== cnCount || enCount !== hkCount) {
    fail(page, `i18n attribute mismatch (en=${enCount}, cn=${cnCount}, hk=${hkCount})`)
  }

  if (!page.endsWith('404.html')) {
    const ldMatch = src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
    if (!ldMatch) fail(page, 'Missing application/ld+json structured data')
    else {
      try { JSON.parse(ldMatch[1].replaceAll('<\\/', '</')) } catch (err) { fail(page, `Invalid JSON-LD: ${err.message}`) }
    }
    if (langs.length > 1 && !src.includes('rel="alternate" hreflang=')) {
      fail(page, 'Missing <link rel="alternate" hreflang="..."> on multilingual page')
    }
    const ogMatch = src.match(/<meta property="og:image" content="([^"]+)">/)
    if (!ogMatch || !ogMatch[1].endsWith('.png')) {
      fail(page, 'og:image must point to a .png preview card (SVG is ignored by LinkedIn/WeChat)')
    }
  }

  for (const { re, msg } of FORBIDDEN_PATTERNS) {
    if (re.test(src)) fail(page, msg)
  }

  for (const [, rawLink] of src.matchAll(/\s(?:href|src|data-light-src|data-dark-src)="([^"]+)"/g)) {
    if (!rawLink || rawLink.startsWith('http://') || rawLink.startsWith('https://') || rawLink.startsWith('mailto:') || rawLink.startsWith('#')) {
      continue
    }
    const clean = rawLink.split('?')[0].split('#')[0]
    if (!clean) continue
    refCount++
    if (clean.includes('assets/photos/')) photoRefCount++
    const resolved = resolve(pageDir, clean)
    if (!existsSync(resolved) || statSync(resolved).size === 0) {
      fail(page, `Broken or empty local asset: ${clean}`)
    }
  }
}

for (const metaFile of ['sitemap.xml', 'robots.txt', 'favicon.svg', 'assets/generated/og-card.svg', 'assets/generated/og-card.png', '_headers', '_redirects', 'desk/screen.css', 'desk/client.js']) {
  if (!existsSync(metaFile) || statSync(metaFile).size === 0) {
    fail(metaFile, 'Missing or empty required build artifact')
  }
}

if (existsSync('assets/generated/og-card.png')) {
  const magic = readFileSync('assets/generated/og-card.png').subarray(0, 4)
  if (!(magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4e && magic[3] === 0x47)) {
    fail('assets/generated/og-card.png', 'Invalid PNG file header magic bytes')
  }
}

// Check unused real photos in assets/photos/
if (existsSync('assets/photos')) {
  const realPhotos = readdirSync('assets/photos').filter(f => /\.(?:jpe?g|png|webp)$/i.test(f))
  if (realPhotos.length > 0 && photoRefCount === 0) {
    const msg = `assets/photos/ has ${realPhotos.length} real photo(s) (${realPhotos.join(', ')}) but 0 HTML references in site.config.mjs`
    if (strictPhotos) fail('site.config.mjs', msg)
    else warnings.push(msg)
  }
}

console.log(`Static gate inspected ${pagesToCheck.length} HTML pages and ${refCount} local asset references.`)
if (warnings.length) {
  console.warn('WARNINGS:\n' + warnings.map(w => '  - ' + w).join('\n'))
}
if (errors.length) {
  console.error('BUILD CHECK FAILED:\n' + errors.map(e => '  - ' + e).join('\n'))
  process.exit(1)
}
console.log('BUILD CHECK PASSED (exit 0).')
