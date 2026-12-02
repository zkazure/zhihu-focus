(function initZhihuFocusCleaner(root) {
  "use strict";

  const SEARCH_PLACEHOLDER = "搜索知乎...";

  function getRouteHelpers() {
    if (root && root.ZhihuFocusRoute) {
      return root.ZhihuFocusRoute;
    }
    if (typeof require === "function") {
      return require("./route");
    }
    throw new Error("ZhihuFocusRoute is not available");
  }

  function queryAllSafe(container, selector) {
    if (!container || typeof container.querySelectorAll !== "function") {
      return [];
    }
    try {
      return Array.from(container.querySelectorAll(selector));
    } catch (_err) {
      return [];
    }
  }

  function queryOneSafe(container, selector) {
    if (!container || typeof container.querySelector !== "function") {
      return null;
    }
    try {
      return container.querySelector(selector);
    } catch (_err) {
      return null;
    }
  }

  function cleanSearchInputs(docOrRoot, active) {
    const inputs = queryAllSafe(
      docOrRoot,
      '.SearchBar-input input, input.SearchBar-input, input[type="search"], .SearchBar input[role="combobox"]'
    );
    let updated = 0;

    for (let i = 0; i < inputs.length; i += 1) {
      const input = inputs[i];
      if (!input || !input.dataset) continue;

      if (active) {
        const currentPlaceholder =
          typeof input.getAttribute === "function"
            ? input.getAttribute("placeholder") ?? input.placeholder ?? ""
            : input.placeholder || "";
        if (input.dataset.zfOrigPlaceholder === undefined && currentPlaceholder !== SEARCH_PLACEHOLDER) {
          input.dataset.zfOrigPlaceholder = currentPlaceholder;
        }
        if (currentPlaceholder !== SEARCH_PLACEHOLDER) {
          input.placeholder = SEARCH_PLACEHOLDER;
          if (typeof input.setAttribute === "function") {
            input.setAttribute("placeholder", SEARCH_PLACEHOLDER);
          }
          updated += 1;
        }
      } else if (typeof input.dataset.zfOrigPlaceholder === "string") {
        const orig = input.dataset.zfOrigPlaceholder;
        input.placeholder = orig;
        if (typeof input.setAttribute === "function") {
          input.setAttribute("placeholder", orig);
        }
        delete input.dataset.zfOrigPlaceholder;
        updated += 1;
      }
    }

    return updated;
  }

  function cleanDocumentTitle(doc, active) {
    if (!doc || typeof doc.title !== "string") {
      return false;
    }
    if (!active) {
      return false;
    }
    const { stripTitleUnreadPrefix } = getRouteHelpers();
    const cleaned = stripTitleUnreadPrefix(doc.title);
    if (cleaned !== doc.title) {
      doc.title = cleaned;
      return true;
    }
    return false;
  }

  function restoreScrollIfNeeded(doc) {
    if (!doc) return;
    const html = doc.documentElement;
    const body = doc.body;
    if (html && html.style && html.style.overflow === "hidden") {
      html.style.overflow = "";
    }
    if (body && body.style && body.style.overflow === "hidden") {
      body.style.overflow = "";
    }
  }

  function handleLoginModals(doc, active, allowLoginUntil, now) {
    if (!doc) return 0;
    const { isLoginModalElement } = getRouteHelpers();
    const currentNow = typeof now === "number" ? now : Date.now();
    const allowLogin = Boolean(allowLoginUntil && currentNow < allowLoginUntil);

    if (!active || allowLogin) {
      const previouslyHidden = queryAllSafe(doc, '[data-zf-login-hidden="true"]');
      for (let i = 0; i < previouslyHidden.length; i += 1) {
        previouslyHidden[i].removeAttribute("data-zf-login-hidden");
      }
      return 0;
    }

    const wrappers = queryAllSafe(doc, '.Modal-wrapper, [role="dialog"]');
    let dismissedCount = 0;
    let remainingOtherModals = 0;

    for (let i = 0; i < wrappers.length; i += 1) {
      const wrapper = wrappers[i];
      if (!wrapper) continue;

      if (isLoginModalElement(wrapper)) {
        wrapper.setAttribute("data-zf-login-hidden", "true");
        if (wrapper.dataset && !wrapper.dataset.zfDismissTried) {
          wrapper.dataset.zfDismissTried = "1";
          const closeBtn = queryOneSafe(wrapper, ".Modal-closeButton");
          if (closeBtn && typeof closeBtn.click === "function") {
            closeBtn.click();
          }
        }
        dismissedCount += 1;
      } else if (wrapper.getAttribute("data-zf-login-hidden") !== "true") {
        remainingOtherModals += 1;
      }
    }

    if (dismissedCount > 0 && remainingOtherModals === 0) {
      restoreScrollIfNeeded(doc);
    }

    return dismissedCount;
  }

  function isSearchInputEmpty(docOrRoot) {
    const input = queryOneSafe(
      docOrRoot,
      '.SearchBar-input input, input.SearchBar-input, .SearchBar input[role="combobox"]'
    );
    if (!input) return true;
    const value = typeof input.value === "string" ? input.value : "";
    return value.trim() === "";
  }

  function isHotSearchPopover(el) {
    if (!el) return false;
    const cls = typeof el.className === "string" ? el.className : "";
    if (/(SearchBar-searchHint|TopSearch|HotSearch|SearchHot)/i.test(cls)) {
      return true;
    }
    const text = typeof el.textContent === "string" ? el.textContent : "";
    return /(知乎热搜|热搜榜|搜索发现|猜你想搜)/.test(text);
  }

  function unmarkByReason(docOrRoot, reason) {
    const marked = queryAllSafe(docOrRoot, `[data-zf-hidden-reason="${reason}"]`);
    for (let i = 0; i < marked.length; i += 1) {
      marked[i].removeAttribute("data-zf-hidden");
      marked[i].removeAttribute("data-zf-hidden-reason");
    }
  }

  function scanDynamicDistractions(docOrRoot, rules, _route, options) {
    if (!docOrRoot) {
      return { total: 0, ads: 0, hotPopovers: 0, loginModals: 0, titleCleaned: false };
    }

    const opts = options && typeof options === "object" ? options : {};
    const activeRules = rules && typeof rules === "object" ? rules : {};
    const enabled = opts.enabled !== false;
    const { isDistractingFeedCard } = getRouteHelpers();

    let ads = 0;
    if (enabled && activeRules.hideAdsAndPromos) {
      const candidates = queryAllSafe(
        docOrRoot,
        '.TopstoryItem, .SearchResult-Card, .Pc-feedAd-container, .MCNLinkCard, .RichText-MCNLinkCardContainer, .RichText-ADLinkCardContainer, .Pc-Business-Card, .KfeCollection-PcView-advertContainer, .AdvertCard, .AdblockBanner, .GoodsRecommendCard, .ecommerce-ad-box, [data-ad], [data-za-module*="ZhihuAnswers"]'
      );
      for (let i = 0; i < candidates.length; i += 1) {
        const el = candidates[i];
        if (!el) continue;
        if (isDistractingFeedCard(el)) {
          el.setAttribute("data-zf-hidden", "true");
          el.setAttribute("data-zf-hidden-reason", "ad");
          ads += 1;
        } else if (el.getAttribute("data-zf-hidden-reason") === "ad") {
          el.removeAttribute("data-zf-hidden");
          el.removeAttribute("data-zf-hidden-reason");
        }
      }
    } else {
      unmarkByReason(docOrRoot, "ad");
    }

    let hotPopovers = 0;
    const emptySearch = isSearchInputEmpty(docOrRoot);
    if (enabled && activeRules.hideSearchHotSuggestions && emptySearch) {
      const popovers = queryAllSafe(
        docOrRoot,
        '.SearchBar-searchHint, .TopSearch, [class*="HotSearch"], .AutoComplete-group, .Popover-content'
      );
      for (let i = 0; i < popovers.length; i += 1) {
        const pop = popovers[i];
        if (!pop) continue;
        if (isHotSearchPopover(pop)) {
          pop.setAttribute("data-zf-hidden", "true");
          pop.setAttribute("data-zf-hidden-reason", "hot-search");
          hotPopovers += 1;
        }
      }
    } else {
      unmarkByReason(docOrRoot, "hot-search");
    }

    cleanSearchInputs(docOrRoot, enabled && Boolean(activeRules.cleanSearchPlaceholder));

    const titleCleaned = cleanDocumentTitle(
      docOrRoot,
      enabled && Boolean(activeRules.hideNotifications)
    );

    const loginModals = handleLoginModals(
      docOrRoot,
      enabled && Boolean(activeRules.dismissLoginModal),
      opts.allowLoginUntil || 0,
      opts.now
    );

    const total = ads + hotPopovers + loginModals + (titleCleaned ? 1 : 0);
    return { total, ads, hotPopovers, loginModals, titleCleaned };
  }

  const exported = {
    SEARCH_PLACEHOLDER,
    cleanSearchInputs,
    cleanDocumentTitle,
    handleLoginModals,
    scanDynamicDistractions
  };

  if (root) {
    root.ZhihuFocusCleaner = exported;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
