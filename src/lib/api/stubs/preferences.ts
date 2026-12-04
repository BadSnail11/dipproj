"use client";

import { readJson, writeJson } from "@/lib/storage";

const PREFS_KEY = "depmap-user-prefs";

export type NotificationPrefs = {
  /** Нарушения порогов на карте */
  thresholdViolations: boolean;
  /** Медленные рёбра / деградации */
  slowEdges: boolean;
  /** Сводка за период (digest) */
  periodDigest: boolean;
  /** Системные сообщения стенда */
  system: boolean;
};

export const defaultNotificationPrefs: NotificationPrefs = {
  thresholdViolations: true,
  slowEdges: true,
  periodDigest: false,
  system: true,
};

type PrefsStore = Record<string, { notifications: NotificationPrefs }>;

function readStore(): PrefsStore {
  return readJson<PrefsStore>(PREFS_KEY, {});
}

/** STUB-USER-PREFS-GET → GET /users/me/preferences */
export function getNotificationPrefs(userId: string): NotificationPrefs {
  const stored = readStore()[userId]?.notifications;
  return { ...defaultNotificationPrefs, ...stored };
}

/** STUB-USER-PREFS-PUT → PUT /users/me/preferences */
export function saveNotificationPrefs(
  userId: string,
  notifications: NotificationPrefs,
): void {
  const store = readStore();
  store[userId] = { notifications };
  writeJson(PREFS_KEY, store);
}
