/* eslint-disable */
/* global WebImporter */

/**
 * Parser for search-doctor (www.mercy.com homepage "Find a doctor" search).
 * Source: .homepage-search form.homepage-search__form
 * Block structure (key/value rows supported by the block):
 *   action | link to the doctor finder
 *   placeholder | input placeholder text
 *   param | query parameter name
 * The band heading (h2.homepage-search__heading) stays default content.
 */
const ORIGIN = 'https://www.mercy.com';
const DEFAULT_ACTION = '/find-a-doctor';
const DEFAULT_PLACEHOLDER = 'Enter a doctor, specialty, or condition';

export default function parse(element, { document }) {
  const cells = [];

  const actionAttr = element.getAttribute('action') || DEFAULT_ACTION;
  let action;
  try {
    action = new URL(actionAttr, ORIGIN).href;
  } catch (e) {
    action = `${ORIGIN}${DEFAULT_ACTION}`;
  }

  const input = element.querySelector('input.homepage-search__input, input[type="text"], input[type="search"]');
  const placeholder = (input && (input.getAttribute('placeholder') || input.getAttribute('aria-label')))
    || DEFAULT_PLACEHOLDER;
  const param = input && input.getAttribute('name');

  const link = document.createElement('a');
  link.href = action;
  link.textContent = action;
  cells.push(['action', link]);
  cells.push(['placeholder', placeholder.trim()]);
  if (param) cells.push(['param', param]);

  const block = WebImporter.Blocks.createBlock(document, { name: 'search-doctor', cells });
  element.replaceWith(block);
}
