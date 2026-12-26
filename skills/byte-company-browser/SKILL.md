---
name: byte-company-browser
description: 为一人公司初始化固定独立浏览器环境（隔离日常浏览器、持久保留登录态），按蓝图顺序引导新手完成域名/Cloudflare/GitHub/媒体账号分步登录打卡，并用视觉截图验证登录态。
metadata:
  origin: byte-company
  version: "1.0.0"
  primary_client: workbuddy
---

# Byte Company Browser · 固定浏览器与账号登录托管

新手最常遇到的崩溃是：AI 每次新开无痕浏览器都要重新扫码登录，或者乱动老板自己日常看网页的 Chrome。本技能把浏览器环境彻底标准化。

## 1. 启动项目专属固定浏览器

运行一键初始化脚本（默认创建一个独立的 Chrome Profile 保存在 `<项目目录>/.browser/company-profile`，与日常 Chrome 完全互不干扰；如果在 WorkBuddy 内置浏览器或 ego 独立空间里使用，同样遵循独立空间原则）：

```bash
node "$BC_ROOT/scripts/browser-init.mjs" --project "<项目目录>" --port 9222
```

脚本会检查：
- 端口 `9222` 是否已有专属浏览器在跑（已有则复用，不重复拉起）；
- 若未运行，自动用独立 `--user-data-dir=<项目目录>/.browser/company-profile` 启动 Chrome（Chrome 136+ 必须使用独立目录才允许 CDP 调试）；
- 将 `.browser/` 确保加入 `.gitignore`，严防登录 Cookie 被误提交到 Git！

## 2. 按依赖顺序生成《新手账号登录打卡表》

读取 `company-profile.json` 中的 `need_website` 和 `selected_channels`，按**“先基建、后核心媒体、先少后多”**原则生成打卡表，**第一批只让新手登最核心的 2–4 个账号**，绝不一次塞 10 个平台把小白劝退：

### A. 若要做独立站（基建优先）
1. **GitHub** (`https://github.com`) — 存放网站代码并触发自动发布
2. **Cloudflare** (`https://dash.cloudflare.com`) — 托管域名 DNS、免费全球 CDN Pages 与邮箱转发
3. **域名注册商**（仅当未直接在 Cloudflare 买域名时）：
   - 香港公司 `.hk` → **HKDNR** (`https://www.hkdnr.hk`)
   - 国际通用 `.com` → **Cloudflare Registrar**（已在第 2 步登录，免再注册）或 **Porkbun** / **GoDaddy**
4. **企业邮箱后台**（如 Zoho Mail / 腾讯企业邮 / Google Workspace）

### B. 业务与媒体账号（按蓝图 P0 → P1 排序）
- 外贸 B2B：`LinkedIn` → `YouTube Studio` →（后续扩展）
- 跨境 B2C：`核心电商/ERP 后台（如 Shopee / 芒果ERP）` → `TikTok / Instagram`
- 国内 B2B：`微信公众平台 / 视频号助手` → `抖音创作者服务平台` → `1688`
- 国内零售/IP：`小红书创作服务平台` → `公众号 / 知识星球`

## 3. 登录与视觉验收铁律（先视觉，再脚本）

1. **人机分工边界（L3 硬约束）**：
   - 登录输入密码、手机短信验证码、微信扫码、Cloudflare Turnstile / 滑块 CAPTCHA，**全部由老板在弹出的专属浏览器窗口里亲自完成**！
   - 严禁试图绕过任何验证码或将明文密码写进项目任何文档/代码中（macOS 高级用户如自愿启用自动续登，仅允许使用 macOS Keychain `security find-generic-password`）。
2. **每登录完一批，截图核验**：
   - 老板回复“登录好了”后，Agent 访问目标后台页并**先截图确认**右上角头像/控制台菜单真实可见，再记录到 `STATE.md` 的《账号登录台账》中。
   - **SPA 导航防坑**：很多后台（ERP/社媒创作者后台）是单页应用，`page.goto` 等 `load` 容易超时；遇到超时先捕获异常再等待 2–3 秒并截图观察真实画面，不要误判为网络故障。
3. **多会话浏览器串行约定**：
   - 固定公司浏览器默认归「官网与发布岗」独占操作；其他岗位如需查网页只读资料，优先使用命令行/无头抓取，严禁两个会话同时抢同一个浏览器标签页。
