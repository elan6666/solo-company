#!/usr/bin/env node
// Hard Mechanical Gate Checker (anti-handwaving / anti-buck-passing enforcement).
// Exit 0 = gate passed; Exit 2 = incomplete or failed items (model MUST run L1 repair loop).
// Usage: node scripts/gate-check.mjs --project <dir> [--stage stage1|stage3|stage5|stage6|stage7|all]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPTS_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)))

function parseArgs(argv) {
  const args = { stage: 'all', allowExample: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') args.project = argv[++i]
    else if (argv[i] === '--stage') args.stage = argv[++i]
    else if (argv[i] === '--allow-example') args.allowExample = true
  }
  return args
}

const SECRET_PATTERNS = [
  { name: 'OpenAI/DeepSeek-like API Key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'GitHub PAT', re: /\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b/ },
  { name: 'Cloudflare API Token Assignment', re: /CLOUDFLARE_API_TOKEN\s*[:=]\s*["']?[A-Za-z0-9_-]{24,}["']?/ },
  { name: 'Hardcoded Password Field', re: /(?:password|passwd|secret_key)\s*[:=]\s*["'][^"'\s]{6,}["']/i }
]

function scanSecrets(dir, issues, depth = 0) {
  if (depth > 4 || !existsSync(dir)) return
  for (const name of readdirSync(dir)) {
    if (['.git', 'node_modules', '.browser', '.qa-report', 'assets'].includes(name)) continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      scanSecrets(full, issues, depth + 1)
    } else if (/\.(?:md|json|mjs|js|yml|yaml|html|txt)$/i.test(name) && st.size < 512 * 1024) {
      const content = readFileSync(full, 'utf8')
      for (const pat of SECRET_PATTERNS) {
        if (pat.re.test(content)) {
          issues.push(`[SECURITY] Possible plaintext credential (${pat.name}) detected in ${full}`)
        }
      }
    }
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.project) {
    console.error('Usage: node scripts/gate-check.mjs --project <dir> [--stage stage1|stage3|stage5|stage6|stage7|all]')
    process.exit(2)
  }

  const projectDir = resolve(args.project)
  const stage = args.stage
  const issues = []
  const warnings = []

  const need = s => stage === 'all' || stage === s

  // Stage 1: Profile check
  const profilePath = join(projectDir, 'company-profile.json')
  let profile = null
  if (!existsSync(profilePath)) {
    issues.push('[stage1] Missing company-profile.json')
  } else {
    try {
      profile = JSON.parse(readFileSync(profilePath, 'utf8'))
      for (const k of ['company_name', 'brand_slug', 'business_mode', 'product_summary', 'session_count', 'primary_daily_workflow']) {
        if (!profile[k]) issues.push(`[stage1] company-profile.json missing "${k}"`)
      }
    } catch (err) {
      issues.push(`[stage1] Invalid JSON in company-profile.json: ${err.message}`)
    }
  }

  // Stage 3: Team & workspace structure
  if (need('stage3') || need('stage5') || need('stage6') || need('stage7')) {
    for (const rel of ['AGENTS.md', 'COMPANY_TRUTH.md', 'STATE.md', 'ONBOARDING.md', 'ledgers/leads.md', 'ledgers/content-ledger.md', '.opc/LESSONS.md', '.opc/repair-log.json']) {
      if (!existsSync(join(projectDir, rel))) issues.push(`[stage3] Missing required workspace file: ${rel}`)
    }
    const rolesDir = join(projectDir, 'roles')
    const roleFiles = existsSync(rolesDir) ? readdirSync(rolesDir).filter(f => f.endsWith('.md')) : []
    const expectedRoles = Number(profile?.session_count || 4)
    if (roleFiles.length < expectedRoles) {
      issues.push(`[stage3] Expected ${expectedRoles} role manuals in roles/, found ${roleFiles.length}`)
    }
    if (!roleFiles.includes('lead.md')) {
      issues.push('[stage3] Missing lead role manual: roles/lead.md')
    }
  }

  // Stage 5: Apple-grade site build & static gate
  if (need('stage5') && profile?.need_website) {
    const siteDir = join(projectDir, 'site')
    if (!existsSync(join(siteDir, 'site.config.mjs')) || !existsSync(join(siteDir, 'tools/check-build.mjs'))) {
      issues.push('[stage5] need_website=true but site/ starter files are missing')
    } else {
      for (const reqFile of ['privacy.html', '_headers', 'favicon.svg', 'assets/generated/og-card.png']) {
        if (!existsSync(join(siteDir, reqFile))) {
          issues.push(`[stage5] Missing production asset site/${reqFile} (run node site/src/build.mjs)`)
        }
      }
      try {
        const checkArgs = [join(siteDir, 'tools/check-build.mjs')]
        if (args.allowExample) checkArgs.push('--allow-example')
        execFileSync(process.execPath, checkArgs, { stdio: 'pipe' })
      } catch (err) {
        issues.push(`[stage5] site/tools/check-build.mjs failed:\n${(err.stderr || err.stdout || err.message).toString().trim()}`)
      }
      try {
        execFileSync(process.execPath, [join(SCRIPTS_DIR, 'truth-lint.mjs'), '--project', projectDir], { stdio: 'pipe' })
      } catch (err) {
        issues.push(`[stage5] truth-lint.mjs fact/PII violation:\n${(err.stdout || err.stderr || err.message).toString().trim()}`)
      }
    }
  }

  // Stage 6: At least one custom decomposed workflow SOP
  if (need('stage6')) {
    const wfDir = join(projectDir, 'workflows')
    const wfFiles = existsSync(wfDir) ? readdirSync(wfDir).filter(f => f.endsWith('.md') || f.endsWith('.yaml')) : []
    if (wfFiles.length === 0) {
      issues.push('[stage6] No decomposed daily workflow SOP found in workflows/ (use /solo-company taskflow decomposer)')
    }
  }

  // Stage 7: End-to-end sample execution receipt
  if (need('stage7')) {
    const tasksDir = join(projectDir, 'tasks')
    let foundReceipt = false
    if (existsSync(tasksDir)) {
      for (const entry of readdirSync(tasksDir)) {
        const sub = join(tasksDir, entry)
        if (!statSync(sub).isDirectory()) continue
        const inner = readdirSync(sub)
        if (inner.some(f => f.includes('receipt') || f.includes('report'))) foundReceipt = true
        for (const roleDir of inner) {
          const p = join(sub, roleDir)
          if (statSync(p).isDirectory() && readdirSync(p).some(f => f.includes('receipt') || f.includes('report'))) {
            foundReceipt = true
          }
        }
      }
    }
    if (!foundReceipt) {
      issues.push('[stage7] No real end-to-end verification receipt found under tasks/<TASK_ID>/')
    }
    const ledgerPath = join(projectDir, 'ledgers/content-ledger.md')
    if (existsSync(ledgerPath)) {
      const dataRows = readFileSync(ledgerPath, 'utf8')
        .split(/\r?\n/)
        .filter(l => l.startsWith('| ') && !l.startsWith('| 内容ID') && !l.startsWith('| ---'))
      if (dataRows.length === 0) {
        issues.push('[stage7] ledgers/content-ledger.md has no logged deliverable rows (use scripts/ledger-log.mjs content)')
      }
    }
    const statePath = join(projectDir, 'STATE.md')
    if (foundReceipt && existsSync(statePath) && /- \[ \] Stage 7/.test(readFileSync(statePath, 'utf8'))) {
      warnings.push('STATE.md still marks Stage 7 unchecked even though task receipt exists; update STATE.md.')
    }
  }

  // Security scan across all stages
  scanSecrets(projectDir, issues)

  // Check .gitignore protects .browser/
  const gi = join(projectDir, '.gitignore')
  if (!existsSync(gi) || !readFileSync(gi, 'utf8').includes('.browser/')) {
    warnings.push('Recommended: ensure .browser/ is listed in .gitignore to protect login cookies.')
  }

  const report = {
    project: projectDir,
    stage,
    passed: issues.length === 0,
    issue_count: issues.length,
    issues,
    warnings
  }
  console.log(JSON.stringify(report, null, 2))
  if (issues.length > 0) {
    process.exit(2)
  }
}

main()
