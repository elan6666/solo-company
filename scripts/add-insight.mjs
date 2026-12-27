#!/usr/bin/env node
// Safe, deterministic insight/blog article publisher for site.config.mjs.
// Prevents weak models from breaking JS syntax, mixing Chinese into English slots, or leaking forbidden text.
// Automatically runs build.mjs + check-build.mjs and rolls back site.config.mjs on any failure.
// Usage: node scripts/add-insight.mjs --site <site-dir> (--json <file> | --title "EN|繁|简" --summary "EN|繁|简") [--tag "EN|繁|简"] [--date YYYY-MM-DD] [--no-build] [--allow-example]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPTS_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)))

function parseArgs(argv) {
  const args = { noBuild: false, allowExample: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--site') args.site = argv[++i]
    else if (argv[i] === '--project') args.project = argv[++i]
    else if (argv[i] === '--json') args.json = argv[++i]
    else if (argv[i] === '--title') args.title = argv[++i]
    else if (argv[i] === '--summary') args.summary = argv[++i]
    else if (argv[i] === '--tag') args.tag = argv[++i]
    else if (argv[i] === '--date') args.date = argv[++i]
    else if (argv[i] === '--id') args.id = argv[++i]
    else if (argv[i] === '--no-build') args.noBuild = true
    else if (argv[i] === '--allow-example') args.allowExample = true
  }
  return args
}

const FORBIDDEN_RE = /\bTODO\b|\bTBD\b|\bFIXME\b|\bLorem ipsum\b|@(?:qq\.com|163\.com|126\.com)\b|\bsk-[A-Za-z0-9_-]{20,}\b/i
const MOBILE_RE = /(?:\+86|\+971|\+\d{1,3}[-\s])\d[\d-\s]{6,14}\d|(?<!\d)1[3-9]\d{9}(?!\d)/

function englishPart(tuple) {
  return String(tuple || '').split('|')[0].trim()
}

function tokenSet(str) {
  return new Set(
    englishPart(str)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length > 2)
  )
}

function isNearDuplicateTitle(aStr, bStr) {
  const aKey = englishPart(aStr).toLowerCase()
  const bKey = englishPart(bStr).toLowerCase()
  if (!aKey || !bKey) return false
  if (aKey === bKey) return true
  const a = tokenSet(aStr)
  const b = tokenSet(bStr)
  if (a.size < 3 || b.size < 3) return false
  const inter = [...a].filter(x => b.has(x)).length
  const union = new Set([...a, ...b]).size
  return inter / union >= 0.65
}

function validateInsight(item, languages) {
  if (!item.title || !item.summary) throw new Error('Insight requires both title and summary.')
  const fields = [
    ['title', item.title],
    ['summary', item.summary],
    ['tag', item.tag || 'Field Note|實務筆記|实务笔记']
  ]
  const checkEn = !Array.isArray(languages) || languages.includes('en')
  for (const [name, val] of fields) {
    if (FORBIDDEN_RE.test(val)) {
      throw new Error(`Insight "${name}" triggered forbidden placeholder/email/secret filter.`)
    }
    if (MOBILE_RE.test(val)) {
      throw new Error(`Insight "${name}" contains unredacted 11-digit phone number.`)
    }
    if (checkEn && /[\u4e00-\u9fff]/.test(englishPart(val))) {
      throw new Error(`Insight "${name}" English slot (before first "|") must not contain Chinese characters.`)
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
    throw new Error(`Insight date must be YYYY-MM-DD, got "${item.date}".`)
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.site) {
    console.error('Usage: node scripts/add-insight.mjs --site <site-dir> (--json <file> | --title "..." --summary "...") [--tag "..."] [--date YYYY-MM-DD] [--no-build] [--allow-example]')
    process.exit(2)
  }

  const siteDir = resolve(args.site)
  const configPath = join(siteDir, 'site.config.mjs')
  if (!existsSync(configPath)) {
    console.error(`Missing site.config.mjs in ${siteDir}`)
    process.exit(2)
  }

  let payload = {}
  if (args.json) {
    const raw = JSON.parse(readFileSync(resolve(args.json), 'utf8'))
    payload = raw.insight || raw
  }
  const insight = {
    date: args.date || payload.date || new Date().toISOString().slice(0, 10),
    tag: args.tag || payload.tag || 'Field Note|實務筆記|实务笔记',
    title: args.title || payload.title || '',
    summary: args.summary || payload.summary || ''
  }

  const backupText = readFileSync(configPath, 'utf8')
  const mod = await import(`${pathToFileURL(configPath).href}?t=${Date.now()}`)
  const cfg = structuredClone(mod.default)

  validateInsight(insight, cfg.languages)

  if (!Array.isArray(cfg.insights)) cfg.insights = []
  const existingIdx = cfg.insights.findIndex(it => isNearDuplicateTitle(it.title, insight.title))
  let action = 'inserted'
  if (existingIdx >= 0) {
    const exactMatch = englishPart(cfg.insights[existingIdx].title).toLowerCase() === englishPart(insight.title).toLowerCase()
    cfg.insights[existingIdx] = insight
    action = exactMatch ? 'updated' : 'updated_similar'
  } else {
    cfg.insights.unshift(insight)
  }

  const nextSource = `// Managed via site.config.mjs & scripts/add-insight.mjs\n// Run: node src/build.mjs && node tools/check-build.mjs\nexport default ${JSON.stringify(cfg, null, 2)}\n`
  writeFileSync(configPath, nextSource, 'utf8')

  const projectDir = args.project
    ? resolve(args.project)
    : existsSync(join(siteDir, '..', 'COMPANY_TRUTH.md'))
      ? resolve(siteDir, '..')
      : null

  if (!args.noBuild) {
    try {
      execFileSync(process.execPath, [join(siteDir, 'src/build.mjs')], { cwd: siteDir, encoding: 'utf8', stdio: 'pipe' })
      const checkArgs = [join(siteDir, 'tools/check-build.mjs')]
      if (args.allowExample) checkArgs.push('--allow-example')
      execFileSync(process.execPath, checkArgs, { cwd: siteDir, encoding: 'utf8', stdio: 'pipe' })
      if (projectDir && existsSync(join(SCRIPTS_DIR, 'truth-lint.mjs'))) {
        execFileSync(process.execPath, [join(SCRIPTS_DIR, 'truth-lint.mjs'), '--project', projectDir], { encoding: 'utf8', stdio: 'pipe' })
      }
    } catch (err) {
      writeFileSync(configPath, backupText, 'utf8')
      console.error(`Build/check/truth-lint failed after adding insight; rolled back site.config.mjs cleanly:\n${(err.stderr || err.stdout || err.message).toString().trim()}`)
      process.exit(1)
    }
  }

  if (projectDir && existsSync(join(SCRIPTS_DIR, 'ledger-log.mjs'))) {
    const contentId =
      args.id ||
      `INSIGHT-${insight.date}-${englishPart(insight.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24).replace(/^-|-$/g, '')}`
    execFileSync(
      process.execPath,
      [
        join(SCRIPTS_DIR, 'ledger-log.mjs'),
        'content',
        '--project',
        projectDir,
        '--id',
        contentId,
        '--date',
        insight.date,
        '--title',
        englishPart(insight.title),
        '--channel',
        'website-insights',
        '--status',
        '本地预览已构建',
        '--evidence',
        'site/cases.html#insights'
      ],
      { encoding: 'utf8', stdio: 'pipe' }
    )
  }

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        action,
        siteDir,
        totalInsights: cfg.insights.length,
        titleEn: englishPart(insight.title),
        builtAndChecked: !args.noBuild
      },
      null,
      2
    )
  )
}

main().catch(err => {
  console.error(err.message || err)
  process.exit(1)
})
