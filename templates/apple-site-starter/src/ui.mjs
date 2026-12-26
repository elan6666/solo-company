export const esc = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')

// Copy tuple convention: "English|繁體中文|简体中文" (2 parts -> [en, zh, zh]; 1 part -> all same)
export function words(value) {
  const parts = Array.isArray(value) ? value : String(value ?? '').split('|')
  if (parts.length === 1) return [parts[0], parts[0], parts[0]]
  if (parts.length === 2) return [parts[0], parts[1], parts[1]]
  return [parts[0], parts[1], parts[2]]
}

export function tag(kind, value, attrs = '') {
  const [en, hk, cn] = words(value).map(esc)
  return `<${kind}${attrs ? ' ' + attrs : ''} data-en="${en}" data-hk="${hk}" data-cn="${cn}">${en}</${kind}>`
}

export const tx = (str, cls = '') => tag('span', str, cls ? `class="${cls}"` : '')
export const p = (str, cls = '') => tag('p', str, cls ? `class="${cls}"` : '')
export const h = (level, str, cls = '') => tag(`h${level}`, str, cls ? `class="${cls}"` : '')

export function attr(str, type = 'aria-label') {
  const [en, hk, cn] = words(str).map(esc)
  return `${type}="${en}" data-en-${type}="${en}" data-hk-${type}="${hk}" data-cn-${type}="${cn}"`
}

const ICONS = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  right: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 12a4 9 0 1 1-8 0 4 9 0 0 1 8 0ZM3 12h18',
  appearance: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  close: 'm5 5 14 14M5 19 19 5',
  sun: 'M12 7a5 5 0 1 0 .01 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l-2-2',
  moon: 'M20 15a9 9 0 0 1-11-12 9 9 0 1 0 11 12Z',
  design: 'm3 21 8-15h2l8 15M12 3V1m0 6a2 2 0 1 1 .1 0M4 14q8 5 16 0M12 14v5',
  site: 'M3 15a9 9 0 0 1 6-9M15 6a9 9 0 0 1 6 9v2M9 13 8.5 5Q12 3 15.5 5L15 13M3 15v2l-1 1v1q10 3 20 0v-1l-1-1',
  supply: 'm2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  mail: 'M3 5h18v14H3ZM3 6l9 7 9-7',
  copy: 'M9 9h10v10H9ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1'
}

export function icon(name) {
  const d = ICONS[name]
  if (!d) throw new Error(`Unknown icon: ${name}`)
  const extra = name === 'appearance' ? '<path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z"/>' : ''
  return `<svg aria-hidden="true" class="glyph glyph-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${extra}</svg>`
}

export const link = (url, label, cls = 'text-link') =>
  `<a class="${cls}" href="${esc(url)}">${tx(label)}${cls === 'text-link' ? icon('right') : ''}</a>`

export const cta = (url, label, primary = true) =>
  `<a class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" href="${esc(url)}">${tx(label)}</a>`

export const closer = () =>
  `<button type="button" data-close class="close-button" ${attr('Close|關閉|关闭')}>${icon('close')}</button>`

export function brandWordmark(brand) {
  const shortEn = brand.shortNameEn || brand.nameEn
  const shortHk = brand.shortNameHk || brand.shortNameZh || brand.nameHk || brand.nameZh || shortEn
  const shortCn = brand.shortNameZh || brand.nameZh || shortEn
  const title = `${shortEn}|${shortHk}|${shortCn}`
  return `<a class="wordmark" href="index.html">
  <span class="brand-dot" aria-hidden="true"></span>
  ${tx(title)}
</a>`
}

export function localNav(title, items, action = 'contact.html', ask = 'Email Our Team|電郵聯絡我們|邮件联系我们') {
  return `<nav class="local-nav" ${attr(title)}>
  <div class="local-inner">
    ${link('#top', title, 'local-title')}
    <button type="button" id="local-toggle" aria-expanded="false" aria-controls="local-links" ${attr('Page menu|本頁導覽|本页导航')}>${icon('down')}</button>
    <div id="local-links">${items.map(([url, label]) => link(url, label, 'local-anchor')).join('\n')}</div>
    ${cta(action, ask, true)}
  </div>
</nav>`
}

export function discussionBand(brand) {
  return `<section class="discussion" data-reveal>
  <div class="shell">
    ${h(2, 'Discuss your project directly.|直接溝通您的項目需求。|直接沟通您的项目需求。')}
    ${p(`Email ${brand.email} with your requirements, quantities, or sample destination for a direct technical response.|歡迎發送電郵至 ${brand.email}，說明規格需求、數量或寄樣地址，獲取工程級直接回覆。|欢迎发送邮件至 ${brand.email}，说明规格需求、数量或寄样地址，获取工程级直接回复。`)}
    <div class="cta-row">
      ${cta('contact.html', 'Compose Email Brief|填寫郵件查詢|填写邮件咨询', true)}
      ${cta('compare.html', 'Compare Systems|對比產品系列|对比产品系列', false)}
    </div>
  </div>
</section>`
}

export function faqSection(faqs) {
  return `<section class="shell faq block" id="faq">
  <div>
    ${p('Common Questions|常見問題|常见问题', 'overline')}
    ${h(2, 'Clear answers before you order.|下單前您需要了解的細節。|下单前您需要了解的细节。')}
  </div>
  <div>
    ${faqs
      .map(([q, a]) => `<details><summary>${tx(q)}${icon('down')}</summary>${p(a)}</details>`)
      .join('\n')}
  </div>
</section>`
}
