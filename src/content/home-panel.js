(function initZhihuFocusHomePanel(root) {
  "use strict";

  const PANEL_ID = "zhihu-focus-home-panel";

  function buildPanelElement(handlers) {
    const section = document.createElement("section");
    section.id = PANEL_ID;
    section.setAttribute("aria-label", "知乎专注入口面板");

    const card = document.createElement("div");
    card.className = "zf-home-card";

    const badge = document.createElement("div");
    badge.className = "zf-home-badge";
    badge.textContent = "专注模式已开启";

    const title = document.createElement("h1");
    title.className = "zf-home-title";
    title.textContent = "带着问题而来，查完即走";

    const subtitle = document.createElement("p");
    subtitle.className = "zf-home-subtitle";
    subtitle.textContent = "已为你屏蔽首页推荐流与热榜，避免无意识刷屏。";

    const form = document.createElement("form");
    form.className = "zf-home-search-form";
    form.action = "https://www.zhihu.com/search";
    form.method = "GET";

    const typeInput = document.createElement("input");
    typeInput.type = "hidden";
    typeInput.name = "type";
    typeInput.value = "content";

    const queryInput = document.createElement("input");
    queryInput.className = "zf-home-search-input";
    queryInput.type = "search";
    queryInput.name = "q";
    queryInput.placeholder = "输入你想检索的问题、技术关键词或专栏文章...";
    queryInput.autocomplete = "off";

    const submitBtn = document.createElement("button");
    submitBtn.className = "zf-home-search-btn";
    submitBtn.type = "submit";
    submitBtn.textContent = "搜索知乎";

    form.appendChild(typeInput);
    form.appendChild(queryInput);
    form.appendChild(submitBtn);

    const actions = document.createElement("div");
    actions.className = "zf-home-links";

    const followLink = document.createElement("a");
    followLink.className = "zf-home-link";
    followLink.href = "https://www.zhihu.com/follow";
    followLink.textContent = "我的关注";

    const collectionsLink = document.createElement("a");
    collectionsLink.className = "zf-home-link";
    collectionsLink.href = "https://www.zhihu.com/collections/mine";
    collectionsLink.textContent = "我的收藏";

    const optionsBtn = document.createElement("button");
    optionsBtn.className = "zf-home-link zf-home-link-btn";
    optionsBtn.type = "button";
    optionsBtn.textContent = "规则设置";
    optionsBtn.addEventListener("click", () => {
      if (handlers && typeof handlers.onOpenOptions === "function") {
        handlers.onOpenOptions();
      }
    });

    const revealBtn = document.createElement("button");
    revealBtn.className = "zf-home-link zf-home-link-btn zf-home-reveal-btn";
    revealBtn.type = "button";
    revealBtn.textContent = "本次临时显示";
    revealBtn.addEventListener("click", () => {
      if (handlers && typeof handlers.onToggleReveal === "function") {
        handlers.onToggleReveal();
      }
    });

    actions.appendChild(followLink);
    actions.appendChild(collectionsLink);
    actions.appendChild(optionsBtn);
    actions.appendChild(revealBtn);

    card.appendChild(badge);
    card.appendChild(title);
    card.appendChild(subtitle);
    card.appendChild(form);
    card.appendChild(actions);
    section.appendChild(card);

    return section;
  }

  function syncHomePanel(options) {
    if (typeof document === "undefined") return;
    const body = document.body;
    if (!body) return;

    const opts = options || {};
    const shouldShow = Boolean(
      opts.active &&
        !opts.sessionReveal &&
        ((opts.route === "home" && opts.rules && opts.rules.hideHomeFeed) ||
          (opts.route === "hot" && opts.rules && opts.rules.hideHotList))
    );

    let panel = document.getElementById(PANEL_ID);
    if (!shouldShow) {
      if (panel) {
        panel.hidden = true;
      }
      return;
    }

    if (!panel) {
      panel = buildPanelElement({
        onOpenOptions: opts.onOpenOptions,
        onToggleReveal: opts.onToggleReveal
      });
      body.appendChild(panel);
    }

    const subtitle = panel.querySelector(".zf-home-subtitle");
    if (subtitle) {
      subtitle.textContent =
        opts.route === "hot"
          ? "已为你屏蔽知乎热榜，防止被热点情绪标题分散注意力。"
          : "已为你屏蔽首页算法推荐流，避免无意识刷屏。";
    }

    panel.hidden = false;
  }

  const exported = {
    PANEL_ID,
    syncHomePanel
  };

  if (root) {
    root.ZhihuFocusHomePanel = exported;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
