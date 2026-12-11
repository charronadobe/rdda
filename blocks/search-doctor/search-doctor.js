const DEFAULT_ACTION = '/find-a-doctor';
const DEFAULT_PARAM = 'q';
const DEFAULT_PLACEHOLDER = 'Search by specialty, name or condition';

/**
 * Reads authored config. Supported shapes:
 * - one cell with a link (form target) and optional paragraph text (placeholder)
 * - key/value rows: action | url, placeholder | text, param | name, label | text
 * @param {Element} block
 */
function readConfig(block) {
  const config = {
    action: DEFAULT_ACTION,
    param: DEFAULT_PARAM,
    placeholder: '',
    label: '',
  };

  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (cells.length >= 2) {
      const key = cells[0].textContent.trim().toLowerCase();
      const valueCell = cells[1];
      const link = valueCell.querySelector('a[href]');
      const value = link ? link.getAttribute('href') : valueCell.textContent.trim();
      if (!value) return;
      if (['action', 'url', 'target', 'link'].includes(key)) config.action = value;
      else if (['param', 'parameter', 'name'].includes(key)) config.param = value;
      else if (key === 'placeholder') config.placeholder = value;
      else if (key === 'label') config.label = value;
      return;
    }
    const cell = cells[0];
    if (!cell) return;
    const link = cell.querySelector('a[href]');
    if (link) config.action = link.getAttribute('href');
    const text = [...cell.querySelectorAll('p, div')]
      .filter((el) => !el.querySelector('a') && !el.children.length)
      .map((el) => el.textContent.trim())
      .find(Boolean)
      || (!link ? cell.textContent.trim() : '');
    if (text) config.placeholder = text;
  });

  if (!config.placeholder) config.placeholder = DEFAULT_PLACEHOLDER;
  if (!config.label) config.label = config.placeholder;
  return config;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const ARROW_PATH = 'M1.89 5a1 1 0 0 0 0 2h7.8l-2.53 2.54a1 1 0 0 0 1.41 1.41l4.24-4.24a1 1 0 0 0 0-1.42L8.57 1.05a1 1 0 0 0-1.41 1.41L9.7 5Z';

/**
 * Inline arrow glyph that follows the button text color (like the source svg.icon).
 * @returns {SVGElement}
 */
function createArrowIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'search-doctor-submit-icon');
  svg.setAttribute('viewBox', '0 0 14 12');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', ARROW_PATH);
  svg.append(path);
  return svg;
}

/**
 * Doctor search: a single input that submits to the doctor finder.
 * @param {Element} block
 */
export default function decorate(block) {
  const config = readConfig(block);

  const form = document.createElement('form');
  form.className = 'search-doctor-form';
  form.setAttribute('role', 'search');
  form.action = config.action;
  form.method = 'get';

  const icon = document.createElement('span');
  icon.className = 'search-doctor-icon';
  icon.setAttribute('aria-hidden', 'true');

  const input = document.createElement('input');
  input.type = 'search';
  input.name = config.param;
  input.className = 'search-doctor-input';
  input.placeholder = config.placeholder;
  input.setAttribute('aria-label', config.label);
  input.autocomplete = 'off';

  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'search-doctor-submit';
  button.setAttribute('aria-label', 'Search');
  button.append(createArrowIcon());

  form.append(icon, input, button);

  block.textContent = '';
  block.append(form);
}
