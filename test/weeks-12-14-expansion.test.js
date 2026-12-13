const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { markBlock, validatePackage, learnerSafePackage } = require("@learning-platform/content");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

const INTERACTIVE = new Set([
  "single-choice",
  "classification",
  "drag-drop",
  "short-response"
]);

const STUB_IDS = [
  "week-12-lesson-1-retrieval",
  "week-12-lesson-1-main",
  "week-12-lesson-1-formative",
  "week-12-homework-sprint",
  "week-13-lesson-1-retrieval",
  "week-13-lesson-1-main",
  "week-13-lesson-1-formative",
  "week-13-homework-delay",
  "week-14-lesson-1-retrieval",
  "week-14-lesson-1-main",
  "week-14-lesson-1-formative",
  "week-14-homework-waste"
];

function packageWideBlockIds(packageDoc) {
  const ids = [];
  for (const activity of packageDoc.activities) {
    for (const block of activity.blocks || []) {
      ids.push(block.id);
    }
  }
  return ids;
}

test("package 0.4.55 expands Weeks 12 to 14 to 26 activities per lesson", () => {
  assert.equal(pkg.version, "0.4.55");
  assert.equal(pkg.activities.length, 756);
  assert.equal(pkg.sessions.length, 88);
  assert.equal(pkg.weeks.length, 22);

  for (const week of [12, 13, 14]) {
    assert.equal(
      pkg.weeks.find((item) => item.id === `week-${week}`).metadata.status,
      "available"
    );
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const session = pkg.sessions.find((item) => item.id === `week-${week}-lesson-${lesson}`);
      assert.equal(session.relationships.activities.length, 26, session.id);
      assert.equal(session.metadata.status, "available", session.id);
    }
    const homework = pkg.sessions.find((item) => item.id === `week-${week}-homework`);
    assert.equal(homework.relationships.activities.length, 1, homework.id);
    assert.equal(homework.metadata.status, "available", homework.id);
  }
});

test("Week 12 to 14 stub ids bump to 0.2.0 and new cards stay 0.1.0", () => {
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  for (const id of STUB_IDS) {
    assert.ok(byId.has(id), id);
    assert.equal(byId.get(id).version, "0.2.0", id);
  }
  assert.equal(byId.get("week-12-lesson-1-ex-04").version, "0.1.0");
  assert.equal(byId.get("week-13-lesson-2-ex-10").version, "0.1.0");
  assert.equal(byId.get("week-14-lesson-3-ex-26").version, "0.1.0");
});

test("homework activity ids keep the established suffixes", () => {
  assert.ok(pkg.activities.some((item) => item.id === "week-12-homework-sprint"));
  assert.ok(pkg.activities.some((item) => item.id === "week-13-homework-delay"));
  assert.ok(pkg.activities.some((item) => item.id === "week-14-homework-waste"));
});

test("package-wide and per-activity block ids are unique for Weeks 12 to 14", () => {
  const all = packageWideBlockIds(pkg);
  assert.equal(new Set(all).size, all.length, "package-wide block id collision");

  for (const activity of pkg.activities) {
    if (!/^week-1[234]-/.test(activity.id)) continue;
    const ids = (activity.blocks || []).map((block) => block.id);
    assert.equal(new Set(ids).size, ids.length, activity.id);
  }
});

test("Weeks 12 to 14 learning outcome ids remain stable", () => {
  const ids = new Set(pkg.learningOutcomes.map((item) => item.id));
  for (const id of [
    "w12-dev-ops-sec",
    "w12-tester-qa",
    "w12-agile-artefacts",
    "w13-agile",
    "w13-scaled",
    "w13-waterfall",
    "w14-rad",
    "w14-lean",
    "w14-select"
  ]) {
    assert.ok(ids.has(id), id);
  }
});

test("sample Week 12 to 14 marking remains deterministic", () => {
  const samples = [
    ["week-12-lesson-1-ex-04", "single-choice"],
    ["week-13-lesson-1-ex-04", "single-choice"],
    ["week-14-lesson-1-ex-04", "single-choice"]
  ];
  for (const [activityId, type] of samples) {
    const activity = pkg.activities.find((item) => item.id === activityId);
    assert.ok(activity, activityId);
    const block = activity.blocks.find((item) => item.type === type);
    assert.ok(block, activityId);
    const correct = markBlock(block, block.content.correctOptionId);
    assert.equal(correct.correct, true, activityId);
    const wrongId = block.content.options.find(
      (item) => item.id !== block.content.correctOptionId
    ).id;
    assert.equal(markBlock(block, wrongId).correct, false, activityId);
  }

  const classify = pkg.activities.find((item) => item.id === "week-12-lesson-1-ex-13");
  const classBlock = classify.blocks.find((item) => item.type === "classification");
  const answer = {};
  for (const item of classBlock.content.items) {
    answer[item.id] = item.correctCategoryId;
  }
  assert.equal(markBlock(classBlock, answer).correct, true);
});

test("Week 12 to 14 package validates and learner-safe strip removes keys", () => {
  const authoring = validatePackage(pkg);
  assert.equal(authoring.valid, true, JSON.stringify(authoring.issues || []).slice(0, 800));
  const safe = learnerSafePackage(structuredClone(pkg));
  assert.equal(safe.activities.length, 756);
  const sample = safe.activities.find((item) => item.id === "week-12-lesson-1-ex-04");
  const block = sample.blocks.find((item) => item.type === "single-choice");
  assert.equal("correctOptionId" in (block.content || {}), false);
});

test("Week 12 to 14 progress-unit totals are explicit", () => {
  const totals = { 12: 0, 13: 0, 14: 0 };
  for (const activity of pkg.activities) {
    const match = String(activity.id).match(/^week-(1[234])-/);
    if (!match) continue;
    const week = Number(match[1]);
    totals[week] += activity.blocks.filter((block) => INTERACTIVE.has(block.type)).length;
  }
  assert.equal(totals[12], 86);
  assert.equal(totals[13], 85);
  assert.equal(totals[14], 87);
});

test("Week 12 to 14 single-choice answers are not length outliers", () => {
  // Independent review gate: correct length / mean distractor length >= 1.35
  // or absolute advantage >= 35 characters.
  const flagged = [];
  for (const activity of pkg.activities) {
    if (!/^week-1[234]-/.test(activity.id)) continue;
    for (const block of activity.blocks || []) {
      if (block.type !== "single-choice") continue;
      const content = block.content || {};
      const correctId = content.correctOptionId;
      const options = content.options || [];
      const correct = options.find((item) => item.id === correctId);
      assert.ok(correct, activity.id);
      const distractors = options.filter((item) => item.id !== correctId);
      const mean =
        distractors.reduce((sum, item) => sum + String(item.label || "").length, 0) /
        distractors.length;
      const correctLen = String(correct.label || "").length;
      const ratio = correctLen / mean;
      const advantage = correctLen - mean;
      if (ratio >= 1.35 || advantage >= 35) {
        flagged.push(`${block.id} ratio=${ratio.toFixed(2)} adv=${advantage.toFixed(1)}`);
      }
    }
  }
  assert.deepEqual(flagged, []);
});

test("Weeks 15 to 22 remain planned", () => {
  for (let week = 15; week <= 22; week += 1) {
    assert.equal(
      pkg.weeks.find((item) => item.id === `week-${week}`).metadata.status,
      "planned"
    );
  }
});
