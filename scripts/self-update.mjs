#!/usr/bin/env node
// Check or apply updates for solo-company from GitHub (cached check, offline-safe, dirty-tree-safe).
// Usage:
//   node scripts/self-update.mjs --check [--force] [--offline] [--ttl-hours 6] [--repo-dir <dir>] [--cache-file <path>]
//   node scripts/self-update.mjs --apply [--no-sync] [--branch main] [--repo-dir <dir>] [--cache-file <path>]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_REPO_URL = 'https://github.com/elan6666/solo-company'
const DEFAULT_GIT_REMOTE = 'https://github.com/elan6666/solo-company.git'
const DEFAULT_GITHUB_API_COMMIT = 'https://api.github.com/repos/elan6666/solo-company/commits/main'
const DEFAULT_BRANCH = 'main'

function parseArgs(argv) {
  const args = {
    mode: 'check',
    branch: DEFAULT_BRANCH,
    ttlHours: 6,
    force: false,
    offline: false,
    noSync: false,
    repoDir: resolve(fileURLToPath(new URL('..', import.meta.url))),
    cacheFile: null
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--check') args.mode = 'check'
    else if (a === '--apply') args.mode = 'apply'
    else if (a === '--force') args.force = true
    else if (a === '--offline') args.offline = true
    else if (a === '--no-sync') args.noSync = true
    else if (a === '--branch') args.branch = argv[++i] || DEFAULT_BRANCH
    else if (a === '--ttl-hours') args.ttlHours = Number(argv[++i]) || 6
    else if (a === '--repo-dir') args.repoDir = resolve(argv[++i])
    else if (a === '--cache-file') args.cacheFile = resolve(argv[++i])
  }
  return args
}

function resolveCacheFile(explicitPath) {
  if (explicitPath) return explicitPath
  const home = homedir()
  const wbSkills = join(home, '.workbuddy', 'skills')
  if (existsSync(wbSkills)) return join(wbSkills, '.solo-company-update-cache.json')
  const agSkills = join(home, '.agents', 'skills')
  if (existsSync(agSkills)) return join(agSkills, '.solo-company-update-cache.json')
  return join(tmpdir(), 'solo-company-update-cache.json')
}

function readJsonSafe(filePath) {
  try {
    if (!existsSync(filePath)) return null
    return JSON.parse(readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function writeCache(cacheFile, payload) {
  try {
    mkdirSync(dirname(cacheFile), { recursive: true })
    writeFileSync(cacheFile, JSON.stringify(payload, null, 2) + '\n', 'utf8')
  } catch {
    // Non-fatal: cache write errors must never block update checks
  }
}

function gitOut(repoDir, gitArgs, timeoutMs = 5000) {
  return execFileSync('git', ['-C', repoDir, ...gitArgs], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: timeoutMs
  }).trim()
}

function getLocalInfo(repoDir) {
  const pkg = readJsonSafe(join(repoDir, 'package.json')) || {}
  let isGitRepo = false
  let currentCommit = null
  let currentShort = null
  try {
    currentCommit = gitOut(repoDir, ['rev-parse', 'HEAD'], 3000)
    currentShort = currentCommit.slice(0, 7)
    isGitRepo = true
  } catch {}
  return {
    version: pkg.version || 'unknown',
    isGitRepo,
    currentCommit,
    currentShort
  }
}

async function fetchLatestRemoteCommit(repoDir, branch, isGitRepo) {
  if (isGitRepo) {
    try {
      const remoteRef = `refs/heads/${branch}`
      const out = gitOut(repoDir, ['ls-remote', '--heads', 'origin', branch], 4000)
      const firstLine = out.split('\n')[0] || ''
      const sha = firstLine.split(/\s+/)[0]
      if (sha && /^[0-9a-f]{40}$/i.test(sha)) {
        return { sha, source: `git_ls_remote:${remoteRef}` }
      }
    } catch {}
  }

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 4000)
    const apiUrl = branch === 'main'
      ? DEFAULT_GITHUB_API_COMMIT
      : `https://api.github.com/repos/elan6666/solo-company/commits/${encodeURIComponent(branch)}`
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'solo-company-updater' },
      signal: ctrl.signal
    })
    clearTimeout(timer)
    if (res.ok) {
      const data = await res.json()
      if (data?.sha && /^[0-9a-f]{40}$/i.test(data.sha)) {
        return { sha: data.sha, source: 'github_api' }
      }
    }
  } catch {}

  return null
}

function buildUpdateHint(repoDir) {
  const installer = join(repoDir, 'scripts', 'self-update.mjs')
  return `node "${installer}" --apply`
}

async function runCheck(args, cacheFile, local) {
  const ttlMs = Math.max(0, args.ttlHours) * 3600 * 1000
  if (!args.force && !args.offline && ttlMs > 0) {
    const cached = readJsonSafe(cacheFile)
    if (
      cached &&
      cached.repoDir === args.repoDir &&
      cached.branch === args.branch &&
      cached.latestCommit &&
      cached.checkedAt
    ) {
      const ageMs = Date.now() - new Date(cached.checkedAt).getTime()
      if (ageMs >= 0 && ageMs < ttlMs) {
        const upToDate = Boolean(local.currentCommit && local.currentCommit === cached.latestCommit)
        const status = local.currentCommit ? (upToDate ? 'up_to_date' : 'update_available') : 'cached_remote_only'
        console.log(
          JSON.stringify(
            {
              status,
              cached: true,
              checkedAt: cached.checkedAt,
              version: local.version,
              currentCommit: local.currentShort,
              latestCommit: cached.latestCommit.slice(0, 7),
              repoUrl: DEFAULT_REPO_URL,
              updateCommand: buildUpdateHint(args.repoDir),
              message:
                status === 'update_available'
                  ? `检测到 solo-company 有新版本（本地 ${local.currentShort} → GitHub ${cached.latestCommit.slice(0, 7)}），回复“更新”即可自动同步。`
                  : 'solo-company 已是最新版本（缓存有效）。'
            },
            null,
            2
          )
        )
        return
      }
    }
  }

  if (args.offline) {
    console.log(
      JSON.stringify(
        {
          status: 'offline_skipped',
          cached: false,
          version: local.version,
          currentCommit: local.currentShort,
          repoUrl: DEFAULT_REPO_URL,
          message: '离线模式下跳过 GitHub 远程检查，不阻塞当前任务。'
        },
        null,
        2
      )
    )
    return
  }

  const remote = await fetchLatestRemoteCommit(args.repoDir, args.branch, local.isGitRepo)
  if (!remote) {
    console.log(
      JSON.stringify(
        {
          status: 'offline_skipped',
          cached: false,
          version: local.version,
          currentCommit: local.currentShort,
          repoUrl: DEFAULT_REPO_URL,
          message: '未能连接 GitHub 检查更新（网络超时或受限），已自动跳过，不阻塞当前任务。'
        },
        null,
        2
      )
    )
    return
  }

  const checkedAt = new Date().toISOString()
  writeCache(cacheFile, {
    schema: 1,
    repoDir: args.repoDir,
    branch: args.branch,
    checkedAt,
    currentCommit: local.currentCommit,
    latestCommit: remote.sha,
    source: remote.source
  })

  if (!local.currentCommit) {
    console.log(
      JSON.stringify(
        {
          status: 'remote_checked_no_local_git',
          cached: false,
          checkedAt,
          version: local.version,
          latestCommit: remote.sha.slice(0, 7),
          repoUrl: DEFAULT_REPO_URL,
          gitCloneUrl: DEFAULT_GIT_REMOTE,
          message: `当前目录不是 Git 仓库，GitHub 最新提交为 ${remote.sha.slice(0, 7)}。`
        },
        null,
        2
      )
    )
    return
  }

  const upToDate = local.currentCommit === remote.sha
  const status = upToDate ? 'up_to_date' : 'update_available'
  console.log(
    JSON.stringify(
      {
        status,
        cached: false,
        checkedAt,
        version: local.version,
        currentCommit: local.currentShort,
        latestCommit: remote.sha.slice(0, 7),
        source: remote.source,
        repoUrl: DEFAULT_REPO_URL,
        updateCommand: buildUpdateHint(args.repoDir),
        message: upToDate
          ? `solo-company 已是最新（${local.currentShort}）。`
          : `检测到 solo-company 有新版本（本地 ${local.currentShort} → GitHub ${remote.sha.slice(0, 7)}），回复“更新”即可自动同步。`
      },
      null,
      2
    )
  )
}

function runApply(args, cacheFile, local) {
  if (!local.isGitRepo) {
    console.log(
      JSON.stringify(
        {
          status: 'not_a_git_repo',
          repoDir: args.repoDir,
          repoUrl: DEFAULT_REPO_URL,
          hint: `Re-clone from ${DEFAULT_GIT_REMOTE} and run node install.mjs`
        },
        null,
        2
      )
    )
    process.exit(2)
  }

  const dirtyOut = gitOut(args.repoDir, ['status', '--porcelain'], 5000)
  if (dirtyOut) {
    const dirtyFiles = dirtyOut.split('\n').filter(Boolean)
    console.log(
      JSON.stringify(
        {
          status: 'dirty_working_tree',
          repoDir: args.repoDir,
          dirtyFiles,
          hint: '工作区存在未提交改动，已暂停自动覆盖以免丢失改动。请先清理、暂存(git stash)或提交后再执行更新。'
        },
        null,
        2
      )
    )
    process.exit(3)
  }

  try {
    gitOut(args.repoDir, ['fetch', 'origin', args.branch], 12000)
  } catch (err) {
    console.log(
      JSON.stringify(
        {
          status: 'network_error',
          repoDir: args.repoDir,
          repoUrl: DEFAULT_REPO_URL,
          detail: err.message,
          hint: '无法从 origin 拉取更新，请检查网络或 GitHub 访问后重试。'
        },
        null,
        2
      )
    )
    process.exit(1)
  }

  let newCommits = []
  try {
    const logOut = gitOut(args.repoDir, ['log', '--oneline', `HEAD..origin/${args.branch}`], 5000)
    newCommits = logOut ? logOut.split('\n').filter(Boolean) : []
  } catch {}

  try {
    gitOut(args.repoDir, ['pull', '--ff-only', 'origin', args.branch], 12000)
  } catch (err) {
    console.log(
      JSON.stringify(
        {
          status: 'diverged_branch',
          repoDir: args.repoDir,
          detail: err.message,
          hint: `本地分支与 origin/${args.branch} 存在分叉，无法安全 fast-forward 更新，请人工检查 git status / git log。`
        },
        null,
        2
      )
    )
    process.exit(3)
  }

  const after = getLocalInfo(args.repoDir)
  let syncedSkills = false
  if (!args.noSync && existsSync(join(args.repoDir, 'install.mjs'))) {
    execFileSync(process.execPath, [join(args.repoDir, 'install.mjs')], {
      cwd: args.repoDir,
      encoding: 'utf8',
      stdio: 'pipe'
    })
    syncedSkills = true
  }

  writeCache(cacheFile, {
    schema: 1,
    repoDir: args.repoDir,
    branch: args.branch,
    checkedAt: new Date().toISOString(),
    currentCommit: after.currentCommit,
    latestCommit: after.currentCommit,
    source: 'git_pull'
  })

  console.log(
    JSON.stringify(
      {
        status: newCommits.length ? 'updated' : 'already_up_to_date',
        repoDir: args.repoDir,
        branch: args.branch,
        version: after.version,
        beforeCommit: local.currentShort,
        afterCommit: after.currentShort,
        newCommits,
        syncedSkills,
        repoUrl: DEFAULT_REPO_URL,
        message: newCommits.length
          ? `已更新至最新 GitHub 版本 ${after.currentShort}（新增 ${newCommits.length} 个提交${syncedSkills ? '，并已同步技能' : ''}）。`
          : `当前已是最新版本 ${after.currentShort}${syncedSkills ? '（已复核技能同步）' : ''}。`
      },
      null,
      2
    )
  )
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const cacheFile = resolveCacheFile(args.cacheFile)
  const local = getLocalInfo(args.repoDir)
  if (args.mode === 'apply') {
    runApply(args, cacheFile, local)
  } else {
    await runCheck(args, cacheFile, local)
  }
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
