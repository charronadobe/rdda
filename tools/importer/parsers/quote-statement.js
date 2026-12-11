/* eslint-disable */
/* global WebImporter */

/**
 * Parser for quote-statement (www.mercy.com "The Mercy Health Difference").
 * Source: .homepage-banner.banner--content .container > div.italic
 * Block structure: one row, one cell = quotation paragraph(s) followed by
 * link-only CTA paragraph(s). The sibling a.btn CTA is moved into the block;
 * the h3 heading stays default content.
 */
export default function parse(element, { document }) {
  const content = [];

  const paragraphs = element.querySelectorAll('p');
  if (paragraphs.length) {
    paragraphs.forEach((p) => {
      if (!p.textContent.trim()) return;
      const np = document.createElement('p');
      np.innerHTML = p.innerHTML.trim();
      content.push(np);
    });
  } else if (element.textContent.trim()) {
    const p = document.createElement('p');
    p.textContent = element.textContent.replace(/\s+/g, ' ').trim();
    content.push(p);
  }

  // CTA links that follow the quote inside the same container
  const container = element.parentElement;
  const ctas = container
    ? [...container.children].filter((el) => el !== element && el.matches('a.btn[href]'))
    : [];
  ctas.forEach((a) => {
    if (!a.textContent.trim()) return;
    const p = document.createElement('p');
    const link = document.createElement('a');
    link.href = a.getAttribute('href');
    link.textContent = a.textContent.trim();
    p.append(link);
    content.push(p);
    a.remove();
  });

  const cells = [[content]];
  const block = WebImporter.Blocks.createBlock(document, { name: 'quote-statement', cells });
  element.replaceWith(block);
}
