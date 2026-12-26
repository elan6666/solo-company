// Deterministic static build gate. Exits 0 only when all checks pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const EXPECTED = ['index.html', 'products.html', 'compare.html', 'cases.html', 'support.html', 'about.html', 'privacy.html', 'contact.html', '404.html']
const FORBIDDEN_PATTERNS = [
  { re: /\bLorem ipsum\b/i, msg: 'Contains Lorem ipsum placeholder' },
  { re: /\bTODO\b|\bTBD\b|\bFIXME\b/, msg: 'Contains unfinished TODO/TBD marker' },
  { re: /\bundefined\b/, msg: 'Contains rendered "undefined"' },
  { re: /\b(?:ChatGPT|AI[- ]generated)\b/i, msg: 'Contains raw AI prompt leakage' },
  { re: /@(?:qq\.com|163\.com|126\.com)\b/i, msg: 'Uses personal QQ/163 email on official site' },
  { re: /baijian|佰建/i, msg: 'Contains sanitized reference brand string' }
]

const allowExample = process.argv.includes('--allow-example')
if (!allowExample) {
  FORBIDDEN_PATTERNS.push({ re: /example\.com|@apexshield\.example/i, msg: 'Still contains starter example domain/email (replace in site.config.mjs)' })
}

const errors = []
const fail = (page, msg) => errors.push(`[${page}] ${msg}`)

const present = new Set(readdirSync('.').filter(f => f.endsWith('.html')))
for (const page of EXPECTED) {
  if (!present.has(page)) fail(page, 'Missing generated HTML page')
}

let refCount = 0
for (const page of EXPECTED) {
  if (!present.has(page)) continue
  const src = readFileSync(page, 'utf8')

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

  if (page !== '404.html') {
    const ldMatch = src.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
    if (!ldMatch) {
      fail(page, 'Missing application/ld+json structured data')
    } else {
      try {
        JSON.parse(ldMatch[1].replaceAll('<\\/', '</'))
      } catch (err) {
        fail(page, `Invalid JSON-LD structured data: ${err.message}`)
      }
    }
  }

  for (const { re, msg } of FORBIDDEN_PATTERNS) {
    if (re.test(src)) fail(page, msg)
  }

  for (const [, rawLink] of src.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (!rawLink || rawLink.startsWith('http://') || rawLink.startsWith('https://') || rawLink.startsWith('mailto:') || rawLink.startsWith('#')) {
      continue
    }
    const clean = rawLink.split('?')[0].split('#')[0]
    if (!clean) continue
    refCount++
    if (!existsSync(clean) || statSync(clean).size === 0) {
      fail(page, `Broken or empty local asset: ${clean}`)
    }
  }
}

for (const metaFile of ['sitemap.xml', 'robots.txt', 'favicon.svg', 'assets/generated/og-card.svg', '_headers', '_redirects', 'desk/screen.css', 'desk/client.js']) {
  if (!existsSync(metaFile) || statSync(metaFile).size === 0) {
    fail(metaFile, 'Missing or empty required build artifact')
  }
}

console.log(`Static gate inspected ${EXPECTED.length} pages and ${refCount} local asset references.`)
if (errors.length) {
  console.error('BUILD CHECK FAILED:\n' + errors.map(e => '  - ' + e).join('\n'))
  process.exit(1)
}
console.log('BUILD CHECK PASSED (exit 0).')
