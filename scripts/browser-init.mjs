#!/usr/bin/env node
// Initialize or inspect an isolated persistent Chrome profile with a single-owner concurrency lock.
// Usage: node scripts/browser-init.mjs --project <dir> [--port 9222] [--check-only] [--acquire --owner <role> [--task <id>]] [--release --owner <role>] [--lock-status]
import { appendFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

function parseArgs(argv) {
  const args = { port: 9222, checkOnly: false, acquire: false, release: false, lockStatus: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') args.project = argv[++i]
    else if (argv[i] === '--port') args.port = Number(argv[++i]) || 9222
    else if (argv[i] === '--check-only') args.checkOnly = true
    else if (argv[i] === '--acquire') args.acquire = true
    else if (argv[i] === '--release') args.release = true
    else if (argv[i] === '--lock-status') args.lockStatus = true
    else if (argv[i] === '--owner') args.owner = argv[++i]
    else if (argv[i] === '--task') args.task = argv[++i]
  }
  return args
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number') return false
  try { process.kill(pid, 0); return true } catch { return false }
}

function readLock(lockPath) {
  if (!existsSync(lockPath)) return null
  try {
    const lock = JSON.parse(readFileSync(lockPath, 'utf8'))
    const ageMs = Date.now() - new Date(lock.acquiredAt || 0).getTime()
    if (ageMs > 30 * 60 * 1000 || (lock.pid && !isPidAlive(lock.pid))) {
      try { unlinkSync(lockPath) } catch {}
      return null
    }
    return lock
  } catch {
    return null
  }
}

function findChrome() {
  const candidates = [process.env.CHROME_PATH]
  if (process.platform === 'win32') {
    const pf = process.env.PROGRAMFILES || 'C:\\Program Files'
    const pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)'
    const localApp = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
    candidates.push(
      join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(localApp, 'Microsoft', 'Edge', 'Application', 'msedge.exe')
    )
  } else {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    )
  }
  return candidates.filter(Boolean).find(p => existsSync(p)) || null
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
  const browserRoot = join(projectDir, '.browser')
  const profileDir = join(browserRoot, 'company-profile')
  const lockPath = join(browserRoot, 'browser.lock.json')
  if (!existsSync(profileDir)) mkdirSync(profileDir, { recursive: true })

  // Guard: ensure .browser/ is gitignored
  const gitignorePath = join(projectDir, '.gitignore')
  const currentIgnore = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf8') : ''
  if (!currentIgnore.includes('.browser/')) {
    appendFileSync(gitignorePath, (currentIgnore.endsWith('\n') || !currentIgnore ? '' : '\n') + '.browser/\n', 'utf8')
  }

  if (args.lockStatus) {
    const lock = readLock(lockPath)
    console.log(JSON.stringify({ status: lock ? 'locked' : 'unlocked', lock }, null, 2))
    return
  }

  if (args.release) {
    const existingLock = readLock(lockPath)
    if (existingLock && args.owner && existingLock.owner !== args.owner) {
      console.log(JSON.stringify({ status: 'locked_by_other', lock: existingLock }, null, 2))
      process.exit(3)
    }
    if (existsSync(lockPath)) unlinkSync(lockPath)
    console.log(JSON.stringify({ status: 'released', owner: args.owner || 'any' }, null, 2))
    return
  }

  if (args.acquire) {
    if (!args.owner) {
      console.error('--acquire requires --owner <role>')
      process.exit(2)
    }
    const existingLock = readLock(lockPath)
    if (existingLock && existingLock.owner !== args.owner) {
      console.log(JSON.stringify({ status: 'locked_by_other', requestedOwner: args.owner, lock: existingLock }, null, 2))
      process.exit(3)
    }
    const nextLock = {
      owner: args.owner,
      task: args.task || null,
      pid: process.ppid || process.pid,
      acquiredAt: new Date().toISOString()
    }
    writeFileSync(lockPath, JSON.stringify(nextLock, null, 2) + '\n', 'utf8')
    console.log(JSON.stringify({ status: 'acquired', lock: nextLock }, null, 2))
    return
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
