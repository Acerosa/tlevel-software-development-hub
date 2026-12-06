const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

// Keep catalogue metadata checks here; submit-path coverage lives in
// test/activity-submit-validation.test.js (mirrors TextResponse + markBlock).

function looksLikeClosedShortAnswer(text) {
  if (!text) return false;
  const trimmed = text.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return true;
  if (/^[A-Za-z0-9_./\\+-]+$/.test(trimmed) && trimmed.length <= 24) return true;
  if (trimmed.length > 0 && trimmed.length <= 12) return true;
  return false;
}

function looksLikeCodeModelAnswer(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return false;
  if (/^(if\b|assert\b|def\b|return\b|with\b|expect\s*\()/i.test(trimmed)) return true;
  if (/\breturn\s+['"]/.test(trimmed) && /%|==|!=/.test(trimmed)) return true;
  return false;
}

function expandAnswerVariants(answer) {
  const base = String(answer || "").trim();
  const variants = new Set();
  const add = (value) => {
    const next = String(value || "").trim();
    if (next) variants.add(next);
  };
  if (!base) return [];
  add(base);
  add(base.replace(/\s+/g, " "));
  add(base.replace(/'/g, "\""));
  add(base.replace(/"/g, "'"));
  add(
    base
      .replace(/\s*%\s*/g, "%")
      .replace(/\s*==\s*/g, "==")
      .replace(/\s*:\s*/g, ": ")
      .replace(/\s+/g, " ")
  );
  return [...variants];
}

function extractModelAnswers(content) {
  const guidance = String(content.guidance || "").trim();
  const answers = [];
  if (!guidance) return answers;
  const primary = guidance.split(/\s*\(\s*or\b/i)[0].trim();
  if (looksLikeCodeModelAnswer(primary) || looksLikeClosedShortAnswer(primary)) {
    answers.push(primary);
  }
  if (looksLikeClosedShortAnswer(guidance) || looksLikeCodeModelAnswer(guidance)) {
    answers.push(guidance);
  }
  if (/^\d+(\.\d+)?$/.test(guidance)) answers.push(guidance);
  return [...new Set(answers.map((item) => item.trim()).filter(Boolean))];
}

function resolveMinChars(content, fallback = 200) {
  const configured = Number(content?.minChars || content?.minimumCharacters || 0);
  return configured > 0 ? configured : fallback;
}

test("short-response minChars never blocks documented closed or code model answers", () => {
  const problems = [];
  for (const activity of pkg.activities) {
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response" && block.type !== "reflection") continue;
      const content = block.content || {};
      const minChars = resolveMinChars(content, block.type === "reflection" ? 500 : 200);
      for (const model of extractModelAnswers(content)) {
        if (
          !looksLikeClosedShortAnswer(model)
          && !looksLikeCodeModelAnswer(model)
          && model.length > 80
        ) {
          continue;
        }
        for (const variant of expandAnswerVariants(model)) {
          if (
            (looksLikeClosedShortAnswer(variant) || looksLikeCodeModelAnswer(variant))
            && variant.length < minChars
          ) {
            problems.push(
              `${activity.id} ${block.id}: model/variant ${JSON.stringify(variant)} length ${variant.length} < minChars ${minChars}`
            );
          }
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("Week 9 hire additive shorts keep usable minChars for numeric and short technical answers", () => {
  const hireIds = pkg.sessions
    .filter((session) => /^week-9-lesson-[123]$/.test(session.id))
    .flatMap((session) => session.relationships.activities)
    .filter((id) => /ex-(1[2-9]|2\d|30)$/.test(id));
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  const problems = [];
  for (const id of hireIds) {
    const activity = byId.get(id);
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response") continue;
      const content = block.content || {};
      const minChars = resolveMinChars(content, 200);
      for (const model of extractModelAnswers(content)) {
        for (const variant of expandAnswerVariants(model)) {
          if (
            (looksLikeClosedShortAnswer(variant) || looksLikeCodeModelAnswer(variant))
            && variant.length < minChars
          ) {
            problems.push(`${id}: ${JSON.stringify(variant)} vs minChars ${minChars}`);
          }
        }
        if (looksLikeCodeModelAnswer(model)) {
          problems.push(`${id}: closed code model remains on short-response`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});
