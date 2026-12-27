# Solo Company · 新手一键部署 AI 一人公司套件

> **独立项目 · 类似 `/byte-do` 的单一自然语言入口 `/solo-company`**，主打 **WorkBuddy**，同时兼容 Codex / Claude Code / Antigravity 等支持 `SKILL.md` 的 Agent 客户端。
> 定位清晰：**`solo-company` 本身是独立的一人公司部署与经营套件；跨对话协作与工作流调度层选择性调用外部项目 [`byte-skills`](https://github.com/elan6666/byte-skills) 作为底层引擎。**
> 核心理念：**强模型预先做好“轨道、审美模具与代码门禁” → 即使是轻量级模型，也能听懂你一句自然语言，带零基础新手从零搭起一套可稳定运转的多会话一人公司。**

---

## 为什么做这个项目？

新手小白刚接触 AI Agent 时通常卡在 4 件事：
1. **不知道 Agent 能干什么**，对着输入框不知从何问起；
2. **模型不够强**，让它自由建站就做成廉价模板，遇到一点报错就甩锅“请你自己手动解决”；
3. **单会话上下文很快爆掉**，既要做产品调研、又要写博客、又要改网站和发社媒，全糊在一起；
4. **不懂域名、Cloudflare、企业邮箱和浏览器登录态隔离**，光基础环境就把人劝退。

`solo-company` 把真实跑通的外贸旗舰独立站（Apple-Aligned 设计系统 + HKDNR/Cloudflare 部署）、固定独立浏览器托管、防甩锅自愈循环与可插拔跨会话工作流（调用外部 [`byte-skills`](https://github.com/elan6666/byte-skills) 或 WorkBuddy 共享目录双模）全部封装成**单一自然语言入口 + 零框架脚手架 + 确定性校验脚本**。

---

## 一分钟快速上手（WorkBuddy 首选）

### 1. 一键安装技能包（Windows / macOS / Linux 通用）

只需 **Git** 和 **Node.js 22+**（无需 Python）：

```bash
git clone https://github.com/elan6666/solo-company.git
cd solo-company
node install.mjs --with-byte --with-qa
```

> - 默认自动安装到 **WorkBuddy (`~/.workbuddy/skills/solo-company`)** 和通用 **`~/.agents/skills/solo-company`**；
> - `--with-qa` 会自动安装 `playwright-core`，让全新电脑可直接跑多视口浏览器视觉 QA；
> - `--with-byte` 可选同时安装外部跨对话工作流依赖 `byte-skills`（不带也可用 WorkBuddy 引导开窗双模独立运行）；macOS/Linux 也可继续使用 `./install.sh`。

### 2. 用一句自然语言直接召唤 `/solo-company`

在 WorkBuddy 新建对话，只需输入 `/solo-company` 再用大白话说明你想干什么（无需记忆任何子命令或技能名称，内部按意图自动路由）：

- **从零搭整套一人公司（一键启动词）**：
```text
/solo-company 帮我从零定制并部署我的一人公司。
请按 7 阶段流程一步步带我做：先问我核心问题做商业诊断，自动帮我在 WorkBuddy 下创建项目目录并在里面完成全部构建，再帮我部署多会话协作、固定浏览器账号登录、苹果风独立站与域名部署，最后把我的日常工作拆成可执行流程并拿真实样例跑通验收。遇到常规技术报错请按防甩锅自愈循环自己先修，只有涉及登录验证码、付款或对外公开发布时再叫我。
```
- **日常高频自然语言口令**：
  - `/solo-company 帮我查一下品牌名有哪些 .hk 或 .com 域名能注册，推荐注册商和 Cloudflare 部署方案`
  - `/solo-company 帮我用苹果风脚手架做一个三语外贸官网并跑完视觉检查`
  - `/solo-company 把我每天“客户微信提问 → 脱敏写英文博客 → 发 LinkedIn 草稿”做成可复用 SOP`
  - `/solo-company 体检一下` / `/solo-company 今天干什么`
  - `/solo-company 更新`（拉取 GitHub 最新版并同步技能；平时每次调用 `/solo-company` 也会自动静默检查更新，6 小时本地缓存、离线不阻塞）

### 3. 遇到使用问题？一键更新并提交反馈（GitHub Issue）

在 GitHub 上给作者报错或提建议统一叫 **Issue**（不需要会写代码或提 PR）。如果跑流程卡住了，直接把下面整段复制发给当前对话，AI 会先自动更新到 GitHub 最新版，再引导你注册/登录 GitHub 并给本项目点个 **Star**，最后自动汇总脱敏报错并提交 Issue：

```text
更新 https://github.com/elan6666/solo-company.git ，/solo-company 反馈问题：请先拉取最新版本并同步技能；如果问题还存在，请总结我刚才遇到的报错、复现步骤和排查记录（自动脱敏隐藏隐私），引导我注册 GitHub 并给仓库点个 Star，再整理生成 GitHub Issue 让我确认后提交。
```

> 说明：提交过程会自动隐藏本地路径、邮箱、手机号与密钥；本机已登录 `gh` 时确认后直发，未登录时自动生成一键预填的浏览器 Issue 链接。

---

## 7 阶段全自动部署全景

```mermaid
flowchart LR
    S1["1. 分轮商业访谈<br/>产品/模式/会话数"] --> S2["2. 确定性蓝图诊断<br/>渠道推荐+岗位映射"]
    S2 --> S3["3. 跨对话协作部署<br/>Byte Bridge / 双模接力"]
    S3 --> S4["4. 固定浏览器托管<br/>独立Profile+登录打卡"]
    S4 --> S5["5. 苹果级官网+域名<br/>静态站+Playwright QA+CF"]
    S5 --> S6["6. 通用任务拆解器<br/>任意日常活动态变SOP"]
    S6 --> S7["7. 真实样例压测<br/>防甩锅循环+硬门禁"]
```

### 单一入口 + 8 份按需参考手册 (`skills/solo-company/`)

只有一个暴露给用户的入口 [`solo-company`](skills/solo-company/SKILL.md)，底层 8 份手册由 Agent 按自然语言意图按需加载（不爆上下文）：

| 模块 / 参考手册 | 职责 | 解决什么痛点 |
| --- | --- | --- |
| [`SKILL.md`](skills/solo-company/SKILL.md) + [`questionnaire.md`](skills/solo-company/references/questionnaire.md) | 唯一入口、意图路由与分轮访谈 | 2 轮大白话问卷 + 查固定路由矩阵输出定制蓝图（外贸 B2B / 跨境 B2C / 国内批发 / 国内零售） |
| [`team-deploy.md`](skills/solo-company/references/team-deploy.md) | 跨对话多会话协作部署 | 调用外部 `byte-skills` 工作流（默认 4 会话：1 总控 + 3 员工），支持原生 Byte Bridge 与 WorkBuddy 共享目录双模降级 |
| [`browser-auth.md`](skills/solo-company/references/browser-auth.md) | 固定独立浏览器与账号托管 | 独立 Chrome Profile 隔离日常浏览器，分批登录打卡 + 视觉截图验收 + 密码绝不落盘 |
| [`apple-site.md`](skills/solo-company/references/apple-site.md) | 全方面苹果级独立站经验包 | 6 大 Apple-Aligned 设计维度 + 3 套行业皮肤 + 零框架 Node SSG + Playwright 多视口视觉 QA |
| [`domain-cloudflare.md`](skills/solo-company/references/domain-cloudflare.md) | 域名查重、CF 部署与企业邮箱 | DNS + HKIRC `.hk` whois + RDAP 查域名、HKDNR/CF/GoDaddy 选型、CF Pages CI 与 SPF/DKIM/DMARC |
| [`taskflow-decomposer.md`](skills/solo-company/references/taskflow-decomposer.md) | 通用任务拆解器（Meta-Skill） | 不写死业务，把“客户对话→博客→社媒”“实拍图→改图→上架”等任意日常活拆成带闸门的可复用 SOP |
| [`repair-loop.md`](skills/solo-company/references/repair-loop.md) | 防甩锅自愈循环与端到端压测 | L1 常规报错内部自愈（3–5 轮预算）、L2 优雅降级、仅 L3 硬人类边界暂停 + `gate-check.mjs` 退出码卡关 |
| [`update-and-feedback.md`](skills/solo-company/references/update-and-feedback.md) | 自动更新与 GitHub Issue 反馈 | 每次调用自动检更（缓存+离线安全）、一键 `git pull` 同步、引导注册/点 Star、自动脱敏汇总并提交 GitHub Issue |

---

## 全方面「苹果级独立站」为什么弱模型也能一次做好？

脚手架位于 [`templates/apple-site-starter/`](templates/apple-site-starter/)，全面脱敏抽离自真实外贸旗舰官网：

1. **排版与动效全面锁定，Agent 只做配置微调**：全站 8 个内容页（含 `privacy.html` 零追踪隐私条款页）+ `404.html` 及自动预渲染多语言子目录（`zh-cn/`、`zh-hk/`）的排版栅格、52px 磨砂顶栏 Flyout 导航、站内三语搜索弹窗、`IntersectionObserver` 渐显、视差缩放与 `compare.html` 交互换列已全部固化。用户 Agent **无需手写任何 CSS/JS 动效**，只需修改 `site.config.mjs`（支持 `preset` 三套皮肤、`themeOverrides` 主色微调、`shortNameZh` 小屏短名、可选 `analytics.cloudflareBeaconToken` 零 Cookie 统计、`channels` WhatsApp/微信/预约直连/`formEndpoint` 在线表单及零 Cookie UTM 透传），并可用 `tools/optimize-photos.mjs` 压缩实拍图、`scripts/add-insight.mjs` 安全发博客。
2. **6 大专业设计维度 + 生产上线基建开箱内置**：昼夜自适应切换（07:00 浅 / 19:00 深 + `.day-pair` 图组）、中英繁光学排版与负字距紧排、全宽视觉视差 Billboard、2×2 双联大图网格、Keynote 居中 Hero 与交互式产品拆解台、横向场景画廊、交互对比矩阵、Support 支援页、手风琴 FAQ、以及自动生成的 `_headers` 安全头、`_redirects`、`favicon.svg`、真实 `1200×630` PNG 社媒封面 `og-card.png`、`hreflang` 全语种 `sitemap.xml` 与 `Organization / ItemList / FAQPage` JSON-LD 结构化数据。
3. **零外部框架依赖 + Cloudflare Pages 免费上线**：纯 Node.js 生成独立静态产物，推送 GitHub 自动通过 `.github/workflows/pages.yml` 部署到全球 CDN，并可运行 `scripts/site-live-check.mjs` 一键核验线上 HTTPS、安全头、`robots/sitemap` 与企业邮箱 `MX / SPF / DKIM / DMARC`。
4. **代码级事实约束与多视口门禁**：
   - `node tools/check-build.mjs`：拦截重复 ID、断链、多语言与 `hreflang` 缺失、假 PNG 封面、`insights` 重复文章、暴露 `Pending Verification`/`[待核实]` 占位词、以及 `TODO / Lorem ipsum / undefined / @qq.com` 等脏内容；
   - `node scripts/truth-lint.mjs`：对照 `COMPANY_TRUTH.md` 拦截未经核实的认证/报价/交期与未脱敏联系方式；
   - `node tools/qa-playwright.mjs --screenshots`：在桌面 `1440×900`、平板 `820×1180`、手机 `390×844` / `320×667`、预渲染语言页与 UTM 透传等 **13 组视口与 7 项实时交互**下真实渲染验收，验证 0 溢出、0 裂图、0 告警。

---

## 仓库目录与常用工具命令

```text
solo-company/
├── .github/ISSUE_TEMPLATE/          # GitHub Bug 反馈与功能建议 Issue 模板
├── install.mjs                      # 跨平台一键安装器（Windows/macOS/Linux 通用，支持 --with-qa / --with-byte / --check）
├── install.sh                       # macOS/Linux 安装器包装脚本（调用 install.mjs）
├── skills/
│   └── solo-company/                # 唯一自然语言入口 SKILL.md + references/ (8份按需手册)
├── templates/
│   ├── business-matrices/           # 四象限渠道/岗位路由矩阵 + company-profile Schema
│   ├── company-workspace/           # 防甩锅协议、交接卡模板与示例画像
│   └── apple-site-starter/          # 通用苹果级静态官网脚手架 + optimize-photos + Playwright QA + CF Pages CI
├── scripts/
│   ├── workbuddy-project.mjs        # 自动识别 ~/WorkBuddy 并创建/绑定一人公司工作区
│   ├── scaffold-company.mjs         # 非破坏生成/升级多会话工作区 + 独立站初始化 + 自动 git init
│   ├── workbuddy-dispatch.mjs       # 跨对话派单与独立验单（引导开窗口令接力 handoff 默认 / 可选 subagent-api）
│   ├── add-insight.mjs              # 博客/洞察安全上站器（相似度去重 + truth-lint + 写台账 + 失败自动回滚）
│   ├── truth-lint.mjs               # 可执行事实口径与脱敏 Linter（拦截未核实认证/报价/交期与隐私泄露）
│   ├── ledger-log.mjs               # 内容与线索台账确定性追加/去重器
│   ├── repair-runner.mjs            # 代码级 L1/L3 自愈执行包装器（强制记录 .opc/repair-log.json）
│   ├── domain-check.mjs             # RDAP + DNS + HKIRC whois 在线查域名可用性与注册商建议
│   ├── site-live-check.mjs          # 已上线域名 HTTPS、安全头、SEO 文件与企业邮箱 MX/SPF/DKIM/DMARC 体检
│   ├── browser-init.mjs             # 独立 Profile 固定公司浏览器拉起/检查 + 单浏览器并发锁
│   ├── self-update.mjs              # 自动检查 GitHub 更新（6 小时缓存/离线安全）与一键拉取同步技能
│   ├── collect-feedback.mjs         # GitHub/Star 引导、隐私自动脱敏诊断采集与双通道 Issue 提交
│   ├── gate-check.mjs               # 全阶段机械硬门禁（exit 0 才算过关，含台账/事实/凭据防泄露扫描）
│   └── selftest.mjs                 # 自动化端到端回归测试
└── evals/
    └── run-weak-model-eval.py       # 轻量/廉价模型模拟新手压力测试脚本
```

本地验证命令：

```bash
npm test                                                         # 跑全量自动化自测（3种生意模式 + 3套皮肤 + 安全门禁）
node scripts/domain-check.mjs mybrand --hk true                  # 在线查 .hk/.com 域名可用性与注册商建议
node scripts/scaffold-company.mjs --profile templates/company-workspace/sample-profile-export-b2b.json --target /tmp/demo-opc
node scripts/gate-check.mjs --project /tmp/demo-opc --stage stage5
```

---

## 轻量模型真实压测验证

已使用纯轻量级非思考模型 `deepseek-flash` 扮演 3 类典型新手（外贸 B2B 港企工厂 / 跨境 B2C 宠物用品 / 国内 B2B 工程批发）跑完 [`evals/run-weak-model-eval.py`](evals/run-weak-model-eval.py)：
- 商业模式路由、行业皮肤匹配、未核实事实防幻觉保留、工作区脚手架生成、苹果风静态官网构建及全量 `gate-check.mjs`：**3/3 案例全绿通过**；
- 故障自愈测试（注入违禁个人邮箱与 `TODO` 构建报错）：精准定级 L1、定位源配置 `site.config.mjs` 并重跑构建验证，**零甩锅**；
- 苹果级官网脚手架经 Playwright 13 组视口/昼夜主题/中英繁（含预渲染中文子目录）矩阵 + 7 项实时交互核验：**0 溢出、0 裂图、0 告警**。

---

## 外部工作流依赖与许可

- 跨对话协作与工作流引擎（可选调用）：[elan6666/byte-skills](https://github.com/elan6666/byte-skills)（独立仓库，按需集成）
- 开源协议：[MIT](LICENSE)
