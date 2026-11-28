import { generateDataset } from "@/lib/mock/generate";
import type { Dataset } from "@/lib/types";

let ds: Dataset | null = null;

// Lazily built, in-browser dataset. Powers every scene when the API (or its database) is down.
export function getMockDataset(): Dataset {
  if (!ds) ds = generateDataset(Date.now());
  return ds;
}
