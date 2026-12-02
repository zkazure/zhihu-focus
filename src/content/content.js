(function initZhihuFocusContent() {
  "use strict";

  const Config = globalThis.ZhihuFocusConfig;
  const Route = globalThis.ZhihuFocusRoute;
  const Cleaner = globalThis.ZhihuFocusCleaner;
  const HomePanel = globalThis.ZhihuFocusHomePanel;

  if (!Config || !Route || !Cleaner) {
    return;
  }

  let currentSettings = Config.normalizeSettings(Config.DEFAULT_SETTINGS);
  let currentRoute = Route.classifyZhihuRoute(location.hostname, location.pathname);
  let lastHref = location.href;
  let sessionReveal = false;
  let allowLoginUntil = 0;
  let pauseTimerId = null;
  let rescanTimerId = null;
  let allowLoginTimerId = null;
  let lastStats = { total: 0, ads: 0, hotPopovers: 0, loginModals: 0, titleCleaned: false };

  const CUSTOM_STYLE_ID = "zhihu-focus-custom-css";

  function applyDataset(settings) {
    const html = document.documentElement;
    if (!html) return;

    const now = Date.now();
    const dataset = Config.settingsToDataset(settings, currentRoute, {
      now,
      sessionReveal,
      allowLogin: now < allowLoginUntil
    });

    const keys = Object.keys(dataset);
    for (let i = 0; i < keys.length; i += 1) {
      const attr = keys[i];
      if (html.getAttribute(attr) !== dataset[attr]) {
        html.setAttribute(attr, dataset[attr]);
      }
    }

    html.style.setProperty("--zf-reading-width", `${settings.readingWidth}px`);
  }

  function applyCustomCss(cssText) {
    const parent = document.head || document.documentElement;
    if (!parent) return;

    let styleEl = document.getElementById(CUSTOM_STYLE_ID);
    const trimmed = typeof cssText === "string" ? cssText.trim() : "";

    if (!trimmed || !Config.isFocusActive(currentSettings)) {
      if (styleEl && styleEl.textContent !== "") {
        styleEl.textContent = "";
      }
      return;
    }

    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = CUSTOM_STYLE_ID;
      parent.appendChild(styleEl);
    }

    if (styleEl.textContent !== trimmed) {
      styleEl.textContent = trimmed;
    }
  }

  function schedulePauseCheck() {
    if (pauseTimerId !== null) {
      clearTimeout(pauseTimerId);
      pauseTimerId = null;
    }
    const pauseUntil = currentSettings.pauseUntil || 0;
    const now = Date.now();
    if (currentSettings.enabled && pauseUntil > now) {
      const delay = Math.min(pauseUntil - now + 100, 2147483647);
      pauseTimerId = setTimeout(() => {
        pauseTimerId = null;
        reconcileAll();
      }, delay);
    }
  }

  function handleOpenOptions() {
    const api = Config.getApi();
    if (api && api.runtime && typeof api.runtime.sendMessage === "function") {
      try {
        api.runtime.sendMessage({ type: "OPEN_OPTIONS" });
      } catch (_err) {
        // Ignore if runtime is unavailable
      }
    }
  }

  function toggleSessionReveal() {
    sessionReveal = !sessionReveal;
    reconcileAll();
    return sessionReveal;
  }

  function reconcileAll() {
    currentRoute = Route.classifyZhihuRoute(location.hostname, location.pathname);
    const active = Config.isFocusActive(currentSettings);

    applyDataset(currentSettings);
    applyCustomCss(currentSettings.customCss);
    schedulePauseCheck();

    lastStats = Cleaner.scanDynamicDistractions(document, currentSettings.rules, currentRoute, {
      enabled: active,
      allowLoginUntil,
      now: Date.now()
    });

    if (HomePanel && typeof HomePanel.syncHomePanel === "function") {
      HomePanel.syncHomePanel({
        active,
        sessionReveal,
        route: currentRoute,
        rules: currentSettings.rules,
        onOpenOptions: handleOpenOptions,
        onToggleReveal: toggleSessionReveal
      });
    }
  }

  function scheduleRescan() {
    if (rescanTimerId !== null) return;
    rescanTimerId = setTimeout(() => {
      rescanTimerId = null;
      if (location.href !== lastHref) {
        lastHref = location.href;
        sessionReveal = false;
      }
      reconcileAll();
    }, 80);
  }

  function isIntentionalLoginTrigger(target) {
    if (!target || typeof target.closest !== "function") return false;
    const clickable = target.closest("button, a, [role='button']");
    if (!clickable) return false;
    if (clickable.closest("#zhihu-focus-home-panel")) return false;
    if (clickable.closest(".Modal-wrapper")) return false;

    const href = clickable.getAttribute("href") || "";
    if (/\/signin\b/i.test(href)) return true;

    const text = (clickable.textContent || "").trim();
    return /^(登录|注册|登录\/注册|立即登录)$/.test(text);
  }

  // Apply defaults synchronously at document_start to eliminate flash of distracting content
  applyDataset(currentSettings);

  document.addEventListener(
    "click",
    (event) => {
      if (isIntentionalLoginTrigger(event.target)) {
        allowLoginUntil = Date.now() + 5000;
        if (allowLoginTimerId !== null) {
          clearTimeout(allowLoginTimerId);
        }
        allowLoginTimerId = setTimeout(() => {
          allowLoginTimerId = null;
          reconcileAll();
        }, 5100);
        reconcileAll();
      }
      scheduleRescan();
    },
    true
  );

  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target && target.closest && target.closest(".SearchBar")) {
      scheduleRescan();
    }
  });

  window.addEventListener("popstate", scheduleRescan);
  window.addEventListener("hashchange", scheduleRescan);
  document.addEventListener("DOMContentLoaded", reconcileAll);

  const observer = new MutationObserver(() => {
    scheduleRescan();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });

  const api = Config.getApi();
  if (api && api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes) => {
      if (changes && changes[Config.STORAGE_KEY] && changes[Config.STORAGE_KEY].newValue) {
        currentSettings = Config.normalizeSettings(changes[Config.STORAGE_KEY].newValue);
        reconcileAll();
      }
    });
  }

  if (api && api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message.type !== "string") return false;
      if (message.type === "GET_PAGE_STATUS") {
        reconcileAll();
        sendResponse({
          route: currentRoute,
          active: Config.isFocusActive(currentSettings),
          sessionReveal,
          stats: lastStats
        });
        return false;
      }
      if (message.type === "TOGGLE_SESSION_REVEAL") {
        const revealed = toggleSessionReveal();
        sendResponse({ sessionReveal: revealed, route: currentRoute });
        return false;
      }
      return false;
    });
  }

  Config.loadSettings()
    .then((loaded) => {
      currentSettings = loaded;
      reconcileAll();
    })
    .catch(() => {
      reconcileAll();
    });
})();
