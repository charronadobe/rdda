/* eslint-disable */
var CustomImportScript = (() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // tools/importer/import-home.js
  var import_home_exports = {};
  __export(import_home_exports, {
    default: () => import_home_default
  });

  // tools/importer/parsers/carousel-hero.js
  var ORIGIN = "https://www.mercy.com";
  function absolutize(url) {
    if (!url) return "";
    const clean3 = url.replace(/&amp;/g, "&").trim();
    try {
      return new URL(clean3, ORIGIN).href;
    } catch (e) {
      return clean3;
    }
  }
  function urlFromStyle(styleText, prop) {
    if (!styleText) return "";
    const re = new RegExp(`${prop}\\s*:\\s*url\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`, "i");
    const m = styleText.match(re);
    return m ? m[1] : "";
  }
  function slideImageSrc(slide) {
    const img = slide.querySelector(":scope > img");
    if (img && img.getAttribute("src") && !img.getAttribute("src").startsWith("data:")) {
      return absolutize(img.getAttribute("src"));
    }
    const style = slide.getAttribute("style") || "";
    return absolutize(urlFromStyle(style, "--banner-bg") || urlFromStyle(style, "background-image"));
  }
  function parse(element, { document: document2 }) {
    const cells = [];
    const slides = element.querySelectorAll(".slide.carousel-cell");
    slides.forEach((slide, index) => {
      const imageCell = [];
      const src = slideImageSrc(slide);
      if (src) {
        const img = document2.createElement("img");
        img.src = src;
        const mobile = slide.querySelector(".carousel-cell__mobile-image[aria-label]");
        const headingEl = slide.querySelector(".banner__heading");
        img.alt = mobile && mobile.getAttribute("aria-label") || headingEl && headingEl.textContent.trim() || "";
        imageCell.push(img);
      }
      const textCell = [];
      const card = slide.querySelector(".hero-container") || slide;
      const eyebrow = card.querySelector(".subheading");
      if (eyebrow && eyebrow.textContent.trim()) {
        const p = document2.createElement("p");
        p.textContent = eyebrow.textContent.trim();
        textCell.push(p);
      }
      const headingSrc = card.querySelector(".banner__heading");
      if (headingSrc && headingSrc.textContent.trim()) {
        const level = /^H[1-6]$/.test(headingSrc.tagName) ? headingSrc.tagName.toLowerCase() : "h2";
        const tag = index > 0 && level === "h1" ? "h2" : level;
        const h = document2.createElement(tag);
        h.textContent = headingSrc.textContent.trim();
        textCell.push(h);
      }
      card.querySelectorAll("a[href]").forEach((a) => {
        if (!a.textContent.trim()) return;
        const p = document2.createElement("p");
        const link = document2.createElement("a");
        link.href = a.getAttribute("href");
        link.textContent = a.textContent.trim();
        p.append(link);
        textCell.push(p);
      });
      if (imageCell.length || textCell.length) {
        cells.push([imageCell, textCell]);
      }
    });
    const block = WebImporter.Blocks.createBlock(document2, { name: "carousel-hero", cells });
    element.replaceWith(block);
  }

  // tools/importer/parsers/search-doctor.js
  var ORIGIN2 = "https://www.mercy.com";
  var DEFAULT_ACTION = "/find-a-doctor";
  var DEFAULT_PLACEHOLDER = "Enter a doctor, specialty, or condition";
  function parse2(element, { document: document2 }) {
    const cells = [];
    const actionAttr = element.getAttribute("action") || DEFAULT_ACTION;
    let action;
    try {
      action = new URL(actionAttr, ORIGIN2).href;
    } catch (e) {
      action = `${ORIGIN2}${DEFAULT_ACTION}`;
    }
    const input = element.querySelector('input.homepage-search__input, input[type="text"], input[type="search"]');
    const placeholder = input && (input.getAttribute("placeholder") || input.getAttribute("aria-label")) || DEFAULT_PLACEHOLDER;
    const param = input && input.getAttribute("name");
    const link = document2.createElement("a");
    link.href = action;
    link.textContent = action;
    cells.push(["action", link]);
    cells.push(["placeholder", placeholder.trim()]);
    if (param) cells.push(["param", param]);
    const block = WebImporter.Blocks.createBlock(document2, { name: "search-doctor", cells });
    element.replaceWith(block);
  }

  // tools/importer/parsers/quote-statement.js
  function parse3(element, { document: document2 }) {
    const content = [];
    const paragraphs = element.querySelectorAll("p");
    if (paragraphs.length) {
      paragraphs.forEach((p) => {
        if (!p.textContent.trim()) return;
        const np = document2.createElement("p");
        np.innerHTML = p.innerHTML.trim();
        content.push(np);
      });
    } else if (element.textContent.trim()) {
      const p = document2.createElement("p");
      p.textContent = element.textContent.replace(/\s+/g, " ").trim();
      content.push(p);
    }
    const container = element.parentElement;
    const ctas = container ? [...container.children].filter((el) => el !== element && el.matches("a.btn[href]")) : [];
    ctas.forEach((a) => {
      if (!a.textContent.trim()) return;
      const p = document2.createElement("p");
      const link = document2.createElement("a");
      link.href = a.getAttribute("href");
      link.textContent = a.textContent.trim();
      p.append(link);
      content.push(p);
      a.remove();
    });
    const cells = [[content]];
    const block = WebImporter.Blocks.createBlock(document2, { name: "quote-statement", cells });
    element.replaceWith(block);
  }

  // tools/importer/parsers/cards-news-scroll.js
  var ORIGIN3 = "https://www.mercy.com";
  function absolutize2(url) {
    if (!url) return "";
    const clean3 = url.replace(/&amp;/g, "&").trim();
    try {
      return new URL(clean3, ORIGIN3).href;
    } catch (e) {
      return clean3;
    }
  }
  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function resolveLazyBackground(el, document2) {
    if (!el) return "";
    const inline = (el.getAttribute("style") || "").match(/background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
    if (inline) return absolutize2(inline[1]);
    const cls = [...el.classList].find((c) => c.startsWith("lazy-background__media_"));
    if (!cls) return "";
    const re = new RegExp(`\\.${escapeRegExp(cls)}(?:\\.visible)?\\s*\\{[^}]*?background-image\\s*:\\s*url\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`, "i");
    const styles = document2.querySelectorAll("style");
    for (let i = 0; i < styles.length; i += 1) {
      const m = (styles[i].textContent || "").match(re);
      if (m) return absolutize2(m[1]);
    }
    return "";
  }
  var clean = (text) => (text || "").replace(/\s+/g, " ").trim();
  function parse4(element, { document: document2 }) {
    const cells = [];
    const items = element.querySelectorAll(".news-grid__item");
    items.forEach((item) => {
      const titleEl = item.querySelector(".h3, h3");
      const title = clean(titleEl && titleEl.textContent);
      const cardLink = item.querySelector("a.block[href]") || [...item.querySelectorAll("a[href]")].find((a) => !a.closest(".subheading"));
      const href = cardLink ? cardLink.getAttribute("href") : "";
      const imageCell = [];
      const photo = item.querySelector(".news-grid__item-photo:not(.-mobile)") || item.querySelector(".news-grid__item-photo");
      const src = resolveLazyBackground(photo, document2);
      if (src) {
        const img = document2.createElement("img");
        img.src = src;
        img.alt = title;
        imageCell.push(img);
      }
      const textCell = [];
      const eyebrow = item.querySelector(".subheading");
      if (eyebrow && eyebrow.textContent.trim()) {
        const p = document2.createElement("p");
        eyebrow.childNodes.forEach((node) => {
          if (node.nodeType === 3) {
            const t = clean(node.textContent);
            if (t) p.append(document2.createTextNode(`${t} `));
          } else if (node.nodeName === "A" && node.textContent.trim()) {
            const a = document2.createElement("a");
            a.href = node.getAttribute("href");
            a.textContent = clean(node.textContent);
            p.append(a);
          } else if (node.textContent && node.textContent.trim()) {
            p.append(document2.createTextNode(`${clean(node.textContent)} `));
          }
        });
        textCell.push(p);
      }
      if (title) {
        const h3 = document2.createElement("h3");
        if (href) {
          const a = document2.createElement("a");
          a.href = href;
          a.textContent = title;
          h3.append(a);
        } else {
          h3.textContent = title;
        }
        textCell.push(h3);
      }
      const time = item.querySelector("time");
      if (time && time.textContent.trim()) {
        const p = document2.createElement("p");
        p.textContent = clean(time.textContent);
        textCell.push(p);
      }
      const excerpt = item.querySelector("p");
      if (excerpt && excerpt.textContent.trim()) {
        const p = document2.createElement("p");
        excerpt.childNodes.forEach((node) => {
          if (node.nodeName === "A") {
            const nodeHref = node.getAttribute("href") || "";
            if (nodeHref && nodeHref !== href && !node.classList.contains("block")) {
              const a = document2.createElement("a");
              a.href = nodeHref;
              a.textContent = clean(node.textContent);
              p.append(a);
            } else {
              p.append(document2.createTextNode(node.textContent.replace(/\s+/g, " ")));
            }
          } else {
            p.append(document2.createTextNode((node.textContent || "").replace(/\s+/g, " ")));
          }
        });
        p.innerHTML = p.innerHTML.trim();
        textCell.push(p);
      }
      if (imageCell.length || textCell.length) {
        cells.push([imageCell, textCell]);
      }
    });
    const block = WebImporter.Blocks.createBlock(document2, { name: "cards-news-scroll", cells });
    element.replaceWith(block);
  }

  // tools/importer/parsers/columns-media-split.js
  var ORIGIN4 = "https://www.mercy.com";
  function absolutize3(url) {
    if (!url) return "";
    const clean3 = url.replace(/&amp;/g, "&").trim();
    try {
      return new URL(clean3, ORIGIN4).href;
    } catch (e) {
      return clean3;
    }
  }
  function escapeRegExp2(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function resolveLazyBackground2(el, document2) {
    if (!el) return "";
    const inline = (el.getAttribute("style") || "").match(/background-image\s*:\s*url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
    if (inline) return absolutize3(inline[1]);
    const cls = [...el.classList].find((c) => c.startsWith("lazy-background__media_"));
    if (!cls) return "";
    const re = new RegExp(`\\.${escapeRegExp2(cls)}(?:\\.visible)?\\s*\\{[^}]*?background-image\\s*:\\s*url\\(\\s*['"]?([^'")]+)['"]?\\s*\\)`, "i");
    const styles = document2.querySelectorAll("style");
    for (let i = 0; i < styles.length; i += 1) {
      const m = (styles[i].textContent || "").match(re);
      if (m) return absolutize3(m[1]);
    }
    return "";
  }
  var clean2 = (text) => (text || "").replace(/\s+/g, " ").trim();
  function parse5(element, { document: document2 }) {
    const columns = [...element.children].filter((el) => el.tagName === "DIV");
    const media = element.querySelector('.bg-cover, [class*="lazy-background__media_"]');
    const imageCol = columns.find((col) => media && col.contains(media)) || null;
    const textCol = columns.find((col) => col !== imageCol && col.textContent.trim()) || null;
    const imageCell = [];
    const src = resolveLazyBackground2(media, document2);
    if (src) {
      const img = document2.createElement("img");
      img.src = src;
      const headingSrc = textCol && textCol.querySelector(".h2, h1, h2, h3");
      img.alt = clean2(headingSrc && headingSrc.textContent);
      imageCell.push(img);
    } else if (imageCol) {
      const img = imageCol.querySelector("img");
      if (img) imageCell.push(img);
    }
    const textCell = [];
    if (textCol) {
      const inner = textCol.querySelector(".flex-basis-auto") || textCol;
      [...inner.children].forEach((child) => {
        const text = clean2(child.textContent);
        if (!text) return;
        if (child.matches("h1, h2, h3, h4, h5, h6, .h1, .h2, .h3")) {
          const level = /^H[1-6]$/.test(child.tagName) ? child.tagName.toLowerCase() : "h2";
          const h = document2.createElement(level);
          h.textContent = text;
          textCell.push(h);
        } else if (child.tagName === "A") {
          const p = document2.createElement("p");
          const a = document2.createElement("a");
          a.href = child.getAttribute("href");
          a.textContent = text;
          p.append(a);
          textCell.push(p);
        } else if (child.tagName === "P") {
          const p = document2.createElement("p");
          p.innerHTML = child.innerHTML.trim();
          textCell.push(p);
        } else {
          const p = document2.createElement("p");
          p.textContent = text;
          textCell.push(p);
        }
      });
    }
    let imageRight = false;
    if (imageCol && textCol) {
      if (imageCol.classList.contains("l-lg-50") || textCol.classList.contains("r-lg-50")) {
        imageRight = true;
      } else {
        imageRight = columns.indexOf(imageCol) > columns.indexOf(textCol);
      }
    }
    const cells = [imageRight ? [textCell, imageCell] : [imageCell, textCell]];
    const block = WebImporter.Blocks.createBlock(document2, { name: "columns-media-split", cells });
    element.replaceWith(block);
  }

  // tools/importer/transformers/mercy-cleanup.js
  function transform(hookName, element, payload) {
    if (hookName === "beforeTransform") {
      WebImporter.DOMUtils.remove(element, ["script", "noscript"]);
      element.querySelectorAll(":scope > img").forEach((img) => img.remove());
      const doc = element.ownerDocument || document;
      if (doc.body) {
        doc.body.querySelectorAll(":scope > img").forEach((img) => img.remove());
      }
      WebImporter.DOMUtils.remove(element, [
        // Skip link and global header (includes alert banner and nav)
        "a.skip-link",
        "#global-header",
        "header.global-header",
        "div.global-header__container",
        // Footer
        "#footer",
        "footer.global-footer",
        // Location modal and its backdrop
        "#location-request-modal",
        "#location-selection-modal",
        '.backdrop[aria-controls="location-selection-modal"]',
        // Slide-out profile and site search modals (body-level chrome)
        "#profile-modal",
        ".profile-modal",
        "#search-modal",
        ".search-modal",
        // Cookie consent banner
        "#cc-main",
        // Chat widget (Hyro virtual assistant)
        "#hyro-frame",
        // Carousel controls (hero flickity + news carousel arrows)
        "ol.flickity-page-dots",
        "button.flickity-prev-next-button",
        ".carousel__previous",
        ".carousel__next"
      ]);
    }
    if (hookName === "afterTransform") {
      WebImporter.DOMUtils.remove(element, [
        "style",
        "link",
        "iframe",
        "script",
        "noscript"
      ]);
      element.querySelectorAll("[data-js-alert-content], [data-nosnippet]").forEach((el) => {
        el.removeAttribute("data-js-alert-content");
        el.removeAttribute("data-nosnippet");
      });
      element.querySelectorAll("*").forEach((el) => {
        ["onclick", "data-track", "data-tracking", "data-gtm", "data-analytics"].forEach((attr) => {
          if (el.hasAttribute(attr)) el.removeAttribute(attr);
        });
      });
    }
  }

  // tools/importer/transformers/mercy-sections.js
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
  function transform2(hookName, element, payload) {
    const template = payload && payload.template;
    const sections = template && Array.isArray(template.sections) ? template.sections : [];
    if (sections.length < 2) return;
    const doc = element.ownerDocument || document;
    if (hookName === "beforeTransform") {
      const resolved = sections.map((section) => findSectionElement(element, section));
      for (let i = sections.length - 1; i >= 0; i -= 1) {
        const section = sections[i];
        const el = resolved[i];
        if (!el || !el.parentNode) continue;
        if (i === 0 && !section.style) continue;
        const hr = doc.createElement("hr");
        if (section.style) hr.setAttribute("data-excat-section-id", section.id);
        if (i === 0) hr.setAttribute("data-excat-first-section", "true");
        el.parentNode.insertBefore(hr, el);
      }
    }
    if (hookName === "afterTransform") {
      for (let i = sections.length - 1; i >= 0; i -= 1) {
        const section = sections[i];
        if (!section.style) continue;
        const marker = element.querySelector(`hr[data-excat-section-id="${section.id}"]`);
        let anchor = null;
        if (marker) {
          let next = marker.nextElementSibling;
          while (next && next.tagName !== "HR") {
            anchor = next;
            next = next.nextElementSibling;
          }
        } else {
          anchor = findSectionElement(element, section);
        }
        const meta = WebImporter.Blocks.createBlock(doc, {
          name: "Section Metadata",
          cells: { style: section.style }
        });
        if (anchor && anchor.parentNode) {
          anchor.parentNode.insertBefore(meta, anchor.nextSibling);
        } else if (marker && marker.parentNode) {
          marker.parentNode.insertBefore(meta, marker.nextSibling);
        }
        if (marker) {
          if (marker.hasAttribute("data-excat-first-section")) {
            marker.remove();
          } else {
            marker.removeAttribute("data-excat-section-id");
          }
        }
      }
      element.querySelectorAll("hr[data-excat-first-section]").forEach((hr) => hr.remove());
      element.querySelectorAll("hr[data-excat-section-id]").forEach((hr) => hr.removeAttribute("data-excat-section-id"));
    }
  }

  // tools/importer/import-home.js
  var PAGE_TEMPLATE = {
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
  var parsers = {
    "carousel-hero": parse,
    "search-doctor": parse2,
    "quote-statement": parse3,
    "cards-news-scroll": parse4,
    "columns-media-split": parse5
  };
  var sectionTransformers = [transform2];
  var fragmentTransformers = [];
  var lateTransformers = [...sectionTransformers, ...fragmentTransformers];
  var correctionTransformers = [];
  var transformers = [transform, ...lateTransformers, ...correctionTransformers];
  var earlyTransformers = transformers.filter((fn) => !lateTransformers.includes(fn));
  var CATALOG = Boolean(PAGE_TEMPLATE.pageCleanup || PAGE_TEMPLATE.blocks.some((b) => b.pageInstances));
  function executeTransformers(hookName, element, payload, list = transformers) {
    var _a, _b;
    const enhancedPayload = __spreadProps(__spreadValues({}, payload), { template: ((_b = (_a = payload.params) == null ? void 0 : _a.targets) == null ? void 0 : _b.template) || PAGE_TEMPLATE });
    list.forEach((fn) => {
      try {
        fn(hookName, element, enhancedPayload);
      } catch (e) {
        console.error(`Transformer failed at ${hookName}:`, e);
      }
    });
  }
  function findBlocksOnPage(document2, template, url) {
    const pageBlocks = [];
    const pageKey = (u) => {
      try {
        const { origin, pathname } = new URL(u);
        return `${origin}${pathname.replace(/\/$/, "")}`;
      } catch (e) {
        return u;
      }
    };
    const key = pageKey(url);
    const claim = (blockDef, selector) => {
      let matches = [];
      try {
        matches = document2.querySelectorAll(selector);
      } catch (e) {
        return;
      }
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
  function markPageTargets(payload) {
    const { document: document2, params } = payload;
    executeTransformers("beforeTransform", document2.body, payload, earlyTransformers);
    const blocks = findBlocksOnPage(document2, PAGE_TEMPLATE, params.originalURL).map(({ name, selector, element }, i) => {
      element.setAttribute("data-excat-block", String(i));
      return { name, selector };
    });
    const sections = (PAGE_TEMPLATE.sections || []).map((section, i) => {
      const target = (section.selector || []).map((s) => {
        try {
          return document2.querySelector(s);
        } catch (e) {
          return null;
        }
      }).find(Boolean);
      if (!target) return section;
      target.setAttribute("data-excat-section", String(i));
      return __spreadProps(__spreadValues({}, section), { selector: [`[data-excat-section="${i}"]`] });
    });
    params.targets = { blocks, template: __spreadProps(__spreadValues({}, PAGE_TEMPLATE), { sections }) };
  }
  var import_home_default = {
    preprocess: (payload) => {
      if (CATALOG) markPageTargets(payload);
    },
    transform: (payload) => {
      const { document: document2, url, params } = payload;
      const main = document2.body;
      params.fragments = [];
      if (!params.targets) markPageTargets(payload);
      const pageBlocks = params.targets.blocks.map((block, i) => __spreadProps(__spreadValues({}, block), { element: document2.querySelector(`[data-excat-block="${i}"]`) })).filter((block) => block.element);
      executeTransformers("beforeTransform", main, __spreadProps(__spreadValues({}, payload), { pageBlocks }), lateTransformers);
      pageBlocks.forEach((block) => {
        if (!main.contains(block.element)) return;
        const parser = parsers[block.name];
        if (!parser) return;
        try {
          parser(block.element, { document: document2, url, params });
        } catch (e) {
          console.error(`Failed to parse ${block.name} (${block.selector}):`, e);
        }
      });
      executeTransformers("afterTransform", main, payload);
      main.appendChild(document2.createElement("hr"));
      WebImporter.rules.createMetadata(main, document2);
      WebImporter.rules.transformBackgroundImages(main, document2);
      WebImporter.rules.adjustImageUrls(main, url, params.originalURL);
      params.fragments.forEach(({ element }) => {
        executeTransformers("afterTransform", element, payload, earlyTransformers);
        WebImporter.rules.transformBackgroundImages(element, document2);
        WebImporter.rules.adjustImageUrls(element, url, params.originalURL);
      });
      const rawPath = new URL(params.originalURL).pathname.replace(/\/$/, "").replace(/\.html?$/, "");
      const path = WebImporter.FileUtils.sanitizePath(rawPath === "" ? "/index" : rawPath);
      return [{
        element: main,
        path,
        report: { title: document2.title, template: PAGE_TEMPLATE.name, blocks: pageBlocks.map((b) => b.name) }
      }, ...params.fragments];
    }
  };
  return __toCommonJS(import_home_exports);
})();
