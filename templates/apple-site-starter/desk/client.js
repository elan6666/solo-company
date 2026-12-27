/* Solo Company · Flagship Apple-Aligned Motion & Interaction Engine (READ-ONLY)
 * Handles: day/night auto-theme + .day-pair, zero-reload i18n, hover/mobile Flyout menu,
 * live 3-language search modal, IntersectionObserver scroll reveal, parallax zoom,
 * horizontal rail controls, interactive Compare column swapper & zero-backend email brief composer.
 */
'use strict';
(() => {
  const root = document.documentElement;
  const THEME_KEY = 'opc-site-appearance';
  const LANG_KEY = 'opc-site-lang';
  const SUPPORTED_LANGS = (root.dataset.langs || 'en,zh-CN,zh-HK').split(',').filter(Boolean);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (q, p = document) => p.querySelector(q);
  const all = (q, p = document) => Array.from(p.querySelectorAll(q));
  const clamp = n => Math.min(1, Math.max(0, n));

  // 1. Adaptive Day/Night Appearance & .day-pair Image Sync
  function resolveTheme(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    const h = new Date().getHours();
    return h >= 7 && h < 19 ? 'light' : 'dark';
  }
  function syncDayPairs() {
    const t = root.dataset.theme === 'light' ? 'light' : 'dark';
    for (const holder of all('.day-pair')) {
      const pic = $('img', holder);
      const next = holder.dataset[t + 'Src'];
      if (pic && next && pic.getAttribute('src') !== next) pic.src = next;
    }
  }
  function applyTheme(mode, persist = false) {
    const valid = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto';
    const actual = resolveTheme(valid);
    root.dataset.theme = actual;
    root.dataset.appearance = valid;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = actual === 'light' ? '#f5f5f7' : '#08090a';
    all('#appearance button[data-appearance]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.appearance === valid));
    });
    syncDayPairs();
    if (persist) {
      try { localStorage.setItem(THEME_KEY, valid); } catch {}
    }
  }

  // 2. Zero-Reload Multi-Language Runtime & Link Preservation
  let currentLang = SUPPORTED_LANGS[0] || 'en';
  function langKey(lang) {
    if (lang === 'zh-HK') return 'hk';
    if (lang === 'zh-CN') return 'cn';
    return 'en';
  }
  function tr(en, hk, cn) {
    if (currentLang === 'zh-HK') return hk ?? cn ?? en;
    if (currentLang === 'zh-CN') return cn ?? hk ?? en;
    return en;
  }
  function localized(target) {
    try {
      const url = new URL(target, document.baseURI);
      if (url.origin !== location.origin || !url.pathname.endsWith('.html')) return target;
      const theme = new URL(location.href).searchParams.get('theme');
      const pageLang = root.dataset.pageLang || SUPPORTED_LANGS[0];
      if (currentLang !== pageLang) url.searchParams.set('lang', currentLang);
      else url.searchParams.delete('lang');
      if (theme) url.searchParams.set('theme', theme);
      else url.searchParams.delete('theme');
      return url.href;
    } catch {
      return target;
    }
  }
  function syncLinks() {
    for (const a of all('a[href*=".html"]')) a.href = localized(a.getAttribute('href'));
  }
  function updateQuery(changes) {
    if (location.protocol === 'file:') return;
    const u = new URL(location.href);
    Object.entries(changes).forEach(([k, v]) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)));
    history.replaceState(history.state, '', u);
  }
  function applyLang(lang, persist = false) {
    currentLang = SUPPORTED_LANGS.includes(lang) ? lang : SUPPORTED_LANGS[0] || 'en';
    const key = langKey(currentLang);
    root.lang = currentLang;
    const titleEl = $('title');
    if (titleEl && titleEl.dataset[key]) titleEl.textContent = titleEl.dataset[key];
    all(`[data-${key}]`).forEach(el => {
      if (el.tagName === 'TITLE') return;
      el.textContent = el.dataset[key];
    });
    for (const prop of ['aria-label', 'placeholder', 'alt']) {
      all(`[data-${key}-${prop}]`).forEach(el => {
        el.setAttribute(prop, el.getAttribute(`data-${key}-${prop}`));
      });
    }
    const badge = $('.language-key span');
    if (badge) badge.textContent = currentLang === 'en' ? 'EN' : currentLang === 'zh-HK' ? '繁' : '简';
    all('#languages button[data-lang]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === currentLang));
    });
    syncLinks();
    document.dispatchEvent(new Event('localechange'));
    if (persist) {
      try { localStorage.setItem(LANG_KEY, currentLang); } catch {}
    }
  }

  const params = new URLSearchParams(location.search);
  try {
    const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
    const captured = {};
    utmKeys.forEach(k => { const v = params.get(k); if (v) captured[k] = v; });
    if (Object.keys(captured).length) {
      sessionStorage.setItem('opc-utm-meta', JSON.stringify(captured));
    } else if (!sessionStorage.getItem('opc-utm-meta') && document.referrer && !document.referrer.startsWith(location.origin)) {
      sessionStorage.setItem('opc-utm-meta', JSON.stringify({ referrer: new URL(document.referrer).hostname }));
    }
  } catch {}
  const initTheme = params.get('theme') || (() => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } })() || 'auto';
  const initLang = params.get('lang') || root.dataset.pageLang || (() => { try { return localStorage.getItem(LANG_KEY); } catch { return null; } })() || SUPPORTED_LANGS[0] || 'en';
  applyTheme(initTheme, false);
  applyLang(initLang, false);

  // 3. Glassmorphic Masthead Flyout Menu + Mobile Drill-Down + Pockets
  const header = $('.masthead');
  const toggle = $('.nav-toggle');
  const tray = $('.fly-wrap');
  const scrim = $('.menu-scrim');
  const small = matchMedia('(max-width: 1000px)');
  const mouse = matchMedia('(hover:hover) and (pointer:fine)');
  const topics = all('.topic');
  const pockets = all('.pocket');
  const tools = all('.utility[aria-controls]');
  let active = null, insidePanel = null, closeTimer = null, hoverTimer = null, closeAnim = null;

  function collapseLocal() {
    $('#local-toggle')?.setAttribute('aria-expanded', 'false');
    $('.local-nav')?.classList.remove('open');
  }
  function pocketOff() {
    tools.forEach(b => b.setAttribute('aria-expanded', 'false'));
    pockets.forEach(el => { el.hidden = true; });
  }
  function clearTimers() { clearTimeout(closeTimer); clearTimeout(hoverTimer); }
  function hideTopics() {
    header?.classList.remove('expanded');
    topics.forEach(k => k.setAttribute('aria-expanded', 'false'));
    if (insidePanel) insidePanel.hidden = true;
    active = null;
    insidePanel = null;
  }
  function closeMenu(focus = false, instant = false) {
    clearTimers();
    clearTimeout(closeAnim);
    const last = small.matches && header?.classList.contains('mobile')
      ? toggle
      : active || tools.find(b => b.getAttribute('aria-expanded') === 'true');
    header?.classList.remove('mobile', 'expanded');
    toggle?.setAttribute('aria-expanded', 'false');
    root.classList.remove('reading-menu');
    pocketOff();
    topics.forEach(k => k.setAttribute('aria-expanded', 'false'));
    active = null;
    if (insidePanel) insidePanel.inert = true;
    const finish = () => { hideTopics(); if (tray) tray.hidden = true; if (scrim) scrim.hidden = true; };
    if (!instant && !small.matches && !reduce.matches && tray && !tray.hidden) {
      closeAnim = setTimeout(finish, 265);
    } else {
      finish();
    }
    if (focus && last) last.focus({ preventScroll: true });
  }
  function measureTray() {
    if (insidePanel && tray && !small.matches) {
      tray.style.setProperty('--height', insidePanel.offsetHeight + 'px');
    }
  }
  function openTopic(btn, focus = false) {
    clearTimers();
    clearTimeout(closeAnim);
    pocketOff();
    collapseLocal();
    if (insidePanel) insidePanel.hidden = true;
    active = btn;
    insidePanel = $('#fly-' + btn.dataset.topic);
    if (!insidePanel || !tray || !scrim) return;
    insidePanel.inert = false;
    insidePanel.hidden = tray.hidden = scrim.hidden = false;
    topics.forEach(k => k.setAttribute('aria-expanded', String(k === active)));
    measureTray();
    header?.classList.add('expanded');
    if (small.matches) insidePanel.scrollTop = 0;
    if (focus) $(small.matches ? '.menu-back' : 'a', insidePanel)?.focus({ preventScroll: true });
  }
  function scheduleClose() {
    clearTimers();
    if (active) closeTimer = setTimeout(() => closeMenu(), 160);
  }
  header?.addEventListener('pointerleave', () => { if (!small.matches && mouse.matches) scheduleClose(); });
  header?.addEventListener('pointerenter', clearTimers);
  tray?.addEventListener('pointerenter', clearTimers);
  scrim?.addEventListener('click', () => closeMenu());

  topics.forEach((btn, i) => {
    btn.addEventListener('pointerenter', e => {
      clearTimers();
      if (!small.matches && mouse.matches && e.pointerType === 'mouse' && active !== btn) {
        hoverTimer = setTimeout(() => openTopic(btn), active ? 55 : 120);
      }
    });
    btn.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    btn.onclick = e => {
      if (active === btn && e.detail === 0) closeMenu(true);
      else openTopic(btn, small.matches || e.detail === 0);
    };
    btn.onkeydown = e => {
      if (small.matches) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); openTopic(btn, true); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const next = topics[(i + topics.length + (e.key === 'ArrowRight' ? 1 : -1)) % topics.length];
        next.focus();
        if (active) openTopic(next);
      }
    };
  });
  all('.menu-back').forEach(btn => {
    btn.onclick = () => {
      const last = active;
      hideTopics();
      if (tray) tray.hidden = true;
      if (scrim) scrim.hidden = true;
      last?.focus({ preventScroll: true });
    };
  });
  if (toggle && header) {
    toggle.onclick = () => {
      if (header.classList.contains('mobile')) return closeMenu(true);
      collapseLocal();
      closeMenu(false, true);
      header.classList.add('mobile');
      root.classList.add('reading-menu');
      toggle.setAttribute('aria-expanded', 'true');
      topics[0]?.focus({ preventScroll: true });
    };
  }
  tools.forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const pocket = document.getElementById(btn.getAttribute('aria-controls'));
      if (!pocket) return;
      const open = pocket.hidden;
      closeMenu(false, true);
      collapseLocal();
      btn.setAttribute('aria-expanded', String(open));
      pocket.hidden = !open;
      if (open) $('button[aria-pressed="true"]', pocket)?.focus({ preventScroll: true });
    };
  });
  all('#languages button[data-lang]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      applyLang(btn.dataset.lang, true);
      updateQuery({ lang: currentLang });
      closeMenu(true, true);
    };
  });
  all('#appearance button[data-appearance]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      applyTheme(btn.dataset.appearance, true);
      closeMenu(true, true);
      queueMicrotask(syncLinks);
    };
  });
  $('#local-toggle')?.addEventListener('click', e => {
    closeMenu(false, true);
    const on = $('.local-nav')?.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(Boolean(on)));
  });
  all('.local-nav a').forEach(a => a.addEventListener('click', collapseLocal));
  window.addEventListener('resize', measureTray);
  small.addEventListener('change', () => closeMenu(false, true));
  document.addEventListener('pointerdown', e => {
    if (header && !header.contains(e.target)) closeMenu();
    if (!e.target.closest('.local-nav')) collapseLocal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('dialog[open]')) {
      if ($('.local-nav.open')) collapseLocal();
      else closeMenu(true);
    }
  });

  // 4. Global 3-Language Directory Search Modal
  const dialog = $('#search');
  if (dialog) {
    const input = $('input', dialog);
    const list = $('.directory-results', dialog);
    const count = $('#search-count');
    let directory = [];
    const norm = s => String(s || '').trim().toLowerCase().replace(/[·.,–/—_-]/g, ' ').replace(/\s+/g, ' ');
    function buildIndex() {
      const unique = new Map();
      const insert = (url, name, kw = '') => {
        const href = localized(url);
        if (!href || href.startsWith('mailto:')) return;
        const prev = unique.get(href);
        if (prev) { prev.keywords += ' ' + norm(name + ' ' + kw); return; }
        unique.set(href, { href, name, keywords: norm(name + ' ' + kw) });
      };
      (window.__SITE_SEARCH__ || []).forEach(it => insert(it.url, tr(...it.title), it.keywords));
      all('.flyout a, .foot-groups a').forEach(a => {
        if (a.protocol === 'mailto:') return;
        const sp = $('[data-hk]', a);
        insert(a.getAttribute('href'), a.textContent, [sp?.dataset.en, sp?.dataset.hk, sp?.dataset.cn].join(' '));
      });
      directory = [...unique.values()];
    }
    function runSearch() {
      const q = norm(input.value);
      const matches = directory.map((item, i) => {
        const key = norm(item.name);
        const text = key + ' ' + item.keywords;
        const score = !q ? (i < 6 ? 1 : 0) : key === q ? 9 : key.startsWith(q) ? 8 : key.includes(q) ? 6 : item.keywords.includes(q) ? 3 : q.split(' ').every(w => text.includes(w)) ? 2 : 0;
        return { ...item, score };
      }).filter(x => x.score).sort((a, b) => b.score - a.score).slice(0, 10);
      const hint = matches.length
        ? (q ? tr('Results', '搜尋結果', '搜索结果') : tr('Quick links', '常用連結', '常用链接'))
        : tr('No matching pages found.', '找不到相關頁面。', '未找到相关页面。');
      const p = document.createElement('p');
      p.textContent = hint;
      const nodes = matches.map(m => {
        const a = document.createElement('a');
        a.className = 'result';
        a.href = m.href;
        a.textContent = m.name;
        return a;
      });
      list.replaceChildren(p, ...nodes);
      if (count) count.textContent = `${hint} ${matches.length}`;
    }
    all('[data-dialog="search"]').forEach(btn => {
      btn.onclick = () => {
        closeMenu(false, true);
        dialog.showModal();
        input.value = '';
        buildIndex();
        runSearch();
        input.focus();
      };
    });
    input.oninput = runSearch;
    dialog.addEventListener('click', e => {
      if (e.target === dialog || e.target.closest('[data-close], a.result')) dialog.close();
    });
  }

  // 5. Interactive Hero Spec Stage Tabs
  all('.stage-tabs').forEach(tabBar => {
    const tabs = all('[role="tab"]', tabBar);
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const panelId = tab.getAttribute('aria-controls');
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
        all('[role="tabpanel"]', tabBar.parentElement).forEach(panel => {
          panel.hidden = panel.id !== panelId;
        });
      });
    });
  });

  // 6. Horizontal Rail Controls
  all('[data-rail]').forEach(rail => {
    const track = $('.slide-track', rail);
    const [left, right] = all('[data-shift]', rail);
    if (!track || !left || !right) return;
    const sync = () => {
      left.disabled = track.scrollLeft <= 2;
      right.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
      const t = $('.transport', rail);
      if (t) t.hidden = left.disabled && right.disabled;
    };
    [left, right].forEach(btn => {
      btn.onclick = () => {
        const step = track.children[1] ? track.children[1].offsetLeft - track.children[0].offsetLeft : 340;
        track.scrollBy({ left: step * Number(btn.dataset.shift), behavior: reduce.matches ? 'instant' : 'smooth' });
      };
    });
    track.addEventListener('scroll', sync, { passive: true });
    new ResizeObserver(sync).observe(track);
    sync();
  });

  // 7. Interactive Apple Compare Column Swapper
  const compare = $('.comparison');
  if (compare) {
    const headers = $('.comparison-columns');
    const rows = [$('.compare-key'), ...all('.compare-line > div'), $('.compare-actions')].filter(Boolean);
    const columns = all('.system-column', headers);
    function swap(i, value, interact) {
      const wanted = columns.find(el => el.dataset.compare === value);
      const current = headers.children[i];
      if (!wanted || wanted === current || !current) return;
      const j = [...headers.children].indexOf(wanted);
      for (const row of [headers, ...rows]) {
        const cells = [...row.children];
        [cells[i], cells[j]] = [cells[j], cells[i]];
        row.replaceChildren(...cells);
        if (interact && !reduce.matches) row.children[i].animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 320 });
      }
      if (interact) {
        $('select', wanted)?.focus({ preventScroll: true });
        const [a, b] = [...headers.children].map(el => el.dataset.compare);
        updateQuery({ zone: a, versus: b });
      }
    }
    columns.forEach(col => {
      const sel = $('select', col);
      if (!sel) return;
      sel.value = col.dataset.compare;
      sel.onchange = () => {
        const desired = sel.value;
        sel.value = col.dataset.compare;
        swap([...headers.children].indexOf(col), desired, true);
      };
    });
    const z1 = params.get('zone'), z2 = params.get('versus');
    if (z1) swap(0, z1, false);
    if (z2 && z2 !== headers.firstElementChild?.dataset.compare) swap(1, z2, false);
  }

  // 8. Scroll Reveal, Parallax Zoom, Local Anchor Highlight & Progress Hairline
  const revealers = all('[data-reveal], .billboard-copy, .duet, .picture-link');
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) { target.classList.remove('will-enter'); obs.unobserve(target); }
      });
    }, { rootMargin: '0px 0px 4% 0px' });
    for (const el of revealers) {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('will-enter'); obs.observe(el); }
    }
  }
  const parallaxFrames = all('[data-parallax]');
  const localAnchors = all('.local-anchor[href^="#"]');
  const localSections = localAnchors.map(a => $(a.getAttribute('href')));
  let raf = null;
  function drawMotion() {
    raf = null;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    const ratio = maxScroll > 0 ? clamp(scrollY / maxScroll) : 0;
    header?.style.setProperty('--progress', ratio.toFixed(4));
    if (localSections.length) {
      let idx = -1;
      localSections.forEach((sec, i) => { if (sec && sec.getBoundingClientRect().top < Math.min(innerHeight * 0.38, 240)) idx = i; });
      localAnchors.forEach((a, i) => (idx === i ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    }
    if (reduce.matches) return;
    for (const el of parallaxFrames) {
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) continue;
      const pos = clamp((innerHeight - r.top) / (innerHeight + r.height));
      el.style.setProperty('--zoom', (1.1 - 0.09 * pos).toFixed(3));
    }
  }
  function scheduleDraw() { if (!raf) raf = requestAnimationFrame(drawMotion); }
  window.addEventListener('scroll', scheduleDraw, { passive: true });
  window.addEventListener('resize', scheduleDraw);
  scheduleDraw();

  // 9. Zero-Backend Contact Brief Composer + UTM Source & Optional Form Endpoint
  const composer = $('#brief-composer');
  if (composer) {
    const email = composer.dataset.email || '';
    const formEndpoint = composer.dataset.formEndpoint || '';
    const zones = all('[data-chip-group="zones"] button', composer);
    const stages = all('[data-chip-group="stage"] button', composer);
    const project = $('#project-name');
    const replyEmail = $('#reply-email');
    const question = $('#project-question');
    const preview = $('#brief-preview-text');
    const status = $('#brief-copy-status');
    const mailto = $('#brief-mailto');
    const submitBtn = $('#brief-submit-btn');
    const copyBtn = $('#brief-copy-btn');

    function getSourceSummary() {
      try {
        const raw = sessionStorage.getItem('opc-utm-meta');
        if (!raw) return '';
        const obj = JSON.parse(raw);
        return Object.entries(obj).map(([k, v]) => `${k}=${v}`).join(', ');
      } catch {
        return '';
      }
    }

    function renderBrief() {
      if (status) status.textContent = '';
      const activeZones = zones.filter(b => b.classList.contains('is-selected')).map(b => b.textContent.trim());
      const activeStage = (stages.find(b => b.classList.contains('is-selected')) || stages[0])?.textContent.trim() || '-';
      const src = getSourceSummary();
      const lines = [
        tr('Hello Team,', '團隊你好，', '团队你好，'),
        '',
        project?.value.trim() ? tr('Project / Company: ', '項目 / 公司：', '项目 / 公司：') + project.value.trim() : null,
        replyEmail?.value.trim() ? tr('Reply Email: ', '回覆郵箱：', '回复邮箱：') + replyEmail.value.trim() : null,
        tr('Stage: ', '項目階段：', '项目阶段：') + activeStage,
        activeZones.length ? tr('Focus Areas: ', '關注系列：', '关注系列：') + activeZones.join(', ') : null,
        src ? tr('Source: ', '訪問來源：', '访问来源：') + src : null,
        question?.value.trim() ? '\n' + question.value.trim() : null,
        '',
        tr('Thank you.', '謝謝。', '谢谢。')
      ].filter(x => x !== null);
      const bodyText = lines.join('\n');
      if (preview) preview.textContent = bodyText;
      const subject = encodeURIComponent(`[Inquiry] ${project?.value.trim() || 'Specification & Sample'}`);
      if (mailto) mailto.href = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
    }
    zones.forEach(b => {
      b.onclick = () => { b.classList.toggle('is-selected'); b.setAttribute('aria-pressed', String(b.classList.contains('is-selected'))); renderBrief(); };
    });
    stages.forEach(b => {
      b.onclick = () => {
        stages.forEach(k => { k.classList.toggle('is-selected', k === b); k.setAttribute('aria-pressed', String(k === b)); });
        renderBrief();
      };
    });
    project?.addEventListener('input', renderBrief);
    replyEmail?.addEventListener('input', renderBrief);
    question?.addEventListener('input', renderBrief);
    submitBtn?.addEventListener('click', async () => {
      if (!formEndpoint) return;
      submitBtn.disabled = true;
      if (status) status.textContent = tr('Sending...', '正在提交...', '正在提交...');
      try {
        const res = await fetch(formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            project: project?.value.trim() || '',
            email: replyEmail?.value.trim() || '',
            stage: (stages.find(b => b.classList.contains('is-selected')) || stages[0])?.textContent.trim() || '',
            systems: zones.filter(b => b.classList.contains('is-selected')).map(b => b.textContent.trim()),
            source: getSourceSummary(),
            brief: preview?.textContent || ''
          })
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (status) status.textContent = tr('Enquiry submitted online.', '已成功線上提交詢盤。', '已成功在线提交询盘。');
      } catch {
        if (status) status.textContent = tr('Online submission failed; please use Open Email Draft instead.', '線上提交失敗，請改用左側「開啟郵件草稿」發送。', '在线提交失败，请改用左侧“打开邮件草稿”发送。');
      } finally {
        submitBtn.disabled = false;
      }
    });
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(preview?.textContent || '');
        if (status) status.textContent = tr('Copied to clipboard.', '已複製到剪貼簿。', '已复制到剪贴板。');
      } catch {
        if (status) status.textContent = tr(`Ready to send to ${email}`, `請複製後發送至 ${email}`, `请复制后发送至 ${email}`);
      }
    });
    document.addEventListener('localechange', renderBrief);
    renderBrief();
  }
})();
