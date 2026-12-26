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
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--profile') args.profile = argv[++i]
    else if (argv[i] === '--target') args.target = argv[++i]
    else if (argv[i] === '--skip-site-build') args.skipSiteBuild = true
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

  const summaryEn = enSafe(profile.product_summary, `${shortNameEn} verified product supply and direct technical coordination.`)
  const marketEn = enSafe(profile.target_market, 'Global & Regional Buyers')
  const fact0En = enSafe(facts[0], 'Verified specification data ([Pending Verification])')
  const fact1En = enSafe(facts[1] || facts[0], 'Batch inspection & specification matching ([Pending Verification])')
  const fact2En = enSafe(facts[2], 'Direct communication from specification check to order delivery.')

  const cfg = {
    brand: {
      nameEn,
      shortNameEn,
      nameZh,
      shortNameZh,
      nameHk: nameZh,
      shortNameHk: shortNameZh,
      tagline: `${shortNameEn} — ${summaryEn}|${nameZh} — ${profile.product_summary}|${nameZh} — ${profile.product_summary}`,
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
      bookingUrl: null
    },
    legal: {
      entityName: null,
      retentionNote: null
    },
    hero: {
      eyebrow: `${shortNameEn} · Official Direct Desk|${shortNameZh} · 官方直連|${shortNameZh} · 官方直连`,
      title: `${shortNameEn}. Built around verified standards.|${shortNameZh}，以可核驗標準打造核心產品。|${shortNameZh}，以可核验标准打造核心产品。`,
      summary: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
      primaryCta: { label: 'Request a Sample|索取樣品與資料|索取样品与资料', href: 'contact.html?sample=1' },
      secondaryCta: { label: 'Compare Series|對比產品系列|对比产品系列', href: 'compare.html' },
      stages: [
        {
          id: 'core',
          tab: 'Core Advantage|核心優勢|核心优势',
          code: 'SPEC-01 · VERIFIED',
          image: null,
          headline: `${fact0En}|${facts[0]}|${facts[0]}`,
          detail: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
          metrics: [
            { label: 'Target Market|目標市場|目标市场', value: marketEn.slice(0, 26) },
            { label: 'Mode|業務模式|业务模式', value: profile.business_mode.toUpperCase() },
            { label: 'Inquiry|響應方式|响应方式', value: 'Direct Email' }
          ]
        },
        {
          id: 'quality',
          tab: 'Quality Control|品質核驗|品质核验',
          code: 'SPEC-02 · QC',
          image: null,
          headline: `${fact1En}|${facts[1] || facts[0]}|${facts[1] || facts[0]}`,
          detail: `Every published specification is traceable to ${shortNameEn} verified records ([Pending Verification] marked where unconfirmed).|所有公開參數均源自 ${shortNameZh} 已核實資料，未確認項目明確標註「待核實」。|所有公开参数均源自 ${shortNameZh} 已核实资料，未确认项目明确标注“待核实”。`,
          metrics: [
            { label: 'Fact Source|數據口徑|数据口径', value: 'Verified Only' },
            { label: 'Customization|合作方式|合作方式', value: 'Direct Desk' },
            { label: 'Support|語言支援|语言支持', value: langs.join(' / ') }
          ]
        },
        {
          id: 'delivery',
          tab: 'Direct Workflow|直連交付|直连交付',
          code: 'SPEC-03 · DELIVERY',
          image: null,
          headline: `${fact2En}|${facts[2] || '從規格核對到交付全程直連溝通。'}|${facts[2] || '从规格核对到交付全程直连沟通。'}`,
          detail: `Share your requirements directly with our team via email for accurate quotations and sample confirmation.|歡迎直接發送電郵說明需求，獲取精準報價與樣品確認。|欢迎直接发送邮件说明需求，获取精准报价与样品确认。`,
          metrics: [
            { label: 'Channel|官方郵箱|官方邮箱', value: email },
            { label: 'Hosting|全球加速|全球加速', value: 'Cloudflare' },
            { label: 'Status|站點狀態|站点状态', value: 'Verified Ready' }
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
        primaryLabel: 'Explore Specs|查看規格|查看规格',
        secondaryUrl: 'contact.html?sample=1',
        secondaryLabel: 'Request Sample|索取樣品|索取样品'
      },
      {
        id: 'custom-billboard',
        title: `${shortNameEn} Tailored Option.|${shortNameZh} 按需定制方案|${shortNameZh} 按需定制方案`,
        tagline: 'Configured around buyer requirements, sample confirmation, and schedule.|依客戶具體規格、樣品核驗與交期節奏進行定向配合。|依客户具体规格、样品核验与交期节奏进行定向配合。',
        image: null,
        primaryUrl: 'products.html#prod-custom',
        primaryLabel: 'Explore Specs|查看規格|查看规格',
        secondaryUrl: 'compare.html',
        secondaryLabel: 'Compare Series|系列對比|系列对比'
      }
    ],
    duets: [
      {
        url: 'compare.html',
        title: 'Compare systems.|系統橫向對比|系统横向对比',
        desc: 'Put verified grade, sizing, and application side by side.|並排對照已核實等級、規格範圍與適用工況。|并排对照已核实等级、规格范围与适用工况。',
        image: null,
        style: 'snow'
      },
      {
        url: 'support.html#strength',
        title: 'Verified testing.|實測品質驗證|实测品质验证',
        desc: `${fact1En}|${facts[1] || facts[0]}|${facts[1] || facts[0]}`,
        image: null,
        style: 'coal'
      },
      {
        url: 'cases.html',
        title: 'Field applications.|實際應用場景|实际应用场景',
        desc: `${marketEn}|${profile.target_market}|${profile.target_market}`,
        image: null,
        style: 'full-tile'
      },
      {
        url: 'about.html',
        title: 'Direct engineering.|工程直連配合|工程直连配合',
        desc: 'Talk straight to the technical team handling your requirements.|由熟悉規格與交付標準的團隊直接溝通回覆。|由熟悉规格与交付标准的团队直接沟通回复。',
        image: null,
        style: 'full-tile'
      }
    ],
    products: [
      {
        id: 'flagship',
        badge: 'Flagship|旗艦主力|旗舰主力',
        name: `${shortNameEn} Core Series|${shortNameZh} 主力系列|${shortNameZh} 主力系列`,
        summary: `${summaryEn}|${profile.product_summary}|${profile.product_summary}`,
        image: null,
        material: fact0En.slice(0, 42),
        sizeRange: 'Standard & Custom Options',
        corrosion: 'Verified Per Batch|依實測批次核驗|依实测批次核验',
        bestFor: `${marketEn}|${profile.target_market}|${profile.target_market}`,
        highlights: facts.slice(0, 2).map(f => `${enSafe(f, `${shortNameEn} verified production standard ([Pending Verification])`)}|${f}|${f}`)
      },
      {
        id: 'custom',
        badge: 'Custom|定制方案|定制方案',
        name: `${shortNameEn} Tailored Option|${shortNameZh} 按需定制系列|${shortNameZh} 按需定制系列`,
        summary: 'Configured around specific buyer requirements, packaging standards, and project schedules.|依客戶具體規格、包裝標準與交期要求進行定向匹配。|依客户具体规格、包装标准与交期要求进行定向匹配。',
        image: null,
        material: fact1En.slice(0, 42),
        sizeRange: 'Per Buyer Specification',
        corrosion: 'Documented On Request|按需提供檢測口徑|按需提供检测口径',
        bestFor: 'Repeat & Project Orders|項目採購與長期合作|项目采购与长期合作',
        highlights: [
          'Direct confirmation before sampling or production.|打樣或生產前提供一對一規格核對。|打样或生产前提供一对一规格核对。',
          'Transparent communication without middle-layer distortion.|去中間化直連溝通，資訊準確透明。|去中间化直连沟通，信息准确透明。'
        ]
      },
      {
        id: 'pilot',
        badge: 'Pilot Pack|試單套裝|试单套装',
        name: `${shortNameEn} Evaluation Kit|${shortNameZh} 評測樣品套裝|${shortNameZh} 评测样品套装`,
        summary: 'Low-friction sample and evaluation package to verify real quality before scaling up.|低門檻實物樣品評測包，先驗品質再放大批量合作。|低门槛实物样品评测包，先验品质再放大批量合作。',
        image: null,
        material: 'Identical Production Grade',
        sizeRange: 'Sample Assortment',
        corrosion: 'Same Standard As Bulk|與大貨同標準|与大货同标准',
        bestFor: 'First-Time Quality Verification|首次合作打樣驗貨|首次合作打样验货',
        highlights: [
          'Fast dispatch coordination via direct email.|電郵確認收件細節後快速安排寄送。|邮件确认收件细节后快速安排寄送。',
          'Ideal for internal testing and client approval.|便於採購與終端客戶內部實測驗收。|便于采购与终端客户内部实测验收。'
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
        tag: 'Quality Proof|品質核驗|品质核验',
        title: 'Sample-First Evaluation|先樣後貨驗證|先样后货验证',
        caption: 'Evaluate actual workmanship, material consistency, and packing quality before bulk commitments.|在大貨下單前先透過實物樣品確認工藝、材質一致性與包裝表現。|在大货下单前先通过实物样品确认工艺、材质一致性与包装表现。',
        image: null
      },
      {
        tag: 'Direct Desk|高效協同|高效协同',
        title: 'Fast Specification Matching|快速規格對接|快速规格对接',
        caption: 'One clear technical contact point shortens back-and-forth from weeks to hours.|單一技術商務窗口對接，大幅壓縮跨區溝通週期。|单一技术商务窗口对接，大幅压缩跨区沟通周期。',
        image: null
      }
    ],
    insights: [
      {
        date: new Date().toISOString().slice(0, 10),
        tag: 'Product Note|產品筆記|产品笔记',
        title: `How to evaluate ${shortNameEn} before ordering|訂購前如何評估 ${shortNameZh} 核心規格|订购前如何评估 ${shortNameZh} 核心规格`,
        summary: 'Key verified selection factors summarized from real buyer questions before requesting samples or pricing.|結合真實買家在索樣與詢價前最常關注的核心維度整理而成。|结合真实买家在索样与询价前最常关注的核心维度整理而成。'
      }
    ],
    support: {
      heroTitle: 'Direct Technical Support.|直接技術支援|直接技术支持',
      heroLead: 'Send your application conditions by email for tailored specification guidance and sample confirmation.|透過電郵直接告知使用場景與需求，獲取規格對接與樣品確認支援。|通过邮件直接告知使用场景与需求，获取规格对接与样品确认支持。',
      keyMetricLabel: 'Primary Verified Proof|核心實測口徑|核心实测口径',
      keyMetricValue: 'Verified',
      keyMetricNote: `Traceable to ${shortNameEn} verified records; commercial pricing and lead times are confirmed directly by email ([Pending Verification] noted where applicable).|源自 ${shortNameZh} 已核實資料；具體報價與交期依實際訂單透過電郵確認。|源自 ${shortNameZh} 已核实资料；具体报价与交期依实际订单通过邮件确认。`,
      audiences: [
        {
          icon: 'design',
          url: 'contact.html?stage=design',
          title: 'Specification Review|方案與規格溝通|方案与规格沟通',
          desc: 'Share requirements and operating environment directly with our technical desk.|直接與我們對接核心指標與實際工況要求。|直接与我们对接核心指标与实际工况要求。'
        },
        {
          icon: 'site',
          url: 'contact.html?stage=site',
          title: 'Application Guidance|應用與驗收指導|应用与验收指导',
          desc: 'Clear preparation and verification guidance aligned with your project schedule.|配合項目現場節奏提供實操檢查與驗收建議。|配合项目现场节奏提供实操检查与验收建议。'
        },
        {
          icon: 'supply',
          url: 'contact.html?sample=1',
          title: 'Samples & Quotes|實物樣品與報價|实物样品与报价',
          desc: 'Request physical evaluation samples before placing bulk commercial orders.|先申請實物樣品評測，確認滿意後再推進批量訂單。|先申请实物样品评测，确认满意后再推进批量订单。'
        }
      ]
    },
    about: {
      intro: `${nameEn} focuses on verified product quality, clear communication, and reliable long-term supply.|${nameZh} 專注於可核驗的產品品質、透明溝通與長期穩定交付。|${nameZh} 专注于可核验的产品品质、透明沟通与长期稳定交付。`,
      coverLight: null,
      coverDark: null,
      pillars: [
        { num: '01', title: 'Verified Facts Only|只講已核實事實|只讲已核实事实', body: `${fact0En}|${facts[0]}|${facts[0]}` },
        { num: '02', title: 'Direct Communication|直接高效溝通|直接高效沟通', body: 'Speak directly with the responsible team for specifications, samples, and scheduling.|直接對接核心團隊確認規格、樣品與排期。|直接对接核心团队确认规格、样品与排期。' },
        { num: '03', title: 'Consistent Execution|穩定一致交付|稳定一致交付', body: 'Clear confirmation checklists from initial sample evaluation through repeat orders.|從首輪打樣到長期返單均以標準核對表保證品質一致。|从首轮打样到长期返单均以标准核对表保证品质一致。' }
      ]
    },
    faqs: [
      [
        'Can we evaluate samples before placing a larger order?|大貨下單前可以先申請樣品評測嗎？|大货下单前可以先申请样品评测吗？',
        'Yes. Email us your target specifications, quantity, and destination so we can confirm sample options directly.|可以。請透過電郵發送目標規格、數量與收件地區，我們將直接與您確認樣品安排。|可以。请通过邮件发送目标规格、数量与收件地区，我们将直接与您确认样品安排。'
      ],
      [
        'How do we receive an accurate quote?|如何獲取精準報價？|如何获取精准报价？',
        'Use the Contact page to send your product requirements and target timeline directly to our official email.|請在聯絡頁面填寫產品規格與期望交期，直接發送至我們的官方業務郵箱即可。|请在联系页面填写产品规格与期望交期，直接发送至我们的官方业务邮箱即可。'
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

  // Write canonical files
  writeFileSync(join(targetDir, 'company-profile.json'), JSON.stringify(profile, null, 2) + '\n', 'utf8')
  writeFileSync(join(targetDir, '.gitignore'), '.browser/\n.env\n.env.*\n.qa-report/\nnode_modules/\n.DS_Store\n', 'utf8')
  writeFileSync(join(targetDir, 'AGENTS.md'), renderAgentsMd(profile, modeConfig, roles), 'utf8')
  writeFileSync(join(targetDir, 'COMPANY_TRUTH.md'), renderCompanyTruth(profile, modeConfig), 'utf8')
  writeFileSync(join(targetDir, 'STATE.md'), renderStateMd(profile, modeConfig, roles), 'utf8')
  writeFileSync(join(targetDir, 'ONBOARDING.md'), renderOnboarding(profile, modeConfig, roles, targetDir), 'utf8')
  writeFileSync(join(targetDir, 'tasks/handoff-card.template.md'), HANDOFF_TEMPLATE, 'utf8')
  writeFileSync(
    join(targetDir, 'ledgers/leads.md'),
    `# 客户线索与跟进台账（leads.md）\n\n| 日期 | 客户/公司 | 公开来源 | 需求痛点 | 联系方式（无则留空） | 当前状态 | 下次跟进 |\n| --- | --- | --- | --- | --- | --- | --- |\n`,
    'utf8'
  )
  writeFileSync(
    join(targetDir, 'ledgers/content-ledger.md'),
    `# 内容与发布防重台账（content-ledger.md）\n\n| 内容ID | 日期 | 主题 | 目标渠道 | 状态（本地/草稿/已发布） | 真实回读链接/截图路径 |\n| --- | --- | --- | --- | --- | --- |\n`,
    'utf8'
  )
  writeFileSync(
    join(targetDir, '.opc/LESSONS.md'),
    `# 实战踩坑与自进化记录（LESSONS.md）\n\n> 每次触发 L1 自愈循环或被老板纠正后，把根因和已验证解法记录于此，供后续任务复用。\n`,
    'utf8'
  )
  writeFileSync(join(targetDir, '.opc/repair-log.json'), JSON.stringify({ schema_version: 1, entries: [] }, null, 2) + '\n', 'utf8')
  writeFileSync(
    join(targetDir, '.workbuddy-project.json'),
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
    ) + '\n',
    'utf8'
  )

  for (const role of roles) {
    writeFileSync(join(targetDir, 'roles', `${role.id}.md`), renderRoleDoc(role, profile, targetDir), 'utf8')
  }
  execFileSync(process.execPath, [join(REPO_ROOT, 'scripts/workbuddy-dispatch.mjs'), 'init-team', '--project', targetDir], {
    stdio: 'ignore'
  })

  // Scaffold Apple-grade website if requested
  if (profile.need_website) {
    const siteDest = join(targetDir, 'site')
    cpSync(join(REPO_ROOT, 'templates/apple-site-starter'), siteDest, { recursive: true })
    writeFileSync(join(siteDest, 'site.config.mjs'), generateSiteConfig(profile, modeConfig), 'utf8')
    if (!args.skipSiteBuild) {
      execFileSync(process.execPath, [join(siteDest, 'src/build.mjs')], { stdio: 'inherit' })
    }
  }

  console.log(`\nScaffolded one-person company "${profile.company_name}" (${roles.length} sessions, mode=${profile.business_mode}) -> ${targetDir}`)
}

main()
