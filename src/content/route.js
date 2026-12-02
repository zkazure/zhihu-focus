(function initZhihuFocusRoute(root) {
  "use strict";

  function classifyZhihuRoute(hostname, pathname) {
    const host = typeof hostname === "string" ? hostname.toLowerCase() : "";
    const path = typeof pathname === "string" ? pathname : "/";

    if (host === "zhuanlan.zhihu.com") {
      if (/^\/p\/\d+/.test(path) || /^\/write/.test(path)) {
        return "article";
      }
      return "other";
    }

    if (path === "/" || path === "") {
      return "home";
    }
    if (/^\/hot(\/|$)/.test(path)) {
      return "hot";
    }
    if (/^\/follow(\/|$)/.test(path)) {
      return "follow";
    }
    if (/^\/zvideo(\/|$)/.test(path)) {
      return "zvideo";
    }
    if (/^\/explore(\/|$)/.test(path)) {
      return "explore";
    }
    if (/^\/question(\/|$)/.test(path)) {
      return "question";
    }
    if (/^\/search(\/|$)/.test(path)) {
      return "search";
    }
    if (/^\/p\/\d+/.test(path)) {
      return "article";
    }
    if (/^\/(people|org)(\/|$)/.test(path)) {
      return "people";
    }
    return "other";
  }

  function stripTitleUnreadPrefix(title) {
    if (typeof title !== "string") {
      return "";
    }
    const pattern = /^\(\s*\d+\+?\s*(?:条消息|封私信|条通知|条未读)[^)]*\)\s*/;
    return title.replace(pattern, "");
  }

  function getClassString(el) {
    if (!el) return "";
    if (typeof el.className === "string") return el.className;
    if (el.className && typeof el.className.baseVal === "string") return el.className.baseVal;
    if (typeof el.getAttribute === "function") return el.getAttribute("class") || "";
    return "";
  }

  function safeQuery(el, selector) {
    if (!el || typeof el.querySelector !== "function") return null;
    try {
      return el.querySelector(selector);
    } catch (_err) {
      return null;
    }
  }

  function isLoginModalElement(el) {
    if (!el) return false;

    const cls = getClassString(el);
    if (/\b(signFlowModal|SignContainer-content|SignFlow|LoginDialog)\b/i.test(cls)) {
      return true;
    }

    if (
      safeQuery(
        el,
        ".signFlowModal, .SignContainer-content, .SignFlow, .LoginDialog, form[action*='sign']"
      )
    ) {
      return true;
    }

    // Explicitly protect functional non-login dialogs (comments, collections, image viewer)
    if (
      safeQuery(
        el,
        ".Comments-container, .CommentListV2, .Favlists-modal, .CollectionsModal, .ImageView, img.origin_image"
      )
    ) {
      return false;
    }

    const text = typeof el.textContent === "string" ? el.textContent : "";
    const hasLoginCue =
      /(登录知乎|扫码登录|密码登录|验证码登录|登录即可|注册\/登录|立即登录|加入知乎)/.test(text);
    if (!hasLoginCue) {
      return false;
    }

    const hasInteractiveAuthControl = Boolean(
      safeQuery(el, "input, button, [role='button'], .SignFlow-submitButton, .Button--primary")
    );
    return hasInteractiveAuthControl;
  }

  function isDistractingFeedCard(el) {
    if (!el) return false;

    const cls = getClassString(el);

    // Direct inline promo / ad elements
    if (
      /(Pc-feedAd|AdvertCard|MCNLinkCard|RichText-MCNLinkCardContainer|RichText-ADLinkCardContainer|GoodsRecommendCard|ecommerce-ad-box|Pc-Business-Card|KfeCollection-PcView-advertContainer|AdblockBanner|ZhihuAnswers|Ecommerce|TopstoryItem--advertCard)/i.test(
        cls
      )
    ) {
      return true;
    }

    const zaModule =
      typeof el.getAttribute === "function" ? el.getAttribute("data-za-module") || "" : "";
    const zaPath =
      typeof el.getAttribute === "function"
        ? el.getAttribute("data-za-detail-view-path") || ""
        : "";
    if (/ZhihuAnswers/i.test(zaModule) || /\/ad(\/|$|\?)/i.test(zaPath)) {
      return true;
    }

    if (typeof el.hasAttribute === "function" && el.hasAttribute("data-ad")) {
      return true;
    }

    // Only treat feed wrappers (.TopstoryItem / .SearchResult-Card) as containers to inspect,
    // never generic .Card or .List-item (which wrap genuine question answers).
    const isFeedWrapper = /\b(TopstoryItem|SearchResult-Card)\b/.test(cls);
    if (!isFeedWrapper) {
      return false;
    }

    // Never hide genuine answer/article containers even if they embed a card or video
    if (
      safeQuery(
        el,
        ".AnswerItem, .ArticleItem, .QuestionAnswers-answers, .QuestionHeader-title"
      )
    ) {
      return false;
    }

    if (
      safeQuery(
        el,
        ".Pc-feedAd-container, .AdvertCard, .AdblockBanner, [data-ad], [data-za-module*='ZhihuAnswers']"
      )
    ) {
      return true;
    }

    if (safeQuery(el, ".ZVideoItem")) {
      return true;
    }

    if (safeQuery(el, "a[href*='market.zhihu.com']")) {
      return true;
    }

    return false;
  }

  const exported = {
    classifyZhihuRoute,
    stripTitleUnreadPrefix,
    isLoginModalElement,
    isDistractingFeedCard
  };

  if (root) {
    root.ZhihuFocusRoute = exported;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
