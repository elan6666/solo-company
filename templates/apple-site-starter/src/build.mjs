// Zero-dependency Apple-Grade Static Site Builder
// Run: node src/build.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import config from '../site.config.mjs'
import { attr, brandWordmark, cta, discussionBand, esc, faqSection, h, icon, p, tx, words } from './ui.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const PRESETS = new Set(['industrial-precision', 'consumer-studio', 'atelier-editorial'])
const preset = PRESETS.has(config.preset) ? config.preset : 'industrial-precision'
const langs = Array.isArray(config.languages) && config.languages.length ? config.languages : ['en', 'zh-CN']

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
}

// Generate crisp architectural vector diagrams when user real photos are not yet supplied
function generateStageSvg(stage, idx) {
  const accent =
    preset === 'consumer-studio' ? '#2997ff' : preset === 'atelier-editorial' ? '#d4ad7d' : '#6edacc'
  const grid = 'rgba(148,163,184,0.16)'
  const shapes = [
    `<rect x="140" y="90" width="360" height="220" rx="22" fill="none" stroke="${accent}" stroke-width="2.5"/>
     <line x1="140" y1="160" x2="500" y2="160" stroke="${accent}" stroke-opacity="0.45" stroke-dasharray="6 6"/>
     <line x1="140" y1="240" x2="500" y2="240" stroke="${accent}" stroke-opacity="0.45" stroke-dasharray="6 6"/>
     <circle cx="240" cy="200" r="36" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="2"/>
     <circle cx="400" cy="200" r="36" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="4 4"/>
     <line x1="276" y1="200" x2="364" y2="200" stroke="${accent}" stroke-width="2"/>`,
    `<polygon points="320,76 476,164 476,276 320,336 164,276 164,164" fill="${accent}" fill-opacity="0.09" stroke="${accent}" stroke-width="2.4"/>
     <polygon points="320,116 430,178 430,254 320,296 210,254 210,178" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="1.6"/>
     <circle cx="320" cy="206" r="24" fill="${accent}" fill-opacity="0.22" stroke="${accent}" stroke-width="2"/>`,
    `<rect x="120" y="105" width="150" height="190" rx="16" fill="${accent}" fill-opacity="0.08" stroke="${accent}" stroke-width="2"/>
     <rect x="370" y="105" width="150" height="190" rx="16" fill="none" stroke="${accent}" stroke-width="2"/>
     <path d="M270 200 H370 M356 188 L370 200 L356 212" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
     <line x1="145" y1="150" x2="245" y2="150" stroke="${accent}" stroke-opacity="0.6" stroke-width="2"/>
     <line x1="145" y1="185" x2="225" y2="185" stroke="${accent}" stroke-opacity="0.4" stroke-width="2"/>
     <line x1="395" y1="160" x2="495" y2="160" stroke="${accent}" stroke-opacity="0.6" stroke-width="2"/>
     <line x1="395" y1="200" x2="475" y2="200" stroke="${accent}" stroke-opacity="0.4" stroke-width="2"/>`
  ]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="${esc(stage.code)}">
  <defs>
    <pattern id="g${idx}" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="${grid}" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="640" height="400" fill="#0d1113"/>
  <rect width="640" height="400" fill="url(#g${idx})"/>
  ${shapes[idx % shapes.length]}
  <text x="32" y="42" fill="${accent}" font-family="ui-monospace,Menlo,monospace" font-size="13" letter-spacing="1.6">${esc(stage.code)}</text>
  <text x="32" y="372" fill="#94a3b8" font-family="ui-monospace,Menlo,monospace" font-size="12">${esc(config.brand.nameEn)} · TECHNICAL PREVIEW</text>
</svg>\n`
}

ensureDir('assets/generated')
const stageImages = config.hero.stages.map((stage, idx) => {
  if (stage.image && existsSync(stage.image)) return stage.image
  const outPath = `assets/generated/stage-${stage.id}.svg`
  writeFileSync(outPath, generateStageSvg(stage, idx), 'utf8')
  return outPath
})

const NAV_ITEMS = [
  { key: 'index', href: 'index.html', label: 'Overview|總覽|总览' },
  { key: 'products', href: 'products.html', label: 'Products|產品|产品' },
  { key: 'compare', href: 'compare.html', label: 'Compare|對比|对比' },
  { key: 'cases', href: 'cases.html', label: 'Cases & Notes|案例與文章|案例与文章' },
  { key: 'about', href: 'about.html', label: 'About|關於我們|关于我们' },
  { key: 'contact', href: 'contact.html', label: 'Contact|聯絡我們|联系我们' }
]

const PAGE_TITLES = {
  index: 'Overview|首頁|首页',
  products: 'Products|產品系列|产品系列',
  compare: 'Compare Specifications|參數對比|参数对比',
  cases: 'Applications & Insights|應用場景與洞察|应用场景与洞察',
  about: 'About Us|關於我們|关于我们',
  contact: 'Contact & Sample Request|聯絡與索樣|联系与索样',
  '404': 'Page Not Found|找不到頁面|找不到页面'
}

function masthead(currentKey) {
  const langButtons = langs
    .map(code => {
      const label = code === 'en' ? 'English' : code === 'zh-HK' ? '繁體中文' : '简体中文'
      return `<button type="button" data-lang="${esc(code)}" aria-pressed="${code === langs[0]}">${label}</button>`
    })
    .join('\n')

  return `<header class="masthead">
  <div class="bar">
    ${brandWordmark(config.brand)}
    <nav class="nav-links" ${attr('Primary Navigation|主導覽|主导航')}>
      ${NAV_ITEMS.map(
        item =>
          `<a class="nav-link" href="${item.href}"${item.key === currentKey ? ' aria-current="page"' : ''}>${tx(item.label)}</a>`
      ).join('\n')}
    </nav>
    <div class="utilities">
      <button type="button" class="utility-btn" data-menu-toggle aria-expanded="false" aria-controls="lang-menu" ${attr('Language|語言切換|语言切换')}>
        ${icon('globe')}<span class="lang-code">EN</span>
      </button>
      <div id="lang-menu" class="pocket" hidden>
        ${langButtons}
      </div>
      <button type="button" class="utility-btn" data-menu-toggle aria-expanded="false" aria-controls="appearance-menu" ${attr('Appearance|外觀主題|外观主题')}>
        ${icon('appearance')}
      </button>
      <div id="appearance-menu" class="pocket" hidden>
        <button type="button" data-appearance="auto" aria-pressed="true">${tx('Auto (Day/Night)|自動晝夜|自动昼夜')}</button>
        <button type="button" data-appearance="light" aria-pressed="false">${tx('Light|淺色模式|浅色模式')}</button>
        <button type="button" data-appearance="dark" aria-pressed="false">${tx('Dark|深色模式|深色模式')}</button>
      </div>
      <button type="button" id="mobile-menu-toggle" class="utility-btn menu-toggle" aria-expanded="false" aria-controls="mobile-drawer" ${attr('Menu|選單|菜单')}>
        <i></i><i></i>
      </button>
    </div>
  </div>
</header>
<nav id="mobile-drawer" class="mobile-drawer" hidden ${attr('Mobile Navigation|行動導覽|移动导航')}>
  ${NAV_ITEMS.map(item => `<a href="${item.href}">${tx(item.label)}${icon('right')}</a>`).join('\n')}
</nav>`
}

function footer() {
  return `<footer class="site-footer">
  <div class="shell footer-inner">
    <div>${tx(config.brand.copyright)} · ${tx(config.brand.location)}</div>
    <div class="footer-links">
      ${NAV_ITEMS.map(item => `<a href="${item.href}">${tx(item.label)}</a>`).join('\n')}
    </div>
  </div>
</footer>`
}

function renderIndex() {
  const { hero, products, scenarios, insights, faqs, brand } = config
  return `<section class="hero">
  <div class="shell">
    <div class="hero-copy">
      ${p(hero.eyebrow, 'eyebrow')}
      ${h(1, hero.title)}
      ${p(hero.summary, 'hero-summary')}
      <div class="cta-row">
        ${cta(hero.primaryCta.href, hero.primaryCta.label, true)}
        ${cta(hero.secondaryCta.href, hero.secondaryCta.label, false)}
      </div>
    </div>

    <div class="stage-card">
      <div class="stage-tabs" role="tablist" ${attr('Technical Views|技術視圖|技术视图')}>
        ${hero.stages
          .map(
            (st, idx) =>
              `<button type="button" role="tab" class="stage-tab" id="tab-${esc(st.id)}" aria-selected="${idx === 0}" aria-controls="panel-${esc(st.id)}">${tx(st.tab)}</button>`
          )
          .join('\n')}
      </div>
      ${hero.stages
        .map(
          (st, idx) => `<div class="stage-panel" role="tabpanel" id="panel-${esc(st.id)}" aria-labelledby="tab-${esc(st.id)}"${idx === 0 ? '' : ' hidden'}>
        <div class="stage-visual">
          <img src="${esc(stageImages[idx])}" alt="${esc(st.code)}" ${idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">
        </div>
        <div class="stage-info">
          <div class="stage-code">${esc(st.code)}</div>
          ${h(3, st.headline)}
          ${p(st.detail)}
          <dl class="kpi-row">
            ${st.metrics
              .map(m => `<div><dt>${tx(m.label)}</dt><dd>${esc(m.value)}</dd></div>`)
              .join('\n')}
          </dl>
        </div>
      </div>`
        )
        .join('\n')}
    </div>
  </div>
</section>

<section class="block shell">
  <div class="section-head">
    ${p('Product Lineup|核心產品線|核心产品线', 'eyebrow')}
    ${h(2, 'Three focused systems. Zero guesswork.|三大核心系列，參數透明可核驗。|三大核心系列，参数透明可核验。')}
  </div>
  <div class="card-grid">
    ${products
      .map(
        prod => `<article class="card">
      <span class="card-badge">${tx(prod.badge)}</span>
      ${h(3, prod.name)}
      ${p(prod.summary)}
      <ul class="spec-list">
        <li><strong>${tx('Material|材質|材质')}:</strong> ${esc(prod.material)}</li>
        <li><strong>${tx('Range|規格|规格')}:</strong> ${esc(prod.sizeRange)}</li>
        <li><strong>${tx('Corrosion|耐腐蝕|耐腐蚀')}:</strong> ${tx(prod.corrosion)}</li>
      </ul>
    </article>`
      )
      .join('\n')}
  </div>
</section>

<section class="block shell" data-rail>
  <div class="rail-head">
    <div class="section-head" style="margin-bottom:0">
      ${p('Applications|應用場景|应用场景', 'eyebrow')}
      ${h(2, 'Engineered for demanding environments.|為嚴苛現場環境而生。|为严苛现场环境而生。')}
    </div>
    <div class="rail-controls">
      <button type="button" class="rail-btn" data-shift="-1" ${attr('Previous|上一項|上一项')}>${icon('back')}</button>
      <button type="button" class="rail-btn" data-shift="1" ${attr('Next|下一項|下一项')}>${icon('right')}</button>
    </div>
  </div>
  <div class="rail-track">
    ${scenarios
      .map(
        sc => `<article class="rail-card">
      <div class="rail-tag">${tx(sc.tag)}</div>
      ${h(3, sc.title)}
      ${p(sc.caption)}
    </article>`
      )
      .join('\n')}
  </div>
</section>

<section class="block shell">
  <div class="section-head">
    ${p('Field Insights|客戶問答與工程洞察|客户问答与工程洞察', 'eyebrow')}
    ${h(2, 'Real questions from real projects.|來自真實客戶溝通的技術筆記。|来自真实客户沟通的技术笔记。')}
  </div>
  <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr))">
    ${insights
      .map(
        item => `<article class="card">
      <span class="card-badge">${esc(item.date)} · ${tx(item.tag)}</span>
      ${h(3, item.title)}
      ${p(item.summary)}
    </article>`
      )
      .join('\n')}
  </div>
</section>

${faqSection(faqs)}
${discussionBand(brand)}`
}

function renderProducts() {
  return `<nav class="local-nav" ${attr('Product Sections|產品導覽|产品导航')}>
  <div class="shell local-inner">
    <span class="local-title">${tx('Products|產品系列|产品系列')}</span>
    <div class="local-links">
      ${config.products.map(pr => `<a href="#prod-${esc(pr.id)}">${tx(pr.name)}</a>`).join('\n')}
    </div>
    ${cta('contact.html', 'Request Sample|索取樣品|索取样品', true)}
  </div>
</nav>
<section class="block shell">
  <div class="section-head">
    ${p('Product Systems|產品系統詳情|产品系统详情', 'eyebrow')}
    ${h(1, 'Precision engineered for direct specification.|面向專業採購與工程設計的規格詳解。|面向专业采购与工程设计的规格详解。')}
  </div>
  <div class="card-grid">
    ${config.products
      .map(
        pr => `<article class="card" id="prod-${esc(pr.id)}">
      <span class="card-badge">${tx(pr.badge)}</span>
      ${h(2, pr.name)}
      ${p(pr.summary)}
      <ul class="spec-list">
        <li><strong>${tx('Material|材質|材质')}:</strong> ${esc(pr.material)}</li>
        <li><strong>${tx('Dimensions|尺寸範圍|尺寸范围')}:</strong> ${esc(pr.sizeRange)}</li>
        <li><strong>${tx('Best For|推薦場景|推荐场景')}:</strong> ${tx(pr.bestFor)}</li>
        ${pr.highlights.map(hl => `<li>• ${tx(hl)}</li>`).join('\n')}
      </ul>
    </article>`
      )
      .join('\n')}
  </div>
</section>
${discussionBand(config.brand)}`
}

function renderCompare() {
  return `<section class="block shell">
  <div class="section-head">
    ${p('Specification Matrix|核心參數對比|核心参数对比', 'eyebrow')}
    ${h(1, 'Compare models side by side.|一目了然對比各系列關鍵指標。|一目了然对比各系列关键指标。')}
    ${p('Select the right system by alloy grade, sizing range, and environmental durability.|依合金材質、尺寸規格與耐腐蝕需求，快速鎖定最匹配的型號。|依合金材质、尺寸规格与耐腐蚀需求，快速锁定最匹配的型号。')}
  </div>
  <div class="compare-wrap">
    <table class="compare-table">
      <thead>
        <tr>
          <th>${tx('Dimension|對比維度|对比维度')}</th>
          ${config.products.map(pr => `<th>${tx(pr.name)}</th>`).join('\n')}
        </tr>
      </thead>
      <tbody>
        <tr>
          <th>${tx('Positioning|定位|定位')}</th>
          ${config.products.map(pr => `<td>${tx(pr.badge)}</td>`).join('\n')}
        </tr>
        <tr>
          <th>${tx('Material Grade|材質牌號|材质牌号')}</th>
          ${config.products.map(pr => `<td>${esc(pr.material)}</td>`).join('\n')}
        </tr>
        <tr>
          <th>${tx('Size Range|尺寸範圍|尺寸范围')}</th>
          ${config.products.map(pr => `<td>${esc(pr.sizeRange)}</td>`).join('\n')}
        </tr>
        <tr>
          <th>${tx('Corrosion Rating|耐蝕表現|耐蚀表现')}</th>
          ${config.products.map(pr => `<td>${tx(pr.corrosion)}</td>`).join('\n')}
        </tr>
        <tr>
          <th>${tx('Primary Use|主力場景|主力场景')}</th>
          ${config.products.map(pr => `<td>${tx(pr.bestFor)}</td>`).join('\n')}
        </tr>
      </tbody>
    </table>
  </div>
</section>
${discussionBand(config.brand)}`
}

function renderCases() {
  return `<section class="block shell">
  <div class="section-head">
    ${p('Applications & Technical Blog|應用與技術博客|应用与技术博客', 'eyebrow')}
    ${h(1, 'Where our products work—and what buyers ask.|真實應用場景與一線客戶技術問答。|真实应用场景与一线客户技术问答。')}
  </div>
  <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-bottom:56px">
    ${config.scenarios
      .map(
        sc => `<article class="card">
      <span class="card-badge">${tx(sc.tag)}</span>
      ${h(3, sc.title)}
      ${p(sc.caption)}
    </article>`
      )
      .join('\n')}
  </div>
  <div class="section-head">
    ${p('Published Notes|最新專欄文章|最新专栏文章', 'eyebrow')}
    ${h(2, 'Technical Insights|工程實戰筆記|工程实战笔记')}
  </div>
  <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr))">
    ${config.insights
      .map(
        item => `<article class="card">
      <span class="card-badge">${esc(item.date)} · ${tx(item.tag)}</span>
      ${h(3, item.title)}
      ${p(item.summary)}
    </article>`
      )
      .join('\n')}
  </div>
</section>
${discussionBand(config.brand)}`
}

function renderAbout() {
  return `<section class="block shell">
  <div class="section-head">
    ${p('About Us|關於我們|关于我们', 'eyebrow')}
    ${h(1, config.about.intro)}
  </div>
  <div class="card-grid">
    ${config.about.pillars
      .map(
        pl => `<article class="card">
      <span class="card-badge">${esc(pl.num)}</span>
      ${h(3, pl.title)}
      ${p(pl.body)}
    </article>`
      )
      .join('\n')}
  </div>
</section>
${discussionBand(config.brand)}`
}

function renderContact() {
  const email = esc(config.brand.email)
  return `<section class="block shell">
  <div class="contact-grid">
    <div>
      ${p('Direct Engineering Desk|直連工程與商務團隊|直连工程与商务团队', 'eyebrow')}
      ${h(1, 'Start a direct email conversation.|直接開啟電郵項目溝通。|直接开启邮件项目沟通。')}
      ${p('No accounts or form traps. Compose your requirements here to launch your own email client or copy a structured inquiry brief.|無需註冊帳號。填寫基本需求即可一鍵拉起本地郵箱客戶端，或複製標準詢盤正文直接發送。|无需注册账号。填写基本需求即可一键拉起本地邮箱客户端，或复制标准询盘正文直接发送。', 'hero-summary')}
      <div class="card" style="margin-top:24px">
        <span class="card-badge">${tx('Official Email|官方業務郵箱|官方业务邮箱')}</span>
        <h3><a href="mailto:${email}">${email}</a></h3>
        ${p(config.brand.location)}
      </div>
    </div>
    <form id="inquiry-form" class="card" data-email="${email}">
      <div class="field">
        <label for="f-name">${tx('Your Name|您的稱呼|您的称呼')}</label>
        <input id="f-name" name="name" type="text" autocomplete="name" required>
      </div>
      <div class="field">
        <label for="f-company">${tx('Company & Country|公司與所在國家|公司与所在国家')}</label>
        <input id="f-company" name="company" type="text" autocomplete="organization">
      </div>
      <div class="field">
        <label for="f-product">${tx('Product Interest|關注產品|关注产品')}</label>
        <select id="f-product" name="product">
          ${config.products.map(pr => `<option value="${esc(words(pr.name)[0])}">${esc(words(pr.name)[0])}</option>`).join('\n')}
          <option value="Custom OEM / Sample">Custom OEM / Sample</option>
        </select>
      </div>
      <div class="field">
        <label for="f-message">${tx('Specifications, Quantity & Schedule|規格、數量與交期說明|规格、数量与交期说明')}</label>
        <textarea id="f-message" name="message" required></textarea>
      </div>
      <div class="cta-row" style="justify-content:flex-start">
        <button type="submit" class="btn btn-primary">${icon('mail')}${tx('Open Email Draft|開啟郵件草稿|打开邮件草稿')}</button>
        <button type="button" id="copy-inquiry" class="btn btn-ghost">${icon('copy')}${tx('Copy Brief|複製詢盤文本|复制询盘文本')}</button>
      </div>
      <div id="form-status" class="form-status" aria-live="polite"></div>
    </form>
  </div>
</section>`
}

function render404() {
  return `<section class="block shell" style="text-align:center">
  ${p('404', 'eyebrow')}
  ${h(1, 'Page not found.|找不到該頁面。|找不到该页面。')}
  ${p('Use the navigation bar above or return to the homepage.|請使用上方導覽列或返回首頁。|请使用上方导航栏或返回首页。', 'hero-summary')}
  <div class="cta-row">${cta('index.html', 'Back Home|返回首頁|返回首页', true)}</div>
</section>`
}

const RENDERERS = {
  index: renderIndex,
  products: renderProducts,
  compare: renderCompare,
  cases: renderCases,
  about: renderAbout,
  contact: renderContact,
  '404': render404
}

const cssHash = createHash('sha256').update(readFileSync('desk/screen.css')).digest('hex').slice(0, 10)
const jsHash = createHash('sha256').update(readFileSync('desk/client.js')).digest('hex').slice(0, 10)
const base = config.brand.domain.replace(/\/+$/, '') + '/'

const prePaintScript = `<script>(()=>{try{var q=new URLSearchParams(location.search),t=q.get('theme')||localStorage.getItem('opc-site-appearance')||'auto';var h=new Date().getHours();document.documentElement.dataset.theme=t==='light'||t==='dark'?t:(h>=7&&h<19?'light':'dark');}catch(e){}})();</script>`

for (const [page, render] of Object.entries(RENDERERS)) {
  const [tEn, tHk, tCn] = words(PAGE_TITLES[page])
  const fullEn = esc(`${config.brand.nameEn} | ${tEn}`)
  const fullHk = esc(`${config.brand.nameHk || config.brand.nameZh}｜${tHk}`)
  const fullCn = esc(`${config.brand.nameZh || config.brand.nameEn}｜${tCn}`)
  const desc = esc(words(config.brand.tagline)[0])
  const canonical = base + (page === 'index' ? '' : `${page}.html`)

  const html = `<!doctype html>
<html lang="${esc(langs[0])}" data-preset="${esc(preset)}" data-langs="${esc(langs.join(','))}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${page === '404' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(canonical)}">`}
  <meta name="theme-color" content="#08090a">
  <meta name="description" content="${desc}">
  <meta property="og:title" content="${fullEn}">
  <meta property="og:description" content="${desc}">
  <meta property="og:type" content="website">
  <title data-en="${fullEn}" data-hk="${fullHk}" data-cn="${fullCn}">${fullEn}</title>
  ${prePaintScript}
  <link rel="stylesheet" href="desk/screen.css?v=${cssHash}">
  <script src="desk/client.js?v=${jsHash}" defer></script>
</head>
<body data-page="${esc(page)}">
${masthead(page)}
<main id="main" tabindex="-1">
${render()}
</main>
${footer()}
</body>
</html>
`
  writeFileSync(`${page}.html`, html, 'utf8')
}

const urls = Object.keys(RENDERERS)
  .filter(k => k !== '404')
  .map(k => `  <url><loc>${base}${k === 'index' ? '' : `${k}.html`}</loc></url>`)
  .join('\n')
writeFileSync(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  'utf8'
)
writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`, 'utf8')
console.log(`Built ${Object.keys(RENDERERS).length - 1} pages + 404 (preset=${preset}).`)
