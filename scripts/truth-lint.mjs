#!/usr/bin/env node
// Executable Fact-Consistency & Desensitization Linter.
// Reads <project>/COMPANY_TRUTH.md verified facts and scans site/site.config.mjs, site HTML, and task deliverables.
// Exits 0 when clean; exits 2 with structured JSON findings when policy violations exist.
// Usage: node scripts/truth-lint.mjs --project <dir> [--strict]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') args.project = argv[++i]
    else if (argv[i] === '--strict') args.strict = true
  }
  return args
}

function extractVerifiedBlock(truthPath) {
  if (!existsSync(truthPath)) return ''
  const raw = readFileSync(truthPath, 'utf8')
  const start = raw.indexOf('## 已核实事实')
  if (start < 0) return raw
  const rest = raw.slice(start)
  const nextHeading = rest.indexOf('\n## ', 4)
  return (nextHeading > 0 ? rest.slice(0, nextHeading) : rest).toLowerCase()
}

function extractCompanyEmail(truthPath) {
  if (!existsSync(truthPath)) return ''
  const m = readFileSync(truthPath, 'utf8').match(/官方联系邮箱[^\n]*?:\s*([^\s\n]+)/)
  return m ? m[1].toLowerCase() : ''
}

const BANNED_SITE_MARKETING = [
  { re: /Pending\s+Verification|\[待核实\]|\[待核實\]/i, code: 'INTERNAL_PLACEHOLDER_EXPOSED', msg: 'Client-facing output exposes internal [Pending Verification]/[待核实] marker' },
  { re: /shortens back-and-forth from weeks to hours/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified lead-time speedup claim ("weeks to hours")' },
  { re: /\bIdentical Production Grade\b/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified claim ("Identical Production Grade")' },
  { re: /\bSame Standard As Bulk\b/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified claim ("Same Standard As Bulk")' },
  { re: /\bVerified Per Batch\b/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified claim ("Verified Per Batch")' },
  { re: /\bFast dispatch coordination\b/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified claim ("Fast dispatch coordination")' },
  { re: /\bVerified Ready\b/i, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified status claim ("Verified Ready")' },
  { re: /获取精准报价|獲取精準報價/, code: 'UNVERIFIED_CLAIM', msg: 'Contains unverified phrasing ("精准报价" before commercial pricing exists)' }
]

const CERT_PATTERNS = [
  { label: 'ISO certification', re: /\bISO\s*\d{4,5}\b/gi },
  { label: 'CE mark/certification', re: /\bCE[\s-]*(?:certified|mark|certificate)\b/gi },
  { label: 'UL listing', re: /\bUL[\s-]*(?:listed|certified)\b/gi },
  { label: 'ASTM standard', re: /\bASTM\s*[A-Z]\d+/gi },
  { label: 'explicit USD/RMB quote', re: /(?:US\$|\bUSD\s*|\bRMB\s*)\d+(?:[.,]\d+)?/g },
  { label: 'hard delivery-day promise', re: /\b(?:shipped|delivery|lead\s*time)\s+(?:within|in)\s+\d+\s+days\b/gi }
]

const PII_PATTERNS = [
  { code: 'PHONE_LEAK', re: /(?:\+86|\+971|\+\d{1,3}[-\s])\d[\d-\s]{6,14}\d|(?<!\d)1[3-9]\d{9}(?!\d)/g, msg: 'Contains unredacted phone number' },
  { code: 'PERSONAL_EMAIL', re: /\b[A-Za-z0-9._%+-]+@(?:qq\.com|163\.com|126\.com|gmail\.com|hotmail\.com|gulfbuild-demo\.ae)\b/gi, msg: 'Contains personal or raw client email address' }
]

function scanText(relPath, text, { verifiedLower, companyEmail, checkMarketing, checkCerts }) {
  const hits = []
  if (checkMarketing) {
    for (const { re, code, msg } of BANNED_SITE_MARKETING) {
      if (re.test(text)) hits.push({ file: relPath, code, detail: msg })
    }
  }
  if (checkCerts) {
    for (const { label, re } of CERT_PATTERNS) {
      const matches = text.match(re) || []
      for (const m of matches) {
        if (!verifiedLower.includes(m.toLowerCase())) {
          hits.push({ file: relPath, code: 'UNVERIFIED_CERT_OR_PRICE', detail: `${label} ("${m}") not found in COMPANY_TRUTH.md verified facts` })
        }
      }
    }
  }
  for (const { code, re, msg } of PII_PATTERNS) {
    const matches = text.match(re) || []
    for (const m of matches) {
      if (companyEmail && m.toLowerCase() === companyEmail) continue
      hits.push({ file: relPath, code, detail: `${msg}: "${m}"` })
    }
  }
  return hits
}

function collectTaskDeliverables(tasksDir, out = []) {
  if (!existsSync(tasksDir)) return out
  for (const name of readdirSync(tasksDir)) {
    const full = join(tasksDir, name)
    const st = statSync(full)
    if (st.isDirectory()) collectTaskDeliverables(full, out)
    else if (/\.(?:md|json)$/i.test(name) && !['dispatch.md', 'brief.md', 'handoff-card.template.md'].includes(name)) {
      out.push(full)
    }
  }
  return out
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.project) {
    console.error('Usage: node scripts/truth-lint.mjs --project <dir> [--strict]')
    process.exit(2)
  }

  const projectDir = resolve(args.project)
  const truthPath = join(projectDir, 'COMPANY_TRUTH.md')
  const verifiedLower = extractVerifiedBlock(truthPath)
  const companyEmail = extractCompanyEmail(truthPath)
  const findings = []

  const siteCfg = join(projectDir, 'site', 'site.config.mjs')
  if (existsSync(siteCfg)) {
    const txt = readFileSync(siteCfg, 'utf8')
    findings.push(...scanText('site/site.config.mjs', txt, { verifiedLower, companyEmail, checkMarketing: true, checkCerts: true }))
  }

  const siteDir = join(projectDir, 'site')
  if (existsSync(siteDir)) {
    for (const name of readdirSync(siteDir)) {
      if (!name.endsWith('.html')) continue
      const html = readFileSync(join(siteDir, name), 'utf8')
      findings.push(...scanText(`site/${name}`, html, { verifiedLower, companyEmail, checkMarketing: true, checkCerts: false }))
    }
  }

  for (const taskFile of collectTaskDeliverables(join(projectDir, 'tasks'))) {
    const rel = taskFile.slice(projectDir.length + 1)
    const txt = readFileSync(taskFile, 'utf8')
    // Receipts/blogs may mention pending pricing as explicit "not yet confirmed", so check PII + unverified certs/prices strictly
    findings.push(...scanText(rel, txt, { verifiedLower, companyEmail, checkMarketing: false, checkCerts: true }))
  }

  const report = {
    project: projectDir,
    passed: findings.length === 0,
    finding_count: findings.length,
    findings
  }
  console.log(JSON.stringify(report, null, 2))
  if (findings.length > 0) process.exit(2)
}

main()
