const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { markBlock } = require("@learning-platform/content");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

const PRESERVED_BUMPED = [
  "week-8-lesson-1-retrieval",
  "week-8-lesson-1-main",
  "week-8-lesson-1-formative",
  "week-8-lesson-2-retrieval",
  "week-8-lesson-2-main",
  "week-8-lesson-2-formative",
  "week-8-lesson-3-retrieval",
  "week-8-lesson-3-main",
  "week-8-lesson-3-formative",
  "week-8-homework-ai-policy",
  "week-9-lesson-1-retrieval",
  "week-9-lesson-1-main",
  "week-9-lesson-1-formative",
  "week-9-lesson-2-retrieval",
  "week-9-lesson-2-main",
  "week-9-lesson-2-formative",
  "week-9-lesson-3-retrieval",
  "week-9-lesson-3-main",
  "week-9-lesson-3-formative",
  "week-9-homework-updates",
  "week-10-lesson-1-retrieval",
  "week-10-lesson-1-main",
  "week-10-lesson-1-formative",
  "week-10-lesson-2-retrieval",
  "week-10-lesson-2-main",
  "week-10-lesson-2-formative",
  "week-10-lesson-3-retrieval",
  "week-10-lesson-3-main",
  "week-10-lesson-3-formative",
  "week-10-homework-last-update",
  "week-11-lesson-1-retrieval",
  "week-11-lesson-1-main",
  "week-11-lesson-1-formative",
  "week-11-lesson-2-retrieval",
  "week-11-lesson-2-main",
  "week-11-lesson-2-formative",
  "week-11-lesson-3-retrieval",
  "week-11-lesson-3-main",
  "week-11-lesson-3-formative",
  "week-11-homework-job-ad"
];

test("package 0.4.54 keeps revised Weeks 8 to 11 activities on 0.2.0", () => {
  assert.equal(pkg.version, "0.4.54");
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  for (const id of PRESERVED_BUMPED) {
    const activity = byId.get(id);
    assert.ok(activity, id);
    assert.equal(activity.version, "0.2.0", id);
  }
});

test("reported prototype question marks the Level 3 security and deployment option correct", () => {
  const activity = pkg.activities.find((item) => item.id === "week-8-lesson-1-retrieval");
  assert.equal(activity.version, "0.2.0");
  const block = activity.blocks.find((item) => item.id === "week-8-lesson-1-retrieval-q1");
  assert.equal(block.type, "single-choice");
  assert.equal(block.content.questionId, "week-8-lesson-1-retrieval:q1");
  assert.equal(block.content.correctOptionId, "a");
  assert.match(
    block.content.options.find((item) => item.id === "a").label,
    /further security, reliability and deployment checks/i
  );
  assert.equal(
    block.content.options.find((item) => item.id === "d").label.includes("sketch"),
    false
  );

  const correct = markBlock(block, "a");
  assert.equal(correct.correct, true, JSON.stringify(correct));

  const incorrectSketchLetter = markBlock(block, "d");
  assert.equal(incorrectSketchLetter.correct, false, JSON.stringify(incorrectSketchLetter));

  const staleLegacyKey = markBlock(block, "b");
  assert.equal(staleLegacyKey.correct, false, "legacy 0.4.47 key b must not mark correct on 0.2.0");
});

test("Week 8 lesson 2 retrieval marks accountability option a, not legacy b", () => {
  const activity = pkg.activities.find((item) => item.id === "week-8-lesson-2-retrieval");
  assert.equal(activity.version, "0.2.0");
  const block = activity.blocks.find((item) => item.id === "week-8-lesson-2-retrieval-q1");
  assert.equal(block.content.correctOptionId, "a");
  assert.equal(markBlock(block, "a").correct, true);
  assert.equal(markBlock(block, "b").correct, false);
});

test("Week 9 formative classification keys exist after the version bump", () => {
  const activity = pkg.activities.find((item) => item.id === "week-9-lesson-1-formative");
  assert.equal(activity.version, "0.2.0");
  const block = activity.blocks.find((item) => item.type === "classification");
  assert.equal(block.content.questionId, "week-9-lesson-1-formative:level");
  assert.equal(block.content.items.length, 4);
  for (const item of block.content.items) {
    assert.ok(item.correctCategoryId, item.id);
  }
});
