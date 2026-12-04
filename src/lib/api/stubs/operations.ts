"use client";

import type { HistogramBin, OperationStats, RedPoint } from "@/lib/types";
import { loadTraces } from "./trace-archive";

/** STUB-OPS → GET /api/services/{name}/operations */
export function getServiceOperations(service: string): OperationStats[] {
  const byOp = new Map<string, { durs: number[]; errors: number }>();
  for (const t of loadTraces()) {
    for (const s of t.spans) {
      if (s.service !== service) continue;
      const cur = byOp.get(s.operation) ?? { durs: [], errors: 0 };
      cur.durs.push(s.durationMs);
      if (s.error) cur.errors += 1;
      byOp.set(s.operation, cur);
    }
  }
  return [...byOp.entries()]
    .map(([operation, { durs, errors }]) => {
      const sorted = [...durs].sort((a, b) => a - b);
      const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
      return {
        operation,
        calls: durs.length,
        errorRate: durs.length ? errors / durs.length : 0,
        latencyP95Ms: p95,
      };
    })
    .sort((a, b) => b.latencyP95Ms - a.latencyP95Ms);
}

/** STUB-RED → GET /api/services/{name}/red */
export function getServiceRed(service: string, buckets = 12): RedPoint[] {
  const spans = loadTraces().flatMap((t) =>
    t.spans.filter((s) => s.service === service)
  );
  if (!spans.length) return [];
  const maxDur = Math.max(...spans.map((s) => s.durationMs), 1);
  return Array.from({ length: buckets }, (_, i) => {
    const slice = spans.filter((_, idx) => idx % buckets === i);
    const durs = slice.map((s) => s.durationMs).sort((a, b) => a - b);
    const p95 = durs[Math.min(durs.length - 1, Math.floor(durs.length * 0.95))] ?? 0;
    const errors = slice.filter((s) => s.error).length;
    return {
      t: i,
      calls: slice.length || Math.max(1, Math.round((spans.length / buckets) * (0.6 + (i % 3) * 0.2))),
      errorRate: slice.length ? errors / slice.length : i > buckets * 0.7 ? 0.15 : 0.02,
      latencyP95Ms: p95 || Math.round(maxDur * (0.4 + i / buckets)),
    };
  });
}

/** STUB-HISTOGRAM → GET /api/histogram */
export function getLatencyHistogram(service?: string): HistogramBin[] {
  const durs = loadTraces()
    .flatMap((t) => t.spans)
    .filter((s) => !service || s.service === service)
    .map((s) => s.durationMs)
    .sort((a, b) => a - b);
  if (!durs.length) return [];
  const bins = 8;
  const lo = durs[0];
  const hi = Math.max(durs[durs.length - 1], lo + 1);
  const width = (hi - lo) / bins;
  const counts = Array(bins).fill(0) as number[];
  for (const v of durs) {
    const idx = Math.min(bins - 1, Math.floor((v - lo) / width));
    counts[idx] += 1;
  }
  return counts.map((count, i) => ({
    fromMs: Math.round(lo + i * width),
    toMs: Math.round(lo + (i + 1) * width),
    count,
  }));
}
