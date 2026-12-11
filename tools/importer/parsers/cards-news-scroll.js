/* eslint-disable */
/* global WebImporter */

/**
 * Parser for cards-news-scroll (www.mercy.com "Recent News & Events").
 * Source: .bg-light-grey1.py4 .news-grid__wrapper > ... > div.news-grid__item
 * Block structure: one row per card, cells = [image, text].
 * Text cell: eyebrow/category paragraph, h3 title (linked), date paragraph,
 * excerpt paragraph.
 * Card photos are CSS backgrounds: the element's lazy-background__media_*
 * class is resolved against `.X.visible { background-image: url(...) }` rules
 * in the document's inline <style> tags.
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
  const cells = [];
  const items = element.querySelectorAll('.news-grid__item');

  items.forEach((item) => {
    const titleEl = item.querySelector('.h3, h3');
    const title = clean(titleEl && titleEl.textContent);
    const cardLink = item.querySelector('a.block[href]')
      || [...item.querySelectorAll('a[href]')].find((a) => !a.closest('.subheading'));
    const href = cardLink ? cardLink.getAttribute('href') : '';

    // image cell: desktop photo (skip the .-mobile sibling)
    const imageCell = [];
    const photo = item.querySelector('.news-grid__item-photo:not(.-mobile)')
      || item.querySelector('.news-grid__item-photo');
    const src = resolveLazyBackground(photo, document);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = title;
      imageCell.push(img);
    }

    // text cell
    const textCell = [];

    const eyebrow = item.querySelector('.subheading');
    if (eyebrow && eyebrow.textContent.trim()) {
      const p = document.createElement('p');
      eyebrow.childNodes.forEach((node) => {
        if (node.nodeType === 3) {
          const t = clean(node.textContent);
          if (t) p.append(document.createTextNode(`${t} `));
        } else if (node.nodeName === 'A' && node.textContent.trim()) {
          const a = document.createElement('a');
          a.href = node.getAttribute('href');
          a.textContent = clean(node.textContent);
          p.append(a);
        } else if (node.textContent && node.textContent.trim()) {
          p.append(document.createTextNode(`${clean(node.textContent)} `));
        }
      });
      textCell.push(p);
    }

    if (title) {
      const h3 = document.createElement('h3');
      if (href) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = title;
        h3.append(a);
      } else {
        h3.textContent = title;
      }
      textCell.push(h3);
    }

    const time = item.querySelector('time');
    if (time && time.textContent.trim()) {
      const p = document.createElement('p');
      p.textContent = clean(time.textContent);
      textCell.push(p);
    }

    // excerpt: the source <p> may contain the card overlay link plus tel: links
    const excerpt = item.querySelector('p');
    if (excerpt && excerpt.textContent.trim()) {
      const p = document.createElement('p');
      excerpt.childNodes.forEach((node) => {
        if (node.nodeName === 'A') {
          const nodeHref = node.getAttribute('href') || '';
          if (nodeHref && nodeHref !== href && !node.classList.contains('block')) {
            const a = document.createElement('a');
            a.href = nodeHref;
            a.textContent = clean(node.textContent);
            p.append(a);
          } else {
            p.append(document.createTextNode(node.textContent.replace(/\s+/g, ' ')));
          }
        } else {
          p.append(document.createTextNode((node.textContent || '').replace(/\s+/g, ' ')));
        }
      });
      p.innerHTML = p.innerHTML.trim();
      textCell.push(p);
    }

    if (imageCell.length || textCell.length) {
      cells.push([imageCell, textCell]);
    }
  });

  const block = WebImporter.Blocks.createBlock(document, { name: 'cards-news-scroll', cells });
  element.replaceWith(block);
}
