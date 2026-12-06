const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

function guidanceCandidates(content) {
  const values = [];
  if (typeof content.guidance === "string" && content.guidance.trim()) {
    values.push(content.guidance.trim());
  }
  // Teacher-facing expected answers sometimes sit only in guidance. Also treat
  // a single-token placeholder hint such as "Blank: 40" style prompts via prompt.
  return values;
}

function looksLikeClosedShortAnswer(guidance) {
  if (!guidance) return false;
  const trimmed = guidance.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) return true;
  if (/^[A-Za-z0-9_./\\+-]+$/.test(trimmed) && trimmed.length <= 24) return true;
  // Short technical phrases without requiring a full paragraph.
  if (trimmed.length > 0 && trimmed.length <= 12) return true;
  return false;
}

test("short-response minChars never blocks the documented closed answer", () => {
  const problems = [];
  for (const activity of pkg.activities) {
    for (const block of activity.blocks || []) {
      if (block.type !== "short-response") continue;
      const content = block.content || {};
      const minChars = Number(content.minChars || content.minimumCharacters || 0);
      if (!(minChars > 0)) continue;
      const prompt = String(content.prompt || "");
      const placeholder = String(content.placeholder || "");
      for (const candidate of guidanceCandidates(content)) {
        if (!looksLikeClosedShortAnswer(candidate)) continue;
        if (candidate.length < minChars) {
          problems.push(
            `${activity.id} ${block.id}: guidance/answer ${JSON.stringify(candidate)} length ${candidate.length} < minChars ${minChars}`
          );
        }
      }
      // Catch numeric / short-token answers implied by the prompt when guidance is that token.
      const guidance = String(content.guidance || "").trim();
      if (/^\d+(\.\d+)?$/.test(guidance) && guidance.length < minChars) {
        problems.push(
          `${activity.id} ${block.id}: numeric guidance ${JSON.stringify(guidance)} shorter than minChars ${minChars}`
        );
      }
      // Placeholder patterns like "Blank: 40" — ignore ellipsis scaffolds such as "Expected: ...".
      const blankHint = placeholder.match(/^(?:Blank|Return|Expected):\s*(.+)$/i);
      if (blankHint) {
        const hint = blankHint[1].trim();
        if (
          hint
          && !/^\.+$/.test(hint)
          && looksLikeClosedShortAnswer(hint)
          && hint.length < minChars
        ) {
          problems.push(
            `${activity.id} ${block.id}: placeholder hint ${JSON.stringify(hint)} shorter than minChars ${minChars}`
          );
        }
      }
      if (/\b(only|just)\s+(enter|type|write)\s+(the\s+)?(number|value|code)\b/i.test(prompt)
        && looksLikeClosedShortAnswer(guidance)
        && guidance.length < minChars) {
        problems.push(
          `${activity.id} ${block.id}: closed prompt answer ${JSON.stringify(guidance)} shorter than minChars ${minChars}`
        );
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
      const minChars = Number(content.minChars || 0);
      const guidance = String(content.guidance || "").trim();
      if (!guidance) continue;
      // If guidance itself is a plausible saved answer, minChars must allow it.
      if (guidance.length < minChars && (looksLikeClosedShortAnswer(guidance) || guidance.length <= 40)) {
        // Allow long open prompts whose guidance is only a teaching hint shorter than minChars,
        // unless the guidance looks like the intended saved answer (closed / short).
        if (looksLikeClosedShortAnswer(guidance) || /^(Return:|Blank:|Expected:)/i.test(String(content.placeholder || ""))) {
          problems.push(`${id}: ${JSON.stringify(guidance)} vs minChars ${minChars}`);
        }
      }
      // Hard rule from review: never require more than 5 characters for a pure numeric guidance answer.
      if (/^\d+(\.\d+)?$/.test(guidance) && minChars > guidance.length) {
        problems.push(`${id}: numeric guidance ${guidance} blocked by minChars ${minChars}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});
