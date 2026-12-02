const test = require("node:test");
const assert = require("node:assert/strict");
const Config = require("../src/shared/config");

test("DEFAULT_SETTINGS has 16 rules and expected defaults", () => {
  assert.equal(Config.RULE_META.length, 16);
  assert.equal(Config.DEFAULT_SETTINGS.enabled, true);
  assert.equal(Config.DEFAULT_SETTINGS.preset, "focus");
  assert.equal(Config.DEFAULT_SETTINGS.readingWidth, 820);

  // Core 13 rules enabled by default
  assert.equal(Config.DEFAULT_SETTINGS.rules.hideHomeFeed, true);
  assert.equal(Config.DEFAULT_SETTINGS.rules.hideHotList, true);
  assert.equal(Config.DEFAULT_SETTINGS.rules.dismissLoginModal, true);
  assert.equal(Config.DEFAULT_SETTINGS.rules.centerReadingLayout, true);

  // Optional 3 rules disabled by default
  assert.equal(Config.DEFAULT_SETTINGS.rules.hideComments, false);
  assert.equal(Config.DEFAULT_SETTINGS.rules.hideEngagementMetrics, false);
  assert.equal(Config.DEFAULT_SETTINGS.rules.grayscaleMode, false);
});

test("normalizeSettings clamps readingWidth and preserves valid values", () => {
  const tooSmall = Config.normalizeSettings({ readingWidth: 200 });
  assert.equal(tooSmall.readingWidth, Config.READING_WIDTH_MIN);

  const tooLarge = Config.normalizeSettings({ readingWidth: 2400 });
  assert.equal(tooLarge.readingWidth, Config.READING_WIDTH_MAX);

  const valid = Config.normalizeSettings({
    enabled: false,
    readingWidth: 760,
    pauseUntil: 1234567,
    customCss: ".a { display: none; }",
    rules: { hideComments: true }
  });

  assert.equal(valid.enabled, false);
  assert.equal(valid.readingWidth, 760);
  assert.equal(valid.pauseUntil, 1234567);
  assert.equal(valid.rules.hideComments, true);
  assert.equal(valid.rules.hideHomeFeed, true);
  assert.equal(valid.preset, "custom");
});

test("applyPreset switches rule sets and detectPreset identifies presets", () => {
  const deep = Config.applyPreset(Config.DEFAULT_SETTINGS, "deep");
  assert.equal(deep.preset, "deep");
  assert.equal(deep.rules.hideComments, true);
  assert.equal(deep.rules.hideEngagementMetrics, true);
  assert.equal(deep.rules.grayscaleMode, true);
  assert.equal(Config.detectPreset(deep.rules), "deep");

  const clean = Config.applyPreset(deep, "clean");
  assert.equal(clean.preset, "clean");
  assert.equal(clean.rules.hideHomeFeed, false);
  assert.equal(clean.rules.hideHotList, false);
  assert.equal(clean.rules.hideAdsAndPromos, true);
  assert.equal(Config.detectPreset(clean.rules), "clean");
});

test("isFocusActive respects enabled flag and pauseUntil expiration", () => {
  const now = 1_700_000_000_000;
  assert.equal(Config.isFocusActive({ enabled: false, pauseUntil: 0 }, now), false);
  assert.equal(Config.isFocusActive({ enabled: true, pauseUntil: now + 60_000 }, now), false);
  assert.equal(Config.isFocusActive({ enabled: true, pauseUntil: now - 1 }, now), true);
  assert.equal(Config.isFocusActive({ enabled: true, pauseUntil: 0 }, now), true);
});

test("settingsToDataset maps enabled state, route, and all 16 rule attributes", () => {
  const now = 1_700_000_000_000;
  const activeDataset = Config.settingsToDataset(Config.DEFAULT_SETTINGS, "question", {
    now,
    sessionReveal: false,
    allowLogin: false
  });
  assert.equal(activeDataset["data-zf-enabled"], "true");
  assert.equal(activeDataset["data-zf-route"], "question");
  assert.equal(activeDataset["data-zf-session-reveal"], "false");
  assert.equal(activeDataset["data-zf-allow-login"], "false");
  assert.equal(activeDataset["data-zf-hide-sidebars"], "true");
  assert.equal(activeDataset["data-zf-hide-comments"], "false");

  const pausedDataset = Config.settingsToDataset(
    { ...Config.DEFAULT_SETTINGS, pauseUntil: now + 10_000 },
    "home",
    { now }
  );
  assert.equal(pausedDataset["data-zf-enabled"], "false");
  assert.equal(pausedDataset["data-zf-hide-home-feed"], "false");
});
