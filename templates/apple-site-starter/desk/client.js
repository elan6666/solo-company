// Client runtime: adaptive theme, zero-reload i18n, mobile drawer, stage switcher, rail scroller & email draft helper.
(() => {
  const root = document.documentElement
  const THEME_KEY = 'opc-site-appearance'
  const LANG_KEY = 'opc-site-lang'
  const DRAFT_KEY = 'opc-inquiry-draft'
  const SUPPORTED_LANGS = (root.dataset.langs || 'en,zh-CN,zh-HK').split(',').filter(Boolean)

  // 1. Adaptive Day/Night Appearance (07:00 light / 19:00 dark, user overridable)
  function resolveTheme(mode) {
    if (mode === 'light' || mode === 'dark') return mode
    const hour = new Date().getHours()
    return hour >= 7 && hour < 19 ? 'light' : 'dark'
  }
  function applyTheme(mode, persist = false) {
    const valid = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto'
    const actual = resolveTheme(valid)
    root.dataset.theme = actual
    root.dataset.appearance = valid
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = actual === 'light' ? '#f5f5f7' : '#08090a'
    document.querySelectorAll('#appearance-menu button[data-appearance]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.appearance === valid))
    })
    if (persist) {
      try { localStorage.setItem(THEME_KEY, valid) } catch {}
    }
  }

  // 2. Multi-language Runtime
  function pickLangKey(lang) {
    if (lang === 'zh-HK') return 'hk'
    if (lang === 'zh-CN') return 'cn'
    return 'en'
  }
  function applyLang(lang, persist = false) {
    const chosen = SUPPORTED_LANGS.includes(lang) ? lang : SUPPORTED_LANGS[0] || 'en'
    const key = pickLangKey(chosen)
    root.lang = chosen
    const titleEl = document.querySelector('title')
    if (titleEl && titleEl.dataset[key]) titleEl.textContent = titleEl.dataset[key]
    document.querySelectorAll(`[data-${key}]`).forEach(el => {
      if (el.tagName === 'TITLE') return
      el.textContent = el.dataset[key]
    })
    document.querySelectorAll(`[data-${key}-aria-label]`).forEach(el => {
      el.setAttribute('aria-label', el.getAttribute(`data-${key}-aria-label`))
    })
    const codeBadge = document.querySelector('.lang-code')
    if (codeBadge) codeBadge.textContent = chosen === 'en' ? 'EN' : chosen === 'zh-HK' ? '繁' : '简'
    document.querySelectorAll('#lang-menu button[data-lang]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === chosen))
    })
    if (persist) {
      try { localStorage.setItem(LANG_KEY, chosen) } catch {}
    }
  }

  // Init from query -> storage -> default
  const params = new URLSearchParams(location.search)
  const initTheme = params.get('theme') || (() => { try { return localStorage.getItem(THEME_KEY) } catch { return null } })() || 'auto'
  const initLang = params.get('lang') || (() => { try { return localStorage.getItem(LANG_KEY) } catch { return null } })() || SUPPORTED_LANGS[0] || 'en'
  applyTheme(initTheme, false)
  applyLang(initLang, false)

  // 3. Popover menus (language & theme)
  function closeMenus() {
    document.querySelectorAll('.pocket').forEach(el => { el.hidden = true })
    document.querySelectorAll('[data-menu-toggle]').forEach(btn => btn.setAttribute('aria-expanded', 'false'))
  }
  document.querySelectorAll('[data-menu-toggle]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation()
      const target = document.getElementById(btn.getAttribute('aria-controls'))
      if (!target) return
      const opening = target.hidden
      closeMenus()
      target.hidden = !opening
      btn.setAttribute('aria-expanded', String(opening))
    })
  })
  document.addEventListener('click', closeMenus)
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeMenus() })

  document.querySelectorAll('#appearance-menu button[data-appearance]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation()
      applyTheme(btn.dataset.appearance, true)
      closeMenus()
    })
  })
  document.querySelectorAll('#lang-menu button[data-lang]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation()
      applyLang(btn.dataset.lang, true)
      closeMenus()
    })
  })

  // 4. Mobile drawer
  const mobileToggle = document.getElementById('mobile-menu-toggle')
  const mobileDrawer = document.getElementById('mobile-drawer')
  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener('click', () => {
      const opening = mobileDrawer.hidden
      mobileDrawer.hidden = !opening
      mobileToggle.setAttribute('aria-expanded', String(opening))
      document.body.style.overflow = opening ? 'hidden' : ''
    })
    mobileDrawer.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        mobileDrawer.hidden = true
        mobileToggle.setAttribute('aria-expanded', 'false')
        document.body.style.overflow = ''
      })
    })
  }

  // 5. Interactive Hero Spec Stage
  document.querySelectorAll('.stage-tabs').forEach(tabBar => {
    const tabs = [...tabBar.querySelectorAll('[role="tab"]')]
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const panelId = tab.getAttribute('aria-controls')
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)))
        tabBar.parentElement.querySelectorAll('[role="tabpanel"]').forEach(panel => {
          panel.hidden = panel.id !== panelId
        })
      })
    })
  })

  // 6. Horizontal Rail Controls
  document.querySelectorAll('[data-rail]').forEach(section => {
    const track = section.querySelector('.rail-track')
    section.querySelectorAll('[data-shift]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!track) return
        const dir = Number(btn.dataset.shift) || 1
        track.scrollBy({ left: dir * 340, behavior: 'smooth' })
      })
    })
  })

  // 7. Scroll progress hairline
  function updateProgress() {
    const max = document.documentElement.scrollHeight - window.innerHeight
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
    document.querySelector('.masthead')?.style.setProperty('--progress', ratio.toFixed(4))
  }
  window.addEventListener('scroll', updateProgress, { passive: true })
  updateProgress()

  // 8. Zero-backend Email Inquiry Composer
  const form = document.getElementById('inquiry-form')
  if (form) {
    const email = form.dataset.email || ''
    const status = document.getElementById('form-status')
    const fields = ['name', 'company', 'product', 'message']
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')
      fields.forEach(f => { if (saved[f] && form.elements[f]) form.elements[f].value = saved[f] })
    } catch {}
    const saveDraft = () => {
      const data = Object.fromEntries(fields.map(f => [f, form.elements[f]?.value || '']))
      try { localStorage.setItem(DRAFT_KEY, JSON.stringify(data)) } catch {}
      return data
    }
    form.addEventListener('input', saveDraft)
    const buildBody = d =>
      `Name: ${d.name || '-'}\nCompany: ${d.company || '-'}\nProduct Interest: ${d.product || '-'}\n\nProject Details:\n${d.message || '-'}`
    form.addEventListener('submit', ev => {
      ev.preventDefault()
      const d = saveDraft()
      const subject = encodeURIComponent(`[Inquiry] ${d.product || 'Product Specification'} - ${d.company || d.name || 'New Request'}`)
      const body = encodeURIComponent(buildBody(d))
      location.href = `mailto:${email}?subject=${subject}&body=${body}`
      if (status) status.textContent = `Opened email draft to ${email}.`
    })
    const copyBtn = document.getElementById('copy-inquiry')
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const text = `To: ${email}\n\n${buildBody(saveDraft())}`
        try {
          await navigator.clipboard.writeText(text)
          if (status) status.textContent = 'Inquiry text copied to clipboard.'
        } catch {
          if (status) status.textContent = `Copy ready — send to ${email}.`
        }
      })
    }
  }
})()
