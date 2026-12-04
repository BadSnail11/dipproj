"use client";

import { readJson, removeKey, writeJson } from "@/lib/storage";
import type { StandSettings } from "@/lib/types";

const STAND_KEY = "depmap-stand";

export const defaultStandSettings: StandSettings = {
  retentionDays: 7,
  recalcSec: 60,
};

export const recalcOptions = [
  { sec: 15, label: "15 секунд" },
  { sec: 30, label: "30 секунд" },
  { sec: 60, label: "1 минута" },
  { sec: 300, label: "5 минут" },
] as const;

/** STUB-STAND-GET → GET /config/stand */
export function getStandSettings(): StandSettings {
  const saved = readJson(STAND_KEY, defaultStandSettings);
  const recalcSec = recalcOptions.some((item) => item.sec === saved.recalcSec)
    ? saved.recalcSec
    : defaultStandSettings.recalcSec;
  const retentionDays =
    Number.isFinite(saved.retentionDays) && saved.retentionDays > 0
      ? saved.retentionDays
      : defaultStandSettings.retentionDays;
  return { retentionDays, recalcSec };
}

/** STUB-STAND-PUT → PUT /config/stand */
export function saveStandSettings(settings: StandSettings): void {
  writeJson(STAND_KEY, settings);
}

/** STUB-STAND-RESET → DELETE /config/stand */
export function resetStandSettings(): StandSettings {
  removeKey(STAND_KEY);
  return { ...defaultStandSettings };
}
