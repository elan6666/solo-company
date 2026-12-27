#!/usr/bin/env node
// Deterministic One-Person Company Workspace Scaffolder
// Usage: node scripts/scaffold-company.mjs --profile <company-profile.json> --target <output-dir>
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveDefaultProjectDir } from './workbuddy-project.mjs'

const REPO_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const MATRIX = JSON.parse(readFileSync(join(REPO_ROOT, 'templates/business-matrices/routing-matrix.json'), 'utf8'))
const REPAIR_PROTOCOL = readFileSync(join(REPO_ROOT, 'templates/company-workspace/repair-loop-protocol.md'), 'utf8')
const HANDOFF_TEMPLATE = readFileSync(join(REPO_ROOT, 'templates/company-workspace/handoff-card.template.md'), 'utf8')

function parseArgs(argv) {
  const args = { force: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--profile') args.profile = argv[++i]
    else if (argv[i] === '--target') args.target = argv[++i]
    else if (argv[i] === '--skip-site-build') args.skipSiteBuild = true
    else if (argv[i] === '--force') args.force = true
  }
  return args
}

function validateProfile(profile) {
  const errors = []
  const required = ['company_name', 'brand_slug', 'business_mode', 'product_summary', 'target_market', 'session_count', 'need_website', 'primary_daily_workflow']
  for (const key of required) {
    if (profile[key] === undefined || profile[key] === null || profile[key] === '') {
      errors.push(`Missing required field: ${key}`)
    }
  }
  if (profile.brand_slug && !/^[a-z0-9-]+$/.test(profile.brand_slug)) {
    errors.push(`brand_slug must match ^[a-z0-9-]+$ (got "${profile.brand_slug}")`)
  }
  if (profile.business_mode && !MATRIX.business_modes[profile.business_mode]) {
    errors.push(`Unknown business_mode "${profile.business_mode}". Valid: ${Object.keys(MATRIX.business_modes).join(', ')}`)
  }
  if (![3, 4, 5].includes(Number(profile.session_count))) {
    errors.push(`session_count must be 3, 4, or 5 (got ${profile.session_count})`)
  }
  return errors
}

function buildRoles(modeConfig, sessionCount) {
  const base = modeConfig.default_roles_4.map(r => ({ ...r, write_paths: [...r.write_paths] }))
  if (sessionCount === 3) {
    // Merge role[1] + role[2] into one combined research & content specialist
    const [lead, r1, r2, r3] = base
    return [
      lead,
      {
        id: 'growth_content',
        title: `${r1.title.replace('岗', '')}与${r2.title}`,
        owns: `${r1.owns} 同时兼任：${r2.owns}`,
        write_paths: [...new Set([...r1.write_paths, ...r2.write_paths, 'tasks/*/growth_content/'])]
      },
      r3
    ]
  }
  if (sessionCount === 5) {
    return [
      ...base,
      {
        id: 'visual_video',
        title: '视觉与短视频专员岗',
        owns: '专注商品原图保真精修、产品演示剪辑、信息图渲染、封面设计与多端视觉质检。',
        write_paths: ['assets/', 'tasks/*/visual_video/']
      }
    ]
  }
  return base
}

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
}

function renderAgentsMd(profile, modeConfig, roles) {
  return `# ${profile.company_name} · 一人公司总规则（AGENTS.md）

> 由 \`solo-company\` 生成。本项目优先服务于 **${profile.client_harness || 'workbuddy'}** 多会话协作（${roles.length} 会话架构），日常入口为 \`/solo-company\`，跨会话协作层可按需调用外部工作流引擎 \`$byte-do\` / \`$byte-bridge\`。

## 1. 角色与写域隔离（所有会话必读）

接手工作时，只读取本文件与你被指派的**唯一岗位手册**（\`roles/<role_id>.md\`），按需读取 \`COMPANY_TRUTH.md\` 与当前任务单，禁止把全部无关历史对话灌入上下文。

| 岗位 ID | 岗位名称 | 职责摘要 | 唯一允许写域 |
| --- | --- | --- | --- |
${roles.map(r => `| \`${r.id}\` | ${r.title} | ${r.owns} | \`${r.write_paths.join('`, `')}\` |`).join('\n')}

## 2. 事实红线（严禁 AI 幻觉）

- 所有对外产品参数、材质、认证、价格、交期与工程案例，**必须严格来自 \`COMPANY_TRUTH.md\` 的「已核实事实」**。
- \`COMPANY_TRUTH.md\` 中标为 \`[待核实]\` 的项严禁补全、猜测或写进官网、社媒与开发信。
- 对客户聊天记录、报价单、合同做内容提炼时，必须先脱敏（去除真实姓名、手机号、邮箱、订单号与私密底价）。
- 严禁把任何账号密码、API Key、Token、Cookie 写入 Markdown、JSON、源码或提交到 Git。

## 3. 安全模式与对外动作边界

- 默认处于 **\`DEMO / DRAFT ONLY\`（草稿与本地验证模式）**：所有社媒内容先发草稿箱、邮件先出草稿、官网先过本地构建与 Playwright 视觉验收。
- 公开发布、向真实客户发送开发信/私信、下单买域名、付费采购与不可逆删除，必须获得老板在当前任务范围内的明确授权。
- 固定公司浏览器（\`.browser/company-profile\`）同一时间只能由一个会话独占操作；提交结果不明时，先回读平台真实列表状态再决定是否重试，严禁盲目重发。

## 4. 自我进化（可选联动 \`byte-evolve\`）

- 每完成一次真实样例测试或踩到一个新坑，在 \`.opc/LESSONS.md\` 记下根因与修法，并把可机械核对的规则沉淀进脚本或对应岗位手册。

---

${REPAIR_PROTOCOL}
`
}

function renderCompanyTruth(profile, modeConfig) {
  const verified = (profile.verified_facts && profile.verified_facts.length)
    ? profile.verified_facts.map(f => `- [已核实] ${f}`).join('\n')
    : '- [待补充] 请在老板确认后补充 3 条真实产品卖点与实测参数'
  const pending = (profile.pending_facts && profile.pending_facts.length)
    ? profile.pending_facts.map(f => `- [待核实] ${f}`).join('\n')
    : '- [待核实] 阶梯报价 / MOQ / 认证证书编号 / 精确交期'

  return `# ${profile.company_name} · 公司事实基线库（COMPANY_TRUTH.md）

> 唯一事实权威：任何文案、独立站、社媒帖子与开发信**只能引用「已核实」条目**，严禁把「待核实」项当作事实对外宣传。

## 基本资料

- **公司/品牌中文名**：${profile.company_name}
- **品牌英文名**：${profile.company_name_en || profile.brand_slug}
- **业务模式**：${modeConfig.label} (\`${profile.business_mode}\`)
- **核心产品描述**：${profile.product_summary}
- **目标市场与客户**：${profile.target_market}
- **支持语言**：${(profile.languages || modeConfig.default_languages).join(', ')}
- **拟用域名**：${profile.preferred_domain || `${profile.brand_slug}.${profile.has_hk_entity ? 'hk' : 'com'}`}
- **官方联系邮箱**：${profile.contact_email || `sales@${profile.preferred_domain || `${profile.brand_slug}.com`}`}
- **现有素材与账号现状**：${profile.existing_assets || '暂无补充'}

## 已核实事实（可对外使用）

${verified}

## 待核实信息（AI 严禁杜撰，需老板后续确认）

${pending}
`
}

function renderRoleDoc(role, profile, targetDir) {
  return `# 岗位手册：${role.title}（\`${role.id}\`）

- **所属项目**：${profile.company_name}（\`${targetDir}\`）
- **核心职责**：${role.owns}
- **唯一写域**：\`${role.write_paths.join('`, `')}\`（禁止越界修改其他岗位文件）

## 接单标准动作

1. 先读根目录 \`AGENTS.md\` 与本文件；按需读取 \`COMPANY_TRUTH.md\` 和本次任务单 \`tasks/<TASK_ID>/dispatch.md\`。
2. 核对当前工具可用性（命令行 / 固定浏览器 / 建站脚本），缺项时优先按 \`AGENTS.md\` 的 L1 自愈循环自行解决。
3. 将全部产物落盘至授权写域，并在 \`tasks/<TASK_ID>/${role.id}/receipt.md\` 写明：产物路径、执行命令与退出码、视觉截图/回读证据、自愈记录与 L3 人工需求。
4. 通过 Byte Bridge 原生回报或回复总控验收口令，绝不口头宣称“已完成”而不附真实证据。
`
}

function renderOnboarding(profile, modeConfig, roles, targetDir) {
  const domainAdvice = profile.has_hk_entity ? modeConfig.domain_strategy.hk_entity : modeConfig.domain_strategy.general_global
  const channelLines = modeConfig.channels
    .map(ch => `| **${ch.priority}** | ${ch.name} | ${ch.difficulty} | ${ch.fit_reason} |`)
    .join('\n')

  return `# ${profile.company_name} · WorkBuddy 多会话入职与上线指南（ONBOARDING.md）

欢迎来到你的一人公司！这份指南帮你 5 分钟把 **${roles.length} 个 AI 员工会话**连成一支真正运转的团队。

## 一、你的定制商业蓝图摘要

- **业务类型**：${modeConfig.label}
- **独立站方案**：${profile.need_website ? `已生成苹果级独立站脚手架（\`site/\`，预设皮肤：\`${profile.site_preset || modeConfig.site_preset}\`）` : '暂不建站（可随时在对话里说“帮我补建苹果风独立站”开启）'}
- **域名与部署推荐**：${domainAdvice.registrar} → ${domainAdvice.dns_and_hosting}（建议后缀：\`${domainAdvice.primary_tld}\`）
- **企业邮箱建议**：${modeConfig.email_strategy.recommended}
- **首发日常工作流**：${profile.primary_daily_workflow}

### 推荐渠道优先级（按产品相关性与上手难度排序）

| 优先级 | 渠道 | 难度 | 推荐理由 |
| --- | --- | --- | --- |
${channelLines}

---

## 二、在 WorkBuddy 中开启 ${roles.length} 个固定会话（引导开窗，零配置复用免费模型）

1. **当前正在对话的窗口就是 \`0-${roles[0]?.title || '总控'}\`（已就位，无需重开）**。
2. 只需在 **WorkBuddy** 左上角点 **「新建任务」** → 左下角 **「选择分组」** 选中 \`${targetDir}\`，用同样方法再开 **${Math.max(roles.length - 1, 1)} 个员工窗口**，分别重命名并把下面对应开场白贴进去（Codex / Claude Code / Antigravity 用户同理打开同一项目目录）：

${roles
  .map(
    (r, idx) => `### 会话 ${idx}${idx === 0 ? '（当前窗口）' : ''}：\`${idx}-${r.title}\`（岗位 ID：\`${r.id}\`）

\`\`\`text
本会话承担「${profile.company_name}」一人公司的【${r.title}（${r.id}）】岗位。
请读取：
1. ${targetDir}/AGENTS.md
2. ${targetDir}/roles/${r.id}.md
只在任务需要时读取 COMPANY_TRUTH.md 与具体任务单。
请确认你的职责、允许写域和当前可用工具；先不要擅自公开发布或启动后台任务，回复“已就位”等待派单。
\`\`\`
`
  )
  .join('\n')}

## 三、日常怎么跨对话协作

1. **首选默认 · 引导开窗 + 一句口令接力（零成本复用 WorkBuddy 免费模型）**：总控运行 \`workbuddy-dispatch.mjs dispatch\` 把任务写进 \`tasks/<TASK_ID>/dispatch.md\` 并给出 \`userGuide\` 接力指引，你把那 **1 句短口令**贴给对应员工窗口；员工完成落盘回执后，回总控说一句 **「验收 \`<TASK_ID>\`」**，总控跑 \`verify\` 独立核验产物。
2. **进阶可选 · 自备 Key 后台独立执行**：如果配置了 DeepSeek/GLM/OpenAI API Key，可加 \`--mode subagent-api\` 由脚本直接在后台拉起隔离上下文员工。
3. **跨工具原生协作（Codex / Antigravity / DSH 等）**：若使用支持 \`byte-skills\` / \`byte-bridge\` 的客户端，总控可直接通过 \`byte-bridge\` 派单并回传验收。

## 四、后续每天只用这 3 句话指挥总控

- \`体检一下\` — 检查网站构建、门禁状态、登录态与待办任务
- \`今天干什么\` — 让总控梳理今日最值得推进的 3 件事
- \`把这个日常活做成流程\` — 随时把新的业务动作拆成长期 SOP
`
}

function renderStateMd(profile, modeConfig, roles) {
  const loginChecklist = [
    profile.need_website ? '- [ ] GitHub（托管网站源码与自动发布）' : null,
    profile.need_website ? '- [ ] Cloudflare（免费 Pages 全球托管 + DNS + 邮箱转发）' : null,
    profile.need_website ? `- [ ] 域名注册商（推荐：${(profile.has_hk_entity ? modeConfig.domain_strategy.hk_entity : modeConfig.domain_strategy.general_global).registrar}）` : null,
    ...modeConfig.channels.filter(c => c.id !== 'website' && c.priority !== 'P2').map(c => `- [ ] ${c.name}`)
  ]
    .filter(Boolean)
    .join('\n')

  return `# ${profile.company_name} · 运行状态台账（STATE.md）

> 总控维护的实时进度板；实际文件、命令退出码与截图证据优先于本文件文字。

## 7 阶段部署进度

- [x] Stage 1：商业画像访谈（\`company-profile.json\` 已校验）
- [x] Stage 2：蓝图与渠道矩阵诊断（模式：\`${profile.business_mode}\`）
- [x] Stage 3：多会话工作区初始化（${roles.length} 岗位已生成，待确认窗口握手）
- [ ] Stage 4：固定独立浏览器初始化与核心账号登录核验
- [ ] Stage 5：${profile.need_website ? '苹果级独立站定制、Playwright 视觉 QA、域名与 Cloudflare Pages 上线' : '跳过独立站（按需后续开启）'}
- [ ] Stage 6：首个日常业务 SOP 拆解落盘（\`workflows/\`）
- [ ] Stage 7：真实样例端到端闭环实测与门禁全绿（\`gate-check.mjs\`）

## 协作连接模式

- 默认客户端：\`${profile.client_harness || 'workbuddy'}\`
- 当前连接状态：工作区已就绪（支持 Byte Bridge 原生连接或 WorkBuddy 任务单双模）

## Stage 4 账号登录打卡表（固定浏览器 \`.browser/company-profile\`）

${loginChecklist}

## 已定制工作流（\`workflows/\`）

- 首个目标流水线：${profile.primary_daily_workflow}
`
}

function deriveShortZh(name) {
  const cleaned = String(name || '')
    .replace(/(?:有限责任公司|股份有限公司|有限公司|工作室|实业|實業|贸易|貿易|科技|建材|精密|工业|工業|集团|集團)+$/u, '')
    .trim()
  const base = cleaned || String(name || '').trim()
  return base.length > 6 ? base.slice(0, 6) : base
}

function deriveShortEn(name) {
  const cleaned = String(name || '')
    .replace(/\b(?:Co\.?,?\s*Ltd\.?|Limited|Inc\.?|Corp\.?|Industrial|Studio|Group)\b\.?/gi, '')
    .trim()
    .replace(/[,.\s]+$/, '')
  const base = cleaned || String(name || '').trim()
  return base.length > 18 ? base.slice(0, 18).trim() : base
}

function safeExcerpt(str, maxLen) {
  const clean = String(str || '').trim().replace(/\s+/g, ' ')
  if (clean.length <= maxLen) return clean
  const cut = clean.slice(0, maxLen)
  const sp = cut.lastIndexOf(' ')
  return (sp > Math.floor(maxLen * 0.5) ? cut.slice(0, sp) : cut).replace(/[,.;:(\[/]+$/, '').trim()
}

function generateSiteConfig(profile, modeConfig) {
  const preset = profile.site_preset || modeConfig.site_preset || 'industrial-precision'
  const domainClean = (profile.preferred_domain || `${profile.brand_slug}.${profile.has_hk_entity ? 'hk' : 'com'}`).replace(/^https?:\/\//, '').replace(/\/+$/, '')
  const email = profile.contact_email || `sales@${domainClean}`
  const nameEn = profile.company_name_en || profile.company_name
  const nameZh = profile.company_name
  const shortNameEn = deriveShortEn(nameEn)
  const shortNameZh = deriveShortZh(nameZh)
  const langs = Array.isArray(profile.languages) && profile.languages.length ? profile.languages : modeConfig.default_languages
  const facts = profile.verified_facts && profile.verified_facts.length ? profile.verified_facts : [profile.product_summary]
  const hasCjk = s => /[\u4e00-\u9fff]/.test(String(s || ''))
  const enSafe = (val, fallback) => (hasCjk(val) ? fallback : String(val || fallback))

  const summaryEn = enSafe(profile.product_summary, `${shortNameEn} product supply and direct technical correspondence.`)
  const marketEn = enSafe(profile.target_market, 'Regional & International Project Buyers')
  const fact0En = enSafe(facts[0], 'Core specification confirmed directly via project enquiry.')
  const fact1En = enSafe(facts[1] || facts[0], 'Application suitability and sample details confirmed upon request.')
  const fact2En = enSafe(facts[2], 'Direct email coordination from specification check to order discussion.')
  const taglineEn = summaryEn.toLowerCase().includes(shortNameEn.toLowerCase()) ? safeExcerpt(summaryEn, 96) : `${shortNameEn} — ${safeExcerpt(summaryEn, 80)}`

  const cfg = {
    brand: {
      nameEn,
      shortNameEn,
      nameZh,
      shortNameZh,
      nameHk: nameZh,
      shortNameHk: shortNameZh,
      tagline: `${taglineEn}|${nameZh} — ${profile.product_summary}|${nameZh} — ${profile.product_summary}`,
      domain: `https://${domainClean}`,
      email,
      location: `${marketEn}|${profile.target_market}|${profile.target_market}`,
      copyright: `© ${new Date().getFullYear()} ${nameEn}. All rights reserved.|© ${new Date().getFullYear()} ${nameZh}。保留所有權利。|© ${new Date().getFullYear()} ${nameZh}。保留所有权利。`
    },
    preset,
    themeOverrides: {
      accentDark: null,
      accentLight: null
    },
    languages: langs,
    analytics: {
      cloudflareBeaconToken: null
    },
    channels: {
      whatsapp: null,
      wechat: null,
      bookingUrl: null,
      formEndpoint: null
    },
    legal: {
      entityName: null,
      retentionNote: null
    },
    hero: {
      eyebrow: `${shortNameEn} · Official Direct Desk|${shortNameZh} · 官方直連|${shortNameZh} · 官方直连`,
      title: `${shortNameEn}. Direct specification supply.|${shortNameZh}，專注核心產品與技術對接。|${shortNameZh}，专注核心产品与技术对接。`,
      summary: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
      primaryCta: { label: 'Request Information|聯繫諮詢與索樣|联系咨询与索样', href: 'contact.html?sample=1' },
      secondaryCta: { label: 'Compare Series|對比產品系列|对比产品系列', href: 'compare.html' },
      stages: [
        {
          id: 'core',
          tab: 'Core Focus|核心產品|核心产品',
          code: 'SPEC-01 · OVERVIEW',
          image: null,
          headline: `${fact0En}|${facts[0]}|${facts[0]}`,
          detail: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
          metrics: [
            { label: 'Target Market|目標市場|目标市场', value: safeExcerpt(marketEn, 28) },
            { label: 'Mode|業務模式|业务模式', value: profile.business_mode.toUpperCase() },
            { label: 'Inquiry|溝通方式|沟通方式', value: 'Direct Email' }
          ]
        },
        {
          id: 'quality',
          tab: 'Quality Basis|品質依據|品质依据',
          code: 'SPEC-02 · BASIS',
          image: null,
          headline: `${fact1En}|${facts[1] || facts[0]}|${facts[1] || facts[0]}`,
          detail: `Published descriptions align strictly with confirmed records from ${shortNameEn}; project-specific parameters are confirmed in writing.|所有公開說明均依據 ${shortNameZh} 已確認資料，項目具體參數以書面確認為準。|所有公开说明均依据 ${shortNameZh} 已确认资料，项目具体参数以书面确认为准。`,
          metrics: [
            { label: 'Fact Basis|數據口徑|数据口径', value: 'Confirmed Records' },
            { label: 'Coordination|配合方式|配合方式', value: 'Direct Desk' },
            { label: 'Languages|語言支援|语言支持', value: langs.join(' / ') }
          ]
        },
        {
          id: 'delivery',
          tab: 'Direct Workflow|直連對接|直连对接',
          code: 'SPEC-03 · DESK',
          image: null,
          headline: `${fact2En}|${facts[2] || '從規格溝通到項目報價全流程電郵直連。'}|${facts[2] || '从规格沟通到项目报价全流程邮件直连。'}`,
          detail: 'Share project requirements directly by email so our team can review specifications and reply accordingly.|歡迎直接發送電郵說明工況與需求，由團隊直接評估與回覆。|欢迎直接发送邮件说明工况与需求，由团队直接评估与回复。',
          metrics: [
            { label: 'Channel|業務郵箱|业务邮箱', value: email },
            { label: 'Architecture|架構形態|架构形态', value: 'Static Multi-Page' },
            { label: 'Build|站點構建|站点构建', value: 'Static Build Ready' }
          ]
        }
      ]
    },
    billboards: [
      {
        id: 'core-billboard',
        title: `${shortNameEn} Core Series.|${shortNameZh} 核心主力系列|${shortNameZh} 核心主力系列`,
        tagline: `${fact0En}|${facts[0]}|${facts[0]}`,
        image: null,
        primaryUrl: 'products.html#prod-flagship',
        primaryLabel: 'Explore Specs|查看說明|查看说明',
        secondaryUrl: 'contact.html?sample=1',
        secondaryLabel: 'Request Info|索取資料|索取资料'
      },
      {
        id: 'custom-billboard',
        title: `${shortNameEn} Project Support.|${shortNameZh} 項目配合方案|${shortNameZh} 项目配合方案`,
        tagline: 'Confirmed around project specifications, sample evaluation, and schedule discussion.|依實際項目規格、樣品評測與排期需求通過電郵溝通確認。|依实际项目规格、样品评测与排期需求通过邮件沟通确认。',
        image: null,
        primaryUrl: 'products.html#prod-custom',
        primaryLabel: 'Explore Options|查看方案|查看方案',
        secondaryUrl: 'compare.html',
        secondaryLabel: 'Compare Series|系列對比|系列对比'
      }
    ],
    duets: [
      {
        url: 'compare.html',
        title: 'Compare options.|系列橫向對比|系列横向对比',
        desc: 'Review grade focus, application scope, and inquiry process side by side.|並排查看適用工況、定位差異與對接方式。|并排查看适用工况、定位差异与对接方式。',
        image: null,
        style: 'snow'
      },
      {
        url: 'support.html#strength',
        title: 'Documented basis.|書面依據與核對|书面依据与核对',
        desc: `${fact1En}|${facts[1] || facts[0]}|${facts[1] || facts[0]}`,
        image: null,
        style: 'coal'
      },
      {
        url: 'cases.html',
        title: 'Target applications.|目標應用場景|目标应用场景',
        desc: `${marketEn}|${profile.target_market}|${profile.target_market}`,
        image: null,
        style: 'full-tile'
      },
      {
        url: 'about.html',
        title: 'Direct communication.|直連技術溝通|直连技术沟通',
        desc: 'Discuss requirements directly with the team handling specifications.|直接與熟悉產品資料與對接流程的團隊溝通。|直接与熟悉产品资料与对接流程的团队沟通。',
        image: null,
        style: 'full-tile'
      }
    ],
    products: [
      {
        id: 'flagship',
        badge: 'Core Series|主力系列|主力系列',
        name: `${shortNameEn} Core Series|${shortNameZh} 主力系列|${shortNameZh} 主力系列`,
        summary: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
        image: null,
        material: safeExcerpt(fact0En, 44),
        sizeRange: 'Confirmed per enquiry',
        corrosion: 'Confirmed per project basis|依項目與材質核對|依项目与材质核对',
        bestFor: `${marketEn}|${profile.target_market}|${profile.target_market}`,
        highlights: facts.slice(0, 2).map(f => `${enSafe(f, `${shortNameEn} specification details confirmed via direct email.`)}|${f}|${f}`)
      },
      {
        id: 'custom',
        badge: 'Project Option|項目方案|项目方案',
        name: `${shortNameEn} Tailored Option|${shortNameZh} 按需對接方案|${shortNameZh} 按需对接方案`,
        summary: 'Configured around specific buyer requirements and technical communication by email.|依客戶具體要求與工況條件，透過電郵確認可行方案。|依客户具体要求与工况条件，通过邮件确认可行方案。',
        image: null,
        material: safeExcerpt(fact1En, 44),
        sizeRange: 'Per project specification',
        corrosion: 'Confirmed in writing|以書面參數為準|以书面参数为准',
        bestFor: 'Project Enquiries|項目諮詢與技術對接|项目咨询与技术对接',
        highlights: [
          'Direct specification review prior to formal quotation.|報價前先進行一對一規格與工況核對。|报价前先进行一对一规格与工况核对。',
          'Written confirmation without unverified claims.|僅提供可核實的書面說明，不做空泛承諾。|仅提供可核实的书面说明，不做空泛承诺。'
        ]
      },
      {
        id: 'pilot',
        badge: 'Sample Desk|樣品溝通|样品沟通',
        name: `${shortNameEn} Sample Evaluation|${shortNameZh} 樣品評測溝通|${shortNameZh} 样品评测沟通`,
        summary: 'Request physical sample availability and delivery details by email before project selection.|定型前可透過電郵諮詢實物樣品寄送安排與評測細節。|定型前可通过邮件咨询实物样品寄送安排与评测细节。',
        image: null,
        material: 'Confirmed per sample request',
        sizeRange: 'Sample evaluation',
        corrosion: 'Subject to sample batch|以實物樣品為準|以实物样品为准',
        bestFor: 'Consultant & Pre-Selection Review|顧問選型與現場目測評估|顾问选型与现场目测评估',
        highlights: [
          'Email your destination and application notes for sample confirmation.|發送電郵說明項目地點與用途即可核對寄樣細節。|发送邮件说明项目地点与用途即可核对寄样细节。',
          'Designed for technical inspection prior to bulk discussions.|便於大貨溝通前先完成工程現場實測評估。|便于大货沟通前先完成工程现场实测评估。'
        ]
      }
    ],
    scenarios: [
      {
        tag: 'Primary Market|核心市場|核心市场',
        title: `${marketEn}|${profile.target_market}|${profile.target_market}`,
        caption: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
        image: null
      },
      {
        tag: 'Sample Review|樣品評估|样品评估',
        title: 'Pre-Selection Evaluation|選型前實物評測|选型前实物评测',
        caption: 'Support consultant and contractor review with sample requests and direct technical correspondence.|支持項目方在選型階段先申請樣品並開展電郵技術核對。|支持项目方在选型阶段先申请样品并开展邮件技术核对。',
        image: null
      },
      {
        tag: 'Direct Desk|高效對接|高效对接',
        title: 'Structured Email Brief|結構化電郵對接|结构化邮件对接',
        caption: 'Keep project conditions, quantity, and destination aligned cleanly in one direct email thread.|透過結構化電郵明確項目工況、數量與目的地需求。|通过结构化邮件明确项目工况、数量与目的地需求。',
        image: null
      }
    ],
    insights: [
      {
        date: new Date().toISOString().slice(0, 10),
        tag: 'Product Note|產品筆記|产品笔记',
        title: `Pre-selection checklist for ${shortNameEn}|訂購前如何對接 ${shortNameZh} 項目規格|订购前如何对接 ${shortNameZh} 项目规格`,
        summary: 'Key questions to align with our team—application substrate, load assumptions, and sample destination—before requesting commercial terms.|整理自工程客戶在詢價前常需對齊的關鍵問題：應用部位、荷載工況與收樣目的地。|整理自工程客户在询价前常需对齐的关键问题：应用部位、荷载工况与收样目的地。'
      }
    ],
    support: {
      heroTitle: 'Direct Technical Support.|直接技術溝通|直接技术沟通',
      heroLead: 'Send your application conditions by email for tailored specification discussion and sample coordination.|透過電郵直接告知使用場景與需求，獲取規格對接與樣品溝通支援。|通过邮件直接告知使用场景与需求，获取规格对接与样品沟通支持。',
      keyMetricLabel: 'Published Basis|公開數據口徑|公开数据口径',
      keyMetricValue: 'Confirmed Only',
      keyMetricNote: `Descriptions reflect confirmed ${shortNameEn} records only; pricing, lead times, and project-specific metrics are confirmed separately by email.|僅展示 ${shortNameZh} 已確認資料；具體報價、交期與項目指標均透過電郵單獨書面確認。|仅展示 ${shortNameZh} 已确认资料；具体报价、交期与项目指标均通过邮件单独书面确认。`,
      audiences: [
        {
          icon: 'design',
          url: 'contact.html?stage=design',
          title: 'Specification Review|方案與規格溝通|方案与规格沟通',
          desc: 'Share project requirements and application environment directly with our desk.|直接與我們對接應用場景與項目基本要求。|直接与我们对接应用场景与项目基本要求。'
        },
        {
          icon: 'site',
          url: 'contact.html?stage=site',
          title: 'Application Notes|現場工況對接|现场工况对接',
          desc: 'Discuss installation sequence and site preparation notes directly via email.|針對現場施工階段的注意事項開展電郵溝通。|针对现场施工阶段的注意事项开展邮件沟通。'
        },
        {
          icon: 'supply',
          url: 'contact.html?sample=1',
          title: 'Samples & Quotations|樣品與項目詢價|样品与项目询价',
          desc: 'Enquire about sample availability and project pricing tailored to your destination.|依項目實際範圍諮詢樣品安排與報價事宜。|依项目实际范围咨询样品安排与报价事宜。'
        }
      ]
    },
    about: {
      intro: `${nameEn} focuses on accurate product communication and direct correspondence.|${nameZh} 專注於如實產品溝通與直接技術對接。|${nameZh} 专注于如实产品沟通与直接技术对接。`,
      coverLight: null,
      coverDark: null,
      pillars: [
        { num: '01', title: 'Confirmed Facts Only|只講已確認事實|只讲已确认事实', body: `${fact0En}|${facts[0]}|${facts[0]}` },
        { num: '02', title: 'Direct Communication|直接電郵溝通|直接邮件沟通', body: 'Correspondence goes directly to the team handling specifications and samples.|電郵資訊直達負責規格對接與樣品協調的團隊。|邮件信息直达负责规格对接与样品协调的团队。' },
        { num: '03', title: 'Written Confirmation|書面條款確認|书面条款确认', body: 'Project quantities, pricing, and delivery schedules are confirmed case by case in writing.|項目數量、報價與供貨排期均按具體訂單書面確認。|项目数量、报价与供货排期均按具体订单书面确认。' }
      ]
    },
    faqs: [
      [
        'How can we confirm sample availability before selection?|選型前如何確認樣品寄送安排？|选型前如何确认样品寄送安排？',
        'Email us your project location, application notes, and recipient details so we can confirm sample options directly.|請透過電郵告知項目地區、應用部位與收件資訊，我們將直接核對樣品安排。|请通过邮件告知项目地区、应用部位与收件信息，我们将直接核对样品安排。'
      ],
      [
        'How are pricing and delivery schedules confirmed?|項目報價與供貨週期如何確認？|项目报价与供货周期如何确认？',
        'Use the Contact page to send your project scope and destination so we can provide written confirmation via our official email.|請在聯絡頁面填寫項目需求與目的地，透過官方業務郵箱獲取書面報價與交期確認。|请在联系页面填写项目需求与目的地，通过官方业务邮箱获取书面报价与交期确认。'
      ]
    ]
  }
  return `// Auto-generated by solo-company scaffold from company-profile.json\n// Edit this file and run: node src/build.mjs && node tools/check-build.mjs\nexport default ${JSON.stringify(cfg, null, 2)}\n`
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  if (!args.profile) {
    console.error('Usage: node scripts/scaffold-company.mjs --profile <company-profile.json> [--target <output-dir>] [--skip-site-build]')
    process.exit(2)
  }

  const profilePath = resolve(args.profile)
  const profile = JSON.parse(readFileSync(profilePath, 'utf8'))
  const errors = validateProfile(profile)
  if (errors.length) {
    console.error('INVALID company-profile.json:\n' + errors.map(e => '  - ' + e).join('\n'))
    process.exit(1)
  }

  const targetDir = resolve(args.target || resolveDefaultProjectDir(profile.brand_slug))

  const modeConfig = MATRIX.business_modes[profile.business_mode]
  const roles = buildRoles(modeConfig, Number(profile.session_count))

  // Create directory skeleton
  for (const sub of ['', 'roles', 'tasks', 'workflows', 'ledgers', 'research', 'content', 'assets', '.opc']) {
    ensureDir(join(targetDir, sub))
  }

  // Non-destructive write helper: preserves user-edited state/ledgers/lessons unless --force is passed
  const writeSafe = (rel, content) => {
    const p = join(targetDir, rel)
    if (args.force || !existsSync(p)) writeFileSync(p, content, 'utf8')
  }

  writeFileSync(join(targetDir, 'company-profile.json'), JSON.stringify(profile, null, 2) + '\n', 'utf8')
  writeSafe('.gitignore', '.browser/\n.env\n.env.*\n.qa-report/\nnode_modules/\n.DS_Store\n')
  writeSafe('AGENTS.md', renderAgentsMd(profile, modeConfig, roles))
  writeSafe('COMPANY_TRUTH.md', renderCompanyTruth(profile, modeConfig))
  writeSafe('STATE.md', renderStateMd(profile, modeConfig, roles))
  writeSafe('ONBOARDING.md', renderOnboarding(profile, modeConfig, roles, targetDir))
  writeSafe('tasks/handoff-card.template.md', HANDOFF_TEMPLATE)
  writeSafe(
    'ledgers/leads.md',
    `# 客户线索与跟进台账（leads.md）\n\n| 日期 | 客户/公司 | 公开来源 | 需求痛点 | 联系方式（无则留空） | 当前状态 | 下次跟进 |\n| --- | --- | --- | --- | --- | --- | --- |\n`
  )
  writeSafe(
    'ledgers/content-ledger.md',
    `# 内容与发布防重台账（content-ledger.md）\n\n| 内容ID | 日期 | 主题 | 目标渠道 | 状态（本地/草稿/已发布） | 真实回读链接/截图路径 |\n| --- | --- | --- | --- | --- | --- |\n`
  )
  writeSafe(
    '.opc/LESSONS.md',
    `# 实战踩坑与自进化记录（LESSONS.md）\n\n> 每次触发 L1 自愈循环或被老板纠正后，把根因和已验证解法记录于此，供后续任务复用。\n`
  )
  writeSafe('.opc/repair-log.json', JSON.stringify({ schema_version: 1, entries: [] }, null, 2) + '\n')
  writeSafe(
    '.workbuddy-project.json',
    JSON.stringify(
      {
        schema: 1,
        slug: profile.brand_slug,
        name: profile.company_name,
        path: targetDir,
        workbuddyGroupHint: `opc-${profile.brand_slug}`,
        updatedAt: new Date().toISOString()
      },
      null,
      2
    ) + '\n'
  )

  for (const role of roles) {
    writeSafe(join('roles', `${role.id}.md`), renderRoleDoc(role, profile, targetDir))
  }
  execFileSync(process.execPath, [join(REPO_ROOT, 'scripts/workbuddy-dispatch.mjs'), 'init-team', '--project', targetDir], {
    stdio: 'ignore'
  })

  // Scaffold Apple-grade website cleanly without clobbering user's site.config.mjs or assets/photos/
  if (profile.need_website) {
    const siteDest = join(targetDir, 'site')
    const starterRoot = join(REPO_ROOT, 'templates/apple-site-starter')
    const cfgPath = join(siteDest, 'site.config.mjs')
    if (args.force || !existsSync(cfgPath)) {
      cpSync(starterRoot, siteDest, { recursive: true })
      writeFileSync(cfgPath, generateSiteConfig(profile, modeConfig), 'utf8')
    } else {
      // Upgrade only locked engine dirs/files while preserving site.config.mjs & assets/photos/
      for (const engineSub of ['desk', 'src', 'tools', '.github']) {
        const srcSub = join(starterRoot, engineSub)
        if (existsSync(srcSub)) cpSync(srcSub, join(siteDest, engineSub), { recursive: true, force: true })
      }
      if (existsSync(join(starterRoot, 'README.md'))) {
        cpSync(join(starterRoot, 'README.md'), join(siteDest, 'README.md'), { force: true })
      }
    }
    if (!args.skipSiteBuild) {
      execFileSync(process.execPath, [join(siteDest, 'src/build.mjs')], { stdio: 'inherit' })
    }
  }

  // Ensure git repository initialized so workspace edits can always be diffed/rolled back
  if (!existsSync(join(targetDir, '.git'))) {
    try {
      execFileSync('git', ['init', '-q'], { cwd: targetDir, stdio: 'ignore' })
    } catch {}
  }

  console.log(`\nScaffolded one-person company "${profile.company_name}" (${roles.length} sessions, mode=${profile.business_mode}, force=${args.force}) -> ${targetDir}`)
}

main()
