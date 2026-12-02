(function initZhihuFocusOptions() {
  "use strict";

  const Config = globalThis.ZhihuFocusConfig;
  if (!Config) return;

  let currentSettings = Config.normalizeSettings(Config.DEFAULT_SETTINGS);
  let toastTimer = null;

  const enabledCheckbox = document.getElementById("opt-enabled");
  const saveToast = document.getElementById("save-toast");
  const presetsContainer = document.getElementById("opt-presets");
  const widthInput = document.getElementById("opt-reading-width");
  const widthValue = document.getElementById("opt-reading-width-value");
  const categoriesContainer = document.getElementById("opt-categories");
  const customCssTextarea = document.getElementById("opt-custom-css");
  const saveCssBtn = document.getElementById("save-css-btn");
  const exportBtn = document.getElementById("export-btn");
  const importBtn = document.getElementById("import-btn");
  const importFile = document.getElementById("import-file");
  const resetBtn = document.getElementById("reset-btn");

  function showToast(message) {
    saveToast.textContent = message;
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
    }
    toastTimer = setTimeout(() => {
      saveToast.textContent = "";
    }, 2200);
  }

  function clearChildren(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function renderPresets() {
    clearChildren(presetsContainer);
    const presetIds = Object.keys(Config.PRESETS);

    for (let i = 0; i < presetIds.length; i += 1) {
      const preset = Config.PRESETS[presetIds[i]];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-card";
      if (currentSettings.preset === preset.id) {
        btn.classList.add("is-active");
      }

      const title = document.createElement("div");
      title.className = "preset-card-title";
      title.textContent = preset.label;

      const desc = document.createElement("div");
      desc.className = "preset-card-desc";
      desc.textContent = preset.description;

      btn.appendChild(title);
      btn.appendChild(desc);
      btn.addEventListener("click", async () => {
        currentSettings = Config.applyPreset(currentSettings, preset.id);
        currentSettings = await Config.saveSettings(currentSettings);
        renderAll();
        showToast(`已切换为「${preset.label}」`);
      });

      presetsContainer.appendChild(btn);
    }
  }

  function renderCategories() {
    clearChildren(categoriesContainer);

    for (let i = 0; i < Config.RULE_CATEGORIES.length; i += 1) {
      const category = Config.RULE_CATEGORIES[i];
      const rules = Config.RULE_META.filter((r) => r.category === category.id);

      const block = document.createElement("div");
      block.className = "category-block";

      const head = document.createElement("div");
      head.className = "category-head";

      const title = document.createElement("h3");
      title.className = "category-title";
      title.textContent = category.title;

      const desc = document.createElement("p");
      desc.className = "category-desc";
      desc.textContent = category.description;

      head.appendChild(title);
      head.appendChild(desc);
      block.appendChild(head);

      const list = document.createElement("div");
      list.className = "rule-list";

      for (let j = 0; j < rules.length; j += 1) {
        const meta = rules[j];
        const item = document.createElement("label");
        item.className = "rule-item";

        const info = document.createElement("div");
        const infoTitle = document.createElement("div");
        infoTitle.className = "rule-info-title";
        infoTitle.textContent = meta.label;

        const infoDesc = document.createElement("div");
        infoDesc.className = "rule-info-desc";
        infoDesc.textContent = meta.description;

        info.appendChild(infoTitle);
        info.appendChild(infoDesc);

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = Boolean(currentSettings.rules[meta.key]);
        checkbox.addEventListener("change", async () => {
          currentSettings = await Config.saveSettings({
            rules: { [meta.key]: checkbox.checked }
          });
          renderPresets();
          showToast("已保存规则");
        });

        item.appendChild(info);
        item.appendChild(checkbox);
        list.appendChild(item);
      }

      block.appendChild(list);
      categoriesContainer.appendChild(block);
    }
  }

  function renderAll() {
    enabledCheckbox.checked = Boolean(currentSettings.enabled);
    widthInput.value = String(currentSettings.readingWidth);
    widthValue.textContent = `${currentSettings.readingWidth} px`;
    customCssTextarea.value = currentSettings.customCss || "";
    renderPresets();
    renderCategories();
  }

  enabledCheckbox.addEventListener("change", async () => {
    currentSettings = await Config.saveSettings({
      enabled: enabledCheckbox.checked,
      pauseUntil: 0
    });
    showToast(currentSettings.enabled ? "专注模式已开启" : "专注模式已关闭");
  });

  widthInput.addEventListener("input", () => {
    widthValue.textContent = `${widthInput.value} px`;
  });

  widthInput.addEventListener("change", async () => {
    currentSettings = await Config.saveSettings({
      readingWidth: Number(widthInput.value)
    });
    widthValue.textContent = `${currentSettings.readingWidth} px`;
    showToast("阅读宽度已更新");
  });

  saveCssBtn.addEventListener("click", async () => {
    currentSettings = await Config.saveSettings({
      customCss: customCssTextarea.value
    });
    showToast("自定义 CSS 已保存");
  });

  exportBtn.addEventListener("click", () => {
    const json = JSON.stringify(currentSettings, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "zhihu-focus-settings.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("配置已导出");
  });

  importBtn.addEventListener("click", () => {
    importFile.click();
  });

  importFile.addEventListener("change", async () => {
    const file = importFile.files && importFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        showToast("配置文件格式无效");
        return;
      }
      const normalized = Config.normalizeSettings(parsed);
      currentSettings = await Config.saveSettings(normalized);
      renderAll();
      showToast("配置已导入并生效");
    } catch (_err) {
      showToast("导入失败：请检查 JSON 格式");
    } finally {
      importFile.value = "";
    }
  });

  resetBtn.addEventListener("click", async () => {
    currentSettings = await Config.saveSettings(Config.DEFAULT_SETTINGS);
    renderAll();
    showToast("已恢复默认设置");
  });

  Config.loadSettings().then((loaded) => {
    currentSettings = loaded;
    renderAll();
  });
})();
