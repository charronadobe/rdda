import { createOptimizedPicture } from '../../scripts/aem.js';

const ARROW = '<svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 14 12"><path fill="currentcolor" fill-rule="evenodd" d="M1.89 5a1 1 0 0 0 0 2h7.8l-2.53 2.54a1 1 0 0 0 1.41 1.41l4.25-4.24a1 1 0 0 0 0-1.42L8.57 1.05a1 1 0 0 0-1.41 1.41L9.7 5z"/></svg>';

function isImageCell(cell) {
  if (!cell.querySelector('picture')) return false;
  return ![...cell.children].some((el) => !el.querySelector('picture') && el.textContent.trim());
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function pageCount(list) {
  if (!list.clientWidth) return 1;
  return Math.max(1, Math.ceil(list.scrollWidth / list.clientWidth - 0.01));
}

function updateControls(block) {
  const list = block.querySelector('.cards-news-scroll-list');
  const dots = block.querySelector('.cards-news-scroll-dots');
  const prev = block.querySelector('.cards-news-scroll-prev');
  const next = block.querySelector('.cards-news-scroll-next');
  if (!list) return;
  const max = list.scrollWidth - list.clientWidth;
  const pages = pageCount(list);
  if (dots && dots.children.length !== pages) {
    dots.replaceChildren(...Array.from({ length: pages }, () => document.createElement('span')));
  }
  let active = list.clientWidth ? Math.round(list.scrollLeft / list.clientWidth) : 0;
  if (list.scrollLeft >= max - 1) active = pages - 1;
  [...(dots?.children || [])].forEach((dot, i) => dot.classList.toggle('is-active', i === Math.min(active, pages - 1)));
  const atStart = list.scrollLeft <= 1;
  const atEnd = list.scrollLeft >= max - 1;
  // keep keyboard focus on a visible control when the focused arrow hides at either end
  const focused = document.activeElement;
  if (prev) prev.hidden = atStart;
  if (next) next.hidden = atEnd;
  if (atEnd && focused === next && prev && !atStart) prev.focus();
  if (atStart && focused === prev && next && !atEnd) next.focus();
  block.classList.toggle('cards-news-scroll-no-overflow', max <= 1);
}

function scrollByPage(block, direction) {
  const list = block.querySelector('.cards-news-scroll-list');
  if (!list) return;
  list.scrollBy({
    left: direction * list.clientWidth,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}

/**
 * Horizontally scrolling news/event cards.
 * One row per card; cells = [image, text (eyebrow/category, title, date, excerpt)].
 * Every third card (1st, 4th, 7th...) is rendered wide on desktop.
 * @param {Element} block
 */
export default function decorate(block) {
  const list = document.createElement('ul');
  list.className = 'cards-news-scroll-list';

  [...block.children].forEach((row, index) => {
    const li = document.createElement('li');
    li.className = 'cards-news-scroll-card';
    if (index % 3 === 0) li.classList.add('cards-news-scroll-card-wide');
    const eyebrows = [];
    [...row.children].forEach((cell) => {
      if (isImageCell(cell)) {
        cell.className = 'cards-news-scroll-card-image';
      } else if (cell.textContent.trim() || cell.children.length) {
        cell.className = 'cards-news-scroll-card-body';
        const heading = cell.querySelector('h1, h2, h3, h4, h5, h6');
        if (heading) {
          heading.classList.add('cards-news-scroll-card-title');
          // paragraphs before the title are eyebrow/category lines (shown above the photo)
          let prev = heading.previousElementSibling;
          while (prev) {
            prev.classList.add('cards-news-scroll-card-eyebrow');
            eyebrows.unshift(prev);
            prev = prev.previousElementSibling;
          }
          // first paragraph after the title is the date, the rest is the excerpt
          let after = heading.nextElementSibling;
          if (after && after.tagName === 'P') {
            after.classList.add('cards-news-scroll-card-date');
            after = after.nextElementSibling;
          }
          while (after) {
            after.classList.add('cards-news-scroll-card-excerpt');
            after = after.nextElementSibling;
          }
        }
      } else {
        cell.remove();
        return;
      }
      li.append(cell);
    });
    li.prepend(...eyebrows);
    list.append(li);
  });

  list.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }]));
  });

  const prev = document.createElement('button');
  prev.type = 'button';
  prev.className = 'cards-news-scroll-prev';
  prev.setAttribute('aria-label', 'Previous items');
  prev.innerHTML = ARROW;

  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'cards-news-scroll-next';
  next.setAttribute('aria-label', 'Next items');
  next.innerHTML = ARROW;

  const dots = document.createElement('div');
  dots.className = 'cards-news-scroll-dots';
  dots.setAttribute('aria-hidden', 'true');

  block.textContent = '';
  block.append(list, prev, next, dots);

  prev.addEventListener('click', () => scrollByPage(block, -1));
  next.addEventListener('click', () => scrollByPage(block, 1));
  list.addEventListener('scroll', () => updateControls(block), { passive: true });
  if (window.ResizeObserver) {
    new ResizeObserver(() => updateControls(block)).observe(list);
  }
  updateControls(block);
}
