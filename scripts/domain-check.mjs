#!/usr/bin/env node
// Brand Domain Availability Checker (RDAP + DNS) & Registrar Advisor
// Usage: node scripts/domain-check.mjs <brand-keyword> [--hk true|false] [--offline]
import dns from 'node:dns/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

function sanitizeBrand(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/^-+|-+$/g, '')
}

function buildCandidates(slug, preferHk) {
  const base = slug.replace(/-/g, '')
  const list = preferHk
    ? [`${base}.hk`, `${base}.com`, `${base}tech.hk`, `${base}tech.com`, `${base}group.hk`, `${base}.co`, `${base}.io`, `${base}global.com`]
    : [`${base}.com`, `${base}.co`, `${base}.io`, `${base}tech.com`, `${base}studio.com`, `${base}global.com`, `${base}.net`, `${base}.hk`]
  return [...new Set(list)]
}

async function checkSingleDomain(domain) {
  // 1) DNS NS / A quick probe
  let dnsRegistered = false
  try {
    const ns = await dns.resolveNs(domain)
    if (ns && ns.length > 0) dnsRegistered = true
  } catch {}

  if (dnsRegistered) {
    return { domain, status: 'taken', evidence: 'DNS NS records active' }
  }

  // 2) For .hk domains, query official HKIRC whois directly if whois CLI is present
  const tld = domain.split('.').pop()
  if (tld === 'hk') {
    let hkWhoisUnreachable = false
    try {
      const { stdout } = await execFileAsync('whois', ['-h', 'whois.hkirc.hk', domain], { timeout: 5000 })
      if (/not found|available|not been registered/i.test(stdout)) {
        return { domain, status: 'likely_available', evidence: 'No DNS NS & HKIRC whois reports not registered' }
      }
      if (/Domain Name:|Registrar Name:/i.test(stdout)) {
        return { domain, status: 'taken', evidence: 'HKIRC whois record exists' }
      }
      if (!stdout.trim()) hkWhoisUnreachable = true
    } catch {
      hkWhoisUnreachable = true
    }
    return {
      domain,
      status: 'unverified',
      evidence: hkWhoisUnreachable
        ? 'No DNS NS; HKIRC whois port 43 unreachable on current network — verify at https://www.hkdnr.hk'
        : 'No DNS NS; check directly at https://www.hkdnr.hk'
    }
  }

  // 3) RDAP lookup with explicit registry endpoints and standard headers
  const rdapEndpoint =
    tld === 'com' || tld === 'net'
      ? `https://rdap.verisign.com/${tld}/v1/domain/${domain}`
      : tld === 'io'
        ? `https://rdap.identitydigital.services/rdap/domain/${domain}`
        : tld === 'co'
          ? `https://rdap.registry.co/rdap/domain/${domain}`
          : `https://rdap.org/domain/${domain}`

  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 5000)
    const res = await fetch(rdapEndpoint, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'solo-company-domain-check/2.0'
      }
    })
    clearTimeout(timer)
    if (res.status === 404) return { domain, status: 'likely_available', evidence: 'No DNS NS & RDAP 404 (verify at registrar checkout)' }
    if (res.status === 200) return { domain, status: 'taken', evidence: 'RDAP record exists' }
    return { domain, status: 'unverified', evidence: `No DNS NS; RDAP HTTP ${res.status}` }
  } catch (err) {
    return { domain, status: 'unverified', evidence: `No DNS NS; RDAP lookup timed out (${err.name})` }
  }
}

async function main() {
  const argv = process.argv.slice(2)
  const rawBrand = argv.find(a => !a.startsWith('--'))
  if (!rawBrand) {
    console.error('Usage: node scripts/domain-check.mjs <brand-keyword> [--hk true|false] [--offline]')
    process.exit(2)
  }
  const hkIdx = argv.indexOf('--hk')
  const preferHk = hkIdx !== -1 && argv[hkIdx + 1] === 'true'
  const offline = argv.includes('--offline')

  const slug = sanitizeBrand(rawBrand)
  if (!slug) {
    console.error('Brand keyword must contain ASCII letters or digits (e.g. apexshield).')
    process.exit(2)
  }

  const candidates = buildCandidates(slug, preferHk)
  const results = offline
    ? candidates.map(domain => ({ domain, status: 'offline_candidate', evidence: 'Offline mode: verify at registrar' }))
    : await Promise.all(candidates.map(checkSingleDomain))

  console.log(`\n=== 品牌域名候选与可用性查重（brand=${slug}, hk_entity=${preferHk}） ===\n`)
  console.log('| 候选域名 | 状态 | 核验依据 |')
  console.log('| --- | --- | --- |')
  for (const r of results) {
    const badge =
      r.status === 'likely_available'
        ? '✅ 极可能可注册'
        : r.status === 'taken'
          ? '❌ 已被占用'
          : r.status === 'offline_candidate'
            ? '⚪ 待联网查验'
            : '🟡 需注册商复核'
    console.log(`| \`${r.domain}\` | ${badge} | ${r.evidence} |`)
  }

  console.log('\n=== 推荐注册与部署组合 ===')
  if (preferHk) {
    console.log('1. 香港公司主推 `.hk`：前往 HKDNR (https://www.hkdnr.hk) 官方直购（实测约 HK$250/年），买完把 Nameserver 指向 Cloudflare。')
    console.log('2. 同步防御 `.com`：推荐 Cloudflare Registrar (https://dash.cloudflare.com) 成本价注册，零加价且原生托管 DNS + Cloudflare Pages。')
  } else {
    console.log('1. 国际外贸首选 `.com`：推荐 Cloudflare Registrar（成本价、买完自带 DNS 与免费 Cloudflare Pages）或 Porkbun / GoDaddy。')
    console.log('2. 部署：GitHub 私有仓库推送 main → GitHub Actions 自动部署到 Cloudflare Pages（免费全球 HTTPS CDN）。')
  }
  console.log('3. 企业邮箱：买完域名立刻配置 Cloudflare Email Routing 或 Zoho/腾讯企业邮，并核对 SPF / DKIM / DMARC 记录。')
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
