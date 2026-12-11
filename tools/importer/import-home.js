/* eslint-disable */
/* global WebImporter */

import carouselHeroParser from './parsers/carousel-hero.js';
import searchDoctorParser from './parsers/search-doctor.js';
import quoteStatementParser from './parsers/quote-statement.js';
import cardsNewsScrollParser from './parsers/cards-news-scroll.js';
import columnsMediaSplitParser from './parsers/columns-media-split.js';
import cleanupTransformer from './transformers/mercy-cleanup.js';
import sectionsTransformer from './transformers/mercy-sections.js';

const PAGE_TEMPLATE = {
  "name": "home",
  "urls": [
    "https://www.mercy.com/"
  ],
  "representativeUrl": "https://www.mercy.com/",
  "description": "Mercy Health homepage: hero carousel, find-a-doctor search, mission statement, news and events cards, and image/text promo bands",
  "blocks": [
    {
      "name": "carousel-hero",
      "instances": [
        "main.page-content > div.banner.banner--carousel",
        ".banner.banner--carousel"
      ]
    },
    {
      "name": "search-doctor",
      "instances": [
        ".homepage-search form.homepage-search__form"
      ]
    },
    {
      "name": "quote-statement",
      "instances": [
        ".homepage-banner.banner--content .container > div.italic"
      ]
    },
    {
      "name": "cards-news-scroll",
      "instances": [
        ".bg-light-grey1.py4 .news-grid__wrapper"
      ]
    },
    {
      "name": "columns-media-split",
      "instances": [
        "main.page-content > div.flex-wrap"
      ]
    }
  ],
  "urlPattern": "/",
  "sections": [
    {
      "id": "rc2",
      "name": "Hero carousel",
      "selector": [
        "main.page-content > div.banner.banner--carousel",
        ".banner.banner--carousel"
      ],
      "style": null,
      "blocks": [
        "carousel-hero"
      ],
      "defaultContent": []
    },
    {
      "id": "rc3",
      "name": "Find a doctor search",
      "selector": [
        "main.page-content > div.homepage-search",
        ".homepage-search"
      ],
      "style": "blue",
      "blocks": [
        "search-doctor"
      ],
      "defaultContent": [
        ".homepage-search h2.homepage-search__heading"
      ]
    },
    {
      "id": "rc4",
      "name": "Mercy Health Difference",
      "selector": [
        "main.page-content > div.homepage-banner.banner--content",
        ".homepage-banner.banner--content"
      ],
      "style": "light-blue, centered",
      "blocks": [
        "quote-statement"
      ],
      "defaultContent": [
        ".homepage-banner.banner--content h3.homepage-banner__heading"
      ]
    },
    {
      "id": "rc5",
      "name": "Recent News & Events",
      "selector": [
        "main.page-content > div.bg-light-grey1.py4",
        ".bg-light-grey1.py4"
      ],
      "style": "light-grey",
      "blocks": [
        "cards-news-scroll"
      ],
      "defaultContent": [
        ".bg-light-grey1.py4 > div.container.mb5 > h2",
        ".bg-light-grey1.py4 > div.container.mb5 > div:not(.news-grid__wrapper)"
      ]
    },
    {
      "id": "rc6",
      "name": "MyChart promo",
      "selector": [
        "main.page-content > div.flex-wrap:nth-of-type(5)"
      ],
      "style": null,
      "blocks": [
        "columns-media-split"
      ],
      "defaultContent": []
    },
    {
      "id": "rc7",
      "name": "Careers promo",
      "selector": [
        "main.page-content > div.flex-wrap:nth-of-type(6)"
      ],
      "style": null,
      "blocks": [
        "columns-media-split"
      ],
      "defaultContent": []
    }
  ]
};

const parsers = {
  'carousel-hero': carouselHeroParser,
  'search-doctor': searchDoctorParser,
  'quote-statement': quoteStatementParser,
  'cards-news-scroll': cardsNewsScrollParser,
  'columns-media-split': columnsMediaSplitParser,
};
// Late transformers change the DOM (section <hr> markers, shared fragments), so their beforeTransform
// runs after block discovery.
const sectionTransformers = [sectionsTransformer];
const fragmentTransformers = [];
const lateTransformers = [...sectionTransformers, ...fragmentTransformers];
// Page corrections (mercy-page-corrections.js, when it exists) run last.
const correctionTransformers = [];
const transformers = [cleanupTransformer, ...lateTransformers, ...correctionTransformers];
const earlyTransformers = transformers.filter((fn) => !lateTransformers.includes(fn));
// Catalog selectors (pageInstances, pageCleanup) count the <script> and <hr> elements the importer
// removes before transform, so a catalog template finds its targets in preprocess.
const CATALOG = Boolean(PAGE_TEMPLATE.pageCleanup || PAGE_TEMPLATE.blocks.some((b) => b.pageInstances));

function executeTransformers(hookName, element, payload, list = transformers) {
  const enhancedPayload = { ...payload, template: payload.params?.targets?.template || PAGE_TEMPLATE };
  list.forEach((fn) => {
    try { fn(hookName, element, enhancedPayload); }
    catch (e) { console.error(`Transformer failed at ${hookName}:`, e); }
  });
}

function findBlocksOnPage(document, template, url) {
  const pageBlocks = [];
  const pageKey = (u) => {
    try { const { origin, pathname } = new URL(u); return `${origin}${pathname.replace(/\/$/, '')}`; }
    catch { return u; }
  };
  const key = pageKey(url);
  const claim = (blockDef, selector) => {
    let matches = [];
    try { matches = document.querySelectorAll(selector); } catch { return; }
    matches.forEach((element) => {
      if (pageBlocks.some((b) => b.element === element || b.element.contains(element) || element.contains(b.element))) return;
      pageBlocks.push({ name: blockDef.name, selector, element });
    });
  };
  template.blocks.forEach((blockDef) => {
    const entry = Object.entries(blockDef.pageInstances || {}).find(([u]) => pageKey(u) === key);
    (entry ? entry[1] : []).forEach((selector) => claim(blockDef, selector));
  });
  template.blocks.forEach((blockDef) => (blockDef.instances || []).forEach((selector) => claim(blockDef, selector)));
  return pageBlocks;
}

// Runs the early transformers, then marks each block and section target with an attribute: the
// importer re-creates the body before transform, so only attributes survive, not element references.
function markPageTargets(payload) {
  const { document, params } = payload;
  executeTransformers('beforeTransform', document.body, payload, earlyTransformers);
  const blocks = findBlocksOnPage(document, PAGE_TEMPLATE, params.originalURL).map(({ name, selector, element }, i) => {
    element.setAttribute('data-excat-block', String(i));
    return { name, selector };
  });
  const sections = (PAGE_TEMPLATE.sections || []).map((section, i) => {
    const target = (section.selector || []).map((s) => { try { return document.querySelector(s); } catch { return null; } }).find(Boolean);
    if (!target) return section;
    target.setAttribute('data-excat-section', String(i));
    return { ...section, selector: [`[data-excat-section="${i}"]`] };
  });
  params.targets = { blocks, template: { ...PAGE_TEMPLATE, sections } };
}

export default {
  preprocess: (payload) => {
    if (CATALOG) markPageTargets(payload);
  },
  transform: (payload) => {
    const { document, url, params } = payload;
    const main = document.body;
    params.fragments = [];

    if (!params.targets) markPageTargets(payload);
    const pageBlocks = params.targets.blocks
      .map((block, i) => ({ ...block, element: document.querySelector(`[data-excat-block="${i}"]`) }))
      .filter((block) => block.element);
    executeTransformers('beforeTransform', main, { ...payload, pageBlocks }, lateTransformers);

    pageBlocks.forEach((block) => {
      if (!main.contains(block.element)) return;
      const parser = parsers[block.name];
      if (!parser) return;
      try { parser(block.element, { document, url, params }); }
      catch (e) { console.error(`Failed to parse ${block.name} (${block.selector}):`, e); }
    });

    executeTransformers('afterTransform', main, payload);

    main.appendChild(document.createElement('hr'));
    WebImporter.rules.createMetadata(main, document);
    WebImporter.rules.transformBackgroundImages(main, document);
    WebImporter.rules.adjustImageUrls(main, url, params.originalURL);

    // A fragment's nodes left `main` before afterTransform: finalize it the same way, without the
    // page-only section breaks and metadata.
    params.fragments.forEach(({ element }) => {
      executeTransformers('afterTransform', element, payload, earlyTransformers);
      WebImporter.rules.transformBackgroundImages(element, document);
      WebImporter.rules.adjustImageUrls(element, url, params.originalURL);
    });

    const rawPath = new URL(params.originalURL).pathname
      .replace(/\/$/, '')
      .replace(/\.html?$/, '');
    const path = WebImporter.FileUtils.sanitizePath(rawPath === '' ? '/index' : rawPath);

    return [{
      element: main,
      path,
      report: { title: document.title, template: PAGE_TEMPLATE.name, blocks: pageBlocks.map((b) => b.name) },
    }, ...params.fragments];
  },
};
