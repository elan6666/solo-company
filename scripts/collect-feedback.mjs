#!/usr/bin/env node
// Sanitized diagnostic collector, GitHub registration/star guide, and dual-channel Issue submitter.
// Usage:
//   node scripts/collect-feedback.mjs --check-github
//   node scripts/collect-feedback.mjs --title "..." --summary "..." [--steps "..."] [--expected "..."] [--actual "..."] [--tried "..."] [--category bug|enhancement|question] [--project <dir>] [--submit] [--dry-run] [--out <file>]
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { arch, homedir, platform, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const REPO_SLUG = 'elan6666/solo-company'
const REPO_URL = `https://github.com/${REPO_SLUG}`
const SIGNUP_URL = 'https://github.com/signup'
const ISSUES_NEW_URL = `${REPO_URL}/issues/new`
const ALLOWED_LABELS = new Set(['bug', 'enhancement', 'question'])

function parseArgs(argv) {
  const args = {
    checkGithub: false,
    submit: false,
    dryRun: false,
    category: 'bug',
    title: '',
    summary: '',
    steps: '',
    expected: '',
    actual: '',
    tried: '',
    project: null,
    bodyFile: null,
    out: null
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--check-github') args.checkGithub = true
    else if (a === '--submit') args.submit = true
    else if (a === '--dry-run') args.dryRun = true
    else if (a === '--category') args.category = (argv[++i] || 'bug').toLowerCase()
    else if (a === '--title') args.title = argv[++i] || ''
    else if (a === '--summary') args.summary = argv[++i] || ''
    else if (a === '--steps') args.steps = argv[++i] || ''
    else if (a === '--expected') args.expected = argv[++i] || ''
    else if (a === '--actual') args.actual = argv[++i] || ''
    else if (a === '--tried') args.tried = argv[++i] || ''
    else if (a === '--project') args.project = resolve(argv[++i])
    else if (a === '--body-file') args.bodyFile = resolve(argv[++i])
    else if (a === '--out') args.out = resolve(argv[++i])
  }
  if (!ALLOWED_LABELS.has(args.category)) args.category = 'bug'
  return args
}

function readJsonSafe(filePath) {
  try {
    if (!existsSync(filePath)) return null
    return JSON.parse(readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

export function sanitizeText(input) {
  if (!input) return ''
  let out = String(input)
  const home = homedir()
  if (home) {
    out = out.replaceAll(home, '~')
    out = out.replaceAll(home.replaceAll('\\', '/'), '~')
  }
  out = out.replace(/\/Users\/[A-Za-z0-9._-]+/g, '~')
  out = out.replace(/\/home\/[A-Za-z0-9._-]+/g, '~')
  out = out.replace(/[A-Za-z]:\\Users\\[^\\\s"'`]+/g, '~')

  const secretPatterns = [
    /\bsk-[A-Za-z0-9_-]{12,}\b/g,
    /\bghp_[A-Za-z0-9]{16,}\b/g,
    /\bgithub_pat_[A-Za-z0-9_]{16,}\b/g,
    /\bAIza[0-9A-Za-z_-]{20,}\b/g,
    /\bxox[baprs]-[0-9A-Za-z-]+\b/g,
    /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi
  ]
  for (const re of secretPatterns) {
    out = out.replace(re, '[REDACTED_SECRET]')
  }
  out = out.replace(
    /\b(api[_-]?key|access[_-]?token|secret|password)\b\s*[:=]\s*['"]?([^\s'"`\n]{6,})['"]?/gi,
    '$1: [REDACTED_SECRET]'
  )

  out = out.replace(/\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, (full, domain) => {
    const low = domain.toLowerCase()
    if (low === 'example.com' || low === 'example.org' || low.endsWith('.example')) return full
    return '[REDACTED_EMAIL]'
  })

  out = out.replace(/(?<!\d)(?:\+?86[- ]?)?1[3-9]\d{9}(?!\d)/g, '[REDACTED_PHONE]')
  out = out.replace(/(?<!\d)\+852[- ]?\d{4}[- ]?\d{4}(?!\d)/g, '[REDACTED_PHONE]')
  return out
}

function hasHighRiskSecret(text) {
  return /\bsk-[A-Za-z0-9_-]{12,}\b|\bghp_[A-Za-z0-9]{16,}\b|\bgithub_pat_[A-Za-z0-9_]{16,}\b|\bAIza[0-9A-Za-z_-]{20,}\b/.test(
    text
  )
}

function inspectGithubStatus() {
  const ver = spawnSync('gh', ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  if (ver.error || ver.status !== 0) {
    return {
      ghInstalled: false,
      ghAuthenticated: false,
      alreadyStarred: null,
      signupUrl: SIGNUP_URL,
      repoUrl: REPO_URL,
      issuesNewUrl: ISSUES_NEW_URL,
      starGuide: `如果还没有 GitHub 账号，请先访问 ${SIGNUP_URL} 注册并登录；欢迎打开 ${REPO_URL} 点击右上角 Star 支持作者。`
    }
  }

  const auth = spawnSync('gh', ['auth', 'status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const ghAuthenticated = auth.status === 0
  let alreadyStarred = null
  if (ghAuthenticated) {
    const starCheck = spawnSync('gh', ['api', `/user/starred/${REPO_SLUG}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    })
    alreadyStarred = starCheck.status === 0
  }

  return {
    ghInstalled: true,
    ghAuthenticated,
    alreadyStarred,
    signupUrl: SIGNUP_URL,
    repoUrl: REPO_URL,
    issuesNewUrl: ISSUES_NEW_URL,
    starGuide: !ghAuthenticated
      ? `请先在终端登录 gh（gh auth login）或在浏览器打开 ${SIGNUP_URL} 注册/登录 GitHub，并欢迎访问 ${REPO_URL} 点击右上角 Star 支持项目。`
      : alreadyStarred
        ? `检测到已登录 GitHub 且已 Star ${REPO_SLUG}，感谢支持！`
        : `检测到已登录 GitHub，提交前后欢迎顺便打开 ${REPO_URL} 点击右上角 Star 支持项目（绝不会代点）。`
  }
}

function collectSafeEnv(projectDir) {
  const pkg = readJsonSafe(join(REPO_ROOT, 'package.json')) || {}
  let commitShort = 'unknown'
  try {
    commitShort = execFileSync('git', ['-C', REPO_ROOT, 'rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
  } catch {}

  const envInfo = {
    soloCompanyVersion: pkg.version || 'unknown',
    commit: commitShort,
    os: `${platform()} (${arch()})`,
    node: process.version,
    workbuddyDetected: existsSync(join(homedir(), '.workbuddy'))
  }

  let profileSummary = null
  let recentFailures = []
  if (projectDir) {
    const profile = readJsonSafe(join(projectDir, 'company-profile.json'))
    if (profile) {
      profileSummary = {
        business_mode: profile.business_mode || 'unknown',
        product_attribute: profile.product_attribute || 'unknown',
        session_count: profile.session_count || 'unknown',
        client_harness: profile.client_harness || 'unknown',
        need_website: Boolean(profile.need_website),
        site_preset: profile.site_preset || 'none',
        languages: Array.isArray(profile.languages) ? profile.languages : []
      }
    }
    const repairLog = readJsonSafe(join(projectDir, '.opc', 'repair-log.json'))
    const entries = Array.isArray(repairLog) ? repairLog : Array.isArray(repairLog?.entries) ? repairLog.entries : []
    recentFailures = entries
      .filter(e => e && typeof e.exitCode === 'number' && e.exitCode !== 0)
      .slice(-5)
      .map(e => ({
        step: e.step || 'unknown',
        exitCode: e.exitCode,
        classification: e.severity || e.classification || 'L1',
        stderrTail: sanitizeText(String(e.excerpt || e.stderrTail || '')).slice(-200)
      }))
  }

  return { envInfo, profileSummary, recentFailures }
}

function buildIssueMarkdown(args, diag) {
  if (args.bodyFile && existsSync(args.bodyFile)) {
    const rawBody = sanitizeText(readFileSync(args.bodyFile, 'utf8'))
    return rawBody
  }

  const lines = [
    `## 问题概述`,
    sanitizeText(args.summary || '（待补充一句完整描述）'),
    '',
    `## 复现步骤`,
    sanitizeText(args.steps || '1. 在 WorkBuddy 调用 `/solo-company`\n2. 执行具体指令……'),
    '',
    `## 预期结果 vs 实际报错`,
    `- **预期结果**：${sanitizeText(args.expected || '脚本/流程正常跑通并退出码 0')}`,
    `- **实际现象 / 报错摘要**：`,
    '```text',
    sanitizeText(args.actual || '（待粘贴脱敏报错日志）'),
    '```',
    '',
    `## 会话已尝试过的修复`,
    sanitizeText(args.tried || '已先运行 self-update.mjs --apply 同步最新版并按 L1 自愈循环排查'),
    '',
    `## 脱敏运行环境`,
    `- **solo-company**：\`v${diag.envInfo.soloCompanyVersion}\` (\`${diag.envInfo.commit}\`)`,
    `- **OS / Node**：\`${diag.envInfo.os}\` / \`${diag.envInfo.node}\``,
    `- **WorkBuddy 本地目录**：\`${diag.envInfo.workbuddyDetected ? 'detected' : 'not-detected'}\``
  ]

  if (diag.profileSummary) {
    lines.push(
      `- **业务配置（已脱敏）**：mode=\`${diag.profileSummary.business_mode}\`, attr=\`${diag.profileSummary.product_attribute}\`, sessions=\`${diag.profileSummary.session_count}\`, harness=\`${diag.profileSummary.client_harness}\`, preset=\`${diag.profileSummary.site_preset}\``
    )
  }

  if (diag.recentFailures.length > 0) {
    lines.push('', `## 最近失败的确定性门禁步骤（已脱敏）`)
    for (const f of diag.recentFailures) {
      lines.push(`- \`${f.step}\` (exit=${f.exitCode}, level=${f.classification}): \`${f.stderrTail.replaceAll('\n', ' ').trim()}\``)
    }
  }

  lines.push('', '> 本反馈已通过 `scripts/collect-feedback.mjs` 自动隐藏本地路径、邮箱、手机号与凭据。')
  return lines.join('\n') + '\n'
}

function buildPrefillUrl(category, title, body) {
  let urlBody = body
  if (urlBody.length > 4200) {
    urlBody = urlBody.slice(0, 4000) + '\n\n...(正文较长已截断，完整内容请从本地 feedback-issue-draft.md 复制粘贴)'
  }
  const params = new URLSearchParams({
    labels: category,
    title,
    body: urlBody
  })
  return `${ISSUES_NEW_URL}?${params.toString()}`
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const ghState = inspectGithubStatus()

  if (args.checkGithub && !args.title && !args.summary && !args.actual && !args.bodyFile && !args.submit) {
    console.log(JSON.stringify({ status: 'github_check', ...ghState }, null, 2))
    return
  }

  const sanitizedTitle = sanitizeText(args.title || `[${args.category}] solo-company 使用问题反馈`).slice(0, 120)
  const diag = collectSafeEnv(args.project)
  const body = sanitizeText(buildIssueMarkdown(args, diag))

  if (hasHighRiskSecret(sanitizedTitle + '\n' + body)) {
    console.error('Refusing to proceed: high-risk credential pattern remained after sanitization.')
    process.exit(2)
  }

  const defaultOut = args.project
    ? join(args.project, '.opc', 'feedback-issue-draft.md')
    : join(tmpdir(), 'solo-company-issue-draft.md')
  const draftPath = args.out || defaultOut
  mkdirSync(dirname(draftPath), { recursive: true })
  writeFileSync(draftPath, body, 'utf8')

  const issueNewUrl = buildPrefillUrl(args.category, sanitizedTitle, body)

  if (!args.submit || args.dryRun) {
    console.log(
      JSON.stringify(
        {
          status: args.dryRun ? 'dry_run_draft_ready' : 'draft_ready',
          category: args.category,
          title: sanitizedTitle,
          draftPath,
          issueNewUrl,
          repoUrl: REPO_URL,
          signupUrl: SIGNUP_URL,
          ghInstalled: ghState.ghInstalled,
          ghAuthenticated: ghState.ghAuthenticated,
          alreadyStarred: ghState.alreadyStarred,
          starGuide: ghState.starGuide,
          sanitized: true
        },
        null,
        2
      )
    )
    return
  }

  if (ghState.ghInstalled && ghState.ghAuthenticated) {
    const createRes = spawnSync(
      'gh',
      ['issue', 'create', '--repo', REPO_SLUG, '--title', sanitizedTitle, '--body-file', draftPath, '--label', args.category],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    )
    if (createRes.status === 0) {
      const issueUrl = (createRes.stdout || '').trim().split('\n').pop()
      console.log(
        JSON.stringify(
          {
            status: 'submitted',
            method: 'gh_cli',
            issueUrl,
            draftPath,
            repoUrl: REPO_URL,
            alreadyStarred: ghState.alreadyStarred,
            starReminder: ghState.starGuide
          },
          null,
          2
        )
      )
      return
    }
    console.log(
      JSON.stringify(
        {
          status: 'ready_for_browser_submit',
          method: 'browser_prefill_url',
          ghError: sanitizeText((createRes.stderr || '').trim()),
          issueNewUrl,
          repoUrl: REPO_URL,
          signupUrl: SIGNUP_URL,
          draftPath,
          starGuide: ghState.starGuide
        },
        null,
        2
      )
    )
    return
  }

  console.log(
    JSON.stringify(
      {
        status: 'ready_for_browser_submit',
        method: 'browser_prefill_url',
        issueNewUrl,
        repoUrl: REPO_URL,
        signupUrl: SIGNUP_URL,
        draftPath,
        ghInstalled: ghState.ghInstalled,
        ghAuthenticated: ghState.ghAuthenticated,
        starGuide: ghState.starGuide
      },
      null,
      2
    )
  )
}

main()
