const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "content/tlevel-software-development/package.json"), "utf8"));

function read(file) {
  return fs.readFileSync(path.join(root, file), "utf8");
}

test("week catalogue activities keep interactive blocks in the bundled package", () => {
  const session = pkg.sessions.find((item) => item.id === "week-1-lesson-1");
  const ids = session.relationships.activities;
  assert.ok(ids.length >= 25 && ids.length <= 30);
  assert.equal(ids[0], "week-1-lesson-1-ex-01");
  const byId = new Map(pkg.activities.map((item) => [item.id, item]));
  const types = new Set();
  for (const id of ids) {
    const activity = byId.get(id);
    assert.ok(activity && Array.isArray(activity.blocks) && activity.blocks.length > 0, id);
    const interactive = activity.blocks.filter((block) => (
      block.type === "single-choice" ||
      block.type === "classification" ||
      block.type === "drag-drop" ||
      block.type === "short-response"
    ));
    assert.equal(interactive.length, 1, id + " should have one main interactive block");
    types.add(interactive[0].type);
  }
  assert.ok(types.has("single-choice"));
  assert.ok(types.has("classification"));
  assert.ok(types.has("short-response"));
  assert.ok(types.has("drag-drop"));
});

test("the converted T Level package keeps Foundations identity and activity ids", () => {
  assert.equal(pkg.hub.id, "tlevel-software-development");
  assert.equal(pkg.curriculum.metadata.course, "t-level-digital-software-development");
  assert.equal(pkg.version, "0.4.55");
  const foundationIds = pkg.activities
    .filter((item) => String(item.id).startsWith("foundations-"))
    .map((item) => item.id);
  assert.deepEqual(foundationIds, [
    "foundations-programming-diagnostic",
    "foundations-requirements-classification",
    "foundations-problem-decomposition",
    "foundations-data-design",
    "foundations-testing-methods"
  ]);
  assert.equal(pkg.activities[0].version, "2.0.0");
});

test("Week 1 follows the SoL teaching sequence", () => {
  const week = pkg.weeks.find((item) => item.id === "week-1");
  assert.ok(week);
  assert.equal(week.metadata.teachingWeek, 1);
  assert.equal(week.metadata.title, "Client Brief, Context and Initial Research");
  assert.deepEqual(week.relationships.sessions, [
    "week-1-lesson-1",
    "week-1-lesson-2",
    "week-1-lesson-3",
    "week-1-homework"
  ]);
  const lessonKinds = week.relationships.sessions.map((id) => {
    const session = pkg.sessions.find((item) => item.id === id);
    return session && session.metadata.kind;
  });
  assert.deepEqual(lessonKinds, ["session", "session", "session", "homework"]);
  assert.equal(pkg.sessions.find((item) => item.id === "week-1-lesson-1").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-1-lesson-2").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-1-lesson-3").metadata.status, "planned");
  assert.equal(pkg.sessions.find((item) => item.id === "week-1-homework").metadata.status, "planned");
  assert.equal(week.metadata.clientScenario.title, "Oakfield Adult Skills Hub: Client Scenario");
  assert.ok(pkg.learningOutcomes.some((item) => item.id === "lo1"));
  assert.ok(pkg.learningOutcomes.some((item) => item.id === "lo2"));
  assert.ok(pkg.learningOutcomes.some((item) => item.id === "lo3"));
});

test("Week 2 follows the SoL teaching sequence", () => {
  const week = pkg.weeks.find((item) => item.id === "week-2");
  assert.ok(week);
  assert.equal(week.metadata.teachingWeek, 2);
  assert.equal(week.metadata.title, "Emerging Technologies, Solutions and Knowledge Gaps");
  assert.deepEqual(week.relationships.sessions, [
    "week-2-lesson-1",
    "week-2-lesson-2",
    "week-2-lesson-3",
    "week-2-homework"
  ]);
  const week1 = pkg.weeks.find((item) => item.id === "week-1");
  assert.equal(week1.metadata.title, "Client Brief, Context and Initial Research");
  assert.equal(pkg.weeks.length, 22);
});

test("Week 2 taught lessons use the curated 18-exercise activity model", () => {
  let week2Total = 0;
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const session = pkg.sessions.find((item) => item.id === `week-2-lesson-${lesson}`);
    const ids = session.relationships.activities;
    assert.equal(ids.length, 18, `week-2-lesson-${lesson} count ${ids.length}`);
    week2Total += ids.length;
    assert.equal(ids[0], `week-2-lesson-${lesson}-ex-01`);
    assert.ok(ids.every((id) => id.startsWith(`week-2-lesson-${lesson}-ex-`)));
    assert.ok(!ids.some((id) => /-(retrieval|main|formative)$/.test(id)));
    // Non-contiguous IDs are intentional: retain production identity for survivors.
    assert.ok(ids.includes(`week-2-lesson-${lesson}-ex-28`), `week-2-lesson-${lesson} keeps consolidation ex-28`);
    const byId = new Map(pkg.activities.map((item) => [item.id, item]));
    const seen = new Set();
    for (const id of ids) {
      assert.ok(!seen.has(id), `duplicate ${id}`);
      seen.add(id);
      const activity = byId.get(id);
      assert.ok(activity && Array.isArray(activity.blocks) && activity.blocks.length > 0, id);
    }
  }
  const homework = pkg.sessions.find((item) => item.id === "week-2-homework");
  assert.deepEqual(homework.relationships.activities, ["week-2-homework-emerging"]);
  week2Total += homework.relationships.activities.length;
  assert.equal(week2Total, 55);
});

test("Weeks 3, 4, 6 and 15 to 22 keep retrieval, main and formative activity ids", () => {
  for (let week = 3; week <= 22; week += 1) {
    if (
      week === 5 ||
      week === 7 ||
      week === 8 ||
      week === 9 ||
      week === 10 ||
      week === 11 ||
      week === 12 ||
      week === 13 ||
      week === 14
    ) {
      continue;
    }
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const session = pkg.sessions.find((item) => item.id === `week-${week}-lesson-${lesson}`);
      assert.deepEqual(session.relationships.activities, [
        `week-${week}-lesson-${lesson}-retrieval`,
        `week-${week}-lesson-${lesson}-main`,
        `week-${week}-lesson-${lesson}-formative`
      ]);
    }
  }
});

test("Week 8 keeps the original three activity ids and adds the prototype and AI review set", () => {
  const week = pkg.weeks.find((item) => item.id === "week-8");
  assert.equal(week.metadata.status, "available");
  assert.equal(week.metadata.title, "Generative AI and Prototyping");
  const expected = {
    "week-8-lesson-1": 9,
    "week-8-lesson-2": 17,
    "week-8-lesson-3": 8
  };
  let total = 0;
  for (const [sessionId, count] of Object.entries(expected)) {
    const session = pkg.sessions.find((item) => item.id === sessionId);
    const ids = session.relationships.activities;
    assert.equal(ids.length, count, sessionId);
    assert.equal(ids[0], `${sessionId}-retrieval`);
    assert.equal(ids[1], `${sessionId}-main`);
    assert.equal(ids[2], `${sessionId}-formative`);
    total += ids.length;
  }
  const homework = pkg.sessions.find((item) => item.id === "week-8-homework");
  assert.deepEqual(homework.relationships.activities, ["week-8-homework-ai-policy"]);
  assert.equal(homework.metadata.status, "available");
  total += 1;
  assert.equal(total, 35);
  const banned = pkg.activities.find((item) => item.id === "week-8-lesson-2-retrieval");
  const labels = JSON.stringify(banned);
  assert.equal(labels.includes("never allowed"), false);
});

test("Week 9 keeps original activity ids and reaches 30 activities per lesson", () => {
  const week = pkg.weeks.find((item) => item.id === "week-9");
  assert.equal(week.metadata.status, "available");
  const expected = { "week-9-lesson-1": 30, "week-9-lesson-2": 30, "week-9-lesson-3": 30 };
  let total = 0;
  for (const [sessionId, count] of Object.entries(expected)) {
    const ids = pkg.sessions.find((item) => item.id === sessionId).relationships.activities;
    assert.equal(ids.length, count, sessionId);
    assert.equal(ids[0], `${sessionId}-retrieval`);
    assert.equal(ids[1], `${sessionId}-main`);
    assert.equal(ids[2], `${sessionId}-formative`);
    assert.ok(ids.includes(`${sessionId}-ex-04`), sessionId);
    assert.equal(ids[ids.length - 1], `${sessionId}-ex-30`);
    total += count;
  }
  assert.deepEqual(
    pkg.sessions.find((item) => item.id === "week-9-homework").relationships.activities,
    ["week-9-homework-updates"]
  );
  assert.equal(total, 90);
  assert.equal(total + 1, 91);
});

test("Week 10 keeps the original three activity ids and adds version-control decisions", () => {
  const week = pkg.weeks.find((item) => item.id === "week-10");
  assert.equal(week.metadata.status, "available");
  const expected = { "week-10-lesson-1": 12, "week-10-lesson-2": 9, "week-10-lesson-3": 8 };
  let total = 0;
  for (const [sessionId, count] of Object.entries(expected)) {
    const ids = pkg.sessions.find((item) => item.id === sessionId).relationships.activities;
    assert.equal(ids.length, count, sessionId);
    assert.equal(ids[0], `${sessionId}-retrieval`);
    assert.equal(ids[1], `${sessionId}-main`);
    assert.equal(ids[2], `${sessionId}-formative`);
    total += count;
  }
  assert.deepEqual(
    pkg.sessions.find((item) => item.id === "week-10-homework").relationships.activities,
    ["week-10-homework-last-update"]
  );
  assert.equal(total + 1, 30);
  const blob = JSON.stringify(pkg.activities.filter((item) => String(item.id).startsWith("week-10")));
  for (const banned of ["Waterfall", "RAD", "Lean methodology"]) {
    assert.equal(blob.includes(banned), false, banned);
  }
});

test("Week 11 keeps the original three activity ids and adds role decisions", () => {
  const week = pkg.weeks.find((item) => item.id === "week-11");
  assert.equal(week.metadata.status, "available");
  const expected = { "week-11-lesson-1": 8, "week-11-lesson-2": 8, "week-11-lesson-3": 8 };
  let total = 0;
  for (const [sessionId, count] of Object.entries(expected)) {
    const ids = pkg.sessions.find((item) => item.id === sessionId).relationships.activities;
    assert.equal(ids.length, count, sessionId);
    assert.equal(ids[0], `${sessionId}-retrieval`);
    assert.equal(ids[1], `${sessionId}-main`);
    assert.equal(ids[2], `${sessionId}-formative`);
    total += count;
  }
  assert.deepEqual(
    pkg.sessions.find((item) => item.id === "week-11-homework").relationships.activities,
    ["week-11-homework-job-ad"]
  );
  assert.equal(total + 1, 25);
});

test("Week 5 expanded exercises stay available with unique exercise ids", () => {
  const week = pkg.weeks.find((item) => item.id === "week-5");
  assert.equal(week.metadata.status, "available");
  assert.equal(week.metadata.title, "Scheduling, Resources, Cost and Language Choice");
  let total = 0;
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const session = pkg.sessions.find((item) => item.id === `week-5-lesson-${lesson}`);
    const ids = session.relationships.activities;
    assert.equal(ids.length, 9, `week-5-lesson-${lesson}`);
    assert.equal(ids[0], `week-5-lesson-${lesson}-ex-01`);
    assert.equal(ids[8], `week-5-lesson-${lesson}-ex-09`);
    total += ids.length;
  }
  const homework = pkg.sessions.find((item) => item.id === "week-5-homework");
  assert.deepEqual(homework.relationships.activities, ["week-5-homework-overruns"]);
  assert.equal(pkg.sessions.find((item) => item.id === "week-5-lesson-1").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-5-lesson-2").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-5-lesson-3").metadata.status, "planned");
  assert.equal(homework.metadata.status, "planned");
  total += homework.relationships.activities.length;
  assert.equal(total, 28);
});

test("Week 7 expanded exercises stay available with 18 activities per lesson", () => {
  const week = pkg.weeks.find((item) => item.id === "week-7");
  assert.equal(week.metadata.status, "available");
  assert.equal(week.metadata.title, "Process Diagrams, ERDs, Interface, Algorithms and Data Design");
  let total = 0;
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const session = pkg.sessions.find((item) => item.id === `week-7-lesson-${lesson}`);
    const ids = session.relationships.activities;
    assert.equal(ids.length, 18, `week-7-lesson-${lesson}`);
    assert.equal(ids[0], `week-7-lesson-${lesson}-ex-01`);
    assert.equal(ids[17], `week-7-lesson-${lesson}-ex-18`);
    const seen = new Set();
    for (const id of ids) {
      assert.ok(!seen.has(id), id);
      seen.add(id);
    }
    total += ids.length;
  }
  const homework = pkg.sessions.find((item) => item.id === "week-7-homework");
  assert.deepEqual(homework.relationships.activities, ["week-7-homework-critique"]);
  for (const id of ["week-7-lesson-1", "week-7-lesson-2", "week-7-lesson-3", "week-7-homework"]) {
    assert.equal(pkg.sessions.find((item) => item.id === id).metadata.status, "available", id);
  }
  const exercise = pkg.activities.find((item) => item.id === "week-7-lesson-1-ex-16");
  const blockIds = exercise.blocks.map((block) => block.id);
  assert.ok(blockIds.includes("week-7-lesson-1-ex-16-brief"));
  assert.ok(blockIds.includes("week-7-lesson-1-ex-16-plan"));
  assert.equal(new Set(blockIds).size, blockIds.length);
  total += homework.relationships.activities.length;
  assert.equal(total, 55);
});

test("bundled week status posts Weeks 1 to 14 as available", () => {
  const statuses = pkg.weeks.map((week) => [week.id, week.metadata.status, week.metadata.teachingWeek]);
  assert.equal(pkg.weeks[0].metadata.status, "available");
  assert.equal(pkg.weeks[0].id, "week-1");
  assert.equal(pkg.weeks[1].metadata.status, "available");
  assert.equal(pkg.weeks[1].id, "week-2");
  assert.equal(pkg.weeks.find((item) => item.id === "week-5").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-8").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-9").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-11").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-12").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-14").metadata.status, "available");
  for (const week of pkg.weeks) {
    const n = week.metadata.teachingWeek;
    const expected = n <= 14 ? "available" : "planned";
    assert.equal(week.metadata.status, expected, week.id + " status");
  }
  assert.equal(statuses.length, 22);
});

test("generator marks posted teaching weeks available via POSTED_TEACHING_WEEKS", () => {
  const source = read("scripts/generate-os-curriculum.py");
  assert.match(
    source,
    /POSTED_TEACHING_WEEKS\s*=\s*frozenset\(\{1,\s*2,\s*3,\s*4,\s*5,\s*6,\s*7,\s*8,\s*9,\s*10,\s*11,\s*12,\s*13,\s*14\}\)/
  );
  assert.match(source, /HELD_SESSION_IDS/);
  assert.match(source, /available" if n in POSTED_TEACHING_WEEKS else "planned"/);
});

test("session holds stay planned while Weeks 8 to 11 stay available to match live 0.4.53", () => {
  for (const id of [
    "week-1-lesson-3",
    "week-1-homework",
    "week-5-lesson-3",
    "week-5-homework",
    "week-6-lesson-3"
  ]) {
    assert.equal(pkg.sessions.find((item) => item.id === id).metadata.status, "planned", id);
  }
  assert.equal(pkg.sessions.find((item) => item.id === "week-6-lesson-1").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-6-lesson-2").metadata.status, "available");
  assert.equal(pkg.sessions.find((item) => item.id === "week-6-homework").metadata.status, "available");
  assert.equal(pkg.weeks.find((item) => item.id === "week-8").metadata.status, "available");
  for (let week = 9; week <= 11; week += 1) {
    assert.equal(pkg.weeks.find((item) => item.id === `week-${week}`).metadata.status, "available", `week-${week}`);
  }
});

test("the 22-week SoL covers Areas 1 to 3 through revision", () => {
  const week = pkg.weeks.find((item) => item.id === "week-3");
  assert.ok(week);
  assert.equal(week.metadata.teachingWeek, 3);
  assert.equal(week.metadata.title, "Business Requirements, Scope and Decomposition");
  assert.deepEqual(week.relationships.sessions, [
    "week-3-lesson-1",
    "week-3-lesson-2",
    "week-3-lesson-3",
    "week-3-homework"
  ]);
  assert.equal(pkg.weeks[0].metadata.title, "Client Brief, Context and Initial Research");
  assert.equal(pkg.weeks[21].metadata.title, "Revision 4 - Integrated Case Study, Readiness and Placement");
  assert.ok(pkg.learningOutcomes.some((item) => item.id === "lo1"));
  assert.ok(!pkg.learningOutcomes.some((item) => item.id === "os-1-1"));
  assert.equal(pkg.assignments.find((item) => item.id === "os-formative").relationships.weeks.length, 22);
});

test("T Level runtime identity uses the registered T Level course", () => {
  assert.match(read("src/config.ts"), /t-level-digital-software-development/);
  assert.match(read("js/config/app-config.js"), /t-level-digital-software-development/);
  assert.doesNotMatch(read("src/config.ts"), /ocr-level-3-it/);
});

test("CI pins the reviewed UI catalogue used by week pages", () => {
  const workflow = read(".github/workflows/pages.yml");
  assert.match(workflow, /Acerosa-learning-platform-ui[\s\S]*ref: v0\.1\.15/);
  assert.match(workflow, /learning-platform-core[\s\S]*ref: v0\.2\.26/);
  assert.match(workflow, /learning-platform-content[\s\S]*ref: v0\.1\.4/);
});

test("the live hub loads teaching content through platform.curriculum.loadLatest", () => {
  assert.match(read("src/hooks/useHubPlatform.ts"), /loadTLevelCurriculum\(platform\)/);
  assert.match(read("src/platform.ts"), /validateLearnerSafePackage/);
  assert.match(read("src/platform.ts"), /validatePackage: validateLearnerSafePackage/);
  assert.match(read("src/platform.ts"), /loadBundled/);
  assert.doesNotMatch(read("src/platform.ts"), /published_curriculum_package/);
  assert.match(read("src/activities/bootstrap.ts"), /foundationActivityFromPackage/);
  assert.match(read("js/data/foundations/catalog.js"), /__lpPublishedCurriculum/);
  assert.match(read("src/curriculum/from-package.ts"), /filter\(\(activity\) => activity.id.startsWith\("foundations-"\)\)/);
});

test("a published package change does not require the Git teaching snapshot", () => {
  const git = read("js/data/foundations/requirements-classification.js");
  const activity = pkg.activities.find((item) => item.id === "foundations-requirements-classification");
  activity.metadata.title = "Edited in Admin without a Git commit";
  assert.match(git, /Requirements Classification/);
  assert.doesNotMatch(git, /Edited in Admin without a Git commit/);
});
