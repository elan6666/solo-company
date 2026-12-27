# 固定浏览器与账号登录托管（`browser-auth`）

新手最常遇到的崩溃是：AI 每次新开无痕浏览器都要重新扫码登录，或者乱动老板自己日常看网页的 Chrome。本手册把浏览器环境彻底标准化。

## 1. 固定公司浏览器选型与并发锁

1. **优先推荐 `ego lite`（`ego-browser`）**：如果老板已安装 `ego lite`，其内置独立 TaskSpace 与人类共享登录态，在知识星球、Shopee、后台网页操作中最稳（只需老板在浏览器窗口扫码登录一次，即可由 AI 接力完成写文章/填草稿）。
2. **备用方案 · 独立 Chrome Profile（`browser-init.mjs`）**：若无 `ego lite`，运行一键脚本创建项目专属 Chrome Profile（保存在 `<项目目录>/.browser/company-profile`，Chrome 136+ 强制要求独立目录）：

```bash
node "$SOLO_ROOT/scripts/browser-init.mjs" --project "<项目目录>" --port 9222
```

3. **代码级单浏览器并发锁（严防多会话抢标签页）**：
   操作公司浏览器前先抢锁，完成后立刻释放（同一时间只允许 1 个岗位持锁，其他人抢锁会收到 `exit 3` 阻断；超过 30 分钟或原进程退出自动回收）：
   ```bash
   node "$SOLO_ROOT/scripts/browser-init.mjs" --project "<项目目录>" --acquire --owner web_publish --task TASK-001
   # ... 浏览器操作与截图核验 ...
   node "$SOLO_ROOT/scripts/browser-init.mjs" --project "<项目目录>" --release --owner web_publish
   ```
   同时脚本自动确保 `.browser/` 在 `.gitignore` 中，严防登录 Cookie 被提交到 Git。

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
3. **多会话浏览器并发锁约定**：
   - 任何岗位操作公司浏览器前均须调用 `browser-init.mjs --acquire --owner <role>`，切勿绕过硬锁直接抢同一浏览器窗格；仅需查公开网页只读资料时优先使用命令行抓取。
