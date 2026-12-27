# 自动更新与问题反馈（`update-and-feedback`）

本手册规范两件事：
1. **每次调用 `/solo-company` 自动检查更新**（带本地 6 小时缓存、离线零阻塞）；
2. **用户遇到问题或想提改进建议时，一键先更新 GitHub → 引导注册 GitHub & 点 Star → 自动脱敏汇总问题 → 提交 GitHub Issue**（提交反馈在 GitHub 上叫 **Issue**，不需要新手自己写代码提 PR）。

---

## 分支 A：仅更新项目（“检查更新 / 更新 solo-company”）

运行确定性脚本从 `https://github.com/elan6666/solo-company.git` 拉取最新版本并同步本机技能目录：

```bash
node "$SOLO_ROOT/scripts/self-update.mjs" --apply
```

- 脚本会先检查 `git status`：如果工作区干净，自动执行 `git pull --ff-only origin main` 并调用 `install.mjs` 同步技能；如果用户本地有未提交修改，返回 `dirty_working_tree`（退出码 `3`）并安全暂停，绝不覆盖用户文件。
- 更新完成后向用户汇报：`beforeCommit -> afterCommit` 与新增的提交列表 `newCommits`。

---

## 分支 B：遇到问题一键更新 + 提交 GitHub Issue（5 步标准流程）

当用户输入类似 `更新 https://github.com/elan6666/solo-company.git ，/solo-company 反馈问题` 或抱怨使用报错时，严格按以下 5 步执行：

### 第 1 步 · 先拉取最新 GitHub 代码看是否已修复
```bash
node "$SOLO_ROOT/scripts/self-update.mjs" --apply
```
- 如果确实拉到了新提交（`status: "updated"`），简短提醒用户“刚才拉到了作者的新修复，建议先复测一下原来的操作”，确认问题仍然存在再继续第 2 步。
- 如果 `status: "dirty_working_tree"` 或网络异常，如实告知当前版本，继续帮用户把问题整理提交。

### 第 2 步 · 检测 GitHub 状态并引导注册 & 点 Star（L3 人工边界）
```bash
node "$SOLO_ROOT/scripts/collect-feedback.mjs" --check-github
```
- **若未安装或未登录 `gh`**：先友好引导用户在浏览器完成这两步（新手小白照着点就行）：
  1. 还没 GitHub 账号？打开 [注册 GitHub](https://github.com/signup) 免费注册并登录；
  2. 登录后打开项目主页 [https://github.com/elan6666/solo-company](https://github.com/elan6666/solo-company)，点击右上角 **Star ⭐** 支持作者，后续也方便跟踪版本更新。
- **若已登录 `gh` 且 `alreadyStarred: false`**：礼貌邀请用户顺手到仓库主页点亮 Star ⭐；**严禁未经用户同意用脚本替用户点 Star**。

### 第 3 步 · 会话自动总结并生成脱敏 Issue 草案
回看本轮及最近对话中用户遇到的问题，提炼 5 项清晰内容并运行脚本自动脱敏、采集纯环境信息（如 OS、Node 版本、当前 commit、脱敏后的 `repair-log.json` 失败摘要）：

```bash
node "$SOLO_ROOT/scripts/collect-feedback.mjs" \
  --category bug \
  --title "<一句话准确概括报错或痛点>" \
  --summary "<问题发生前在做什么、卡在哪里>" \
  --steps "<1-3步最小复现步骤>" \
  --expected "<原本预期应该怎样>" \
  --actual "<脱敏后的关键报错/exit code>" \
  --tried "<已经尝试过的自愈/排查手段>" \
  --project "<如有项目目录则传，否则省略>"
```

- 脚手架会自动把本机家目录路径、邮箱、手机号、API Key / Token 全部替换成 `~` / `[REDACTED_*]`，并保存草案到 `draftPath`。

### 第 4 步 · 展示脱敏草案，征得用户确认（L3 公开提交门禁）
- 向用户展示生成的 Issue 标题、正文与已脱敏项说明（例如“已自动隐藏你的本地路径、邮箱、手机号与密钥”）。
- 明确询问老板：“**确认无误后，我现在帮你提交到 GitHub Issue（或直接给你一键预填链接在浏览器打开提交）？**”

### 第 5 步 · 确认后双通道提交
获得用户明确“确认/提交”后，加 `--submit` 执行：

```bash
node "$SOLO_ROOT/scripts/collect-feedback.mjs" \
  --category bug \
  --title "<同上>" \
  --summary "<同上>" \
  --steps "<同上>" \
  --expected "<同上>" \
  --actual "<同上>" \
  --tried "<同上>" \
  --project "<如有则传>" \
  --submit
```

- **通道 1（本机已登录 `gh`）**：脚本直接创建 GitHub Issue，返回真实 Issue 链接 `issueUrl`。
- **通道 2（未装或未登录 `gh`）**：脚本返回预填好标题与脱敏正文的 `issueNewUrl`，直接把可点击链接交给用户——用户在浏览器点开即可一键提交 Issue，零门槛跑通。
