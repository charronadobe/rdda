/* eslint-disable */
/* global WebImporter */

/**
 * Section transformer for www.mercy.com.
 *
 * beforeTransform: inserts <hr> section breaks before every non-first
 * section (walking in reverse while the original section elements still
 * exist). Styled sections get a temporary data-excat-section-id marker on
 * their <hr>. A styled first section gets a temporary marked <hr> that is
 * removed in afterTransform.
 *
 * afterTransform: inserts Section Metadata blocks for styled sections after
 * the marker <hr> (or after the surviving section element), then cleans up
 * the markers.
 */

function findSectionElement(root, section) {
  const selectors = Array.isArray(section.selector) ? section.selector : [section.selector];
  for (const sel of selectors) {
    if (!sel) continue;
    let el = null;
    try {
      el = root.querySelector(sel);
    } catch (e) {
      el = null;
    }
    if (el) return el;
  }
  return null;
}

export default function transform(hookName, element, payload) {
  const template = payload && payload.template;
  const sections = template && Array.isArray(template.sections) ? template.sections : [];
  if (sections.length < 2) return;
  const doc = element.ownerDocument || document;

  if (hookName === 'beforeTransform') {
    // Resolve all section elements first so positional selectors
    // (nth-of-type) are evaluated before any DOM mutation.
    const resolved = sections.map((section) => findSectionElement(element, section));

    for (let i = sections.length - 1; i >= 0; i -= 1) {
      const section = sections[i];
      const el = resolved[i];
      if (!el || !el.parentNode) continue;
      if (i === 0 && !section.style) continue;
      const hr = doc.createElement('hr');
      if (section.style) hr.setAttribute('data-excat-section-id', section.id);
      if (i === 0) hr.setAttribute('data-excat-first-section', 'true');
      el.parentNode.insertBefore(hr, el);
    }
  }

  if (hookName === 'afterTransform') {
    for (let i = sections.length - 1; i >= 0; i -= 1) {
      const section = sections[i];
      if (!section.style) continue;

      const marker = element.querySelector(`hr[data-excat-section-id="${section.id}"]`);
      let anchor = null;
      if (marker) {
        // Place metadata at the end of the section: just before the next <hr>
        // section break, or at the end of the marker's parent.
        let next = marker.nextElementSibling;
        while (next && next.tagName !== 'HR') {
          anchor = next;
          next = next.nextElementSibling;
        }
      } else {
        anchor = findSectionElement(element, section);
      }

      const meta = WebImporter.Blocks.createBlock(doc, {
        name: 'Section Metadata',
        cells: { style: section.style },
      });

      if (anchor && anchor.parentNode) {
        anchor.parentNode.insertBefore(meta, anchor.nextSibling);
      } else if (marker && marker.parentNode) {
        marker.parentNode.insertBefore(meta, marker.nextSibling);
      }

      if (marker) {
        if (marker.hasAttribute('data-excat-first-section')) {
          marker.remove();
        } else {
          marker.removeAttribute('data-excat-section-id');
        }
      }
    }

    // Safety: drop any leftover temporary first-section break.
    element.querySelectorAll('hr[data-excat-first-section]').forEach((hr) => hr.remove());
    element.querySelectorAll('hr[data-excat-section-id]').forEach((hr) => hr.removeAttribute('data-excat-section-id'));
  }
}
