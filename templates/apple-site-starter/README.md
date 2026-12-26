# Apple-Grade Static Site Starter (`solo-company`)

零外部框架依赖的苹果级多语言静态官网脚手架（抽象自真实外贸旗舰项目）。

## 3 条命令跑通建站与验收

```bash
node src/build.mjs              # 从 site.config.mjs 生成 6 页 + 404 + sitemap + robots
node tools/check-build.mjs      # 静态硬门禁（断链、重复ID、多语对齐、脏词扫描）
node tools/qa-playwright.mjs --screenshots  # 多视口桌面/手机+浅深色+交互真实浏览器验收
```

本地预览：

```bash
node tools/preview.mjs
# 浏览器打开 http://127.0.0.1:42759/
```

## 换肤与改内容（弱模型防崩规范）

- **只编辑 `site.config.mjs`**（修改品牌、邮箱、产品、案例、博客洞察与 FAQ；通过 `preset` 一键切换 `industrial-precision` / `consumer-studio` / `atelier-editorial` 三套皮肤）。
- 实拍图片放到 `assets/photos/` 后在 `site.config.mjs` 的 `image` 字段引用即可自动替换默认矢量工程图。
- 推送 `main` 分支到 GitHub 并配置 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN` Secrets 后，自动通过 GitHub Actions 部署到 **Cloudflare Pages**。
