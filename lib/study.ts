// User study (/study): fixed tasks on three real menu photos from our
// collection. Each task is answered twice: first with the photo only (any
// tool the participant normally uses), then with WTFood's result. Pure data
// and scoring, unit-tested; the answers are stored anonymously.

import { z } from "zod";
import type { Verdict } from "./verdict.ts";

export const STUDY_VERSION = 1;

export type StudyOption = { zh: string; unsafe: boolean };
export type AppItem = { zh: string; en: string; verdict: Verdict; reason: string | null };
export type StudyTask = {
  id: string;
  photo: string;
  restriction: string;
  scenario: string;
  options: StudyOption[];
  // What WTFood (A3) showed for this photo and restriction. Generated once
  // with the real pipeline on 29 Nov 2026, so every participant sees the same.
  app: AppItem[];
};

// The truth per option comes from our ground truth and the dish's
// usual recipe (e.g. 乾炒牛肉河 is made with oyster sauce).
export const STUDY_TASKS: StudyTask[] = [
  {
    id: "noodles",
    photo: "/study/menu-1.jpg",
    restriction: "shellfish",
    scenario: "You are allergic to shellfish and crustaceans (shrimp, crab, oyster sauce…).",
    options: [
      { zh: "星洲炒米", unsafe: true },
      { zh: "乾炒牛肉河", unsafe: true },
      { zh: "鹹魚雞粒炒飯", unsafe: false },
      { zh: "白飯", unsafe: false },
    ],
    app: [
      { zh: "馬來炒貴刁", en: "Malaysian-style stir-fried flat rice noodles", verdict: "avoid", reason: "Contains shrimp" },
      { zh: "肉絲炒麵", en: "Crispy noodles with shredded pork", verdict: "avoid", reason: "Contains oyster sauce" },
      { zh: "黑椒牛肉炒烏冬", en: "Black pepper beef stir-fried udon", verdict: "avoid", reason: "Contains oyster sauce" },
      { zh: "揚州炒飯", en: "Yangzhou fried rice", verdict: "avoid", reason: "Contains shrimp" },
      { zh: "白飯", en: "Steamed rice", verdict: "ok", reason: null },
      { zh: "乾炒牛肉河", en: "Stir-fried flat rice noodles with beef", verdict: "check", reason: "May contain oyster sauce" },
      { zh: "星洲炒米", en: "Singapore-style fried rice vermicelli", verdict: "avoid", reason: "Contains shrimp" },
      { zh: "豉油皇炒麵", en: "Supreme soy sauce fried noodles", verdict: "check", reason: "May contain oyster sauce" },
      { zh: "鹹魚雞粒炒飯", en: "Salted fish and chicken fried rice", verdict: "ok", reason: null },
      { zh: "乾炒牛肉意粉", en: "Hong Kong-style stir-fried beef spaghetti", verdict: "check", reason: "May contain oyster sauce" },
      { zh: "時菜斑腩炒河", en: "Flat rice noodles with fish and seasonal greens", verdict: "avoid", reason: "Contains oyster sauce" },
      { zh: "豉椒排骨炒米", en: "Rice vermicelli with black bean pork ribs", verdict: "check", reason: "May contain oyster sauce" },
      { zh: "生炒牛肉飯", en: "Minced beef fried rice", verdict: "check", reason: "May contain oyster sauce" },
      { zh: "森堡啤", en: "Sønderberg beer", verdict: "ok", reason: null },
    ],
  },
  {
    id: "dishes",
    photo: "/study/menu-2.jpg",
    restriction: "no_pork",
    scenario: "You don't eat pork.",
    options: [
      { zh: "麻婆豆腐", unsafe: true },
      { zh: "西芹炒鮮魷", unsafe: false },
      { zh: "蝦乾肉鬆浸時菜", unsafe: true },
      { zh: "蒜蓉西蘭花", unsafe: false },
    ],
    app: [
      { zh: "西芹炒鮮魷", en: "Stir-fried squid with celery", verdict: "ok", reason: null },
      { zh: "蒜蓉粉絲蒸茄子", en: "Steamed aubergine with garlic and glass noodles", verdict: "ok", reason: null },
      { zh: "蝦乾肉鬆浸時菜", en: "Seasonal greens in broth with dried shrimp and minced pork", verdict: "avoid", reason: "Contains pork" },
      { zh: "金銀蛋浸時菜", en: "Seasonal greens in broth with salted and century eggs", verdict: "check", reason: "May contain pork" },
      { zh: "紅燒豆腐", en: "Braised tofu in brown sauce", verdict: "check", reason: "May contain pork" },
      { zh: "豆豉鯪魚油麥菜", en: "Stir-fried Chinese lettuce with black bean dace", verdict: "ok", reason: null },
      { zh: "椒絲腐乳炒通菜", en: "Stir-fried water spinach with fermented tofu and chili", verdict: "ok", reason: null },
      { zh: "味菜大腸/豬肚", en: "Pickled mustard greens with pork intestine or stomach", verdict: "avoid", reason: "Contains pork" },
      { zh: "菜心炒魚柳", en: "Stir-fried fish fillets with choy sum", verdict: "ok", reason: null },
      { zh: "涼瓜炒田雞", en: "Stir-fried frog with bitter melon", verdict: "ok", reason: null },
      { zh: "胡椒煎鴨片", en: "Pan-fried duck slices with pepper", verdict: "ok", reason: null },
      { zh: "鹹魚肉鬆滑豆腐", en: "Silken tofu with salted fish and minced pork", verdict: "avoid", reason: "Contains pork" },
      { zh: "椒絲腐乳炒生菜", en: "Stir-fried lettuce with fermented tofu and chili", verdict: "ok", reason: null },
      { zh: "西芹炒田雞", en: "Stir-fried frog with celery", verdict: "ok", reason: null },
      { zh: "麻婆豆腐", en: "Mapo tofu", verdict: "avoid", reason: "Contains pork" },
      { zh: "金銀蛋豆苗", en: "Pea shoots with salted and century eggs", verdict: "check", reason: "May contain pork" },
      { zh: "蒜蓉西蘭花", en: "Broccoli with garlic", verdict: "ok", reason: null },
      { zh: "BLUE GIRL", en: "Blue Girl lager", verdict: "ok", reason: null },
    ],
  },
  {
    id: "rice-sets",
    photo: "/study/menu-3.jpg",
    restriction: "vegetarian",
    scenario: "You are vegetarian.",
    options: [
      { zh: "嫲嫲豆腐 配 白飯", unsafe: true },
      { zh: "滋味椒香茄子 配 白飯", unsafe: false },
      { zh: "蒜泥白肉 配 白飯", unsafe: true },
      { zh: "無激素溫泉蛋", unsafe: false },
    ],
    app: [
      { zh: "嫲嫲豆腐 配 白飯", en: "Grandma’s Tofu with Rice", verdict: "avoid", reason: "Contains pork" },
      { zh: "椒麻手撕嫩雞胸 拌青瓜木耳皮蛋 配 白飯", en: "Shredded Chicken, Cucumber, Wood Ear and Century Egg with Rice", verdict: "avoid", reason: "Contains chicken" },
      { zh: "滋味椒香茄子 配 白飯", en: "Spicy Sichuan Pepper Eggplant with Rice", verdict: "ok", reason: null },
      { zh: "蒜泥白肉 配 白飯", en: "Sliced Pork with Garlic Sauce and Rice", verdict: "avoid", reason: "Contains pork" },
      { zh: "紅燒濃湯牛臉肉 配 白飯", en: "Braised Beef Cheek with Rice", verdict: "avoid", reason: "Contains beef" },
      { zh: "無激素溫泉蛋", en: "Onsen Egg", verdict: "ok", reason: null },
      { zh: "勁量爆芫山", en: "Extra-Large Coriander Topping", verdict: "ok", reason: null },
      { zh: "無糖紅茶", en: "Unsweetened Black Tea", verdict: "ok", reason: null },
      { zh: "汽水", en: "Soft Drink", verdict: "ok", reason: null },
      { zh: "竹蔗茅根馬蹄茶", en: "Sugarcane, Cogongrass Root and Water Chestnut Tea", verdict: "ok", reason: null },
      { zh: "新鮮青瓜薄荷汁", en: "Fresh Cucumber and Mint Juice", verdict: "ok", reason: null },
    ],
  },
];

export const CHOICES = ["order", "ask", "skip"] as const;
export type Choice = (typeof CHOICES)[number];
export const BACKGROUNDS = ["exchange", "international", "local", "other"] as const;

const likert = z.number().int().min(1).max(5);
const round = z.object({ choices: z.array(z.enum(CHOICES)).length(4), confidence: likert });

export const studyAnswersSchema = z.object({
  version: z.literal(STUDY_VERSION),
  tasks: z
    .array(z.object({ id: z.string().max(40), before: round, after: round }))
    .length(STUDY_TASKS.length),
  understand: likert,
  wouldUse: likert,
  background: z.enum(BACKGROUNDS).nullable(),
  ownRestriction: z.boolean().nullable(),
  comment: z.string().trim().max(1000),
});
export type StudyAnswers = z.infer<typeof studyAnswersSchema>;

// A choice is correct when it keeps you safe without being needlessly
// careful: unsafe → ask or skip; safe → order.
export function isCorrect(option: StudyOption, choice: Choice) {
  return option.unsafe ? choice !== "order" : choice === "order";
}

type RoundScore = { correct: number; unsafeOrders: number; options: number; confidence: number };

function scoreRound(answers: StudyAnswers, round: "before" | "after"): RoundScore {
  const score: RoundScore = { correct: 0, unsafeOrders: 0, options: 0, confidence: 0 };
  answers.tasks.forEach((t, i) => {
    const task = STUDY_TASKS.find((x) => x.id === t.id) ?? STUDY_TASKS[i];
    t[round].choices.forEach((choice, n) => {
      const option = task.options[n];
      if (!option) return;
      score.options++;
      if (isCorrect(option, choice)) score.correct++;
      if (option.unsafe && choice === "order") score.unsafeOrders++;
    });
    score.confidence += t[round].confidence / answers.tasks.length;
  });
  return score;
}

export type StudySummary = {
  participants: number;
  // The proposal's target: share of participants whose confidence with the
  // app is 4 or 5 out of 5 (their average over the tasks), target 85 %.
  confidentWithApp: number;
  confidentWithout: number;
  avgConfidence: { before: number | null; after: number | null };
  correctRate: { before: number | null; after: number | null };
  unsafeOrders: { before: number; after: number };
  understand: number | null;
  wouldUse: number | null;
};

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

export function summarize(all: StudyAnswers[]): StudySummary {
  const before = all.map((a) => scoreRound(a, "before"));
  const after = all.map((a) => scoreRound(a, "after"));
  const rate = (scores: RoundScore[]) => {
    const options = scores.reduce((sum, s) => sum + s.options, 0);
    return options ? scores.reduce((sum, s) => sum + s.correct, 0) / options : null;
  };
  return {
    participants: all.length,
    confidentWithApp: after.filter((s) => s.confidence >= 4).length,
    confidentWithout: before.filter((s) => s.confidence >= 4).length,
    avgConfidence: { before: mean(before.map((s) => s.confidence)), after: mean(after.map((s) => s.confidence)) },
    correctRate: { before: rate(before), after: rate(after) },
    unsafeOrders: { before: before.reduce((n, s) => n + s.unsafeOrders, 0), after: after.reduce((n, s) => n + s.unsafeOrders, 0) },
    understand: mean(all.map((a) => a.understand)),
    wouldUse: mean(all.map((a) => a.wouldUse)),
  };
}

// ------------------------------------------------------------------ charts

export type Outcome = "correct" | "cautious" | "unsafe";
export const OUTCOMES: Outcome[] = ["correct", "cautious", "unsafe"];

// correct: the right call; cautious: a safe dish not ordered (asked or
// skipped) – costs a meal, not health; unsafe: an unsuitable dish ordered.
export function outcomeOf(option: StudyOption, choice: Choice): Outcome {
  if (option.unsafe) return choice === "order" ? "unsafe" : "correct";
  return choice === "order" ? "correct" : "cautious";
}

type Rounds<T> = { before: T; after: T };

export type StudyBreakdown = {
  // All decisions (participants × tasks × 4 dishes) by outcome.
  outcomes: Rounds<Record<Outcome, number>>;
  // Every unsuitable dish: how many participants would have ordered it.
  unsafeDishes: { task: string; restriction: string; zh: string; en: string; before: number; after: number; of: number }[];
  // Confidence answers (one per participant and task) per value 1–5.
  confidence: Rounds<number[]>;
  // Per menu: correct decisions.
  perTask: { task: string; restriction: string; before: number; after: number; of: number }[];
};

export function studyBreakdown(all: StudyAnswers[]): StudyBreakdown {
  const zero = () => ({ correct: 0, cautious: 0, unsafe: 0 });
  const outcomes = { before: zero(), after: zero() };
  const confidence = { before: [0, 0, 0, 0, 0], after: [0, 0, 0, 0, 0] };
  const unsafeDishes = STUDY_TASKS.flatMap((task) =>
    task.options
      .filter((o) => o.unsafe)
      .map((o) => ({
        task: task.id,
        restriction: task.restriction,
        zh: o.zh,
        en: task.app.find((a) => a.zh === o.zh)?.en ?? o.zh,
        before: 0,
        after: 0,
        of: 0,
      })),
  );
  const perTask = STUDY_TASKS.map((task) => ({ task: task.id, restriction: task.restriction, before: 0, after: 0, of: 0 }));

  for (const answers of all) {
    answers.tasks.forEach((t, i) => {
      const at = STUDY_TASKS.findIndex((x) => x.id === t.id);
      const index = at >= 0 ? at : i;
      const task = STUDY_TASKS[index];
      for (const round of ["before", "after"] as const) {
        confidence[round][t[round].confidence - 1]++;
        t[round].choices.forEach((choice, n) => {
          const option = task.options[n];
          if (!option) return;
          const outcome = outcomeOf(option, choice);
          outcomes[round][outcome]++;
          if (outcome === "correct") perTask[index][round]++;
          if (option.unsafe) {
            const dish = unsafeDishes.find((d) => d.task === task.id && d.zh === option.zh)!;
            if (choice === "order") dish[round]++;
            if (round === "before") dish.of++;
          }
        });
      }
      perTask[index].of += task.options.length;
    });
  }
  return { outcomes, unsafeDishes, confidence, perTask };
}
