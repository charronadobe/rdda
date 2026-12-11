// desktop header layout starts at this width (mobile-first below it)
const isDesktop = window.matchMedia('(width >= 1200px)');

const SEARCH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.8 15.8 22 22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * Parses a fragment and resolves its relative media URLs against the fragment's own URL, so
 * images keep working on pages in subfolders (Edge Delivery serves them as `./media_…`).
 * @param {string} html fragment markup
 * @param {string} baseUrl URL the fragment was fetched from
 * @returns {HTMLElement} wrapper holding the fragment's sections
 */
function parseFragment(html, baseUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const resolve = (url) => new URL(url, baseUrl).href;
  doc.querySelectorAll('img[src], source[srcset], img[srcset]').forEach((media) => {
    if (media.hasAttribute('src')) media.setAttribute('src', resolve(media.getAttribute('src')));
    if (media.hasAttribute('srcset')) {
      const srcset = media.getAttribute('srcset').split(',').map((part) => {
        const [url, ...descriptor] = part.trim().split(/\s+/);
        return [resolve(url), ...descriptor].join(' ');
      });
      media.setAttribute('srcset', srcset.join(', '));
    }
  });
  const wrapper = document.createElement('div');
  wrapper.append(...doc.body.childNodes);
  return wrapper;
}

/**
 * Fetches the nav fragment: /content first (local preview), then the site root (DA/EDS).
 * @returns {Promise<HTMLElement|null>} wrapper holding the fragment's sections
 */
async function fetchNav() {
  let resp = await fetch('/content/nav.plain.html');
  if (!resp.ok) resp = await fetch('/nav.plain.html');
  if (!resp.ok) return null;
  return parseFragment(await resp.text(), resp.url);
}

/**
 * Sorts the fragment's sections into header roles by their content shape.
 * @param {HTMLElement[]} sections top-level section divs
 */
function classifySections(sections) {
  const roles = {};
  const navIndex = sections.findIndex((s) => s.querySelector('li > ul'));
  sections.forEach((section, i) => {
    if (i === navIndex) roles.nav = section;
    else if (section.querySelector('img') && !roles.brand) roles.brand = section;
    else if (section.querySelector('h2') && !roles.alert) roles.alert = section;
    else if (section.querySelector('h3') && !roles.location) roles.location = section;
    else if (i < navIndex && section.querySelector('ul') && !roles.utility) roles.utility = section;
    else if (i > navIndex && !section.querySelector('ul') && !roles.tools) roles.tools = section;
    else if (i > navIndex && section.querySelector('ul') && !roles.search) roles.search = section;
  });
  return roles;
}

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

let openOverlay = null;

function closeOverlay() {
  if (!openOverlay) return;
  const { panel, trigger } = openOverlay;
  panel.hidden = true;
  panel.classList.remove('is-open');
  trigger.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('nav-overlay-open');
  openOverlay = null;
  trigger.focus();
}

function openPanel(panel, trigger, focusTarget) {
  if (openOverlay) closeOverlay();
  panel.hidden = false;
  // next frame so the slide/fade transition runs
  requestAnimationFrame(() => panel.classList.add('is-open'));
  trigger.setAttribute('aria-expanded', 'true');
  document.body.classList.add('nav-overlay-open');
  openOverlay = { panel, trigger };
  if (focusTarget) setTimeout(() => focusTarget.focus(), 50);
}

/**
 * Builds the dismissible alert banner (collapsed bar + expandable details).
 */
function buildAlert(section) {
  const heading = section.querySelector('h2');
  const link = section.querySelector('a');
  const description = [...section.querySelectorAll('p')].find((p) => !p.querySelector('a'));
  const alert = el('div', 'nav-alert');

  const bar = el('div', 'nav-alert-bar');
  const title = el('span', 'nav-alert-title', heading.innerHTML);
  const toggle = el('button', 'nav-alert-toggle nav-alert-banner-toggle', `<span>${link ? link.textContent : ''}</span>`);
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  bar.append(title, toggle);

  const details = el('div', 'nav-alert-details');
  details.id = 'nav-alert-details';
  details.hidden = true;
  toggle.setAttribute('aria-controls', details.id);
  const body = el('div', 'nav-alert-body');
  const hideTop = el('button', 'nav-alert-hide nav-alert-hide-top', 'Hide');
  hideTop.type = 'button';
  const detailTitle = el('p', 'nav-alert-heading', heading.innerHTML);
  body.append(hideTop, detailTitle);
  if (description) body.append(el('p', 'nav-alert-description', description.innerHTML));
  if (link) {
    const cta = link.cloneNode(true);
    cta.className = 'nav-alert-link';
    body.append(cta);
  }
  const bottom = el('div', 'nav-alert-bottom');
  const hide = el('button', 'nav-alert-hide', 'Hide');
  hide.type = 'button';
  bottom.append(hide);
  details.append(body, bottom);

  const setOpen = (open) => {
    alert.classList.toggle('is-open', open);
    bar.hidden = open;
    details.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) hide.focus();
    else toggle.focus();
  };
  toggle.addEventListener('click', () => setOpen(true));
  hide.addEventListener('click', () => setOpen(false));
  hideTop.addEventListener('click', () => setOpen(false));

  alert.append(bar, details);
  return alert;
}

/**
 * Builds the location slide-out panel from the location section copy.
 */
function buildLocation(section) {
  const label = section.querySelector('h3').textContent.trim();
  const [whyHeading, inputHeading] = section.querySelectorAll('h4');
  const paras = [...section.querySelectorAll('p')];
  const intro = paras[0];
  const whyText = whyHeading?.nextElementSibling;
  const placeholder = inputHeading?.nextElementSibling;
  const geoLabel = paras[paras.length - 1];

  const trigger = el('button', 'nav-location-btn', `<span>${label}</span>`);
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'nav-location-panel');
  const stored = localStorage.getItem('nav-location');
  if (stored) trigger.querySelector('span').textContent = stored;

  const panel = el('div', 'nav-location-panel');
  panel.id = 'nav-location-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', label);
  const backdrop = el('div', 'nav-panel-backdrop');
  const sheet = el('div', 'nav-location-sheet');
  const close = el('button', 'nav-panel-close', '<span aria-hidden="true">✕</span>');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  const content = el('div', 'nav-location-content');
  if (intro) content.append(el('p', 'nav-location-intro', intro.innerHTML));

  if (whyHeading) {
    const why = el('div', 'nav-location-why');
    const whyBtn = el('button', 'nav-location-why-toggle', whyHeading.innerHTML);
    whyBtn.type = 'button';
    whyBtn.setAttribute('aria-expanded', 'false');
    const tip = el('p', 'nav-location-why-text', whyText ? whyText.innerHTML : '');
    tip.hidden = true;
    whyBtn.addEventListener('click', () => {
      const open = whyBtn.getAttribute('aria-expanded') !== 'true';
      whyBtn.setAttribute('aria-expanded', String(open));
      tip.hidden = !open;
    });
    why.append(whyBtn, tip);
    content.append(why);
  }

  const form = el('form', 'nav-location-form');
  const inputId = 'nav-location-input';
  const fieldLabel = el('label', 'nav-location-label', inputHeading ? inputHeading.innerHTML : label);
  fieldLabel.setAttribute('for', inputId);
  const input = el('input', 'nav-location-input');
  input.id = inputId;
  input.type = 'text';
  input.autocomplete = 'postal-code';
  input.placeholder = placeholder ? placeholder.textContent.trim() : '';
  if (stored) input.value = stored;
  const setLocation = (value) => {
    if (!value) return;
    localStorage.setItem('nav-location', value);
    trigger.querySelector('span').textContent = value;
    closeOverlay();
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    setLocation(input.value.trim());
  });
  form.append(fieldLabel, input);
  content.append(form);

  if (geoLabel && navigator.geolocation) {
    const geo = el('button', 'nav-location-geo', geoLabel.innerHTML);
    geo.type = 'button';
    geo.addEventListener('click', () => {
      navigator.geolocation.getCurrentPosition(
        () => setLocation(geoLabel.textContent.trim()),
        () => {},
      );
    });
    content.append(geo);
  }

  sheet.append(close, content);
  panel.append(backdrop, sheet);
  trigger.addEventListener('click', () => openPanel(panel, trigger, input));
  close.addEventListener('click', closeOverlay);
  backdrop.addEventListener('click', closeOverlay);
  return { trigger, panel };
}

/**
 * Builds the full-screen search overlay; the search link's href is the results page.
 */
function buildSearch(searchLink, section) {
  const action = searchLink.getAttribute('href');
  const trigger = el('button', 'nav-search-btn', `<span>${searchLink.textContent}</span>${SEARCH_ICON}`);
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', 'nav-search-panel');
  trigger.setAttribute('aria-label', `Open ${searchLink.textContent.toLowerCase()}`);

  const placeholder = section?.querySelector('p')?.textContent.trim() || '';
  const panel = el('div', 'nav-search-panel');
  panel.id = 'nav-search-panel';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', searchLink.textContent);
  const backdrop = el('div', 'nav-search-backdrop');
  const bar = el('div', 'nav-search-bar');

  const scopes = section ? [...section.querySelectorAll('li a')] : [];
  const select = el('select', 'nav-search-scope');
  select.setAttribute('aria-label', 'Search category');
  scopes.forEach((a) => {
    const option = document.createElement('option');
    option.value = new URL(a.href, window.location).searchParams.get('category') || '';
    option.textContent = a.textContent.trim();
    select.append(option);
  });

  const form = el('form', 'nav-search-form');
  form.setAttribute('role', 'search');
  const inputId = 'nav-search-input';
  const label = el('label', 'nav-sr-only', placeholder);
  label.setAttribute('for', inputId);
  const input = el('input', 'nav-search-input');
  input.id = inputId;
  input.type = 'search';
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  form.append(label, el('span', 'nav-search-icon', SEARCH_ICON), input);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const term = input.value.trim();
    if (!term) return;
    const url = new URL(action, window.location);
    url.searchParams.set('search', term);
    if (select.value) url.searchParams.set('category', select.value);
    window.location.href = url.toString();
  });

  const close = el('button', 'nav-search-close', '<span aria-hidden="true">✕</span>');
  close.type = 'button';
  close.setAttribute('aria-label', `Close ${searchLink.textContent.toLowerCase()}`);
  if (scopes.length) {
    const scopeWrap = el('div', 'nav-search-scope-wrap');
    scopeWrap.append(select);
    bar.append(scopeWrap);
  }
  bar.append(form, close);
  panel.append(backdrop, bar);
  trigger.addEventListener('click', () => openPanel(panel, trigger, input));
  close.addEventListener('click', closeOverlay);
  backdrop.addEventListener('click', closeOverlay);
  return { trigger, panel };
}

/**
 * Centres a dropdown under its trigger, kept 10px inside the nav row and the viewport,
 * with the pointer arrow aimed at the trigger.
 */
function positionPanel(li, panel) {
  panel.style.removeProperty('--panel-left');
  const item = li.getBoundingClientRect();
  const row = li.closest('.nav-main').getBoundingClientRect();
  const { width } = panel.getBoundingClientRect();
  const centre = item.left + item.width / 2;
  const minLeft = row.left + 10;
  const maxLeft = Math.min(row.right, document.documentElement.clientWidth) - 10 - width;
  const left = Math.max(minLeft, Math.min(centre - width / 2, maxLeft));
  panel.style.setProperty('--panel-left', `${Math.round(left - item.left)}px`);
  panel.style.setProperty('--arrow-left', `${Math.round(centre - left - 12)}px`);
}

function closeAllDrops(navSections, except) {
  navSections.querySelectorAll('.nav-drop[aria-expanded="true"]').forEach((drop) => {
    if (drop === except) return;
    drop.setAttribute('aria-expanded', 'false');
    drop.querySelector('.nav-expand')?.setAttribute('aria-expanded', 'false');
  });
  if (!except) navSections.closest('nav')?.classList.remove('is-subnav');
}

/**
 * Turns the nested nav list into hover dropdowns (desktop) / expandable list (mobile).
 */
function buildSections(section) {
  const navSections = el('div', 'nav-sections');
  const list = section.querySelector('ul');
  list.classList.add('nav-list');
  [...list.children].forEach((li) => {
    // Edge Delivery wraps a list item's text in <p> when the item also holds a sub-list
    li.querySelectorAll(':scope > p').forEach((p) => p.replaceWith(...p.childNodes));
    li.classList.add('nav-item');
    const sub = li.querySelector(':scope > ul');
    const link = li.querySelector(':scope > a');
    if (link) link.classList.add('nav-link', 'nav-trigger');
    if (!sub) return;
    li.classList.add('nav-drop');
    li.setAttribute('aria-expanded', 'false');
    sub.classList.add('nav-dropdown');
    // mobile sub-panel lists the parent page first (as on the source); hidden on desktop
    if (link) {
      const parentItem = el('li', 'nav-dropdown-parent');
      const parentLink = link.cloneNode(true);
      parentLink.className = '';
      parentItem.append(parentLink);
      sub.prepend(parentItem);
    }
    const panel = el('div', 'nav-dropdown-panel');
    panel.append(el('span', 'nav-dropdown-arrow'), sub);
    li.append(panel);

    const expand = el('button', 'nav-expand');
    expand.type = 'button';
    expand.setAttribute('aria-label', `${link ? link.textContent : ''} menu`);
    expand.setAttribute('aria-expanded', 'false');
    link?.after(expand);

    sub.style.setProperty('--rows', Math.ceil(sub.querySelectorAll(':scope > li:not(.nav-dropdown-parent)').length / 2));
    const setOpen = (open) => {
      if (open) closeAllDrops(navSections, li);
      li.setAttribute('aria-expanded', String(open));
      expand.setAttribute('aria-expanded', String(open));
      if (open && isDesktop.matches) positionPanel(li, panel);
      li.closest('nav')?.classList.toggle('is-subnav', open && !isDesktop.matches);
    };
    li.addEventListener('mouseenter', () => { if (isDesktop.matches) setOpen(true); });
    li.addEventListener('mouseleave', () => { if (isDesktop.matches) setOpen(false); });
    li.addEventListener('focusin', () => { if (isDesktop.matches) setOpen(true); });
    li.addEventListener('focusout', (e) => {
      if (isDesktop.matches && !li.contains(e.relatedTarget)) setOpen(false);
    });
    expand.addEventListener('click', () => setOpen(li.getAttribute('aria-expanded') !== 'true'));
    link?.addEventListener('click', (e) => {
      if (isDesktop.matches || li.getAttribute('aria-expanded') === 'true') return;
      e.preventDefault();
      setOpen(true);
    });
  });
  navSections.append(list);
  return navSections;
}

/**
 * loads and decorates the header
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const fragment = await fetchNav();
  if (!fragment) return;
  const roles = classifySections([...fragment.children]);
  block.textContent = '';

  const wrapper = el('div', 'nav-wrapper');
  if (roles.alert) wrapper.append(buildAlert(roles.alert));

  const nav = el('nav');
  nav.id = 'nav';
  nav.setAttribute('aria-label', 'Main');
  nav.setAttribute('aria-expanded', 'false');

  // utility row
  // drawer header (mobile menu): logo, back (from a sub-menu) and close
  const drawerHeader = el('div', 'nav-drawer-header');
  const backBtn = el('button', 'nav-back', '<span aria-hidden="true">❮</span>Back');
  backBtn.type = 'button';
  const closeBtn = el('button', 'nav-close', '<span aria-hidden="true">✕</span>');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close navigation');
  closeBtn.setAttribute('aria-controls', 'nav');

  const utility = el('div', 'nav-utility');
  if (roles.utility) {
    roles.utility.querySelectorAll('li > a').forEach((a) => {
      a.classList.add('nav-utility-link');
      utility.append(a);
    });
  }
  const overlays = [];
  if (roles.location) {
    const { trigger, panel } = buildLocation(roles.location);
    utility.append(trigger);
    overlays.push(panel);
  }

  // main row
  const main = el('div', 'nav-main');
  const brand = el('div', 'nav-brand');
  // brand section: first image link = header logo, second (optional) = mobile drawer mark
  const [brandLink, markLink] = roles.brand ? [...roles.brand.querySelectorAll('a')] : [];
  if (brandLink) {
    brandLink.classList.add('nav-brand-link');
    brandLink.setAttribute('aria-label', brandLink.querySelector('img')?.alt || 'Home');
    brand.append(brandLink);
  }

  const hamburger = el('div', 'nav-hamburger');
  const hamburgerBtn = el('button', '', '<span class="nav-hamburger-icon"></span>');
  hamburgerBtn.type = 'button';
  hamburgerBtn.setAttribute('aria-controls', 'nav');
  hamburgerBtn.setAttribute('aria-label', 'Open navigation');
  hamburger.append(hamburgerBtn);

  const sections = roles.nav ? buildSections(roles.nav) : el('div', 'nav-sections');
  main.append(hamburger, brand, sections);
  if (roles.tools) {
    const links = [...roles.tools.querySelectorAll('a')];
    const searchLink = links.find((a) => /search/i.test(a.getAttribute('href')));
    if (searchLink) {
      const { trigger, panel } = buildSearch(searchLink, roles.search);
      main.append(trigger);
      overlays.push(panel);
    }
    links.filter((a) => a !== searchLink).forEach((a) => {
      a.classList.add('nav-cta');
      main.append(a);
    });
  }

  const drawerBrand = markLink || brandLink?.cloneNode(true);
  if (drawerBrand) {
    drawerBrand.className = 'nav-drawer-brand';
    drawerHeader.append(drawerBrand);
  }
  drawerHeader.append(backBtn, closeBtn);
  nav.append(drawerHeader, utility, main);
  wrapper.append(nav, ...overlays);
  block.append(wrapper);

  const toggleMenu = (force) => {
    const open = force !== undefined ? force : nav.getAttribute('aria-expanded') !== 'true';
    nav.setAttribute('aria-expanded', String(open));
    hamburgerBtn.setAttribute('aria-expanded', String(open));
    hamburgerBtn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    document.body.style.overflowY = open && !isDesktop.matches ? 'hidden' : '';
    if (!open) closeAllDrops(sections);
    if (open) closeBtn.focus();
  };
  hamburgerBtn.setAttribute('aria-expanded', 'false');
  hamburgerBtn.addEventListener('click', () => toggleMenu());
  closeBtn.addEventListener('click', () => {
    toggleMenu(false);
    hamburgerBtn.focus();
  });
  backBtn.addEventListener('click', () => {
    const openDrop = sections.querySelector('.nav-drop[aria-expanded="true"]');
    closeAllDrops(sections);
    openDrop?.querySelector('.nav-link')?.focus();
  });

  // the location button opens its panel over the menu; keep the menu open underneath

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (openOverlay) closeOverlay();
    else if (nav.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false);
      hamburgerBtn.focus();
    } else closeAllDrops(sections);
  });

  // reset state when crossing the desktop breakpoint
  isDesktop.addEventListener('change', () => {
    toggleMenu(false);
    closeAllDrops(sections);
    sections.querySelectorAll('.nav-expand').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  });
}
