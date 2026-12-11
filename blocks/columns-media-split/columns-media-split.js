import { createOptimizedPicture } from '../../scripts/aem.js';

function isImageCell(cell) {
  if (!cell.querySelector('picture')) return false;
  return ![...cell.children].some((el) => !el.querySelector('picture') && el.textContent.trim());
}

/**
 * Media split: one row, two cells (image + text). Visual order follows authored
 * cell order: image first renders image-left, image second renders image-right.
 * @param {Element} block
 */
export default function decorate(block) {
  [...block.children].forEach((row) => {
    row.classList.add('columns-media-split-row');
    const cells = [...row.children];
    cells.forEach((cell) => {
      if (isImageCell(cell)) cell.classList.add('columns-media-split-image');
      else cell.classList.add('columns-media-split-text');
    });
    const imageIndex = cells.findIndex((cell) => cell.classList.contains('columns-media-split-image'));
    if (imageIndex > 0) row.classList.add('columns-media-split-image-right');
  });

  // a paragraph holding only a link is the band's CTA: render it as the solid brand button
  block.querySelectorAll('.columns-media-split-text p').forEach((p) => {
    const links = p.querySelectorAll('a');
    if (links.length !== 1 || p.textContent.trim() !== links[0].textContent.trim()) return;
    const a = links[0];
    if (a.querySelector('picture, img')) return;
    p.classList.add('button-wrapper');
    a.classList.add('button');
    if (!a.classList.contains('secondary')) a.classList.add('primary');
  });

  block.querySelectorAll('picture > img').forEach((img) => {
    const url = new URL(img.src, window.location.href);
    if (url.origin !== window.location.origin || /\.svg$/i.test(url.pathname)) return;
    img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ media: '(min-width: 900px)', width: '1200' }, { width: '750' }]));
  });
}
