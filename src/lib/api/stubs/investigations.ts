"use client";

import {
  comparePinLabel,
  comparePinRef,
  investigationStatusLabel,
  parseComparePinRef,
} from "@/lib/investigation";
import { readJson, writeJson } from "@/lib/storage";
import type {
  Investigation,
  InvestigationEvent,
  InvestigationNote,
  InvestigationPin,
  InvestigationPinKind,
  InvestigationStatus,
} from "@/lib/types";

const KEY = "depmap-investigations-v1";

type Actor = { id: string; name: string };

type StoredInvestigation = Omit<
  Investigation,
  "ownerId" | "ownerName" | "updatedAt" | "events"
> & {
  ownerId?: string;
  ownerName?: string;
  updatedAt?: string;
  events?: InvestigationEvent[];
};

function paymentCase(): Investigation {
  const bounds = {
    aStart: "2026-10-07T08:00",
    aEnd: "2026-10-07T10:00",
    bStart: "2026-10-07T10:00",
    bEnd: "2026-10-07T12:00",
  };
  return {
    id: "inv-payment-latency",
    title: "Деградация orders → payment",
    description: "Рост задержки и ошибок на зависимости после выката payment.",
    period: "1 ч",
    service: "payment",
    status: "progress",
    ownerId: "u-analyst",
    ownerName: "Анна Аналитик",
    createdAt: "2026-10-07T10:15:00.000Z",
    updatedAt: "2026-10-07T10:40:00.000Z",
    pins: [
      {
        id: "pin-edge",
        kind: "edge",
        ref: "e-orders-payment",
        label: "orders → payment",
      },
      {
        id: "pin-violation",
        kind: "violation",
        ref: "e-orders-payment",
        label: "orders → payment",
      },
      {
        id: "pin-trace",
        kind: "trace",
        ref: "tr-1001",
        label: "Трасса tr-1001",
      },
      {
        id: "pin-compare",
        kind: "compare",
        ref: comparePinRef(bounds),
        label: comparePinLabel(bounds),
      },
    ],
    notes: [
      {
        id: "note-1",
        authorId: "u-analyst",
        authorName: "Анна Аналитик",
        text: "Смотрим медленные вызовы charge и критический путь.",
        createdAt: "2026-10-07T10:20:00.000Z",
      },
      {
        id: "note-2",
        authorId: "u-admin",
        authorName: "Админ стенда",
        text: "После 10:00 p95 выше порога, ошибки на charge.",
        createdAt: "2026-10-07T10:32:00.000Z",
      },
    ],
    events: [
      {
        id: "ev-created",
        at: "2026-10-07T10:15:00.000Z",
        actorId: "u-analyst",
        actorName: "Анна Аналитик",
        text: "Создано",
      },
      {
        id: "ev-progress",
        at: "2026-10-07T10:18:00.000Z",
        actorId: "u-analyst",
        actorName: "Анна Аналитик",
        text: "открыто → в работе",
      },
    ],
  };
}

function catalogCase(): Investigation {
  return {
    id: "inv-catalog-search",
    title: "Ошибки catalog → search",
    description: "Всплеск ошибок поиска. Сверили трассу и зависимость, после отката индекса ошибки ушли.",
    period: "24 ч",
    service: "search",
    status: "resolved",
    ownerId: "u-analyst-2",
    ownerName: "Илья SRE",
    createdAt: "2026-10-06T18:00:00.000Z",
    updatedAt: "2026-10-07T09:10:00.000Z",
    pins: [
      {
        id: "pin-catalog-edge",
        kind: "edge",
        ref: "e-catalog-search",
        label: "catalog → search",
      },
      {
        id: "pin-catalog-trace",
        kind: "trace",
        ref: "tr-1008",
        label: "Трасса tr-1008",
      },
    ],
    notes: [
      {
        id: "note-catalog",
        authorId: "u-analyst-2",
        authorName: "Илья SRE",
        text: "Ошибки ушли после отката индекса. Расследование можно закрывать.",
        createdAt: "2026-10-07T09:05:00.000Z",
      },
    ],
    events: [
      {
        id: "ev-catalog-created",
        at: "2026-10-06T18:00:00.000Z",
        actorId: "u-analyst-2",
        actorName: "Илья SRE",
        text: "Создано",
      },
      {
        id: "ev-catalog-progress",
        at: "2026-10-06T18:12:00.000Z",
        actorId: "u-analyst-2",
        actorName: "Илья SRE",
        text: "открыто → в работе",
      },
      {
        id: "ev-catalog-resolved",
        at: "2026-10-07T09:10:00.000Z",
        actorId: "u-analyst-2",
        actorName: "Илья SRE",
        text: "в работе → решено",
      },
    ],
  };
}

function seed(): Investigation[] {
  return [paymentCase(), catalogCase()];
}

function isOriginalSeed(raw: StoredInvestigation): boolean {
  return (
    raw.id === "inv-payment-latency" &&
    raw.pins.length === 1 &&
    raw.pins[0]?.id === "pin-edge" &&
    raw.notes.length === 1 &&
    raw.notes[0]?.id === "note-1" &&
    (!raw.events || raw.events.length === 0)
  );
}

function latestStamp(item: Pick<Investigation, "createdAt" | "updatedAt" | "notes" | "events">): string {
  const stamps = [
    item.createdAt,
    item.updatedAt,
    ...item.notes.flatMap((note) => [note.createdAt, note.updatedAt]),
    ...item.events.map((event) => event.at),
  ].filter((stamp): stamp is string => Boolean(stamp));
  return stamps.sort().at(-1) || item.createdAt;
}

function normalize(raw: StoredInvestigation): { item: Investigation; changed: boolean } {
  const notes = (raw.notes ?? []).map((note) => {
    if (note.id === "note-1" && note.authorName === "Аналитик стенда") {
      return { ...note, authorId: "u-analyst", authorName: "Анна Аналитик" };
    }
    return note;
  });
  const noteAuthorChanged = notes.some(
    (note, index) => note.authorName !== raw.notes?.[index]?.authorName,
  );
  const ownerName = raw.ownerName || notes[0]?.authorName || "";
  const ownerId = raw.ownerId || notes[0]?.authorId || "";
  let events = raw.events ?? [];
  let eventsChanged = raw.events == null;
  if (events.length === 0) {
    events = [
      {
        id: `ev-created-${raw.id}`,
        at: raw.createdAt,
        actorId: ownerId,
        actorName: ownerName || "—",
        text: "Создано",
      },
    ];
    eventsChanged = true;
  }
  const item: Investigation = {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? "",
    period: raw.period || "1 ч",
    service: raw.service ?? "",
    status: raw.status,
    ownerId,
    ownerName,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt || raw.createdAt,
    pins: raw.pins ?? [],
    notes,
    events,
  };
  const updatedAt = latestStamp(item);
  if (updatedAt !== item.updatedAt) item.updatedAt = updatedAt;
  const changed =
    noteAuthorChanged ||
    eventsChanged ||
    raw.ownerId !== item.ownerId ||
    raw.ownerName !== item.ownerName ||
    raw.updatedAt !== item.updatedAt ||
    raw.description == null;
  return { changed, item };
}

function finishLegacy(item: Investigation): boolean {
  let changed = false;
  if (
    item.id === "inv-payment-latency" &&
    item.pins.length === 1 &&
    item.pins[0]?.id === "pin-edge"
  ) {
    const demo = paymentCase();
    item.pins = demo.pins;
    if (!item.description.trim()) item.description = demo.description;
    changed = true;
  }
  if (
    item.status !== "open" &&
    item.events.length === 1 &&
    item.events[0]?.text === "Создано"
  ) {
    item.events.push({
      id: `ev-status-${item.id}`,
      at: item.updatedAt,
      actorId: item.ownerId,
      actorName: item.ownerName || "—",
      text: `открыто → ${investigationStatusLabel[item.status]}`,
    });
    changed = true;
  }
  return changed;
}

function load(): Investigation[] {
  const stored = readJson<StoredInvestigation[] | null>(KEY, null);
  if (!stored) {
    const initial = seed();
    writeJson(KEY, initial);
    return initial;
  }
  let changed = false;
  let items = stored.map((raw) => {
    const next = normalize(raw);
    if (next.changed) changed = true;
    return next.item;
  });
  if (stored.length === 1 && isOriginalSeed(stored[0])) {
    items = seed();
    changed = true;
  } else if (stored.some(isOriginalSeed)) {
    items = items.map((item, index) =>
      isOriginalSeed(stored[index]) ? paymentCase() : item,
    );
    changed = true;
  }
  for (const item of items) {
    if (finishLegacy(item)) changed = true;
    for (const pin of item.pins) {
      if (pin.kind !== "compare") continue;
      const bounds = parseComparePinRef(pin.ref);
      if (!bounds) continue;
      const label = comparePinLabel(bounds);
      if (pin.label === label) continue;
      pin.label = label;
      changed = true;
    }
  }
  if (changed) writeJson(KEY, items);
  return items;
}

function save(items: Investigation[]): void {
  writeJson(KEY, items);
}

function touch(item: Investigation, at = new Date().toISOString()): void {
  item.updatedAt = at;
}

function pushEvent(item: Investigation, actor: Actor, text: string): void {
  const at = new Date().toISOString();
  item.events.push({
    id: `ev-${Date.now().toString(36)}`,
    at,
    actorId: actor.id,
    actorName: actor.name,
    text,
  });
  touch(item, at);
}

export function getInvestigations(): Investigation[] {
  return load().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function getInvestigation(id: string): Investigation | null {
  return load().find((item) => item.id === id) ?? null;
}

export function createInvestigation(input: {
  title: string;
  description: string;
  period: string;
  service: string;
  ownerId: string;
  ownerName: string;
}): Investigation {
  const items = load();
  const now = new Date().toISOString();
  const ownerName = input.ownerName.trim();
  const next: Investigation = {
    id: `inv-${Date.now().toString(36)}`,
    title: input.title.trim() || "Расследование",
    description: input.description.trim(),
    period: input.period.trim() || "1 ч",
    service: input.service.trim(),
    status: "open",
    ownerId: input.ownerId,
    ownerName,
    createdAt: now,
    updatedAt: now,
    pins: [],
    notes: [],
    events: [],
  };
  pushEvent(next, { id: input.ownerId, name: ownerName || "—" }, "Создано");
  items.push(next);
  save(items);
  return next;
}

export function updateInvestigation(
  id: string,
  patch: { title: string; description: string; period: string; service: string },
): Investigation | null {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return null;
  const title = patch.title.trim();
  if (!title) return null;
  item.title = title;
  item.description = patch.description.trim();
  item.period = patch.period.trim() || "1 ч";
  item.service = patch.service.trim();
  touch(item);
  save(items);
  return item;
}

export function setInvestigationStatus(
  id: string,
  status: InvestigationStatus,
  actor: Actor,
): Investigation | null {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return null;
  if (item.status === status) return item;
  const from = item.status;
  item.status = status;
  pushEvent(
    item,
    actor,
    `${investigationStatusLabel[from]} → ${investigationStatusLabel[status]}`,
  );
  save(items);
  return item;
}

export function addInvestigationPin(
  id: string,
  pin: { kind: InvestigationPinKind; ref: string; label: string },
): { item: Investigation | null; added: boolean } {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return { item: null, added: false };
  const exists = item.pins.some((row) => row.kind === pin.kind && row.ref === pin.ref);
  if (exists) return { item, added: false };
  const next: InvestigationPin = {
    id: `pin-${Date.now().toString(36)}`,
    kind: pin.kind,
    ref: pin.ref,
    label: pin.label,
  };
  item.pins.push(next);
  touch(item);
  save(items);
  return { item, added: true };
}

export function removeInvestigationPin(id: string, pinId: string): Investigation | null {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return null;
  const next = item.pins.filter((pin) => pin.id !== pinId);
  if (next.length === item.pins.length) return item;
  item.pins = next;
  touch(item);
  save(items);
  return item;
}

export function addInvestigationNote(
  id: string,
  note: { authorId: string; authorName: string; text: string },
): Investigation | null {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return null;
  const text = note.text.trim();
  if (!text) return item;
  const next: InvestigationNote = {
    id: `note-${Date.now().toString(36)}`,
    authorId: note.authorId,
    authorName: note.authorName,
    text,
    createdAt: new Date().toISOString(),
  };
  item.notes.push(next);
  touch(item);
  save(items);
  return item;
}

export function updateInvestigationNote(
  id: string,
  noteId: string,
  authorId: string,
  text: string,
): Investigation | null {
  const items = load();
  const item = items.find((row) => row.id === id);
  if (!item) return null;
  const note = item.notes.find((row) => row.id === noteId);
  if (!note || note.authorId !== authorId) return null;
  const next = text.trim();
  if (!next || next === note.text) return item;
  note.text = next;
  note.updatedAt = new Date().toISOString();
  touch(item);
  save(items);
  return item;
}
