// Zero-dependency Apple-Aligned Flagship Static Site Builder
// Builds 7 full flagship pages + 404 + sitemap.xml + robots.txt directly from site.config.mjs
// Run: node src/build.mjs
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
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

const groupFor = page => (page === 'compare' ? 'products' : page === 'index' ? 'products' : page)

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
    ['Company|公司與聯絡|公司与联系', [['about.html', TITLES.about], ['contact.html', TITLES.contact], [`mailto:${email}`, email]]]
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
  return `<section class="shell block">
  <div class="contact-grid">
    <div>
      ${p('Direct Engineering Desk|直連工程與商務團隊|直连工程与商务团队', 'overline')}
      ${h(1, 'Start a direct email conversation.|直接開啟電郵項目溝通。|直接开启邮件项目沟通。', 'display')}
      ${p('Select your areas of interest and project stage to assemble a clean email brief—nothing is uploaded to external servers.|選擇關注系列與項目階段，即可一鍵整理結構化詢盤正文，直接拉起您的本地郵箱發送。|选择关注系列与项目阶段，即可一键整理结构化询盘正文，直接拉起您的本地邮箱发送。', 'lead')}
      <div class="card" style="margin-top:24px">
        <span class="card-badge">${tx('Official Email|官方業務郵箱|官方业务邮箱')}</span>
        <h3><a href="mailto:${email}">${email}</a></h3>
        ${p(config.brand.location)}
      </div>
    </div>

    <div id="brief-composer" class="card" data-email="${email}">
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
        <input id="project-name" type="text" placeholder="e.g. Marina Tower · Dubai / ABC Engineering">
      </div>

      <div class="field">
        <label for="project-question">${tx('Specifications, Quantity & Delivery Destination|規格要求、預估數量與收件地區|规格要求、预估数量与收件地区')}</label>
        <textarea id="project-question"></textarea>
      </div>

      <pre id="brief-preview-text" class="brief-preview"></pre>

      <div class="action-row">
        <a id="brief-mailto" class="btn btn-primary" href="mailto:${email}">${icon('mail')}${tx('Open Email Draft|開啟郵件草稿|打开邮件草稿')}</a>
        <button type="button" id="brief-copy-btn" class="btn btn-ghost">${icon('copy')}${tx('Copy Brief|複製正文|复制正文')}</button>
      </div>
      <div id="brief-copy-status" class="form-status" aria-live="polite"></div>
    </div>
  </div>
</section>`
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
  contact: renderContact,
  '404': render404
}

const cssHash = createHash('sha256').update(readFileSync('desk/screen.css')).digest('hex').slice(0, 10)
const jsHash = createHash('sha256').update(readFileSync('desk/client.js')).digest('hex').slice(0, 10)
const base = config.brand.domain.replace(/\/+$/, '') + '/'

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
  { url: 'contact.html', title: words(TITLES.contact), keywords: 'contact email quote sample 联系 报价 邮件' },
  ...config.products.map(pr => ({ url: `products.html#prod-${pr.id}`, title: words(pr.name), keywords: `${pr.material} ${pr.sizeRange}` }))
])

const prePaintScript = `<script>(()=>{try{var q=new URLSearchParams(location.search),t=q.get('theme')||localStorage.getItem('opc-site-appearance')||'auto';var h=new Date().getHours();document.documentElement.dataset.theme=t==='light'||t==='dark'?t:(h>=7&&h<19?'light':'dark');}catch(e){}})();</script>`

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
  ${themeOverrideCss}
  <link rel="stylesheet" href="desk/screen.css?v=${cssHash}">
  <script>window.__SITE_SEARCH__=${searchIndexPayload};</script>
  <script src="desk/client.js?v=${jsHash}" defer></script>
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
console.log(`Built ${Object.keys(RENDERERS).length - 1} flagship pages + 404 (preset=${preset}).`)
