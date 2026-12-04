"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Trace, TraceSpan } from "@/lib/types";
import {
  axisTicks,
  criticalSpanIds,
  directChildCounts,
  parentSpanById,
  traceDepth,
  traceExtentMs,
  waterfallRows,
  type WaterfallRow,
} from "@/lib/trace-waterfall";
import tl from "./TraceTimeline.module.css";

const SERVICE_COLORS: Record<string, string> = {
  gateway: "#7c3aed",
  orders: "#2563eb",
  inventory: "#0d9488",
  payment: "#ea580c",
  "payment-db": "#ca8a04",
  notify: "#9333ea",
  search: "#0284c7",
  catalog: "#16a34a",
  shipping: "#e11d48",
  "orders-db": "#b45309",
  auth: "#4f46e5",
  promo: "#db2777",
  cache: "#0f766e",
  cart: "#c026d3",
};

const FALLBACK_COLORS = [
  "#7c3aed",
  "#2563eb",
  "#ea580c",
  "#0d9488",
  "#e11d48",
  "#16a34a",
  "#ca8a04",
  "#4f46e5",
];

function serviceColor(name: string): string {
  const known = SERVICE_COLORS[name];
  if (known) return known;
  let hash = 0;
  for (const ch of name) hash = (hash * 33 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
}

function operationTag(operation: string): string | null {
  const match = operation.match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/i);
  return match ? match[1].toUpperCase() : null;
}

function ancestorIds(id: string, parents: Map<string, string>): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  let current = parents.get(id);
  while (current && !seen.has(current)) {
    ids.push(current);
    seen.add(current);
    current = parents.get(current);
  }
  return ids;
}

function hiddenByCollapse(
  id: string,
  collapsed: Set<string>,
  parents: Map<string, string>,
): boolean {
  return ancestorIds(id, parents).some((parentId) => collapsed.has(parentId));
}

type WindowMs = { start: number; end: number };

type BrushDrag = {
  kind: "new" | "move" | "resize-start" | "resize-end";
  pointerId: number;
  originMs: number;
  originX: number;
  start: number;
  end: number;
};

function clampWindow(start: number, end: number, total: number): WindowMs {
  const minSpan = Math.max(total * 0.02, 1);
  let a = Math.max(0, Math.min(start, total));
  let b = Math.max(0, Math.min(end, total));
  if (b < a) [a, b] = [b, a];
  if (b - a < minSpan) {
    b = Math.min(total, a + minSpan);
    a = Math.max(0, b - minSpan);
  }
  return { start: a, end: b };
}

function matchesQuery(span: TraceSpan, needle: string): boolean {
  if (!needle) return false;
  return (
    span.service.toLowerCase().includes(needle) ||
    span.operation.toLowerCase().includes(needle) ||
    span.id.toLowerCase().includes(needle)
  );
}

export function TraceView({
  trace,
  extra,
}: {
  trace: Trace;
  extra?: ReactNode;
}) {
  const [graphOpen, setGraphOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const total = traceExtentMs(trace);
  const [view, setView] = useState<WindowMs>({ start: 0, end: total });
  const plotRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<BrushDrag | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const fullTicks = axisTicks(total);
  const zoomed = view.end - view.start < total - 0.5;
  const ticks = useMemo(
    () =>
      Array.from({ length: 5 }, (_, index) =>
        Math.round(view.start + ((view.end - view.start) * index) / 4),
      ),
    [view.start, view.end],
  );
  const parents = useMemo(() => parentSpanById(trace.spans), [trace.spans]);
  const childCounts = useMemo(() => directChildCounts(trace.spans), [trace.spans]);
  const critical = useMemo(() => new Set(criticalSpanIds(trace)), [trace]);
  const rows = useMemo(() => waterfallRows(trace.spans), [trace.spans]);
  const root = rows[0]?.span;
  const title = root ? `${root.service}: ${root.operation}` : trace.id;
  const services = new Set(trace.spans.map((span) => span.service)).size;
  const errors = trace.spans.filter((span) => span.error).length;
  const needle = query.trim().toLowerCase();

  const matches = useMemo(
    () => rows.filter((row) => matchesQuery(row.span, needle)),
    [rows, needle],
  );

  useEffect(() => {
    setMatchIndex(0);
  }, [needle, trace.id]);

  useEffect(() => {
    setCollapsed(new Set());
    setOpened(new Set());
    setQuery("");
    setView({ start: 0, end: total });
  }, [trace.id, total]);

  useEffect(() => {
    if (!needle || matches.length === 0) return;
    const current = matches[Math.min(matchIndex, matches.length - 1)];
    document.getElementById(`span-${current.span.id}`)?.scrollIntoView({ block: "nearest" });
  }, [needle, matchIndex, matches]);

  const forcedOpen = useMemo(() => {
    const ids = new Set<string>();
    if (!needle) return ids;
    for (const row of matches) {
      for (const id of ancestorIds(row.span.id, parents)) ids.add(id);
    }
    return ids;
  }, [needle, matches, parents]);

  const rendered = rows.filter((row) => {
    const effective = new Set([...collapsed].filter((id) => !forcedOpen.has(id)));
    return !hiddenByCollapse(row.span.id, effective, parents);
  });

  function toggleCollapse(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleDetail(id: string) {
    setOpened((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function copyText(value: string) {
    void navigator.clipboard?.writeText(value).then(() => {
      setCopied(value);
      window.setTimeout(() => setCopied((current) => (current === value ? null : current)), 1200);
    });
  }

  function nextWindow(drag: BrushDrag, ms: number): WindowMs {
    if (drag.kind === "new") {
      const start = Math.min(drag.originMs, ms);
      const end = Math.max(drag.originMs, ms);
      return { start, end: Math.max(end, start + 0.001) };
    }
    if (drag.kind === "move") {
      const span = drag.end - drag.start;
      let start = drag.start + (ms - drag.originMs);
      let end = start + span;
      if (start < 0) {
        start = 0;
        end = span;
      }
      if (end > total) {
        end = total;
        start = total - span;
      }
      return { start, end };
    }
    if (drag.kind === "resize-start") {
      return clampWindow(Math.min(ms, drag.end - 1), drag.end, total);
    }
    return clampWindow(drag.start, Math.max(ms, drag.start + 1), total);
  }

  function msAt(clientX: number): number {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * total;
  }

  function brushKind(clientX: number): BrushDrag["kind"] {
    if (!zoomed || !plotRef.current) return "new";
    const rect = plotRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const current = viewRef.current;
    const startX = (current.start / total) * rect.width;
    const endX = (current.end / total) * rect.width;
    if (Math.abs(x - startX) <= 8) return "resize-start";
    if (Math.abs(x - endX) <= 8) return "resize-end";
    if (x > startX && x < endX) return "move";
    return "new";
  }

  function onBrushDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    const current = viewRef.current;
    const kind = brushKind(event.clientX);
    dragRef.current = {
      kind,
      pointerId: event.pointerId,
      originMs: msAt(event.clientX),
      originX: event.clientX,
      start: current.start,
      end: current.end,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // У синтетического события захват указателя недоступен.
    }
  }

  function onBrushMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      event.currentTarget.style.cursor =
        brushKind(event.clientX) === "new"
          ? "crosshair"
          : brushKind(event.clientX) === "move"
            ? "grab"
            : "ew-resize";
      return;
    }
    const ms = msAt(event.clientX);
    const next = nextWindow(drag, ms);
    viewRef.current = next;
    setView(next);
  }

  function onBrushUp(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.kind === "new" && Math.abs(event.clientX - drag.originX) < 6) {
      const previous = { start: drag.start, end: drag.end };
      viewRef.current = previous;
      setView(previous);
      return;
    }
    const next = clampWindow(
      nextWindow(drag, msAt(event.clientX)).start,
      nextWindow(drag, msAt(event.clientX)).end,
      total,
    );
    viewRef.current = next;
    setView(next);
  }

  function stepMatch(delta: number) {
    if (matches.length === 0) return;
    setMatchIndex((index) => (index + delta + matches.length) % matches.length);
  }

  const currentMatchId =
    needle && matches.length > 0
      ? matches[Math.min(matchIndex, matches.length - 1)].span.id
      : null;

  return (
    <div className={tl.view}>
      <div className={tl.toolbar}>
        <button
          type="button"
          className={tl.foldAll}
          aria-expanded={graphOpen}
          aria-label={graphOpen ? "Свернуть трассу" : "Развернуть трассу"}
          onClick={() => setGraphOpen((value) => !value)}
        >
          <Chevron down={graphOpen} />
        </button>
        <h1 className={tl.title} title={title}>
          {title}
        </h1>
        <button
          type="button"
          className={tl.traceId}
          title="Скопировать идентификатор"
          onClick={() => copyText(trace.id)}
        >
          {copied === trace.id ? "скопировано" : trace.id}
        </button>
        <div className={tl.find}>
          <input
            value={query}
            placeholder="Найти…"
            aria-label="Найти span"
            onChange={(event) => setQuery(event.target.value)}
          />
          {needle ? (
            <span className={tl.findCount}>
              {matches.length === 0 ? "0" : `${Math.min(matchIndex, matches.length - 1) + 1}/${matches.length}`}
            </span>
          ) : null}
          <button
            type="button"
            className={tl.iconBtn}
            aria-label="Предыдущее совпадение"
            disabled={matches.length === 0}
            onClick={() => stepMatch(-1)}
          >
            <Chevron up />
          </button>
          <button
            type="button"
            className={tl.iconBtn}
            aria-label="Следующее совпадение"
            disabled={matches.length === 0}
            onClick={() => stepMatch(1)}
          >
            <Chevron down />
          </button>
        </div>
        <div className={tl.actions}>{extra}</div>
      </div>
      <div className={tl.stats}>
        <span>
          Длительность <b>{total} мс</b>
        </span>
        <span>
          Сервисы <b>{services}</b>
        </span>
        <span>
          Глубина <b>{traceDepth(trace.spans)}</b>
        </span>
        <span>
          Спаны <b>{trace.spans.length}</b>
        </span>
        <span className={errors > 0 ? tl.bad : undefined}>
          Ошибки <b>{errors}</b>
        </span>
      </div>
      {graphOpen ? (
        <div className={tl.canvas}>
          {rows.length === 0 ? (
            <p className={tl.empty}>В трассе нет span.</p>
          ) : (
            <div className={tl.graph}>
              <div className={tl.stickyHead}>
              <div className={tl.minimap}>
                <div className={tl.miniHead}>
                  <TimeScale ticks={fullTicks} />
                  {zoomed ? (
                    <button
                      type="button"
                      className={tl.resetZoom}
                      onClick={() => setView({ start: 0, end: total })}
                    >
                      Вся трасса
                    </button>
                  ) : null}
                </div>
                <div
                  ref={plotRef}
                  className={tl.plot}
                  role="application"
                  aria-label={
                    zoomed
                      ? `Участок ${Math.round(view.start)}–${Math.round(view.end)} мс. Выделите другой отрезок или перетащите рамку.`
                      : "Выделите участок трассы, чтобы приблизить его"
                  }
                  onPointerDown={onBrushDown}
                  onPointerMove={onBrushMove}
                  onPointerUp={onBrushUp}
                  onDoubleClick={() => setView({ start: 0, end: total })}
                >
                  <svg viewBox="0 0 1000 72" preserveAspectRatio="none">
                    {rows.map((row, index) => {
                      const span = row.span;
                      const x = (span.startMs / total) * 1000;
                      const width = Math.max((span.durationMs / total) * 1000, 2);
                      const band = 72 / rows.length;
                      const height = Math.min(6, Math.max(2, band - 2));
                      const y = index * band + (band - height) / 2;
                      return (
                        <rect
                          key={span.id}
                          x={x}
                          y={y}
                          width={width}
                          height={height}
                          fill={serviceColor(span.service)}
                        />
                      );
                    })}
                  </svg>
                  {zoomed ? (
                    <>
                      <div className={tl.shade} style={{ left: 0, width: `${(view.start / total) * 100}%` }} />
                      <div
                        className={tl.shade}
                        style={{ left: `${(view.end / total) * 100}%`, right: 0 }}
                      />
                      <div
                        className={tl.brush}
                        style={{
                          left: `${(view.start / total) * 100}%`,
                          width: `${((view.end - view.start) / total) * 100}%`,
                        }}
                      >
                        <span className={tl.brushEdge} />
                        <span className={tl.brushEdge} />
                      </div>
                    </>
                  ) : null}
                </div>
              </div>
              <div className={tl.axis}>
                <div className={tl.axisLabel}>
                  Сервис и операция
                  <button
                    type="button"
                    className={tl.iconBtn}
                    aria-label="Свернуть всё"
                    onClick={() => setCollapsed(new Set(childCounts.keys()))}
                  >
                    <Chevron up />
                  </button>
                  <button
                    type="button"
                    className={tl.iconBtn}
                    aria-label="Развернуть всё"
                    onClick={() => setCollapsed(new Set())}
                  >
                    <Chevron down />
                  </button>
                </div>
                <TimeScale ticks={ticks} />
              </div>
              </div>
              <div className={tl.rows}>
                {rendered.map((row) => (
                  <SpanRow
                    key={row.span.id}
                    row={row}
                    viewStart={view.start}
                    viewEnd={view.end}
                    childCount={childCounts.get(row.span.id) ?? 0}
                    collapsed={collapsed.has(row.span.id)}
                    open={opened.has(row.span.id)}
                    dimmed={Boolean(needle) && !matchesQuery(row.span, needle)}
                    current={currentMatchId === row.span.id}
                    critical={critical.has(row.span.id)}
                    parent={(() => {
                      const parentId = parents.get(row.span.id);
                      return parentId
                        ? trace.spans.find((span) => span.id === parentId) ?? null
                        : null;
                    })()}
                    copied={copied === row.span.id}
                    onToggleCollapse={() => toggleCollapse(row.span.id)}
                    onToggleDetail={() => toggleDetail(row.span.id)}
                    onCopy={() => copyText(row.span.id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function SpanRow({
  row,
  viewStart,
  viewEnd,
  childCount,
  collapsed,
  open,
  dimmed,
  current,
  critical,
  parent,
  copied,
  onToggleCollapse,
  onToggleDetail,
  onCopy,
}: {
  row: WaterfallRow;
  viewStart: number;
  viewEnd: number;
  childCount: number;
  collapsed: boolean;
  open: boolean;
  dimmed: boolean;
  current: boolean;
  critical: boolean;
  parent: TraceSpan | null;
  copied: boolean;
  onToggleCollapse: () => void;
  onToggleDetail: () => void;
  onCopy: () => void;
}) {
  const span = row.span;
  const color = serviceColor(span.service);
  const spanEnd = span.startMs + span.durationMs;
  const windowMs = Math.max(viewEnd - viewStart, 1);
  const visibleStart = Math.max(span.startMs, viewStart);
  const visibleEnd = Math.min(spanEnd, viewEnd);
  const shown = visibleEnd > visibleStart;
  const left = ((visibleStart - viewStart) / windowMs) * 100;
  const width = Math.max(((visibleEnd - visibleStart) / windowMs) * 100, 0.35);
  const end = left + width;
  const inside = end > 88;
  const tag = operationTag(span.operation);
  const label = `${span.service} ${span.operation}`;

  return (
    <>
      <div
        id={`span-${span.id}`}
        className={`${tl.row} ${dimmed || !shown ? tl.dim : ""} ${!shown ? tl.outside : ""} ${current ? tl.current : ""} ${open ? tl.open : ""}`}
      >
        <div className={tl.label}>
          {row.marks.length > 0 ? (
            <span className={tl.guides} aria-hidden>
              {row.marks.map((mark, index) => (
                <span key={index} className={`${tl.guide} ${tl[`guide_${mark}`]}`}>
                  {mark === "tee" || mark === "last" ? <span className={tl.tip} /> : null}
                </span>
              ))}
            </span>
          ) : null}
          {childCount > 0 ? (
            <button
              type="button"
              className={tl.fold}
              aria-expanded={!collapsed}
              aria-label={collapsed ? `Развернуть ${label}` : `Свернуть ${label}`}
              onClick={onToggleCollapse}
            >
              <Chevron down={!collapsed} />
            </button>
          ) : null}
          {childCount > 0 ? (
            <span className={tl.count} style={{ color }}>
              {childCount}
            </span>
          ) : null}
          <button
            type="button"
            className={tl.nameBtn}
            aria-expanded={open}
            title={label}
            onClick={onToggleDetail}
          >
            {span.error ? <span className={tl.errDot} title="ошибка" /> : null}
            <span className={tl.dot} style={{ background: color }} aria-hidden />
            <span className={tl.svc} style={{ color }}>
              {span.service}
            </span>
            <span className={tl.op}>{span.operation}</span>
            {tag ? <span className={tl.pill}>{tag}</span> : null}
          </button>
        </div>
        <div
          className={tl.lane}
          onClick={onToggleDetail}
          title={`${span.durationMs} мс${critical ? ", критический путь" : ""}`}
        >
          {shown ? (
            <>
              <span
                className={`${tl.bar} ${critical ? tl.barPath : ""}`}
                style={{ left: `${left}%`, width: `${width}%`, background: color }}
              />
              <span
                className={`${tl.dur} ${inside ? tl.durIn : ""}`}
                style={inside ? { right: `calc(${100 - end}% + 6px)` } : { left: `calc(${end}% + 4px)` }}
              >
                {span.durationMs} мс
              </span>
            </>
          ) : null}
        </div>
      </div>
      {open ? (
        <div className={tl.detail}>
          <div className={tl.gutter} />
          <div className={tl.detailBody}>
            <div className={tl.detailHead}>
              <strong style={{ color }}>{span.service}</strong>
              <span className={tl.detailOp}>{span.operation}</span>
              <span className={tl.detailMeta}>
                Длительность <b>{span.durationMs} мс</b>
                {" · "}
                Старт <b>{span.startMs} мс</b>
              </span>
            </div>
            <dl className={tl.attrs}>
              <div>
                <dt>service.name</dt>
                <dd>= {span.service}</dd>
              </div>
              <div>
                <dt>operation</dt>
                <dd>= {span.operation}</dd>
              </div>
              <div>
                <dt>status</dt>
                <dd className={span.error ? tl.errText : undefined}>= {span.error ? "error" : "ok"}</dd>
              </div>
              <div>
                <dt>parent</dt>
                <dd>= {parent ? `${parent.service} · ${parent.operation}` : "корень"}</dd>
              </div>
              <div>
                <dt>critical</dt>
                <dd>= {critical ? "да" : "нет"}</dd>
              </div>
            </dl>
            <div className={tl.detailFoot}>
              <span>span {span.id}</span>
              <button type="button" className={tl.copyBtn} onClick={onCopy}>
                {copied ? "скопировано" : "Копировать"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function TimeScale({ ticks }: { ticks: number[] }) {
  return (
    <div className={tl.scale}>
      {ticks.map((tick, index) => (
        <span
          key={`${tick}-${index}`}
          className={`${tl.tick} ${index === 0 ? tl.tickStart : ""} ${index === ticks.length - 1 ? tl.tickEnd : ""}`}
          style={{ left: `${(index / (ticks.length - 1)) * 100}%` }}
        >
          {tick === 0 ? "0" : `${tick} мс`}
        </span>
      ))}
    </div>
  );
}

function Chevron({ down, up }: { down?: boolean; up?: boolean }) {
  const rotate = up ? 180 : down ? 0 : -90;
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
