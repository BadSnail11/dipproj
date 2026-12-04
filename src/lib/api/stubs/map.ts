"use client";

import {
  FIXTURE_DATA_WINDOW,
  fixtureEdgesRaw,
  fixtureServices,
} from "@/lib/fixtures/graph";
import { layoutLayered } from "@/lib/graph-layout";
import { deriveNodeStates, withEdgeState } from "@/lib/health";
import { readJson, removeKey, writeJson } from "@/lib/storage";
import type {
  MapFiltersQuery,
  MapGraphResult,
  NodeLayoutPatch,
  ServiceEdge,
  ServiceIconId,
  ServiceNode,
  ThresholdViolation,
} from "@/lib/types";
import { getThresholds } from "./thresholds";

const LAYOUT_KEY = "depmap-node-layout-v5";
const CAMERA_KEY = "depmap-map-camera-v1";

type LayoutStore = Record<
  string,
  {
    x?: number;
    y?: number;
    label?: string;
    icon?: ServiceIconId;
  }
>;

export type SavedCamera = { x: number; y: number; zoom: number };

function getLayoutStore(): LayoutStore {
  return readJson<LayoutStore>(LAYOUT_KEY, {});
}

function saveLayoutStore(store: LayoutStore): void {
  writeJson(LAYOUT_KEY, store);
}

function overlapsDataWindow(from: string, to: string): boolean {
  if (!from || !to) return false;
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  const w0 = new Date(FIXTURE_DATA_WINDOW.start).getTime();
  const w1 = new Date(FIXTURE_DATA_WINDOW.end).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return a <= w1 && b >= w0;
}

function buildEdges(): ServiceEdge[] {
  const thresholds = getThresholds();
  return fixtureEdgesRaw.map((e) => withEdgeState(e, thresholds));
}

function mergeLayout(
  services: ServiceNode[],
  edges: ServiceEdge[],
): ServiceNode[] {
  const seeded = layoutLayered(services, edges);
  const store = getLayoutStore();
  return seeded.map((s) => {
    const o = store[s.id];
    if (!o) return s;
    return {
      ...s,
      x: o.x ?? s.x,
      y: o.y ?? s.y,
      label: o.label ?? s.label,
      icon: o.icon ?? s.icon,
    };
  });
}

/** STUB-MAP-GRAPH → GET /map?period&service&errors */
export function getMapGraph(filters: MapFiltersQuery): MapGraphResult {
  if (filters.period === "custom") {
    if (!overlapsDataWindow(filters.customFrom, filters.customTo)) {
      return {
        services: [],
        edges: [],
        emptyReason: "За этот период запросов не было — карта строится по ним.",
      };
    }
  }

  let edges = buildEdges();

  if (filters.onlyErrors) {
    edges = edges.filter((e) => e.errorRate >= getThresholds().maxErrorRate);
  }

  if (filters.service) {
    edges = edges.filter(
      (e) => e.source === filters.service || e.target === filters.service,
    );
  }

  if (edges.length === 0) {
    return {
      services: [],
      edges: [],
      emptyReason: "По этим фильтрам зависимостей нет.",
    };
  }

  const ids = new Set<string>();
  edges.forEach((e) => {
    ids.add(e.source);
    ids.add(e.target);
  });
  const base = deriveNodeStates(
    fixtureServices.filter((s) => ids.has(s.id)),
    edges,
  );

  return { services: mergeLayout(base, edges), edges };
}

/** STUB-MAP-NODE-LAYOUT → PATCH /map/nodes/{id} */
export function updateNodeLayout(
  id: string,
  patch: NodeLayoutPatch,
): ServiceNode | null {
  const base = fixtureServices.find((s) => s.id === id);
  if (!base) return null;

  const store = getLayoutStore();
  const prev = store[id] ?? {};
  const next = {
    ...prev,
    ...(patch.x !== undefined ? { x: patch.x } : {}),
    ...(patch.y !== undefined ? { y: patch.y } : {}),
    ...(patch.label !== undefined ? { label: patch.label } : {}),
    ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
  };
  store[id] = next;
  saveLayoutStore(store);

  return {
    ...base,
    x: next.x ?? base.x,
    y: next.y ?? base.y,
    label: next.label ?? base.label,
    icon: next.icon ?? base.icon,
    state: "ok",
  };
}

/** STUB-MAP-LAYOUT-RESET → DELETE /map/layout */
export function resetNodeLayout(): void {
  removeKey(LAYOUT_KEY);
}

/** Сброс только позиций — следующий заход снова запустит автолэйаут */
export function resetNodePositions(): void {
  const store = getLayoutStore();
  let changed = false;
  for (const id of Object.keys(store)) {
    const entry = store[id];
    if (entry.x === undefined && entry.y === undefined) continue;
    const { x: _x, y: _y, ...rest } = entry;
    if (Object.keys(rest).length === 0) {
      delete store[id];
    } else {
      store[id] = rest;
    }
    changed = true;
  }
  if (changed) saveLayoutStore(store);
  if (Object.keys(store).length === 0) removeKey(LAYOUT_KEY);
  removeKey(CAMERA_KEY);
}

/** Сохранить позиции после первой раскладки / пересборки */
export function saveGraphPositions(
  nodes: { id: string; x: number; y: number }[],
): void {
  const store = getLayoutStore();
  for (const n of nodes) {
    store[n.id] = { ...store[n.id], x: n.x, y: n.y };
  }
  saveLayoutStore(store);
}

/** Есть ли сохранённые координаты для всех узлов текущего графа */
export function hasSavedPositionsFor(nodeIds: string[]): boolean {
  if (nodeIds.length === 0) return false;
  const store = getLayoutStore();
  return nodeIds.every(
    (id) => store[id]?.x !== undefined && store[id]?.y !== undefined,
  );
}

export function saveMapCamera(camera: SavedCamera): void {
  writeJson(CAMERA_KEY, camera);
}

export function loadMapCamera(): SavedCamera | null {
  const c = readJson<SavedCamera | null>(CAMERA_KEY, null);
  if (!c) return null;
  if (
    typeof c.x !== "number" ||
    typeof c.y !== "number" ||
    typeof c.zoom !== "number"
  ) {
    return null;
  }
  return c;
}

export function hasCustomNodeLayout(): boolean {
  return Object.keys(getLayoutStore()).length > 0;
}

export function hasCustomNodePositions(): boolean {
  const store = getLayoutStore();
  return Object.values(store).some(
    (e) => e.x !== undefined || e.y !== undefined,
  );
}

/** STUB-MAP-SLOW → GET /map/slow-edges */
export function getSlowEdges(limit = 5): ServiceEdge[] {
  return [...buildEdges()]
    .sort((a, b) => b.latencyP95Ms - a.latencyP95Ms)
    .slice(0, limit);
}

/** STUB-MAP-VIOLATIONS → GET /map/violations */
export function getViolations(): ThresholdViolation[] {
  const t = getThresholds();
  const layout = getLayoutStore();
  return buildEdges()
    .filter((e) => e.state === "bad")
    .map((e) => {
      const reasons: string[] = [];
      if (e.latencyP95Ms >= t.maxLatencyMs) {
        reasons.push(`latency p95 ${e.latencyP95Ms} ≥ ${t.maxLatencyMs} мс`);
      }
      if (e.errorRate >= t.maxErrorRate) {
        reasons.push(`error rate ${e.errorRate}% ≥ ${t.maxErrorRate}%`);
      }
      const srcLabel = layout[e.source]?.label || e.source;
      const tgtLabel = layout[e.target]?.label || e.target;
      return {
        edgeId: e.id,
        label: `${srcLabel} → ${tgtLabel}`,
        latencyP95Ms: e.latencyP95Ms,
        errorRate: e.errorRate,
        reasons,
      };
    });
}

/** STUB-EDGE-GET → GET /edges/{id} */
export function getEdge(id: string): ServiceEdge | null {
  return buildEdges().find((e) => e.id === id) ?? null;
}
