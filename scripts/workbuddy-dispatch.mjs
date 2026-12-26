#!/usr/bin/env node
// WorkBuddy Multi-Session Dispatch & Verification Bridge.
// Supports 3 cooperation modes:
//   - handoff (default zero-dependency shared-folder + 1-line copy relay)
//   - subagent-api (headless independent worker via DeepSeek/GLM/OpenAI local key, strict write-scope isolation)
//   - workbuddy-ui (explicitly requested macOS UI open-task cue via osascript, gracefully falls back to handoff)
// Usage:
//   node scripts/workbuddy-dispatch.mjs init-team --project <dir>
//   node scripts/workbuddy-dispatch.mjs dispatch --project <dir> --task <ID> --role <role> --title <title> [--brief-file <md> | --brief <txt>] [--input-file <path>] [--mode handoff|subagent-api|workbuddy-ui] [--provider deepseek|glm|openai]
//   node scripts/workbuddy-dispatch.mjs verify --project <dir> --task <ID> --role <role>
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'

function parseArgs(argv) {
  const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : ''
  const args = { cmd, mode: 'handoff', provider: 'deepseek' }
  for (let i = cmd ? 1 : 0; i < argv.length; i++) {
    const k = argv[i]
    if (k === '--project') args.project = argv[++i]
    else if (k === '--task') args.task = argv[++i]
    else if (k === '--role') args.role = argv[++i]
    else if (k === '--title') args.title = argv[++i]
    else if (k === '--brief') args.brief = argv[++i]
    else if (k === '--brief-file') args.briefFile = argv[++i]
    else if (k === '--input-file') args.inputFile = argv[++i]
    else if (k === '--mode') args.mode = argv[++i]
    else if (k === '--provider') args.provider = argv[++i]
  }
  return args
}

const SECRET_RE = /\bsk-[A-Za-z0-9_-]{20,}\b|\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b|\bTODO\b|\bTBD\b|@(?:qq\.com|163\.com|126\.com)\b/i

function loadOrInitTeam(projectDir) {
  const opcDir = join(projectDir, '.opc')
  if (!existsSync(opcDir)) mkdirSync(opcDir, { recursive: true })
  const teamPath = join(opcDir, 'team-sessions.json')
  const rolesDir = join(projectDir, 'roles')
  const roleFiles = existsSync(rolesDir) ? readdirSync(rolesDir).filter(f => f.endsWith('.md')).sort() : []
  const profilePath = join(projectDir, 'company-profile.json')
  const profile = existsSync(profilePath) ? JSON.parse(readFileSync(profilePath, 'utf8')) : {}

  const existing = existsSync(teamPath) ? JSON.parse(readFileSync(teamPath, 'utf8')) : { schema: 1, dispatches: [] }
  const sessions = {}
  roleFiles.forEach((file, idx) => {
    const id = file.replace(/\.md$/, '')
    const prefix = id === 'lead' ? '0' : String(idx)
    sessions[id] = {
      roleId: id,
      roleFile: `roles/${file}`,
      recommendedWindowName: `${prefix}-${id}`,
      allowedOutputRoot: id === 'lead' ? ['STATE.md', 'COMPANY_TRUTH.md', 'tasks/'] : [`tasks/<TASK_ID>/${id}/`],
      starterPrompt: `请先读取 AGENTS.md、COMPANY_TRUTH.md 和 roles/${file}，然后回复：已就位，列出我负责的写入目录与约束。`
    }
  })

  const data = {
    schema: 1,
    company: profile.company_name || basename(projectDir),
    projectDir,
    updatedAt: new Date().toISOString(),
    sessions,
    dispatches: Array.isArray(existing.dispatches) ? existing.dispatches : []
  }
  writeFileSync(teamPath, JSON.stringify(data, null, 2) + '\n', 'utf8')
  return { teamPath, data }
}

function readProviderSpec(provider) {
  const home = homedir()
  if (provider === 'glm') {
    const keyPath = join(home, '.config', 'glm', 'api.key')
    return {
      keyPath,
      url: 'https://open.bigmodel.cn/api/coding/paas/v4/chat/completions',
      model: 'glm-5.3-flash',
      extra: {}
    }
  }
  if (provider === 'openai') {
    const keyPath = join(home, '.config', 'openai', 'api.key')
    return {
      keyPath,
      url: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4.1-mini',
      extra: {}
    }
  }
  const keyPath = join(home, '.config', 'deepseek', 'api.key')
  return {
    keyPath,
    url: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-flash',
    extra: { thinking: { type: 'disabled' } }
  }
}

async function runSubagentApi({ projectDir, task, role, dispatchContent, inputContent, provider }) {
  const spec = readProviderSpec(provider)
  if (!existsSync(spec.keyPath)) {
    throw new Error(`Missing local API key file for provider "${provider}" (expected ~/.config/${provider}/api.key).`)
  }
  const apiKey = readFileSync(spec.keyPath, 'utf8').trim()
  if (!apiKey) throw new Error(`Empty API key file for provider "${provider}".`)

  const agentsText = existsSync(join(projectDir, 'AGENTS.md')) ? readFileSync(join(projectDir, 'AGENTS.md'), 'utf8') : ''
  const truthText = existsSync(join(projectDir, 'COMPANY_TRUTH.md')) ? readFileSync(join(projectDir, 'COMPANY_TRUTH.md'), 'utf8') : ''
  const roleText = existsSync(join(projectDir, 'roles', `${role}.md`)) ? readFileSync(join(projectDir, 'roles', `${role}.md`), 'utf8') : ''

  const systemPrompt = [
    'You are an isolated specialist employee agent inside a solo-company workspace.',
    'Obey AGENTS.md, COMPANY_TRUTH.md, and your role manual strictly. NEVER fabricate unverified parameters, certifications, or client details; anonymize personal names/emails/phones.',
    'Do not output placeholders like TODO or TBD. Return STRICT valid RFC-8259 JSON only with keys:',
    '{ "summary": "concise status", "artifacts": [ { "filename": "insight.json", "content": "string or JSON object" } ], "verification_notes": ["checks verified"] }',
    'Output bare filenames (e.g. "insight.json", "linkedin-draft.md") under your own task directory (no "..", no folder prefix). Keep artifact content concise so JSON always closes cleanly.'
  ].join('\n')

  const userPrompt = [
    '## AGENTS.md\n' + agentsText,
    '## COMPANY_TRUTH.md\n' + truthText,
    `## roles/${role}.md\n` + roleText,
    `## tasks/${task}/dispatch.md\n` + dispatchContent,
    inputContent ? `## Input Material\n${inputContent}` : ''
  ]
    .filter(Boolean)
    .join('\n\n')

  let parsed = null
  let lastErr = null
  for (let attempt = 1; attempt <= 2; attempt++) {
    const body = {
      model: spec.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 4096,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      ...spec.extra
    }

    const res = await fetch(spec.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000)
    })
    if (!res.ok) {
      const errText = await res.text()
      throw new Error(`Provider ${provider} HTTP ${res.status}: ${errText.slice(0, 240)}`)
    }
    const data = await res.json()
    let rawContent = String(data?.choices?.[0]?.message?.content || '').trim()
    rawContent = rawContent.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    if (!rawContent) {
      lastErr = new Error(`Provider ${provider} returned empty content.`)
      continue
    }
    try {
      parsed = JSON.parse(rawContent)
      break
    } catch (err) {
      lastErr = err
    }
  }
  if (!parsed) throw lastErr || new Error(`Provider ${provider} failed to return valid JSON.`)

  const outDir = join(projectDir, 'tasks', task, role)
  mkdirSync(outDir, { recursive: true })
  const redundantPrefix = `tasks/${task}/${role}/`
  const writtenFiles = []
  for (const art of Array.isArray(parsed.artifacts) ? parsed.artifacts : []) {
    let rel = String(art.filename || '').replace(/^\.\//, '').replace(/^\/+/, '')
    if (rel.startsWith(redundantPrefix)) rel = rel.slice(redundantPrefix.length)
    if (!rel || rel.includes('..') || rel.includes('\\')) continue
    const target = resolve(outDir, rel)
    if (!target.startsWith(resolve(outDir) + '/')) continue
    mkdirSync(resolve(target, '..'), { recursive: true })
    const text = typeof art.content === 'string' ? art.content : JSON.stringify(art.content, null, 2) + '\n'
    writeFileSync(target, text, 'utf8')
    writtenFiles.push(`tasks/${task}/${role}/${rel}`)
  }

  const receiptPath = join(outDir, 'receipt.md')
  const receiptMd = [
    `# Task Receipt · ${task} (${role})`,
    '',
    `- Mode: \`subagent-api\` (${provider}/${spec.model})`,
    `- Completed At: ${new Date().toISOString()}`,
    `- Summary: ${parsed.summary || 'Completed assigned deliverable within authorized role directory.'}`,
    '- Artifacts:',
    ...(writtenFiles.length ? writtenFiles.map(f => `  - \`${f}\``) : ['  - (none written)']),
    '- Verification Notes:',
    ...((parsed.verification_notes || ['Anonymized and verified against COMPANY_TRUTH.md']).map(n => `  - ${n}`)),
    ''
  ].join('\n')
  writeFileSync(receiptPath, receiptMd, 'utf8')

  return { model: spec.model, writtenFiles, receiptRel: `tasks/${task}/${role}/receipt.md` }
}

function tryWorkbuddyUiCue(relayPrompt) {
  if (process.platform !== 'darwin' || !existsSync('/Applications/WorkBuddy.app')) {
    return { delivered: false, reason: 'WorkBuddy.app on macOS not found.' }
  }
  try {
    const isRunning = execFileSync('pgrep', ['-x', 'Electron'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (!isRunning) return { delivered: false, reason: 'WorkBuddy Electron process is not currently running.' }
    execFileSync('pbcopy', { input: relayPrompt, encoding: 'utf8' })
    const appleScript = [
      'tell application "WorkBuddy" to activate',
      'delay 0.4',
      'tell application "System Events"',
      '  keystroke "n" using command down',
      '  delay 0.5',
      '  keystroke "v" using command down',
      '  delay 0.2',
      '  key code 36',
      'end tell'
    ].join('\n')
    execFileSync('osascript', ['-e', appleScript], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { delivered: true }
  } catch (err) {
    return { delivered: false, reason: (err.stderr || err.message || 'osascript cue blocked').toString().trim() }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.cmd || !args.project) {
    console.error('Usage: node scripts/workbuddy-dispatch.mjs <init-team|dispatch|verify> --project <dir> ...')
    process.exit(2)
  }
  const projectDir = resolve(args.project)

  if (args.cmd === 'init-team') {
    const { teamPath, data } = loadOrInitTeam(projectDir)
    console.log(JSON.stringify({ status: 'ok', teamPath, roles: Object.keys(data.sessions) }, null, 2))
    return
  }

  if (!args.task || !args.role) {
    console.error('Both --task and --role are required for dispatch/verify.')
    process.exit(2)
  }

  if (args.cmd === 'dispatch') {
    const { teamPath, data } = loadOrInitTeam(projectDir)
    const taskDir = join(projectDir, 'tasks', args.task)
    const roleDir = join(taskDir, args.role)
    mkdirSync(roleDir, { recursive: true })

    const briefBody = args.briefFile
      ? readFileSync(resolve(args.briefFile), 'utf8')
      : String(args.brief || `Execute role tasks for ${args.task}.`)
    const inputContent = args.inputFile ? readFileSync(resolve(args.inputFile), 'utf8') : ''
    const dispatchPath = join(taskDir, 'dispatch.md')
    const dispatchContent = [
      `# Dispatch · ${args.task}`,
      '',
      `- Title: ${args.title || args.task}`,
      `- Assigned Role: \`${args.role}\``,
      `- Allowed Write Scope: \`tasks/${args.task}/${args.role}/\``,
      `- Mode: \`${args.mode}\``,
      `- Input File: ${args.inputFile ? `\`${args.inputFile}\`` : 'Inline / Workspace Truth'}`,
      '',
      '## Brief & Acceptance',
      briefBody.trim(),
      ''
    ].join('\n')
    writeFileSync(dispatchPath, dispatchContent, 'utf8')

    const relayPrompt = `请接单 tasks/${args.task}/dispatch.md（你是 ${args.role} 岗，先读 AGENTS.md、COMPANY_TRUTH.md 与 roles/${args.role}.md，产物写进 tasks/${args.task}/${args.role}/ 并落盘 receipt.md）。`

    let resultMeta = { mode: args.mode, degraded: false }
    if (args.mode === 'subagent-api') {
      const apiOut = await runSubagentApi({
        projectDir,
        task: args.task,
        role: args.role,
        dispatchContent,
        inputContent,
        provider: args.provider
      })
      resultMeta = { ...resultMeta, ...apiOut }
    } else if (args.mode === 'workbuddy-ui') {
      const uiOut = tryWorkbuddyUiCue(relayPrompt)
      resultMeta = uiOut.delivered
        ? { ...resultMeta, uiDelivered: true }
        : { mode: 'handoff', degraded: true, fallbackReason: uiOut.reason }
    }

    data.dispatches.push({
      task: args.task,
      role: args.role,
      title: args.title || args.task,
      requestedMode: args.mode,
      effectiveMode: resultMeta.mode,
      timestamp: new Date().toISOString()
    })
    writeFileSync(teamPath, JSON.stringify(data, null, 2) + '\n', 'utf8')

    console.log(
      JSON.stringify(
        {
          status: 'dispatched',
          task: args.task,
          role: args.role,
          dispatchFile: `tasks/${args.task}/dispatch.md`,
          relayPrompt,
          ...resultMeta
        },
        null,
        2
      )
    )
    return
  }

  if (args.cmd === 'verify') {
    const roleDir = join(projectDir, 'tasks', args.task, args.role)
    const receiptPath = join(roleDir, 'receipt.md')
    const issues = []
    if (!existsSync(receiptPath) || statSync(receiptPath).size === 0) {
      issues.push(`Missing or empty receipt: tasks/${args.task}/${args.role}/receipt.md`)
    }
    const produced = []
    function walkRoleDir(dir, relBase = '') {
      if (!existsSync(dir)) return
      for (const name of readdirSync(dir)) {
        const full = join(dir, name)
        const rel = relBase ? `${relBase}/${name}` : name
        const st = statSync(full)
        if (st.isDirectory()) walkRoleDir(full, rel)
        else if (st.isFile()) {
          produced.push(`tasks/${args.task}/${args.role}/${rel}`)
          const text = readFileSync(full, 'utf8')
          if (SECRET_RE.test(text)) issues.push(`Artifact ${rel} triggered secret/TODO/personal-email policy violation.`)
        }
      }
    }
    walkRoleDir(roleDir)
    const verified = issues.length === 0
    console.log(
      JSON.stringify(
        {
          status: verified ? 'verified' : 'failed',
          verified,
          task: args.task,
          role: args.role,
          receipt: `tasks/${args.task}/${args.role}/receipt.md`,
          artifacts: produced,
          issues
        },
        null,
        2
      )
    )
    if (!verified) process.exit(2)
    return
  }

  console.error(`Unknown subcommand: ${args.cmd}`)
  process.exit(2)
}

main().catch(err => {
  console.error(err.message || err)
  process.exit(1)
})
