// Lab (team only): shared rules for test photos and their ground truth.
// Imports use relative paths with .ts so `npm test` can run without Next.js.

import { RESTRICTIONS } from "./restrictions.ts";
import { verdictFor } from "./verdict.ts";

// Tags for a ground-truth item (the brief's evaluation breakdown).
export const GT_TAGS = ["slang", "handwritten", "hidden_ingredient"] as const;
export type GtTag = (typeof GT_TAGS)[number];

// "test": used to measure A1/A2/A3. "kb": only used to extend the dish
// knowledge base, never for testing (A3 must not be tested on what it knows).
export const SPLITS = ["test", "kb"] as const;
export type Split = (typeof SPLITS)[number];

export const GT_STATUSES = ["empty", "suggested", "checked"] as const;
export type GtStatus = (typeof GT_STATUSES)[number];

// Restrictions an item with these ingredients is NOT suitable for, by the same
// rule engine the app uses. Ground truth lists the ingredients that are really
// in the dish, so each one counts as "always". Caution-only cases (meat for
// halal) are left to the person checking the item.
export function violatesFor(ingredientKeys: string[]): string[] {
  const ingredients = ingredientKeys.map((key) => ({ key, certainty: "always" as const }));
  return RESTRICTIONS.filter((r) => verdictFor({ ingredients }, [r.key]).verdict === "avoid").map((r) => r.key);
}

// Hex SHA-256 of a photo (browser and Node both have crypto.subtle).
export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Deterministic split of a photo by its hash: the same photo always lands in
// the same part, about `testShare` of all photos in "test".
export function splitFor(sha256: string, testShare = 0.7): Split {
  return parseInt(sha256.slice(0, 8), 16) / 0xffffffff < testShare ? "test" : "kb";
}
