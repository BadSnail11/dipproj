"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  hasSavedPositionsFor,
  loadMapCamera,
  resetNodePositions,
  saveGraphPositions,
  saveMapCamera,
  updateNodeLayout,
} from "@/lib/api/client";
import { LAYOUT_NODE_H, LAYOUT_NODE_W, layoutLayered, edgeRoutes } from "@/lib/graph-layout";
import { displayName } from "@/lib/service-icons";
import type { HealthState, ServiceEdge, ServiceNode } from "@/lib/types";
import { Disclosure } from "../ui/Disclosure";
import { MapLegend } from "./MapLegend";
import styles from "./Map.module.css";

const stroke: Record<HealthState, string> = {
  ok: "var(--state-ok)",
  warn: "var(--state-warn)",
  bad: "var(--state-bad)",
};

const NODE_H = LAYOUT_NODE_H;
const NODE_W = LAYOUT_NODE_W;
const NODE_R = 30;
const NODE_MARK = 8;
const LABEL_GAP = 6;
const LABEL_H = 22;
const LABEL_FONT = '600 12px "IBM Plex Sans", "Segoe UI", "Source Sans 3", sans-serif';
const NODE_LABEL_FONT = '650 13px "IBM Plex Sans", "Segoe UI", "Source Sans 3", sans-serif';
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const WORLD = 8000;
const PAD = 56;
const SUMMARY_DRAWER_W = 340;

type Camera = { x: number; y: number; zoom: number };
type Frame = { x: number; y: number; w: number; h: number };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

let measureCtx: CanvasRenderingContext2D | null = null;

function measureTextWidth(text: string, font: string): number {
  if (typeof document === "undefined") {
    return text.length * (font.includes("11px") ? 6.2 : 7.4);
  }
  if (!measureCtx) {
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  if (!measureCtx) return text.length * 7;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

const stateLabel: Record<HealthState, string> = {
  ok: "норма",
  warn: "предупреждение",
  bad: "нарушение",
};

function nodeSubtitle(n: ServiceNode) {
  return `${n.requestRate} req/s · ${stateLabel[n.state]}`;
}

function edgeCaption(edge: ServiceEdge) {
  return `${edge.calls} · p95 ${edge.latencyP95Ms} мс · ${edge.errorRate}%`;
}

function hoverCaption(
  text: string,
  point: { x: number; y: number },
  color: string,
  zoom: number,
) {
  const w = Math.ceil(measureTextWidth(text, LABEL_FONT) + 16);
  const offset = 16 / zoom;
  return (
    <g
      transform={`translate(${point.x - w / 2} ${point.y + offset})`}
      pointerEvents="none"
    >
      <rect
        width={w}
        height={LABEL_H}
        rx={5}
        fill="var(--surface)"
        stroke={color}
        strokeWidth={1.5}
      />
      <text
        x={8}
        y={LABEL_H / 2 + 0.5}
        dominantBaseline="middle"
        className={styles.edgeLabelText}
      >
        {text}
      </text>
    </g>
  );
}

function nodeCenter(n: ServiceNode): { x: number; y: number } {
  return { x: n.x + NODE_W / 2, y: n.y + NODE_H / 2 };
}

function nodeExtent(n: ServiceNode) {
  const c = nodeCenter(n);
  const textW = measureTextWidth(displayName(n), NODE_LABEL_FONT);
  return {
    minX: Math.min(c.x - NODE_R, c.x - textW / 2),
    minY: c.y - NODE_R,
    maxX: Math.max(c.x + NODE_R, c.x + textW / 2),
    maxY: c.y + NODE_R + LABEL_GAP + 16,
  };
}

function routeCenters(nodes: ServiceNode[]) {
  return nodes.map((n) => {
    const c = nodeCenter(n);
    return { id: n.id, cx: c.x, cy: c.y, radius: NODE_R };
  });
}

function cameraForBounds(
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  vw: number,
  vh: number,
  margin = 0.92,
  frame?: Frame,
  minZoom = MIN_ZOOM,
): Camera {
  const box = frame ?? { x: 0, y: 0, w: vw, h: vh };
  const worldW = Math.max(maxX - minX, 1);
  const worldH = Math.max(maxY - minY, 1);
  const zoom = clamp(
    Math.min(box.w / worldW, box.h / worldH) * margin,
    minZoom,
    MAX_ZOOM,
  );
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return {
    zoom,
    x: box.x + box.w / 2 - cx * zoom,
    y: box.y + box.h / 2 - cy * zoom,
  };
}

function contentBounds(
  nodes: ServiceNode[],
  links: { source: string; target: string }[],
) {
  if (nodes.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const box = nodeExtent(n);
    minX = Math.min(minX, box.minX);
    minY = Math.min(minY, box.minY);
    maxX = Math.max(maxX, box.maxX);
    maxY = Math.max(maxY, box.maxY);
  }
  const routes = edgeRoutes(routeCenters(nodes), links);
  for (const pts of routes.values()) {
    for (const p of pts) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Прямоугольник вьюпорта, который не закрыт панелью сводки. */
function freeFrame(
  vp: { w: number; h: number },
  obstacle: Frame | null,
  contentW: number,
  contentH: number,
): Frame {
  const full = { x: 0, y: 0, w: vp.w, h: vp.h };
  if (!obstacle) return full;
  const gap = 12;
  const candidates: Frame[] = [];
  const leftW = obstacle.x - gap;
  if (leftW >= 80) candidates.push({ x: 0, y: 0, w: leftW, h: vp.h });
  const rightX = obstacle.x + obstacle.w + gap;
  if (vp.w - rightX >= 80) {
    candidates.push({ x: rightX, y: 0, w: vp.w - rightX, h: vp.h });
  }
  const topH = obstacle.y - gap;
  if (topH >= 80) candidates.push({ x: 0, y: 0, w: vp.w, h: topH });
  const bottomY = obstacle.y + obstacle.h + gap;
  if (vp.h - bottomY >= 80) {
    candidates.push({ x: 0, y: bottomY, w: vp.w, h: vp.h - bottomY });
  }
  if (candidates.length === 0) return full;
  const zoomOf = (f: Frame) =>
    Math.min(f.w / Math.max(contentW, 1), f.h / Math.max(contentH, 1));
  candidates.sort((a, b) => zoomOf(b) - zoomOf(a));
  return candidates[0];
}

function cameraForEdge(
  a: ServiceNode,
  b: ServiceNode,
  vw: number,
  vh: number,
): Camera {
  const drawer = Math.min(SUMMARY_DRAWER_W, vw * 0.88);
  const viewW = Math.max(vw - drawer, 1);
  const ea = nodeExtent(a);
  const eb = nodeExtent(b);
  return cameraForBounds(
    Math.min(ea.minX, eb.minX) - PAD,
    Math.min(ea.minY, eb.minY) - PAD,
    Math.max(ea.maxX, eb.maxX) + PAD,
    Math.max(ea.maxY, eb.maxY) + PAD,
    viewW,
    vh,
    0.9,
  );
}

function cameraForNode(
  n: ServiceNode,
  vw: number,
  vh: number,
  zoom: number,
): Camera {
  const z = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  const { x: cx, y: cy } = nodeCenter(n);
  return {
    zoom: z,
    x: vw / 2 - cx * z,
    y: vh / 2 - cy * z,
  };
}

export function ServiceMap({
  services,
  edges,
  mapQuery,
  focusEdgeId = null,
  highlightNodeIds = null,
  focusNodeId = null,
  onNodesChange,
  onRequestRelayout,
  cornerAction,
  emptyNote,
}: {
  services: ServiceNode[];
  edges: ServiceEdge[];
  mapQuery: string;
  focusEdgeId?: string | null;
  /** null — поиск неактивен; [] — нет совпадений; иначе id подсвеченных */
  highlightNodeIds?: string[] | null;
  focusNodeId?: string | null;
  onNodesChange?: (nodes: ServiceNode[]) => void;
  onRequestRelayout?: () => ServiceNode[];
  cornerAction?: ReactNode;
  emptyNote?: string;
}) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState(services);
  const [camera, setCamera] = useState<Camera>({ x: 40, y: 40, zoom: 1 });
  const [viewport, setViewport] = useState({ w: 800, h: 560 });
  const [cameraAnimating, setCameraAnimating] = useState(false);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const focusRestoreRef = useRef<Camera | null>(null);
  const edgeLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;

  const dragRef = useRef<{
    id: string;
    offsetX: number;
    offsetY: number;
    moved: boolean;
    x: number;
    y: number;
  } | null>(null);

  const panRef = useRef<{
    startSvgX: number;
    startSvgY: number;
    camX: number;
    camY: number;
  } | null>(null);

  const publishNodes = useCallback(
    (next: ServiceNode[], notifyParent: boolean) => {
      nodesRef.current = next;
      setNodes(next);
      if (notifyParent) onNodesChange?.(next);
    },
    [onNodesChange],
  );

  const cornerObstacle = useCallback((): Frame | null => {
    const wrap = wrapRef.current;
    const host = wrap?.querySelector(`.${styles.viewportCorner}`);
    if (!wrap || !host) return null;
    const area = wrap.getBoundingClientRect();
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const child of host.children) {
      if (!(child instanceof HTMLElement)) continue;
      const box = child.getBoundingClientRect();
      if (box.width < 8 || box.height < 8) continue;
      minX = Math.min(minX, box.left);
      minY = Math.min(minY, box.top);
      maxX = Math.max(maxX, box.right);
      maxY = Math.max(maxY, box.bottom);
    }
    if (minX === Infinity) return null;
    return {
      x: minX - area.left,
      y: minY - area.top,
      w: maxX - minX,
      h: maxY - minY,
    };
  }, []);

  const fitCamera = useCallback(
    (list: ServiceNode[], animate: boolean, persist: boolean) => {
      const vp = viewportRef.current;
      const bounds = contentBounds(list, edgesRef.current);
      let cam: Camera = { x: 40, y: 40, zoom: 1 };
      if (bounds) {
        const minX = bounds.minX - PAD;
        const minY = bounds.minY - PAD;
        const maxX = bounds.maxX + PAD;
        const maxY = bounds.maxY + PAD;
        const frame = freeFrame(
          vp,
          cornerObstacle(),
          maxX - minX,
          maxY - minY,
        );
        cam = cameraForBounds(
          minX,
          minY,
          maxX,
          maxY,
          vp.w,
          vp.h,
          0.92,
          frame,
          0.05,
        );
      }
      setCameraAnimating(animate);
      setCamera(cam);
      if (persist) saveMapCamera(cam);
    },
    [cornerObstacle],
  );

  const structureKey = useMemo(
    () =>
      `${services
        .map((s) => s.id)
        .slice()
        .sort()
        .join(",")}::${edges
        .map((e) => e.id)
        .slice()
        .sort()
        .join(",")}`,
    [services, edges],
  );

  useEffect(() => {
    const ids = services.map((s) => s.id);
    const restored = hasSavedPositionsFor(ids);
    publishNodes(services, false);
    if (restored) {
      const savedCam = loadMapCamera();
      if (savedCam) {
        setCameraAnimating(false);
        setCamera(savedCam);
      } else {
        fitCamera(services, false, true);
      }
    } else {
      saveGraphPositions(services);
      fitCamera(services, true, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey]);

  useEffect(() => {
    return () => {
      if (edgeLeaveTimer.current) clearTimeout(edgeLeaveTimer.current);
    };
  }, []);

  useEffect(() => {
    if (focusEdgeId) {
      const edge = edges.find((e) => e.id === focusEdgeId);
      const a = edge
        ? nodesRef.current.find((n) => n.id === edge.source)
        : undefined;
      const b = edge
        ? nodesRef.current.find((n) => n.id === edge.target)
        : undefined;
      if (!edge || !a || !b) return;
      if (!focusRestoreRef.current) {
        focusRestoreRef.current = { ...cameraRef.current };
      }
      const vp = viewportRef.current;
      setCameraAnimating(true);
      setCamera(cameraForEdge(a, b, vp.w, vp.h));
      return;
    }
    if (focusRestoreRef.current) {
      setCameraAnimating(true);
      setCamera(focusRestoreRef.current);
      focusRestoreRef.current = null;
    }
  }, [focusEdgeId, edges]);

  useEffect(() => {
    if (!focusNodeId) return;
    const node = nodesRef.current.find((n) => n.id === focusNodeId);
    if (!node) return;
    const vp = viewportRef.current;
    const zoom = Math.max(cameraRef.current.zoom, 1);
    setCameraAnimating(true);
    const cam = cameraForNode(node, vp.w, vp.h, zoom);
    setCamera(cam);
    persistCamera(cam);
  }, [focusNodeId]);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    function applySize(width: number, height: number) {
      const w = Math.max(320, width);
      const h = Math.max(360, height);
      setViewport({ w, h });
    }

    applySize(el.clientWidth, el.clientHeight);
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr) return;
      applySize(cr.width, cr.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const byId = Object.fromEntries(nodes.map((s) => [s.id, s]));
  const routes = useMemo(
    () => edgeRoutes(routeCenters(nodes), edges),
    [nodes, edges],
  );
  const q = mapQuery
    ? mapQuery.startsWith("?")
      ? mapQuery
      : `?${mapQuery}`
    : "";

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  }, []);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const svg = clientToSvg(clientX, clientY);
      const cam = cameraRef.current;
      return {
        x: (svg.x - cam.x) / cam.zoom,
        y: (svg.y - cam.y) / cam.zoom,
      };
    },
    [clientToSvg],
  );

  function onBackgroundPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return;
    if ((e.target as Element).closest(`.${styles.node}`)) return;
    if ((e.target as Element).closest(`.${styles.edgeHit}`)) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = clientToSvg(e.clientX, e.clientY);
    panRef.current = {
      startSvgX: p.x,
      startSvgY: p.y,
      camX: cameraRef.current.x,
      camY: cameraRef.current.y,
    };
  }

  function onBackgroundPointerMove(e: React.PointerEvent) {
    if (dragRef.current) return;
    const pan = panRef.current;
    if (!pan) return;
    setCameraAnimating(false);
    const p = clientToSvg(e.clientX, e.clientY);
    setCamera((c) => ({
      ...c,
      x: pan.camX + (p.x - pan.startSvgX),
      y: pan.camY + (p.y - pan.startSvgY),
    }));
  }

  function onBackgroundPointerUp(e: React.PointerEvent) {
    if (!panRef.current) return;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    panRef.current = null;
    persistCamera(cameraRef.current);
  }

  function onNodePointerDown(e: React.PointerEvent, node: ServiceNode) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    panRef.current = null;
    setCameraAnimating(false);
    const p = clientToWorld(e.clientX, e.clientY);
    dragRef.current = {
      id: node.id,
      offsetX: p.x - node.x,
      offsetY: p.y - node.y,
      moved: false,
      x: node.x,
      y: node.y,
    };
    setHoveredNodeId(null);
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* указатель уже отпущен */
    }
  }

  function onNodePointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const p = clientToWorld(e.clientX, e.clientY);
    const x = p.x - drag.offsetX;
    const y = p.y - drag.offsetY;
    if (Math.abs(x - drag.x) > 1 || Math.abs(y - drag.y) > 1) {
      drag.moved = true;
    }
    drag.x = x;
    drag.y = y;
    const next = nodesRef.current.map((n) =>
      n.id === drag.id ? { ...n, x, y } : n,
    );
    publishNodes(next, false);
  }

  function onNodePointerUp(e: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    try {
      (e.currentTarget as Element).releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
    if (drag.moved) {
      updateNodeLayout(drag.id, { x: drag.x, y: drag.y });
      publishNodes(nodesRef.current, true);
    } else {
      setHoveredNodeId(drag.id);
    }
    dragRef.current = null;
  }

  function persistCamera(next: Camera) {
    saveMapCamera(next);
  }

  function onWheel(e: React.WheelEvent) {
    e.preventDefault();
    setCameraAnimating(false);
    const svg = clientToSvg(e.clientX, e.clientY);
    const cam = cameraRef.current;
    const worldX = (svg.x - cam.x) / cam.zoom;
    const worldY = (svg.y - cam.y) / cam.zoom;
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    const zoom = clamp(cam.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    const next = {
      zoom,
      x: svg.x - worldX * zoom,
      y: svg.y - worldY * zoom,
    };
    setCamera(next);
    persistCamera(next);
  }

  function resetCamera() {
    focusRestoreRef.current = null;
    fitCamera(nodesRef.current, true, true);
  }

  function applyAutoLayout() {
    focusRestoreRef.current = null;
    resetNodePositions();
    const fromParent = onRequestRelayout?.();
    const base = fromParent?.length
      ? fromParent
      : nodesRef.current.map((n) => ({ ...n }));
    const laid = layoutLayered(base, edgesRef.current);
    saveGraphPositions(laid);
    publishNodes(laid, true);
    fitCamera(laid, true, true);
  }

  const worldTransform = `translate(${camera.x} ${camera.y}) scale(${camera.zoom})`;

  return (
    <div className={styles.mapWrap}>
      <div ref={wrapRef} className={styles.viewport}>
        {cornerAction ? (
          <div className={styles.viewportCorner}>{cornerAction}</div>
        ) : null}
        {nodes.length === 0 && emptyNote ? (
          <div className={styles.emptyNote} role="status">
            <p>{emptyNote}</p>
          </div>
        ) : null}
        <svg
          ref={svgRef}
          className={styles.svg}
          viewBox={`0 0 ${viewport.w} ${viewport.h}`}
          role="img"
          aria-label="Карта сервисов"
          onPointerDown={onBackgroundPointerDown}
          onPointerMove={onBackgroundPointerMove}
          onPointerUp={onBackgroundPointerUp}
          onPointerCancel={onBackgroundPointerUp}
          onWheel={onWheel}
        >
          <defs>
            <pattern
              id="depmap-grid"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1" cy="1" r="1" fill="var(--border)" />
            </pattern>
            <filter
              id="edge-glow"
              x="-40%"
              y="-40%"
              width="180%"
              height="180%"
            >
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <rect
            className={styles.panSurface}
            x={0}
            y={0}
            width={viewport.w}
            height={viewport.h}
            fill="transparent"
          />
          <g
            className={cameraAnimating ? styles.worldAnim : undefined}
            transform={worldTransform}
          >
            <rect
              x={-WORLD}
              y={-WORLD}
              width={WORLD * 2}
              height={WORLD * 2}
              fill="url(#depmap-grid)"
              pointerEvents="none"
            />
            {edges.map((e) => {
              const a = byId[e.source];
              const b = byId[e.target];
              if (!a || !b) return null;
              const c1 = nodeCenter(a);
              const c2 = nodeCenter(b);
              const pts = routes.get(`${e.source}>${e.target}`) ?? [
                { x: c1.x, y: c1.y },
                { x: c2.x, y: c2.y },
              ];
              const line = pts
                .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                .join(" ");
              const active =
                focusEdgeId === e.id || hoveredEdgeId === e.id;
              const searchActive = highlightNodeIds !== null;
              const touchesHit =
                searchActive &&
                (highlightNodeIds.includes(e.source) ||
                  highlightNodeIds.includes(e.target));
              const edgeDimmed = searchActive && !touchesHit && !active;
              const edgeColor = stroke[e.state];
              return (
                <g
                  key={e.id}
                  className={`${styles.edgeHit} ${
                    edgeDimmed ? styles.nodeDimmed : ""
                  }`}
                  onPointerDown={(ev) => ev.stopPropagation()}
                >
                  <path
                    className={`${styles.edge} ${active ? styles.edgeFocus : ""}`}
                    d={line}
                    stroke={edgeColor}
                    opacity={active ? 1 : touchesHit ? 0.75 : 0.55}
                    filter={active ? "url(#edge-glow)" : undefined}
                    pointerEvents="none"
                  />
                  <path
                    d={line}
                    stroke="transparent"
                    strokeWidth={22}
                    fill="none"
                    className={styles.edgeHitArea}
                    tabIndex={0}
                    role="link"
                    aria-label={`${displayName(a)} → ${displayName(b)}`}
                    onPointerEnter={(ev) => {
                      if (edgeLeaveTimer.current) {
                        clearTimeout(edgeLeaveTimer.current);
                        edgeLeaveTimer.current = null;
                      }
                      setHoveredEdgeId(e.id);
                      setHoverPoint(clientToWorld(ev.clientX, ev.clientY));
                    }}
                    onPointerMove={(ev) => {
                      setHoverPoint(clientToWorld(ev.clientX, ev.clientY));
                    }}
                    onPointerLeave={() => {
                      if (edgeLeaveTimer.current) {
                        clearTimeout(edgeLeaveTimer.current);
                      }
                      edgeLeaveTimer.current = setTimeout(() => {
                        setHoveredEdgeId((cur) =>
                          cur === e.id ? null : cur,
                        );
                        setHoverPoint(null);
                        edgeLeaveTimer.current = null;
                      }, 40);
                    }}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      router.push(`/edges/${e.id}${q}`);
                    }}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        router.push(`/edges/${e.id}${q}`);
                      }
                    }}
                  >
                  </path>
                </g>
              );
            })}
            {nodes.map((s) => {
              const related =
                (focusEdgeId || hoveredEdgeId) &&
                edges.some(
                  (e) =>
                    (e.id === focusEdgeId || e.id === hoveredEdgeId) &&
                    (e.source === s.id || e.target === s.id),
                );
              const searchActive = highlightNodeIds !== null;
              const searchHit =
                searchActive && highlightNodeIds.includes(s.id);
              const dimmed = searchActive && !searchHit && !related;
              const cx = NODE_W / 2;
              const cy = NODE_H / 2;
              return (
                <g
                  key={s.id}
                  className={`${styles.node} ${
                    related ? styles.nodeFocus : ""
                  } ${searchHit ? styles.nodeSearchHit : ""} ${
                    dimmed ? styles.nodeDimmed : ""
                  }`}
                  transform={`translate(${s.x}, ${s.y})`}
                  onPointerDown={(e) => onNodePointerDown(e, s)}
                  onPointerMove={onNodePointerMove}
                  onPointerUp={onNodePointerUp}
                  onPointerCancel={onNodePointerUp}
                  onPointerEnter={() => {
                    if (dragRef.current) return;
                    setHoveredNodeId(s.id);
                  }}
                  onPointerLeave={() => {
                    if (dragRef.current?.id === s.id) return;
                    setHoveredNodeId((cur) => (cur === s.id ? null : cur));
                  }}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={NODE_R}
                    fill="var(--surface)"
                    stroke={searchHit ? "var(--accent)" : stroke[s.state]}
                    strokeWidth={searchHit || related ? 3 : 2.5}
                  />
                  <circle
                    className={styles.nodeMark}
                    cx={cx}
                    cy={cy}
                    r={NODE_MARK}
                    pointerEvents="none"
                  />
                  <text
                    x={cx}
                    y={cy + NODE_R + LABEL_GAP}
                    textAnchor="middle"
                    dominantBaseline="hanging"
                    className={styles.nodeLabel}
                  >
                    {displayName(s)}
                  </text>
                </g>
              );
            })}
            {(() => {
              const edge = edges.find((item) => item.id === hoveredEdgeId);
              if (!edge || !hoverPoint) return null;
              return hoverCaption(
                edgeCaption(edge),
                hoverPoint,
                stroke[edge.state],
                camera.zoom,
              );
            })()}
            {(() => {
              const node = nodes.find((item) => item.id === hoveredNodeId);
              if (!node) return null;
              const c = nodeCenter(node);
              const text = nodeSubtitle(node);
              const w = Math.ceil(measureTextWidth(text, LABEL_FONT) + 16);
              return (
                <g
                  transform={`translate(${c.x + NODE_R + 8} ${c.y - LABEL_H / 2})`}
                  pointerEvents="none"
                >
                  <rect
                    width={w}
                    height={LABEL_H}
                    rx={5}
                    fill="var(--surface)"
                    stroke={stroke[node.state]}
                    strokeWidth={1.5}
                  />
                  <text
                    x={8}
                    y={LABEL_H / 2 + 0.5}
                    dominantBaseline="middle"
                    className={styles.edgeLabelText}
                  >
                    {text}
                  </text>
                </g>
              );
            })()}
          </g>
        </svg>
      </div>
      <Disclosure className={styles.mapHelp} title="Справка по карте">
        <MapLegend />
        <p className={styles.mapHint}>
          Автолэйаут по слоям · фон — pan · колесо — zoom · тяните узлы
        </p>
      </Disclosure>
      <div className={styles.mapToolbar}>
        <div className={styles.mapToolbarActions}>
          <span className={styles.zoomBadge}>
            {Math.round(camera.zoom * 100)}%
          </span>
          <button
            type="button"
            className={styles.toolBtn}
            onClick={applyAutoLayout}
          >
            Пересобрать
          </button>
          <button type="button" className={styles.toolBtn} onClick={resetCamera}>
            Сбросить вид
          </button>
        </div>
      </div>
    </div>
  );
}
