(function initZhihuFocusPopup() {
  "use strict";

  const Config = globalThis.ZhihuFocusConfig;
  if (!Config) return;

  const api = Config.getApi();

  const ROUTE_LABELS = {
    home: "知乎首页",
    hot: "知乎热榜",
    follow: "我的关注",
    question: "问题详情",
    article: "专栏文章",
    search: "搜索结果",
    people: "个人主页",
    zvideo: "视频专区",
    explore: "发现页",
    other: "知乎页面"
  };

  let currentSettings = Config.normalizeSettings(Config.DEFAULT_SETTINGS);
  let activeTabId = null;
  let countdownTimer = null;

  const masterToggle = document.getElementById("master-toggle");
  const statusPill = document.getElementById("status-pill");
  const presetGrid = document.getElementById("preset-grid");
  const pauseRow = document.getElementById("pause-row");
  const resumeBtn = document.getElementById("resume-btn");
  const quickRulesEl = document.getElementById("quick-rules");
  const openOptionsBtn = document.getElementById("open-options-btn");
  const tabRouteTag = document.getElementById("tab-route-tag");
  const tabSummary = document.getElementById("tab-summary");
  const revealToggleBtn = document.getElementById("reveal-toggle-btn");

  function formatRemaining(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${String(sec).padStart(2, "0")}`;
  }

  function renderStatus() {
    const now = Date.now();
    const isPaused = Boolean(currentSettings.enabled && currentSettings.pauseUntil > now);
    const active = Config.isFocusActive(currentSettings, now);

    masterToggle.checked = Boolean(currentSettings.enabled);

    if (!currentSettings.enabled) {
      statusPill.dataset.state = "off";
      statusPill.textContent = "已关闭";
    } else if (isPaused) {
      statusPill.dataset.state = "paused";
      statusPill.textContent = `暂停中 (${formatRemaining(currentSettings.pauseUntil - now)})`;
    } else {
      statusPill.dataset.state = "active";
      statusPill.textContent = "专注中";
    }

    const pauseButtons = pauseRow.querySelectorAll("[data-pause]");
    for (let i = 0; i < pauseButtons.length; i += 1) {
      pauseButtons[i].hidden = isPaused;
    }
    resumeBtn.hidden = !isPaused;
  }

  function renderPresets() {
    while (presetGrid.firstChild) {
      presetGrid.removeChild(presetGrid.firstChild);
    }
    const presetIds = Object.keys(Config.PRESETS);
    for (let i = 0; i < presetIds.length; i += 1) {
      const preset = Config.PRESETS[presetIds[i]];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-btn";
      if (currentSettings.preset === preset.id) {
        btn.classList.add("is-active");
      }
      btn.textContent = preset.label;
      btn.title = preset.description;
      btn.addEventListener("click", async () => {
        currentSettings = Config.applyPreset(currentSettings, preset.id);
        await Config.saveSettings(currentSettings);
        renderAll();
      });
      presetGrid.appendChild(btn);
    }
  }

  function renderQuickRules() {
    while (quickRulesEl.firstChild) {
      quickRulesEl.removeChild(quickRulesEl.firstChild);
    }

    const quickRules = Config.RULE_META.filter((r) => r.quickToggle);
    for (let i = 0; i < quickRules.length; i += 1) {
      const meta = quickRules[i];
      const row = document.createElement("div");
      row.className = "rule-row";

      const label = document.createElement("span");
      label.className = "rule-label";
      label.textContent = meta.label;

      const switchLabel = document.createElement("label");
      switchLabel.className = "switch";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(currentSettings.rules[meta.key]);
      checkbox.addEventListener("change", async () => {
        currentSettings = await Config.saveSettings({
          rules: { [meta.key]: checkbox.checked }
        });
        renderPresets();
      });

      const slider = document.createElement("span");
      slider.className = "slider";

      switchLabel.appendChild(checkbox);
      switchLabel.appendChild(slider);
      row.appendChild(label);
      row.appendChild(switchLabel);
      quickRulesEl.appendChild(row);
    }
  }

  function renderAll() {
    renderStatus();
    renderPresets();
    renderQuickRules();
  }

  function sendBackgroundMessage(payload) {
    if (!api || !api.runtime || !api.runtime.sendMessage) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const res = api.runtime.sendMessage(payload, (reply) => resolve(reply || null));
        if (res && typeof res.then === "function") {
          res.then(resolve, () => resolve(null));
        }
      } catch (_err) {
        resolve(null);
      }
    });
  }

  async function queryActiveTabStatus() {
    if (!api || !api.tabs || !api.tabs.query) return;
    try {
      const tabs = await new Promise((resolve) => {
        const res = api.tabs.query({ active: true, currentWindow: true }, (list) => resolve(list || []));
        if (res && typeof res.then === "function") {
          res.then(resolve, () => resolve([]));
        }
      });
      const tab = tabs && tabs[0];
      if (!tab || !tab.id || !tab.url || !/^https:\/\/([^/]*\.)?zhihu\.com\//i.test(tab.url)) {
        tabRouteTag.textContent = "非知乎页";
        tabSummary.textContent = "当前标签页不是知乎站点，所有设置仍可预先调整并同步。";
        revealToggleBtn.hidden = true;
        return;
      }

      activeTabId = tab.id;
      const status = await new Promise((resolve) => {
        try {
          const res = api.tabs.sendMessage(tab.id, { type: "GET_PAGE_STATUS" }, (reply) =>
            resolve(reply || null)
          );
          if (res && typeof res.then === "function") {
            res.then(resolve, () => resolve(null));
          }
        } catch (_err) {
          resolve(null);
        }
      });

      if (!status) {
        tabRouteTag.textContent = "知乎页面";
        tabSummary.textContent = "页面尚在加载中，稍后刷新可查看净化统计。";
        revealToggleBtn.hidden = true;
        return;
      }

      tabRouteTag.textContent = ROUTE_LABELS[status.route] || "知乎页面";
      const total = status.stats && typeof status.stats.total === "number" ? status.stats.total : 0;
      tabSummary.textContent = status.active
        ? `当前已动态拦截 ${total} 处广告/弹窗/热搜等分神元素。`
        : "当前处于暂停或关闭状态，页面保持原始展示。";

      const canReveal = status.route === "home" || status.route === "hot";
      revealToggleBtn.hidden = !canReveal || !status.active;
      revealToggleBtn.textContent = status.sessionReveal
        ? "恢复屏蔽首页/热榜"
        : "本次临时显示首页/热榜";
    } catch (_err) {
      // Ignore tab query failure
    }
  }

  masterToggle.addEventListener("change", async () => {
    currentSettings = await Config.saveSettings({
      enabled: masterToggle.checked,
      pauseUntil: 0
    });
    renderAll();
    queryActiveTabStatus();
  });

  pauseRow.addEventListener("click", async (event) => {
    const btn = event.target.closest("[data-pause]");
    if (!btn) return;
    const minutes = Number(btn.dataset.pause) || 5;
    const reply = await sendBackgroundMessage({ type: "PAUSE_FOCUS", minutes });
    if (reply && reply.settings) {
      currentSettings = Config.normalizeSettings(reply.settings);
    } else {
      currentSettings = await Config.saveSettings({
        enabled: true,
        pauseUntil: Date.now() + minutes * 60 * 1000
      });
    }
    renderAll();
    queryActiveTabStatus();
  });

  resumeBtn.addEventListener("click", async () => {
    const reply = await sendBackgroundMessage({ type: "RESUME_FOCUS" });
    if (reply && reply.settings) {
      currentSettings = Config.normalizeSettings(reply.settings);
    } else {
      currentSettings = await Config.saveSettings({ enabled: true, pauseUntil: 0 });
    }
    renderAll();
    queryActiveTabStatus();
  });

  revealToggleBtn.addEventListener("click", async () => {
    if (!activeTabId || !api || !api.tabs) return;
    await new Promise((resolve) => {
      try {
        const res = api.tabs.sendMessage(activeTabId, { type: "TOGGLE_SESSION_REVEAL" }, () =>
          resolve()
        );
        if (res && typeof res.then === "function") {
          res.then(resolve, resolve);
        }
      } catch (_err) {
        resolve();
      }
    });
    queryActiveTabStatus();
  });

  openOptionsBtn.addEventListener("click", () => {
    if (api && api.runtime && api.runtime.openOptionsPage) {
      api.runtime.openOptionsPage();
    } else {
      sendBackgroundMessage({ type: "OPEN_OPTIONS" });
    }
    window.close();
  });

  Config.loadSettings().then((loaded) => {
    currentSettings = loaded;
    renderAll();
    queryActiveTabStatus();
  });

  countdownTimer = setInterval(() => {
    if (currentSettings.pauseUntil && currentSettings.pauseUntil > Date.now()) {
      renderStatus();
    }
  }, 1000);

  window.addEventListener("unload", () => {
    if (countdownTimer !== null) {
      clearInterval(countdownTimer);
    }
  });
})();
