# 域名选型、Cloudflare 自动部署与企业邮箱（`domain-cloudflare`）

本手册帮助新手把本地建好的苹果级独立站真正发布到全球可访问的正式域名，并配齐专业企业邮箱，彻底避开域名溢价、DNS 解析配错和开发信全进垃圾箱三大坑。

## 1. 品牌起名与域名可用性实测查重

拿到老板想要的品牌名或关键词后，**不要瞎猜哪个域名没被注册**，直接运行内置查重脚本（基于真实 DNS + HKIRC whois + RDAP 查询）：

```bash
node "$SOLO_ROOT/scripts/domain-check.mjs" "<品牌英文词或slug>" --hk <true|false>
```

挑选原则：
- 简短、易拼写、无连字符优先（`brand.com` > `brand.hk` > `brandtech.com` > `brand-group.com`）；
- 若老板有香港公司主体且主打外贸工程/B2B 背书（参考真实 `.hk` 实践），优先同时考察 `.hk` 与 `.com`。

## 2. 按场景推荐注册商与部署组合（直接查表，绝不瞎推）

| 老板场景 | 推荐域名注册商 | 托管与部署 | 为什么选这套 |
| --- | --- | --- | --- |
| **全球外贸通用（默认推荐 `.com`）** | **Cloudflare Registrar**（首选）或 **Porkbun** | **GitHub 私有仓库 + Cloudflare Pages** | Cloudflare 批发价续费零加价、买完自带 DNS 免改 NS；Pages 全球 CDN 免费、自动 HTTPS、国内国外都能稳开 |
| **香港公司 / 港企背书（`.hk`）** | **HKDNR** (`https://www.hkdnr.hk`) | **HKDNR 买域名 → NS 指向 Cloudflare → Cloudflare Pages** | 香港官方注册商直营（实测年费 HK\$250，需商业登记证/公司资料核验），买完把 2 条 Nameserver 改到 Cloudflare 即可享全球加速 |
| **已有 GoDaddy / Namecheap 账号** | 沿用现有账号即可 | **改 Nameserver 到 Cloudflare → Cloudflare Pages** | 不强迫换平台，按固定步骤改 NS 托管到 Cloudflare |
| **国内内销（主面向大陆访问）** | 阿里云 / 腾讯云（如需 ICP 备案） | 试跑阶段可先上 **Cloudflare Pages（免备案）**；起量后可迁境内云静态托管（需办 ICP 备案） | 把“快速验证上线”和“国内合规备案”明确拆成两步 |

> **L3 硬人工边界**：域名下单付款、提交公司注册证/实名认证、输入银行卡，**必须由老板在固定浏览器中亲自完成**，Agent 负责提前把待买域名、注册商入口和下一步配置清单列清楚。

## 3. GitHub Actions → Cloudflare Pages 一键上线流水线

脚手架已内置 `.github/workflows/pages.yml`（采用与旗舰外贸站一致的 `cloudflare/wrangler-action` 安全静态发布流）。引导老板完成 4 步一次性绑定：

1. **创建私有 GitHub 仓库**：在 GitHub（或通过已授权 `gh repo create --private`）把 `<项目目录>/site/` 推上去。
2. **Cloudflare 建 Pages 项目并创建最小权限 Token**：
   - 登录 Cloudflare Dashboard → `Workers & Pages` → 创建 Pages 项目（记录项目名 `PROJECT_NAME` 和 `Account ID`）；
   - 创建 API Token（仅授予 `Account · Cloudflare Pages · Edit` 最小权限，绝不给全局 Global API Key）。
3. **写入 GitHub Repository Secrets**（绝不写进代码或文档）：
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_API_TOKEN`
   - 核对 `.github/workflows/pages.yml` 中的 `--project-name=<PROJECT_NAME>` 与实际一致。
4. **绑定自定义域名与验证**：
   - 在 Cloudflare Pages 项目 → `Custom domains` 添加 `yourdomain.com` 和 `www.yourdomain.com`，Cloudflare 自动签发 SSL 证书；
   - 推送 `main` 分支后，确认 GitHub Actions 绿色通过（仓库模板已自动随 `dist/` 发布 `_headers` 安全头、`_redirects`、`favicon.svg`、真 PNG 社媒图 `og-card.png` 与多语言预渲染目录 `zh-cn/`、`zh-hk/`）。

> **Cloudflare SSL/TLS 关键避坑**：域名转入 Cloudflare 后，务必将 `SSL/TLS` 加密模式设为 **`Full (strict)`**，切勿停留在默认 `Flexible`（会导致重定向死循环或混合内容降级）。

## 4. 一键线上红绿灯体检（DNS + HTTPS + 企业邮箱）

域名绑定与邮箱记录配完后，运行确定性上线体检脚本（无需手动去十几个网站逐个查）：

```bash
node "$SOLO_ROOT/scripts/site-live-check.mjs" --domain "<yourdomain>" --dkim-selector "<可选selector>"
```

脚本自动检查并返回逐项诊断：
- **NS 托管**：是否已切到 Cloudflare 域名服务器；
- **HTTPS 与安全头**：根域 & `www` 可达性、`X-Content-Type-Options` / `X-Frame-Options`；
- **SEO 可抓性**：`robots.txt` 与 `sitemap.xml` 是否线上返回 200 且非空；
- **企业邮箱防进垃圾箱**：`MX`、根域 `SPF (v=spf1)`、`DMARC (_dmarc)` 与可选 `DKIM`。

## 5. 外贸必配：高进箱率域名企业邮箱（防进垃圾箱）

给客户发报价或留官网联系邮箱，**绝不用 `@qq.com` / `@163.com` / 个人 `@gmail.com`**。引导老板按需二选一：
- **零成本起步（收信为主）**：在 Cloudflare 开启 **Email Routing**，将 `sales@yourdomain.com` 免费转发到老板日常邮箱（配合 Zoho Mail 免费版或腾讯企业邮免费版发信）。
- **专业外贸发信（推荐）**：开通 **Zoho Mail / Google Workspace / 腾讯企业邮**。

无论选哪种，Agent 必须用 `site-live-check.mjs` 核对 Cloudflare DNS 里以下 3 条关键记录是否配齐：
1. **SPF (`TXT @`)**：声明哪些邮件服务器有权代表本域名发信；
2. **DKIM (`TXT/CNAME <selector>._domainkey`)**：邮件数字签名防篡改；
3. **DMARC (`TXT _dmarc`)**：策略如 `v=DMARC1; p=quarantine; rua=mailto:postmaster@yourdomain.com`，大幅降低海外开发信进 Spam 概率。

## 6. 上线即配：搜索引擎收录 + 零 Cookie 流量统计

独立站上线只是起点，没有自然流量等于隐形。最后引导老板做 2 件 15 分钟小事：
1. **Google Search Console + Bing Webmaster**：验证域名所有权并提交 `https://<yourdomain>/sitemap.xml`（AI 搜索引擎大量依赖 Bing/Google 索引）。
2. **Cloudflare Web Analytics（免弹窗统计）**：在 Cloudflare 获取 Beacon Token 填入 `site/site.config.mjs` 的 `analytics.cloudflareBeaconToken` 重新构建即可，**不写入跟踪 Cookie，免掉欧盟复杂 GDPR 同意弹窗**。
