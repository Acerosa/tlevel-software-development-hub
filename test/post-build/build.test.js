const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const zlib = require("node:zlib");

const dist = path.resolve(__dirname, "../../dist");

test("the Vite production build is a static GitHub Pages site", function () {
  assert.equal(fs.existsSync(path.join(dist, ".nojekyll")), true);
  [
    "index.html",
    "course-guide/index.html",
    "foundations/index.html",
    "foundations/programming-diagnostic/index.html",
    "foundations/requirements-classification/index.html",
    "projects/index.html",
    "week-1/index.html",
    "week-22/index.html",
    "task-1/index.html",
    "task-2/index.html",
    "task-3/index.html",
    "assessment-practice/index.html",
    "resources/index.html",
    "help/index.html",
    "js/core/theme-bootstrap.js"
  ].forEach(function (file) {
    assert.equal(fs.existsSync(path.join(dist, file)), true, file);
  });
  const home = fs.readFileSync(path.join(dist, "index.html"), "utf8");
  const diagnostic = fs.readFileSync(path.join(dist, "foundations/programming-diagnostic/index.html"), "utf8");
  assert.match(home, /type="module"/);
  assert.match(home, /assets\/[^"' >]+\.js/);
  assert.doesNotMatch(home, /main\.tsx/);
  assert.doesNotMatch(home, /\/src\/main\.tsx/);
  function collectHtml(directory, acc) {
    acc = acc || [];
    fs.readdirSync(directory).forEach(function (entry) {
      const full = path.join(directory, entry);
      if (fs.statSync(full).isDirectory()) collectHtml(full, acc);
      else if (entry === "index.html") acc.push(full);
    });
    return acc;
  }
  collectHtml(dist).forEach(function (file) {
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(html, /main\.tsx/, file + " must not reference TypeScript source");
    assert.match(html, /assets\/[^"' >]+\.js/, file + " must reference a built assets/*.js bundle");
  });
  assert.match(diagnostic, /data-activity="programming-diagnostic"/);
  assert.doesNotMatch(home + diagnostic, /express|next\/server|Server Actions/i);
  const assets = path.join(dist, "assets");
  const jsFiles = fs.readdirSync(assets).filter(function (name) { return name.endsWith(".js"); });
  const cssFiles = fs.readdirSync(assets).filter(function (name) { return name.endsWith(".css"); });
  assert.ok(jsFiles.length >= 1);
  assert.ok(cssFiles.length >= 1);
  const jsTotal = jsFiles.reduce(function (sum, name) {
    return sum + fs.statSync(path.join(assets, name)).size;
  }, 0);
  const cssTotal = cssFiles.reduce(function (sum, name) {
    return sum + fs.statSync(path.join(assets, name)).size;
  }, 0);
  const gzipTotal = jsFiles.reduce(function (sum, name) {
    return sum + zlib.gzipSync(fs.readFileSync(path.join(assets, name))).length;
  }, 0);
  // Week pages ship catalogue blocks in the bundled package (L2E-style inline
  // InteractiveActivity). Gzip stays the tighter network budget. Week 1–2
  // expanded Oakfield banks, UI practice-progress/Try-again helpers, and Core
  // Realtime/dirty handling sit under the reviewed caps below.
  // Week 7 (package 0.4.47) adds 45 activities to the inline catalogue.
  // Package 0.4.48 adds the Weeks 8 to 11 teaching sets. The authoring
  // package.json grows by about 188KB (1,344,227 to 1,536,538 bytes).
  // Previous learner JS was about 1631KB uncompressed and 356KB gzip.
  // Package 0.4.55 expands Weeks 12 to 14 from stubs to 26 activities per
  // lesson (plus homework). Authoring package.json grows to about 2.1MB;
  // learner JS is about 2170KB uncompressed and 453KB gzip. Caps raised
  // only for that catalogue growth — do not raise further without a new
  // attribution.
  assert.ok(jsTotal < 2300 * 1024, "learner JS should stay under 2300KB uncompressed, got " + jsTotal);
  assert.ok(cssTotal < 200 * 1024, "learner CSS should stay under 200KB, got " + cssTotal);
  assert.ok(gzipTotal < 480 * 1024, "learner JS gzip should stay under 480KB, got " + gzipTotal);
  assert.doesNotMatch(jsFiles.join("\n"), /xlsx/i);
  const authoring = fs.readFileSync(path.resolve(__dirname, "../../content/tlevel-software-development/package.json"), "utf8");
  assert.match(authoring, /"correctOptionId"/);
  jsFiles.forEach(function (name) {
    assert.doesNotMatch(fs.readFileSync(path.join(assets, name), "utf8"), /"correctOptionId"\s*:/);
  });
});
