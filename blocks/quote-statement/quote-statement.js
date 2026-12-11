/**
 * Statement quote: row 1 = quotation (may include CTA link paragraphs),
 * optional row 2 = attribution.
 * @param {Element} block
 */
export default function decorate(block) {
  const [quotation, attribution] = [...block.children].map((row) => row.firstElementChild);
  if (!quotation) return;

  const figure = document.createElement('figure');
  figure.className = 'quote-statement-figure';
  const blockquote = document.createElement('blockquote');
  blockquote.className = 'quote-statement-quotation';

  // split CTA paragraphs (a paragraph that is only a link) out of the quotation
  const actions = document.createElement('div');
  actions.className = 'quote-statement-actions';
  const isCta = (el) => {
    const links = el.querySelectorAll('a');
    return el.tagName === 'P' && links.length > 0
      && [...links].map((a) => a.textContent).join('').trim() === el.textContent.trim();
  };

  if (!quotation.children.length) {
    const p = document.createElement('p');
    p.textContent = quotation.textContent.trim();
    blockquote.append(p);
  } else {
    [...quotation.children].forEach((el) => {
      if (isCta(el)) actions.append(el);
      else blockquote.append(el);
    });
  }
  figure.append(blockquote);

  if (attribution && attribution.textContent.trim()) {
    const caption = document.createElement('figcaption');
    caption.className = 'quote-statement-attribution';
    while (attribution.firstChild) caption.append(attribution.firstChild);
    caption.querySelectorAll('em').forEach((em) => {
      const cite = document.createElement('cite');
      cite.innerHTML = em.innerHTML;
      em.replaceWith(cite);
    });
    figure.append(caption);
  }

  block.textContent = '';
  block.append(figure);
  if (actions.children.length) block.append(actions);
}
