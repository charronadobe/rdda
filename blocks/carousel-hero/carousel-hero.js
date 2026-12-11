import { createOptimizedPicture } from '../../scripts/aem.js';

let carouselId = 0;

function optimizeImages(root, eagerFirst) {
  root.querySelectorAll('picture > img').forEach((img, index) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    const eager = eagerFirst && index === 0;
    img.closest('picture').replaceWith(createOptimizedPicture(
      img.src,
      img.alt,
      eager,
      [{ media: '(min-width: 900px)', width: '2000' }, { width: '900' }],
    ));
  });
}

function updateActiveSlide(block, slideIndex) {
  const slides = block.querySelectorAll('.carousel-hero-slide');
  const count = slides.length;
  if (!count) return;
  const index = ((slideIndex % count) + count) % count;
  block.dataset.activeSlide = index;

  slides.forEach((slide, i) => {
    const active = i === index;
    slide.setAttribute('aria-hidden', String(!active));
    slide.querySelectorAll('a, button, input, select, textarea').forEach((el) => {
      if (active) el.removeAttribute('tabindex');
      else el.setAttribute('tabindex', '-1');
    });
  });

  block.querySelectorAll('.carousel-hero-indicator button').forEach((button, i) => {
    if (i === index) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  });
}

function showSlide(block, slideIndex) {
  const slides = block.querySelectorAll('.carousel-hero-slide');
  const count = slides.length;
  if (!count) return;
  const index = ((slideIndex % count) + count) % count;
  const container = block.querySelector('.carousel-hero-slides');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  container.scrollTo({ top: 0, left: slides[index].offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
  updateActiveSlide(block, index);
}

/**
 * Source (flickity autoPlay: 10000, wrapAround) advances every 10s.
 * Paused while hovered/focused or the tab is hidden, stopped after the first
 * user interaction, and never started with prefers-reduced-motion: reduce.
 */
function setupAutoplay(block, current) {
  const AUTOPLAY_MS = 10000;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let timer;
  let stopped = false;
  let hovered = false;
  let focused = false;
  const clear = () => { window.clearInterval(timer); timer = undefined; };
  const start = () => {
    clear();
    if (stopped || hovered || focused || document.hidden) return;
    timer = window.setInterval(() => showSlide(block, current() + 1), AUTOPLAY_MS);
  };
  block.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = true; clear(); } });
  block.addEventListener('pointerleave', () => { hovered = false; start(); });
  block.addEventListener('focusin', () => { focused = true; clear(); });
  block.addEventListener('focusout', (e) => {
    if (!block.contains(e.relatedTarget)) { focused = false; start(); }
  });
  document.addEventListener('visibilitychange', start);
  start();
  return () => { stopped = true; clear(); };
}

function bindEvents(block) {
  const current = () => parseInt(block.dataset.activeSlide || '0', 10);
  const stopAutoplay = setupAutoplay(block, current);
  const go = (index) => { stopAutoplay(); showSlide(block, index); };
  block.querySelector('.carousel-hero-prev')?.addEventListener('click', () => go(current() - 1));
  block.querySelector('.carousel-hero-next')?.addEventListener('click', () => go(current() + 1));
  block.querySelectorAll('.carousel-hero-indicator button').forEach((button) => {
    button.addEventListener('click', () => go(parseInt(button.dataset.targetSlide, 10)));
  });
  block.querySelector('.carousel-hero-slides')?.addEventListener('touchstart', stopAutoplay, { passive: true });

  const slides = block.querySelectorAll('.carousel-hero-slide');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        updateActiveSlide(block, parseInt(entry.target.dataset.slideIndex, 10));
      }
    });
  }, { root: block.querySelector('.carousel-hero-slides'), threshold: 0.6 });
  slides.forEach((slide) => observer.observe(slide));
}

/**
 * Hero carousel: one row per slide, cells = [image, text (eyebrow, heading, CTA)].
 * @param {Element} block
 */
export default function decorate(block) {
  carouselId += 1;
  const rows = [...block.children];
  const isSingle = rows.length < 2;
  block.id = `carousel-hero-${carouselId}`;
  block.setAttribute('role', 'region');
  block.setAttribute('aria-roledescription', 'carousel');
  block.setAttribute('aria-label', 'Featured content');

  const slidesWrapper = document.createElement('ul');
  slidesWrapper.className = 'carousel-hero-slides';

  rows.forEach((row, index) => {
    const slide = document.createElement('li');
    slide.className = 'carousel-hero-slide';
    slide.dataset.slideIndex = index;
    slide.id = `carousel-hero-${carouselId}-slide-${index}`;
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `${index + 1} of ${rows.length}`);

    [...row.children].forEach((cell) => {
      const hasPicture = cell.querySelector('picture');
      const hasText = [...cell.children].some((el) => !el.querySelector('picture') && el.textContent.trim());
      if (hasPicture && !hasText) {
        cell.className = 'carousel-hero-slide-image';
      } else if (cell.textContent.trim() || cell.children.length) {
        cell.className = 'carousel-hero-slide-content';
        // first short paragraph before the heading acts as an eyebrow
        const first = cell.firstElementChild;
        if (first && first.tagName === 'P' && !first.querySelector('a, picture')
          && first.nextElementSibling && /^H[1-6]$/.test(first.nextElementSibling.tagName)) {
          first.classList.add('carousel-hero-eyebrow');
        }
      } else {
        cell.remove();
        return;
      }
      slide.append(cell);
    });

    const heading = slide.querySelector('h1, h2, h3, h4, h5, h6');
    if (heading) {
      slide.setAttribute('aria-labelledby', heading.id || `${slide.id}-title`);
      if (!heading.id) heading.id = `${slide.id}-title`;
      slide.removeAttribute('aria-label');
    }

    slidesWrapper.append(slide);
    row.remove();
  });

  optimizeImages(slidesWrapper, true);

  const container = document.createElement('div');
  container.className = 'carousel-hero-slides-container';
  container.append(slidesWrapper);
  block.textContent = '';
  block.append(container);

  if (!isSingle) {
    const nav = document.createElement('div');
    nav.className = 'carousel-hero-navigation-buttons';
    nav.innerHTML = `
      <button type="button" class="carousel-hero-prev" aria-label="Previous slide"></button>
      <button type="button" class="carousel-hero-next" aria-label="Next slide"></button>`;
    container.append(nav);

    const indicators = document.createElement('ol');
    indicators.className = 'carousel-hero-indicators';
    indicators.setAttribute('aria-label', 'Carousel slide controls');
    rows.forEach((_, index) => {
      const li = document.createElement('li');
      li.className = 'carousel-hero-indicator';
      li.innerHTML = `<button type="button" data-target-slide="${index}" aria-label="Show slide ${index + 1} of ${rows.length}"></button>`;
      indicators.append(li);
    });
    block.append(indicators);

    updateActiveSlide(block, 0);
    bindEvents(block);
  } else {
    block.classList.add('carousel-hero-single');
  }
}
