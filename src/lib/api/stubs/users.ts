"use client";

import { initialInvites, initialUsers } from "@/lib/fixtures/users";
import { readJson, writeJson } from "@/lib/storage";
import type { Invite, Role, SessionUser, User } from "@/lib/types";
import { setStoredPassword } from "./passwords";

const USERS_KEY = "depmap-users-v2";
const INVITES_KEY = "depmap-invites-v2";
const SESSION_KEY = "depmap-session";

/** STUB-USERS-LIST → GET /users */
export function getUsers(): User[] {
  return readJson(USERS_KEY, initialUsers);
}

export function saveUsers(users: User[]): void {
  writeJson(USERS_KEY, users);
}

/** STUB-USERS-INVITES → GET/POST /invites */
export function getInvites(): Invite[] {
  return readJson(INVITES_KEY, initialInvites);
}

export function saveInvites(invites: Invite[]): void {
  writeJson(INVITES_KEY, invites);
}

export function findInvite(token: string): Invite | undefined {
  return getInvites().find((i) => i.token === token && !i.used);
}

/** STUB-USERS-ACTIVATE → POST /invites/{token}/activate */
export function activateInvite(
  token: string,
  name: string,
  password: string,
): SessionUser | null {
  if (password.length < 8) return null;
  const invites = getInvites();
  const invite = invites.find((i) => i.token === token && !i.used);
  if (!invite) return null;

  const users = getUsers();
  const existing = users.find(
    (u) => u.email.toLowerCase() === invite.email.toLowerCase(),
  );
  let user: User;
  if (existing) {
    user = {
      ...existing,
      name,
      status: "active",
      role: invite.role,
    };
    saveUsers(users.map((u) => (u.id === existing.id ? user : u)));
  } else {
    user = {
      id: `u-${Date.now()}`,
      name,
      email: invite.email,
      role: invite.role,
      status: "active",
    };
    saveUsers([...users, user]);
  }

  saveInvites(
    invites.map((i) => (i.token === token ? { ...i, used: true } : i)),
  );

  setStoredPassword(user.id, password);

  const session: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
  writeJson(SESSION_KEY, session);
  return session;
}

/** STUB-USERS-CREATE-INVITE → POST /invites */
export function createInvite(
  email: string,
  role: Exclude<Role, "admin">,
  ttlHours: number,
): Invite {
  const invite: Invite = {
    token: `invite-${Date.now().toString(36)}`,
    email,
    role,
    ttlHours,
    used: false,
  };
  saveInvites([...getInvites(), invite]);

  const users = getUsers();
  if (!users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    saveUsers([
      ...users,
      {
        id: `u-${Date.now()}`,
        name: "",
        email,
        role,
        status: "invited",
      },
    ]);
  }
  return invite;
}

/** STUB-USERS-UPDATE → PATCH /users/{id} */
export function updateUser(
  id: string,
  patch: Partial<Pick<User, "name" | "email" | "role" | "status">>,
): User | null {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx < 0) return null;
  const next = { ...users[idx], ...patch };
  users[idx] = next;
  saveUsers(users);
  return next;
}

export function getUser(id: string): User | null {
  return getUsers().find((u) => u.id === id) ?? null;
}

export function canEditThresholds(role: Role): boolean {
  return role === "analyst" || role === "admin";
}

/** Analyst и admin ведут расследования; viewer только читает. */
export function canInvestigate(role: Role): boolean {
  return canEditThresholds(role);
}

export function canManageUsers(role: Role): boolean {
  return role === "admin";
}
