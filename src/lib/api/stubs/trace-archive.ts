"use client";

import { fixtureSpans, fixtureTraces } from "@/lib/fixtures/traces";
import { readJson, removeKey, writeJson } from "@/lib/storage";
import type { SpanItem, Trace, TraceSpan } from "@/lib/types";

const ARCHIVE_KEY = "depmap-traces";
const MAX_BYTES = 2_000_000;
const MAX_SPANS = 8000;
const MAX_TRACES = 2000;

type Archive = {
  spans: SpanItem[];
  traces: Trace[];
};

export type TraceArchiveInfo = {
  spans: number;
  traces: number;
  custom: boolean;
};

/** STUB-TRACE-EXPORT / STUB-TRACE-IMPORT → файл JSON вместо POST /v1/traces */
export function traceArchiveInfo(): TraceArchiveInfo {
  const custom = readArchive();
  if (custom) {
    return { spans: custom.spans.length, traces: custom.traces.length, custom: true };
  }
  return { spans: fixtureSpans.length, traces: fixtureTraces.length, custom: false };
}

export function loadSpans(): SpanItem[] {
  return readArchive()?.spans ?? fixtureSpans;
}

export function loadTraces(): Trace[] {
  return readArchive()?.traces ?? fixtureTraces;
}

export function exportTraces(): void {
  const archive = readArchive() ?? { spans: fixtureSpans, traces: fixtureTraces };
  const blob = new Blob([JSON.stringify(archive, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "depmap-traces.json";
  link.click();
  URL.revokeObjectURL(url);
}

export async function importTraces(file: File): Promise<TraceArchiveInfo> {
  if (file.size > MAX_BYTES) {
    throw new Error("Файл больше 2 МБ");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    throw new Error("Это не JSON");
  }
  const archive = parseArchive(parsed);
  writeJson(ARCHIVE_KEY, archive);
  return { spans: archive.spans.length, traces: archive.traces.length, custom: true };
}

export function resetImportedTraces(): TraceArchiveInfo {
  removeKey(ARCHIVE_KEY);
  return traceArchiveInfo();
}

function readArchive(): Archive | null {
  const saved = readJson<unknown>(ARCHIVE_KEY, null);
  if (saved == null) return null;
  try {
    return parseArchive(saved);
  } catch {
    return null;
  }
}

function parseArchive(value: unknown): Archive {
  if (!isRecord(value) || !Array.isArray(value.spans) || !Array.isArray(value.traces)) {
    throw new Error("В файле нужны массивы spans и traces");
  }
  if (value.spans.length > MAX_SPANS || value.traces.length > MAX_TRACES) {
    throw new Error("Слишком много трасс в файле");
  }
  const spans: SpanItem[] = [];
  for (const item of value.spans) {
    const span = parseSpan(item);
    if (!span) throw new Error("В spans есть запись без обязательных полей");
    spans.push(span);
  }
  const traces: Trace[] = [];
  for (const item of value.traces) {
    const trace = parseTrace(item);
    if (!trace) throw new Error("В traces есть запись без обязательных полей");
    traces.push(trace);
  }
  return { spans, traces };
}

function parseSpan(value: unknown): SpanItem | null {
  if (!isRecord(value)) return null;
  const { id, edgeId, traceId, service, operation, durationMs, error, timestamp } = value;
  if (
    typeof id !== "string" ||
    !id ||
    typeof edgeId !== "string" ||
    typeof traceId !== "string" ||
    !traceId ||
    typeof service !== "string" ||
    !service ||
    typeof operation !== "string" ||
    !operation ||
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    typeof error !== "boolean" ||
    typeof timestamp !== "string"
  ) {
    return null;
  }
  return { id, edgeId, traceId, service, operation, durationMs, error, timestamp };
}

function parseTrace(value: unknown): Trace | null {
  if (!isRecord(value)) return null;
  const { id, rootService, durationMs, error, spans, criticalPathSpanIds } = value;
  if (
    typeof id !== "string" ||
    !id ||
    typeof rootService !== "string" ||
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    typeof error !== "boolean" ||
    !Array.isArray(spans)
  ) {
    return null;
  }
  const parsed: TraceSpan[] = [];
  for (const item of spans) {
    const span = parseTraceSpan(item);
    if (!span) return null;
    parsed.push(span);
  }
  const trace: Trace = { id, rootService, durationMs, error, spans: parsed };
  if (
    Array.isArray(criticalPathSpanIds) &&
    criticalPathSpanIds.every((item) => typeof item === "string")
  ) {
    trace.criticalPathSpanIds = criticalPathSpanIds;
  }
  return trace;
}

function parseTraceSpan(value: unknown): TraceSpan | null {
  if (!isRecord(value)) return null;
  const { id, service, operation, startMs, durationMs, error, parentId, onCriticalPath } =
    value;
  if (
    typeof id !== "string" ||
    !id ||
    typeof service !== "string" ||
    typeof operation !== "string" ||
    typeof startMs !== "number" ||
    !Number.isFinite(startMs) ||
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    typeof error !== "boolean"
  ) {
    return null;
  }
  const span: TraceSpan = { id, service, operation, startMs, durationMs, error };
  if (parentId === null || typeof parentId === "string") span.parentId = parentId;
  if (typeof onCriticalPath === "boolean") span.onCriticalPath = onCriticalPath;
  return span;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
