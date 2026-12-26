#!/usr/bin/env node
// Initialize or inspect an isolated persistent Chrome profile for the one-person company.
// Usage: node scripts/browser-init.mjs --project <dir> [--port 9222] [--check-only]
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'

function parseArgs(argv) {
  const args = { port: 9222, checkOnly: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') args.project = argv[++i]
    else if (argv[i] === '--port') args.port = Number(argv[++i]) || 9222
    else if (argv[i] === '--check-only') args.checkOnly = true
  }
  return args
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser'
  ].filter(Boolean)
  return candidates.find(p => existsSync(p)) || null
}

async function probeCdp(port) {
  try {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 1500)
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: ctrl.signal })
    clearTimeout(t)
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.project) {
    console.error('Usage: node scripts/browser-init.mjs --project <dir> [--port 9222] [--check-only]')
    process.exit(2)
  }

  const projectDir = resolve(args.project)
  const profileDir = join(projectDir, '.browser', 'company-profile')
  if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true })

  // Guard: ensure .browser/ is gitignored
  const gitignorePath = join(projectDir, '.gitignore')
  const currentIgnore = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf8') : ''
  if (!currentIgnore.includes('.browser/')) {
    appendFileSync(gitignorePath, (currentIgnore.endsWith('\n') || !currentIgnore ? '' : '\n') + '.browser/\n', 'utf8')
  }

  const existing = await probeCdp(args.port)
  if (existing) {
    console.log(JSON.stringify({ status: 'running', port: args.port, profileDir, browser: existing.Browser }, null, 2))
    return
  }

  const chromePath = findChrome()
  if (args.checkOnly) {
    console.log(JSON.stringify({ status: 'not_running', port: args.port, profileDir, chromePath }, null, 2))
    return
  }

  if (!chromePath) {
    console.error('Chrome/Chromium binary not found. Set CHROME_PATH or use WorkBuddy built-in browser / ego isolated workspace.')
    process.exit(1)
  }

  const child = spawn(
    chromePath,
    [
      `--remote-debugging-port=${args.port}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-allow-origins=*',
      'about:blank'
    ],
    { detached: true, stdio: 'ignore' }
  )
  child.unref()

  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 400))
    const info = await probeCdp(args.port)
    if (info) {
      console.log(JSON.stringify({ status: 'started', port: args.port, profileDir, browser: info.Browser }, null, 2))
      return
    }
  }

  console.error(`Launched Chrome but CDP port ${args.port} did not respond in time. Try another port with --port 9223.`)
  process.exit(1)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
