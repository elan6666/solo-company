---
name: byte-company-team
description: 部署一人公司跨对话协作体系（WorkBuddy 优先）：自动集成 byte-skills（byte-bridge / byte-team / byte-workflow / byte-evolve），创建 1 总控 + N 员工的岗位手册、写域隔离与交接回执；当原生桥接未就绪时自动降级为同目录任务单双模协作。
metadata:
  origin: byte-company
  version: "1.0.0"
  primary_client: workbuddy
---

# Byte Company Team · 多会话跨对话协作部署

本技能负责把单人单窗口的 AI 升级成**职责清晰、写域隔离、证据可验收的一人公司团队**，直接复用 [`byte-skills`](https://github.com/elan6666/byte-skills) 作为多 Agent 协作内核，并针对 **WorkBuddy** 新手做了零门槛封装。

## 1. 先检查并安装 `byte-skills`（如缺失）

1. 检查 `~/.workbuddy/skills/byte-bridge` 或 `~/.agents/skills/byte-bridge` 是否已存在。
2. 如未安装，优先引导或执行安装：
   ```bash
   # 如果使用 byte-company 的 install.sh，带上 --with-byte 会一并装好 byte-skills
   # 单独补充安装：
   git clone https://github.com/elan6666/byte-skills.git ~/.byte-skills-src
   cd ~/.byte-skills-src && ./install.sh --target ~/.workbuddy/skills --target ~/.agents/skills --bridge
   ```
3. 如果本机 Node 版本低于 24.15 或缺少网络导致 `byte-bridge` 暂不可用，**不要卡死阻塞新手**，按下方「模式 B：WorkBuddy 文件降级双模」继续推进，并在 `STATE.md` 记录当前协作模式。

## 2. 一键生成多岗位工作区

确保已有 `company-profile.json` 后，调用确定性脚手架脚本生成全套协作文件（不要让弱模型手敲 10 份零散文档）：

```bash
node "$BC_ROOT/scripts/scaffold-company.mjs" --profile "<项目目录>/company-profile.json" --target "<项目目录>"
```

脚本会自动创建：
- `AGENTS.md`：全团队共用的铁律（事实边界、写域隔离、视觉优先、L1–L3 自愈协议）
- `COMPANY_TRUTH.md`：公司事实基线库（区分已核实与 `[待核实]`）
- `roles/*.md`：每个会话的独立岗位手册（推荐 4 会话：1 总控 `lead` + 3 专职员工）
- `ONBOARDING.md`：给新手的傻瓜式开窗入职指南（含每个会话直接复制粘贴的开场指令）
- `STATE.md`、`ledgers/leads.md`、`ledgers/content-ledger.md`、`tasks/`、`workflows/`

## 3. 两种协作连接模式（自动探测，无缝切换）

### 模式 A：Byte Bridge 原生跨会话派单（推荐）
- 适用环境：已安装 `byte-bridge` 且当前客户端（如 Codex / Claude Code / DSH / OpenCode / ZCode 或已接入原生收件箱的 WorkBuddy 会话）支持 Bridge 握手。
- 步骤：
  1. 在总控会话与各员工会话中分别打开 `<项目目录>`，按 `ONBOARDING.md` 粘贴对应岗位开场指令。
  2. 运行 `python3 ~/.workbuddy/skills/byte-bridge/scripts/bridge.py doctor` 与 `preflight` 核查连通性。
  3. 总控通过 `byte-bridge` 发送任务单路径（只传短摘要 + 任务单路径，不把整篇历史聊天塞给员工），员工完成后回报产物路径、命令退出码与截图证据，总控独立复核后推进下一步。
  4. 可选开启 `byte-workbench` 可视化看板（`http://127.0.0.1:4318`），查看像素工位和每个任务的真实证据。

### 模式 B：WorkBuddy 共享目录 + 标准交接卡（零依赖降级兜底）
- 适用环境：新手刚装好 WorkBuddy 尚未跑通原生 Bridge 进程，或 Windows/受限网络环境。
- 步骤（体验同样丝滑，100% 稳定）：
  1. 在 **WorkBuddy** 点击左上角「新建任务」→ 输入框左下角「选择分组」选中 `<项目目录>`（如 `~/WorkBuddy/opc-<slug>`），然后新建 **4 个固定会话窗口**，分别重命名为 `0-总控`、`1-<员工1>`、`2-<员工2>`、`3-<员工3>`。
  2. 将 `ONBOARDING.md` 里对应的 6 行开场白分别粘贴给各窗口，让每个员工回报一次“已读取 `AGENTS.md` + 岗位手册 + 当前可用工具”。
  3. 派单时：总控自动把结构化任务单写入 `tasks/<TASK_ID>/dispatch.md`，并给老板吐出**一行极短复制口令**（例如：`接单 tasks/TASK-001/dispatch.md，完成后写回执并自检`）。
  4. 老板把这 1 句话贴给对应员工窗口；员工执行完后把结果写进 `tasks/<TASK_ID>/<role>/receipt.md`；老板只需回总控说一句 `验收 TASK-001`，总控立即独立检查文件与门禁退出码并推进下一步！

## 4. 铁律：防止多会话打架

- **写域隔离**：只有总控能改 `AGENTS.md`、`STATE.md`、`COMPANY_TRUTH.md`；每个员工只写自己岗位手册授权的目录和自己的 `tasks/<TASK_ID>/<role>/`。
- **单浏览器串行锁**：同一时间只允许一个会话操作固定公司浏览器或同一平台账号，防止抢焦点与重复提交。
- **独立验收**：员工说“完成了”不算完成；总控必须亲自核对磁盘文件存在性、检查脚本退出码和视觉截图后，才能将任务记为 `verified`。
