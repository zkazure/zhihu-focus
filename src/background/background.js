(function initZhihuFocusBackground() {
  "use strict";

  const Config = globalThis.ZhihuFocusConfig;
  if (!Config) {
    return;
  }

  const api = Config.getApi();
  if (!api) {
    return;
  }

  const RESUME_ALARM_NAME = "zhihu-focus-resume";

  function updateBadge(settings) {
    if (!api.action) return;
    const now = Date.now();
    let text = "";
    let color = "#3730a3";

    if (!settings.enabled) {
      text = "关";
      color = "#64748b";
    } else if (settings.pauseUntil && settings.pauseUntil > now) {
      text = "暂停";
      color = "#d97706";
    }

    try {
      api.action.setBadgeText({ text });
      if (text) {
        api.action.setBadgeBackgroundColor({ color });
      }
    } catch (_err) {
      // Ignore badge errors on unsupported contexts
    }
  }

  function syncPauseAlarm(settings) {
    if (!api.alarms) return;
    const now = Date.now();
    try {
      if (settings.enabled && settings.pauseUntil && settings.pauseUntil > now) {
        api.alarms.create(RESUME_ALARM_NAME, { when: settings.pauseUntil });
      } else {
        api.alarms.clear(RESUME_ALARM_NAME);
      }
    } catch (_err) {
      // Ignore alarm errors
    }
  }

  async function refreshState() {
    const settings = await Config.loadSettings();
    if (settings.pauseUntil && settings.pauseUntil <= Date.now()) {
      const updated = await Config.saveSettings({ pauseUntil: 0 });
      updateBadge(updated);
      syncPauseAlarm(updated);
      return updated;
    }
    updateBadge(settings);
    syncPauseAlarm(settings);
    return settings;
  }

  if (api.runtime && api.runtime.onInstalled) {
    api.runtime.onInstalled.addListener(async () => {
      const current = await Config.loadSettings();
      const saved = await Config.saveSettings(current);
      updateBadge(saved);
      syncPauseAlarm(saved);
    });
  }

  if (api.runtime && api.runtime.onStartup) {
    api.runtime.onStartup.addListener(() => {
      refreshState();
    });
  }

  if (api.storage && api.storage.onChanged) {
    api.storage.onChanged.addListener((changes) => {
      if (changes && changes[Config.STORAGE_KEY] && changes[Config.STORAGE_KEY].newValue) {
        const next = Config.normalizeSettings(changes[Config.STORAGE_KEY].newValue);
        updateBadge(next);
        syncPauseAlarm(next);
      }
    });
  }

  if (api.alarms && api.alarms.onAlarm) {
    api.alarms.onAlarm.addListener(async (alarm) => {
      if (!alarm || alarm.name !== RESUME_ALARM_NAME) return;
      const saved = await Config.saveSettings({ pauseUntil: 0 });
      updateBadge(saved);
      syncPauseAlarm(saved);
    });
  }

  if (api.commands && api.commands.onCommand) {
    api.commands.onCommand.addListener(async (command) => {
      if (command !== "toggle-focus") return;
      const current = await Config.loadSettings();
      const now = Date.now();
      const isPaused = Boolean(current.enabled && current.pauseUntil && current.pauseUntil > now);
      const next = isPaused
        ? await Config.saveSettings({ enabled: true, pauseUntil: 0 })
        : await Config.saveSettings({ enabled: !current.enabled, pauseUntil: 0 });
      updateBadge(next);
      syncPauseAlarm(next);
    });
  }

  if (api.runtime && api.runtime.onMessage) {
    api.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || typeof message.type !== "string") return false;

      if (message.type === "OPEN_OPTIONS") {
        if (api.runtime.openOptionsPage) {
          api.runtime.openOptionsPage();
        }
        sendResponse({ ok: true });
        return false;
      }

      if (message.type === "PAUSE_FOCUS") {
        const minutes = Math.max(1, Math.min(180, Number(message.minutes) || 5));
        const pauseUntil = Date.now() + minutes * 60 * 1000;
        Config.saveSettings({ enabled: true, pauseUntil })
          .then((saved) => {
            updateBadge(saved);
            syncPauseAlarm(saved);
            sendResponse({ ok: true, settings: saved });
          })
          .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
      }

      if (message.type === "RESUME_FOCUS") {
        Config.saveSettings({ enabled: true, pauseUntil: 0 })
          .then((saved) => {
            updateBadge(saved);
            syncPauseAlarm(saved);
            sendResponse({ ok: true, settings: saved });
          })
          .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
      }

      if (message.type === "TOGGLE_ENABLED") {
        Config.loadSettings()
          .then((current) =>
            Config.saveSettings({ enabled: !current.enabled, pauseUntil: 0 })
          )
          .then((saved) => {
            updateBadge(saved);
            syncPauseAlarm(saved);
            sendResponse({ ok: true, settings: saved });
          })
          .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
      }

      return false;
    });
  }

  refreshState();
})();
