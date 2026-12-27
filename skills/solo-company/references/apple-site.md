# 苹果级独立站设计与工程经验包（`apple-site`）

本手册将经过真实外贸旗舰官网验证的**全方面 Apple-Aligned（苹果对齐）设计哲学、工程技术栈与自动视觉验收门禁**固化成确定性脚手架，解决“弱模型自由写前端必丑、必崩、必有移动端错位”的核心难题。

## 一、全方面借鉴苹果的 6 大专业设计维度（Design Grammar）

哪怕用户只是问设计思路，也必须从以下 6 个专业维度做决策，而不是笼统说“极简好看”：

1. **双态自适应表面与色阶体系（Adaptive Surface & Token Architecture）**
   - 浅色态使用苹果标志性的冷白层级：画布 `#FFFFFF`、卡片表面 `#F5F5F7`、高对比墨黑 `#1D1D1F`、次级灰 `#56565B`。
   - 深色态使用曜石层级：画布 `#08090A`、浮层 `#141517`、纯白文字 `#F5F5F7`、柔和灰 `#B8BBBE`。
   - **全站单强调色约束（Single Accent Token）**：只保留 1 个高辨识度品牌强调色用于主 CTA、激活态与关键指标，禁止五彩斑斓的渐变与廉价阴影。
   - 支持**访客本地时间自动昼夜切换**（07:00 浅色 / 19:00 深色）+ 右上角手动覆盖（浅色 / 深色 / 自动），首屏渲染前同步注入防止白屏闪烁。

2. **流式光学排版与多语字距对齐（Fluid Typography & CJK/Latin Optical Pairing）**
   - 全站字号基于视口流式缩放 `clamp()`（主视觉标题 `clamp(42px, 5.8vw, 68px)`，区块标题 `clamp(32px, 3.8vw, 56px)`）。
   - 英文大标题使用**负字距紧排（Tight Negative Tracking `-0.03em ~ -0.045em`）**与紧行高 `1.04–1.08`，配合 `text-wrap: balance` 彻底消灭最后一行孤字。
   - 中英文采用独立光学栈：英文优先 `-apple-system, BlinkMacSystemFont, "Helvetica Neue"`；简中自动切换 `PingFang SC` 并放宽字距至 `-0.018em`、行高至 `1.18–1.6`，繁中切换 `PingFang HK`。

3. **两级毛玻璃导航建筑学（Two-Tier Glassmorphic Navigation）**
   - 顶栏高度锁定 `52px`，吸顶半透明毛玻璃 `backdrop-filter: blur(22px) saturate(170%)`，配 1px 极细底线。
   - 桌面端悬停/点击主题展开**全宽多栏 Flyout 导航面板 + 全局模糊背景罩（Backdrop Scrim）**；移动端转为全屏呼吸感抽屉菜单，所有交互控件严格遵守 `min-height: 44px` 苹果人机界面触控底线。
   - 主次按钮统一采用**大胶囊造型（Pill CTA, `border-radius: 50px`）**，卡片统一大圆角 `clamp(20px, 2.1vw, 34px)`。

4. **苹果 Keynote 6 段式滚动叙事骨架（Progressive Disclosure Storytelling）**
   - **第 1 屏 Hero**：居中极简主标题 + 一句话核心价值 + 双胶囊按钮 + 下方居中主视觉舞台（产品全景/交互构造切换台）。
   - **第 2 屏 交互式产品拆解台（Interactive Spec Stage）**：支持点击切换不同视图/核心特性标签，同步联动右侧/下方技术指标读数（无刷新、零跳转）。
   - **第 3 屏 横向画廊（Horizontal Rail Scroller）**：带左右精确翻页按钮与自由横滑的应用场景/实拍案例画廊。
   - **第 4 屏 规格对比矩阵（Comparison Grid）**：像 Apple Compare 页面一样，将 2–3 个主打系列/型号按核心硬指标横向对齐，方便 B2B/B2C 买家一秒做决策。
   - **第 5 屏 折叠答疑（Accordion FAQ）**：原生 `<details>` 语义化折叠，承接客户真实高频异议。
   - **第 6 屏 极简转化条（Discussion Band）**：克制有力的一句话邀约 + 直达询盘/邮件/社媒转化。

5. **零框架确定性静态技术栈（Zero-Framework Data-Driven SSG）**
   - **拒绝脆弱重框架**：不装 React/Next.js/Tailwind 复杂构建链，而是采用 **纯 Node.js ESM 数据驱动静态生成器**（`site.config.mjs` → `src/build.mjs` → 独立静态 HTML + 合并 CSS/JS + SHA256 缓存版本号 `?v=...` + `sitemap.xml` + `robots.txt` + `404.html`）。
   - 零外部运行时依赖、秒级构建、Cloudflare Pages 永久免费托管、海内外全球毫秒级秒开、零后端数据库被黑风险。
   - **内置 3 套行业预设皮肤（Presets）**：
     - `industrial-precision`：工业科技 / 建材 / 机械外贸（玄武黑/浅灰 + 翡翠青 `#6edacc / #006c68`）
     - `consumer-studio`：消费电子 / 家居 / 跨境消费品（苹果纯白/曜石黑 + 经典钴蓝 `#2997ff / #0071e3`）
     - `atelier-editorial`：轻奢 / 服装 / 工艺设计（暖米白/深炭灰 + 琥珀香槟 `#c49a6c / #8a6437`）

6. **代码级视觉与交互验收门禁（Automated QA Gate）**
   - 绝对不靠“肉眼看一眼 HTML 源码”就宣布建站完成！
   - 必须通过两道硬门禁：
     1. `node tools/check-build.mjs`（校验页面完整、无重复 ID、唯一 H1、多语言词条数一致、无断链、严禁残留 `TODO / Lorem ipsum / example.com / @qq.com / AI-generated` 等低级脏词）；
     2. `node tools/qa-playwright.mjs`（真实浏览器在桌面 `1440×900`、平板 `820×1180`、手机 `390×844` & `320×667`、浅色+深色、英文+中文全维度自动巡检：零水平溢出、零裂图、零控制台报错、导航/主题/语言/标签切换交互全通过，并输出前后对比截图）。

## 二、弱模型一键建站标准步骤（严禁破坏底层布局）

1. **确认站点目录**：阶段 3 脚手架已将通用苹果风模板复制到 `<项目目录>/site/`。若缺失，从 `$SOLO_ROOT/templates/apple-site-starter/` 完整复制过去。
2. **只改数据与配色微调（核心防崩约束，严禁改动排版与动效源码）**：
   - 全站 CSS（`site/desk/screen.css`）、JS 交互与动效引擎（`site/desk/client.js`）、HTML 模板引擎（`site/src/ui.mjs`、`site/src/build.mjs`）已抽象自真实外贸旗舰网站，内置 52px 磨砂顶栏 Flyout 导航、站内三语搜索弹窗、`IntersectionObserver` 渐显、视差缩放、`compare.html` 动态换列与零后端邮件简报器——**严禁 AI 重写、删改或另起炉灶**。
   - 仅编辑 `<项目目录>/site/site.config.mjs` 与 `<项目目录>/site/assets/photos/`：
     - `brand.shortNameEn` / `brand.shortNameHk` / `brand.shortNameZh`：顶栏与面包屑短品牌名（中文建议 ≤ 6 字，保证 320px 小屏绝不溢出），完整公司全称写在 `nameEn` / `nameZh` / `copyright`。
     - `preset` + 可选 `themeOverrides`（`accentDark` / `accentLight`）：只通过配置调皮肤与主强调色。
     - 多语言文案（`"EN|繁中|简中"`）：**英文段保持纯英文**，且**严禁把内部 `[待核实]` / `Pending Verification` 占位词写进客户可见官网文案**；未确认指标仅写进 `COMPANY_TRUTH.md`「待核实」，官网对外一律采用中性事实描述（如 `Confirmed per direct email enquiry`）。
     - 所有文案与指标必须来自 `<项目目录>/COMPANY_TRUTH.md` 已核实事实，严禁编造认证、报价或交期天数；`truth-lint.mjs` 会在门禁阶段自动扫描并拦截。
     - 如老板提供了真实产品图，放入 `site/assets/photos/` 后**先执行 `node tools/optimize-photos.mjs` 自动备份原图并缩放到 ≤1920px / 压缩体积**，再在 `site.config.mjs` 的 `image`（或 `imageDark`/`imageLight` 日夜配图）引用；暂未提供时保留模板自带的抽象矢量工程图并在汇报中标明“待换实拍图”。
   - 模板已自动产出生产级基建：`_headers` 安全响应头、`_redirects` 规范跳转、`favicon.svg`、真实 `1200×630` PNG 社媒封面 `og-card.png`（适配 LinkedIn/微信/Facebook）、多语言预渲染路由（`/zh-cn/`、`/zh-hk/`）与 `hreflang` 全语种 `sitemap.xml`、`Organization / ItemList / FAQPage` JSON-LD、`privacy.html` 零追踪隐私合规页、零 Cookie UTM 来源自动透传、可选 `analytics.cloudflareBeaconToken` 统计与可选 `channels`（WhatsApp / 微信 / 预约链接 / `formEndpoint` 在线提交）。
3. **日常文章/博客安全上站（禁止手改 JS 配置）**：
   - 把客户问答或案例整理成文章后，**必须调用确定性脚本**自动写入 `site.config.mjs`、执行去重校验、触发构建 + `truth-lint.mjs` 并自动登记 `ledgers/content-ledger.md`（报错自动回滚）：
     ```bash
     node "$SOLO_ROOT/scripts/add-insight.mjs" --project "<项目目录>" --site "<项目目录>/site" --json "<文章JSON>"
     ```
4. **构建 + 静态检查 + 浏览器视觉验收（强制经由自愈执行器）**：
   > 若全新电脑提示缺少 `playwright-core`，先执行一次 `node "$SOLO_ROOT/install.mjs" --with-qa` 即可自动装好依赖。
   ```bash
   cd "<项目目录>/site"
   node "$SOLO_ROOT/scripts/repair-runner.mjs" --project "<项目目录>" --step site-build -- node src/build.mjs
   node "$SOLO_ROOT/scripts/repair-runner.mjs" --project "<项目目录>" --step site-check -- node tools/check-build.mjs
   node "$SOLO_ROOT/scripts/repair-runner.mjs" --project "<项目目录>" --step site-qa -- node tools/qa-playwright.mjs
   node "$SOLO_ROOT/scripts/truth-lint.mjs" --project "<项目目录>"
   ```
   - 任意一步返回非 `0` 退出码，`repair-runner.mjs` 会写入 `.opc/repair-log.json` 并要求执行 [L1 自愈循环](repair-loop.md)（看报错行或截图 → 修 `site.config.mjs` 或对应资源 → 重跑直到全部 `exit 0`）。
5. **本地预览交付给老板审阅**：
   - 运行 `node tools/preview.mjs` 启动本地预览（默认 `http://127.0.0.1:42759`），把桌面版与手机版截图（浅色 + 深色）展示给老板确认；老板确认满意后，转交 [域名与 Cloudflare 部署指南](domain-cloudflare.md) 完成域名绑定与线上体检。
