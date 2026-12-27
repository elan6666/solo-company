// Zero-dependency Apple-Aligned Flagship Static Site Builder
// Builds 7 full flagship pages + 404 + sitemap.xml + robots.txt directly from site.config.mjs
// Run: node src/build.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import config from '../site.config.mjs'
import { attr, brandWordmark, closer, cta, discussionBand, esc, faqSection, h, icon, link, localNav, p, tag, tx, words } from './ui.mjs'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const PRESETS = new Set(['industrial-precision', 'consumer-studio', 'atelier-editorial'])
const preset = PRESETS.has(config.preset) ? config.preset : 'industrial-precision'
const langs = Array.isArray(config.languages) && config.languages.length ? config.languages : ['en', 'zh-CN']
const accentHex =
  config.themeOverrides?.accentDark ||
  (preset === 'consumer-studio' ? '#2997ff' : preset === 'atelier-editorial' ? '#d4ad7d' : '#6edacc')

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
}

// Generate sleek architectural fallback visuals when user real photos are not yet supplied
function generateArtSvg(id, codeLabel, mode = 'dark', variant = 0) {
  const bg = mode === 'light' ? '#eef1f3' : '#0c1114'
  const grid = mode === 'light' ? 'rgba(29,29,31,0.08)' : 'rgba(148,163,184,0.13)'
  const stroke = mode === 'light' ? '#006c68' : accentHex
  const shapes = [
    `<rect x="150" y="95" width="340" height="210" rx="22" fill="none" stroke="${stroke}" stroke-width="2.2"/>
     <line x1="150" y1="165" x2="490" y2="165" stroke="${stroke}" stroke-opacity="0.38" stroke-dasharray="6 6"/>
     <line x1="150" y1="235" x2="490" y2="235" stroke="${stroke}" stroke-opacity="0.38" stroke-dasharray="6 6"/>
     <circle cx="246" cy="200" r="34" fill="${stroke}" fill-opacity="0.14" stroke="${stroke}" stroke-width="2"/>
     <circle cx="394" cy="200" r="34" fill="none" stroke="${stroke}" stroke-width="2" stroke-dasharray="4 4"/>
     <line x1="280" y1="200" x2="360" y2="200" stroke="${stroke}" stroke-width="2"/>`,
    `<polygon points="320,86 462,164 462,262 320,316 178,262 178,164" fill="${stroke}" fill-opacity="0.08" stroke="${stroke}" stroke-width="2.2"/>
     <polygon points="320,126 416,178 416,244 320,282 224,244 224,178" fill="none" stroke="${stroke}" stroke-opacity="0.55" stroke-width="1.6"/>
     <circle cx="320" cy="204" r="22" fill="${stroke}" fill-opacity="0.22" stroke="${stroke}" stroke-width="2"/>`,
    `<rect x="140" y="112" width="144" height="176" rx="16" fill="${stroke}" fill-opacity="0.08" stroke="${stroke}" stroke-width="2"/>
     <rect x="356" y="112" width="144" height="176" rx="16" fill="none" stroke="${stroke}" stroke-width="2"/>
     <path d="M284 200 H356 M342 188 L356 200 L342 212" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
     <line x1="162" y1="158" x2="262" y2="158" stroke="${stroke}" stroke-opacity="0.55" stroke-width="2"/>
     <line x1="378" y1="168" x2="478" y2="168" stroke="${stroke}" stroke-opacity="0.55" stroke-width="2"/>`
  ]
  const outPath = `assets/generated/${id}.svg`
  writeFileSync(
    outPath,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" role="img" aria-label="${esc(codeLabel)}">
  <defs><pattern id="g-${esc(id)}" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M 32 0 L 0 0 0 32" fill="none" stroke="${grid}" stroke-width="1"/></pattern></defs>
  <rect width="640" height="400" fill="${bg}"/>
  <rect width="640" height="400" fill="url(#g-${esc(id)})"/>
  ${shapes[variant % shapes.length]}
</svg>\n`,
    'utf8'
  )
  return outPath
}

ensureDir('assets/generated')
const pickVisual = (candidate, fallbackId, label, mode = 'dark', variant = 0) =>
  candidate && existsSync(candidate) ? candidate : generateArtSvg(fallbackId, label, mode, variant)

const stageImages = config.hero.stages.map((s, i) => pickVisual(s.image, `stage-${s.id}`, s.code, 'dark', i))
const billboards = (config.billboards || []).map((b, i) => ({
  ...b,
  resolvedImg: pickVisual(b.image, `billboard-${b.id || i}`, `SYSTEM · 0${i + 1}`, 'dark', i + 1)
}))
const duets = (config.duets || []).map((d, i) => ({
  ...d,
  resolvedImg: pickVisual(d.image, `duet-${i}`, `FEATURE · 0${i + 1}`, d.style === 'snow' ? 'light' : 'dark', i)
}))
const productImages = config.products.map((pr, i) => pickVisual(pr.image, `prod-${pr.id}`, pr.id.toUpperCase(), 'dark', i))
const scenarioImages = config.scenarios.map((sc, i) => pickVisual(sc.image, `scene-${i}`, `APPLICATION · 0${i + 1}`, 'dark', i + 2))
const coverLight = pickVisual(config.about?.coverLight, 'cover-light', 'BRAND · DAYLIGHT', 'light', 1)
const coverDark = pickVisual(config.about?.coverDark, 'cover-dark', 'BRAND · NIGHT', 'dark', 1)

const TITLES = {
  index: 'Overview|首頁|首页',
  products: 'Products|產品系列|产品系列',
  compare: 'Compare|系統比較|系统比较',
  cases: 'Applications|應用與文章|应用与文章',
  support: 'Support|技術支援|技术支持',
  about: 'About|關於我們|关于我们',
  privacy: 'Privacy & Terms|隱私與條款|隐私与条款',
  contact: 'Contact|聯絡我們|联系我们',
  '404': 'Page Not Found|找不到頁面|找不到页面'
}

const TOPICS = [
  [
    'products',
    [
      ['Explore Series|探索產品|探索产品', config.products.map(pr => [`products.html#prod-${pr.id}`, pr.name])],
      [
        'Compare & Specs|對比與規格|对比与规格',
        [
          ['compare.html', 'Compare side by side|並排比較型號|并排对比型号'],
          ['products.html', 'Full product lineup|全部產品詳情|全部产品详情'],
          ['contact.html?sample=1', 'Request a sample|索取測試樣品|索取测试样品']
        ]
      ],
      [
        'Resources|工程資源|工程资源',
        [
          ['support.html#strength', 'Verified metrics|實測關鍵指標|实测关键指标'],
          ['support.html#email-desk', 'Direct email desk|電郵一對一對接|邮件一对一对接'],
          ['contact.html', 'Get a quote|索取項目報價|获取项目报价']
        ]
      ]
    ]
  ],
  [
    'cases',
    [
      ['Applications|應用場景|应用场景', config.scenarios.slice(0, 4).map(sc => ['cases.html#scenarios', sc.title])],
      ['Technical Notes|技術專欄|技术专栏', (config.insights || []).slice(0, 3).map(it => ['cases.html#insights', it.title])],
      ['Next Steps|下一步|下一步', [['products.html', TITLES.products], ['compare.html', TITLES.compare], ['contact.html', TITLES.contact]]]
    ]
  ],
  [
    'support',
    [
      [
        'Project Support|項目支援|项目支持',
        [
          ['support.html', 'Support overview|技術支援總覽|技术支持总览'],
          ['support.html#email-desk', 'Email enquiry guide|電郵諮詢指引|邮件咨询指引'],
          ['support.html#faq', 'Common questions|常見問題|常见问题']
        ]
      ],
      [
        'How We Help|支援範圍|支持范围',
        (config.support?.audiences || []).map(a => [a.url, a.title])
      ],
      [
        'Direct Contact|直連窗口|直连窗口',
        [
          ['contact.html', TITLES.contact],
          [`mailto:${config.brand.email}`, config.brand.email]
        ]
      ]
    ]
  ],
  [
    'about',
    [
      [
        'The Company|關於企業|关于企业',
        [
          ['about.html', 'Who we are|企業簡介|企业简介'],
          ['about.html#pillars', 'Core principles|核心原則|核心原则'],
          ['cases.html', TITLES.cases]
        ]
      ],
      [
        'Systems|產品與比較|产品与对比',
        [
          ['products.html', TITLES.products],
          ['compare.html', TITLES.compare]
        ]
      ],
      [
        'Get in Touch|聯絡我們|联系我们',
        [
          ['contact.html', 'Compose enquiry|填寫詢盤草稿|填写询盘草稿'],
          [`mailto:${config.brand.email}`, config.brand.email]
        ]
      ]
    ]
  ],
  [
    'contact',
    [
      [
        'Direct Desk|商務對接|商务对接',
        [
          ['contact.html', 'Open enquiry brief|填寫項目詢盤|填写项目询盘'],
          ['contact.html?sample=1', 'Request sample|索取樣品|索取样品']
        ]
      ],
      ['Prepare|發信準備|发信准备', [['support.html#email-desk', 'What to include|郵件附帶資訊|邮件附带信息'], ['compare.html', TITLES.compare]]],
      ['Official Email|官方郵箱|官方邮箱', [[`mailto:${config.brand.email}`, config.brand.email]]]
    ]
  ]
]

const groupFor = page => (page === 'compare' ? 'products' : page === 'index' ? 'products' : page === 'privacy' ? 'about' : page)

function masthead(page) {
  const flyouts = TOPICS.map(
    ([key, groups]) => `<div class="flyout" data-fly="${key}" id="fly-${key}" hidden>
  <button type="button" class="menu-back">${icon('back')}${tx('Menu|選單|菜单')}</button>
  ${groups
    .map(
      ([label, rows]) =>
        `<div class="fly-list">${tag('p', label)}${rows.map(([url, name]) => link(url, name, 'fly-link')).join('')}</div>`
    )
    .join('\n')}
</div>`
  ).join('\n')

  const langButtons = langs
    .map(code => {
      const label = code === 'en' ? 'English' : code === 'zh-HK' ? '繁體中文' : '简体中文'
      return `<button type="button" data-lang="${esc(code)}" aria-pressed="${code === langs[0]}">${label}</button>`
    })
    .join('\n')

  return `<a class="skip-link" href="#main" ${attr('Skip to content|跳至主要內容|跳到主要内容')}>${tx('Skip to content|跳至主要內容|跳到主要内容')}</a>
<header class="masthead">
  <div class="bar">
    ${brandWordmark(config.brand)}
    <nav class="topic-row" id="topics" ${attr('Main navigation|主導覽|主导航')}>
      ${TOPICS.map(
        ([key]) =>
          `<button class="topic" type="button" data-topic="${key}" aria-expanded="false" aria-controls="fly-${key}"${
            groupFor(page) === key && page !== 'index' ? ' aria-current="true"' : ''
          }>${tx(TITLES[key])}${icon('right')}</button>`
      ).join('\n')}
    </nav>
    <div class="utilities">
      <button type="button" class="utility search-key" data-dialog="search" aria-haspopup="dialog" ${attr('Search|搜尋|搜索')}>
        ${icon('search')}
      </button>
      <button type="button" class="utility language-key" aria-controls="languages" aria-expanded="false" ${attr('Language|語言|语言')}>
        ${icon('globe')}<span>EN</span>
      </button>
      <button type="button" class="utility appearance-key" aria-controls="appearance" aria-expanded="false" ${attr('Appearance|外觀|外观')}>
        ${icon('appearance')}
      </button>
      <button type="button" class="nav-toggle" aria-controls="topics" aria-expanded="false" ${attr('Menu|選單|菜单')}>
        <i></i><i></i>
      </button>
    </div>
    <div id="languages" class="pocket" hidden>${langButtons}</div>
    <div id="appearance" class="pocket" hidden>
      <button type="button" data-appearance="auto" aria-pressed="true">${icon('appearance')}${tx('Automatic|自動（日夜）|自动（日夜）')}</button>
      <button type="button" data-appearance="light" aria-pressed="false">${icon('sun')}${tx('Light|淺色|浅色')}</button>
      <button type="button" data-appearance="dark" aria-pressed="false">${icon('moon')}${tx('Dark|深色|深色')}</button>
    </div>
  </div>
  <div class="fly-wrap" hidden>${flyouts}</div>
</header>
<div class="menu-scrim" hidden></div>
<dialog id="search" class="sheet" aria-labelledby="dir-title">
  <div>
    ${closer()}
    ${tag('h2', `Search ${config.brand.shortNameEn || config.brand.nameEn}|搜尋站內內容|搜索站内内容`, 'id="dir-title"')}
    <label class="search-box">
      ${icon('search')}
      <input type="search" autocomplete="off" aria-label="Search site" ${attr('Products, specs, support…|產品、規格、技術支援…|产品、规格、技术支持…', 'placeholder')}>
    </label>
    <div id="search-count" class="visually-hidden" role="status"></div>
    <div class="directory-results"></div>
  </div>
</dialog>`
}

function footer(page) {
  const email = esc(config.brand.email)
  const cols = [
    ['Systems|產品系統|产品系统', [['products.html', TITLES.products], ['compare.html', TITLES.compare], ...config.products.map(pr => [`products.html#prod-${pr.id}`, pr.name])]],
    ['Applications|應用場景|应用场景', [['cases.html', TITLES.cases], ...config.scenarios.slice(0, 3).map(sc => ['cases.html#scenarios', sc.title])]],
    ['Insights|工程洞察|工程洞察', (config.insights || []).slice(0, 3).map(it => ['cases.html#insights', it.title])],
    ['Support|技術支援|技术支持', [['support.html', TITLES.support], ['support.html#strength', 'Verified Metrics|關鍵指標|关键指标'], ['support.html#faq', 'FAQs|常見問題|常见问题']]],
    ['Company|公司與聯絡|公司与联系', [['about.html', TITLES.about], ['contact.html', TITLES.contact], ['privacy.html', TITLES.privacy], [`mailto:${email}`, email]]]
  ]
  return `<footer class="directory-foot">
  <div class="shell">
    <div class="crumbs">
      ${brandWordmark(config.brand)}
      ${page === 'index' ? '' : `${icon('right')}${tx(TITLES[page])}`}
    </div>
    <div class="foot-groups">
      ${cols
        .map(
          ([title, items]) =>
            `<div>${tag('h3', title)}${items.map(([u, l]) => link(u, l, 'foot-link')).join('')}</div>`
        )
        .join('\n')}
    </div>
    <div class="foot-details">
      <span>${tx(config.brand.copyright)}</span>
      <a href="mailto:${email}">${email}</a>
      ${link('#top', 'Back to top ↑|返回頂部 ↑|回到顶部 ↑', 'foot-link')}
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
            ${st.metrics.map(m => `<div><dt>${tx(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('\n')}
          </dl>
        </div>
      </div>`
        )
        .join('\n')}
    </div>
  </div>
</section>

<div class="home-bands">
  ${billboards
    .map(
      b => `<section class="billboard" id="show-${esc(b.id)}">
    <div class="billboard-art" data-parallax><img src="${esc(b.resolvedImg)}" alt="${esc(words(b.title)[0])}" loading="lazy" decoding="async"></div>
    <div class="billboard-copy">
      ${h(2, b.title)}
      ${p(b.tagline)}
      <div class="actions">
        ${cta(b.primaryUrl, b.primaryLabel, true)}
        ${cta(b.secondaryUrl, b.secondaryLabel, false)}
      </div>
    </div>
  </section>`
    )
    .join('\n')}

  <section class="duets" ${attr('Highlights|核心亮點|核心亮点')}>
    ${duets
      .map(
        d => `<a class="duet ${esc(d.style || 'full-tile')}" href="${esc(d.url)}">
      <div>
        ${h(2, d.title)}
        ${p(d.desc)}
        <span class="duet-action">${tx('Explore|探索|探索')}${icon('right')}</span>
      </div>
      <img src="${esc(d.resolvedImg)}" alt="" loading="lazy" decoding="async">
    </a>`
      )
      .join('\n')}
  </section>
</div>

<section class="block" data-rail>
  <div class="shell section-heading">
    <div>
      ${p('Applications|應用場景|应用场景', 'overline')}
      ${h(2, 'Engineered for demanding conditions.|為嚴苛現場環境而生。|为严苛现场环境而生。')}
    </div>
    <div class="transport">
      <button type="button" data-shift="-1" ${attr('Previous|上一項|上一项')}>${icon('back')}</button>
      <button type="button" data-shift="1" ${attr('Next|下一項|下一项')}>${icon('right')}</button>
    </div>
  </div>
  <div class="slide-track">
    ${scenarios
      .map(
        (sc, idx) => `<a class="picture-link" href="cases.html#scenarios">
      <div class="picture"><img src="${esc(scenarioImages[idx])}" alt="${esc(words(sc.title)[0])}" loading="lazy" decoding="async"></div>
      <div class="picture-name">${h(3, sc.title)}${icon('right')}</div>
      ${p(sc.caption)}
    </a>`
      )
      .join('\n')}
  </div>
</section>

<section class="tone block">
  <div class="shell">
    <div class="section-heading">
      <div>
        ${p('Field Insights|客戶問答與工程洞察|客户问答与工程洞察', 'overline')}
        ${h(2, 'Real questions from real projects.|來自真實項目溝通的技術筆記。|来自真实项目沟通的技术笔记。')}
      </div>
      ${link('cases.html#insights', 'All notes|全部文章|全部文章')}
    </div>
    <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr))">
      ${(insights || [])
        .map(
          item => `<article class="card" data-reveal>
        <span class="card-badge">${esc(item.date)} · ${tx(item.tag)}</span>
        ${h(3, item.title)}
        ${p(item.summary)}
      </article>`
        )
        .join('\n')}
    </div>
  </div>
</section>

${faqSection(faqs)}
${discussionBand(brand)}`
}

function renderProducts() {
  return `${localNav(TITLES.products, config.products.map(pr => [`#prod-${pr.id}`, pr.name]), 'contact.html?sample=1', 'Request Sample|索取樣品|索取样品')}
<section class="shell top-section">
  ${p('Product Systems|產品系統詳情|产品系统详情', 'overline')}
  ${h(1, 'Precision engineered for direct specification.|面向專業採購與工程設計的規格詳解。|面向专业采购与工程设计的规格详解。', 'display')}
  ${p('Inspect material grades, dimensional coverage, and verification standards across our core lineup.|依材質等級、規格範圍與核驗口徑，快速對齊最適合您項目的型號。|依材质等级、规格范围与核验口径，快速对齐最适合您项目的型号。', 'lead')}
</section>
${config.products
  .map(
    (pr, idx) => `<section class="${idx % 2 === 1 ? 'tone ' : ''}block" id="prod-${esc(pr.id)}">
  <div class="shell split${idx % 2 === 1 ? ' reverse' : ''}" data-reveal>
    <div class="split-media"><img src="${esc(productImages[idx])}" alt="${esc(words(pr.name)[0])}" loading="lazy" decoding="async"></div>
    <div>
      <span class="card-badge">${tx(pr.badge)}</span>
      ${h(2, pr.name)}
      ${p(pr.summary)}
      <dl class="spec-dl">
        <dt>${tx('Material|材質|材质')}</dt><dd>${esc(pr.material)}</dd>
        <dt>${tx('Dimensions|尺寸範圍|尺寸范围')}</dt><dd>${esc(pr.sizeRange)}</dd>
        <dt>${tx('Verification|核驗口徑|核验口径')}</dt><dd>${tx(pr.corrosion)}</dd>
        <dt>${tx('Best For|推薦場景|推荐场景')}</dt><dd>${tx(pr.bestFor)}</dd>
      </dl>
      <div class="action-row">
        ${cta(`contact.html?zone=${encodeURIComponent(pr.id)}&sample=1`, 'Request Sample|索取樣品|索取样品', true)}
        ${link('compare.html', 'Compare models|對比其他型號|对比其他型号')}
      </div>
    </div>
  </div>
</section>`
  )
  .join('\n')}
${discussionBand(config.brand)}`
}

function renderCompare() {
  const cols = config.products.slice(0, 3)
  const optionHtml = cols.map(pr => `<option value="${esc(pr.id)}">${esc(words(pr.name)[0])}</option>`).join('')
  const rows = [
    ['Positioning|產品定位|产品定位', pr => tx(pr.badge)],
    ['Material Grade|材質牌號|材质牌号', pr => esc(pr.material)],
    ['Size Range|尺寸範圍|尺寸范围', pr => esc(pr.sizeRange)],
    ['Verification|性能核驗|性能核验', pr => tx(pr.corrosion)],
    ['Primary Applications|主力應用場景|主力应用场景', pr => tx(pr.bestFor)],
    ['Key Highlights|核心特點|核心特点', pr => pr.highlights.map(hl => tx(hl)).join('<br>')]
  ]

  return `<section class="shell comparison">
  ${p('Side-by-Side Comparison|並排系統對比|并排系统对比', 'overline')}
  ${h(1, 'Compare systems side by side.|一目了然對比關鍵指標。|一目了然对比关键指标。', 'display')}
  ${p('Switch any column below to inspect two systems directly against your project criteria.|使用下方選單切換任意系列，並排核對核心參數與適用場景。|使用下方菜单切换任意系列，并排核对核心参数与适用场景。', 'lead')}

  <div class="comparison-columns">
    ${cols
      .slice(0, 2)
      .map(
        (pr, idx) => `<div class="system-column" data-compare="${esc(pr.id)}">
      <div class="system-preview"><img src="${esc(productImages[idx])}" alt="${esc(words(pr.name)[0])}"></div>
      <div class="choice">
        <select aria-label="Select product column ${idx + 1}">${optionHtml}</select>
        ${icon('down')}
      </div>
    </div>`
      )
      .join('\n')}
    ${cols[2]
      ? `<div class="system-column" data-compare="${esc(cols[2].id)}" hidden><div class="system-preview"><img src="${esc(productImages[2])}" alt="${esc(words(cols[2].name)[0])}"></div><div class="choice"><select aria-label="Select product column 3">${optionHtml}</select>${icon('down')}</div></div>`
      : ''}
  </div>

  <div class="compare-key">
    ${cols.slice(0, 2).map(pr => `<span>${tx(pr.name)}</span>`).join('\n')}
    ${cols[2] ? `<span hidden>${tx(cols[2].name)}</span>` : ''}
  </div>

  ${rows
    .map(
      ([label, renderCell]) => `<div class="compare-line">
    ${h(2, label)}
    <div>
      ${cols.slice(0, 2).map(pr => `<p>${renderCell(pr)}</p>`).join('\n')}
      ${cols[2] ? `<p hidden>${renderCell(cols[2])}</p>` : ''}
    </div>
  </div>`
    )
    .join('\n')}

  <div class="compare-actions">
    ${cols.slice(0, 2).map(pr => `<div>${cta(`contact.html?zone=${encodeURIComponent(pr.id)}&sample=1`, 'Request Sample|索取樣品|索取样品', true)}</div>`).join('\n')}
    ${cols[2] ? `<div hidden>${cta(`contact.html?zone=${encodeURIComponent(cols[2].id)}&sample=1`, 'Request Sample|索取樣品|索取样品', true)}</div>` : ''}
  </div>
</section>
<div style="height:48px"></div>
${discussionBand(config.brand)}`
}

function renderCases() {
  return `<section class="shell top-section" id="scenarios">
  ${p('Applications & Insights|應用場景與洞察|应用场景与洞察', 'overline')}
  ${h(1, 'Where our systems work—and what buyers ask.|真實應用場景與一線技術問答。|真实应用场景与一线技术问答。', 'display')}
  <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(270px,1fr));margin-top:36px">
    ${config.scenarios
      .map(
        (sc, idx) => `<article class="card" data-reveal>
      <div class="picture" style="border-radius:14px;overflow:hidden;aspect-ratio:16/10;margin-bottom:6px">
        <img src="${esc(scenarioImages[idx])}" alt="${esc(words(sc.title)[0])}" loading="lazy" decoding="async">
      </div>
      <span class="card-badge">${tx(sc.tag)}</span>
      ${h(3, sc.title)}
      ${p(sc.caption)}
    </article>`
      )
      .join('\n')}
  </div>
</section>

<section class="tone block" id="insights">
  <div class="shell">
    ${p('Field Notes|最新專欄文章|最新专栏文章', 'overline')}
    ${h(2, 'Technical Insights|工程實戰筆記|工程实战笔记')}
    <div class="card-grid" style="grid-template-columns:repeat(auto-fit,minmax(290px,1fr));margin-top:28px">
      ${(config.insights || [])
        .map(
          item => `<article class="card" data-reveal>
        <span class="card-badge">${esc(item.date)} · ${tx(item.tag)}</span>
        ${h(3, item.title)}
        ${p(item.summary)}
      </article>`
        )
        .join('\n')}
    </div>
  </div>
</section>
${discussionBand(config.brand)}`
}

function renderSupport() {
  const sup = config.support || {
    heroTitle: 'Direct Technical Support.|直接技術支援|直接技术支持',
    heroLead: 'Contact our team directly by email for tailored specification guidance and samples.|直接透過電郵聯絡我們，獲取客製化規格建議與樣品支援。|直接通过邮件联系我们，获取定制化规格建议与样品支持。',
    keyMetricLabel: 'Verified Sample Reference|代表性樣品核驗指標|代表性样品核验指标',
    keyMetricValue: 'Verified',
    keyMetricNote: 'Project pricing and delivery schedules are confirmed directly by email.|具體報價與交期透過電郵一對一確認。|具体报价与交期通过邮件一对一确认。',
    audiences: []
  }
  const email = esc(config.brand.email)
  return `${localNav(TITLES.support, [['#help', 'How we help|支援範圍|支持范围'], ['#email-desk', 'Email desk|電郵溝通|邮件沟通'], ['#strength', 'Metrics|實測指標|实测指标'], ['#faq', 'FAQs|常見問題|常见问题']], 'contact.html')}
<section class="shell support-start" id="help">
  ${h(1, sup.heroTitle, 'display')}
  ${p(sup.heroLead, 'lead')}
  <div class="audiences">
    ${sup.audiences
      .map(
        a => `<a href="${esc(a.url)}">${icon(a.icon || 'design')}<div>${h(2, a.title)}${icon('arrow')}${p(a.desc)}</div></a>`
      )
      .join('\n')}
  </div>
</section>

<section class="tone block" id="email-desk">
  <div class="shell email-desk">
    <div class="email-desk-lead">
      ${p('Direct Email Desk|電郵一對一對接|邮件一对一对接', 'overline')}
      ${h(2, 'Ask us directly by email.|直接透過電郵詢問。|直接通过邮件询问。')}
      ${p('Send your project conditions, target quantities, or sample destination directly so our technical team can reply with accurate details.|歡迎發送項目工況、目標數量或樣品收件地區，由技術團隊直接給出精準回覆。|欢迎发送项目工况、目标数量或样品收件地区，由技术团队直接给出精准回复。')}
      <a class="email-hero-link" href="mailto:${email}">${icon('mail')}<span>${email}</span></a>
      <div class="action-row">
        ${cta('contact.html', 'Compose Brief|填寫詢盤草稿|填写询盘草稿', true)}
        ${cta(`mailto:${email}`, 'Open Email App|打開電郵程式|打开邮件客户端', false)}
      </div>
    </div>
    <div class="email-desk-guide">
      ${h(3, 'What to include in your email.|郵件中可附上的資訊|邮件中可附上的信息')}
      <ol>
        <li>${h(4, 'Location & Application|項目地點與應用部位|项目地点与应用部位')}${p('Share your target market, project type, and working environment.|說明項目所在地區、建築或設備類型與現場環境。|说明项目所在地区、建筑或设备类型与现场环境。')}</li>
        <li>${h(4, 'Specifications & Quantity|規格要求與預估數量|规格要求与预估数量')}${p('Attach CAD drawings, target sizing, or performance requirements if available.|如有圖紙、尺寸規格或性能指標要求，歡迎一併附上。|如有图纸、尺寸规格或性能指标要求，欢迎一并附上。')}</li>
        <li>${h(4, 'Sample & Schedule|樣品與交期計劃|样品与交期计划')}${p('Let us know if you need a physical evaluation sample and your project timeline.|註明是否需要實物評測樣品及期望交付時程。|注明是否需要实物评测样品及期望交付排期。')}</li>
      </ol>
    </div>
  </div>
</section>

<section class="shell block split" id="strength">
  <div class="split-media"><img src="${esc(productImages[0])}" alt="${esc(words(sup.keyMetricLabel)[0])}" loading="lazy" decoding="async"></div>
  <div>
    ${p(sup.keyMetricLabel, 'overline')}
    ${h(2, 'Verified baseline.|可核驗基準指標。|可核验基准指标。')}
    <p class="number">${esc(sup.keyMetricValue)}</p>
    ${p(sup.keyMetricNote)}
    <div class="action-row">
      ${cta('contact.html?topic=strength', 'Ask About Details|索取更多細節|索取更多细节', true)}
      ${link('compare.html', TITLES.compare)}
    </div>
  </div>
</section>
${faqSection(config.faqs)}
${discussionBand(config.brand)}`
}

function renderAbout() {
  return `${localNav(TITLES.about, [['#pillars', 'Principles|核心原則|核心原则'], ['#contact-band', 'Contact|聯絡我們|联系我们']], 'contact.html')}
<div class="shell top-section">
  ${p('About Us|關於我們|关于我们', 'overline')}
  ${h(1, config.about.intro, 'display')}
  <p class="lead">${tx(config.brand.tagline)}</p>
</div>
<div class="shell">
  <div class="split-media day-pair" data-light-src="${esc(coverLight)}" data-dark-src="${esc(coverDark)}" data-parallax style="aspect-ratio:21/9">
    <img src="${esc(coverLight)}" alt="${esc(config.brand.nameEn)}" fetchpriority="high" decoding="async">
  </div>
</div>
<section class="block shell" id="pillars">
  <div class="card-grid">
    ${config.about.pillars
      .map(
        pl => `<article class="card" data-reveal>
      <span class="card-badge">${esc(pl.num)}</span>
      ${h(3, pl.title)}
      ${p(pl.body)}
    </article>`
      )
      .join('\n')}
  </div>
</section>
<div id="contact-band">${discussionBand(config.brand)}</div>`
}

function renderContact() {
  const email = esc(config.brand.email)
  const ch = config.channels || {}
  const waRaw = String(ch.whatsapp || '').trim()
  const waHref = waRaw ? (/^https?:\/\//i.test(waRaw) ? waRaw : `https://wa.me/${waRaw.replace(/\D+/g, '')}`) : ''
  const wechatId = String(ch.wechat || '').trim()
  const bookingHref = /^https?:\/\//i.test(String(ch.bookingUrl || '').trim()) ? String(ch.bookingUrl).trim() : ''
  const formEndpoint = /^https?:\/\//i.test(String(ch.formEndpoint || '').trim()) ? String(ch.formEndpoint).trim() : ''
  const hasExtraChannels = Boolean(waHref || wechatId || bookingHref)

  const channelBlock = hasExtraChannels
    ? `<div class="card" style="margin-top:16px">
        <span class="card-badge">${tx('Direct Channels|其他直連管道|其他直连渠道')}</span>
        ${waHref ? `<p style="margin-top:10px"><a class="btn btn-ghost" href="${esc(waHref)}" target="_blank" rel="noopener noreferrer">${tx('Chat on WhatsApp|WhatsApp 直接溝通|WhatsApp 直接沟通')}</a></p>` : ''}
        ${wechatId ? `<p style="margin-top:10px;color:var(--muted)">${tx('WeChat ID|微信號|微信号')}: <code>${esc(wechatId)}</code></p>` : ''}
        ${bookingHref ? `<p style="margin-top:10px"><a class="btn btn-ghost" href="${esc(bookingHref)}" target="_blank" rel="noopener noreferrer">${tx('Schedule a Call|預約線上會議|预约线上会议')}</a></p>` : ''}
      </div>`
    : ''

  return `<section class="shell block">
  <div class="contact-grid">
    <div>
      ${p('Direct Engineering Desk|直連工程與商務團隊|直连工程与商务团队', 'overline')}
      ${h(1, 'Start a direct email conversation.|直接開啟電郵項目溝通。|直接开启邮件项目沟通。', 'display')}
      ${p('Select your areas of interest and project stage to assemble a clean email brief—nothing is uploaded to external servers unless online form submission is enabled.|選擇關注系列與項目階段，即可一鍵整理結構化詢盤正文，直接拉起您的本地郵箱發送。|选择关注系列与项目阶段，即可一键整理结构化询盘正文，直接拉起您的本地邮箱发送。', 'lead')}
      <div class="card" style="margin-top:24px">
        <span class="card-badge">${tx('Official Email|官方業務郵箱|官方业务邮箱')}</span>
        <h3><a href="mailto:${email}">${email}</a></h3>
        ${p(config.brand.location)}
      </div>
      ${channelBlock}
    </div>

    <div id="brief-composer" class="card" data-email="${email}"${formEndpoint ? ` data-form-endpoint="${esc(formEndpoint)}"` : ''}>
      <div class="field">
        <label>${tx('1. Select Systems / Sample|1. 選擇關注系列或樣品|1. 选择关注系列或样品')}</label>
        <div class="chip-group" data-chip-group="zones">
          ${config.products.map(pr => `<button type="button" class="chip" aria-pressed="false">${tx(pr.name)}</button>`).join('\n')}
          <button type="button" class="chip is-selected" aria-pressed="true">${tx('Sample Evaluation|實物樣品評測|实物样品评测')}</button>
        </div>
      </div>

      <div class="field">
        <label>${tx('2. Project Stage|2. 當前項目階段|2. 当前项目阶段')}</label>
        <div class="chip-group" data-chip-group="stage">
          <button type="button" class="chip is-selected" aria-pressed="true">${tx('Design / Spec Review|方案選型|方案选型')}</button>
          <button type="button" class="chip" aria-pressed="false">${tx('Tendering / Quote|招標報價|招标报价')}</button>
          <button type="button" class="chip" aria-pressed="false">${tx('Site / Pilot Run|現場施工或試產|现场施工或试产')}</button>
        </div>
      </div>

      <div class="field">
        <label for="project-name">${tx('Project or Company Name|項目名稱或公司名|项目名称或公司名')}</label>
        <input id="project-name" type="text" placeholder="e.g. Harbor Terminal / ABC Engineering">
      </div>
      ${
        formEndpoint
          ? `<div class="field">
        <label for="reply-email">${tx('Your Business Email|您的聯絡郵箱|您的联系邮箱')}</label>
        <input id="reply-email" type="email" placeholder="name@company.com">
      </div>`
          : ''
      }
      <div class="field">
        <label for="project-question">${tx('Specifications, Quantity & Delivery Destination|規格要求、預估數量與收件地區|规格要求、预估数量与收件地区')}</label>
        <textarea id="project-question"></textarea>
      </div>

      <pre id="brief-preview-text" class="brief-preview"></pre>

      <div class="action-row">
        <a id="brief-mailto" class="btn btn-primary" href="mailto:${email}">${icon('mail')}${tx('Open Email Draft|開啟郵件草稿|打开邮件草稿')}</a>
        ${formEndpoint ? `<button type="button" id="brief-submit-btn" class="btn btn-primary">${tx('Send Enquiry Online|線上直接提交|在线直接提交')}</button>` : ''}
        <button type="button" id="brief-copy-btn" class="btn btn-ghost">${icon('copy')}${tx('Copy Brief|複製正文|复制正文')}</button>
      </div>
      <div id="brief-copy-status" class="form-status" aria-live="polite"></div>
    </div>
  </div>
</section>`
}

function renderPrivacy() {
  const entityEn = esc(config.legal?.entityName || config.brand.nameEn)
  const entityZh = esc(config.brand.nameZh || entityEn)
  const entityHk = esc(config.brand.nameHk || entityZh)
  const email = esc(config.brand.email)
  const retention = config.legal?.retentionNote
  return `<section class="shell block">
  <div style="max-width:760px">
    ${p('Privacy & Legal Notice|隱私聲明與法律條款|隐私声明与法律条款', 'overline')}
    ${h(1, 'Zero tracking by default.|預設零追蹤的純靜態官網。|默认零追踪的纯静态官网。', 'display')}
    ${p(
      retention ||
        `This static site operated by ${entityEn} sets no advertising or cross-site tracking cookies. Language and light/dark appearance preferences are stored locally in your browser only.|本網站由 ${entityHk} 營運，屬純靜態網站，預設不寫入任何廣告或跨站追蹤 Cookie。語言與日夜主題偏好僅儲存在您的本機瀏覽器中。|本网站由 ${entityZh} 运营，属纯静态网站，默认不写入任何广告或跨站追踪 Cookie。语言与日夜主题偏好仅保存在您的本地浏览器中。`,
      'lead'
    )}
  </div>
  <div class="card-grid" style="margin-top:32px">
    <article class="card">
      <span class="card-badge">01</span>
      ${h(3, 'Enquiry Data Handling|詢盤資料使用|询盘资料使用')}
      ${p(`When you send an email to ${email} or contact us via a listed business channel, your message details are used strictly to evaluate technical fit, provide samples, or prepare quotations.|當您發送電郵至 ${email} 或透過頁內公開商務管道聯繫時，相關資訊僅用於規格對接、寄樣或報價回覆。|当您发送邮件至 ${email} 或通过页内公开商务渠道联系时，相关信息仅用于规格对接、寄样或报价回复。`)}
    </article>
    <article class="card">
      <span class="card-badge">02</span>
      ${h(3, 'Verified Specifications|參數與事實口徑|参数与事实口径')}
      ${p('Published metrics correspond to documented inspection baselines; final project quantities, lead time, and commercial terms are confirmed directly in writing.|站內公開指標對應已核實批次基準；具體項目數量、交期與商務條款均以雙方書面報價為準。|站内公开指标对应已核实批次基准；具体项目数量、交期与商务条款均以双方书面报价为准。')}
    </article>
    <article class="card">
      <span class="card-badge">03</span>
      ${h(3, 'Contact & Deletion Requests|資料查閱與刪除|资料查阅与删除')}
      ${p(`To update or delete prior enquiry correspondence, email ${email} with your company name and request details.|如需查詢、更正或刪除過往詢盤郵件記錄，請直接聯繫 ${email}。|如需查询、更正或删除过往询盘邮件记录，请直接联系 ${email}。`)}
    </article>
  </div>
</section>
<div id="contact-band">${discussionBand(config.brand)}</div>`
}

function render404() {
  return `<section class="shell block" style="text-align:center;min-height:52svh;display:grid;place-content:center">
  ${p('404', 'overline')}
  ${h(1, 'Page not found.|找不到該頁面。|找不到该页面。', 'display')}
  ${p('Use the menu above or return to the homepage.|請使用上方導覽列或返回首頁。|请使用上方导航栏或返回首页。', 'lead')}
  <div class="cta-row" style="justify-content:center">${cta('index.html', 'Back Home|返回首頁|返回首页', true)}</div>
</section>`
}

const RENDERERS = {
  index: renderIndex,
  products: renderProducts,
  compare: renderCompare,
  cases: renderCases,
  support: renderSupport,
  about: renderAbout,
  privacy: renderPrivacy,
  contact: renderContact,
  '404': render404
}

const cssHash = createHash('sha256').update(readFileSync('desk/screen.css')).digest('hex').slice(0, 10)
const jsHash = createHash('sha256').update(readFileSync('desk/client.js')).digest('hex').slice(0, 10)
const base = config.brand.domain.replace(/\/+$/, '') + '/'
const shortBrandEn = config.brand.shortNameEn || config.brand.nameEn
const monoInitial = (shortBrandEn.replace(/[^A-Za-z0-9]/g, '').slice(0, 1) || 'S').toUpperCase()

// Generate brand SVG favicon & 1200x630 OpenGraph social preview card
writeFileSync(
  'favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#08090a"/><circle cx="32" cy="32" r="20" fill="none" stroke="${esc(accentHex)}" stroke-width="2.5"/><text x="32" y="40" text-anchor="middle" fill="#f5f5f7" font-family="-apple-system,Helvetica Neue,sans-serif" font-size="26" font-weight="600">${esc(monoInitial)}</text></svg>\n`,
  'utf8'
)

// Zero-dependency deterministic 1200x630 PNG generator (fallback if rsvg-convert is absent)
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  return (c ^ 0xffffffff) >>> 0
}
function pngChunk(type, data) {
  const head = Buffer.from(type, 'ascii')
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([head, data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}
function parseHexRgb(hex) {
  const clean = String(hex || '#6edacc').replace(/^#/, '')
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean.padEnd(6, '0').slice(0, 6)
  return [parseInt(full.slice(0, 2), 16) || 110, parseInt(full.slice(2, 4), 16) || 218, parseInt(full.slice(4, 6), 16) || 204]
}
function writeSolidPng(outPath, w, h, hex) {
  const [ar, ag, ab] = parseHexRgb(hex)
  const stride = w * 3 + 1
  const raw = Buffer.alloc(stride * h)
  for (let y = 0; y < h; y++) {
    const rowStart = y * stride
    raw[rowStart] = 0
    const isBand = y >= 92 && y <= 98
    const isFrame = y === 48 || y === h - 48
    for (let x = 0; x < w; x++) {
      const idx = rowStart + 1 + x * 3
      const accentBar = isBand && x >= 84 && x <= 220
      const gridLine = (x % 64 === 0 || y % 64 === 0) && x > 48 && x < w - 48 && y > 48 && y < h - 48
      const border = (isFrame && x >= 48 && x <= w - 48) || ((x === 48 || x === w - 48) && y >= 48 && y <= h - 48)
      if (accentBar) {
        raw[idx] = ar; raw[idx + 1] = ag; raw[idx + 2] = ab
      } else if (border) {
        raw[idx] = Math.round(ar * 0.45); raw[idx + 1] = Math.round(ag * 0.45); raw[idx + 2] = Math.round(ab * 0.45)
      } else if (gridLine) {
        raw[idx] = 24; raw[idx + 1] = 29; raw[idx + 2] = 35
      } else {
        raw[idx] = 8 + Math.round((y / h) * 8)
        raw[idx + 1] = 9 + Math.round((y / h) * 11)
        raw[idx + 2] = 11 + Math.round((x / w) * 10)
      }
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
  writeFileSync(outPath, png)
}

writeFileSync(
  'assets/generated/og-card.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><defs><pattern id="og-grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="1"/></pattern></defs><rect width="1200" height="630" fill="#08090a"/><rect width="1200" height="630" fill="url(#og-grid)"/><rect x="84" y="96" width="56" height="4" rx="2" fill="${esc(accentHex)}"/><text x="84" y="156" fill="${esc(accentHex)}" font-family="-apple-system,Helvetica Neue,sans-serif" font-size="22" font-weight="600" letter-spacing="1.8">${esc(shortBrandEn.toUpperCase())}</text><text x="84" y="290" fill="#f5f5f7" font-family="-apple-system,Helvetica Neue,sans-serif" font-size="58" font-weight="700" letter-spacing="-1.5">${esc(config.brand.nameEn.slice(0, 36))}</text><text x="84" y="365" fill="#b8bbbe" font-family="-apple-system,Helvetica Neue,sans-serif" font-size="26">${esc(words(config.brand.tagline)[0].slice(0, 74))}</text><text x="84" y="534" fill="#94a3b8" font-family="ui-monospace,Menlo,monospace" font-size="20">${esc(config.brand.domain.replace(/^https?:\/\//, ''))} · ${esc(config.brand.email)}</text></svg>\n`,
  'utf8'
)

let ogPngDone = false
try {
  execFileSync('rsvg-convert', ['-w', '1200', '-h', '630', 'assets/generated/og-card.svg', '-o', 'assets/generated/og-card.png'], { stdio: 'ignore' })
  ogPngDone = existsSync('assets/generated/og-card.png')
} catch {}
if (!ogPngDone) {
  writeSolidPng('assets/generated/og-card.png', 1200, 630, accentHex)
}

function buildJsonLd(page) {
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: config.brand.nameEn,
    url: base,
    email: config.brand.email,
    description: words(config.brand.tagline)[0]
  }
  const graph = [org]
  if (page === 'products' && Array.isArray(config.products) && config.products.length) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${config.brand.nameEn} Products`,
      itemListElement: config.products.map((pr, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Product',
          name: words(pr.name)[0],
          description: words(pr.summary)[0],
          material: pr.material || 'Verified Grade'
        }
      }))
    })
  }
  if ((page === 'support' || page === 'index') && Array.isArray(config.faqs) && config.faqs.length) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: config.faqs.map(([q, a]) => ({
        '@type': 'Question',
        name: words(q)[0],
        acceptedAnswer: {
          '@type': 'Answer',
          text: words(a)[0]
        }
      }))
    })
  }
  const raw = JSON.stringify(graph.length === 1 ? graph[0] : graph).replaceAll('</', '<\\/')
  return `<script type="application/ld+json">${raw}</script>`
}

const cfBeaconToken = String(config.analytics?.cloudflareBeaconToken || '').trim()
const analyticsSnippet = cfBeaconToken
  ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${esc(JSON.stringify({ token: cfBeaconToken }))}'></script>`
  : ''

const themeOverrideCss =
  config.themeOverrides?.accentDark || config.themeOverrides?.accentLight
    ? `<style>:root{${config.themeOverrides.accentDark ? `--accent:${config.themeOverrides.accentDark};--action:${config.themeOverrides.accentDark};` : ''}}:root[data-theme="light"]{${config.themeOverrides.accentLight ? `--accent:${config.themeOverrides.accentLight};--action:${config.themeOverrides.accentLight};` : ''}}</style>`
    : ''

const searchIndexPayload = JSON.stringify([
  { url: 'products.html', title: words(TITLES.products), keywords: 'products specs models 规格 产品' },
  { url: 'compare.html', title: words(TITLES.compare), keywords: 'compare side by side 对比 比较' },
  { url: 'cases.html', title: words(TITLES.cases), keywords: 'applications insights blog cases 案例 文章' },
  { url: 'support.html', title: words(TITLES.support), keywords: 'support faq email sample 技术 支持 样品' },
  { url: 'about.html', title: words(TITLES.about), keywords: 'about company pillars 公司 原则' },
  { url: 'privacy.html', title: words(TITLES.privacy), keywords: 'privacy legal gdpr terms 隐私 条款' },
  { url: 'contact.html', title: words(TITLES.contact), keywords: 'contact email quote sample 联系 报价 邮件' },
  ...config.products.map(pr => ({ url: `products.html#prod-${pr.id}`, title: words(pr.name), keywords: `${pr.material} ${pr.sizeRange}` }))
])

const prePaintScript = `<script>(()=>{try{var q=new URLSearchParams(location.search),r=document.documentElement,t=q.get('theme')||localStorage.getItem('opc-site-appearance')||'auto';var h=new Date().getHours();r.dataset.theme=t==='light'||t==='dark'?t:(h>=7&&h<19?'light':'dark');}catch(e){}})();</script>`

function hreflangLinks(page) {
  if (page === '404') return ''
  const file = page === 'index' ? '' : `${page}.html`
  const items = langs.map((code, idx) => {
    const href = idx === 0 ? `${base}${file}` : `${base}${code.toLowerCase()}/${file}`
    return `<link rel="alternate" hreflang="${esc(code)}" href="${esc(href)}">`
  })
  items.push(`<link rel="alternate" hreflang="x-default" href="${esc(base + file)}">`)
  return items.join('\n  ')
}

function localizeHtml(rootHtml, targetLang, page) {
  const key = targetLang === 'zh-HK' ? 'hk' : targetLang === 'zh-CN' ? 'cn' : 'en'
  const idx = key === 'hk' ? 1 : key === 'cn' ? 2 : 0
  const sub = targetLang.toLowerCase()
  const file = page === 'index' ? '' : `${page}.html`
  const localCanonical = `${base}${sub}/${file}`
  const shortLoc =
    key === 'hk'
      ? config.brand.shortNameHk || config.brand.shortNameZh || config.brand.nameHk || config.brand.nameZh || shortBrandEn
      : key === 'cn'
        ? config.brand.shortNameZh || config.brand.nameZh || shortBrandEn
        : shortBrandEn
  const sep = key === 'en' ? ' | ' : '｜'
  const locTitle = esc(`${shortLoc}${sep}${words(TITLES[page])[idx]}`)
  const locDesc = esc(words(config.brand.tagline)[idx])
  const badgeTxt = key === 'hk' ? '繁' : key === 'cn' ? '简' : 'EN'

  let out = rootHtml
  out = out.replace(`<html lang="${esc(langs[0])}"`, `<html lang="${esc(targetLang)}" data-page-lang="${esc(targetLang)}"`)
  out = out.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(localCanonical)}">`)
  out = out.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${locDesc}">`)
  out = out.replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${locTitle}">`)
  out = out.replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${locDesc}">`)
  out = out.replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(localCanonical)}">`)
  out = out.replace(/(<title data-en="[^"]*" data-hk="[^"]*" data-cn="[^"]*">)[^<]*(<\/title>)/, `$1${locTitle}$2`)
  out = out.replace(/(data-en="[^"]*"\s+data-hk="([^"]*)"\s+data-cn="([^"]*)")>[^<]*/g, (_, attrs, hk, cn) => `${attrs}>${key === 'hk' ? hk : cn}`)
  for (const prop of ['aria-label', 'placeholder', 'alt']) {
    const re = new RegExp(`${prop}="[^"]*"\\s+data-en-${prop}="([^"]*)"\\s+data-hk-${prop}="([^"]*)"\\s+data-cn-${prop}="([^"]*)"`, 'g')
    out = out.replace(re, (_, enV, hkV, cnV) => {
      const val = key === 'hk' ? hkV : key === 'cn' ? cnV : enV
      return `${prop}="${val}" data-en-${prop}="${enV}" data-hk-${prop}="${hkV}" data-cn-${prop}="${cnV}"`
    })
  }
  out = out.replace(/(class="utility language-key"[\s\S]*?<span>)EN(<\/span>)/, `$1${badgeTxt}$2`)
  out = out.replace(/(<button type="button" data-lang=")([^"]+)(" aria-pressed=")(?:true|false)(")/g, (_, a, code, b, c) => `${a}${code}${b}${String(code === targetLang)}${c}`)
  out = out.replace(/((?:href|src|data-light-src|data-dark-src)=")(desk\/|assets\/|favicon\.svg)/g, (_, pfx, rest) => `${pfx}../${rest}`)
  return out
}

for (const langCode of langs.slice(1)) {
  ensureDir(langCode.toLowerCase())
}

for (const [page, render] of Object.entries(RENDERERS)) {
  const [tEn, tHk, tCn] = words(TITLES[page])
  const shortEn = config.brand.shortNameEn || config.brand.nameEn
  const shortHk = config.brand.shortNameHk || config.brand.shortNameZh || config.brand.nameHk || config.brand.nameZh || shortEn
  const shortCn = config.brand.shortNameZh || config.brand.nameZh || shortEn
  const fullEn = esc(`${shortEn} | ${tEn}`)
  const fullHk = esc(`${shortHk}｜${tHk}`)
  const fullCn = esc(`${shortCn}｜${tCn}`)
  const desc = esc(words(config.brand.tagline)[0])
  const canonical = base + (page === 'index' ? '' : `${page}.html`)
  const ogImg = `${base}assets/generated/og-card.png`

  const html = `<!doctype html>
<html lang="${esc(langs[0])}" data-preset="${esc(preset)}" data-langs="${esc(langs.join(','))}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${page === '404' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(canonical)}">\n  ${hreflangLinks(page)}`}
  <link rel="icon" type="image/svg+xml" href="favicon.svg">
  <meta name="theme-color" content="#08090a">
  <meta name="description" content="${desc}">
  <meta property="og:title" content="${fullEn}">
  <meta property="og:description" content="${desc}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(ogImg)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${esc(ogImg)}">
  <title data-en="${fullEn}" data-hk="${fullHk}" data-cn="${fullCn}">${fullEn}</title>
  ${prePaintScript}
  ${themeOverrideCss}
  <link rel="stylesheet" href="desk/screen.css?v=${cssHash}">
  ${page === '404' ? '' : buildJsonLd(page)}
  <script>window.__SITE_SEARCH__=${searchIndexPayload};</script>
  <script src="desk/client.js?v=${jsHash}" defer></script>
  ${analyticsSnippet}
</head>
<body id="top" data-page="${esc(page)}">
${masthead(page)}
<main id="main" tabindex="-1">
${render()}
</main>
${footer(page)}
</body>
</html>
`
  writeFileSync(`${page}.html`, html, 'utf8')
  if (page !== '404') {
    for (const langCode of langs.slice(1)) {
      writeFileSync(`${langCode.toLowerCase()}/${page}.html`, localizeHtml(html, langCode, page), 'utf8')
    }
  }
}

const allSitemapLocs = []
for (const k of Object.keys(RENDERERS)) {
  if (k === '404') continue
  const file = k === 'index' ? '' : `${k}.html`
  allSitemapLocs.push(`${base}${file}`)
  for (const langCode of langs.slice(1)) {
    allSitemapLocs.push(`${base}${langCode.toLowerCase()}/${file}`)
  }
}
const urls = allSitemapLocs.map(loc => `  <url><loc>${loc}</loc></url>`).join('\n')
writeFileSync(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  'utf8'
)
writeFileSync('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`, 'utf8')
writeFileSync(
  '_headers',
  `/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n\n/desk/*\n  Cache-Control: public, max-age=31536000, immutable\n\n/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`,
  'utf8'
)
writeFileSync(
  '_redirects',
  `# Canonical paths and friendly shortcuts (${config.brand.domain.replace(/^https?:\/\//, '')})\n/home / 301\n/faq /support.html#faq 301\n/blog /cases.html#insights 301\n`,
  'utf8'
)
console.log(`Built ${Object.keys(RENDERERS).length - 1} flagship pages + 404 (preset=${preset}).`)
