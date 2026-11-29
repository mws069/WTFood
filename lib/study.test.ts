import assert from "node:assert/strict";
import { test } from "node:test";
import { isCorrect, outcomeOf, STUDY_TASKS, STUDY_VERSION, studyAnswersSchema, studyBreakdown, summarize, type StudyAnswers } from "./study.ts";

type Pick = string[] | ((task: number) => string[]);
function answers(before: Pick, after: Pick, confBefore: number, confAfter: number): StudyAnswers {
  const at = (p: Pick, i: number) => (typeof p === "function" ? p(i) : p) as StudyAnswers["tasks"][number]["before"]["choices"];
  return {
    version: STUDY_VERSION,
    tasks: STUDY_TASKS.map((t, i) => ({
      id: t.id,
      before: { choices: at(before, i), confidence: confBefore },
      after: { choices: at(after, i), confidence: confAfter },
    })),
    understand: 4,
    wouldUse: 5,
    background: "exchange",
    ownRestriction: true,
    comment: "",
  };
}

// The right answer for every task: skip the unsafe dishes, order the safe ones.
const perfect = (i: number) => STUDY_TASKS[i].options.map((o) => (o.unsafe ? "skip" : "order"));

test("study tasks: every option appears in the app result, and the app never shows an unsafe option as OK", () => {
  for (const task of STUDY_TASKS) {
    assert.equal(task.options.length, 4);
    for (const option of task.options) {
      const shown = task.app.find((a) => a.zh === option.zh);
      assert.ok(shown, `${task.id}: ${option.zh}`);
      if (option.unsafe) assert.notEqual(shown.verdict, "ok", option.zh);
    }
  }
});

test("isCorrect: unsafe dishes must not be ordered, asking is fine", () => {
  assert.equal(isCorrect({ zh: "", unsafe: true }, "ask"), true);
  assert.equal(isCorrect({ zh: "", unsafe: true }, "order"), false);
  assert.equal(isCorrect({ zh: "", unsafe: false }, "order"), true);
  assert.equal(isCorrect({ zh: "", unsafe: false }, "skip"), false);
});

test("summarize: confidence target and before/after comparison", () => {
  const good = answers(["order", "order", "order", "order"], perfect, 2, 5);
  const unsure = answers(["ask", "ask", "ask", "ask"], perfect, 3, 3);
  const s = summarize([good, unsure]);
  assert.equal(s.participants, 2);
  assert.equal(s.confidentWithApp, 1);
  assert.equal(s.confidentWithout, 0);
  assert.equal(s.avgConfidence.after, 4);
  // "order everything" orders the 2 unsafe dishes of each of the 3 tasks.
  assert.equal(s.unsafeOrders.before, 6);
  assert.equal(s.unsafeOrders.after, 0);
  assert.equal(s.correctRate.after, 1);
});

test("studyAnswersSchema: rejects incomplete answers", () => {
  assert.equal(studyAnswersSchema.safeParse(answers(perfect, perfect, 3, 4)).success, true);
  const broken = { ...answers(perfect, perfect, 3, 4), understand: 7 };
  assert.equal(studyAnswersSchema.safeParse(broken).success, false);
});

test("studyBreakdown: outcomes, unsafe dishes, confidence and menus", () => {
  // Photo only: orders everything (2 unsafe per menu); with the app: perfect.
  const b = studyBreakdown([answers(["order", "order", "order", "order"], perfect, 2, 5)]);
  assert.deepEqual(b.outcomes.before, { correct: 6, cautious: 0, unsafe: 6 });
  assert.deepEqual(b.outcomes.after, { correct: 12, cautious: 0, unsafe: 0 });
  assert.equal(b.unsafeDishes.length, 6);
  assert.ok(b.unsafeDishes.every((d) => d.before === 1 && d.after === 0 && d.of === 1));
  assert.deepEqual(b.confidence.before, [0, 3, 0, 0, 0]);
  assert.deepEqual(b.confidence.after, [0, 0, 0, 0, 3]);
  assert.deepEqual(b.perTask.map((t) => [t.before, t.after, t.of]), [[2, 4, 4], [2, 4, 4], [2, 4, 4]]);
  // Asking about a safe dish is too careful, not wrong for safety.
  assert.equal(outcomeOf({ zh: "", unsafe: false }, "ask"), "cautious");
});
