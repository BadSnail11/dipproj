import type { Invite, User } from "../types";

/** STUB-USERS — seed пользователей и invites */
export const DEMO_PASSWORD = "demo1234";

export const initialUsers: User[] = [
  {
    id: "u-admin",
    name: "Админ стенда",
    email: "admin@depmap.local",
    role: "admin",
    status: "active",
  },
  {
    id: "u-analyst",
    name: "Анна Аналитик",
    email: "analyst@depmap.local",
    role: "analyst",
    status: "active",
  },
  {
    id: "u-viewer",
    name: "Виктор Viewer",
    email: "viewer@depmap.local",
    role: "viewer",
    status: "active",
  },
  {
    id: "u-analyst-2",
    name: "Илья SRE",
    email: "ilya.sre@company.local",
    role: "analyst",
    status: "active",
  },
  {
    id: "u-viewer-2",
    name: "Мария Support",
    email: "maria.support@company.local",
    role: "viewer",
    status: "active",
  },
  {
    id: "u-viewer-3",
    name: "Олег Product",
    email: "oleg.product@company.local",
    role: "viewer",
    status: "active",
  },
  {
    id: "u-analyst-3",
    name: "Катя Observability",
    email: "katya.obs@company.local",
    role: "analyst",
    status: "active",
  },
  {
    id: "u-disabled",
    name: "Павел Архив",
    email: "pavel.archive@company.local",
    role: "viewer",
    status: "disabled",
  },
  {
    id: "u-invited",
    name: "",
    email: "new.dev@company.local",
    role: "viewer",
    status: "invited",
  },
  {
    id: "u-invited-2",
    name: "",
    email: "qa.lead@company.local",
    role: "analyst",
    status: "invited",
  },
];

export const initialInvites: Invite[] = [
  {
    token: "invite-demo-token",
    email: "new.dev@company.local",
    role: "viewer",
    ttlHours: 48,
    used: false,
  },
  {
    token: "invite-qa-token",
    email: "qa.lead@company.local",
    role: "analyst",
    ttlHours: 72,
    used: false,
  },
];
