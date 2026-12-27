# 多会话跨对话协作部署（`team-deploy`）

本手册负责把单人单窗口的 AI 升级成**职责清晰、写域隔离、证据可验收的一人公司团队**。本项目与 Byte 彼此独立，跨会话协作层选择性**调用外部 [`byte-skills`](https://github.com/elan6666/byte-skills) 作为多 Agent 工作流引擎**；未安装时则自动使用 WorkBuddy 共享目录双模协作。

## 1. 检查或安装外部工作流引擎 `byte-skills`（可选）

1. 检查 `~/.workbuddy/skills/byte-bridge` 或 `~/.agents/skills/byte-bridge` 是否已存在。
2. 如希望启用原生跨会话工作流派单，可安装外部依赖 `byte-skills`：
   ```bash
   # 如果使用 solo-company 的跨平台安装器，带上 --with-byte 会一并装好外部 byte-skills
   node install.mjs --with-byte   # 或 macOS/Linux 下: ./install.sh --with-byte
   # 单独补充安装：
   git clone https://github.com/elan6666/byte-skills.git ~/.byte-skills-src
   cd ~/.byte-skills-src && ./install.sh --target ~/.workbuddy/skills --target ~/.agents/skills --bridge
   ```
3. 如果暂未安装 `byte-skills`（或本机 Node 版本低于 24.15 / 网络受限），**不要卡死阻塞新手**，直接走下方「模式 B：WorkBuddy 共享目录双模」，并在 `STATE.md` 记录当前协作模式。

## 2. 一键生成多岗位工作区

确保已有 `company-profile.json` 后，调用确定性脚手架脚本生成全套协作文件（不要让弱模型手敲 10 份零散文档）：

```bash
node "$SOLO_ROOT/scripts/scaffold-company.mjs" --profile "<项目目录>/company-profile.json" --target "<项目目录>"
```

脚本会自动创建：
- `AGENTS.md`：全团队共用的铁律（事实边界、写域隔离、视觉优先、L1–L3 自愈协议）
- `COMPANY_TRUTH.md`：公司事实基线库（区分已核实与 `[待核实]`）
- `roles/*.md`：每个会话的独立岗位手册（推荐 4 会话：1 总控 `lead` + 3 专职员工）
- `ONBOARDING.md`：给新手的傻瓜式开窗入职指南（含每个会话直接复制粘贴的开场指令）
- `STATE.md`、`ledgers/leads.md`、`ledgers/content-ledger.md`、`tasks/`、`workflows/`

## 3. 两种原生引擎 + 三模 WorkBuddy 跨对话调度（自动探测，无缝切换）

### 模式 A：Byte Bridge 原生跨会话派单（支持 Codex / DSH / Antigravity / ZCode）
- 适用环境：已安装 `byte-bridge` 且当前客户端属于支持原生 Bridge 路由的桌面/CLI 应用。
- 步骤：
  1. 在总控会话与各员工会话中分别打开 `<项目目录>`，按 `ONBOARDING.md` 粘贴对应岗位开场指令。
  2. 运行 `python3 ~/.workbuddy/skills/byte-bridge/scripts/bridge.py doctor` 与 `preflight` 核查连通性。
  3. 总控通过 `byte-bridge` 发送任务单路径，员工完成后回报产物路径、命令退出码与截图证据，总控独立复核后推进下一步。

### 模式 B：WorkBuddy 引导开窗协作与后台可选模式（`scripts/workbuddy-dispatch.mjs`）
由于 WorkBuddy 原生对话内不开放跨窗口新建/发消息接口，**默认推荐由总控引导老板自己在 WorkBuddy 里按同一分组开出 4 个窗口并用 1 句口令接力**（100% 稳定、直接复用 WorkBuddy 免费内置模型）：

1. **首选默认 · `--mode handoff`（引导开窗 + 一句口令接力，推荐）**：
   - 初始化时在 WorkBuddy：当前窗口即 **`0-总控`**；总控引导老板点击左上角「新建任务」→ 左下角「选择分组」选中 `<项目目录>`，再开出另外 3 个员工窗口（`1-<岗位>`、`2-<岗位>`、`3-<岗位>`），按 `ONBOARDING.md` 各自发一次开场白即可。
   - 日常派单时，总控先跑命令生成 `tasks/<TASK_ID>/dispatch.md` 并输出 `userGuide`（指明切到哪个窗口、贴哪 1 句短口令）；老板贴过去等员工写完回执，再回总控说一句 `验收 <TASK_ID>`：
   ```bash
   node "$SOLO_ROOT/scripts/workbuddy-dispatch.mjs" dispatch \
     --project "<项目目录>" --task TASK-001 --role content_media \
     --title "客户问答转英文博客" --input-file "<素材路径>" --mode handoff
   ```
2. **进阶可选 · `--mode subagent-api`（纯后台独立上下文员工）**：
   - 当老板自备了 `~/.config/deepseek/api.key`（或 `glm`/`openai`）且希望零切窗、全后台直跑时选用：脚本直接为目标角色开启独立上下文并严格限定只写 `tasks/<TASK_ID>/<role>/`。
   ```bash
   node "$SOLO_ROOT/scripts/workbuddy-dispatch.mjs" dispatch \
     --project "<项目目录>" --task TASK-001 --role content_media \
     --title "客户问答转英文博客" --input-file "<素材路径>" \
     --mode subagent-api --provider deepseek
   ```
3. **独立验单（无论哪一种模式，强制执行）**：
   ```bash
   node "$SOLO_ROOT/scripts/workbuddy-dispatch.mjs" verify --project "<项目目录>" --task TASK-001 --role content_media
   ```

## 4. 铁律：防止多会话打架

- **写域隔离**：只有总控能改 `AGENTS.md`、`STATE.md`、`COMPANY_TRUTH.md`；每个员工只写自己岗位手册授权的目录和自己的 `tasks/<TASK_ID>/<role>/`。
- **单浏览器串行锁**：同一时间只允许一个会话操作固定公司浏览器或同一平台账号，防止抢焦点与重复提交。
- **独立验收**：员工说“完成了”不算完成；总控必须亲自核对磁盘文件存在性、检查脚本退出码和视觉截图后，才能将任务记为 `verified`。
