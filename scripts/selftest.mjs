#!/usr/bin/env node
// Comprehensive automated self-test for solo-company repository.
// Tests scaffolding across business modes & session counts, Apple site presets, static gates, and secret leak detection.
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const tmpBase = mkdtempSync(join(tmpdir(), 'solo-company-selftest-'))

const TEST_PROFILES = [
  {
    name: 'export_b2b_4_industrial',
    profile: {
      company_name: '星盾精密工业有限公司',
      company_name_en: 'ApexShield',
      brand_slug: 'apexshield',
      business_mode: 'export_b2b',
      product_attribute: 'high_technical_spec',
      product_summary: 'AISI 316 marine-grade stainless anchors and anti-loosening fastener assemblies for coastal infrastructure.',
      target_market: 'Europe & Southeast Asia Contractors',
      languages: ['en', 'zh-CN', 'zh-HK'],
      session_count: 4,
      client_harness: 'workbuddy',
      need_website: true,
      site_preset: 'industrial-precision',
      has_hk_entity: true,
      preferred_domain: 'apexshield.hk',
      contact_email: 'sales@apexshield.hk',
      primary_daily_workflow: 'Turn daily WhatsApp buyer Q&A into sanitized English blog posts and LinkedIn drafts.',
      verified_facts: ['AISI 316 / A4-80 stainless steel', 'Neutral salt spray >= 1000 hours'],
      pending_facts: ['MOQ table pending confirmation']
    }
  },
  {
    name: 'export_b2c_3_consumer',
    profile: {
      company_name: '晨光家居工作室',
      company_name_en: 'LumaHome',
      brand_slug: 'lumahome',
      business_mode: 'export_b2c',
      product_attribute: 'high_visual_demo',
      product_summary: 'Minimalist magnetic desk lamps and modular aluminum cable organizers for home offices.',
      target_market: 'North America & UK Consumers',
      languages: ['en', 'zh-CN'],
      session_count: 3,
      client_harness: 'workbuddy',
      need_website: true,
      site_preset: 'consumer-studio',
      has_hk_entity: false,
      preferred_domain: 'lumahome.co',
      contact_email: 'support@lumahome.co',
      primary_daily_workflow: 'Clean factory product photos into English feature cards and upload draft listings.',
      verified_facts: ['CNC anodized aluminum body', 'USB-C 5V low-voltage input'],
      pending_facts: ['FCC ID record to upload']
    }
  },
  {
    name: 'domestic_b2c_5_atelier',
    profile: {
      company_name: '素织羊绒工坊',
      company_name_en: 'Suzhi Atelier',
      brand_slug: 'suzhi-atelier',
      business_mode: 'domestic_b2c',
      product_attribute: 'luxury_or_craft',
      product_summary: '内蒙古精梳纯山羊绒围巾与极简针织单品，小批量手作直供。',
      target_market: '国内一二线城市注重材质的品质消费者',
      languages: ['zh-CN'],
      session_count: 5,
      client_harness: 'workbuddy',
      need_website: true,
      site_preset: 'atelier-editorial',
      has_hk_entity: false,
      preferred_domain: 'suzhiatelier.com',
      contact_email: 'hello@suzhiatelier.com',
      primary_daily_workflow: '每日把客户私信问答整理成小红书避坑图文与公众号长文草稿。',
      verified_facts: ['100% 内蒙古山羊绒纱线'],
      pending_facts: ['最新质检批次编号']
    }
  }
]

function runNode(scriptRel, args = []) {
  return execFileSync(process.execPath, [join(REPO_ROOT, scriptRel), ...args], {
    encoding: 'utf8',
    stdio: 'pipe'
  })
}

try {
  // 0) Verify single-entry skill layout (like /byte-do)
  const skillEntries = readdirSync(join(REPO_ROOT, 'skills')).filter(n => !n.startsWith('.'))
  if (skillEntries.length !== 1 || skillEntries[0] !== 'solo-company') {
    throw new Error(`Expected single skill dir ['solo-company'], found: ${JSON.stringify(skillEntries)}`)
  }
  const expectedRefs = [
    'questionnaire.md',
    'team-deploy.md',
    'browser-auth.md',
    'apple-site.md',
    'domain-cloudflare.md',
    'taskflow-decomposer.md',
    'repair-loop.md',
    'update-and-feedback.md'
  ]
  for (const ref of expectedRefs) {
    const refPath = join(REPO_ROOT, 'skills/solo-company/references', ref)
    if (!existsSync(refPath) || statSync(refPath).size === 0) {
      throw new Error(`Missing or empty single-entry reference: ${ref}`)
    }
  }
  console.log('[PASS] single-entry /solo-company skill + 8 references structure')

  // 0b) Verify cross-platform install.mjs (--target & --check) + personal path leak guard
  const installTarget = join(tmpBase, 'installed-skills')
  execFileSync(process.execPath, [join(REPO_ROOT, 'install.mjs'), '--target', installTarget], { encoding: 'utf8', stdio: 'pipe' })
  execFileSync(process.execPath, [join(REPO_ROOT, 'install.mjs'), '--target', installTarget, '--check'], { encoding: 'utf8', stdio: 'pipe' })
  const manifestFile = join(installTarget, '.solo-company-install.json')
  if (!existsSync(manifestFile) || !readFileSync(manifestFile, 'utf8').includes(REPO_ROOT)) {
    throw new Error('install.mjs failed to write valid .solo-company-install.json manifest')
  }
  const forbiddenSourceTerms = ['/Users/' + 'elan', '跨境' + '电商', 'bai' + 'jian', '佰' + '建']
  const scanRoots = ['install.mjs', 'install.sh', 'README.md', 'skills', 'scripts', 'templates']
  function scanNoPersonalLeaks(absPath) {
    const st = statSync(absPath)
    if (st.isDirectory()) {
      for (const name of readdirSync(absPath)) {
        if (name === 'node_modules' || name === '.qa-report' || name === '.git') continue
        scanNoPersonalLeaks(join(absPath, name))
      }
      return
    }
    if (!/\.(mjs|js|sh|md|json|html|css|svg|py)$/i.test(absPath)) return
    const text = readFileSync(absPath, 'utf8')
    for (const term of forbiddenSourceTerms) {
      if (text.toLowerCase().includes(term.toLowerCase())) {
        throw new Error(`Personal or restricted source term "${term}" leaked in ${absPath}`)
      }
    }
  }
  for (const rel of scanRoots) {
    scanNoPersonalLeaks(join(REPO_ROOT, rel))
  }
  console.log('[PASS] cross-platform install.mjs + zero personal/source leak guard')

  // 1) Test domain checker in offline deterministic mode
  const domOut = runNode('scripts/domain-check.mjs', ['apexshield', '--hk', 'true', '--offline'])
  if (!domOut.includes('apexshield.hk') || !domOut.includes('HKDNR')) {
    throw new Error('domain-check.mjs output missing expected HKDNR recommendation')
  }
  console.log('[PASS] domain-check.mjs offline verification')

  // 1b) Test workbuddy-project.mjs & default target resolution (in isolated dir)
  const wbTarget = join(tmpBase, 'wb-workspace', 'opc-waterproof-demo')
  const wbOut = runNode('scripts/workbuddy-project.mjs', ['--slug', 'waterproof-demo', '--name', '防水外贸测试', '--target', wbTarget])
  const wbJson = JSON.parse(wbOut)
  if (wbJson.status !== 'ready' || wbJson.projectDir !== wbTarget) {
    throw new Error('workbuddy-project.mjs did not produce expected ready payload')
  }
  console.log('[PASS] workbuddy-project.mjs project creation')

  // 2) Test all 3 profiles end-to-end through scaffold -> site check -> gate check
  for (const tc of TEST_PROFILES) {
    const dir = join(tmpBase, tc.name)
    mkdirSync(dir, { recursive: true })
    const pFile = join(dir, 'input-profile.json')
    writeFileSync(pFile, JSON.stringify(tc.profile, null, 2), 'utf8')

    runNode('scripts/scaffold-company.mjs', ['--profile', pFile, '--target', dir])
    for (const reqPage of ['site/support.html', 'site/privacy.html', 'site/_headers', 'site/_redirects', 'site/favicon.svg', 'site/assets/generated/og-card.svg', 'site/assets/generated/og-card.png']) {
      if (!existsSync(join(dir, reqPage))) {
        throw new Error(`${tc.name} missing generated ${reqPage} flagship artifact`)
      }
    }
    const ogMagic = readFileSync(join(dir, 'site/assets/generated/og-card.png')).subarray(0, 4)
    if (!(ogMagic[0] === 0x89 && ogMagic[1] === 0x50 && ogMagic[2] === 0x4e && ogMagic[3] === 0x47)) {
      throw new Error(`${tc.name} og-card.png is not a valid PNG`)
    }
    const indexHtml = readFileSync(join(dir, 'site/index.html'), 'utf8')
    if (!indexHtml.includes('application/ld+json')) {
      throw new Error(`${tc.name} site/index.html missing JSON-LD structured data`)
    }
    if (indexHtml.includes('Pending Verification')) {
      throw new Error(`${tc.name} site/index.html exposed Pending Verification marker`)
    }
    if (tc.profile.languages.includes('zh-CN')) {
      if (!existsSync(join(dir, 'site/zh-cn/index.html')) || !indexHtml.includes('hreflang="zh-CN"')) {
        throw new Error(`${tc.name} missing pre-rendered zh-cn/index.html or hreflang`)
      }
    }
    const genCfg = readFileSync(join(dir, 'site/site.config.mjs'), 'utf8')
    if (!genCfg.includes('"shortNameZh"') || !genCfg.includes('"billboards"') || !genCfg.includes('"duets"') || !genCfg.includes('"channels"') || !genCfg.includes('"formEndpoint"')) {
      throw new Error(`${tc.name} site.config.mjs missing flagship fields`)
    }
    runNode('scripts/gate-check.mjs', ['--project', dir, '--stage', 'stage3'])
    runNode('scripts/gate-check.mjs', ['--project', dir, '--stage', 'stage5'])

    // Add a decomposed workflow SOP + log to content ledger + test workbuddy-dispatch handoff + verify
    writeFileSync(join(dir, 'workflows/daily-primary.md'), '# Daily Primary SOP\n\nVerified workflow.\n', 'utf8')
    runNode('scripts/ledger-log.mjs', [
      'content',
      '--project',
      dir,
      '--id',
      'E2E-VERIFY-001',
      '--title',
      'E2E Primary Content',
      '--channel',
      'website-insights',
      '--status',
      '本地已验收',
      '--evidence',
      'tasks/E2E-VERIFY-001/lead/receipt.md'
    ])
    const dispatchOut = runNode('scripts/workbuddy-dispatch.mjs', [
      'dispatch',
      '--project',
      dir,
      '--task',
      'E2E-VERIFY-001',
      '--role',
      'lead',
      '--title',
      'Verify workflow delivery',
      '--brief',
      'Verify workspace delivery artifacts.',
      '--mode',
      'handoff'
    ])
    if (!dispatchOut.includes('"status": "dispatched"') || !dispatchOut.includes('"userGuide"')) {
      throw new Error(`${tc.name} workbuddy-dispatch handoff failed`)
    }
    writeFileSync(join(dir, 'tasks/E2E-VERIFY-001/lead/receipt.md'), '# E2E Receipt\n\nStatus: verified\n', 'utf8')
    const verifyOut = runNode('scripts/workbuddy-dispatch.mjs', ['verify', '--project', dir, '--task', 'E2E-VERIFY-001', '--role', 'lead'])
    if (!verifyOut.includes('"verified": true')) {
      throw new Error(`${tc.name} workbuddy-dispatch verify failed`)
    }
    runNode('scripts/gate-check.mjs', ['--project', dir, '--stage', 'all'])
    console.log(`[PASS] ${tc.name} (scaffold + PNG OG + zh-cn + ledger + dispatch/verify + gate-check)`)
  }

  // 2b) Test non-destructive re-run, add-insight (dedup + TODO rollback), truth-lint negative block, browser lock conflict, repair-runner, site-live-check & optimize-photos
  {
    const sampleDir = join(tmpBase, TEST_PROFILES[0].name)
    const pFile = join(sampleDir, 'input-profile.json')

    // Non-destructive re-run must preserve ledgers/content-ledger.md and site.config.mjs
    runNode('scripts/scaffold-company.mjs', ['--profile', pFile, '--target', sampleDir])
    const ledgerAfterRerun = readFileSync(join(sampleDir, 'ledgers/content-ledger.md'), 'utf8')
    if (!ledgerAfterRerun.includes('E2E-VERIFY-001')) {
      throw new Error('Non-destructive scaffold re-run wiped ledgers/content-ledger.md!')
    }

    const addOut = runNode('scripts/add-insight.mjs', [
      '--project',
      sampleDir,
      '--site',
      join(sampleDir, 'site'),
      '--title',
      'Sample Batch Testing Protocol Guide|樣品批次檢測規範指南|样品批次检测规范指南',
      '--summary',
      'Standard verification checklist before bulk coastal delivery.|發貨前的標準鹽霧與批次核驗清單。|发货前的标准盐雾与批次核验清单。',
      '--allow-example'
    ])
    if (!addOut.includes('"status": "ok"')) throw new Error('add-insight.mjs valid insert failed')
    const dupOut = runNode('scripts/add-insight.mjs', [
      '--project',
      sampleDir,
      '--site',
      join(sampleDir, 'site'),
      '--title',
      'Sample Batch Testing Protocol Updated Guide|樣品批次檢測更新指南|样品批次检测更新指南',
      '--summary',
      'Updated checklist confirming sample batch inspection before shipment.|更新後的發貨前樣品批次核驗清單。|更新后的发货前样品批次核验清单。',
      '--allow-example'
    ])
    if (!dupOut.includes('"action": "updated_similar"')) {
      throw new Error(`Expected add-insight.mjs Jaccard dedup ("updated_similar"), got: ${dupOut}`)
    }
    const casesHtml = readFileSync(join(sampleDir, 'site/cases.html'), 'utf8')
    if (!casesHtml.includes('Sample Batch Testing Protocol Updated Guide')) throw new Error('cases.html did not render updated insight')

    let insightBlocked = false
    try {
      runNode('scripts/add-insight.mjs', [
        '--site',
        join(sampleDir, 'site'),
        '--title',
        'Bad TODO Title|錯|错',
        '--summary',
        'Invalid pending text.'
      ])
    } catch {
      insightBlocked = true
    }
    if (!insightBlocked) throw new Error('add-insight.mjs failed to block TODO placeholder')

    // truth-lint negative block on unverified ISO 9001 claim
    const fakeTaskDir = join(sampleDir, 'tasks/LINT-NEG/content_media')
    mkdirSync(fakeTaskDir, { recursive: true })
    writeFileSync(join(fakeTaskDir, 'draft.md'), 'Our factory holds ISO 9001 certificate and quotes USD 18.50.\n', 'utf8')
    let lintBlocked = false
    try {
      runNode('scripts/truth-lint.mjs', ['--project', sampleDir])
    } catch (err) {
      if (err.status === 2 && String(err.stdout).includes('UNVERIFIED_CERT_OR_PRICE')) lintBlocked = true
    }
    rmSync(join(sampleDir, 'tasks/LINT-NEG'), { recursive: true, force: true })
    if (!lintBlocked) throw new Error('truth-lint.mjs failed to block unverified ISO 9001 / price claim')

    // Browser concurrency lock conflict test
    runNode('scripts/browser-init.mjs', ['--project', sampleDir, '--acquire', '--owner', 'web_publish', '--task', 'SELFTEST-LOCK'])
    let lockBlocked = false
    try {
      runNode('scripts/browser-init.mjs', ['--project', sampleDir, '--acquire', '--owner', 'content_media', '--task', 'SELFTEST-LOCK-2'])
    } catch (err) {
      if (err.status === 3 && String(err.stdout).includes('locked_by_other')) lockBlocked = true
    }
    runNode('scripts/browser-init.mjs', ['--project', sampleDir, '--release', '--owner', 'web_publish'])
    if (!lockBlocked) throw new Error('browser-init.mjs failed to block concurrent second owner with exit 3')

    const repPass = runNode('scripts/repair-runner.mjs', ['--project', sampleDir, '--step', 'selftest-ok', '--', process.execPath, '-e', 'process.exit(0)'])
    if (repPass === null) throw new Error('repair-runner ok failed')
    let repBlocked = false
    try {
      execFileSync(process.execPath, [join(REPO_ROOT, 'scripts/repair-runner.mjs'), '--project', sampleDir, '--step', 'selftest-fail', '--', process.execPath, '-e', 'console.error("BUILD CHECK FAILED"); process.exit(1)'], {
        encoding: 'utf8',
        stdio: 'pipe'
      })
    } catch (err) {
      if (String(err.stderr).includes('MUST_SELF_REPAIR_DO_NOT_ESCALATE')) repBlocked = true
    }
    if (!repBlocked) throw new Error('repair-runner failed to emit MUST_SELF_REPAIR_DO_NOT_ESCALATE directive')

    const liveOff = runNode('scripts/site-live-check.mjs', ['--domain', 'example.com', '--offline'])
    if (!liveOff.includes('"status": "pass"')) throw new Error('site-live-check --offline failed')

    const photoDry = execFileSync(process.execPath, [join(sampleDir, 'site/tools/optimize-photos.mjs'), '--dry-run'], { encoding: 'utf8' })
    if (!photoDry.includes('"dryRun": true')) throw new Error('optimize-photos --dry-run failed')
    console.log('[PASS] non-destructive rerun + add-insight(dedup) + truth-lint + browser-lock + repair-runner + live-check + optimize-photos')

    // 2c) Isolated self-update.mjs end-to-end test using temporary bare remote + two clones
    const updRoot = join(tmpBase, 'update-e2e')
    const bareRemote = join(updRoot, 'remote.git')
    const upstreamDev = join(updRoot, 'upstream')
    const userLocal = join(updRoot, 'user-local')
    const tmpCache = join(updRoot, 'update-cache.json')
    mkdirSync(updRoot, { recursive: true })
    execFileSync('git', ['init', '--bare', '--initial-branch=main', bareRemote], { stdio: 'pipe' })
    execFileSync('git', ['clone', bareRemote, upstreamDev], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'config', 'user.name', 'Test User'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'config', 'user.email', 'test@example.com'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'checkout', '-B', 'main'], { stdio: 'pipe' })
    writeFileSync(join(upstreamDev, 'package.json'), JSON.stringify({ name: 'solo-company', version: '2.0.0' }) + '\n', 'utf8')
    execFileSync('git', ['-C', upstreamDev, 'add', 'package.json'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'commit', '-m', 'init commit'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'push', '-u', 'origin', 'main'], { stdio: 'pipe' })
    execFileSync('git', ['clone', '--branch', 'main', bareRemote, userLocal], { stdio: 'pipe' })

    // Push a new commit upstream
    writeFileSync(join(upstreamDev, 'package.json'), JSON.stringify({ name: 'solo-company', version: '2.0.1' }) + '\n', 'utf8')
    execFileSync('git', ['-C', upstreamDev, 'add', 'package.json'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'commit', '-m', 'fix issue from community'], { stdio: 'pipe' })
    execFileSync('git', ['-C', upstreamDev, 'push', 'origin', 'main'], { stdio: 'pipe' })

    const checkAvail = JSON.parse(
      runNode('scripts/self-update.mjs', ['--check', '--force', '--repo-dir', userLocal, '--cache-file', tmpCache])
    )
    if (checkAvail.status !== 'update_available') {
      throw new Error(`Expected update_available, got: ${JSON.stringify(checkAvail)}`)
    }
    const applied = JSON.parse(
      runNode('scripts/self-update.mjs', ['--apply', '--no-sync', '--repo-dir', userLocal, '--cache-file', tmpCache])
    )
    if (applied.status !== 'updated' || !Array.isArray(applied.newCommits) || applied.newCommits.length !== 1) {
      throw new Error(`Expected updated with 1 newCommit, got: ${JSON.stringify(applied)}`)
    }
    const checkNow = JSON.parse(
      runNode('scripts/self-update.mjs', ['--check', '--force', '--repo-dir', userLocal, '--cache-file', tmpCache])
    )
    if (checkNow.status !== 'up_to_date') {
      throw new Error(`Expected up_to_date after apply, got: ${JSON.stringify(checkNow)}`)
    }
    writeFileSync(join(userLocal, 'dirty.txt'), 'local edit\n', 'utf8')
    let dirtyBlocked = false
    try {
      runNode('scripts/self-update.mjs', ['--apply', '--no-sync', '--repo-dir', userLocal, '--cache-file', tmpCache])
    } catch (err) {
      if (err.status === 3 && String(err.stdout).includes('dirty_working_tree')) dirtyBlocked = true
    }
    if (!dirtyBlocked) throw new Error('self-update.mjs failed to protect dirty working tree with exit 3')

    // 2d) Sanitized collect-feedback.mjs test (--dry-run, zero secret/PII leakage)
    const fbDraft = join(tmpBase, 'feedback-draft.md')
    const fbOut = JSON.parse(
      runNode('scripts/collect-feedback.mjs', [
        '--title',
        'QA error in /Users/alice/secret-proj for boss@company-secret.com',
        '--summary',
        'Token sk-1234567890abcdef1234567890abcdef leaked in call +86 13812345678',
        '--actual',
        'Path /Users/alice/work/app failed with api_key=my_super_secret_token',
        '--project',
        sampleDir,
        '--out',
        fbDraft,
        '--dry-run'
      ])
    )
    const fbDraftText = readFileSync(fbDraft, 'utf8')
    const combinedFb = `${fbOut.issueNewUrl}\n${fbDraftText}`
    for (const leaked of ['sk-1234567890abcdef', 'boss@company-secret.com', '13812345678', '/Users/alice', 'my_super_secret_token']) {
      if (combinedFb.includes(leaked)) {
        throw new Error(`collect-feedback.mjs leaked unsanitized value: ${leaked}`)
      }
    }
    if (!fbOut.issueNewUrl.includes('https://github.com/elan6666/solo-company/issues/new') || !fbOut.signupUrl.includes('github.com/signup')) {
      throw new Error('collect-feedback.mjs missing expected GitHub URLs')
    }
    console.log('[PASS] self-update.mjs (cached/apply/dirty-guard) + collect-feedback.mjs (sanitization + prefill URL)')
  }

  // 3) Negative security test: gate-check MUST fail (exit 2) when a plaintext secret is introduced
  const leakDir = join(tmpBase, TEST_PROFILES[0].name)
  writeFileSync(join(leakDir, 'leaked.md'), 'api_key = sk-1234567890abcdef1234567890abcdef\n', 'utf8')
  let blocked = false
  try {
    runNode('scripts/gate-check.mjs', ['--project', leakDir, '--stage', 'stage3'])
  } catch (err) {
    if (err.status === 2 && String(err.stdout).includes('SECURITY')) blocked = true
  }
  if (!blocked) throw new Error('gate-check.mjs failed to block plaintext API key leak!')
  console.log('[PASS] negative security gate blocks plaintext credentials')

  console.log('\nALL SELFTESTS PASSED.')
} finally {
  rmSync(tmpBase, { recursive: true, force: true })
}
