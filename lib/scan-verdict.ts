// How a scanned item is turned into the rule engine's input. Shared by the
// scan and the Lab, so the evaluation measures exactly what users see.

import type { Category } from "./ingredients.ts";
import type { Kind, ScanItem } from "./scan-schema.ts";
import type { VerdictInput } from "./verdict.ts";

export function verdictInput(item: ScanItem, kind: Kind): VerdictInput {
  return {
    ingredients: item.ingredients.map((i) => ({ key: i.key, certainty: i.certainty, name: i.name_en, categories: i.categories as Category[] })),
    recognised: item.recognised,
    lowConfidence: item.low_confidence,
    isLabel: kind === "label",
  };
}
