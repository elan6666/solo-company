#!/usr/bin/env node
// Structured Ledger Logger with Deduplication & PII Guard for content-ledger.md and leads.md.
// Usage:
//   node scripts/ledger-log.mjs content --project <dir> --id <id> --title "<title>" --channel "<channel>" --status "<状态>" --evidence "<path-or-url>" [--date YYYY-MM-DD]
//   node scripts/ledger-log.mjs lead --project <dir> --company "<company>" --source "<source>" --need "<need>" [--contact "<public-email>"] [--status "<状态>"] [--next "<action>"] [--date YYYY-MM-DD]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

function parseArgs(argv) {
  const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : ''
  const args = { cmd, date: new Date().toISOString().slice(0, 10) }
  for (let i = cmd ? 1 : 0; i < argv.length; i++) {
    const k = argv[i]
    if (k.startsWith('--')) args[k.slice(2)] = argv[++i]
  }
  return args
}

const PHONE_RE = /(?:\+86|\+971|\+\d{1,3}[-\s])\d[\d-\s]{6,14}\d|(?<!\d)1[3-9]\d{9}(?!\d)/
const SECRET_RE = /\bsk-[A-Za-z0-9_-]{20,}\b|\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b/
const cell = v => String(v || '').replace(/\|/g, '/').replace(/\r?\n/g, ' ').trim()

function guardSafe(...vals) {
  for (const v of vals) {
    if (PHONE_RE.test(String(v || ''))) throw new Error('Ledger entry blocked: contains unredacted mobile/phone number.')
    if (SECRET_RE.test(String(v || ''))) throw new Error('Ledger entry blocked: contains plaintext API key/token.')
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.cmd || !args.project) {
    console.error('Usage: node scripts/ledger-log.mjs <content|lead> --project <dir> ...')
    process.exit(2)
  }

  const projectDir = resolve(args.project)
  const ledgersDir = join(projectDir, 'ledgers')
  if (!existsSync(ledgersDir)) mkdirSync(ledgersDir, { recursive: true })

  if (args.cmd === 'content') {
    if (!args.id || !args.title || !args.channel || !args.status || !args.evidence) {
      console.error('content subcommand requires --id --title --channel --status --evidence')
      process.exit(2)
    }
    guardSafe(args.id, args.title, args.channel, args.status, args.evidence)
    const file = join(ledgersDir, 'content-ledger.md')
    if (!existsSync(file)) {
      writeFileSync(file, '# 内容与发布防重台账（content-ledger.md）\n\n| 内容ID | 日期 | 主题 | 目标渠道 | 状态（本地/草稿/已发布） | 真实回读链接/截图路径 |\n| --- | --- | --- | --- | --- | --- |\n', 'utf8')
    }
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    const idKey = `| ${cell(args.id)} |`
    const row = `| ${cell(args.id)} | ${cell(args.date)} | ${cell(args.title)} | ${cell(args.channel)} | ${cell(args.status)} | ${cell(args.evidence)} |`
    const idx = lines.findIndex(l => l.startsWith(idKey))
    let action = 'appended'
    if (idx >= 0) {
      lines[idx] = row
      action = 'updated'
    } else {
      if (lines.length && lines[lines.length - 1] === '') lines.pop()
      lines.push(row)
    }
    writeFileSync(file, lines.join('\n') + '\n', 'utf8')
    console.log(JSON.stringify({ status: 'ok', ledger: 'ledgers/content-ledger.md', action, id: args.id }, null, 2))
    return
  }

  if (args.cmd === 'lead') {
    if (!args.company || !args.source || !args.need) {
      console.error('lead subcommand requires --company --source --need')
      process.exit(2)
    }
    guardSafe(args.company, args.source, args.need, args.contact, args.status, args.next)
    const file = join(ledgersDir, 'leads.md')
    if (!existsSync(file)) {
      writeFileSync(file, '# 客户线索与跟进台账（leads.md）\n\n| 日期 | 客户/公司 | 公开来源 | 需求痛点 | 联系方式（无则留空） | 当前状态 | 下次跟进 |\n| --- | --- | --- | --- | --- | --- | --- |\n', 'utf8')
    }
    const lines = readFileSync(file, 'utf8').split(/\r?\n/)
    const row = `| ${cell(args.date)} | ${cell(args.company)} | ${cell(args.source)} | ${cell(args.need)} | ${cell(args.contact || '')} | ${cell(args.status || '待跟进')} | ${cell(args.next || '待核实确认')} |`
    const dupIdx = lines.findIndex(l => l.includes(`| ${cell(args.company)} |`) && l.includes(`| ${cell(args.need)} |`))
    let action = 'appended'
    if (dupIdx >= 0) {
      lines[dupIdx] = row
      action = 'updated'
    } else {
      if (lines.length && lines[lines.length - 1] === '') lines.pop()
      lines.push(row)
    }
    writeFileSync(file, lines.join('\n') + '\n', 'utf8')
    console.log(JSON.stringify({ status: 'ok', ledger: 'ledgers/leads.md', action, company: args.company }, null, 2))
    return
  }

  console.error(`Unknown subcommand: ${args.cmd}`)
  process.exit(2)
}

main()
