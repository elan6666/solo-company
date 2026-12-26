# 任务交接单 / 回执卡（支持 Byte Bridge 与文件降级双模）

> 使用方式：总控先将本单写入 `tasks/<TASK_ID>/dispatch.md`，再通过 `byte-bridge`（已连通时）或让用户在 WorkBuddy 对应员工会话中粘贴简短指令（降级文件模式时）触发执行；员工完成后将结果写入 `tasks/<TASK_ID>/<role_id>/receipt.md` 并通知总控验收。

```yaml
task_id: "TASK-YYYYMMDD-001"
owner_role: "<role_id>"
status: "pending" # pending | in_progress | waiting_human | waiting_review | verified | blocked
mode: "demo_draft" # demo_draft (默认安全模式) | authorized_live (需老板明确授权)
created_at: "YYYY-MM-DD HH:MM"
```

## 1. 任务目标与验收标准
- **一句话目标**：
- **允许读取输入**：
- **允许写入路径**（写域隔离，严禁越界）：
- **对外操作授权**：默认仅本地产物 / 平台草稿 / 邮件草稿（`SIMULATED / UNSENT`）
- **硬验收标准**（必须可机械检查或截图证明）：
  1. [ ] 产物路径存在且非空
  2. [ ] 事实核对通过（无杜撰参数、无泄露凭据）
  3. [ ] 对应检查脚本退出码为 0 / 截图回读通过

## 2. 员工执行回执（由执行岗填写）
- **实际产物路径**：
- **执行过的命令与退出码**：
- **视觉截图 / 页面回读证据**：
- **自愈循环记录**（如触发了 L1 修复，简述根因与修法，最多 3 行）：
- **需要老板配合的 L3 事项**（无则写“无”）：

## 3. 总控独立验收（由 lead 独立复查后填写）
- **独立复核结果**：`PASS` / `REJECT（附退回原因）`
- **已更新台账**：`STATE.md` / `ledgers/*.md` / `.byte-os/LESSONS.md`
- **下一步动作**：
