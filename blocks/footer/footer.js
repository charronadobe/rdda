// multi-column layout from this width; link columns become accordions below it
const isDesktop = window.matchMedia('(width >= 900px)');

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
 * Fetches the footer fragment: /content first (local preview), then the site root (DA/EDS).
 * @returns {Promise<HTMLElement|null>} wrapper holding the fragment's sections
 */
async function fetchFooter() {
  let resp = await fetch('/content/footer.plain.html');
  if (!resp.ok) resp = await fetch('/footer.plain.html');
  if (!resp.ok) return null;
  return parseFragment(await resp.text(), resp.url);
}

function el(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

/**
 * Sorts the fragment's sections into footer roles by their content shape.
 * @param {HTMLElement[]} sections top-level section divs
 */
function classifySections(sections) {
  const roles = { columns: null };
  sections.forEach((section) => {
    const headings = section.querySelectorAll('h2, h3, h4');
    if (headings.length > 1 && section.querySelector('ul')) roles.columns = section;
    else if (section.querySelector('ul a img')) roles.social = section;
    else if (headings.length === 1 && section.querySelector('img')) roles.location = section;
    else if (!roles.notice && !section.querySelector('ul')) roles.notice = section;
  });
  return roles;
}

/**
 * Location card: opens the header's location panel and shows the saved location.
 */
function buildLocation(section) {
  const frag = document.createDocumentFragment();
  const heading = section.querySelector('h2, h3, h4');
  const label = el('p', 'footer-location-label');
  label.textContent = heading.textContent.trim();
  frag.append(label);

  const [icon, arrow] = section.querySelectorAll('img');
  const texts = [...section.querySelectorAll('p')].filter((p) => !p.querySelector('img'));
  const button = el('button', 'footer-location-btn');
  button.type = 'button';
  const text = el('span', 'footer-location-text');
  const small = el('span', 'footer-location-small');
  small.textContent = texts[0]?.textContent.trim() || '';
  const value = el('span', 'footer-location-value');
  value.textContent = localStorage.getItem('nav-location') || texts[1]?.textContent.trim() || '';
  text.append(small, value);
  if (icon) button.append(icon);
  button.append(text);
  if (arrow) {
    arrow.classList.add('footer-location-arrow');
    button.append(arrow);
  }
  button.setAttribute('aria-label', `${label.textContent}: ${value.textContent}`);
  button.addEventListener('click', () => {
    document.querySelector('header .nav-location-btn')?.click();
  });
  frag.append(button);
  return frag;
}

/**
 * Link columns: heading + list; below the desktop width each heading toggles its list.
 */
function buildColumns(section) {
  const nav = el('nav', 'footer-links');
  nav.setAttribute('aria-label', 'Footer');
  section.querySelectorAll('h2, h3, h4').forEach((heading, i) => {
    const list = heading.nextElementSibling;
    if (!list || list.tagName !== 'UL') return;
    const column = el('div', 'footer-column');
    const title = el(heading.tagName.toLowerCase(), 'footer-column-heading');
    const toggle = el('button', 'footer-column-toggle');
    toggle.type = 'button';
    toggle.textContent = heading.textContent.trim();
    const listId = `footer-column-${i}`;
    list.id = listId;
    list.classList.add('footer-column-list');
    toggle.setAttribute('aria-controls', listId);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      if (isDesktop.matches) return;
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      // one column open at a time, as on the source
      nav.querySelectorAll('.footer-column').forEach((other) => {
        other.classList.remove('is-open');
        other.querySelector('.footer-column-toggle')?.setAttribute('aria-expanded', 'false');
      });
      column.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    title.append(toggle);
    column.append(title, list);
    nav.append(column);
  });

  // consent preferences link opens the site's consent manager when one is loaded
  nav.querySelectorAll('a[href="#consent-preferences"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const manager = window.freshpaintConsent;
      if (manager && typeof manager.showPreferences === 'function') {
        e.preventDefault();
        manager.showPreferences();
      }
    });
  });
  return nav;
}

/**
 * loads and decorates the footer
 * @param {Element} block The footer block element
 */
export default async function decorate(block) {
  const fragment = await fetchFooter();
  if (!fragment) return;
  const roles = classifySections([...fragment.children]);
  block.textContent = '';

  const wrapper = el('div', 'footer-wrapper-inner');
  if (roles.notice) {
    const notice = el('div', 'footer-notice');
    notice.append(...roles.notice.children);
    wrapper.append(notice);
  }

  const main = el('div', 'footer-main');
  const aside = el('div', 'footer-aside');
  if (roles.location) aside.append(buildLocation(roles.location));
  if (roles.social) {
    const social = el('div', 'footer-social-wrap');
    const list = roles.social.querySelector('ul');
    list.classList.add('footer-social');
    list.querySelectorAll('a').forEach((a) => {
      const img = a.querySelector('img');
      if (img?.alt) a.setAttribute('aria-label', img.alt);
    });
    social.append(list);
    roles.social.querySelectorAll('p').forEach((p) => {
      p.classList.add('footer-copyright');
      social.append(p);
    });
    aside.append(social);
  }
  main.append(aside);
  if (roles.columns) main.append(buildColumns(roles.columns));
  // small screens show social icons + copyright below the link accordions (as on the source)
  const socialWrap = aside.querySelector('.footer-social-wrap');
  if (socialWrap) {
    socialWrap.classList.add('footer-social-desktop');
    const mobileSocial = socialWrap.cloneNode(true);
    mobileSocial.classList.replace('footer-social-desktop', 'footer-social-mobile');
    main.append(mobileSocial);
  }
  wrapper.append(main);
  block.append(wrapper);

  // close any open accordions when crossing into the desktop layout
  isDesktop.addEventListener('change', () => {
    block.querySelectorAll('.footer-column').forEach((c) => c.classList.remove('is-open'));
    block.querySelectorAll('.footer-column-toggle').forEach((t) => t.setAttribute('aria-expanded', 'false'));
  });
}
