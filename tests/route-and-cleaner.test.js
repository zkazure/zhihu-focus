const test = require("node:test");
const assert = require("node:assert/strict");
const Route = require("../src/content/route");
const Cleaner = require("../src/content/cleaner");

function createMockElement({
  tagName = "DIV",
  className = "",
  attrs = {},
  textContent = "",
  value = "",
  placeholder = "",
  children = [],
  parent = null,
  onClick = null
} = {}) {
  const attrMap = new Map(Object.entries(attrs));
  if (placeholder) attrMap.set("placeholder", placeholder);
  if (className) attrMap.set("class", className);

  const el = {
    tagName,
    className,
    textContent,
    value,
    placeholder,
    dataset: {},
    style: {},
    children,
    parentNode: parent,
    removed: false,
    getAttribute(name) {
      if (name === "class") return this.className;
      if (name === "placeholder") return attrMap.has("placeholder") ? attrMap.get("placeholder") : null;
      return attrMap.has(name) ? attrMap.get(name) : null;
    },
    setAttribute(name, val) {
      attrMap.set(name, String(val));
      if (name === "placeholder") this.placeholder = String(val);
      if (name === "class") this.className = String(val);
    },
    removeAttribute(name) {
      attrMap.delete(name);
    },
    hasAttribute(name) {
      return attrMap.has(name);
    },
    remove() {
      this.removed = true;
    },
    click() {
      if (typeof onClick === "function") onClick();
    },
    matches(singleSelector) {
      const s = singleSelector.trim();
      if (!s) return false;
      // Parse simple compound selector: optional tagName + .classes + [attrs]
      let rest = s;
      const tagMatch = rest.match(/^[a-zA-Z][a-zA-Z0-9_-]*/);
      if (tagMatch) {
        if (this.tagName.toLowerCase() !== tagMatch[0].toLowerCase()) return false;
        rest = rest.slice(tagMatch[0].length);
      }
      const attrRegex = /\[([^\]]+)\]/g;
      let attrMatch;
      while ((attrMatch = attrRegex.exec(rest)) !== null) {
        const inner = attrMatch[1];
        if (inner.includes("*=")) {
          const [k, rawV] = inner.split("*=");
          const v = rawV.replace(/^["']|["']$/g, "");
          if (!(this.getAttribute(k) || "").includes(v)) return false;
        } else if (inner.includes("=")) {
          const [k, rawV] = inner.split("=");
          const v = rawV.replace(/^["']|["']$/g, "");
          if (this.getAttribute(k) !== v) return false;
        } else if (!this.hasAttribute(inner)) {
          return false;
        }
      }
      rest = rest.replace(attrRegex, "");
      const classRegex = /\.([a-zA-Z0-9_-]+)/g;
      let classMatch;
      const classes = this.className.split(/\s+/);
      while ((classMatch = classRegex.exec(rest)) !== null) {
        if (!classes.includes(classMatch[1])) return false;
      }
      return true;
    },
    querySelectorAll(selector) {
      const parts = selector.split(",").map((p) => p.trim()).filter(Boolean);
      const found = [];
      const visit = (node) => {
        for (const child of node.children || []) {
          const matched = parts.some((part) => {
            if (part.includes(" ")) {
              const tokens = part.split(/\s+/);
              const last = tokens[tokens.length - 1];
              return child.matches(last);
            }
            return child.matches(part);
          });
          if (matched) found.push(child);
          visit(child);
        }
      };
      visit(this);
      return found;
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  };

  for (const child of children) {
    child.parentNode = el;
  }
  return el;
}

function createMockDocument({ title = "", children = [], htmlOverflow = "", bodyOverflow = "" } = {}) {
  const html = createMockElement({ tagName: "HTML", children });
  html.style.overflow = htmlOverflow;
  const body = createMockElement({ tagName: "BODY", children });
  body.style.overflow = bodyOverflow;
  return {
    title,
    documentElement: html,
    body,
    querySelectorAll(selector) {
      return html.querySelectorAll(selector);
    },
    querySelector(selector) {
      return html.querySelector(selector);
    }
  };
}

test("classifyZhihuRoute handles all major Zhihu URLs", () => {
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/"), "home");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/hot"), "hot");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/follow"), "follow");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/zvideo"), "zvideo");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/explore"), "explore");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/question/123456"), "question");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/question/123456/answer/789"), "question");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/search"), "search");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/people/someone"), "people");
  assert.equal(Route.classifyZhihuRoute("zhuanlan.zhihu.com", "/p/987654"), "article");
  assert.equal(Route.classifyZhihuRoute("www.zhihu.com", "/collections/mine"), "other");
});

test("stripTitleUnreadPrefix only removes Zhihu unread prefix", () => {
  assert.equal(
    Route.stripTitleUnreadPrefix("(9+ 条消息) 知乎 - 有问题，就会有答案"),
    "知乎 - 有问题，就会有答案"
  );
  assert.equal(
    Route.stripTitleUnreadPrefix("(3 封私信) 如何学习 Rust？"),
    "如何学习 Rust？"
  );
  assert.equal(
    Route.stripTitleUnreadPrefix("(2026) Firefox 扩展开发指南"),
    "(2026) Firefox 扩展开发指南"
  );
});

test("isLoginModalElement distinguishes login modals from comment/collection modals", () => {
  const loginModal = createMockElement({
    className: "Modal-wrapper",
    children: [createMockElement({ className: "signFlowModal" })]
  });
  assert.equal(Route.isLoginModalElement(loginModal), true);

  const commentModal = createMockElement({
    className: "Modal-wrapper",
    children: [createMockElement({ className: "Comments-container" })]
  });
  assert.equal(Route.isLoginModalElement(commentModal), false);

  const collectionModal = createMockElement({
    className: "Modal-wrapper",
    children: [createMockElement({ className: "Favlists-modal" })]
  });
  assert.equal(Route.isLoginModalElement(collectionModal), false);
});

test("isDistractingFeedCard detects ad/MCN/video cards without flagging normal answers", () => {
  const adCard = createMockElement({ className: "Card Pc-feedAd-container" });
  const mcnCard = createMockElement({ className: "MCNLinkCard" });
  const videoFeedItem = createMockElement({
    className: "Card TopstoryItem",
    children: [createMockElement({ className: "ZVideoItem" })]
  });
  const normalAnswer = createMockElement({
    className: "Card TopstoryItem",
    children: [createMockElement({ className: "AnswerItem", textContent: "正常的技术回答" })]
  });

  assert.equal(Route.isDistractingFeedCard(adCard), true);
  assert.equal(Route.isDistractingFeedCard(mcnCard), true);
  assert.equal(Route.isDistractingFeedCard(videoFeedItem), true);
  assert.equal(Route.isDistractingFeedCard(normalAnswer), false);
});

test("cleanSearchInputs replaces clickbait placeholder and restores original when disabled", () => {
  const searchInput = createMockElement({
    tagName: "INPUT",
    className: "SearchBar-input",
    placeholder: "某明星最新热搜大瓜"
  });
  const doc = createMockDocument({ children: [searchInput] });

  Cleaner.cleanSearchInputs(doc, true);
  assert.equal(searchInput.placeholder, Cleaner.SEARCH_PLACEHOLDER);
  assert.equal(searchInput.dataset.zfOrigPlaceholder, "某明星最新热搜大瓜");

  Cleaner.cleanSearchInputs(doc, false);
  assert.equal(searchInput.placeholder, "某明星最新热搜大瓜");
  assert.equal(searchInput.dataset.zfOrigPlaceholder, undefined);
});

test("handleLoginModals closes unsolicited login modals, restores scroll, and respects allowLoginUntil", () => {
  let closeClicks = 0;
  const closeBtn = createMockElement({
    tagName: "BUTTON",
    className: "Modal-closeButton",
    onClick: () => {
      closeClicks += 1;
    }
  });
  const loginWrapper = createMockElement({
    className: "Modal-wrapper",
    children: [createMockElement({ className: "signFlowModal" }), closeBtn]
  });
  const doc = createMockDocument({
    children: [loginWrapper],
    htmlOverflow: "hidden",
    bodyOverflow: "hidden"
  });

  const now = 10000;
  // Intentional login click: allowLoginUntil in future -> do not hide
  assert.equal(Cleaner.handleLoginModals(doc, true, now + 4000, now), 0);
  assert.equal(loginWrapper.getAttribute("data-zf-login-hidden"), null);
  assert.equal(closeClicks, 0);

  // Unsolicited login popup: dismiss & restore scroll without removing DOM node
  assert.equal(Cleaner.handleLoginModals(doc, true, 0, now), 1);
  assert.equal(loginWrapper.getAttribute("data-zf-login-hidden"), "true");
  assert.equal(closeClicks, 1);
  assert.equal(loginWrapper.removed, false);
  assert.equal(doc.documentElement.style.overflow, "");
  assert.equal(doc.body.style.overflow, "");
});

test("scanDynamicDistractions marks and unmarks ads and empty-input hot-search popovers without removing nodes", () => {
  const searchInput = createMockElement({
    tagName: "INPUT",
    className: "SearchBar-input",
    value: "",
    placeholder: "热点话题"
  });
  const hotPopover = createMockElement({
    className: "Popover-content",
    textContent: "知乎热搜 1. 某热点"
  });
  const adCard = createMockElement({
    className: "Card Pc-feedAd-container",
    textContent: "广告"
  });
  const normalAnswer = createMockElement({
    className: "Card TopstoryItem",
    children: [createMockElement({ className: "AnswerItem", textContent: "认真回答" })]
  });

  const doc = createMockDocument({
    title: "(5 条消息) 知乎问题页",
    children: [searchInput, hotPopover, adCard, normalAnswer]
  });

  const rules = {
    hideAdsAndPromos: true,
    hideSearchHotSuggestions: true,
    cleanSearchPlaceholder: true,
    hideNotifications: true,
    dismissLoginModal: true
  };

  const stats = Cleaner.scanDynamicDistractions(doc, rules, "question", { enabled: true });
  assert.equal(stats.ads, 1);
  assert.equal(stats.hotPopovers, 1);
  assert.equal(stats.titleCleaned, true);
  assert.equal(adCard.getAttribute("data-zf-hidden"), "true");
  assert.equal(adCard.removed, false);
  assert.equal(hotPopover.getAttribute("data-zf-hidden"), "true");
  assert.equal(normalAnswer.getAttribute("data-zf-hidden"), null);
  assert.equal(doc.title, "知乎问题页");

  // When user types into search box, hot-search popover unmarks (or normal autocomplete isn't blocked)
  searchInput.value = "TypeScript";
  Cleaner.scanDynamicDistractions(doc, rules, "question", { enabled: true });
  assert.equal(hotPopover.getAttribute("data-zf-hidden"), null);

  // When extension is disabled, all dynamic markers are cleared
  Cleaner.scanDynamicDistractions(doc, rules, "question", { enabled: false });
  assert.equal(adCard.getAttribute("data-zf-hidden"), null);
  assert.equal(searchInput.placeholder, "热点话题");
});

test("scanDynamicDistractions never hides QuestionAnswers-answers container or genuine List-item answers containing inline promos/videos", () => {
  const inlineMcn = createMockElement({ className: "MCNLinkCard" });
  const inlineVideo = createMockElement({ className: "ZVideoItem" });
  const genuineAnswerItem = createMockElement({
    className: "ContentItem AnswerItem",
    children: [inlineMcn, inlineVideo]
  });
  const answerListItem = createMockElement({
    className: "List-item",
    children: [genuineAnswerItem]
  });
  const embeddedAd = createMockElement({
    className: "List-item Pc-feedAd-container",
    textContent: "广告"
  });
  const answersContainer = createMockElement({
    className: "Card QuestionAnswers-answers",
    children: [answerListItem, embeddedAd]
  });

  const doc = createMockDocument({
    title: "如何评价某个技术方案？ - 知乎",
    children: [answersContainer]
  });

  const stats = Cleaner.scanDynamicDistractions(
    doc,
    { hideAdsAndPromos: true },
    "question",
    { enabled: true }
  );

  assert.equal(stats.ads, 2);
  assert.equal(answersContainer.getAttribute("data-zf-hidden"), null);
  assert.equal(answerListItem.getAttribute("data-zf-hidden"), null);
  assert.equal(genuineAnswerItem.getAttribute("data-zf-hidden"), null);
  assert.equal(inlineVideo.getAttribute("data-zf-hidden"), null);
  assert.equal(inlineMcn.getAttribute("data-zf-hidden"), "true");
  assert.equal(embeddedAd.getAttribute("data-zf-hidden"), "true");
});
