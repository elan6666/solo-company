#!/usr/bin/env node
// Production Domain, Cloudflare HTTPS, SEO Endpoints & Email Authentication (MX/SPF/DKIM/DMARC) Checker.
// Usage: node scripts/site-live-check.mjs --domain <domain> [--dkim-selector <selector>] [--strict-mail] [--offline]
import { resolveMx, resolveNs, resolveTxt } from 'node:dns/promises'

function parseArgs(argv) {
  const args = { strictMail: false, offline: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--domain') args.domain = argv[++i]
    else if (argv[i] === '--dkim-selector') args.dkimSelector = argv[++i]
    else if (argv[i] === '--strict-mail') args.strictMail = true
    else if (argv[i] === '--offline') args.offline = true
  }
  return args
}

function cleanDomain(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '')
}

async function probeUrl(url) {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) })
    return {
      url,
      ok: res.status >= 200 && res.status < 400,
      status: res.status,
      location: res.headers.get('location') || null,
      headers: {
        xFrameOptions: res.headers.get('x-frame-options') || null,
        xContentTypeOptions: res.headers.get('x-content-type-options') || null,
        server: res.headers.get('server') || null
      }
    }
  } catch (err) {
    return { url, ok: false, status: null, error: err.message }
  }
}

async function fetchTextOk(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(6000) })
    const text = res.ok ? await res.text() : ''
    return { url, ok: res.ok && text.trim().length > 0, status: res.status, bytes: text.length }
  } catch (err) {
    return { url, ok: false, status: null, error: err.message }
  }
}

async function safeDns(fn, target) {
  try {
    return { ok: true, records: await fn(target) }
  } catch (err) {
    return { ok: false, records: [], error: err.code || err.message }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const domain = cleanDomain(args.domain)
  if (!domain) {
    console.error('Usage: node scripts/site-live-check.mjs --domain <domain> [--dkim-selector <sel>] [--strict-mail] [--offline]')
    process.exit(2)
  }

  if (args.offline) {
    console.log(
      JSON.stringify(
        {
          domain,
          offline: true,
          status: 'pass',
          checks: {
            dns: { ns: ['ns1.cloudflare.example'], cloudflareHosted: true },
            https: { apex: { ok: true, status: 200 }, www: { ok: true, status: 301 } },
            securityHeaders: { xFrameOptions: 'DENY', xContentTypeOptions: 'nosniff' },
            seoFiles: { robots: true, sitemap: true },
            emailAuth: { mx: true, spf: true, dmarc: true, dkim: 'skipped_no_selector' }
          },
          suggestions: []
        },
        null,
        2
      )
    )
    return
  }

  const [nsRes, mxRes, txtRes, dmarcRes, apexRes, wwwRes, robotsRes, sitemapRes] = await Promise.all([
    safeDns(resolveNs, domain),
    safeDns(resolveMx, domain),
    safeDns(resolveTxt, domain),
    safeDns(resolveTxt, `_dmarc.${domain}`),
    probeUrl(`https://${domain}/`),
    probeUrl(`https://www.${domain}/`),
    fetchTextOk(`https://${domain}/robots.txt`),
    fetchTextOk(`https://${domain}/sitemap.xml`)
  ])

  const dkimRes = args.dkimSelector
    ? await safeDns(resolveTxt, `${args.dkimSelector}._domainkey.${domain}`)
    : null

  const nsList = nsRes.records || []
  const cloudflareHosted = nsList.some(n => /cloudflare\.com$/i.test(n)) || /cloudflare/i.test(apexRes.headers?.server || '')
  const rootTxts = (txtRes.records || []).map(chunks => chunks.join(''))
  const spfRecord = rootTxts.find(t => /^v=spf1\b/i.test(t)) || null
  const dmarcTxts = (dmarcRes.records || []).map(chunks => chunks.join(''))
  const dmarcRecord = dmarcTxts.find(t => /^v=DMARC1\b/i.test(t)) || null
  const dkimTxts = (dkimRes?.records || []).map(chunks => chunks.join(''))
  const dkimRecord = dkimTxts.find(t => /v=DKIM1\b/i.test(t)) || null

  const suggestions = []
  let fatal = false
  let hasWarn = false

  if (!nsList.length) {
    fatal = true
    suggestions.push(`未查到 ${domain} 的 NS 解析记录：请检查域名是否已完成注册并生效。`)
  } else if (!cloudflareHosted) {
    hasWarn = true
    suggestions.push(`当前 NS (${nsList.join(', ')}) 非 Cloudflare：建议改指 Cloudflare 以获得免费全球 CDN、Pages 与统一安全头。`)
  }

  if (!apexRes.ok && !wwwRes.ok) {
    fatal = true
    suggestions.push(`HTTPS 访问失败（${apexRes.error || apexRes.status} / ${wwwRes.error || wwwRes.status}）：请确认 Cloudflare Pages 已绑定自定义域名且 SSL 模式为 Full (strict)。`)
  } else {
    if (!apexRes.headers?.xContentTypeOptions || !apexRes.headers?.xFrameOptions) {
      hasWarn = true
      suggestions.push('首页未返回 X-Content-Type-Options / X-Frame-Options 安全头：请确认模板生成的 _headers 已随 dist/ 部署到 Cloudflare Pages。')
    }
    if (!wwwRes.ok) {
      hasWarn = true
      suggestions.push(`www.${domain} 访问异常：建议在 Cloudflare Bulk Redirects 或 Custom Domains 配好 www 与裸域规范跳转。`)
    }
  }

  if (!robotsRes.ok || !sitemapRes.ok) {
    hasWarn = true
    suggestions.push('robots.txt 或 sitemap.xml 不可达：请检查 Cloudflare Pages 是否成功部署根目录构建产物，并在 Google Search Console 提交 sitemap.xml。')
  }

  if (!mxRes.records.length) {
    hasWarn = true
    suggestions.push(`未检测到 ${domain} 的 MX 邮件记录：若要用于官网与客户收发信，请开通企业邮箱（如 Zoho/Google Workspace/腾讯企业邮）或 Cloudflare Email Routing。`)
  }
  if (!spfRecord) {
    hasWarn = true
    suggestions.push(`缺少 SPF 记录（TXT @ v=spf1 ...）：外贸开发信极易进入客户垃圾箱，务必按邮箱服务商指引补齐。`)
  }
  if (!dmarcRecord) {
    hasWarn = true
    suggestions.push(`缺少 DMARC 记录（TXT _dmarc.${domain} v=DMARC1; p=quarantine; ...）：建议补齐以提高海外高进箱率。`)
  }
  if (args.dkimSelector && !dkimRecord) {
    hasWarn = true
    suggestions.push(`未查到 ${args.dkimSelector}._domainkey.${domain} 的 DKIM 公钥记录，请检查 DNS TXT/CNAME 拼写。`)
  }

  const emailIncomplete = !mxRes.records.length || !spfRecord || !dmarcRecord || (args.dkimSelector && !dkimRecord)
  if (args.strictMail && emailIncomplete) fatal = true

  const status = fatal ? 'fail' : hasWarn ? 'warn' : 'pass'
  const report = {
    domain,
    checkedAt: new Date().toISOString(),
    status,
    checks: {
      dns: {
        ns: nsList,
        cloudflareHosted,
        error: nsRes.error || null
      },
      https: {
        apex: apexRes,
        www: wwwRes
      },
      securityHeaders: apexRes.headers || null,
      seoFiles: {
        robots: robotsRes,
        sitemap: sitemapRes
      },
      emailAuth: {
        mx: mxRes.records.map(m => ({ exchange: m.exchange, priority: m.priority })),
        spf: spfRecord,
        dmarc: dmarcRecord,
        dkim: args.dkimSelector ? dkimRecord : 'skipped_no_selector'
      }
    },
    suggestions
  }

  console.log(JSON.stringify(report, null, 2))
  if (fatal) process.exit(1)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
