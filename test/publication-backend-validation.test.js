/**
 * Hub-side gate mirroring platform.validate_curriculum_package (backend).
 *
 * Authoritative SQL (learning-platform-backend migration
 * 20260813160000_add_curriculum_publication_pipeline.sql):
 * - Collects hub, curriculum, learningOutcomes, assignments, weeks, sessions,
 *   activities, activity.blocks[].id, questions, and assets ids into one array
 * - Rejects when array_length <> count(distinct) — uniqueness is package-wide,
 *   including nested block ids (not per-activity only)
 * - Also requires document envelopes and week/session relationship integrity
 *
 * Hub @learning-platform/content validatePackage does NOT enforce package-wide
 * block id uniqueness (it indexes top-level documents and questionIds only).
 * That gap allowed 287781b to pass local validatePackage while production
 * admin_api.publish_curriculum raised PUBLICATION_VALIDATION_FAILED.
 */
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { validatePackage } = require("@learning-platform/content");

const root = path.resolve(__dirname, "..");
const packagePath = path.join(root, "content/tlevel-software-development/package.json");
const defectiveActivityPath = path.join(
  __dirname,
  "fixtures/week-9-lesson-2-ex-24-duplicate-block-id.json"
);
const DEFECTIVE_MERGE = "287781b5b3c47fc03911a508b94cb9f21d3c5c74";

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function curriculumDocumentIsValid(doc, expectedSchema) {
  return (
    isObject(doc) &&
    String(doc.schema || "") === expectedSchema &&
    String(doc.schemaVersion || "") === "0.1.0" &&
    String(doc.id || "").trim() !== "" &&
    Object.prototype.hasOwnProperty.call(doc, "version") &&
    isObject(doc.metadata) &&
    isObject(doc.relationships)
  );
}

/**
 * Faithful structural port of platform.validate_curriculum_package.
 * Returns { ok, reason } — ok false maps to PUBLICATION_VALIDATION_FAILED.
 */
function validateCurriculumPackageLikeBackend(pkg) {
  if (!isObject(pkg)) return { ok: false, reason: "package_not_object" };

  if (
    !curriculumDocumentIsValid(pkg.hub, "lp.content.hub") ||
    !curriculumDocumentIsValid(pkg.curriculum, "lp.content.curriculum")
  ) {
    return { ok: false, reason: "hub_or_curriculum_invalid" };
  }

  for (const key of [
    "learningOutcomes",
    "assignments",
    "weeks",
    "sessions",
    "activities",
    "questions",
    "assets",
  ]) {
    const value = pkg[key] == null ? [] : pkg[key];
    if (!Array.isArray(value)) return { ok: false, reason: "array_field_invalid:" + key };
  }

  const ids = [];
  const weekIds = [];
  const sessionIds = [];
  const activityIds = [];

  ids.push(pkg.hub.id, pkg.curriculum.id);

  for (const doc of pkg.learningOutcomes || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.learning-outcome")) {
      return { ok: false, reason: "learning_outcome_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
  }
  for (const doc of pkg.assignments || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.assignment")) {
      return { ok: false, reason: "assignment_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
  }
  for (const doc of pkg.weeks || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.week")) {
      return { ok: false, reason: "week_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
    weekIds.push(doc.id);
  }
  for (const doc of pkg.sessions || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.session")) {
      return { ok: false, reason: "session_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
    sessionIds.push(doc.id);
    const weekRef = String((doc.relationships && doc.relationships.week) || "").trim();
    if (weekRef && !weekIds.includes(weekRef)) {
      return { ok: false, reason: "session_week_missing:" + doc.id };
    }
  }
  for (const doc of pkg.activities || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.activity")) {
      return { ok: false, reason: "activity_invalid:" + (doc && doc.id) };
    }
    if (!Array.isArray(doc.blocks || [])) {
      return { ok: false, reason: "activity_blocks_not_array:" + doc.id };
    }
    ids.push(doc.id);
    activityIds.push(doc.id);
    for (const block of doc.blocks || []) {
      const blockId = block && block.id != null ? String(block.id).trim() : "";
      if (!blockId) return { ok: false, reason: "empty_block_id:" + doc.id };
      ids.push(blockId);
    }
  }
  for (const doc of pkg.questions || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.question")) {
      return { ok: false, reason: "question_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
  }
  for (const doc of pkg.assets || []) {
    if (!curriculumDocumentIsValid(doc, "lp.content.asset")) {
      return { ok: false, reason: "asset_invalid:" + (doc && doc.id) };
    }
    ids.push(doc.id);
  }

  if (ids.length !== new Set(ids).size) {
    const seen = new Map();
    const dups = [];
    for (const id of ids) {
      seen.set(id, (seen.get(id) || 0) + 1);
      if (seen.get(id) === 2) dups.push(id);
    }
    return { ok: false, reason: "duplicate_ids", duplicates: dups };
  }

  for (const week of pkg.weeks || []) {
    for (const ref of (week.relationships && week.relationships.sessions) || []) {
      if (!sessionIds.includes(ref)) {
        return { ok: false, reason: "week_session_missing:" + week.id + ":" + ref };
      }
    }
  }
  for (const session of pkg.sessions || []) {
    for (const ref of (session.relationships && session.relationships.activities) || []) {
      if (!activityIds.includes(ref)) {
        return { ok: false, reason: "session_activity_missing:" + session.id + ":" + ref };
      }
    }
  }

  return { ok: true, reason: null, idCount: ids.length };
}

function loadPackageAt(sha) {
  const tmp = path.join(os.tmpdir(), "tlevel-pkg-" + sha.slice(0, 8) + "-" + process.pid + ".json");
  const fd = fs.openSync(tmp, "w");
  try {
    execFileSync("git", ["show", sha + ":content/tlevel-software-development/package.json"], {
      cwd: root,
      stdio: ["ignore", fd, "pipe"],
      maxBuffer: 8 * 1024 * 1024,
    });
  } finally {
    fs.closeSync(fd);
  }
  const pkg = JSON.parse(fs.readFileSync(tmp, "utf8"));
  fs.unlinkSync(tmp);
  return pkg;
}

const current = JSON.parse(fs.readFileSync(packagePath, "utf8"));
const defectiveActivity = JSON.parse(fs.readFileSync(defectiveActivityPath, "utf8"));

test("backend-like validator rejects original 287781b package (duplicate block id)", () => {
  const defectivePkg = loadPackageAt(DEFECTIVE_MERGE);
  const result = validateCurriculumPackageLikeBackend(defectivePkg);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "duplicate_ids");
  assert.ok(
    (result.duplicates || []).includes("week-9-lesson-2-ex-24-lib"),
    "expected duplicate week-9-lesson-2-ex-24-lib, got " + JSON.stringify(result.duplicates)
  );
});

test("content validatePackage still misses the 287781b block-id collision (documents gap)", () => {
  const defectivePkg = loadPackageAt(DEFECTIVE_MERGE);
  const local = validatePackage(defectivePkg);
  assert.equal(local.valid, true, "gap: local validatePackage should still accept 287781b");
});

test("backend-like validator rejects current package when defective ex-24 activity is re-injected", () => {
  const clone = structuredClone(current);
  const index = clone.activities.findIndex((item) => item.id === "week-9-lesson-2-ex-24");
  assert.ok(index >= 0);
  clone.activities[index] = defectiveActivity;
  const result = validateCurriculumPackageLikeBackend(clone);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "duplicate_ids");
  assert.ok((result.duplicates || []).includes("week-9-lesson-2-ex-24-lib"));
});

test("corrected package passes backend-like publication structural validation", () => {
  const result = validateCurriculumPackageLikeBackend(current);
  assert.equal(result.ok, true, JSON.stringify(result));
});

test("corrected ex-24 keeps activity id, SC content, and unique block ids", () => {
  const activity = current.activities.find((item) => item.id === "week-9-lesson-2-ex-24");
  assert.ok(activity);
  assert.equal(activity.id, "week-9-lesson-2-ex-24");
  assert.equal(activity.blocks.length, 2);
  assert.equal(activity.blocks[0].type, "paragraph");
  assert.equal(activity.blocks[0].id, "week-9-lesson-2-ex-24-ctx");
  assert.equal(activity.blocks[1].type, "single-choice");
  assert.equal(activity.blocks[1].id, "week-9-lesson-2-ex-24-lib");
  assert.equal(activity.blocks[1].content.correctOptionId, "a");
  assert.equal(activity.blocks[1].content.questionId, "week-9-lesson-2-ex-24:lib");
  assert.equal(activity.blocks[1].content.sourceQuestionId, "lib");
  assert.deepEqual(
    activity.blocks[1].content.options.map((option) => option.id),
    ["a", "b", "c", "d"]
  );
});

test("catalogue scan: no package-wide id collisions and relationship integrity", () => {
  const result = validateCurriculumPackageLikeBackend(current);
  assert.equal(result.ok, true, JSON.stringify(result));

  const interactive = new Set([
    "single-choice",
    "classification",
    "drag-drop",
    "short-response",
    "reflection",
  ]);
  let progress = 0;
  let week9Progress = 0;
  const lesson = { 1: 0, 2: 0, 3: 0, homework: 0 };
  for (const activity of current.activities) {
    let units = 0;
    for (const block of activity.blocks || []) {
      if (interactive.has(block.type)) units += 1;
    }
    progress += units;
    const id = activity.id;
    if (id.startsWith("week-9-lesson-1")) lesson[1] += 1;
    else if (id.startsWith("week-9-lesson-2")) lesson[2] += 1;
    else if (id.startsWith("week-9-lesson-3")) lesson[3] += 1;
    else if (id.startsWith("week-9-homework")) lesson.homework += 1;
    if (id.startsWith("week-9-")) week9Progress += units;
  }

  assert.equal(current.version, "0.4.54");
  assert.equal(current.activities.length, 549);
  assert.equal(progress, 748);
  assert.equal(lesson[1], 30);
  assert.equal(lesson[2], 30);
  assert.equal(lesson[3], 30);
  assert.equal(lesson[1] + lesson[2] + lesson[3], 90);
  assert.equal(lesson.homework, 1);
  assert.equal(week9Progress, 96);

  for (const weekNumber of [8, 9, 10, 11]) {
    const week = current.weeks.find((item) => item.metadata && item.metadata.teachingWeek === weekNumber);
    assert.ok(week, "missing week " + weekNumber);
    assert.equal(week.metadata.status, "available");
  }
});

test("only authorised curriculum change vs 287781b is ex-24 paragraph block id", () => {
  const previous = loadPackageAt(DEFECTIVE_MERGE);
  assert.equal(previous.version, current.version);
  assert.equal(previous.activities.length, current.activities.length);

  const previousById = new Map(previous.activities.map((item) => [item.id, item]));
  const changed = [];
  for (const activity of current.activities) {
    const before = previousById.get(activity.id);
    assert.ok(before, activity.id);
    if (JSON.stringify(before) !== JSON.stringify(activity)) changed.push(activity.id);
  }
  assert.deepEqual(changed, ["week-9-lesson-2-ex-24"]);

  const before = previousById.get("week-9-lesson-2-ex-24");
  const after = current.activities.find((item) => item.id === "week-9-lesson-2-ex-24");
  assert.equal(before.blocks[1].id, "week-9-lesson-2-ex-24-lib");
  assert.equal(after.blocks[1].id, "week-9-lesson-2-ex-24-lib");
  assert.deepEqual(before.blocks[1].content, after.blocks[1].content);
  assert.equal(before.blocks[0].content.text, after.blocks[0].content.text);
  assert.equal(before.blocks[0].id, "week-9-lesson-2-ex-24-lib");
  assert.equal(after.blocks[0].id, "week-9-lesson-2-ex-24-ctx");
});
