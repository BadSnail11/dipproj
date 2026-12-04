"use client";

import type { EdgeDetailResult, SpanItem, Trace } from "@/lib/types";
import { getEdge } from "./map";
import { loadSpans, loadTraces } from "./trace-archive";

/** STUB-EDGE-SPANS → GET /edges/{id} (detail + spans) */
export function getEdgeDetail(edgeId: string): EdgeDetailResult | null {
  const edge = getEdge(edgeId);
  if (!edge) return null;
  const spans = loadSpans()
    .filter((s) => s.edgeId === edgeId)
    .sort((a, b) => b.durationMs - a.durationMs);
  return { edge, spans };
}

export function getSpansForEdge(edgeId: string): SpanItem[] {
  return loadSpans()
    .filter((s) => s.edgeId === edgeId)
    .sort((a, b) => b.durationMs - a.durationMs);
}

/** STUB-TRACE → GET /traces/{id} */
export function getTrace(id: string): Trace | null {
  return loadTraces().find((t) => t.id === id) ?? null;
}
