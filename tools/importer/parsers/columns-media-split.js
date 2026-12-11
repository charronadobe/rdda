/* eslint-disable */
/* global WebImporter */

/**
 * Parser for columns-media-split (www.mercy.com MyChart / Careers promo bands).
 * Source: main.page-content > div.flex-wrap
 *   image column: div.w-lg-50 > div.bg-cover.lazy-background__media_* (CSS background)
 *   text column:  div.flex-col-center > div.flex-basis-auto (div.h2, p, a.btn)
 * Block structure: one row, two cells in visual order (image first = image
 * left, image second = image right). The source pushes columns with
 * l-lg-50 / r-lg-50 to show image-right while the image is first in DOM.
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

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveLazyBackground(el, document) {
  if (!el) return '';
  const inline = (el.getAttribute('style') || '').match(/background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
  if (inline) return absolutize(inline[1]);
  const cls = [...el.classList].find((c) => c.startsWith('lazy-background__media_'));
  if (!cls) return '';
  const re = new RegExp(`\\.${escapeRegExp(cls)}(?:\\.visible)?\\s*\\{[^}]*?background-image\\s*:\\s*url\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`, 'i');
  const styles = document.querySelectorAll('style');
  for (let i = 0; i < styles.length; i += 1) {
    const m = (styles[i].textContent || '').match(re);
    if (m) return absolutize(m[1]);
  }
  return '';
}

const clean = (text) => (text || '').replace(/\s+/g, ' ').trim();

export default function parse(element, { document }) {
  const columns = [...element.children].filter((el) => el.tagName === 'DIV');
  const media = element.querySelector('.bg-cover, [class*="lazy-background__media_"]');
  const imageCol = columns.find((col) => media && col.contains(media)) || null;
  const textCol = columns.find((col) => col !== imageCol && col.textContent.trim()) || null;

  // image cell
  const imageCell = [];
  const src = resolveLazyBackground(media, document);
  if (src) {
    const img = document.createElement('img');
    img.src = src;
    const headingSrc = textCol && textCol.querySelector('.h2, h1, h2, h3');
    img.alt = clean(headingSrc && headingSrc.textContent);
    imageCell.push(img);
  } else if (imageCol) {
    const img = imageCol.querySelector('img');
    if (img) imageCell.push(img);
  }

  // text cell
  const textCell = [];
  if (textCol) {
    const inner = textCol.querySelector('.flex-basis-auto') || textCol;
    [...inner.children].forEach((child) => {
      const text = clean(child.textContent);
      if (!text) return;
      if (child.matches('h1, h2, h3, h4, h5, h6, .h1, .h2, .h3')) {
        const level = /^H[1-6]$/.test(child.tagName) ? child.tagName.toLowerCase() : 'h2';
        const h = document.createElement(level);
        h.textContent = text;
        textCell.push(h);
      } else if (child.tagName === 'A') {
        const p = document.createElement('p');
        const a = document.createElement('a');
        a.href = child.getAttribute('href');
        a.textContent = text;
        p.append(a);
        textCell.push(p);
      } else if (child.tagName === 'P') {
        const p = document.createElement('p');
        p.innerHTML = child.innerHTML.trim();
        textCell.push(p);
      } else {
        const p = document.createElement('p');
        p.textContent = text;
        textCell.push(p);
      }
    });
  }

  // visual order: l-lg-50 on the image column / r-lg-50 on the text column
  // swap the columns on desktop (image right); otherwise follow DOM order.
  let imageRight = false;
  if (imageCol && textCol) {
    if (imageCol.classList.contains('l-lg-50') || textCol.classList.contains('r-lg-50')) {
      imageRight = true;
    } else {
      imageRight = columns.indexOf(imageCol) > columns.indexOf(textCol);
    }
  }

  const cells = [imageRight ? [textCell, imageCell] : [imageCell, textCell]];
  const block = WebImporter.Blocks.createBlock(document, { name: 'columns-media-split', cells });
  element.replaceWith(block);
}
