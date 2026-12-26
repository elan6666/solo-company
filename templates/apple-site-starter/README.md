# Apple-Grade Flagship Static Site Starter (`solo-company`)

零外部框架依赖的苹果级多语言静态官网脚手架（8 内容页：`index` / `products` / `compare` / `cases` / `support` / `about` / `privacy` / `contact` + `404.html` + `sitemap.xml` + `robots.txt` + `favicon.svg` + `og-card.svg` + `_headers` + `_redirects`）。

## 4 条常用命令（建站、压图、验收、预览）

```bash
node tools/optimize-photos.mjs              # 压缩 assets/photos/ 大图（自动备份原图到 .originals/）
node src/build.mjs                          # 从 site.config.mjs 生成全站 + JSON-LD + 安全头 + favicon
node tools/check-build.mjs                  # 静态硬门禁（断链、重复ID、多语对齐、JSON-LD、脏词/敏感词扫描）
node tools/qa-playwright.mjs --screenshots  # 12 组桌面/平板/390/320视口 + 6 项真实浏览器交互验收
```

本地预览：

```bash
node tools/preview.mjs
# 浏览器打开 http://127.0.0.1:42759/
```

## 内容与主题微调规则（防崩规范）

- **禁止重写或改动排版与动效引擎**：`desk/screen.css`、`desk/client.js`、`src/ui.mjs` 与 `src/build.mjs` 已锁定全站排版、视差、Flyout 导航、三语搜索与交互逻辑，正常建站**无需修改**。
- **只编辑 `site.config.mjs` 与 `assets/photos/`**：
  - `brand.shortName*`：顶栏短品牌名（中文 ≤ 6 字，保 320px 手机不溢出），全称写在 `name*` / `copyright`。
  - `preset` + `themeOverrides`：一键切换三套皮肤并微调主色。
  - `analytics.cloudflareBeaconToken`（可选）：填 Cloudflare Web Analytics Token 即可零 Cookie 统计流量。
  - `channels`（可选）：填写 `whatsapp` / `wechat` / `bookingUrl` 后自动在 `contact.html` 显示对应直连通道。
  - 实拍图片放入 `assets/photos/` 后先跑 `node tools/optimize-photos.mjs`，再在 `site.config.mjs` 引用。
- 推送 `main` 到 GitHub 并配置 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN` Secrets 后，自动通过 GitHub Actions 部署到 **Cloudflare Pages**。
