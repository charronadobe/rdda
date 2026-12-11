/* eslint-disable */
/* global WebImporter */

/**
 * Parser for carousel-hero (www.mercy.com homepage hero carousel).
 * Source: div.banner.banner--carousel > ... > div.slide.carousel-cell
 * Block structure: one row per slide, cells = [image, text (eyebrow, heading, CTA)].
 */
const ORIGIN = 'https://www.mercy.com';

function absolutize(url) {
  if (!url) return '';
  const clean = url.replace(/&amp;/g, '&').trim();
  try {
    return new URL(clean, ORIGIN).href;
  } catch (e) {
    return clean;
  }
}

function urlFromStyle(styleText, prop) {
  if (!styleText) return '';
  const re = new RegExp(`${prop}\\s*:\\s*url\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`, 'i');
  const m = styleText.match(re);
  return m ? m[1] : '';
}

function slideImageSrc(slide) {
  const img = slide.querySelector(':scope > img');
  if (img && img.getAttribute('src') && !img.getAttribute('src').startsWith('data:')) {
    return absolutize(img.getAttribute('src'));
  }
  const style = slide.getAttribute('style') || '';
  return absolutize(urlFromStyle(style, '--banner-bg') || urlFromStyle(style, 'background-image'));
}

export default function parse(element, { document }) {
  const cells = [];
  const slides = element.querySelectorAll('.slide.carousel-cell');

  slides.forEach((slide, index) => {
    // image cell
    const imageCell = [];
    const src = slideImageSrc(slide);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      const mobile = slide.querySelector('.carousel-cell__mobile-image[aria-label]');
      const headingEl = slide.querySelector('.banner__heading');
      img.alt = (mobile && mobile.getAttribute('aria-label'))
        || (headingEl && headingEl.textContent.trim()) || '';
      imageCell.push(img);
    }

    // text cell
    const textCell = [];
    const card = slide.querySelector('.hero-container') || slide;

    const eyebrow = card.querySelector('.subheading');
    if (eyebrow && eyebrow.textContent.trim()) {
      const p = document.createElement('p');
      p.textContent = eyebrow.textContent.trim();
      textCell.push(p);
    }

    const headingSrc = card.querySelector('.banner__heading');
    if (headingSrc && headingSrc.textContent.trim()) {
      // keep source h1 on the first slide; styled divs become h2
      const level = /^H[1-6]$/.test(headingSrc.tagName) ? headingSrc.tagName.toLowerCase() : 'h2';
      const tag = index > 0 && level === 'h1' ? 'h2' : level;
      const h = document.createElement(tag);
      h.textContent = headingSrc.textContent.trim();
      textCell.push(h);
    }

    card.querySelectorAll('a[href]').forEach((a) => {
      if (!a.textContent.trim()) return;
      const p = document.createElement('p');
      const link = document.createElement('a');
      link.href = a.getAttribute('href');
      link.textContent = a.textContent.trim();
      p.append(link);
      textCell.push(p);
    });

    if (imageCell.length || textCell.length) {
      cells.push([imageCell, textCell]);
    }
  });

  const block = WebImporter.Blocks.createBlock(document, { name: 'carousel-hero', cells });
  element.replaceWith(block);
}
