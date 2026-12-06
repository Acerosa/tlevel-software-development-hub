const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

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
  if (/^assert\s+\w+/i.test(trimmed)) return true;
  return false;
}

function expandAnswerVariants(answer) {
  const base = String(answer || "").trim();
  const variants = new Set();
  if (!base) return [];
  const add = (value) => {
    const next = String(value || "").trim();
    if (next) variants.add(next);
  };
  add(base);
  add(base.replace(/\s+/g, " "));
  add(base.replace(/'/g, "\""));
  add(base.replace(/"/g, "'"));
  // Compact Python comparison / modulo spacing learners often type.
  add(
    base
      .replace(/\s*%\s*/g, "%")
      .replace(/\s*==\s*/g, "==")
      .replace(/\s*!=\s*/g, "!=")
      .replace(/\s*:\s*/g, ": ")
      .replace(/\s+/g, " ")
  );
  add(base.replace(/\s*%\s*/g, " % ").replace(/\s+/g, " "));
  return [...variants];
}

function extractModelAnswers(content) {
  const guidance = String(content.guidance || "").trim();
  const placeholder = String(content.placeholder || "").trim();
  const answers = [];

  if (!guidance && !placeholder) return answers;

  if (guidance) {
    // Primary model before parenthetical alternatives: "... (or equivalent...)"
    const primary = guidance.split(/\s*\(\s*or\b/i)[0].trim();
    // Also support "Accepted forms include: a; b; c."
    const acceptedList = guidance.match(/Accepted forms include:\s*(.+?)(?:\. Place|\.\s+[A-Z]|$)/i);
    if (acceptedList) {
      for (const part of acceptedList[1].split(/\s*;\s*/)) {
        const cleaned = part.replace(/^or\s+/i, "").trim();
        if (cleaned) answers.push(cleaned);
      }
    }
    if (looksLikeCodeModelAnswer(primary) || looksLikeClosedShortAnswer(primary)) {
      answers.push(primary);
    }
    if (looksLikeClosedShortAnswer(guidance) || looksLikeCodeModelAnswer(guidance)) {
      answers.push(guidance);
    }
    // Only treat a bare number as the whole model answer when guidance is that number alone.
    if (/^\d+(\.\d+)?$/.test(guidance)) {
      answers.push(guidance);
    }
  }

  const blankHint = placeholder.match(/^(?:Blank|Return|Expected):\s*(.+)$/i);
  if (blankHint) {
    const hint = blankHint[1].trim();
    if (hint && !/^\.+$/.test(hint)) answers.push(hint);
  }

  // Deduplicate while preserving order.
  return [...new Set(answers.map((item) => item.trim()).filter(Boolean))];
}

test("short-response minChars never blocks documented model answers or accepted variants", () => {
  const problems = [];
  for (const activity of pkg.activities) {
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response" && block.type !== "reflection") continue;
      const content = block.content || {};
      const minChars = Number(content.minChars || content.minimumCharacters || 0);
      if (!(minChars > 0)) continue;

      for (const model of extractModelAnswers(content)) {
        // Skip long teaching-hint paragraphs that are not themselves submitable answers.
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

test("Week 9 hire additive shorts keep usable minChars for numeric, code and short technical answers", () => {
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
      const minChars = Number(content.minChars || 0);
      if (!(minChars > 0)) continue;
      const models = extractModelAnswers(content);
      for (const model of models) {
        for (const variant of expandAnswerVariants(model)) {
          if (
            (looksLikeClosedShortAnswer(variant) || looksLikeCodeModelAnswer(variant))
            && variant.length < minChars
          ) {
            problems.push(`${id}: ${JSON.stringify(variant)} vs minChars ${minChars}`);
          }
        }
      }
      const guidance = String(content.guidance || "").trim();
      if (/^\d+(\.\d+)?$/.test(guidance) && minChars > guidance.length) {
        problems.push(`${id}: numeric guidance ${guidance} blocked by minChars ${minChars}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("regression: FizzBuzz written model answers are not blocked by minChars", () => {
  const activity = pkg.activities.find((item) => item.id === "week-9-lesson-2-ex-29");
  assert.ok(activity);
  const block = activity.blocks.find((item) => item.type === "short-response");
  const minChars = Number(block.content.minChars || 0);
  const variants = [
    "if n % 15 == 0: return 'FizzBuzz'",
    'if n % 15 == 0: return "FizzBuzz"',
    "if n%15==0: return 'FizzBuzz'",
    "if n % 3 == 0 and n % 5 == 0: return 'FizzBuzz'"
  ];
  for (const variant of variants) {
    assert.ok(
      variant.length >= minChars,
      `${JSON.stringify(variant)} length ${variant.length} < minChars ${minChars}`
    );
  }
});
