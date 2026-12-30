const DATA_URL = './data/resources.json';
const INLINE_CONTENT_LIMIT = 4;
const THEME_KEY = 'cmr-color-scheme';
const VIEW_KEY = 'cmr-view-mode';
const TYPE_ORDER = ['resource', 'guide', 'script'];
const TYPE_LABELS = Object.freeze({ all: 'All', resource: 'Resources', guide: 'Guides', script: 'Scripts' });

const groupBy = typeof Object.groupBy === 'function'
  ? (items, fn) => Object.groupBy(items, fn)
  : (items, fn) => {
      const out = Object.create(null);
      for (let i = 0; i < items.length; i += 1) {
        const k = String(fn(items[i], i));
        (out[k] ??= []).push(items[i]);
      }
      return out;
    };

const $ = (id) => document.getElementById(id);
const dom = {
  siteBrand: $('site-brand'),
  sourceLink: $('source-link'),
  themeToggleBtn: $('theme-toggle-btn'),
  navToggleBtn: $('nav-toggle-btn'),
  siteNav: $('site-nav'),
  scrollSentinel: $('scroll-sentinel'),
  heroKicker: $('hero-kicker'),
  mainHeading: $('main-heading'),
  heroAffiliation: $('hero-affiliation'),
  heroIntro: $('hero-intro'),
  pageItemCount: $('page-item-count'),
  filterSidebar: $('filter-sidebar'),
  filtersToggleBtn: $('filters-toggle-btn'),
  mobileFilterSummary: $('mobile-filter-summary'),
  filterForm: $('filter-form'),
  searchInput: $('search-input'),
  clearSearchBtn: $('clear-search-btn'),
  scopeField: $('scope-field'),
  allPagesCheckbox: $('all-pages-checkbox'),
  typeField: $('type-field'),
  typeSelect: $('type-select'),
  resultCount: $('result-count'),
  resetBtn: $('reset-btn'),
  groupGroup: $('group-fieldset'),
  groupFilters: $('group-filters'),
  subgroupGroup: $('subgroup-fieldset'),
  subgroupFilters: $('subgroup-filters'),
  sectionGroup: $('section-fieldset'),
  sectionFilters: $('section-filters'),
  resultsToolbar: $('results-toolbar'),
  activeFilterPills: $('active-filter-pills'),
  sortSelect: $('sort-select'),
  viewGridBtn: $('view-grid-btn'),
  viewListBtn: $('view-list-btn'),
  statusBanner: $('status-banner'),
  catalogRoot: $('catalog-root'),
  backToTopBtn: $('back-to-top-btn'),
  siteFooter: $('site-footer'),
  contactBlock: $('contact-block'),
  socialLinks: $('social-links'),
};

const pageSlug = document.body.dataset.page || 'home';
const state = {
  page: pageSlug,
  isHome: pageSlug === 'home',
  allPages: pageSlug === 'home',
  data: null,
  groups: [],
  groupMap: new Map(),
  rawItems: [],
  recordCache: [],
  pageRecords: null,
  allRecords: null,
  query: '',
  groupId: pageSlug === 'home' ? 'all' : pageSlug,
  subgroup: 'all',
  section: 'all',
  type: 'all',
  sort: 'default',
  viewMode: 'grid',
};

const domainCache = new Map();
let searchRenderTimer = null;
let liveStatusTimer = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function makeSvgTemplate(pathD, className) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('d', pathD);
  svg.appendChild(p);
  return svg;
}

const ICONS = {
  ext: makeSvgTemplate('M9.5 2a.75.75 0 0 0 0 1.5h2.19L6.47 8.72a.75.75 0 1 0 1.06 1.06l5.22-5.22v2.19a.75.75 0 0 0 1.5 0V2.75A.75.75 0 0 0 13.5 2h-4ZM3.75 4A1.75 1.75 0 0 0 2 5.75v6.5C2 13.216 2.784 14 3.75 14h6.5A1.75 1.75 0 0 0 12 12.25V9a.75.75 0 0 0-1.5 0v3.25a.25.25 0 0 1-.25.25h-6.5a.25.25 0 0 1-.25-.25v-6.5a.25.25 0 0 1 .25-.25H7a.75.75 0 0 0 0-1.5H3.75Z', 'ext-icon'),
  sun: makeSvgTemplate('M8 1.5a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-1.5 0v-1A.75.75 0 0 1 8 1.5Zm0 10a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-1.5 0v-1A.75.75 0 0 1 8 11.5ZM1.5 8a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 0 1.5h-1A.75.75 0 0 1 1.5 8Zm10.5 0a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 0 1.5h-1A.75.75 0 0 1 12 8ZM3.4 3.4a.75.75 0 0 1 1.06 0l.7.7a.75.75 0 0 1-1.06 1.06l-.7-.7a.75.75 0 0 1 0-1.06Zm7.44 7.44a.75.75 0 0 1 1.06 0l.7.7a.75.75 0 1 1-1.06 1.06l-.7-.7a.75.75 0 0 1 0-1.06Zm1.76-7.44a.75.75 0 0 1 0 1.06l-.7.7a.75.75 0 1 1-1.06-1.06l.7-.7a.75.75 0 0 1 1.06 0Zm-7.44 7.44a.75.75 0 0 1 0 1.06l-.7.7a.75.75 0 1 1-1.06-1.06l.7-.7a.75.75 0 0 1 1.06 0ZM8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', 'ui-icon'),
  moon: makeSvgTemplate('M6.2 2.25a.75.75 0 0 1 .25.95A4.75 4.75 0 0 0 12.8 9.55a.75.75 0 0 1 1.05.87A6.25 6.25 0 1 1 5.58 2.15a.75.75 0 0 1 .62.1Z', 'ui-icon'),
};

function readStorage(key) {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key, val) {
  try {
    if (val === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, val);
  } catch { /* ignore */ }
}

function getSystemScheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyColorScheme(stored) {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="color-scheme"]');
  const valid = stored === 'light' || stored === 'dark' ? stored : null;
  if (valid) {
    root.dataset.theme = valid;
    meta?.setAttribute('content', valid);
  } else {
    delete root.dataset.theme;
    meta?.setAttribute('content', 'light dark');
  }
  const effective = valid || getSystemScheme();
  if (dom.themeToggleBtn) {
    const next = effective === 'dark' ? 'light' : 'dark';
    dom.themeToggleBtn.setAttribute('aria-label', `Switch to ${next} theme`);
    dom.themeToggleBtn.setAttribute('aria-pressed', String(effective === 'dark'));
    dom.themeToggleBtn.replaceChildren(
      (next === 'dark' ? ICONS.moon : ICONS.sun).cloneNode(true),
      el('span', '', next === 'dark' ? 'Dark' : 'Light'),
    );
  }
}

function initThemeToggle() {
  applyColorScheme(readStorage(THEME_KEY));
  dom.themeToggleBtn?.addEventListener('click', () => {
    const stored = readStorage(THEME_KEY);
    const sys = getSystemScheme();
    const target = (stored === 'light' || stored === 'dark' ? stored : sys) === 'dark' ? 'light' : 'dark';
    const next = target === sys ? null : target;
    writeStorage(THEME_KEY, next);
    applyColorScheme(next);
  });
  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', () => {
    applyColorScheme(readStorage(THEME_KEY));
  });
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) applyColorScheme(e.newValue);
  });
}

function applyViewMode(mode) {
  state.viewMode = mode === 'list' ? 'list' : 'grid';
  if (dom.catalogRoot) dom.catalogRoot.dataset.view = state.viewMode;
  dom.viewGridBtn?.setAttribute('aria-pressed', String(state.viewMode === 'grid'));
  dom.viewListBtn?.setAttribute('aria-pressed', String(state.viewMode === 'list'));
}

function initViewMode() {
  applyViewMode(readStorage(VIEW_KEY));
  dom.viewGridBtn?.addEventListener('click', () => { writeStorage(VIEW_KEY, 'grid'); applyViewMode('grid'); });
  dom.viewListBtn?.addEventListener('click', () => { writeStorage(VIEW_KEY, 'list'); applyViewMode('list'); });
}

function initBackToTop() {
  if (!dom.backToTopBtn) return;
  dom.backToTopBtn.addEventListener('click', () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    dom.mainHeading?.focus({ preventScroll: true });
  });
  if (dom.scrollSentinel && typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([entry]) => {
      const scrolled = Boolean(entry && !entry.isIntersecting);
      dom.backToTopBtn.classList.toggle('is-visible', scrolled);
      if (!scrolled && document.activeElement === dom.backToTopBtn) {
        dom.mainHeading?.focus({ preventScroll: true });
      }
    }).observe(dom.scrollSentinel);
  }
}

function normalize(text) {
  return text ? String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : '';
}

function parseUrlDomain(url) {
  if (!url) return '';
  if (domainCache.has(url)) return domainCache.get(url);
  let host = '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      host = parsed.hostname.replace(/^www\./i, '');
    }
  } catch { /* invalid URL */ }
  domainCache.set(url, host);
  return host;
}

function appendHighlightedText(container, rawText, tokens) {
  const text = String(rawText || '');
  if (!text) return;
  if (!tokens || tokens.length === 0) {
    container.appendChild(document.createTextNode(text));
    return;
  }

  const chars = Array.from(text);
  let normStr = '';
  const normToChar = [];
  for (let i = 0; i < chars.length; i += 1) {
    const piece = chars[i].normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    for (let j = 0; j < piece.length; j += 1) {
      normStr += piece[j];
      normToChar.push(i);
    }
  }

  const ranges = [];
  for (let t = 0; t < tokens.length; t += 1) {
    const tok = tokens[t];
    let from = 0;
    while (from < normStr.length) {
      const hit = normStr.indexOf(tok, from);
      if (hit === -1) break;
      ranges.push([normToChar[hit], normToChar[hit + tok.length - 1] + 1]);
      from = hit + tok.length;
    }
  }

  if (ranges.length === 0) {
    container.appendChild(document.createTextNode(text));
    return;
  }

  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [ranges[0]];
  for (let i = 1; i < ranges.length; i += 1) {
    const prev = merged[merged.length - 1];
    if (ranges[i][0] <= prev[1]) prev[1] = Math.max(prev[1], ranges[i][1]);
    else merged.push(ranges[i]);
  }

  let cursor = 0;
  for (let i = 0; i < merged.length; i += 1) {
    const [start, end] = merged[i];
    if (start > cursor) container.appendChild(document.createTextNode(chars.slice(cursor, start).join('')));
    container.appendChild(el('mark', 'search-mark', chars.slice(start, end).join('')));
    cursor = end;
  }
  if (cursor < chars.length) container.appendChild(document.createTextNode(chars.slice(cursor).join('')));
}

function getRecord(index) {
  let rec = state.recordCache[index];
  if (rec) return rec;

  const raw = state.rawItems[index];
  const groupObj = state.groupMap.get(raw.groupId);
  const groupName = raw.group || groupObj?.name || '';
  const type = raw.type || 'resource';
  const url = raw.url || '';
  const domain = parseUrlDomain(url);
  const content = Array.isArray(raw.content) ? raw.content.filter(Boolean) : [];
  const code = raw.code || '';
  const hasCode = Boolean(code.trim());

  const seenUrls = new Set();
  if (domain) seenUrls.add(url);
  const extraLinks = [];
  const linkTexts = [];
  if (Array.isArray(raw.links)) {
    for (let i = 0; i < raw.links.length; i += 1) {
      const entry = raw.links[i];
      if (!entry || !entry.url) continue;
      const host = parseUrlDomain(entry.url);
      if (!host) continue;
      linkTexts.push(entry.label || '', entry.url, host);
      if (!seenUrls.has(entry.url)) {
        seenUrls.add(entry.url);
        extraLinks.push({ url: entry.url, label: entry.label || host });
      }
    }
  }

  const haystack = normalize([
    raw.title, raw.description, groupName, raw.subgroup, raw.section,
    type, url, domain, ...linkTexts, ...content, code,
  ].filter(Boolean).join(' '));

  rec = {
    item: raw,
    groupName,
    type,
    url,
    domain,
    extraLinks,
    content,
    code,
    hasCode,
    isWide: hasCode || content.length > 0,
    order: index,
    sortKey: normalize(raw.title),
    haystack,
    hiddenContentHaystack: content.length > INLINE_CONTENT_LIMIT
      ? normalize(content.slice(INLINE_CONTENT_LIMIT - 1).join(' '))
      : '',
  };
  state.recordCache[index] = rec;
  return rec;
}

function getScopedRecords() {
  if (state.isHome || state.allPages) {
    if (!state.allRecords) {
      const arr = new Array(state.rawItems.length);
      for (let i = 0; i < state.rawItems.length; i += 1) arr[i] = getRecord(i);
      state.allRecords = arr;
    }
    return state.allRecords;
  }
  if (!state.pageRecords) {
    const arr = [];
    for (let i = 0; i < state.rawItems.length; i += 1) {
      if (state.rawItems[i].groupId === state.page) arr.push(getRecord(i));
    }
    state.pageRecords = arr;
  }
  return state.pageRecords;
}

function prepareGroups(rawGroups, rawItems) {
  const groupCounts = new Map();
  const subgroupCounts = new Map();
  for (let i = 0; i < rawItems.length; i += 1) {
    const it = rawItems[i];
    groupCounts.set(it.groupId, (groupCounts.get(it.groupId) || 0) + 1);
    if (it.subgroup) {
      const key = `${it.groupId}\0${it.subgroup}`;
      subgroupCounts.set(key, (subgroupCounts.get(key) || 0) + 1);
    }
  }

  return rawGroups.map((g) => {
    const rawSubgroups = Array.isArray(g.subgroups) ? g.subgroups : [];
    const subgroups = rawSubgroups.map((sg) => {
      const name = typeof sg === 'string' ? sg : sg.name;
      return { name, itemCount: subgroupCounts.get(`${g.id}\0${name}`) || 0 };
    });
    return {
      id: g.id,
      name: g.name,
      sourceUrl: g.sourceUrl || '',
      itemCount: groupCounts.get(g.id) || 0,
      subgroups,
    };
  });
}

function tokenizeQuery(q) {
  const norm = normalize(q).trim();
  return norm ? norm.split(/\s+/).filter(Boolean) : [];
}

function matchesTokens(rec, tokens) {
  for (let i = 0; i < tokens.length; i += 1) {
    if (!rec.haystack.includes(tokens[i])) return false;
  }
  return true;
}

function getDistinctSections(records) {
  const out = [];
  const seen = new Set();
  for (let i = 0; i < records.length; i += 1) {
    const sec = records[i].item.section;
    if (sec && !seen.has(sec)) {
      seen.add(sec);
      out.push(sec);
    }
  }
  return out;
}

function setMobileFiltersOpen(open) {
  if (!dom.filterSidebar || !dom.filtersToggleBtn) return;
  dom.filterSidebar.dataset.filtersOpen = String(Boolean(open));
  dom.filtersToggleBtn.setAttribute('aria-expanded', String(Boolean(open)));
}

function setMobileNavOpen(open) {
  if (!dom.siteNav || !dom.navToggleBtn) return;
  dom.siteNav.dataset.navOpen = String(Boolean(open));
  dom.navToggleBtn.setAttribute('aria-expanded', String(Boolean(open)));
}

function readStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.query = params.get('q') || '';
  const typeParam = params.get('type') || 'all';
  state.type = Object.hasOwn(TYPE_LABELS, typeParam) ? typeParam : 'all';
  state.sort = params.get('sort') === 'az' ? 'az' : 'default';

  const groupParam = params.get('group') || '';
  if (state.isHome) {
    state.allPages = true;
    state.groupId = state.groupMap.has(groupParam) ? groupParam : 'all';
  } else {
    state.allPages = params.get('scope') === 'all';
    state.groupId = state.allPages ? (state.groupMap.has(groupParam) ? groupParam : 'all') : state.page;
  }

  const subgroupParam = params.get('subgroup') || 'all';
  if (state.groupId !== 'all' && state.groupMap.has(state.groupId)) {
    const valid = new Set(state.groupMap.get(state.groupId).subgroups.map((sg) => sg.name));
    state.subgroup = valid.has(subgroupParam) ? subgroupParam : 'all';
  } else {
    state.subgroup = 'all';
  }

  const sectionParam = params.get('section') || 'all';
  if (sectionParam !== 'all') {
    const validSections = new Set(
      getDistinctSections(
        getScopedRecords().filter((r) => (state.groupId === 'all' || r.item.groupId === state.groupId)
          && (state.subgroup === 'all' || r.item.subgroup === state.subgroup)),
      ),
    );
    state.section = validSections.has(sectionParam) ? sectionParam : 'all';
  } else {
    state.section = 'all';
  }

  if (state.query.trim() || (!state.isHome && state.allPages) || (state.isHome && state.groupId !== 'all')
    || state.subgroup !== 'all' || state.section !== 'all' || state.type !== 'all') {
    setMobileFiltersOpen(true);
  }
}

function syncUrlFromState() {
  const url = new URL(window.location.href);
  const p = url.searchParams;
  const setOrDel = (k, v) => (v ? p.set(k, v) : p.delete(k));
  setOrDel('q', state.query.trim());
  setOrDel('scope', !state.isHome && state.allPages ? 'all' : '');
  setOrDel('group', (state.isHome || state.allPages) && state.groupId !== 'all' ? state.groupId : '');
  setOrDel('subgroup', state.groupId !== 'all' && state.subgroup !== 'all' ? state.subgroup : '');
  setOrDel('section', state.section !== 'all' ? state.section : '');
  setOrDel('type', state.type !== 'all' ? state.type : '');
  setOrDel('sort', state.sort === 'az' ? 'az' : '');
  const qs = p.toString();
  window.history.replaceState(null, '', `${url.pathname}${qs ? `?${qs}` : ''}${url.hash}`);
}

function renderSiteMetadata(site) {
  if (!site) return;
  if (site.title && dom.siteBrand) dom.siteBrand.textContent = site.title;

  const activeGroup = !state.isHome ? state.groupMap.get(state.page) : null;
  const sourceUrl = activeGroup?.sourceUrl || site.sourceUrl;
  const sourceHost = parseUrlDomain(sourceUrl);
  if (dom.sourceLink && sourceHost) {
    dom.sourceLink.href = sourceUrl;
    dom.sourceLink.replaceChildren(document.createTextNode(sourceHost), ICONS.ext.cloneNode(true));
    dom.sourceLink.hidden = false;
  }

  if (state.isHome) {
    if (site.title) document.title = site.title;
    const headings = Array.isArray(site.headings) ? site.headings.filter(Boolean) : [];
    if (headings.length >= 2) {
      if (dom.heroKicker) { dom.heroKicker.textContent = headings[0]; dom.heroKicker.hidden = false; }
      if (dom.mainHeading) dom.mainHeading.textContent = headings[1];
      if (dom.heroAffiliation && headings.length > 2) {
        const lines = headings.length >= 4
          ? [el('p', '', `${headings[2]} ${headings[3]}`), ...headings.slice(4).map((h) => el('p', '', h))]
          : [el('p', '', headings[2])];
        dom.heroAffiliation.replaceChildren(...lines);
        dom.heroAffiliation.hidden = false;
      }
    } else if (dom.mainHeading) {
      dom.mainHeading.textContent = headings[0] || site.title || '';
    }
    const intro = Array.isArray(site.intro) ? site.intro.filter(Boolean) : [];
    if (dom.heroIntro && intro.length > 0) {
      dom.heroIntro.replaceChildren(...intro.map((line) => el('p', '', line)));
      dom.heroIntro.hidden = false;
    }
  } else if (activeGroup) {
    if (site.title) document.title = `${activeGroup.name} — ${site.title}`;
    if (dom.mainHeading) dom.mainHeading.textContent = activeGroup.name;
    if (dom.pageItemCount) dom.pageItemCount.textContent = String(activeGroup.itemCount);
    if (dom.scopeField) dom.scopeField.hidden = false;
  }

  renderFooter(site.contact);
}

function renderFooter(contact) {
  if (!contact || !dom.siteFooter) return;
  const nodes = [];
  if (contact.label) nodes.push(el('span', 'contact-label', contact.label));
  if (contact.email) {
    const a = el('a', '', contact.email);
    a.href = `mailto:${contact.email}`;
    nodes.push(a);
  }
  if (contact.mobile) {
    const a = el('a', '', contact.mobile);
    a.href = `tel:${contact.mobile.replace(/[^+\d]/g, '')}`;
    nodes.push(a);
  }
  dom.contactBlock.replaceChildren(...nodes);

  const socials = (Array.isArray(contact.socialLinks) ? contact.socialLinks : [])
    .filter((s) => s?.label && parseUrlDomain(s.url))
    .map((s) => {
      const li = document.createElement('li');
      const a = el('a', '', s.label);
      a.href = s.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.appendChild(a);
      return li;
    });

  dom.socialLinks.replaceChildren(...socials);
  dom.siteFooter.hidden = nodes.length === 0 && socials.length === 0;
}

function syncTypeOptions(scopedRecords) {
  if (!dom.typeField || !dom.typeSelect) return;
  const present = new Set();
  for (let i = 0; i < scopedRecords.length; i += 1) present.add(scopedRecords[i].type);
  const available = TYPE_ORDER.filter((t) => present.has(t));
  if (available.length <= 1) {
    state.type = 'all';
    dom.typeField.hidden = true;
    return;
  }
  if (state.type !== 'all' && !present.has(state.type)) state.type = 'all';
  const opts = ['all', ...available].map((v) => {
    const opt = el('option', '', TYPE_LABELS[v] || v);
    opt.value = v;
    return opt;
  });
  dom.typeSelect.replaceChildren(...opts);
  dom.typeSelect.value = state.type;
  dom.typeField.hidden = false;
}

function makeFilterBtn(value, label, count, selected, onClick) {
  const btn = el('button', count === 0 ? 'sidebar-filter-btn sidebar-filter-btn--empty' : 'sidebar-filter-btn');
  btn.type = 'button';
  btn.dataset.filterValue = value;
  btn.setAttribute('aria-pressed', String(selected));
  btn.append(el('span', 'sidebar-filter-label', label), el('span', 'sidebar-filter-count', String(count)));
  btn.addEventListener('click', onClick);
  return btn;
}

function restoreFocus(container, value) {
  if (!value || !container) return;
  const target = Array.from(container.children).find((c) => c.dataset?.filterValue === value) || container.firstElementChild;
  target?.focus?.({ preventScroll: true });
}

function renderSidebarFilters(scopedRecords, queryTypeRecords) {
  const active = document.activeElement;
  const fGroup = active && dom.groupFilters.contains(active) ? active.dataset.filterValue : null;
  const fSub = active && dom.subgroupFilters.contains(active) ? active.dataset.filterValue : null;
  const fSec = active && dom.sectionFilters.contains(active) ? active.dataset.filterValue : null;

  if (state.isHome || state.allPages) {
    const counts = new Map();
    for (let i = 0; i < queryTypeRecords.length; i += 1) {
      const gid = queryTypeRecords[i].item.groupId;
      counts.set(gid, (counts.get(gid) || 0) + 1);
    }
    const btns = [makeFilterBtn('all', 'All', queryTypeRecords.length, state.groupId === 'all', () => {
      state.groupId = 'all'; state.subgroup = 'all'; state.section = 'all'; updateView();
    })];
    for (const g of state.groups) {
      btns.push(makeFilterBtn(g.id, g.name, counts.get(g.id) || 0, state.groupId === g.id, () => {
        state.groupId = state.groupId === g.id ? 'all' : g.id;
        state.subgroup = 'all'; state.section = 'all'; updateView();
      }));
    }
    dom.groupFilters.replaceChildren(...btns);
    dom.groupGroup.hidden = false;
    restoreFocus(dom.groupFilters, fGroup);
  } else {
    dom.groupFilters.replaceChildren();
    dom.groupGroup.hidden = true;
  }

  const activeGroup = state.groupId !== 'all' ? state.groupMap.get(state.groupId) : null;
  const subgroups = activeGroup ? activeGroup.subgroups : [];

  if (subgroups.length > 0) {
    const grpRecs = queryTypeRecords.filter((r) => r.item.groupId === state.groupId);
    const counts = new Map();
    for (let i = 0; i < grpRecs.length; i += 1) {
      const sg = grpRecs[i].item.subgroup;
      if (sg) counts.set(sg, (counts.get(sg) || 0) + 1);
    }
    const btns = [makeFilterBtn('all', 'All', grpRecs.length, state.subgroup === 'all', () => {
      state.subgroup = 'all'; state.section = 'all'; updateView();
    })];
    for (const sg of subgroups) {
      btns.push(makeFilterBtn(sg.name, sg.name, counts.get(sg.name) || 0, state.subgroup === sg.name, () => {
        state.subgroup = state.subgroup === sg.name ? 'all' : sg.name;
        state.section = 'all'; updateView();
      }));
    }
    dom.subgroupFilters.replaceChildren(...btns);
    dom.subgroupGroup.hidden = false;
    restoreFocus(dom.subgroupFilters, fSub);
  } else {
    dom.subgroupFilters.replaceChildren();
    dom.subgroupGroup.hidden = true;
  }

  const inGroupSub = (r) => (state.groupId === 'all' || r.item.groupId === state.groupId)
    && (state.subgroup === 'all' || r.item.subgroup === state.subgroup);
  const allSections = getDistinctSections(scopedRecords.filter(inGroupSub));

  if (allSections.length >= 2 && state.groupId !== 'all') {
    const preSec = queryTypeRecords.filter(inGroupSub);
    const counts = new Map();
    for (let i = 0; i < preSec.length; i += 1) {
      const s = preSec[i].item.section;
      if (s) counts.set(s, (counts.get(s) || 0) + 1);
    }
    const btns = [makeFilterBtn('all', 'All', preSec.length, state.section === 'all', () => {
      state.section = 'all'; updateView();
    })];
    for (const sec of allSections) {
      btns.push(makeFilterBtn(sec, sec, counts.get(sec) || 0, state.section === sec, () => {
        state.section = state.section === sec ? 'all' : sec; updateView();
      }));
    }
    dom.sectionFilters.replaceChildren(...btns);
    dom.sectionGroup.hidden = false;
    restoreFocus(dom.sectionFilters, fSec);
  } else {
    if (state.section !== 'all' && !allSections.includes(state.section)) state.section = 'all';
    dom.sectionFilters.replaceChildren();
    dom.sectionGroup.hidden = true;
  }
}

function makePill(label, ariaLabel, onRemove) {
  const li = document.createElement('li');
  const btn = el('button', 'active-pill');
  btn.type = 'button';
  btn.setAttribute('aria-label', ariaLabel);
  const x = el('span', 'active-pill-remove', '×');
  x.setAttribute('aria-hidden', 'true');
  btn.append(el('span', '', label), x);
  btn.addEventListener('click', onRemove);
  li.appendChild(btn);
  return li;
}

function renderResultsToolbar(show) {
  if (!dom.resultsToolbar) return;
  dom.resultsToolbar.hidden = !show;
  if (!show) return;
  if (dom.sortSelect) dom.sortSelect.value = state.sort;
  if (!dom.activeFilterPills) return;

  const pills = [];
  if (state.query.trim()) {
    pills.push(makePill(`“${state.query.trim()}”`, 'Clear search', () => {
      state.query = ''; dom.searchInput.value = ''; updateView();
    }));
  }
  if (!state.isHome && state.allPages) {
    pills.push(makePill('All pages', 'Disable All pages scope', () => {
      state.allPages = false; state.groupId = state.page; state.subgroup = 'all'; state.section = 'all'; updateView();
    }));
  }
  if ((state.isHome || state.allPages) && state.groupId !== 'all') {
    const grp = state.groupMap.get(state.groupId);
    if (grp) {
      pills.push(makePill(grp.name, `Remove ${grp.name} filter`, () => {
        state.groupId = 'all'; state.subgroup = 'all'; state.section = 'all'; updateView();
      }));
    }
  }
  if (state.subgroup !== 'all') {
    pills.push(makePill(state.subgroup, `Remove ${state.subgroup} filter`, () => {
      state.subgroup = 'all'; state.section = 'all'; updateView();
    }));
  }
  if (state.section !== 'all') {
    pills.push(makePill(state.section, `Remove ${state.section} filter`, () => {
      state.section = 'all'; updateView();
    }));
  }
  if (state.type !== 'all') {
    const lbl = TYPE_LABELS[state.type] || state.type;
    pills.push(makePill(lbl, `Remove ${lbl} filter`, () => { state.type = 'all'; updateView(); }));
  }
  dom.activeFilterPills.replaceChildren(...pills);
  dom.activeFilterPills.hidden = pills.length === 0;
}

async function copyText(text, btn) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = el('textarea', 'visually-hidden');
      ta.value = text;
      ta.setAttribute('readonly', '');
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    btn.textContent = 'Copied';
    window.setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
  } catch {
    btn.textContent = 'Copy';
  }
}

function renderItemCard(rec, tokens, showBreadcrumb) {
  const { item, groupName, type, url, domain, extraLinks, content, code, hasCode, isWide, hiddenContentHaystack } = rec;
  const li = el('li', isWide ? 'item-grid-cell item-grid-cell--wide' : 'item-grid-cell');
  const card = el('div', `item-card item-card--${type}`);

  if (showBreadcrumb && groupName) {
    const crumb = el('p', 'item-breadcrumb');
    const gLink = el('a', 'item-breadcrumb-link', groupName);
    gLink.href = `./${item.groupId}.html`;
    crumb.appendChild(gLink);
    if (item.subgroup) {
      const sep = el('span', '', '›');
      sep.setAttribute('aria-hidden', 'true');
      const sgLink = el('a', 'item-breadcrumb-link', item.subgroup);
      sgLink.href = `./${item.groupId}.html?subgroup=${encodeURIComponent(item.subgroup)}`;
      crumb.append(sep, sgLink);
    }
    card.appendChild(crumb);
  }

  const head = el('div', 'item-card-head');
  const titleEl = el('div', 'item-title');
  const titleId = `title-${item.id}`;
  titleEl.id = titleId;

  if (domain) {
    const a = el('a', 'item-title-link');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    appendHighlightedText(a, item.title, tokens);
    a.appendChild(ICONS.ext.cloneNode(true));
    titleEl.appendChild(a);
  } else {
    appendHighlightedText(titleEl, item.title, tokens);
  }
  head.appendChild(titleEl);

  if (type !== 'resource') head.appendChild(el('span', `item-badge item-badge--${type}`, type));
  card.appendChild(head);

  if (domain) card.appendChild(el('p', 'item-domain', domain));

  if (item.description) {
    const desc = el('p', 'item-description');
    appendHighlightedText(desc, item.description, tokens);
    card.appendChild(desc);
  }

  if (extraLinks.length > 0) {
    const ul = el('ul', 'extra-links');
    ul.setAttribute('role', 'list');
    for (let i = 0; i < extraLinks.length; i += 1) {
      const linkLi = document.createElement('li');
      const a = el('a', 'extra-link', extraLinks[i].label);
      a.href = extraLinks[i].url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.appendChild(ICONS.ext.cloneNode(true));
      linkLi.appendChild(a);
      ul.appendChild(linkLi);
    }
    card.appendChild(ul);
  }

  if (content.length > 0) {
    const contentDiv = el('div', 'item-content');
    const visibleCount = content.length > INLINE_CONTENT_LIMIT ? INLINE_CONTENT_LIMIT - 1 : content.length;
    for (let i = 0; i < visibleCount; i += 1) contentDiv.appendChild(el('p', '', content[i]));
    if (content.length > INLINE_CONTENT_LIMIT) {
      const remaining = content.slice(visibleCount);
      const details = el('details', 'content-disclosure');
      if (tokens.length > 0 && tokens.some((tok) => hiddenContentHaystack.includes(tok))) details.open = true;
      details.appendChild(el('summary', '', `+${remaining.length}`));
      const body = el('div', 'content-disclosure-body');
      for (let i = 0; i < remaining.length; i += 1) body.appendChild(el('p', '', remaining[i]));
      details.appendChild(body);
      contentDiv.appendChild(details);
    }
    card.appendChild(contentDiv);
  }

  if (hasCode) {
    const codeBox = el('div', 'code-block');
    const toolbar = el('div', 'code-toolbar');
    toolbar.appendChild(el('span', 'code-label', item.title));
    const copyBtn = el('button', 'copy-code-btn', 'Copy');
    copyBtn.type = 'button';
    copyBtn.setAttribute('aria-label', `Copy ${item.title}`);
    copyBtn.addEventListener('click', () => copyText(code, copyBtn));
    toolbar.appendChild(copyBtn);
    codeBox.appendChild(toolbar);

    const pre = el('pre', 'code-pre');
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-labelledby', titleId);
    pre.tabIndex = 0;
    pre.appendChild(el('code', '', code));
    codeBox.appendChild(pre);
    card.appendChild(codeBox);
  }

  li.appendChild(card);
  return li;
}

function sortRecords(records) {
  if (state.sort !== 'az') return records;
  const cmp = (a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true, sensitivity: 'base' }) || (a.order - b.order);
  return typeof records.toSorted === 'function' ? records.toSorted(cmp) : records.slice().sort(cmp);
}

function renderSectionedItems(records, sectionTag, tokens, showBreadcrumb) {
  const frag = document.createDocumentFragment();
  const sections = [];
  const secMap = new Map();
  for (let i = 0; i < records.length; i += 1) {
    const secName = records[i].item.section || '';
    let bucket = secMap.get(secName);
    if (!bucket) {
      bucket = [];
      secMap.set(secName, bucket);
      sections.push({ name: secName, records: bucket });
    }
    bucket.push(records[i]);
  }
  for (let i = 0; i < sections.length; i += 1) {
    const sec = sections[i];
    const block = el('div', 'section-block');
    if (sec.name) block.appendChild(el(sectionTag, 'section-heading', sec.name));
    const ul = el('ul', 'item-grid');
    ul.setAttribute('role', 'list');
    const ordered = sortRecords(sec.records);
    for (let j = 0; j < ordered.length; j += 1) ul.appendChild(renderItemCard(ordered[j], tokens, showBreadcrumb));
    block.appendChild(ul);
    frag.appendChild(block);
  }
  return frag;
}

function renderGroupBody(group, records, subTag, secTag, directSecTag, tokens, showBreadcrumb) {
  const frag = document.createDocumentFragment();
  const direct = records.filter((r) => !r.item.subgroup);
  if (direct.length > 0) frag.appendChild(renderSectionedItems(direct, directSecTag, tokens, showBreadcrumb));

  const bySub = groupBy(records.filter((r) => Boolean(r.item.subgroup)), (r) => r.item.subgroup);
  const ordered = group.subgroups.map((sg) => sg.name);
  for (const name of Object.keys(bySub)) if (!ordered.includes(name)) ordered.push(name);

  for (let i = 0; i < ordered.length; i += 1) {
    const sgRecs = bySub[ordered[i]];
    if (!sgRecs || sgRecs.length === 0) continue;
    const sgBlock = el('div', 'subgroup-block');
    const sgHeader = el('div', 'subgroup-header');
    sgHeader.append(el(subTag, '', ordered[i]), el('span', 'subgroup-count', String(sgRecs.length)));
    sgBlock.append(sgHeader, renderSectionedItems(sgRecs, secTag, tokens, showBreadcrumb));
    frag.appendChild(sgBlock);
  }
  return frag;
}

function renderHomeDirectory() {
  const list = el('ul', 'directory-grid');
  list.setAttribute('role', 'list');
  for (const g of state.groups) {
    const li = el('li', 'directory-cell');
    const card = el('div', 'directory-card');
    const head = el('div', 'directory-card-head');
    const h2 = el('h2', 'directory-card-title');
    const link = el('a', 'directory-card-link', g.name);
    link.href = `./${g.id}.html`;
    h2.appendChild(link);
    head.append(h2, el('span', 'directory-card-count', String(g.itemCount)));
    card.appendChild(head);

    if (g.subgroups.length > 0) {
      const sgList = el('ul', 'directory-subgroups');
      sgList.setAttribute('role', 'list');
      for (const sg of g.subgroups) {
        const sgLi = document.createElement('li');
        const a = el('a', 'directory-subgroup-link');
        a.href = `./${g.id}.html?subgroup=${encodeURIComponent(sg.name)}`;
        a.append(el('span', '', sg.name), el('span', 'directory-subgroup-count', `(${sg.itemCount})`));
        sgLi.appendChild(a);
        sgList.appendChild(sgLi);
      }
      card.appendChild(sgList);
    }
    li.appendChild(card);
    list.appendChild(li);
  }
  dom.catalogRoot.replaceChildren(list);
}

function renderCatalog(matching, tokens) {
  if (matching.length === 0) {
    const empty = el('div', 'empty-state');
    const btn = el('button', 'reset-btn', 'Reset');
    btn.type = 'button';
    btn.addEventListener('click', resetAllFilters);
    empty.append(el('p', 'empty-state-label', '0 results'), btn);
    dom.catalogRoot.replaceChildren(empty);
    return;
  }

  if (!state.isHome && !state.allPages) {
    const activeGroup = state.groupMap.get(state.page);
    if (activeGroup) {
      dom.catalogRoot.replaceChildren(renderGroupBody(activeGroup, matching, 'h2', 'h3', 'h2', tokens, false));
      return;
    }
  }

  const byGroup = groupBy(matching, (r) => r.item.groupId);
  const sections = [];
  for (const g of state.groups) {
    const recs = byGroup[g.id];
    if (!recs || recs.length === 0) continue;
    const sec = el('section', 'group-section');
    sec.id = `group-${g.id}`;
    const hdr = el('div', 'group-header');
    const h2 = document.createElement('h2');
    const a = el('a', 'group-header-link', g.name);
    a.href = `./${g.id}.html`;
    h2.appendChild(a);
    hdr.append(h2, el('span', 'group-count', String(recs.length)));
    sec.append(hdr, renderGroupBody(g, recs, 'h3', 'h4', 'h3', tokens, true));
    sections.push(sec);
  }
  dom.catalogRoot.replaceChildren(...sections);
}

function updateResultCount(visible, total, immediate) {
  const unit = visible === 1 ? 'result' : 'results';
  const text = visible === total ? `${total} ${unit}` : `${visible} / ${total} ${unit}`;
  if (dom.mobileFilterSummary) dom.mobileFilterSummary.textContent = text;
  window.clearTimeout(liveStatusTimer);
  if (immediate) {
    dom.resultCount.textContent = text;
  } else {
    liveStatusTimer = window.setTimeout(() => { dom.resultCount.textContent = text; }, 220);
  }
}

function updateView({ debounceStatus = false } = {}) {
  if (!state.data) return;
  const scoped = getScopedRecords();
  syncTypeOptions(scoped);

  const tokens = tokenizeQuery(state.query);
  const queryType = scoped.filter((r) => (state.type === 'all' || r.type === state.type) && matchesTokens(r, tokens));

  renderSidebarFilters(scoped, queryType);

  const visible = queryType.filter((r) => (state.groupId === 'all' || r.item.groupId === state.groupId)
    && (state.subgroup === 'all' || r.item.subgroup === state.subgroup)
    && (state.section === 'all' || r.item.section === state.section));

  dom.clearSearchBtn.hidden = state.query.length === 0;
  if (dom.allPagesCheckbox) dom.allPagesCheckbox.checked = state.allPages;

  const hasFilter = Boolean(
    state.query.trim()
    || (!state.isHome && state.allPages)
    || ((state.isHome || state.allPages) && state.groupId !== 'all')
    || state.subgroup !== 'all'
    || state.section !== 'all'
    || state.type !== 'all',
  );
  dom.resetBtn.hidden = !hasFilter;

  const showHomeDir = state.isHome && !hasFilter;
  renderResultsToolbar(!showHomeDir);
  if (showHomeDir) renderHomeDirectory();
  else renderCatalog(visible, tokens);

  updateResultCount(visible.length, scoped.length, !debounceStatus);
  syncUrlFromState();
}

function resetAllFilters() {
  state.query = '';
  state.type = 'all';
  state.subgroup = 'all';
  state.section = 'all';
  state.sort = 'default';
  state.allPages = state.isHome;
  state.groupId = state.isHome ? 'all' : state.page;
  dom.searchInput.value = '';
  if (dom.typeSelect) dom.typeSelect.value = 'all';
  if (dom.sortSelect) dom.sortSelect.value = 'default';
  if (dom.allPagesCheckbox) dom.allPagesCheckbox.checked = state.allPages;
  updateView();
  dom.searchInput.focus();
}

function bindEvents() {
  dom.navToggleBtn?.addEventListener('click', () => setMobileNavOpen(dom.siteNav.dataset.navOpen !== 'true'));
  dom.siteNav?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.siteNav.dataset.navOpen === 'true') {
      setMobileNavOpen(false);
      dom.navToggleBtn?.focus();
    }
  });
  dom.filtersToggleBtn?.addEventListener('click', () => setMobileFiltersOpen(dom.filterSidebar.dataset.filtersOpen !== 'true'));

  dom.filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    window.clearTimeout(searchRenderTimer);
    state.query = dom.searchInput.value;
    updateView();
  });

  dom.searchInput.addEventListener('input', () => {
    state.query = dom.searchInput.value;
    dom.clearSearchBtn.hidden = state.query.length === 0;
    window.clearTimeout(searchRenderTimer);
    searchRenderTimer = window.setTimeout(() => updateView({ debounceStatus: true }), 80);
  });

  dom.searchInput.addEventListener('keydown', (e) => {
    if (!e.isComposing && e.key === 'Escape' && dom.searchInput.value) {
      e.preventDefault();
      state.query = '';
      dom.searchInput.value = '';
      window.clearTimeout(searchRenderTimer);
      updateView();
    }
  });

  dom.clearSearchBtn.addEventListener('click', () => {
    state.query = '';
    dom.searchInput.value = '';
    window.clearTimeout(searchRenderTimer);
    updateView();
    dom.searchInput.focus();
  });

  dom.allPagesCheckbox?.addEventListener('change', () => {
    state.allPages = dom.allPagesCheckbox.checked;
    state.groupId = state.allPages ? 'all' : state.page;
    state.subgroup = 'all';
    state.section = 'all';
    updateView();
  });

  dom.typeSelect.addEventListener('change', () => {
    state.type = Object.hasOwn(TYPE_LABELS, dom.typeSelect.value) ? dom.typeSelect.value : 'all';
    updateView();
  });

  dom.sortSelect?.addEventListener('change', () => {
    state.sort = dom.sortSelect.value === 'az' ? 'az' : 'default';
    updateView();
  });

  dom.resetBtn.addEventListener('click', resetAllFilters);

  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.key !== '/') return;
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return;
    e.preventDefault();
    setMobileFiltersOpen(true);
    dom.searchInput.focus();
  });
}

async function fetchDataset() {
  const opts = { credentials: 'same-origin' };
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    opts.signal = AbortSignal.timeout(15_000);
  }
  try {
    const res = await fetch(DATA_URL, opts);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    throw new Error(`Failed to load ${DATA_URL}`, { cause: err });
  }
}

async function init() {
  initThemeToggle();
  initViewMode();
  initBackToTop();
  bindEvents();
  try {
    const data = await fetchDataset();
    state.data = data;
    state.rawItems = Array.isArray(data.items) ? data.items : [];
    state.recordCache = new Array(state.rawItems.length);
    state.groups = prepareGroups(Array.isArray(data.groups) ? data.groups : [], state.rawItems);
    state.groupMap = new Map(state.groups.map((g) => [g.id, g]));

    renderSiteMetadata(data.site);
    readStateFromUrl();
    dom.searchInput.value = state.query;
    dom.catalogRoot.setAttribute('aria-busy', 'false');
    updateView();
  } catch (err) {
    dom.catalogRoot.setAttribute('aria-busy', 'false');
    dom.catalogRoot.replaceChildren();
    dom.statusBanner.textContent = err.message;
    dom.statusBanner.hidden = false;
  }
}

init();
