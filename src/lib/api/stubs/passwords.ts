"use client";

import { DEMO_PASSWORD } from "@/lib/fixtures/users";
import { readJson, writeJson } from "@/lib/storage";

const PASSWORDS_KEY = "depmap-passwords";

type PasswordMap = Record<string, string>;

function getPasswords(): PasswordMap {
  return readJson<PasswordMap>(PASSWORDS_KEY, {});
}

/** Пароль пользователя: кастомный из localStorage или demo-дефолт */
export function getStoredPassword(userId: string): string {
  return getPasswords()[userId] ?? DEMO_PASSWORD;
}

export function setStoredPassword(userId: string, password: string): void {
  const map = getPasswords();
  map[userId] = password;
  writeJson(PASSWORDS_KEY, map);
}

export function verifyStoredPassword(userId: string, password: string): boolean {
  return getStoredPassword(userId) === password;
}
