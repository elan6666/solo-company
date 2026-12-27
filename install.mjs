#!/usr/bin/env node
// Cross-platform installer for solo-company skill (WorkBuddy-first, macOS / Windows / Linux).
// Usage: node install.mjs [--workbuddy] [--all] [--target DIR]... [--with-byte] [--with-qa] [--check]
import { execFileSync, spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { basename, join, parse, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)))
const LEGACY_SUBSKILLS = [
  'byte-company',
  'byte-company-team',
  'byte-company-browser',
  'byte-company-site',
  'byte-company-domain',
  'byte-company-taskflow',
  'byte-company-repair'
]
const IGNORE_NAMES = new Set(['__pycache__', '.DS_Store'])

function parseArgs(argv) {
  const opts = { targets: [], checkOnly: false, withByte: false, withQa: false }
  const home = homedir()
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--workbuddy') {
      opts.targets.push(join(home, '.workbuddy', 'skills'))
    } else if (arg === '--all') {
      opts.targets.push(join(home, '.workbuddy', 'skills'), join(home, '.agents', 'skills'))
    } else if (arg === '--target') {
      const val = argv[++i]
      if (!val) {
        console.error('--target requires a directory')
        process.exit(2)
      }
      opts.targets.push(resolve(val))
    } else if (arg === '--with-byte') {
      opts.withByte = true
    } else if (arg === '--with-qa') {
      opts.withQa = true
    } else if (arg === '--check') {
      opts.checkOnly = true
    } else {
      console.error(`Unknown argument: ${arg}`)
      console.error('Usage: node install.mjs [--workbuddy] [--all] [--target DIR]... [--with-byte] [--with-qa] [--check]')
      process.exit(2)
    }
  }
  if (opts.targets.length === 0) {
    opts.targets.push(join(home, '.workbuddy', 'skills'), join(home, '.agents', 'skills'))
  }
  return opts
}

function isUnsafeTarget(targetDir) {
  const resolved = resolve(targetDir)
  const rootPath = parse(resolved).root
  const home = resolve(homedir())
  return resolved === rootPath || resolved === home
}

function listFilesRelative(dir, prefix = '') {
  const out = []
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (IGNORE_NAMES.has(entry.name) || entry.name.endsWith('.pyc')) continue
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      out.push(...listFilesRelative(full, rel))
    } else if (entry.isFile()) {
      out.push(rel)
    }
  }
  return out
}

function dirsEqual(srcDir, dstDir) {
  if (!existsSync(dstDir) || !statSync(dstDir).isDirectory()) return false
  const srcFiles = listFilesRelative(srcDir)
  const dstFiles = listFilesRelative(dstDir)
  if (srcFiles.length !== dstFiles.length) return false
  for (let i = 0; i < srcFiles.length; i++) {
    if (srcFiles[i] !== dstFiles[i]) return false
    const a = readFileSync(join(srcDir, srcFiles[i]))
    const b = readFileSync(join(dstDir, dstFiles[i]))
    if (!a.equals(b)) return false
  }
  return true
}

function getSkillDirs() {
  const skillsRoot = join(REPO_DIR, 'skills')
  return readdirSync(skillsRoot, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .map(d => join(skillsRoot, d.name))
}

function installQaDependency() {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  console.log('Installing playwright-core into repository root (--no-save --no-package-lock)...')
  const res = spawnSync(npmCmd, ['install', '--no-save', '--no-package-lock', 'playwright-core'], {
    cwd: REPO_DIR,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  })
  if (res.status !== 0) {
    console.error('Failed to install playwright-core. Check network/npm config and retry: npm install --no-save --no-package-lock playwright-core')
    process.exit(res.status || 1)
  }
}

function installByteSkills(targets) {
  const home = homedir()
  let byteSrc = join(home, '.byte-skills-src')
  const localDevByte = join(home, 'code', 'byte-skills')
  if (existsSync(localDevByte)) {
    byteSrc = localDevByte
  } else if (!existsSync(byteSrc)) {
    console.log(`Cloning elan6666/byte-skills -> ${byteSrc} ...`)
    try {
      execFileSync('git', ['clone', 'https://github.com/elan6666/byte-skills.git', byteSrc], { stdio: 'inherit' })
    } catch {
      console.warn('Warning: failed to clone elan6666/byte-skills; continuing with standalone solo-company install.')
      return
    }
  }

  for (const target of targets) {
    console.log(`Installing byte-skills into ${target} ...`)
    const installMjs = join(byteSrc, 'install.mjs')
    const installSh = join(byteSrc, 'install.sh')
    if (existsSync(installMjs)) {
      spawnSync(process.execPath, [installMjs, '--target', target], { cwd: byteSrc, stdio: 'inherit' })
    } else if (existsSync(installSh)) {
      const bashCmd = process.platform === 'win32' ? 'bash' : 'bash'
      const res = spawnSync(bashCmd, [installSh, '--target', target], { cwd: byteSrc, stdio: 'inherit' })
      if (res.error) {
        console.warn(`Warning: unable to run ${installSh} on ${process.platform} (${res.error.message}). Install manually if Git Bash is available.`)
      }
    }
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const skillDirs = getSkillDirs()

  for (const target of opts.targets) {
    if (isUnsafeTarget(target)) {
      console.error(`Refusing unsafe target directory: ${target}`)
      process.exit(2)
    }

    if (opts.checkOnly) {
      for (const skillDir of skillDirs) {
        const name = basename(skillDir)
        const installedDir = join(target, name)
        if (!dirsEqual(skillDir, installedDir)) {
          console.error(`Out of sync: ${installedDir}`)
          process.exit(1)
        }
      }
      for (const oldName of LEGACY_SUBSKILLS) {
        const oldPath = join(target, oldName)
        if (existsSync(oldPath)) {
          console.error(`Legacy split skill still present (run node install.mjs to clean up): ${oldPath}`)
          process.exit(1)
        }
      }
      console.log(`Verified single-entry solo-company skill -> ${target}`)
      continue
    }

    mkdirSync(target, { recursive: true })
    for (const oldName of LEGACY_SUBSKILLS) {
      const oldPath = join(target, oldName)
      if (existsSync(oldPath)) {
        rmSync(oldPath, { recursive: true, force: true })
        console.log(`Cleaned legacy sub-skill -> ${oldPath}`)
      }
    }

    for (const skillDir of skillDirs) {
      const name = basename(skillDir)
      const destDir = join(target, name)
      rmSync(destDir, { recursive: true, force: true })
      mkdirSync(destDir, { recursive: true })
      cpSync(skillDir, destDir, {
        recursive: true,
        filter: src => {
          const base = basename(src)
          return !IGNORE_NAMES.has(base) && !base.endsWith('.pyc')
        }
      })
      console.log(`Installed ${name} -> ${destDir}`)
    }

    const legacyRecord = join(target, '.byte-company-install.json')
    if (existsSync(legacyRecord)) rmSync(legacyRecord, { force: true })

    const record = {
      schema: 1,
      project: 'solo-company',
      sourceRepo: REPO_DIR,
      installedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
    }
    writeFileSync(join(target, '.solo-company-install.json'), JSON.stringify(record, null, 2) + '\n', 'utf8')
  }

  if (opts.checkOnly) {
    console.log('\n✅ solo-company 技能同步校验通过。')
    return
  }

  if (opts.withQa) {
    installQaDependency()
  }

  if (opts.withByte) {
    installByteSkills(opts.targets)
  }

  console.log(`
✅ solo-company（独立一人公司单一自然语言入口）安装完成！

下一步（在 WorkBuddy 新建任务，直接输入 /solo-company 或用自然语言指挥）：
  /solo-company 帮我从零定制并部署我的一人公司
  /solo-company 帮我做一个苹果风外贸独立站
  /solo-company 把我每天和客户的聊天总结成博客和社媒帖子做成流程
  /solo-company 体检一下 / 今天干什么

常用参数：
  node install.mjs --with-qa     # 安装 playwright-core，解锁多视口浏览器视觉 QA
  node install.mjs --with-byte   # 可选同时安装外部跨对话工作流引擎 byte-skills
  node install.mjs --check       # 检查已安装技能与当前仓库是否同步
`)
}

main()
