(function initZhihuFocusConfig(root) {
  "use strict";

  const STORAGE_KEY = "zhihuFocusSettings";
  const READING_WIDTH_MIN = 640;
  const READING_WIDTH_MAX = 1080;
  const READING_WIDTH_DEFAULT = 820;

  const RULE_CATEGORIES = [
    {
      id: "feed",
      title: "首页算法与导航黑洞",
      description: "屏蔽无止境刷屏的推荐流、热榜与冗余导航入口"
    },
    {
      id: "search",
      title: "搜索诱饵与热搜劫持",
      description: "清除搜索框热点诱导占位词与空输入时的热搜榜单"
    },
    {
      id: "reading",
      title: "侧栏与延伸推荐诱饵",
      description: "移除问题页与专栏侧栏、文末延伸推荐以及正文实体词链接"
    },
    {
      id: "commercial",
      title: "广告、盐选与强制弹窗",
      description: "清除商业推广、MCN 带货卡、知乎直答推广、App 浮窗与强制登录遮罩"
    },
    {
      id: "social",
      title: "红点通知与社交焦虑",
      description: "隐藏未读消息前缀和红点角标，按需隐藏评论区与赞同数"
    },
    {
      id: "visual",
      title: "视觉排版优化",
      description: "单栏居中专注排版与可选低饱和灰度模式"
    }
  ];

  const RULE_META = [
    {
      key: "hideHomeFeed",
      category: "feed",
      label: "隐藏首页推荐流",
      description: "在知乎首页隐藏算法推荐流，替换为极简搜索与常用入口面板。",
      quickToggle: true,
      dataAttr: "data-zf-hide-home-feed"
    },
    {
      key: "hideHotList",
      category: "feed",
      label: "隐藏热榜与榜单标签",
      description: "屏蔽知乎热榜页及顶栏热榜入口，避免被动卷入热点争议。",
      quickToggle: true,
      dataAttr: "data-zf-hide-hot-list"
    },
    {
      key: "hideNavDistractions",
      category: "feed",
      label: "精简顶部导航栏",
      description: "隐藏想法、视频、发现、知学堂、直答入口与“提问”按钮。",
      quickToggle: false,
      dataAttr: "data-zf-hide-nav-distractions"
    },
    {
      key: "cleanSearchPlaceholder",
      category: "search",
      label: "净化搜索框提示词",
      description: "将诱导点击的热点占位文本统一替换为平静的“搜索知乎...”。",
      quickToggle: false,
      dataAttr: "data-zf-clean-search-placeholder"
    },
    {
      key: "hideSearchHotSuggestions",
      category: "search",
      label: "隐藏搜索热搜榜",
      description: "输入框为空时隐藏热搜榜与猜你想搜，保留输入过程中的关键词联想。",
      quickToggle: false,
      dataAttr: "data-zf-hide-search-hot-suggestions"
    },
    {
      key: "hideSidebars",
      category: "reading",
      label: "隐藏右侧边栏",
      description: "隐藏首页、问题页、专栏页和搜索页右侧的相关推荐与创作推广栏。",
      quickToggle: true,
      dataAttr: "data-zf-hide-sidebars"
    },
    {
      key: "hideBottomRecommendations",
      category: "reading",
      label: "隐藏文末延伸推荐",
      description: "隐藏回答底部与专栏文末的“相关推荐”“更多精彩回答”卡片。",
      quickToggle: false,
      dataAttr: "data-zf-hide-bottom-recommendations"
    },
    {
      key: "neutralizeEntityWords",
      category: "reading",
      label: "纯文本化正文实体词",
      description: "去除回答和专栏中蓝色实体词的图标与跳转干扰，保留自然文本阅读。",
      quickToggle: false,
      dataAttr: "data-zf-neutralize-entity-words"
    },
    {
      key: "hideAdsAndPromos",
      category: "commercial",
      label: "屏蔽广告、盐选与直答推广",
      description: "移除信息流广告、MCN 带货商品卡、盐选会员引流与知乎直答推广卡。",
      quickToggle: true,
      dataAttr: "data-zf-hide-ads-and-promos"
    },
    {
      key: "hideFloatingClutter",
      category: "commercial",
      label: "隐藏悬浮控件与 App 引导",
      description: "隐藏 App 下载提示、底部浮条与角落反馈/扫码悬浮窗。",
      quickToggle: false,
      dataAttr: "data-zf-hide-floating-clutter"
    },
    {
      key: "dismissLoginModal",
      category: "commercial",
      label: "自动关闭强制登录弹窗",
      description: "未登录浏览时自动关闭弹出登录遮罩并恢复滚动，主动点击登录时放行。",
      quickToggle: false,
      dataAttr: "data-zf-dismiss-login-modal"
    },
    {
      key: "hideNotifications",
      category: "social",
      label: "隐藏未读消息与红点",
      description: "清除标签页标题中的“(N 条消息)”前缀并隐藏顶栏铃铛/私信红点。",
      quickToggle: false,
      dataAttr: "data-zf-hide-notifications"
    },
    {
      key: "hideComments",
      category: "social",
      label: "隐藏评论区",
      description: "隐藏回答与文章下方的评论列表及展开按钮，避免陷入评论争论。",
      quickToggle: true,
      dataAttr: "data-zf-hide-comments"
    },
    {
      key: "hideEngagementMetrics",
      category: "social",
      label: "隐藏赞同与互动数字",
      description: "弱化/隐藏赞同数、喜欢数与评论数等社交指标刺激。",
      quickToggle: false,
      dataAttr: "data-zf-hide-engagement-metrics"
    },
    {
      key: "centerReadingLayout",
      category: "visual",
      label: "单栏居中专注排版",
      description: "隐藏侧栏后自动居中并限制主内容区最大阅读宽度。",
      quickToggle: false,
      dataAttr: "data-zf-center-reading-layout"
    },
    {
      key: "grayscaleMode",
      category: "visual",
      label: "低饱和灰度模式",
      description: "为知乎页面应用灰度滤镜，降低高饱和配图与按钮的视觉诱惑。",
      quickToggle: true,
      dataAttr: "data-zf-grayscale-mode"
    }
  ];

  const DEFAULT_RULES = {
    hideHomeFeed: true,
    hideHotList: true,
    hideNavDistractions: true,
    cleanSearchPlaceholder: true,
    hideSearchHotSuggestions: true,
    hideSidebars: true,
    hideBottomRecommendations: true,
    neutralizeEntityWords: true,
    hideAdsAndPromos: true,
    hideFloatingClutter: true,
    dismissLoginModal: true,
    hideNotifications: true,
    hideComments: false,
    hideEngagementMetrics: false,
    centerReadingLayout: true,
    grayscaleMode: false
  };

  const PRESETS = {
    focus: {
      id: "focus",
      label: "极简专注",
      description: "去除首页推荐、热榜、侧栏、广告与强制弹窗，保留搜索与干净阅读。",
      rules: { ...DEFAULT_RULES }
    },
    deep: {
      id: "deep",
      label: "深度阅读",
      description: "开启全部 16 项规则，额外隐藏评论区、赞同数字并启用灰度模式。",
      rules: {
        ...DEFAULT_RULES,
        hideComments: true,
        hideEngagementMetrics: true,
        grayscaleMode: true
      }
    },
    clean: {
      id: "clean",
      label: "轻度净化",
      description: "保留首页关注/推荐与热榜入口，仅清除广告、侧栏、热搜诱饵与强弹窗。",
      rules: {
        ...DEFAULT_RULES,
        hideHomeFeed: false,
        hideHotList: false,
        hideNavDistractions: false,
        hideComments: false,
        hideEngagementMetrics: false,
        grayscaleMode: false
      }
    }
  };

  const DEFAULT_SETTINGS = {
    enabled: true,
    pauseUntil: 0,
    preset: "focus",
    readingWidth: READING_WIDTH_DEFAULT,
    customCss: "",
    rules: { ...DEFAULT_RULES }
  };

  function clampReadingWidth(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return READING_WIDTH_DEFAULT;
    }
    const rounded = Math.round(num);
    if (rounded < READING_WIDTH_MIN) return READING_WIDTH_MIN;
    if (rounded > READING_WIDTH_MAX) return READING_WIDTH_MAX;
    return rounded;
  }

  function detectPreset(rules) {
    const normalized = rules || DEFAULT_RULES;
    const presetIds = Object.keys(PRESETS);
    for (let i = 0; i < presetIds.length; i += 1) {
      const id = presetIds[i];
      const presetRules = PRESETS[id].rules;
      let matches = true;
      for (let j = 0; j < RULE_META.length; j += 1) {
        const key = RULE_META[j].key;
        if (Boolean(normalized[key]) !== Boolean(presetRules[key])) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return id;
      }
    }
    return "custom";
  }

  function normalizeSettings(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const rawRules = input.rules && typeof input.rules === "object" ? input.rules : {};
    const rules = {};

    for (let i = 0; i < RULE_META.length; i += 1) {
      const key = RULE_META[i].key;
      rules[key] = typeof rawRules[key] === "boolean" ? rawRules[key] : DEFAULT_RULES[key];
    }

    const pauseUntilNum = Number(input.pauseUntil);
    const pauseUntil = Number.isFinite(pauseUntilNum) && pauseUntilNum > 0 ? Math.floor(pauseUntilNum) : 0;

    const customCss = typeof input.customCss === "string" ? input.customCss.slice(0, 20000) : "";

    return {
      enabled: typeof input.enabled === "boolean" ? input.enabled : DEFAULT_SETTINGS.enabled,
      pauseUntil,
      preset: detectPreset(rules),
      readingWidth: clampReadingWidth(input.readingWidth),
      customCss,
      rules
    };
  }

  function isFocusActive(settings, now) {
    const normalized = settings || DEFAULT_SETTINGS;
    if (!normalized.enabled) {
      return false;
    }
    const current = typeof now === "number" ? now : Date.now();
    if (normalized.pauseUntil && normalized.pauseUntil > current) {
      return false;
    }
    return true;
  }

  function applyPreset(settings, presetId) {
    const base = normalizeSettings(settings);
    const preset = PRESETS[presetId];
    if (!preset) {
      return base;
    }
    return normalizeSettings({
      ...base,
      preset: preset.id,
      rules: { ...preset.rules }
    });
  }

  function settingsToDataset(settings, route, extra) {
    const normalized = normalizeSettings(settings);
    const opts = extra && typeof extra === "object" ? extra : {};
    const active = isFocusActive(normalized, opts.now);
    const sessionReveal = Boolean(opts.sessionReveal);
    const allowLogin = Boolean(opts.allowLogin);

    const dataset = {
      "data-zf-enabled": active ? "true" : "false",
      "data-zf-route": typeof route === "string" && route ? route : "other",
      "data-zf-session-reveal": sessionReveal ? "true" : "false",
      "data-zf-allow-login": allowLogin ? "true" : "false"
    };

    for (let i = 0; i < RULE_META.length; i += 1) {
      const rule = RULE_META[i];
      const ruleEnabled = active && Boolean(normalized.rules[rule.key]);
      dataset[rule.dataAttr] = ruleEnabled ? "true" : "false";
    }

    return dataset;
  }

  function getApi() {
    if (typeof browser !== "undefined" && browser && browser.storage) {
      return browser;
    }
    if (typeof chrome !== "undefined" && chrome && chrome.storage) {
      return chrome;
    }
    if (root && root.browser && root.browser.storage) {
      return root.browser;
    }
    if (root && root.chrome && root.chrome.storage) {
      return root.chrome;
    }
    return null;
  }

  function storageGet(area, key) {
    return new Promise((resolve, reject) => {
      try {
        const result = area.get(key, (items) => {
          const api = getApi();
          if (api && api.runtime && api.runtime.lastError) {
            reject(new Error(api.runtime.lastError.message));
            return;
          }
          resolve(items || {});
        });
        if (result && typeof result.then === "function") {
          result.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function storageSet(area, data) {
    return new Promise((resolve, reject) => {
      try {
        const result = area.set(data, () => {
          const api = getApi();
          if (api && api.runtime && api.runtime.lastError) {
            reject(new Error(api.runtime.lastError.message));
            return;
          }
          resolve();
        });
        if (result && typeof result.then === "function") {
          result.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  async function loadSettings() {
    const api = getApi();
    if (!api || !api.storage) {
      return normalizeSettings(DEFAULT_SETTINGS);
    }

    const areas = [];
    if (api.storage.sync) areas.push(api.storage.sync);
    if (api.storage.local) areas.push(api.storage.local);

    for (let i = 0; i < areas.length; i += 1) {
      try {
        const items = await storageGet(areas[i], STORAGE_KEY);
        if (items && items[STORAGE_KEY]) {
          return normalizeSettings(items[STORAGE_KEY]);
        }
      } catch (_err) {
        // Fall back to next available storage area
      }
    }

    return normalizeSettings(DEFAULT_SETTINGS);
  }

  async function saveSettings(partialOrFull) {
    const current = await loadSettings();
    const input = partialOrFull && typeof partialOrFull === "object" ? partialOrFull : {};
    const merged = normalizeSettings({
      ...current,
      ...input,
      rules: {
        ...current.rules,
        ...(input.rules && typeof input.rules === "object" ? input.rules : {})
      }
    });

    const api = getApi();
    if (!api || !api.storage) {
      return merged;
    }

    let saved = false;
    if (api.storage.sync) {
      try {
        await storageSet(api.storage.sync, { [STORAGE_KEY]: merged });
        saved = true;
      } catch (_err) {
        // Fall back to local storage below
      }
    }

    if (api.storage.local) {
      try {
        await storageSet(api.storage.local, { [STORAGE_KEY]: merged });
        saved = true;
      } catch (_err) {
        if (!saved) {
          throw _err;
        }
      }
    }

    return merged;
  }

  const exported = {
    STORAGE_KEY,
    READING_WIDTH_MIN,
    READING_WIDTH_MAX,
    READING_WIDTH_DEFAULT,
    RULE_CATEGORIES,
    RULE_META,
    DEFAULT_RULES,
    PRESETS,
    DEFAULT_SETTINGS,
    clampReadingWidth,
    detectPreset,
    normalizeSettings,
    isFocusActive,
    applyPreset,
    settingsToDataset,
    getApi,
    loadSettings,
    saveSettings
  };

  if (root) {
    root.ZhihuFocusConfig = exported;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
