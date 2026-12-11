/* eslint-disable */
/* global WebImporter */

/**
 * Cleanup transformer for www.mercy.com.
 *
 * beforeTransform: removes non-authorable chrome (header, footer, modals,
 * cookie banner, chat widget, skip link, SVG sprite, carousel controls).
 * Inline <style> tags inside <main> are intentionally KEPT here: the news
 * cards and image/text band parsers resolve background-image URLs from
 * `.lazy-background__media_X.visible { background-image: url(...) }` rules.
 *
 * afterTransform: removes leftover <style>, <link>, <iframe>, scripts and
 * tracking attributes once parsers have run.
 */
export default function transform(hookName, element, payload) {
  if (hookName === 'beforeTransform') {
    // Scripts and noscript are never authorable and never needed by parsers.
    WebImporter.DOMUtils.remove(element, ['script', 'noscript']);

    // Inline SVG sprite injected as a data: image at the top of body
    // (direct child of body, outside main). Icon images inside main are
    // left to the parsers.
    // The importer may already have swapped the data: URL for a blob: URL, so
    // remove every direct <img> child of body (none of them is page content).
    element.querySelectorAll(':scope > img').forEach((img) => img.remove());
    const doc = element.ownerDocument || document;
    if (doc.body) {
      doc.body.querySelectorAll(':scope > img').forEach((img) => img.remove());
    }

    WebImporter.DOMUtils.remove(element, [
      // Skip link and global header (includes alert banner and nav)
      'a.skip-link',
      '#global-header',
      'header.global-header',
      'div.global-header__container',
      // Footer
      '#footer',
      'footer.global-footer',
      // Location modal and its backdrop
      '#location-request-modal',
      '#location-selection-modal',
      '.backdrop[aria-controls="location-selection-modal"]',
      // Slide-out profile and site search modals (body-level chrome)
      '#profile-modal',
      '.profile-modal',
      '#search-modal',
      '.search-modal',
      // Cookie consent banner
      '#cc-main',
      // Chat widget (Hyro virtual assistant)
      '#hyro-frame',
      // Carousel controls (hero flickity + news carousel arrows)
      'ol.flickity-page-dots',
      'button.flickity-prev-next-button',
      '.carousel__previous',
      '.carousel__next',
    ]);
  }

  if (hookName === 'afterTransform') {
    // Leftover inline styles / external resources no longer needed.
    WebImporter.DOMUtils.remove(element, [
      'style',
      'link',
      'iframe',
      'script',
      'noscript',
    ]);

    // Strip tracking / runtime attributes.
    element.querySelectorAll('[data-js-alert-content], [data-nosnippet]').forEach((el) => {
      el.removeAttribute('data-js-alert-content');
      el.removeAttribute('data-nosnippet');
    });
    element.querySelectorAll('*').forEach((el) => {
      ['onclick', 'data-track', 'data-tracking', 'data-gtm', 'data-analytics'].forEach((attr) => {
        if (el.hasAttribute(attr)) el.removeAttribute(attr);
      });
    });
  }
}
