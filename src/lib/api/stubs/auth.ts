"use client";

import { getUsers } from "./users";
import {
  setStoredPassword,
  verifyStoredPassword,
} from "./passwords";
import { readJson, removeKey, writeJson } from "@/lib/storage";
import { generateTotpSecret, verifyTotp } from "@/lib/totp";
import type { Role, SessionUser } from "@/lib/types";

const SESSION_KEY = "depmap-session";
const TOTP_KEY = "depmap-totp";
const CHALLENGE_KEY = "depmap-2fa-challenge";
const CHALLENGE_MS = 5 * 60 * 1000;

type TotpRecord = { secret: string; enabled: boolean };
type TotpMap = Record<string, TotpRecord>;

export type TwoFactorState =
  | { status: "off" }
  | { status: "pending"; secret: string }
  | { status: "on"; secret: string };

type Challenge = {
  userId: string;
  email: string;
  name: string;
  role: Role;
  exp: number;
};

export type LoginResult =
  | { status: "ok"; session: SessionUser }
  | { status: "code"; email: string }
  | { status: "invalid" };

export type CodeResult = { ok: true } | { ok: false; error: string };

/** STUB-AUTH-SESSION */
export function getSession(): SessionUser | null {
  return readJson<SessionUser | null>(SESSION_KEY, null);
}

export function setSession(user: SessionUser): void {
  writeJson(SESSION_KEY, user);
}

export function clearSession(): void {
  removeKey(SESSION_KEY);
}

function readTotp(): TotpMap {
  return readJson<TotpMap>(TOTP_KEY, {});
}

function writeTotp(map: TotpMap): void {
  writeJson(TOTP_KEY, map);
}

export function getTwoFactorState(userId: string): TwoFactorState {
  const row = readTotp()[userId];
  if (!row) return { status: "off" };
  if (!row.enabled) return { status: "pending", secret: row.secret };
  return { status: "on", secret: row.secret };
}

/** STUB-AUTH-2FA-SETUP → POST /auth/totp/setup */
export function startTwoFactorSetup(userId: string): string {
  const secret = generateTotpSecret();
  const map = readTotp();
  map[userId] = { secret, enabled: false };
  writeTotp(map);
  return secret;
}

export function cancelTwoFactorSetup(userId: string): void {
  const map = readTotp();
  const row = map[userId];
  if (!row || row.enabled) return;
  delete map[userId];
  writeTotp(map);
}

/** STUB-AUTH-2FA-CONFIRM → POST /auth/totp/confirm */
export async function confirmTwoFactor(userId: string, code: string): Promise<CodeResult> {
  const map = readTotp();
  const row = map[userId];
  if (!row) return { ok: false, error: "Сначала начните подключение" };
  if (!(await verifyTotp(row.secret, code))) {
    return { ok: false, error: "Код не подошёл" };
  }
  row.enabled = true;
  writeTotp(map);
  return { ok: true };
}

/** STUB-AUTH-2FA-DISABLE → POST /auth/totp/disable */
export async function disableTwoFactor(userId: string, code: string): Promise<CodeResult> {
  const map = readTotp();
  const row = map[userId];
  if (!row?.enabled) return { ok: false, error: "Двухфакторная защита уже выключена" };
  if (!(await verifyTotp(row.secret, code))) {
    return { ok: false, error: "Код не подошёл" };
  }
  delete map[userId];
  writeTotp(map);
  return { ok: true };
}

function readChallenge(): Challenge | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CHALLENGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Challenge;
    if (!parsed?.userId || !parsed.exp) return null;
    if (parsed.exp < Date.now()) {
      sessionStorage.removeItem(CHALLENGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeChallenge(challenge: Challenge): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify(challenge));
}

function clearChallenge(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(CHALLENGE_KEY);
}

export function getLoginChallenge(): { email: string; secret: string } | null {
  const challenge = readChallenge();
  if (!challenge) return null;
  const factor = getTwoFactorState(challenge.userId);
  return {
    email: challenge.email,
    secret: factor.status === "on" ? factor.secret : "",
  };
}

function sessionFrom(user: { id: string; name: string; email: string; role: Role }): SessionUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/** STUB-AUTH-LOGIN → POST /auth/login */
export function login(email: string, password: string): LoginResult {
  const user = getUsers().find(
    (u) =>
      u.email.toLowerCase() === email.toLowerCase() && u.status === "active",
  );
  if (!user || !verifyStoredPassword(user.id, password)) {
    clearChallenge();
    return { status: "invalid" };
  }
  const factor = getTwoFactorState(user.id);
  if (factor.status === "on") {
    writeChallenge({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      exp: Date.now() + CHALLENGE_MS,
    });
    return { status: "code", email: user.email };
  }
  clearChallenge();
  const session = sessionFrom(user);
  setSession(session);
  return { status: "ok", session };
}

/** STUB-AUTH-LOGIN-CODE → POST /auth/login/code */
export async function completeLogin(code: string): Promise<
  { ok: true; session: SessionUser } | { ok: false; error: string; expired?: boolean }
> {
  const challenge = readChallenge();
  if (!challenge) {
    return { ok: false, error: "Время входа истекло, введите пароль снова", expired: true };
  }
  const factor = getTwoFactorState(challenge.userId);
  if (factor.status !== "on" || !(await verifyTotp(factor.secret, code))) {
    return { ok: false, error: "Код не подошёл" };
  }
  const user = getUsers().find((item) => item.id === challenge.userId && item.status === "active");
  if (!user) {
    clearChallenge();
    return { ok: false, error: "Учётная запись недоступна", expired: true };
  }
  clearChallenge();
  const session = sessionFrom(user);
  setSession(session);
  return { ok: true, session };
}

export function cancelLoginChallenge(): void {
  clearChallenge();
}

/** STUB-AUTH-LOGOUT → POST /auth/logout */
export function logout(): void {
  clearSession();
  clearChallenge();
}

export type ChangePasswordResult =
  | { ok: true }
  | { ok: false; error: string };

/** STUB-AUTH-CHANGE-PASSWORD → POST /auth/change-password */
export function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): ChangePasswordResult {
  const user = getUsers().find((u) => u.id === userId);
  if (!user || user.status !== "active") {
    return { ok: false, error: "Учётная запись недоступна" };
  }
  if (!verifyStoredPassword(userId, currentPassword)) {
    return { ok: false, error: "Текущий пароль неверен" };
  }
  if (newPassword === currentPassword) {
    return { ok: false, error: "Новый пароль должен отличаться от текущего" };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: "Новый пароль не короче 8 символов" };
  }
  setStoredPassword(userId, newPassword);
  return { ok: true };
}
