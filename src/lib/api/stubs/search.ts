"use client";

import type { TraceSearchHit, TraceSearchQuery } from "@/lib/types";
import { loadTraces } from "./trace-archive";

/** STUB-TRACE-SEARCH → GET /api/traces/search */
export function searchTraces(query: TraceSearchQuery = {}): TraceSearchHit[] {
  return loadTraces()
    .filter((t) => {
      if (query.service && !t.spans.some((s) => s.service === query.service)) {
        return false;
      }
      if (
        query.operation &&
        !t.spans.some((s) => s.operation === query.operation)
      ) {
        return false;
      }
      if (
        query.minDurationMs != null &&
        t.durationMs < query.minDurationMs
      ) {
        return false;
      }
      if (
        query.maxDurationMs != null &&
        t.durationMs > query.maxDurationMs
      ) {
        return false;
      }
      if (query.spanMinMs != null || query.spanMaxMs != null) {
        const spanMin = query.spanMinMs ?? 0;
        const spanMax = query.spanMaxMs ?? Number.POSITIVE_INFINITY;
        const matched = t.spans.some(
          (span) =>
            (!query.service || span.service === query.service) &&
            span.durationMs >= spanMin &&
            span.durationMs <= spanMax,
        );
        if (!matched) return false;
      }
      if (query.errorsOnly && !t.error) {
        return false;
      }
      return true;
    })
    .map((t) => ({
      traceId: t.id,
      startTimeUnixNano: 0,
      durationMs: t.durationMs,
      spanCount: t.spans.length,
      errorCount: t.spans.filter((s) => s.error).length,
      rootService: t.rootService,
      rootOperation: t.spans[0]?.operation ?? null,
    }))
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, query.limit && query.limit > 0 ? query.limit : 50);
}
