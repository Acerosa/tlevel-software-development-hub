const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { markBlock, validatePackage, learnerSafePackage } = require("@learning-platform/content");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8")
);

const EXISTING_WEEK9 = [
  "week-9-lesson-1-retrieval",
  "week-9-lesson-1-main",
  "week-9-lesson-1-formative",
  "week-9-lesson-1-ex-04",
  "week-9-lesson-1-ex-05",
  "week-9-lesson-1-ex-06",
  "week-9-lesson-1-ex-07",
  "week-9-lesson-1-ex-08",
  "week-9-lesson-1-ex-09",
  "week-9-lesson-1-ex-10",
  "week-9-lesson-1-ex-11",
  "week-9-lesson-1-ex-12",
  "week-9-lesson-2-retrieval",
  "week-9-lesson-2-main",
  "week-9-lesson-2-formative",
  "week-9-lesson-2-ex-04",
  "week-9-lesson-2-ex-05",
  "week-9-lesson-2-ex-06",
  "week-9-lesson-2-ex-07",
  "week-9-lesson-2-ex-08",
  "week-9-lesson-2-ex-09",
  "week-9-lesson-2-ex-10",
  "week-9-lesson-2-ex-11",
  "week-9-lesson-3-retrieval",
  "week-9-lesson-3-main",
  "week-9-lesson-3-formative",
  "week-9-lesson-3-ex-04",
  "week-9-lesson-3-ex-05",
  "week-9-lesson-3-ex-06",
  "week-9-lesson-3-ex-07",
  "week-9-lesson-3-ex-08",
  "week-9-lesson-3-ex-09",
  "week-9-lesson-3-ex-10",
  "week-9-lesson-3-ex-11",
  "week-9-homework-updates"
];

test("Week 9 additive expansion keeps existing ids and versions", () => {
  assert.equal(pkg.version, "0.4.54");
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  for (const id of EXISTING_WEEK9) {
    assert.ok(byId.has(id), id);
  }
  assert.equal(byId.get("week-9-lesson-1-retrieval").version, "0.2.0");
  assert.equal(byId.get("week-9-lesson-1-ex-04").version, "0.1.0");
  assert.equal(byId.get("week-9-homework-updates").version, "0.2.0");
});

test("Week 9 lessons have 30 activities each and 56 new Equipment Hire ids", () => {
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  let lessonTotal = 0;
  const newIds = [];
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const session = pkg.sessions.find((item) => item.id === `week-9-lesson-${lesson}`);
    const ids = session.relationships.activities;
    assert.equal(ids.length, 30, session.id);
    lessonTotal += ids.length;
    for (const id of ids) {
      if (!EXISTING_WEEK9.includes(id)) newIds.push(id);
      assert.ok(byId.has(id), id);
      if (!EXISTING_WEEK9.includes(id)) {
        assert.equal(byId.get(id).version, "0.1.0", id);
      }
    }
  }
  assert.equal(lessonTotal, 90);
  assert.equal(newIds.length, 56);
  assert.ok(newIds.includes("week-9-lesson-2-ex-12"));
  assert.ok(newIds.includes("week-9-lesson-3-ex-12"));
  assert.ok(newIds.includes("week-9-lesson-1-ex-30"));
  const blob = JSON.stringify(newIds.map((id) => byId.get(id)));
  assert.match(blob, /Equipment Hire Management System/);
  assert.equal(blob.includes("\u2014"), false);
});

test("existing Week 9 formative marking still resolves after expansion", () => {
  const activity = pkg.activities.find((item) => item.id === "week-9-lesson-1-formative");
  const block = activity.blocks.find((item) => item.id === "week-9-lesson-1-formative-level");
  assert.equal(block.type, "classification");
  const result = markBlock(block, {
    "item-1": "module",
    "item-2": "integration",
    "item-3": "module",
    "item-4": "integration"
  });
  assert.equal(result.correct, true, JSON.stringify(result));
});

test("new Week 9 package validates and learner-safe strip removes keys", () => {
  const authoring = validatePackage(pkg);
  assert.equal(authoring.valid, true, JSON.stringify(authoring.issues || []).slice(0, 500));
  const safe = learnerSafePackage(structuredClone(pkg));
  assert.equal(safe.activities.length, 549);
  const sample = safe.activities.find((item) => item.id === "week-9-lesson-1-ex-15");
  const block = sample.blocks.find((item) => item.type === "single-choice");
  assert.equal("correctOptionId" in (block.content || {}), false);
});

test("catalogue totals and Week 9 progress-unit growth are explicit", () => {
  assert.equal(pkg.activities.length, 549);
  assert.equal(pkg.sessions.length, 88);
  assert.equal(pkg.weeks.length, 22);
  const interactive = new Set(["single-choice", "classification", "drag-drop", "short-response"]);
  const week9 = pkg.activities.filter((item) => String(item.id).startsWith("week-9-"));
  const progressUnits = week9.reduce(
    (sum, activity) => sum + activity.blocks.filter((block) => interactive.has(block.type)).length,
    0
  );
  assert.equal(week9.length, 91);
  assert.equal(progressUnits, 96);
});

test("Lesson 2 additive set covers TDD and BDD topics", () => {
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  const lesson2New = pkg.sessions
    .find((item) => item.id === "week-9-lesson-2")
    .relationships.activities
    .filter((id) => !EXISTING_WEEK9.includes(id));
  const blob = JSON.stringify(lesson2New.map((id) => byId.get(id))).toLowerCase();
  for (const needle of [
    "test-driven development",
    "red",
    "green",
    "refactor",
    "pytest.raises",
    "assert fizzbuzz",
    "given",
    "when",
    "then",
    "behaviour-driven development",
    "fizzbuzz",
    "does not execute"
  ]) {
    assert.ok(blob.includes(needle), `missing ${needle}`);
  }
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-13"));
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-16"));
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-18"));
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-21"));
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-22"));
  assert.ok(lesson2New.includes("week-9-lesson-2-ex-29"));
  const ex29 = byId.get("week-9-lesson-2-ex-29");
  const ex29Sc = ex29.blocks.find((block) => block.type === "single-choice");
  assert.ok(ex29Sc, "ex-29 uses accepted-answer single-choice, not a length-gated short");
  assert.equal(ex29Sc.content.correctOptionId, "b");
});

test("Week 9 additive coding snippets stay honest about non-execution", () => {
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  const newIds = pkg.sessions
    .filter((session) => /^week-9-lesson-[123]$/.test(session.id))
    .flatMap((session) => session.relationships.activities)
    .filter((id) => !EXISTING_WEEK9.includes(id));
  const withSnippet = newIds.filter((id) => {
    const text = JSON.stringify(byId.get(id)).toLowerCase();
    return (
      text.includes("interpretation only")
      || text.includes("pytest.raises")
      || text.includes("expect(apply")
      || text.includes("assert calc_")
      || text.includes("assert fizzbuzz")
      || text.includes("def calc_hire_cost")
      || text.includes("function applydurationdiscount")
      || text.includes("does not run your code")
    );
  });
  assert.ok(withSnippet.length >= 4);
  for (const id of withSnippet) {
    const text = JSON.stringify(byId.get(id)).toLowerCase();
    const honest =
      text.includes("interpretation only")
      || text.includes("does not execute")
      || text.includes("not executed");
    assert.ok(honest, `${id} must not imply live browser execution`);
  }
});
