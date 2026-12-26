#!/usr/bin/env node
// Create and prepare a WorkBuddy-friendly one-person company project folder.
// Usage: node scripts/workbuddy-project.mjs --slug <brand-slug> [--name <display-name>] [--target <dir>] [--open]
// NOTE: Only reads ~/.workbuddy/workbuddy.db in strict read-only mode; never mutates WorkBuddy's internal DB.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function parseArgs(argv) {
  const args = { open: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--slug') args.slug = argv[++i]
    else if (argv[i] === '--name') args.name = argv[++i]
    else if (argv[i] === '--target') args.target = argv[++i]
    else if (argv[i] === '--open') args.open = true
  }
  return args
}

export function sanitizeSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function resolveDefaultProjectDir(slug, homeDir = homedir()) {
  const cleanSlug = sanitizeSlug(slug) || 'my-company'
  const wbRoot = join(homeDir, 'WorkBuddy')
  const hasWorkBuddy = existsSync(wbRoot) || existsSync('/Applications/WorkBuddy.app') || existsSync(join(homeDir, '.workbuddy'))
  return hasWorkBuddy ? join(wbRoot, `opc-${cleanSlug}`) : join(homeDir, `opc-${cleanSlug}`)
}

function inspectWorkBuddyBinding(projectDir, homeDir = homedir()) {
  const dbPath = join(homeDir, '.workbuddy', 'workbuddy.db')
  if (!existsSync(dbPath)) {
    return { installed: false, registered: false, spaces: [] }
  }
  try {
    const escaped = projectDir.replaceAll("'", "''")
    const wsOut = execFileSync(
      'sqlite3',
      ['-readonly', dbPath, `SELECT path FROM workspaces WHERE path = '${escaped}' LIMIT 1;`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim()
    const spaceOut = execFileSync(
      'sqlite3',
      ['-readonly', dbPath, `SELECT space_id, path, COALESCE(display_name, '') FROM space_folders WHERE path = '${escaped}' LIMIT 5;`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim()
    return {
      installed: true,
      registered: Boolean(wsOut || spaceOut),
      workspacesHit: Boolean(wsOut),
      spaces: spaceOut ? spaceOut.split('\n').filter(Boolean) : []
    }
  } catch {
    return { installed: true, registered: false, spaces: [], readNote: 'sqlite3 readonly query unavailable' }
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.slug && !args.target) {
    console.error('Usage: node scripts/workbuddy-project.mjs --slug <brand-slug> [--name <display-name>] [--target <dir>] [--open]')
    process.exit(2)
  }

  const slug = sanitizeSlug(args.slug || 'my-company')
  if (!slug) {
    console.error('Invalid --slug: must contain ASCII letters or digits.')
    process.exit(2)
  }

  const projectDir = resolve(args.target || resolveDefaultProjectDir(slug))
  mkdirSync(projectDir, { recursive: true })

  const gitignorePath = join(projectDir, '.gitignore')
  if (!existsSync(gitignorePath)) {
    writeFileSync(gitignorePath, '.browser/\n.env\n.env.*\n.qa-report/\nnode_modules/\n.DS_Store\n', 'utf8')
  }

  const metaPath = join(projectDir, '.workbuddy-project.json')
  const existingMeta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {}
  const meta = {
    schema: 1,
    slug,
    name: args.name || existingMeta.name || `OPC - ${slug}`,
    path: projectDir,
    workbuddyGroupHint: `opc-${slug}`,
    createdAt: existingMeta.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8')

  const binding = inspectWorkBuddyBinding(projectDir)
  let opened = false
  if (args.open && process.platform === 'darwin' && existsSync('/Applications/WorkBuddy.app')) {
    try {
      execFileSync('open', ['-a', 'WorkBuddy', projectDir], { stdio: 'ignore' })
      opened = true
    } catch {}
  }

  console.log(
    JSON.stringify(
      {
        status: 'ready',
        projectDir,
        metaFile: metaPath,
        workbuddy: binding,
        opened,
        nextUiStep: binding.registered
          ? 'Project is already bound in WorkBuddy. Start a chat under this group.'
          : `In WorkBuddy: click "新建任务" -> bottom-left "选择分组" -> select folder "${projectDir}".`
      },
      null,
      2
    )
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
