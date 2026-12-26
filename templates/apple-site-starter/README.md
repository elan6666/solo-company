# Apple-Grade Flagship Static Site Starter (`solo-company`)

零外部框架依赖的苹果级多语言静态官网脚手架（7 内容页 + `404.html` + `sitemap.xml` + `robots.txt`），已锁定排版样式表与交互动效引擎。

## 3 条命令跑通建站与验收

```bash
node src/build.mjs                          # 从 site.config.mjs 生成 7 内容页 + 404 + sitemap + robots
node tools/check-build.mjs                  # 静态硬门禁（断链、重复ID、多语对齐、脏词/敏感词扫描）
node tools/qa-playwright.mjs --screenshots  # 11 组桌面/平板/390/320视口 + 6 项真实浏览器交互验收
```

本地预览：

```bash
node tools/preview.mjs
# 浏览器打开 http://127.0.0.1:42759/
```

## 内容与主题微调规则（防崩规范）

- **禁止重写或改动排版与动效引擎**：[desk/screen.css](desk/screen.css)、[desk/client.js](desk/client.js)、[src/ui.mjs](src/ui.mjs) 与 [src/build.mjs](src/build.mjs) 已内置 52px 磨砂顶栏 Flyout、站内三语搜索弹窗、`IntersectionObserver` 渐显、视差缩放、对比列交互与零后端邮件简报器，正常建站**无需修改**。
- **只编辑 `site.config.mjs` 与 `assets/photos/`**：
  - `brand.shortNameEn` / `brand.shortNameHk` / `brand.shortNameZh`：顶栏与面包屑短品牌名（中文建议不超过 6 字，保证 320px 小屏绝不溢出），完整公司全称写在 `nameEn` / `nameZh` / `copyright`。
  - `preset` + `themeOverrides`：一键切换 `industrial-precision` / `consumer-studio` / `atelier-editorial`，并可微调 `--accent` / `--surface` / `--ink` 等颜色与圆角微参数。
  - `hero`、`billboards`、`duets`、`products`、`scenarios`、`insights`、`support`、`about`、`faqs`：填入三语结构化事实（格式：`英文|繁體|简体`；英文槽位保持纯英文，未核实字段写 `[Pending Verification]`）。
  - 实拍图片放入 `assets/photos/` 后在 `site.config.mjs` 的 `image`（或 `imageDark` / `imageLight` 日夜配图）引用即可自动替换默认矢量工程图。
- 推送 `main` 分支到 GitHub 并配置 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN` Secrets 后，自动通过 GitHub Actions 部署到 **Cloudflare Pages**。
