"use client";

import { defaultThresholds } from "@/lib/fixtures/graph";
import { readJson, removeKey, writeJson } from "@/lib/storage";
import type { Thresholds } from "@/lib/types";

const THRESHOLDS_KEY = "depmap-thresholds";

/** STUB-THRESHOLDS-GET → GET /thresholds */
export function getThresholds(): Thresholds {
  return readJson(THRESHOLDS_KEY, defaultThresholds);
}

/** STUB-THRESHOLDS-PUT → PUT /thresholds */
export function saveThresholds(t: Thresholds): void {
  writeJson(THRESHOLDS_KEY, t);
}

/** STUB-THRESHOLDS-RESET → DELETE /thresholds (defaults) */
export function resetThresholds(): Thresholds {
  removeKey(THRESHOLDS_KEY);
  return { ...defaultThresholds };
}
