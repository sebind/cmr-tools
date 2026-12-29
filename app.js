const DATA_URL = './data/resources.json';
const INLINE_CONTENT_LIMIT = 4;
const TYPE_ORDER = ['resource', 'guide', 'script'];
const TYPE_LABELS = Object.freeze({
  all: 'All',
  resource: 'Resources',
  guide: 'Guides',
  script: 'Scripts',
});

const groupBy = typeof Object.groupBy === 'function'
  ? (items, keyFn) => Object.groupBy(items, keyFn)
  : (items, keyFn) => {
      const buckets = Object.create(null);
      for (let i = 0; i < items.length; i += 1) {
        const key = String(keyFn(items[i], i));
        if (!buckets[key]) {
          buckets[key] = [];
        }
        buckets[key].push(items[i]);
      }
      return buckets;
    };

const dom = {
  siteBrand: document.getElementById('site-brand'),
  sourceLink: document.getElementById('source-link'),
  navToggleBtn: document.getElementById('nav-toggle-btn'),
  siteNav: document.getElementById('site-nav'),
  heroKicker: document.getElementById('hero-kicker'),
  mainHeading: document.getElementById('main-heading'),
  heroAffiliation: document.getElementById('hero-affiliation'),
  heroIntro: document.getElementById('hero-intro'),
  pageItemCount: document.getElementById('page-item-count'),
  filterSidebar: document.getElementById('filter-sidebar'),
  filtersToggleBtn: document.getElementById('filters-toggle-btn'),
  mobileFilterSummary: document.getElementById('mobile-filter-summary'),
  filterForm: document.getElementById('filter-form'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  scopeField: document.getElementById('scope-field'),
  allPagesCheckbox: document.getElementById('all-pages-checkbox'),
  typeField: document.getElementById('type-field'),
  typeSelect: document.getElementById('type-select'),
  resultCount: document.getElementById('result-count'),
  resetBtn: document.getElementById('reset-btn'),
  groupFieldset: document.getElementById('group-fieldset'),
  groupFilters: document.getElementById('group-filters'),
  subgroupFieldset: document.getElementById('subgroup-fieldset'),
  subgroupFilters: document.getElementById('subgroup-filters'),
  sectionFieldset: document.getElementById('section-fieldset'),
  sectionFilters: document.getElementById('section-filters'),
  statusBanner: document.getElementById('status-banner'),
  catalogRoot: document.getElementById('catalog-root'),
  siteFooter: document.getElementById('site-footer'),
  contactBlock: document.getElementById('contact-block'),
  socialLinks: document.getElementById('social-links'),
};

const pageSlug = document.body.dataset.page || 'home';

const state = {
  page: pageSlug,
  isHome: pageSlug === 'home',
  allPages: pageSlug === 'home',
  data: null,
  indexedItems: [],
  groupMap: new Map(),
  query: '',
  groupId: pageSlug === 'home' ? 'all' : pageSlug,
  subgroup: 'all',
  section: 'all',
  type: 'all',
};

let searchRenderTimer = null;
let liveStatusTimer = null;

function normalizeForSearch(text) {
  if (!text) return '';
  return String(text)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function isSafeHttpUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function extractDomain(url) {
  if (!isSafeHttpUrl(url)) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

function createExternalIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'ext-icon');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute(
    'd',
    'M9.5 2a.75.75 0 0 0 0 1.5h2.19L6.47 8.72a.75.75 0 1 0 1.06 1.06l5.22-5.22v2.19a.75.75 0 0 0 1.5 0V2.75A.75.75 0 0 0 13.5 2h-4ZM3.75 4A1.75 1.75 0 0 0 2 5.75v6.5C2 13.216 2.784 14 3.75 14h6.5A1.75 1.75 0 0 0 12 12.25V9a.75.75 0 0 0-1.5 0v3.25a.25.25 0 0 1-.25.25h-6.5a.25.25 0 0 1-.25-.25v-6.5a.25.25 0 0 1 .25-.25H7a.75.75 0 0 0 0-1.5H3.75Z',
  );
  svg.appendChild(path);
  return svg;
}

function buildSearchRecord(item) {
  const linkTexts = Array.isArray(item.links)
    ? item.links.flatMap((l) => [l.label || '', l.url || '', extractDomain(l.url)])
    : [];
  const contentArr = Array.isArray(item.content) ? item.content : [];
  const primaryDomain = extractDomain(item.url);

  const searchFields = [
    item.title,
    item.description,
    item.group,
    item.subgroup,
    item.section,
    item.type,
    item.url,
    primaryDomain,
    ...linkTexts,
    ...contentArr,
    item.code,
  ];

  const hiddenContentText = contentArr.length > INLINE_CONTENT_LIMIT
    ? normalizeForSearch(contentArr.slice(INLINE_CONTENT_LIMIT - 1).join(' '))
    : '';

  return {
    item,
    domain: primaryDomain,
    haystack: normalizeForSearch(searchFields.filter(Boolean).join(' ')),
    hiddenContentHaystack: hiddenContentText,
  };
}

function tokenizeQuery(rawQuery) {
  const normalized = normalizeForSearch(rawQuery).trim();
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

function matchesTokens(record, tokens) {
  for (let i = 0; i < tokens.length; i += 1) {
    if (!record.haystack.includes(tokens[i])) {
      return false;
    }
  }
  return true;
}

function matchesType(record, type) {
  return type === 'all' || record.item.type === type;
}

function matchesGroup(record, groupId) {
  return groupId === 'all' || record.item.groupId === groupId;
}

function matchesSubgroup(record, subgroup) {
  return subgroup === 'all' || record.item.subgroup === subgroup;
}

function matchesSection(record, section) {
  return section === 'all' || record.item.section === section;
}

function getScopedItems() {
  if (state.isHome || state.allPages) {
    return state.indexedItems;
  }
  return state.indexedItems.filter((rec) => rec.item.groupId === state.page);
}

function getDistinctSections(records) {
  const ordered = [];
  const seen = new Set();
  for (let i = 0; i < records.length; i += 1) {
    const sec = records[i].item.section;
    if (sec && !seen.has(sec)) {
      seen.add(sec);
      ordered.push(sec);
    }
  }
  return ordered;
}

function setMobileFiltersOpen(isOpen) {
  if (!dom.filterSidebar || !dom.filtersToggleBtn) return;
  dom.filterSidebar.dataset.filtersOpen = String(Boolean(isOpen));
  dom.filtersToggleBtn.setAttribute('aria-expanded', String(Boolean(isOpen)));
}

function setMobileNavOpen(isOpen) {
  if (!dom.siteNav || !dom.navToggleBtn) return;
  dom.siteNav.dataset.navOpen = String(Boolean(isOpen));
  dom.navToggleBtn.setAttribute('aria-expanded', String(Boolean(isOpen)));
}

function readStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q') || '';
  const typeParam = params.get('type') || 'all';
  const scopeParam = params.get('scope') || '';
  const groupParam = params.get('group') || '';
  const subgroupParam = params.get('subgroup') || 'all';
  const sectionParam = params.get('section') || 'all';

  state.query = q;
  state.type = Object.hasOwn(TYPE_LABELS, typeParam) ? typeParam : 'all';

  if (state.isHome) {
    state.allPages = true;
    state.groupId = groupParam && state.groupMap.has(groupParam) ? groupParam : 'all';
  } else {
    state.allPages = scopeParam === 'all';
    if (state.allPages) {
      state.groupId = groupParam && state.groupMap.has(groupParam) ? groupParam : 'all';
    } else {
      state.groupId = state.page;
    }
  }

  if (state.groupId !== 'all' && state.groupMap.has(state.groupId)) {
    const groupObj = state.groupMap.get(state.groupId);
    const validSubgroups = new Set((groupObj.subgroups || []).map((sg) => sg.name));
    state.subgroup = validSubgroups.has(subgroupParam) ? subgroupParam : 'all';
  } else {
    state.subgroup = 'all';
  }

  const candidateRecords = getScopedItems().filter(
    (rec) => matchesGroup(rec, state.groupId) && matchesSubgroup(rec, state.subgroup),
  );
  const validSections = new Set(getDistinctSections(candidateRecords));
  state.section = validSections.has(sectionParam) ? sectionParam : 'all';

  const hasUrlFilter = Boolean(
    state.query.trim()
    || (!state.isHome && state.allPages)
    || (state.isHome && state.groupId !== 'all')
    || state.subgroup !== 'all'
    || state.section !== 'all'
    || state.type !== 'all',
  );
  if (hasUrlFilter) {
    setMobileFiltersOpen(true);
  }
}

function syncUrlFromState() {
  const url = new URL(window.location.href);
  const params = url.searchParams;

  if (state.query.trim()) {
    params.set('q', state.query.trim());
  } else {
    params.delete('q');
  }

  if (!state.isHome && state.allPages) {
    params.set('scope', 'all');
  } else {
    params.delete('scope');
  }

  if ((state.isHome || state.allPages) && state.groupId !== 'all') {
    params.set('group', state.groupId);
  } else {
    params.delete('group');
  }

  if (state.groupId !== 'all' && state.subgroup !== 'all') {
    params.set('subgroup', state.subgroup);
  } else {
    params.delete('subgroup');
  }

  if (state.section !== 'all') {
    params.set('section', state.section);
  } else {
    params.delete('section');
  }

  if (state.type !== 'all') {
    params.set('type', state.type);
  } else {
    params.delete('type');
  }

  const nextUrl = `${url.pathname}${params.toString() ? `?${params.toString()}` : ''}${url.hash}`;
  window.history.replaceState(null, '', nextUrl);
}

function renderSiteMetadata(site) {
  if (!site) return;

  if (site.title && dom.siteBrand) {
    dom.siteBrand.textContent = site.title;
  }

  const activeGroup = !state.isHome ? state.groupMap.get(state.page) : null;
  const sourceUrl = activeGroup && isSafeHttpUrl(activeGroup.sourceUrl)
    ? activeGroup.sourceUrl
    : site.sourceUrl;

  if (dom.sourceLink && isSafeHttpUrl(sourceUrl)) {
    dom.sourceLink.href = sourceUrl;
    dom.sourceLink.textContent = extractDomain(sourceUrl);
    dom.sourceLink.appendChild(createExternalIcon());
    dom.sourceLink.hidden = false;
  }

  if (state.isHome) {
    if (site.title) {
      document.title = site.title;
    }
    const headings = Array.isArray(site.headings) ? site.headings.filter(Boolean) : [];
    if (headings.length >= 2) {
      if (dom.heroKicker) {
        dom.heroKicker.textContent = headings[0];
        dom.heroKicker.hidden = false;
      }
      if (dom.mainHeading) {
        dom.mainHeading.textContent = headings[1];
      }
      if (dom.heroAffiliation && headings.length > 2) {
        const affiliationLines = [];
        if (headings.length >= 4) {
          const line1 = document.createElement('p');
          line1.textContent = `${headings[2]} ${headings[3]}`;
          affiliationLines.push(line1);
          for (let i = 4; i < headings.length; i += 1) {
            const line = document.createElement('p');
            line.textContent = headings[i];
            affiliationLines.push(line);
          }
        } else {
          const line = document.createElement('p');
          line.textContent = headings[2];
          affiliationLines.push(line);
        }
        dom.heroAffiliation.replaceChildren(...affiliationLines);
        dom.heroAffiliation.hidden = false;
      }
    } else if (headings.length === 1 && dom.mainHeading) {
      dom.mainHeading.textContent = headings[0];
    } else if (site.title && dom.mainHeading) {
      dom.mainHeading.textContent = site.title;
    }

    const introLines = Array.isArray(site.intro) ? site.intro.filter(Boolean) : [];
    if (dom.heroIntro && introLines.length > 0) {
      const paragraphs = introLines.map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      });
      dom.heroIntro.replaceChildren(...paragraphs);
      dom.heroIntro.hidden = false;
    }
  } else if (activeGroup) {
    if (site.title) {
      document.title = `${activeGroup.name} — ${site.title}`;
    }
    if (dom.mainHeading) {
      dom.mainHeading.textContent = activeGroup.name;
    }
    if (dom.pageItemCount) {
      dom.pageItemCount.textContent = `${activeGroup.itemCount}`;
    }
    if (dom.scopeField) {
      dom.scopeField.hidden = false;
    }
  }

  renderFooter(site.contact);
}

function renderFooter(contact) {
  if (!contact || !dom.siteFooter) return;

  const contactNodes = [];
  if (contact.label) {
    const labelSpan = document.createElement('span');
    labelSpan.className = 'contact-label';
    labelSpan.textContent = contact.label;
    contactNodes.push(labelSpan);
  }
  if (contact.email) {
    const emailLink = document.createElement('a');
    emailLink.href = `mailto:${contact.email}`;
    emailLink.textContent = contact.email;
    contactNodes.push(emailLink);
  }
  if (contact.mobile) {
    const telClean = contact.mobile.replace(/[^+\d]/g, '');
    const telLink = document.createElement('a');
    telLink.href = `tel:${telClean}`;
    telLink.textContent = contact.mobile;
    contactNodes.push(telLink);
  }
  dom.contactBlock.replaceChildren(...contactNodes);

  const socialItems = (Array.isArray(contact.socialLinks) ? contact.socialLinks : [])
    .filter((entry) => entry && entry.label && isSafeHttpUrl(entry.url))
    .map((entry) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = entry.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = entry.label;
      li.appendChild(a);
      return li;
    });

  dom.socialLinks.replaceChildren(...socialItems);
  dom.siteFooter.hidden = contactNodes.length === 0 && socialItems.length === 0;
}

function syncTypeOptions(scopedRecords) {
  if (!dom.typeField || !dom.typeSelect) return;

  const presentTypes = new Set();
  for (let i = 0; i < scopedRecords.length; i += 1) {
    if (scopedRecords[i].item.type) {
      presentTypes.add(scopedRecords[i].item.type);
    }
  }

  const available = TYPE_ORDER.filter((t) => presentTypes.has(t));
  if (available.length <= 1) {
    state.type = 'all';
    dom.typeField.hidden = true;
    return;
  }

  if (state.type !== 'all' && !presentTypes.has(state.type)) {
    state.type = 'all';
  }

  const options = ['all', ...available].map((val) => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = TYPE_LABELS[val] || val;
    return opt;
  });

  dom.typeSelect.replaceChildren(...options);
  dom.typeSelect.value = state.type;
  dom.typeField.hidden = false;
}

function createSidebarFilterButton(value, label, count, isSelected, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'sidebar-filter-btn';
  btn.dataset.filterValue = value;
  if (count === 0) {
    btn.classList.add('sidebar-filter-btn--empty');
  }
  btn.setAttribute('aria-pressed', String(isSelected));

  const nameSpan = document.createElement('span');
  nameSpan.className = 'sidebar-filter-label';
  nameSpan.textContent = label;
  btn.appendChild(nameSpan);

  const countSpan = document.createElement('span');
  countSpan.className = 'sidebar-filter-count';
  countSpan.textContent = `${count}`;
  btn.appendChild(countSpan);

  btn.addEventListener('click', onClick);
  return btn;
}

function restoreFilterFocus(container, targetValue) {
  if (!targetValue || !container) return;
  const match = Array.from(container.children).find(
    (el) => el.dataset && el.dataset.filterValue === targetValue,
  ) || container.firstElementChild;
  if (match && typeof match.focus === 'function') {
    match.focus({ preventScroll: true });
  }
}

function renderSidebarFilters(scopedRecords, queryTypeRecords) {
  const activeEl = document.activeElement;
  const focusedGroupValue = activeEl && dom.groupFilters.contains(activeEl)
    ? activeEl.dataset.filterValue || null
    : null;
  const focusedSubgroupValue = activeEl && dom.subgroupFilters.contains(activeEl)
    ? activeEl.dataset.filterValue || null
    : null;
  const focusedSectionValue = activeEl && dom.sectionFilters.contains(activeEl)
    ? activeEl.dataset.filterValue || null
    : null;

  // 1. Groups filter (Home or All pages scope)
  if (state.isHome || state.allPages) {
    const countsByGroup = new Map();
    for (let i = 0; i < queryTypeRecords.length; i += 1) {
      const gid = queryTypeRecords[i].item.groupId;
      countsByGroup.set(gid, (countsByGroup.get(gid) || 0) + 1);
    }

    const groupButtons = [
      createSidebarFilterButton('all', 'All', queryTypeRecords.length, state.groupId === 'all', () => {
        state.groupId = 'all';
        state.subgroup = 'all';
        state.section = 'all';
        updateView();
      }),
    ];

    for (const group of state.data.groups) {
      const count = countsByGroup.get(group.id) || 0;
      groupButtons.push(
        createSidebarFilterButton(group.id, group.name, count, state.groupId === group.id, () => {
          if (state.groupId === group.id) {
            state.groupId = 'all';
          } else {
            state.groupId = group.id;
          }
          state.subgroup = 'all';
          state.section = 'all';
          updateView();
        }),
      );
    }

    dom.groupFilters.replaceChildren(...groupButtons);
    dom.groupFieldset.hidden = false;
    restoreFilterFocus(dom.groupFilters, focusedGroupValue);
  } else {
    dom.groupFilters.replaceChildren();
    dom.groupFieldset.hidden = true;
  }

  // 2. Subgroups filter (when a single group with subgroups is active)
  const activeGroup = state.groupId !== 'all' ? state.groupMap.get(state.groupId) : null;
  const subgroups = activeGroup && Array.isArray(activeGroup.subgroups) ? activeGroup.subgroups : [];

  if (subgroups.length > 0) {
    const groupRecords = queryTypeRecords.filter((rec) => rec.item.groupId === state.groupId);
    const countsBySubgroup = new Map();
    for (let i = 0; i < groupRecords.length; i += 1) {
      const sg = groupRecords[i].item.subgroup;
      if (sg) {
        countsBySubgroup.set(sg, (countsBySubgroup.get(sg) || 0) + 1);
      }
    }

    const subgroupButtons = [
      createSidebarFilterButton('all', 'All', groupRecords.length, state.subgroup === 'all', () => {
        state.subgroup = 'all';
        state.section = 'all';
        updateView();
      }),
    ];

    for (const sg of subgroups) {
      const count = countsBySubgroup.get(sg.name) || 0;
      subgroupButtons.push(
        createSidebarFilterButton(sg.name, sg.name, count, state.subgroup === sg.name, () => {
          state.subgroup = state.subgroup === sg.name ? 'all' : sg.name;
          state.section = 'all';
          updateView();
        }),
      );
    }

    dom.subgroupFilters.replaceChildren(...subgroupButtons);
    dom.subgroupFieldset.hidden = false;
    restoreFilterFocus(dom.subgroupFilters, focusedSubgroupValue);
  } else {
    dom.subgroupFilters.replaceChildren();
    dom.subgroupFieldset.hidden = true;
  }

  // 3. Sections filter (when >= 2 distinct non-empty sections exist in active group/subgroup scope)
  const scopeForSections = scopedRecords.filter(
    (rec) => matchesGroup(rec, state.groupId) && matchesSubgroup(rec, state.subgroup),
  );
  const allSections = getDistinctSections(scopeForSections);

  if (allSections.length >= 2 && state.groupId !== 'all') {
    const matchingPreSection = queryTypeRecords.filter(
      (rec) => matchesGroup(rec, state.groupId) && matchesSubgroup(rec, state.subgroup),
    );
    const countsBySection = new Map();
    for (let i = 0; i < matchingPreSection.length; i += 1) {
      const sec = matchingPreSection[i].item.section;
      if (sec) {
        countsBySection.set(sec, (countsBySection.get(sec) || 0) + 1);
      }
    }

    const sectionButtons = [
      createSidebarFilterButton('all', 'All', matchingPreSection.length, state.section === 'all', () => {
        state.section = 'all';
        updateView();
      }),
    ];

    for (const secName of allSections) {
      const count = countsBySection.get(secName) || 0;
      sectionButtons.push(
        createSidebarFilterButton(secName, secName, count, state.section === secName, () => {
          state.section = state.section === secName ? 'all' : secName;
          updateView();
        }),
      );
    }

    dom.sectionFilters.replaceChildren(...sectionButtons);
    dom.sectionFieldset.hidden = false;
    restoreFilterFocus(dom.sectionFilters, focusedSectionValue);
  } else {
    if (state.section !== 'all' && !allSections.includes(state.section)) {
      state.section = 'all';
    }
    dom.sectionFilters.replaceChildren();
    dom.sectionFieldset.hidden = true;
  }
}

async function copyText(text, button) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.className = 'visually-hidden';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    button.textContent = 'Copied';
    window.setTimeout(() => {
      button.textContent = 'Copy';
    }, 1800);
  } catch {
    button.textContent = 'Copy';
  }
}

function renderItemCard(record, tokens) {
  const { item, domain, hiddenContentHaystack } = record;
  const contentArr = Array.isArray(item.content) ? item.content.filter(Boolean) : [];
  const hasCode = Boolean(item.code && item.code.trim());
  const isWide = hasCode || contentArr.length > 0;

  const li = document.createElement('li');
  li.className = isWide ? 'item-grid-cell item-grid-cell--wide' : 'item-grid-cell';

  const card = document.createElement('div');
  card.className = `item-card item-card--${item.type || 'resource'}`;

  const head = document.createElement('div');
  head.className = 'item-card-head';

  const titleEl = document.createElement('div');
  titleEl.className = 'item-title';
  const titleId = `title-${item.id}`;
  titleEl.id = titleId;

  if (isSafeHttpUrl(item.url)) {
    const a = document.createElement('a');
    a.className = 'item-title-link';
    a.href = item.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = item.title;
    a.appendChild(createExternalIcon());
    titleEl.appendChild(a);
  } else {
    titleEl.textContent = item.title;
  }
  head.appendChild(titleEl);

  if (item.type && item.type !== 'resource') {
    const badge = document.createElement('span');
    badge.className = 'item-badge';
    badge.textContent = item.type;
    head.appendChild(badge);
  }
  card.appendChild(head);

  if (domain) {
    const domainEl = document.createElement('p');
    domainEl.className = 'item-domain';
    domainEl.textContent = domain;
    card.appendChild(domainEl);
  }

  if (item.description) {
    const desc = document.createElement('p');
    desc.className = 'item-description';
    desc.textContent = item.description;
    card.appendChild(desc);
  }

  const rawLinks = Array.isArray(item.links) ? item.links : [];
  const seenUrls = new Set();
  if (isSafeHttpUrl(item.url)) {
    seenUrls.add(item.url);
  }
  const extraLinks = rawLinks.filter((entry) => {
    if (!entry || !isSafeHttpUrl(entry.url)) return false;
    if (seenUrls.has(entry.url)) return false;
    seenUrls.add(entry.url);
    return true;
  });

  if (extraLinks.length > 0) {
    const linkList = document.createElement('ul');
    linkList.className = 'extra-links';
    linkList.setAttribute('role', 'list');
    for (const entry of extraLinks) {
      const linkLi = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'extra-link';
      a.href = entry.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = entry.label || extractDomain(entry.url) || entry.url;
      a.appendChild(createExternalIcon());
      linkLi.appendChild(a);
      linkList.appendChild(linkLi);
    }
    card.appendChild(linkList);
  }

  if (contentArr.length > 0) {
    const contentDiv = document.createElement('div');
    contentDiv.className = 'item-content';

    const visibleCount = contentArr.length > INLINE_CONTENT_LIMIT
      ? INLINE_CONTENT_LIMIT - 1
      : contentArr.length;

    for (let i = 0; i < visibleCount; i += 1) {
      const p = document.createElement('p');
      p.textContent = contentArr[i];
      contentDiv.appendChild(p);
    }

    if (contentArr.length > INLINE_CONTENT_LIMIT) {
      const remaining = contentArr.slice(visibleCount);
      const details = document.createElement('details');
      details.className = 'content-disclosure';
      if (tokens.length > 0 && tokens.some((tok) => hiddenContentHaystack.includes(tok))) {
        details.open = true;
      }

      const summary = document.createElement('summary');
      summary.textContent = `+${remaining.length}`;
      details.appendChild(summary);

      const body = document.createElement('div');
      body.className = 'content-disclosure-body';
      for (const line of remaining) {
        const p = document.createElement('p');
        p.textContent = line;
        body.appendChild(p);
      }
      details.appendChild(body);
      contentDiv.appendChild(details);
    }

    card.appendChild(contentDiv);
  }

  if (hasCode) {
    const codeBox = document.createElement('div');
    codeBox.className = 'code-block';

    const toolbar = document.createElement('div');
    toolbar.className = 'code-toolbar';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'copy-code-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.setAttribute('aria-label', `Copy ${item.title}`);
    copyBtn.addEventListener('click', () => copyText(item.code, copyBtn));
    toolbar.appendChild(copyBtn);
    codeBox.appendChild(toolbar);

    const pre = document.createElement('pre');
    pre.className = 'code-pre';
    pre.setAttribute('role', 'region');
    pre.setAttribute('aria-labelledby', titleId);
    pre.tabIndex = 0;

    const code = document.createElement('code');
    code.textContent = item.code;
    pre.appendChild(code);
    codeBox.appendChild(pre);
    card.appendChild(codeBox);
  }

  li.appendChild(card);
  return li;
}

function renderSectionedItems(records, sectionHeadingTag, tokens) {
  const fragment = document.createDocumentFragment();
  const sections = [];
  const sectionMap = new Map();

  for (const record of records) {
    const secName = record.item.section || '';
    if (!sectionMap.has(secName)) {
      const bucket = [];
      sectionMap.set(secName, bucket);
      sections.push({ name: secName, records: bucket });
    }
    sectionMap.get(secName).push(record);
  }

  for (const sec of sections) {
    const block = document.createElement('div');
    block.className = 'section-block';

    if (sec.name) {
      const heading = document.createElement(sectionHeadingTag);
      heading.className = 'section-heading';
      heading.textContent = sec.name;
      block.appendChild(heading);
    }

    const ul = document.createElement('ul');
    ul.className = 'item-grid';
    ul.setAttribute('role', 'list');
    for (const record of sec.records) {
      ul.appendChild(renderItemCard(record, tokens));
    }
    block.appendChild(ul);
    fragment.appendChild(block);
  }

  return fragment;
}

function renderGroupBody(group, recordsInGroup, subgroupHeadingTag, sectionHeadingTag, directSectionTag, tokens) {
  const fragment = document.createDocumentFragment();

  const directRecords = recordsInGroup.filter((rec) => !rec.item.subgroup);
  if (directRecords.length > 0) {
    fragment.appendChild(renderSectionedItems(directRecords, directSectionTag, tokens));
  }

  const bySubgroup = groupBy(
    recordsInGroup.filter((rec) => Boolean(rec.item.subgroup)),
    (rec) => rec.item.subgroup,
  );

  const orderedSubgroups = (group.subgroups || []).map((sg) => sg.name);
  for (const sgName of Object.keys(bySubgroup)) {
    if (!orderedSubgroups.includes(sgName)) {
      orderedSubgroups.push(sgName);
    }
  }

  for (const sgName of orderedSubgroups) {
    const sgRecords = bySubgroup[sgName];
    if (!sgRecords || sgRecords.length === 0) continue;

    const sgBlock = document.createElement('div');
    sgBlock.className = 'subgroup-block';

    const sgHeader = document.createElement('div');
    sgHeader.className = 'subgroup-header';

    const heading = document.createElement(subgroupHeadingTag);
    heading.textContent = sgName;
    sgHeader.appendChild(heading);

    const sgCount = document.createElement('span');
    sgCount.className = 'subgroup-count';
    sgCount.textContent = `${sgRecords.length}`;
    sgHeader.appendChild(sgCount);

    sgBlock.appendChild(sgHeader);
    sgBlock.appendChild(renderSectionedItems(sgRecords, sectionHeadingTag, tokens));
    fragment.appendChild(sgBlock);
  }

  return fragment;
}

function renderHomeDirectory() {
  const list = document.createElement('ul');
  list.className = 'directory-grid';
  list.setAttribute('role', 'list');

  for (const group of state.data.groups) {
    const li = document.createElement('li');
    li.className = 'directory-cell';

    const card = document.createElement('div');
    card.className = 'directory-card';

    const head = document.createElement('div');
    head.className = 'directory-card-head';

    const h2 = document.createElement('h2');
    h2.className = 'directory-card-title';
    const link = document.createElement('a');
    link.className = 'directory-card-link';
    link.href = `./${group.id}.html`;
    link.textContent = group.name;
    h2.appendChild(link);
    head.appendChild(h2);

    const countSpan = document.createElement('span');
    countSpan.className = 'directory-card-count';
    countSpan.textContent = `${group.itemCount}`;
    head.appendChild(countSpan);

    card.appendChild(head);

    if (Array.isArray(group.subgroups) && group.subgroups.length > 0) {
      const sgList = document.createElement('ul');
      sgList.className = 'directory-subgroups';
      sgList.setAttribute('role', 'list');

      for (const sg of group.subgroups) {
        const sgLi = document.createElement('li');
        const sgLink = document.createElement('a');
        sgLink.className = 'directory-subgroup-link';
        sgLink.href = `./${group.id}.html?subgroup=${encodeURIComponent(sg.name)}`;

        const sgName = document.createElement('span');
        sgName.textContent = sg.name;
        sgLink.appendChild(sgName);

        const sgCount = document.createElement('span');
        sgCount.className = 'directory-subgroup-count';
        sgCount.textContent = `(${sg.itemCount})`;
        sgLink.appendChild(sgCount);

        sgLi.appendChild(sgLink);
        sgList.appendChild(sgLi);
      }
      card.appendChild(sgList);
    }

    li.appendChild(card);
    list.appendChild(li);
  }

  dom.catalogRoot.replaceChildren(list);
}

function renderCatalog(matchingRecords, tokens) {
  if (matchingRecords.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const label = document.createElement('p');
    label.className = 'empty-state-label';
    label.textContent = '0 results';
    empty.appendChild(label);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'reset-btn';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', resetAllFilters);
    empty.appendChild(resetBtn);

    dom.catalogRoot.replaceChildren(empty);
    return;
  }

  // Dedicated menu page (single group scope): render subgroups as <h2> and sections as <h3>
  if (!state.isHome && !state.allPages) {
    const activeGroup = state.groupMap.get(state.page);
    if (activeGroup) {
      const body = renderGroupBody(activeGroup, matchingRecords, 'h2', 'h3', 'h2', tokens);
      dom.catalogRoot.replaceChildren(body);
      return;
    }
  }

  // Cross-site results (Home search/filter or menu page with "All pages" enabled)
  const byGroup = groupBy(matchingRecords, (rec) => rec.item.groupId);
  const groupSections = [];

  for (const group of state.data.groups) {
    const recordsInGroup = byGroup[group.id];
    if (!recordsInGroup || recordsInGroup.length === 0) continue;

    const sectionEl = document.createElement('section');
    sectionEl.className = 'group-section';
    sectionEl.id = `group-${group.id}`;

    const header = document.createElement('div');
    header.className = 'group-header';

    const h2 = document.createElement('h2');
    const h2Link = document.createElement('a');
    h2Link.className = 'group-header-link';
    h2Link.href = `./${group.id}.html`;
    h2Link.textContent = group.name;
    h2.appendChild(h2Link);
    header.appendChild(h2);

    const countSpan = document.createElement('span');
    countSpan.className = 'group-count';
    countSpan.textContent = `${recordsInGroup.length}`;
    header.appendChild(countSpan);

    sectionEl.appendChild(header);
    sectionEl.appendChild(renderGroupBody(group, recordsInGroup, 'h3', 'h4', 'h3', tokens));
    groupSections.push(sectionEl);
  }

  dom.catalogRoot.replaceChildren(...groupSections);
}

function updateResultCount(visibleCount, scopeTotal, immediate) {
  const unit = visibleCount === 1 ? 'result' : 'results';
  const text = visibleCount === scopeTotal
    ? `${scopeTotal} ${unit}`
    : `${visibleCount} / ${scopeTotal} ${unit}`;

  if (dom.mobileFilterSummary) {
    dom.mobileFilterSummary.textContent = text;
  }

  window.clearTimeout(liveStatusTimer);
  if (immediate) {
    dom.resultCount.textContent = text;
    return;
  }
  liveStatusTimer = window.setTimeout(() => {
    dom.resultCount.textContent = text;
  }, 220);
}

function updateView({ debounceStatus = false } = {}) {
  if (!state.data) return;

  const scopedRecords = getScopedItems();
  syncTypeOptions(scopedRecords);

  const tokens = tokenizeQuery(state.query);
  const queryTypeRecords = scopedRecords.filter(
    (rec) => matchesType(rec, state.type) && matchesTokens(rec, tokens),
  );

  renderSidebarFilters(scopedRecords, queryTypeRecords);

  const visibleRecords = queryTypeRecords.filter(
    (rec) => matchesGroup(rec, state.groupId)
      && matchesSubgroup(rec, state.subgroup)
      && matchesSection(rec, state.section),
  );

  dom.clearSearchBtn.hidden = state.query.length === 0;
  if (dom.allPagesCheckbox) {
    dom.allPagesCheckbox.checked = state.allPages;
  }

  const hasActiveFilter = Boolean(
    state.query.trim()
    || (!state.isHome && state.allPages)
    || ((state.isHome || state.allPages) && state.groupId !== 'all')
    || state.subgroup !== 'all'
    || state.section !== 'all'
    || state.type !== 'all',
  );
  dom.resetBtn.hidden = !hasActiveFilter;

  if (state.isHome && !hasActiveFilter) {
    renderHomeDirectory();
  } else {
    renderCatalog(visibleRecords, tokens);
  }

  updateResultCount(visibleRecords.length, scopedRecords.length, !debounceStatus);
  syncUrlFromState();
}

function resetAllFilters() {
  state.query = '';
  state.type = 'all';
  state.subgroup = 'all';
  state.section = 'all';
  if (state.isHome) {
    state.allPages = true;
    state.groupId = 'all';
  } else {
    state.allPages = false;
    state.groupId = state.page;
  }
  dom.searchInput.value = '';
  if (dom.typeSelect) {
    dom.typeSelect.value = 'all';
  }
  if (dom.allPagesCheckbox) {
    dom.allPagesCheckbox.checked = state.allPages;
  }
  updateView();
  dom.searchInput.focus();
}

function bindEvents() {
  if (dom.navToggleBtn && dom.siteNav) {
    dom.navToggleBtn.addEventListener('click', () => {
      const next = dom.siteNav.dataset.navOpen !== 'true';
      setMobileNavOpen(next);
    });

    dom.siteNav.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && dom.siteNav.dataset.navOpen === 'true') {
        setMobileNavOpen(false);
        dom.navToggleBtn.focus();
      }
    });
  }

  if (dom.filtersToggleBtn && dom.filterSidebar) {
    dom.filtersToggleBtn.addEventListener('click', () => {
      const next = dom.filterSidebar.dataset.filtersOpen !== 'true';
      setMobileFiltersOpen(next);
    });
  }

  dom.filterForm.addEventListener('submit', (event) => {
    event.preventDefault();
    window.clearTimeout(searchRenderTimer);
    state.query = dom.searchInput.value;
    updateView();
  });

  dom.searchInput.addEventListener('input', () => {
    state.query = dom.searchInput.value;
    dom.clearSearchBtn.hidden = state.query.length === 0;
    window.clearTimeout(searchRenderTimer);
    searchRenderTimer = window.setTimeout(() => {
      updateView({ debounceStatus: true });
    }, 80);
  });

  dom.searchInput.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && dom.searchInput.value) {
      event.preventDefault();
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

  if (dom.allPagesCheckbox) {
    dom.allPagesCheckbox.addEventListener('change', () => {
      state.allPages = dom.allPagesCheckbox.checked;
      if (state.allPages) {
        state.groupId = 'all';
      } else {
        state.groupId = state.page;
      }
      state.subgroup = 'all';
      state.section = 'all';
      updateView();
    });
  }

  dom.typeSelect.addEventListener('change', () => {
    const val = dom.typeSelect.value;
    state.type = Object.hasOwn(TYPE_LABELS, val) ? val : 'all';
    updateView();
  });

  dom.resetBtn.addEventListener('click', resetAllFilters);

  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== '/') return;
    const active = document.activeElement;
    if (
      active
      && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT' || active.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
    setMobileFiltersOpen(true);
    dom.searchInput.focus();
  });
}

async function fetchDataset() {
  const fetchOptions = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
    ? { signal: AbortSignal.timeout(15_000) }
    : {};

  try {
    const response = await fetch(DATA_URL, fetchOptions);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } catch (err) {
    throw new Error(`Failed to load ${DATA_URL}`, { cause: err });
  }
}

async function init() {
  bindEvents();
  try {
    const data = await fetchDataset();
    state.data = data;
    state.groupMap = new Map((data.groups || []).map((g) => [g.id, g]));
    state.indexedItems = (data.items || []).map(buildSearchRecord);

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
