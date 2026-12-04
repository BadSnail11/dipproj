import type { Trace, TraceSpan } from "@/lib/types";

/** blank — пустая колонка, line — вертикаль предка, tee — ├, last — └ */
export type TreeMark = "blank" | "line" | "tee" | "last";

export type WaterfallRow = {
  span: TraceSpan;
  depth: number;
  marks: TreeMark[];
};

type Node = {
  span: TraceSpan;
  end: number;
  children: Node[];
};

function endsAt(span: TraceSpan): number {
  return span.startMs + span.durationMs;
}

function contains(parent: TraceSpan, child: TraceSpan): boolean {
  if (parent.id === child.id) return false;
  const parentSize = parent.durationMs;
  const childSize = child.durationMs;
  return (
    parent.startMs <= child.startMs &&
    endsAt(parent) >= endsAt(child) &&
    parentSize > childSize
  );
}

function parentSpan(span: TraceSpan, spans: TraceSpan[]): TraceSpan | null {
  if (span.parentId) {
    return spans.find((item) => item.id === span.parentId) ?? null;
  }
  let tightest: TraceSpan | null = null;
  for (const other of spans) {
    if (!contains(other, span)) continue;
    if (!tightest || other.durationMs < tightest.durationMs) tightest = other;
  }
  if (tightest) return tightest;

  // Спан длиннее родителя: берём самый вложенный интервал, который ещё открыт в момент старта.
  let open: TraceSpan | null = null;
  for (const other of spans) {
    if (other.id === span.id) continue;
    if (other.startMs >= span.startMs || endsAt(other) <= span.startMs) continue;
    if (
      !open ||
      other.startMs > open.startMs ||
      (other.startMs === open.startMs && other.durationMs < open.durationMs)
    ) {
      open = other;
    }
  }
  return open;
}

function buildTree(spans: TraceSpan[]): { roots: Node[]; parentById: Map<string, string> } {
  const nodes = new Map<string, Node>();
  for (const span of spans) {
    nodes.set(span.id, { span, end: endsAt(span), children: [] });
  }
  const parentById = new Map<string, string>();
  const roots: Node[] = [];
  for (const span of spans) {
    const node = nodes.get(span.id)!;
    const parent = parentSpan(span, spans);
    const parentNode = parent ? nodes.get(parent.id) : undefined;
    if (parent && parentNode && parentNode !== node) {
      parentNode.children.push(node);
      parentById.set(span.id, parent.id);
    } else {
      roots.push(node);
    }
  }
  const sortNodes = (list: Node[]) => {
    list.sort(
      (a, b) => a.span.startMs - b.span.startMs || b.span.durationMs - a.span.durationMs,
    );
    for (const node of list) sortNodes(node.children);
  };
  sortNodes(roots);
  return { roots, parentById };
}

function flatten(
  nodes: Node[],
  depth: number,
  rows: WaterfallRow[],
  ancestors: TreeMark[] = [],
  seen = new Set<string>(),
) {
  nodes.forEach((node, index) => {
    if (seen.has(node.span.id)) return;
    seen.add(node.span.id);
    const last = index === nodes.length - 1;
    const elbow: TreeMark = last ? "last" : "tee";
    const marks: TreeMark[] = depth === 0 ? [] : [...ancestors, elbow];
    rows.push({ span: node.span, depth, marks });
    const nextAncestors: TreeMark[] =
      depth === 0 ? ancestors : [...ancestors, last ? "blank" : "line"];
    flatten(node.children, depth + 1, rows, nextAncestors, seen);
  });
}

export function traceExtentMs(trace: Pick<Trace, "durationMs" | "spans">): number {
  const end = trace.spans.reduce((max, span) => Math.max(max, endsAt(span)), 0);
  return Math.max(trace.durationMs, end, 1);
}

export function waterfallRows(spans: TraceSpan[]): WaterfallRow[] {
  const rows: WaterfallRow[] = [];
  flatten(buildTree(spans).roots, 0, rows);
  return rows;
}

export function parentSpanById(spans: TraceSpan[]): Map<string, string> {
  return buildTree(spans).parentById;
}

export function directChildCounts(spans: TraceSpan[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const parentId of parentSpanById(spans).values()) {
    counts.set(parentId, (counts.get(parentId) ?? 0) + 1);
  }
  return counts;
}

export function traceDepth(spans: TraceSpan[]): number {
  return waterfallRows(spans).reduce((max, row) => Math.max(max, row.depth + 1), 0);
}

/** Цепочка от корня до спана, который заканчивается позже всех. */
export function criticalSpanIds(trace: Pick<Trace, "spans" | "criticalPathSpanIds">): string[] {
  if (trace.criticalPathSpanIds?.length) return [...trace.criticalPathSpanIds];
  const marked = trace.spans.filter((span) => span.onCriticalPath).map((span) => span.id);
  if (marked.length) return marked;
  if (trace.spans.length === 0) return [];

  const { parentById } = buildTree(trace.spans);
  let leaf = trace.spans[0];
  for (const span of trace.spans) {
    const end = endsAt(span);
    const leafEnd = endsAt(leaf);
    if (end > leafEnd || (end === leafEnd && span.startMs > leaf.startMs)) leaf = span;
  }

  const ids: string[] = [];
  const seen = new Set<string>();
  let current: TraceSpan | undefined = leaf;
  while (current && !seen.has(current.id)) {
    ids.push(current.id);
    seen.add(current.id);
    const parentId = parentById.get(current.id);
    current = parentId ? trace.spans.find((span) => span.id === parentId) : undefined;
  }
  return ids.reverse();
}

export function axisTicks(total: number, steps = 4): number[] {
  return Array.from({ length: steps + 1 }, (_, index) => Math.round((total * index) / steps));
}
