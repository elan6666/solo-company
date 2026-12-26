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
  right: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 12a4 9 0 1 1-8 0 4 9 0 0 1 8 0ZM3 12h18',
  appearance: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  mail: 'M3 5h18v14H3ZM3 6l9 7 9-7',
  check: 'M3 12l6 6L21 5',
  copy: 'M9 9h10v10H9ZM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1'
}

export function icon(name) {
  const d = ICONS[name]
  if (!d) throw new Error(`Unknown icon: ${name}`)
  const extra = name === 'appearance' ? '<path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z"/>' : ''
  return `<svg aria-hidden="true" class="glyph glyph-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/>${extra}</svg>`
}

export const cta = (url, label, primary = true) =>
  `<a class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" href="${esc(url)}">${tx(label)}</a>`

export function brandWordmark(brand) {
  const title = `${brand.nameEn}|${brand.nameHk || brand.nameZh}|${brand.nameZh || brand.nameEn}`
  return `<a class="wordmark" href="index.html">
  <span class="brand-dot" aria-hidden="true"></span>
  ${tx(title, 'brand-label')}
</a>`
}

export function discussionBand(brand) {
  return `<section class="discussion">
  <div class="shell discussion-inner">
    ${h(2, 'Discuss your project directly.|直接溝通您的項目需求。|直接沟通您的项目需求。')}
    ${p('Share your drawings, target quantities, or delivery schedule by email for an engineering-verified response.|歡迎透過電郵提供圖紙、數量或交期需求，獲取工程級精準回覆。|欢迎通过邮件提供图纸、数量或交期需求，获取工程级精准回复。', 'discussion-copy')}
    <div class="cta-row">
      ${cta('contact.html', 'Email Our Team|電郵聯絡我們|邮件联系我们', true)}
      ${cta('compare.html', 'Compare Models|對比型號參數|对比型号参数', false)}
    </div>
  </div>
</section>`
}

export function faqSection(faqs) {
  return `<section class="block shell faq" id="faq">
  <div class="section-head">
    ${p('Questions & Answers|常見問題|常见问题', 'eyebrow')}
    ${h(2, 'Clear answers before you order.|下單前您需要了解的關鍵細節。|下单前您需要了解的关键细节。')}
  </div>
  <div class="faq-list">
    ${faqs
      .map(
        ([q, a]) => `<details class="faq-item">
      <summary>${tx(q)}${icon('down')}</summary>
      <div class="faq-body">${p(a)}</div>
    </details>`
      )
      .join('\n')}
  </div>
</section>`
}
