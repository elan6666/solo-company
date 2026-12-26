#!/usr/bin/env node
// Code-enforced L1/L3 Self-Repair Execution Wrapper.
// Executes a command cleanly, records outcomes in <project>/.opc/repair-log.json,
// classifies failures into L1 (must self-repair) vs L3 (human boundary), and prevents buck-passing.
// Usage: node scripts/repair-runner.mjs --project <dir> --step <name> [--max-attempts 4] -- <cmd> [args...]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'

function parseArgs(argv) {
  const sep = argv.indexOf('--')
  const head = sep >= 0 ? argv.slice(0, sep) : argv
  const cmdArgs = sep >= 0 ? argv.slice(sep + 1) : []
  const args = { maxAttempts: 4, step: 'unnamed-step' }
  for (let i = 0; i < head.length; i++) {
    if (head[i] === '--project') args.project = head[++i]
    else if (head[i] === '--step') args.step = head[++i]
    else if (head[i] === '--max-attempts') args.maxAttempts = Number(head[++i]) || 4
  }
  return { args, cmdArgs }
}

const L3_RE = /CAPTCHA|Turnstile|401 Unauthorized|2FA|扫码|payment required|insufficient_quota|missing.*api\.key/i

function diagnoseL1(output) {
  if (/EADDRINUSE/i.test(output)) return '端口被占用：换一个空闲端口（如 42760 / 9223）或复用已运行的预览进程。'
  if (/check-build\.mjs|BUILD CHECK FAILED/i.test(output)) return '静态门禁未通过：回到 site/site.config.mjs 修复脏词/示例域名/断链/中英混杂后重跑 build + check-build。'
  if (/Horizontal overflow|Clipped element|PLAYWRIGHT QA FAILED/i.test(output)) return '视觉 QA 溢出或裁切：缩短对应超长词/shortNameZh 或检查图片容器宽度后重建再测。'
  if (/SyntaxError|Unexpected token/i.test(output)) return '配置文件或脚本语法错：检查刚改动的 JSON/MJS 括号与引号（优先使用确定性脚本而非手拼 JSON）。'
  if (/ENOENT|Cannot find module/i.test(output)) return '路径或依赖缺失：核对当前工作目录、文件名大小写或重新从模板同步缺失文件。'
  if (/ETIMEDOUT|Timeout|networkidle/i.test(output)) return '页面加载或网络超时：若为 SPA 页面先等待并截图核实，若是外网请求则检查连通性后重试。'
  return '常规 L1 技术错误：读取完整 stderr，提出与上一轮不同的最小修复假设，修改后重跑本包装命令。'
}

function loadLog(logPath) {
  if (!existsSync(logPath)) return { schema: 1, entries: [] }
  try {
    const parsed = JSON.parse(readFileSync(logPath, 'utf8'))
    if (Array.isArray(parsed)) return { schema: 1, entries: parsed }
    if (parsed && Array.isArray(parsed.entries)) return parsed
  } catch {}
  return { schema: 1, entries: [] }
}

function main() {
  const { args, cmdArgs } = parseArgs(process.argv.slice(2))
  if (!args.project || !cmdArgs.length) {
    console.error('Usage: node scripts/repair-runner.mjs --project <dir> --step <name> [--max-attempts 4] -- <cmd> [args...]')
    process.exit(2)
  }

  const projectDir = resolve(args.project)
  const opcDir = join(projectDir, '.opc')
  if (!existsSync(opcDir)) mkdirSync(opcDir, { recursive: true })
  const logPath = join(opcDir, 'repair-log.json')

  const [cmd, ...rest] = cmdArgs
  const res = spawnSync(cmd, rest, { encoding: 'utf8', shell: false })
  const stdout = String(res.stdout || '').trim()
  const stderr = String(res.stderr || '').trim()
  const combined = `${stdout}\n${stderr}`.trim()
  const exitCode = typeof res.status === 'number' ? res.status : 1

  const log = loadLog(logPath)
  let priorFails = 0
  for (let i = log.entries.length - 1; i >= 0; i--) {
    const e = log.entries[i]
    if (e.step !== args.step) continue
    if (e.status === 'resolved' || e.exitCode === 0) break
    priorFails++
  }

  const attempt = exitCode === 0 ? priorFails + 1 : priorFails + 1
  const severity = exitCode === 0 ? 'OK' : L3_RE.test(combined) ? 'L3' : 'L1'
  const hint = exitCode === 0 ? 'Step succeeded.' : severity === 'L3' ? '命中 L3 人工边界（登录/验证码/付款/密钥），请生成《精确人工接力卡》暂停等待老板操作。' : diagnoseL1(combined)

  let directive = 'PASSED'
  if (exitCode !== 0) {
    if (severity === 'L3') directive = 'PAUSE_FOR_HUMAN_L3'
    else if (attempt < args.maxAttempts) directive = 'MUST_SELF_REPAIR_DO_NOT_ESCALATE'
    else directive = 'ESCALATE_WITH_DIAGNOSTIC_BUNDLE'
  }

  const entry = {
    timestamp: new Date().toISOString(),
    step: args.step,
    command: [cmd, ...rest].join(' '),
    attempt,
    exitCode,
    status: exitCode === 0 ? 'resolved' : 'failed',
    severity,
    directive,
    hint,
    excerpt: combined.slice(-800)
  }
  log.entries.push(entry)
  writeFileSync(logPath, JSON.stringify(log, null, 2) + '\n', 'utf8')

  if (stdout) console.log(stdout)
  if (stderr) console.error(stderr)
  console.error(
    `[repair-runner] ${JSON.stringify({
      step: args.step,
      attempt,
      maxAttempts: args.maxAttempts,
      exitCode,
      severity,
      directive,
      hint,
      repairLog: logPath
    })}`
  )
  process.exit(exitCode)
}

main()
