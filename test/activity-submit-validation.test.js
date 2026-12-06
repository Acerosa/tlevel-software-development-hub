const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { markBlock } = require("@learning-platform/content");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

// Mirrors @learning-platform/ui TextResponse / resolveMinChars (types.ts).
const SHORT_RESPONSE_DEFAULT_MIN_CHARS = 200;
const REFLECTION_DEFAULT_MIN_CHARS = 500;

function resolveMinChars(content, fallback) {
  const configured = Number(content?.minChars || content?.minimumCharacters || 0);
  return configured > 0 ? configured : fallback;
}

/**
 * Real learner submit gate for short-response / reflection on Week pages:
 * TextResponse.save() refuses until trimmed.length >= resolveMinChars(...).
 * markBlock itself only requires non-empty text and never scores locally.
 */
function textResponseSubmitGate(block, response) {
  const content = block.content || {};
  const fallback = block.type === "reflection"
    ? REFLECTION_DEFAULT_MIN_CHARS
    : SHORT_RESPONSE_DEFAULT_MIN_CHARS;
  const min = resolveMinChars(content, fallback);
  const max = Number(content.maxChars || content.maximumCharacters || 0);
  const trimmed = String(response == null ? "" : response).trim();
  const length = trimmed.length;
  const problems = [];
  if (length < min) {
    problems.push(`below minChars: length ${length} < ${min}`);
  }
  if (max > 0 && length > max) {
    problems.push(`above maxChars: length ${length} > ${max}`);
  }
  if (min > 0 && max > 0 && min > max) {
    problems.push(`conflicting constraints: minChars ${min} > maxChars ${max}`);
  }
  const marked = markBlock(block, trimmed);
  return {
    canSave: problems.length === 0,
    problems,
    min,
    max: max || null,
    length,
    marked
  };
}

function looksLikeCodeModelAnswer(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return false;
  if (/^(if\b|assert\b|def\b|return\b|with\b|expect\s*\()/i.test(trimmed)) return true;
  if (/\breturn\s+['"]/.test(trimmed) && /%|==|!=/.test(trimmed)) return true;
  return false;
}

function looksLikeClosedShortAnswer(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return false;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return true;
  if (/^[A-Za-z0-9_./\\+-]+$/.test(trimmed) && trimmed.length <= 24) return true;
  if (trimmed.length > 0 && trimmed.length <= 12) return true;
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
  if (/^\d+(\.\d+)?$/.test(guidance)) answers.push(guidance);
  return [...new Set(answers.map((item) => item.trim()).filter(Boolean))];
}

function isAdditiveWeek9Id(id) {
  const match = String(id).match(/^week-9-lesson-([123])-ex-(\d+)$/);
  if (!match) return false;
  const lesson = Number(match[1]);
  const n = Number(match[2]);
  return lesson === 1 ? n >= 13 : n >= 12;
}

function interactiveBlock(activity) {
  return (activity.blocks || []).find((block) => (
    block.type === "single-choice"
    || block.type === "classification"
    || block.type === "drag-drop"
    || block.type === "short-response"
    || block.type === "reflection"
  ));
}

function modelResponseForBlock(block) {
  const content = block.content || {};
  if (block.type === "single-choice") {
    return content.correctOptionId;
  }
  if (block.type === "classification") {
    const values = {};
    for (const item of content.items || []) values[item.id] = item.correctCategoryId;
    return values;
  }
  if (block.type === "drag-drop") {
    return { ...(content.correct || {}) };
  }
  if (block.type === "short-response" || block.type === "reflection") {
    const models = extractModelAnswers(content);
    if (models.length) return models[0];
    // Essay / open prompts: synthesise a response that meets the UI gate.
    const min = resolveMinChars(
      content,
      block.type === "reflection" ? REFLECTION_DEFAULT_MIN_CHARS : SHORT_RESPONSE_DEFAULT_MIN_CHARS
    );
    const seed = String(content.guidance || content.placeholder || content.prompt || "learner response");
    let text = seed;
    while (text.trim().length < min) text = `${text} additional detail for the hire scenario.`;
    return text;
  }
  return null;
}

function packageFromGit(sha) {
  const raw = execFileSync(
    "git",
    ["show", `${sha}:content/tlevel-software-development/package.json`],
    { cwd: root, encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }
  );
  return JSON.parse(raw);
}

test("UI text-response gate mirrors resolveMinChars defaults", () => {
  const block = {
    type: "short-response",
    content: { prompt: "x", guidance: "hello" }
  };
  const gated = textResponseSubmitGate(block, "short");
  assert.equal(gated.min, 200);
  assert.equal(gated.canSave, false);
});

test("every additive Week 9 interactive model answer passes the real submit path", () => {
  const problems = [];
  for (const activity of pkg.activities) {
    if (!isAdditiveWeek9Id(activity.id)) continue;
    const block = interactiveBlock(activity);
    assert.ok(block, `${activity.id} missing interactive block`);
    const model = modelResponseForBlock(block);
    assert.ok(model != null && model !== "", `${activity.id} missing model response`);

    if (block.type === "short-response" || block.type === "reflection") {
      const models = extractModelAnswers(block.content || {});
      const candidates = models.length
        ? models.flatMap((item) => expandAnswerVariants(item))
          .filter((item) => looksLikeClosedShortAnswer(item) || looksLikeCodeModelAnswer(item))
        : [model];
      for (const candidate of candidates) {
        const gated = textResponseSubmitGate(block, candidate);
        if (!gated.canSave) {
          problems.push(`${activity.id}: text gate rejected ${JSON.stringify(candidate)} (${gated.problems.join("; ")})`);
        }
        if (gated.marked.complete !== true) {
          problems.push(`${activity.id}: markBlock incomplete for ${JSON.stringify(candidate)}`);
        }
      }
      // Closed code answers must not sit behind an arbitrary length gate once converted away.
      if (models.some((item) => looksLikeCodeModelAnswer(item))) {
        problems.push(`${activity.id}: still uses short-response for a closed code model answer`);
      }
    } else {
      const marked = markBlock(block, model);
      if (marked.correct !== true) {
        problems.push(`${activity.id}: markBlock did not accept model (${JSON.stringify(marked)})`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("ex-29 uses accepted-answer single-choice and marks correct/incorrect via markBlock", () => {
  const activity = pkg.activities.find((item) => item.id === "week-9-lesson-2-ex-29");
  const block = activity.blocks.find((item) => item.type === "single-choice");
  assert.ok(block);
  assert.equal(markBlock(block, "b").correct, true);
  assert.equal(markBlock(block, "a").correct, false);
  assert.equal(markBlock(block, "c").correct, false);
  assert.equal(markBlock(block, "d").correct, false);
  const labels = (block.content.options || []).map((option) => option.label).join(" ");
  assert.match(labels, /FizzBuzz/);
  assert.match(JSON.stringify(activity).toLowerCase(), /interpretation only|does not execute/);
});

test("ex-16 remains single-choice and is not length-gated", () => {
  const activity = pkg.activities.find((item) => item.id === "week-9-lesson-2-ex-16");
  const block = activity.blocks.find((item) => item.type === "single-choice");
  assert.ok(block);
  assert.equal(markBlock(block, "c").correct, true);
  assert.equal(markBlock(block, "a").correct, false);
});

test("historical regression: original ex-16 at 34a6849 fails the text-response submit gate", () => {
  const historic = packageFromGit("34a684972615479d49a43405d6fe85ec46d33d77");
  const activity = historic.activities.find((item) => item.id === "week-9-lesson-2-ex-16");
  assert.ok(activity, "historic ex-16 missing");
  const block = activity.blocks.find((item) => item.type === "short-response");
  assert.ok(block, "historic ex-16 was a short-response");
  const guidance = String(block.content.guidance || "").trim();
  assert.equal(guidance, "40");
  const gated = textResponseSubmitGate(block, guidance);
  assert.equal(gated.canSave, false);
  assert.ok(gated.problems.some((item) => item.includes("below minChars")));
  assert.ok(gated.min >= 20);
});

test("historical regression: ex-29 at 0b68c12 fails the text-response submit gate for the natural code answer", () => {
  const historic = packageFromGit("0b68c129d5c5f6827dad5391e8dc32fa1cc84c9b");
  const activity = historic.activities.find((item) => item.id === "week-9-lesson-2-ex-29");
  assert.ok(activity, "historic ex-29 missing");
  const block = activity.blocks.find((item) => item.type === "short-response");
  assert.ok(block, "historic ex-29 was a short-response");
  const natural = "if n % 15 == 0: return 'FizzBuzz'";
  assert.equal(natural.length, 33);
  const gated = textResponseSubmitGate(block, natural);
  assert.equal(gated.canSave, false);
  assert.ok(gated.problems.some((item) => item.includes("below minChars")));
  assert.equal(gated.min, 40);
  // Compact / quote variants of the same answer also fail that historic gate.
  for (const variant of expandAnswerVariants(natural)) {
    if (variant.length >= 40) continue;
    const result = textResponseSubmitGate(block, variant);
    assert.equal(result.canSave, false, variant);
  }
});

test("additive short-response constraints are internally consistent", () => {
  const problems = [];
  for (const activity of pkg.activities) {
    if (!isAdditiveWeek9Id(activity.id)) continue;
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response" && block.type !== "reflection") continue;
      const content = block.content || {};
      const min = resolveMinChars(
        content,
        block.type === "reflection" ? REFLECTION_DEFAULT_MIN_CHARS : SHORT_RESPONSE_DEFAULT_MIN_CHARS
      );
      const max = Number(content.maxChars || content.maximumCharacters || 0);
      if (max > 0 && min > max) {
        problems.push(`${activity.id}: minChars ${min} > maxChars ${max}`);
      }
      // Closed numeric / code model answers must not remain on short-response.
      for (const model of extractModelAnswers(content)) {
        if (looksLikeClosedShortAnswer(model) && /^\d+(\.\d+)?$/.test(model) && min > model.length) {
          problems.push(`${activity.id}: numeric model ${model} blocked by minChars ${min}`);
        }
        if (looksLikeCodeModelAnswer(model)) {
          problems.push(`${activity.id}: code model still on short-response (${model})`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test("read-only audit of previously published activities records length-gate risks without failing the suite", () => {
  const published = pkg.activities.filter((activity) => !isAdditiveWeek9Id(activity.id));
  assert.ok(published.length >= 493);
  const findings = [];
  const lowRiskNotes = [];
  const closedAsk = /\b(what (number|command|acronym|keyword)|enter (only )?(the )?(number|command|acronym)|type the (exact|command)|one[- ]word answer|fill in the blank)\b/i;

  for (const activity of published) {
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response" && block.type !== "reflection") continue;
      const content = block.content || {};
      const min = resolveMinChars(
        content,
        block.type === "reflection" ? REFLECTION_DEFAULT_MIN_CHARS : SHORT_RESPONSE_DEFAULT_MIN_CHARS
      );
      const max = Number(content.maxChars || content.maximumCharacters || 0);
      const prompt = String(content.prompt || "");

      if (max > 0 && min > max) {
        findings.push({
          severity: "high",
          id: activity.id,
          blockId: block.id,
          issue: `conflicting constraints minChars ${min} > maxChars ${max}`,
          min,
          max,
          prompt: prompt.slice(0, 160)
        });
      }

      for (const model of extractModelAnswers(content)) {
        if (!(looksLikeClosedShortAnswer(model) || looksLikeCodeModelAnswer(model))) continue;
        for (const variant of expandAnswerVariants(model)) {
          if (!(looksLikeClosedShortAnswer(variant) || looksLikeCodeModelAnswer(variant))) continue;
          if (variant.length < min) {
            findings.push({
              severity: "high",
              id: activity.id,
              blockId: block.id,
              issue: "documented model/variant blocked by length gate",
              variant,
              length: variant.length,
              minChars: min,
              prompt: prompt.slice(0, 160)
            });
          }
        }
      }

      if (closedAsk.test(prompt) && min >= 30) {
        findings.push({
          severity: "medium",
          id: activity.id,
          blockId: block.id,
          issue: `closed-answer style prompt with minChars ${min}`,
          min,
          prompt: prompt.slice(0, 160)
        });
      }

      if (
        !content.minChars
        && !content.minimumCharacters
        && block.type === "short-response"
        && /^Name one\b/i.test(prompt.trim())
      ) {
        lowRiskNotes.push({
          severity: "low",
          id: activity.id,
          blockId: block.id,
          issue: '"Name one..." prompt inherits default minChars 200',
          min: 200,
          prompt: prompt.slice(0, 160)
        });
      }
    }
  }

  // Persist findings for the authoring report without failing CI on legacy content.
  const outPath = path.join(root, "test", "fixtures", "published-minchars-findings.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(
    outPath,
    `${JSON.stringify({
      auditedPublishedActivities: published.length,
      highMediumCount: findings.length,
      findings,
      lowRiskNotes,
      note: "Read-only audit. High/medium = likely length-gate defects. Low = inherited default gates on brief naming prompts; not modified."
    }, null, 2)}\n`
  );
  assert.ok(Array.isArray(findings));
});
