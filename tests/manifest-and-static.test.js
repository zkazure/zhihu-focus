const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT_DIR = path.resolve(__dirname, "..");

function walkFiles(dirPath, exts) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, exts));
    } else if (!exts || exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

test("manifest.json conforms to Firefox Manifest V3 requirements and references existing files", () => {
  const manifestPath = path.join(ROOT_DIR, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.browser_specific_settings && manifest.browser_specific_settings.gecko);
  assert.ok(manifest.browser_specific_settings.gecko.id);
  assert.equal(manifest.browser_specific_settings.gecko.strict_min_version, "140.0");
  assert.deepEqual(
    manifest.browser_specific_settings.gecko.data_collection_permissions,
    { required: ["none"] }
  );

  assert.ok(Array.isArray(manifest.background.scripts) && manifest.background.scripts.length > 0);
  assert.equal(manifest.background.service_worker, undefined);

  const referencedPaths = [
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon),
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...manifest.background.scripts,
    ...manifest.content_scripts.flatMap((cs) => [...(cs.css || []), ...(cs.js || [])])
  ];

  for (const rel of referencedPaths) {
    const full = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(full), `Missing manifest-referenced file: ${rel}`);
  }
});

test("all PNG icons have valid PNG signatures and exact expected dimensions", () => {
  const sizes = [16, 32, 48, 96, 128];
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  for (const size of sizes) {
    const iconPath = path.join(ROOT_DIR, "icons", `icon-${size}.png`);
    const buf = fs.readFileSync(iconPath);
    assert.ok(buf.subarray(0, 8).equals(pngSig), `Invalid PNG signature for ${iconPath}`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, size);
    assert.equal(height, size);
  }
});

test("CSS files have balanced curly braces", () => {
  const cssFiles = walkFiles(path.join(ROOT_DIR, "src"), [".css"]);
  assert.ok(cssFiles.length >= 3);

  for (const file of cssFiles) {
    const content = fs.readFileSync(file, "utf8");
    let depth = 0;
    for (const ch of content) {
      if (ch === "{") depth += 1;
      if (ch === "}") depth -= 1;
      assert.ok(depth >= 0, `Unexpected closing brace in ${file}`);
    }
    assert.equal(depth, 0, `Unbalanced braces in ${file}`);
  }
});

test("src/ contains no unsafe DOM or dynamic code execution sinks", () => {
  const srcFiles = walkFiles(path.join(ROOT_DIR, "src"), [".js", ".html"]);
  const forbiddenPatterns = [
    /\binnerHTML\b/,
    /\bouterHTML\b/,
    /\bdocument\.write\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/
  ];

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${path.relative(ROOT_DIR, file)}`
      );
    }
  }
});

test("focus.css avoids layout-breaking selectors and keeps answer/article layout intact", () => {
  const css = fs.readFileSync(path.join(ROOT_DIR, "src/content/focus.css"), "utf8");

  assert.equal(/\.Post-Main\s*\{[^}]*display\s*:\s*flex/s.test(css), false);
  assert.equal(css.includes('[class*="MoreAnswers"]'), false);
  assert.equal(css.includes('[class*="SideColumn"]'), false);
  assert.equal(css.includes('[class*="count"]'), false);
  assert.equal(/\.VoteButton[\s\S]*?font-size:\s*0/.test(css), false);

  assert.equal(/html\[data-zf-enabled="true"\]\[data-zf-grayscale-mode="true"\]\s*\{/.test(css), false);
  assert.ok(
    css.includes('html[data-zf-enabled="true"][data-zf-grayscale-mode="true"]::after') &&
      css.includes("backdrop-filter: grayscale(100%)")
  );

  assert.ok(
    css.includes(
      'html[data-zf-enabled="true"][data-zf-hide-sidebars="true"][data-zf-center-reading-layout="true"] .Question-mainColumn'
    )
  );
  assert.ok(css.includes("min-width: 0 !important"));
  assert.ok(css.includes(".Question-mainColumn .ContentItem-actions.is-fixed"));
});
