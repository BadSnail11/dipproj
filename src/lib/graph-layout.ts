import type { ServiceNode } from "./types";

/** Опорные размеры узла для шага колонки/ряда */
export const LAYOUT_NODE_W = 180;
export const LAYOUT_NODE_H = 64;

const COL_GAP = 88;
const ROW_GAP = 32;

type Link = { source: string; target: string };

/**
 * Слоистый автолэйаут слева направо.
 * Порядок в слое подбирается так, чтобы соседние рёбра реже пересекались.
 */
export function layoutLayered(
  nodes: ServiceNode[],
  edges: Link[],
): ServiceNode[] {
  if (nodes.length === 0) return nodes;
  if (nodes.length === 1) {
    return [{ ...nodes[0], x: -LAYOUT_NODE_W / 2, y: -LAYOUT_NODE_H / 2 }];
  }

  const ids = new Set(nodes.map((n) => n.id));
  const links = normalizeLinks(edges, ids);
  const { ordered } = stacked(nodes, links);
  return place(nodes, ordered);
}

export type Point = { x: number; y: number };

type Center = {
  id: string;
  cx: number;
  cy: number;
  halfW?: number;
  halfH?: number;
  radius?: number;
};

type Box = { id: string; x: number; y: number; w: number; h: number; radius?: number };

/**
 * Прямой отрезок между границами текущих фигур.
 * Ключ — `${source}>${target}`.
 */
export function edgeRoutes(centers: Center[], edges: Link[]): Map<string, Point[]> {
  const routes = new Map<string, Point[]>();
  if (centers.length === 0) return routes;
  const boxes = new Map(centers.map((c) => [c.id, boxOf(c)]));
  for (const link of normalizeLinks(edges, new Set(boxes.keys()))) {
    const source = boxes.get(link.source)!;
    const target = boxes.get(link.target)!;
    routes.set(`${link.source}>${link.target}`, [
      borderToward(source, target),
      borderToward(target, source),
    ]);
  }
  return routes;
}

function boxOf(center: Center): Box {
  if (center.radius && center.radius > 0) {
    return {
      id: center.id,
      x: center.cx - center.radius,
      y: center.cy - center.radius,
      w: center.radius * 2,
      h: center.radius * 2,
      radius: center.radius,
    };
  }
  const halfW = center.halfW ?? LAYOUT_NODE_W / 2;
  const halfH = center.halfH ?? LAYOUT_NODE_H / 2;
  return {
    id: center.id,
    x: center.cx - halfW,
    y: center.cy - halfH,
    w: halfW * 2,
    h: halfH * 2,
  };
}

/** Точка, где луч из центра `from` в центр `toward` пересекает границу `from`. */
function borderToward(from: Box, toward: Box): Point {
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  const dx = toward.x + toward.w / 2 - cx;
  const dy = toward.y + toward.h / 2 - cy;
  const length = Math.hypot(dx, dy);
  if (length < 1) return { x: cx, y: cy };
  if (from.radius && from.radius > 0) {
    return {
      x: cx + (dx / length) * from.radius,
      y: cy + (dy / length) * from.radius,
    };
  }
  const scaleX = dx === 0 ? Infinity : from.w / 2 / Math.abs(dx);
  const scaleY = dy === 0 ? Infinity : from.h / 2 / Math.abs(dy);
  const t = Math.min(scaleX, scaleY);
  return { x: cx + dx * t, y: cy + dy * t };
}

function stacked(nodes: ServiceNode[], links: Link[]) {
  const rank = assignRanks(nodes, links);
  const withDummies = insertDummies(rank, links);
  const ordered = reduceCrossings(withDummies.layers, withDummies.adj);
  untangleReals(ordered, links, rank);
  return { rank, ordered };
}

function untangleReals(
  layers: string[][],
  links: Link[],
  rank: Map<string, number>,
) {
  const cost = () => routedCrossings(layers, links, rank);
  for (let pass = 0; pass < 30; pass++) {
    let improved = false;
    for (const layer of layers) {
      for (let i = 0; i < layer.length - 1; i++) {
        const before = cost();
        const tmp = layer[i];
        layer[i] = layer[i + 1];
        layer[i + 1] = tmp;
        if (cost() < before) improved = true;
        else {
          layer[i + 1] = layer[i];
          layer[i] = tmp;
        }
      }
    }
    if (!improved) break;
  }
}

function routedCrossings(
  layers: string[][],
  links: Link[],
  rank: Map<string, number>,
) {
  const cx = new Map<string, number>();
  const cy = new Map<string, number>();
  const bounds = layers.map((layer, L) => {
    layer.forEach((id, i) => {
      cx.set(id, L * 100);
      cy.set(id, i * 10);
    });
    return { left: L * 100 - 20, right: L * 100 + 20 };
  });
  const rankOf = (id: string) =>
    id.startsWith("·") ? Number(id.split(":")[1]) : (rank.get(id) ?? 0);
  const segs: { a: Point; b: Point; s: string; t: string }[] = [];
  links.forEach((e, idx) => {
    const rs = rank.get(e.source) ?? 0;
    const rt = rank.get(e.target) ?? 0;
    const steps = [e.source];
    if (rs <= rt) {
      for (let r = rs + 1; r < rt; r++) steps.push(`·${idx}:${r}`);
    } else {
      for (let r = rs - 1; r > rt; r--) steps.push(`·${idx}:${r}`);
    }
    steps.push(e.target);
    const pts: Point[] = [];
    const push = (p: Point) => {
      const last = pts[pts.length - 1];
      if (!last || last.x !== p.x || last.y !== p.y) pts.push(p);
    };
    for (let i = 0; i < steps.length - 1; i++) {
      const a = steps[i];
      const b = steps[i + 1];
      const ay = cy.get(a);
      const by = cy.get(b);
      const ax = cx.get(a);
      const bx = cx.get(b);
      if (ay === undefined || by === undefined || ax === undefined || bx === undefined) {
        continue;
      }
      const dir = rankOf(b) >= rankOf(a) ? 1 : -1;
      const aX = a.startsWith("·")
        ? dir > 0
          ? bounds[rankOf(a)].right
          : bounds[rankOf(a)].left
        : ax + dir * 20;
      const bX = b.startsWith("·")
        ? dir > 0
          ? bounds[rankOf(b)].left
          : bounds[rankOf(b)].right
        : bx - dir * 20;
      push({ x: aX, y: ay });
      push({ x: bX, y: by });
    }
    for (let i = 1; i < pts.length; i++) {
      segs.push({ a: pts[i - 1], b: pts[i], s: e.source, t: e.target });
    }
  });
  let n = 0;
  const orient = (p: Point, q: Point, r: Point) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const A = segs[i];
      const B = segs[j];
      if (A.s === B.s || A.s === B.t || A.t === B.s || A.t === B.t) continue;
      const d1 = orient(A.a, A.b, B.a);
      const d2 = orient(A.a, A.b, B.b);
      const d3 = orient(B.a, B.b, A.a);
      const d4 = orient(B.a, B.b, A.b);
      if (d1 * d2 < 0 && d3 * d4 < 0) n += 1;
    }
  }
  return n;
}

function normalizeLinks(edges: Link[], ids: Set<string>): Link[] {
  const seen = new Set<string>();
  const links: Link[] = [];
  for (const e of edges) {
    if (!ids.has(e.source) || !ids.has(e.target) || e.source === e.target) {
      continue;
    }
    const key = `${e.source}>${e.target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({ source: e.source, target: e.target });
  }
  return links;
}

/** Длиннейший путь, ограниченный числом узлов — циклы не зацикливают ранг */
function assignRanks(nodes: ServiceNode[], links: Link[]): Map<string, number> {
  const rank = new Map<string, number>();
  for (const n of nodes) rank.set(n.id, 0);
  const limit = nodes.length;
  for (let iter = 0; iter < limit; iter++) {
    let changed = false;
    for (const e of links) {
      const next = (rank.get(e.source) ?? 0) + 1;
      if (next >= limit) continue;
      if ((rank.get(e.target) ?? 0) < next) {
        rank.set(e.target, next);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return rank;
}

function insertDummies(rank: Map<string, number>, links: Link[]) {
  const maxR = Math.max(0, ...rank.values());
  const layers: string[][] = Array.from({ length: maxR + 1 }, () => []);
  for (const [id, r] of rank) {
    layers[r].push(id);
  }
  for (const layer of layers) {
    layer.sort((a, b) => a.localeCompare(b, "ru"));
  }

  const adj = new Map<string, Set<string>>();
  const touch = (a: string, b: string) => {
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  };

  links.forEach((e, idx) => {
    const rs = rank.get(e.source) ?? 0;
    const rt = rank.get(e.target) ?? 0;
    if (rs === rt) {
      touch(e.source, e.target);
      return;
    }
    const forward = rs < rt;
    const from = forward ? e.source : e.target;
    const to = forward ? e.target : e.source;
    const r0 = Math.min(rs, rt);
    const r1 = Math.max(rs, rt);
    let prev = from;
    for (let r = r0 + 1; r < r1; r++) {
      const dummy = `·${idx}:${r}`;
      layers[r].push(dummy);
      touch(prev, dummy);
      prev = dummy;
    }
    touch(prev, to);
  });

  return { layers, adj };
}

function reduceCrossings(layerIds: string[][], adj: Map<string, Set<string>>) {
  const layers = layerIds.map((l) => [...l]);

  const indexOf = () => {
    const m = new Map<string, number>();
    layers.forEach((l) => l.forEach((id, i) => m.set(id, i)));
    return m;
  };

  const barycenter = (
    id: string,
    neighborLayer: string[],
    index: Map<string, number>,
  ) => {
    const friends = adj.get(id);
    if (!friends || friends.size === 0) return index.get(id) ?? 0;
    let sum = 0;
    let n = 0;
    for (const other of neighborLayer) {
      if (!friends.has(other)) continue;
      sum += index.get(other) ?? 0;
      n += 1;
    }
    if (n === 0) return index.get(id) ?? 0;
    return sum / n;
  };

  for (let sweep = 0; sweep < 10; sweep++) {
    for (let L = 1; L < layers.length; L++) {
      const index = indexOf();
      const scored = layers[L].map((id, i) => ({
        id,
        i,
        b: barycenter(id, layers[L - 1], index),
      }));
      scored.sort((a, b) => a.b - b.b || a.i - b.i);
      layers[L] = scored.map((s) => s.id);
    }
    for (let L = layers.length - 2; L >= 0; L--) {
      const index = indexOf();
      const scored = layers[L].map((id, i) => ({
        id,
        i,
        b: barycenter(id, layers[L + 1], index),
      }));
      scored.sort((a, b) => a.b - b.b || a.i - b.i);
      layers[L] = scored.map((s) => s.id);
    }
  }

  transpose(layers, adj);
  return layers;
}

function transpose(layers: string[][], adj: Map<string, Set<string>>) {
  const pairsBetween = (left: string[], right: string[]) => {
    const posR = new Map(right.map((id, i) => [id, i]));
    const pairs: [number, number][] = [];
    left.forEach((id, i) => {
      const friends = adj.get(id);
      if (!friends) return;
      for (const other of friends) {
        const j = posR.get(other);
        if (j !== undefined) pairs.push([i, j]);
      }
    });
    return pairs;
  };

  const countInv = (pairs: [number, number][]) => {
    let c = 0;
    for (let i = 0; i < pairs.length; i++) {
      for (let j = i + 1; j < pairs.length; j++) {
        const [a, b] = pairs[i];
        const [c1, d] = pairs[j];
        if ((a - c1) * (b - d) < 0) c += 1;
      }
    }
    return c;
  };

  const layerCost = (L: number) => {
    let c = 0;
    if (L > 0) c += countInv(pairsBetween(layers[L - 1], layers[L]));
    if (L + 1 < layers.length) {
      c += countInv(pairsBetween(layers[L], layers[L + 1]));
    }
    return c;
  };

  for (let pass = 0; pass < 24; pass++) {
    let improved = false;
    for (let L = 0; L < layers.length; L++) {
      for (let i = 0; i < layers[L].length - 1; i++) {
        const before = layerCost(L);
        const tmp = layers[L][i];
        layers[L][i] = layers[L][i + 1];
        layers[L][i + 1] = tmp;
        const after = layerCost(L);
        if (after < before) {
          improved = true;
        } else {
          layers[L][i + 1] = layers[L][i];
          layers[L][i] = tmp;
        }
      }
    }
    if (!improved) break;
  }
}

function place(nodes: ServiceNode[], layers: string[][]): ServiceNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const colW = LAYOUT_NODE_W + COL_GAP;
  const rowH = LAYOUT_NODE_H + ROW_GAP;
  const result: ServiceNode[] = [];
  layers.forEach((layer, L) => {
    const totalH = layer.length * rowH - ROW_GAP;
    layer.forEach((id, i) => {
      const n = byId.get(id);
      if (!n) return;
      result.push({
        ...n,
        x: Math.round(L * colW),
        y: Math.round(i * rowH - totalH / 2),
      });
    });
  });
  for (const n of nodes) {
    if (!result.some((r) => r.id === n.id)) {
      result.push(n);
    }
  }
  return result;
}
