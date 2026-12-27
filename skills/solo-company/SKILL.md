---
name: solo-company
description: Use when the user wants to bootstrap, customize, or operate an AI one-person company in natural language (especially in WorkBuddy, or compatible harnesses). Handles business intake & routing, multi-session team setup (optionally calling Byte Skills as workflow engine), isolated browser login checklists, Apple-grade static site generation, domain & Cloudflare Pages launch, dynamic daily task decomposition, autonomous L1 repair loops, automatic GitHub update checks, and sanitized GitHub Issue feedback submission.
metadata:
  origin: solo-company
  version: "2.0.0"
  primary_client: workbuddy
---

# Solo Company

独立的一人公司全自动部署与经营入口：用户无需记任何子命令，只需在 WorkBuddy（或兼容客户端）输入 `/solo-company` 或用大白话提需求，你按意图按需加载对应的 `references/` 手册并执行确定性脚本；跨对话协作与工作流调度可按需调用外部 [`byte-skills`](https://github.com/elan6666/byte-skills) 作为底层引擎。

> **弱模型/新手防崩第一铁律**：不靠拍脑袋硬写。路由查矩阵、工作区用脚手架生成、建站只改配置文件、完成靠脚本退出码 `0` 与视觉截图证明。

## 定位 `$SOLO_ROOT`（首次执行先跑对应系统这一行，纯 Node 零 Python 依赖）

- macOS / Linux (`bash` / `zsh`):
```bash
SOLO_ROOT=$(node -e "const fs=require('fs'),os=require('os'),p=require('path');const f=['.workbuddy/skills/.solo-company-install.json','.agents/skills/.solo-company-install.json'].map(x=>p.join(os.homedir(),x)).find(fs.existsSync);console.log(f?JSON.parse(fs.readFileSync(f,'utf8')).sourceRepo:'.')")
echo "SOLO_ROOT=$SOLO_ROOT"
```

- Windows (`PowerShell`):
```powershell
$SOLO_ROOT = node -e "const fs=require('fs'),os=require('os'),p=require('path');const f=['.workbuddy/skills/.solo-company-install.json','.agents/skills/.solo-company-install.json'].map(x=>p.join(os.homedir(),x)).find(fs.existsSync);console.log(f?JSON.parse(fs.readFileSync(f,'utf8')).sourceRepo:'.')"
Write-Host "SOLO_ROOT=$SOLO_ROOT"
```

## 自动检查更新（每次调用 `/solo-company` 先跑一次，6 小时缓存、离线不阻塞）

```bash
node "$SOLO_ROOT/scripts/self-update.mjs" --check
```

- 若返回 `status: "update_available"`：先用 **1 句话**提示用户“检测到 `solo-company` 在 GitHub 有新版本（`currentCommit -> latestCommit`），回复‘更新’即可同步”，然后**立即继续处理当前用户的原本请求**。
- 若返回 `up_to_date` 或 `offline_skipped`：静默忽略，绝不打断或阻塞当前任务。

## 自然语言意图路由表（按需加载，不要一次全读）

| 用户大概说什么（自然语言） | 加载哪份参考 | 立即执行什么 |
| --- | --- | --- |
| “帮我从零搭一人公司 / 做外贸/内销/批发” | [访谈问卷](references/questionnaire.md) + 下方 7 阶段流程 | 分 2 轮提问 → 查 `routing-matrix.json` → `workbuddy-project.mjs` + `scaffold-company.mjs` |
| “帮我建多会话协作 / 设 4 个员工 / 怎么派单” | [多会话协作部署](references/team-deploy.md) | 跑 `workbuddy-dispatch.mjs init-team`，默认引导用户按分组开 4 窗 + 一句口令接力（`handoff`；可选 `subagent-api`）并 `verify` 验单 |
| “帮我准备固定浏览器 / 要登哪些账号” | [固定浏览器与账号托管](references/browser-auth.md) | 跑 `browser-init.mjs` → 按蓝图出 P0→P1 登录打卡表 → 人工登录后截图核验 |
| “帮我做一个苹果风官网 / 改产品内容 / 换皮肤 / 压实拍图” | [苹果级独立站设计包](references/apple-site.md) | 改 `site/site.config.mjs` 与 `assets/photos/`（先跑 `optimize-photos.mjs`），禁改排版源码 → 用 `repair-runner.mjs` 跑构建与视觉验收 + `truth-lint.mjs` 核验事实 |
| “把这篇文章/问答总结发到独立站” | [苹果级独立站设计包](references/apple-site.md) | 用 `add-insight.mjs --project <dir> --site <dir>/site --json <article.json>` 安全去重写入、校验并记台账（禁手改 JS） |
| “帮我取名查域名 / 配 Cloudflare / 体检线上域名邮箱” | [域名、CF 与邮箱](references/domain-cloudflare.md) | 买前 `domain-check.mjs` → 买后 CF `Full (strict)` + Pages → 跑 `site-live-check.mjs` 查 HTTPS/安全头/MX/SPF/DKIM/DMARC |
| “把【某种日常工作】做成自动流程 / 发博客/上架/找客户” | [通用任务拆解器](references/taskflow-decomposer.md) | 用 5 步通用拆解公式动态生成 `workflows/<slug>.md`（默认草稿模式 + 机械验收） |
| “跑个真实样例测试 / 刚才报错了怎么办” | [防甩锅自愈循环](references/repair-loop.md) | 用 `repair-runner.mjs` 强制留痕 `.opc/repair-log.json`，L1 内部修 3–4 轮重跑，最后用 `gate-check.mjs --stage all` 验收 |
| “体检一下” | — | 跑 `gate-check.mjs --project <dir> --stage all` + 检查浏览器与协作状态，5 行汇报 |
| “今天干什么” | — | 读 `STATE.md`、`ledgers/*.md` 与 `tasks/`，推荐今日最高优先级 3 件事等拍板 |
| “更新 solo-company / 检查更新 / 拉取最新版” | [更新与问题反馈](references/update-and-feedback.md) | 跑 `self-update.mjs --apply` 拉取 GitHub 最新版并同步技能目录，汇报新增提交 |
| “反馈问题 / 提 Issue / 更新并反馈 / 报错提交给作者” | [更新与问题反馈](references/update-and-feedback.md) | 先 `self-update.mjs --apply` → 引导注册 GitHub & 点 Star → 总结脱敏问题跑 `collect-feedback.mjs` → 用户确认后提交 GitHub Issue |

---

## 完整从零部署：7 阶段推进流

当用户说“帮我从零搭一个一人公司”时，按以下 7 阶段依次推进，每阶段收尾向用户简要汇报进度：

1. **Stage 1 · 分轮访谈（[questionnaire.md](references/questionnaire.md)）**：最多问 2 轮大白话（生意类型、产品与目标市场、会话数默认 **4 个**、是否要独立站 + 1 件最想自动化日常活、品牌名/香港主体/2–3 条硬事实）。不追问、不编造未确认事实。
2. **Stage 2 · 定制蓝图**：读取 `$SOLO_ROOT/templates/business-matrices/routing-matrix.json`，匹配 `business_mode`、`product_attribute` 和 `session_count`，向用户展示《一人公司定制蓝图》（推荐媒体优先级、岗位分工、苹果皮肤、域名策略），获确认后落盘 `<项目目录>/company-profile.json`（符合 `company-profile.schema.json`）。
3. **Stage 3 · 自动在 WorkBuddy 创建项目并部署协作（[team-deploy.md](references/team-deploy.md)）**：
   - 未指定目录时默认建在 `~/WorkBuddy/opc-<brand_slug>`：
     ```bash
     PROJECT_DIR="$HOME/WorkBuddy/opc-<brand_slug>"
     node "$SOLO_ROOT/scripts/workbuddy-project.mjs" --slug "<brand_slug>" --name "<公司名>" --target "$PROJECT_DIR"
     node "$SOLO_ROOT/scripts/scaffold-company.mjs" --profile "$PROJECT_DIR/company-profile.json" --target "$PROJECT_DIR"
     node "$SOLO_ROOT/scripts/gate-check.mjs" --project "$PROJECT_DIR" --stage stage3
     ```
   - 如尚未绑定分组，提示老板在 WorkBuddy 左下角点「选择分组」选中 `$PROJECT_DIR`。
4. **Stage 4 · 固定浏览器与首批登录（[browser-auth.md](references/browser-auth.md)）**：初始化独立 Profile 浏览器，引导老板亲自完成 P0 账号登录与验证码并截图回读。
5. **Stage 5 · 苹果级官网与域名上线（[apple-site.md](references/apple-site.md) + [domain-cloudflare.md](references/domain-cloudflare.md)）**：如 `need_website=true`，查可用域名、编辑 `site/site.config.mjs`、跑 `src/build.mjs` + `check-build.mjs` + `qa-playwright.mjs --screenshots`、引导 GitHub → Cloudflare Pages 与域名邮箱配置。
6. **Stage 6 · 定制专属日常 SOP（[taskflow-decomposer.md](references/taskflow-decomposer.md)）**：把用户的 `primary_daily_workflow` 拆成 `workflows/<slug>.md`。
7. **Stage 7 · 真实样例端到端闭环测试（[repair-loop.md](references/repair-loop.md)）**：拿用户 1 份真实小素材按 `demo_draft` 模式跑通全链路，运行 `gate-check.mjs --project "$PROJECT_DIR" --stage all` 退出码 `0` 后，把新经验沉淀到 `.opc/LESSONS.md`。

## 绝对红线（贯穿全部日常与部署）

- **不瞎编事实**：产品参数、认证、交期、价格必须来自 `COMPANY_TRUTH.md` 已核实条目；未知一律标 `[待核实]`。
- **不遇错甩锅**：常规技术/构建/脚本/排版问题必须先走 L1 自愈循环（3–5 轮不同假设尝试），禁止碰报错就叫新手自己修。
- **不越权外发**：测试阶段默认 `DEMO / DRAFT ONLY`；登录验证码、域名/采买付款、首次公开外发或群发真实客户邮件必须由老板亲自操作或明确授权。
- **不存明文凭据**：严禁将密码、API Key、Token、Cookie 写入 Markdown、JSON、源码或 Git 仓库。
