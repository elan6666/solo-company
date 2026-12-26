#!/usr/bin/env node
// Zero-dependency product photo optimizer (backs up originals before optimizing via ffmpeg or macOS sips).
// Usage: node tools/optimize-photos.mjs [--dir assets/photos] [--max-width 1920] [--max-kb 500] [--dry-run]
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { extname, join, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const siteRoot = fileURLToPath(new URL('..', import.meta.url))

function parseArgs(argv) {
  const args = { dir: join(siteRoot, 'assets', 'photos'), maxWidth: 1920, maxKb: 500, dryRun: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dir') args.dir = argv[++i]
    else if (argv[i] === '--max-width') args.maxWidth = Number(argv[++i]) || 1920
    else if (argv[i] === '--max-kb') args.maxKb = Number(argv[++i]) || 500
    else if (argv[i] === '--dry-run') args.dryRun = true
  }
  return args
}

function hasCmd(cmd) {
  return spawnSync('which', [cmd], { stdio: 'ignore' }).status === 0
}

function walkPhotos(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (name === '.originals' || name.startsWith('.')) continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) walkPhotos(full, out)
    else if (/\.(?:jpe?g|png|webp)$/i.test(name)) out.push(full)
  }
  return out
}

function getWidthSips(file) {
  const res = spawnSync('sips', ['-g', 'pixelWidth', file], { encoding: 'utf8' })
  if (res.status !== 0) return null
  const m = res.stdout.match(/pixelWidth:\s*(\d+)/)
  return m ? Number(m[1]) : null
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const useFfmpeg = hasCmd('ffmpeg')
  const useSips = !useFfmpeg && process.platform === 'darwin' && hasCmd('sips')
  const files = walkPhotos(args.dir)
  const backupDir = join(args.dir, '.originals')

  const items = []
  let savedBytes = 0
  let optimized = 0

  for (const file of files) {
    const beforeBytes = statSync(file).size
    const width = useSips || hasCmd('sips') ? getWidthSips(file) : null
    const needsResize = Boolean(width && width > args.maxWidth)
    const needsShrink = beforeBytes > args.maxKb * 1024
    if (!needsResize && !needsShrink) {
      items.push({ file: basename(file), status: 'already_optimal', kb: Math.round(beforeBytes / 1024), width })
      continue
    }

    if (args.dryRun || (!useFfmpeg && !useSips)) {
      items.push({
        file: basename(file),
        status: !useFfmpeg && !useSips ? 'no_encoder_available' : 'would_optimize',
        kb: Math.round(beforeBytes / 1024),
        width
      })
      continue
    }

    if (!existsSync(backupDir)) mkdirSync(backupDir, { recursive: true })
    const backupFile = join(backupDir, basename(file))
    if (!existsSync(backupFile)) copyFileSync(file, backupFile)

    const ext = extname(file).toLowerCase()
    const tmpOut = `${file}.opt${ext}`
    let ok = false

    if (useFfmpeg) {
      const vf = `scale='min(${args.maxWidth},iw)':-2`
      const ffArgs =
        ext === '.webp'
          ? ['-y', '-i', file, '-vf', vf, '-quality', '82', tmpOut]
          : ext === '.png'
            ? ['-y', '-i', file, '-vf', vf, '-compression_level', '9', tmpOut]
            : ['-y', '-i', file, '-vf', vf, '-q:v', '4', tmpOut]
      ok = spawnSync('ffmpeg', ffArgs, { stdio: 'ignore' }).status === 0
    } else if (useSips) {
      copyFileSync(file, tmpOut)
      const sipsArgs = needsResize
        ? ['-Z', String(args.maxWidth), '-s', 'formatOptions', '82', tmpOut]
        : ['-s', 'formatOptions', '82', tmpOut]
      ok = spawnSync('sips', sipsArgs, { stdio: 'ignore' }).status === 0
    }

    if (ok && existsSync(tmpOut)) {
      const afterBytes = statSync(tmpOut).size
      if (afterBytes < beforeBytes) {
        renameSync(tmpOut, file)
        savedBytes += beforeBytes - afterBytes
        optimized++
        items.push({ file: basename(file), status: 'optimized', beforeKb: Math.round(beforeBytes / 1024), afterKb: Math.round(afterBytes / 1024) })
      } else {
        renameSync(backupFile, file)
        try { spawnSync('rm', ['-f', tmpOut]) } catch {}
        items.push({ file: basename(file), status: 'kept_original', kb: Math.round(beforeBytes / 1024) })
      }
    } else {
      items.push({ file: basename(file), status: 'failed_kept_original', kb: Math.round(beforeBytes / 1024) })
    }
  }

  console.log(
    JSON.stringify(
      {
        dir: args.dir,
        encoder: useFfmpeg ? 'ffmpeg' : useSips ? 'sips' : 'none',
        dryRun: args.dryRun,
        scanned: files.length,
        optimized,
        savedKb: Math.round(savedBytes / 1024),
        items
      },
      null,
      2
    )
  )
}

main()
