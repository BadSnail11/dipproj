"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getEdgeDetail, getThresholds } from "@/lib/api/client";
import { formatMs, niceTicks } from "@/lib/chart-scale";
import type { EdgeDetailResult, SpanItem } from "@/lib/types";
import { AddToInvestigation } from "../investigations/AddToInvestigation";
import { ChartFrame, tipHandlers } from "../charts/ChartFrame";
import chartStyles from "../charts/ChartFrame.module.css";
import { Disclosure } from "../ui/Disclosure";
import { shellStyles as shell } from "../layout/AppShell";
import styles from "./EdgeDetail.module.css";

type ChartPick = { key: string; title: string; ids: string[] };

function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[index];
}

export function EdgeDetail({ edgeId }: { edgeId: string }) {
  const [data, setData] = useState<EdgeDetailResult | null | undefined>(
    undefined,
  );
  const [callFilter, setCallFilter] = useState<"all" | "slow" | "errors">("slow");
  const [picked, setPicked] = useState<ChartPick | null>(null);

  useEffect(() => {
    setData(getEdgeDetail(edgeId));
    setPicked(null);
    setCallFilter("slow");
  }, [edgeId]);

  const stats = useMemo(() => {
    if (!data) return null;
    const durations = data.spans.map((span) => span.durationMs);
    const errors = data.spans.filter((span) => span.error).length;
    const thresholds = getThresholds();
    return {
      p50: percentile(durations, 50),
      p95: percentile(durations, 95) ?? data.edge.latencyP95Ms,
      p99: percentile(durations, 99),
      errorRate: data.spans.length
        ? Math.round((errors / data.spans.length) * 1000) / 10
        : data.edge.errorRate,
      thresholds,
    };
  }, [data]);

  if (data === undefined) {
    return <div className={shell.panel}>Загрузка…</div>;
  }

  if (!data || !stats) {
    return (
      <div className={shell.panel}>
        <h1>Зависимость не найдена</h1>
      </div>
    );
  }

  const { edge, spans } = data;
  const all = [...spans].sort(
    (a, b) => b.timestamp.localeCompare(a.timestamp) || b.durationMs - a.durationMs,
  );
  const slow = [...spans].sort((a, b) => b.durationMs - a.durationMs).slice(0, 12);
  const failed = spans.filter((span) => span.error);
  const pickedSpans = picked
    ? spans
        .filter((span) => picked.ids.includes(span.id))
        .sort((a, b) => b.durationMs - a.durationMs)
    : null;
  const visible =
    pickedSpans ??
    (callFilter === "all" ? all : callFilter === "errors" ? failed : slow);
  const label = `${edge.source} → ${edge.target}`;

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <div className={styles.topLeft}>
          <h1>{label}</h1>
        </div>
        <div className={styles.metrics}>
          <Metric label="Вызовы" value={String(edge.calls)} />
          <Metric label="p95" value={`${stats.p95} мс`} />
          <Metric label="Ошибки" value={`${stats.errorRate}%`} />
          <div
            className={`${styles.metric} ${styles.state} ${styles[`state_${edge.state}`]}`}
          >
            <span className={styles.metricLabel}>Состояние</span>
            <span className={`${styles.metricValue} ${styles.stateValue}`}>
              <i className={styles.stateDot} aria-hidden="true" />
              {edge.state === "ok"
                ? "норма"
                : edge.state === "warn"
                  ? "предупреждение"
                  : "нарушение"}
            </span>
          </div>
        </div>
        <AddToInvestigation
          kind="edge"
          refId={edge.id}
          label={label}
          service={edge.target}
        />
        <Disclosure
          className={styles.moreMetrics}
          title="Ещё метрики"
          hint="p50 · p99 · пороги"
        >
          <div className={styles.metrics}>
            <Metric
              label="p50"
              value={stats.p50 == null ? "—" : `${stats.p50} мс`}
            />
            <Metric
              label="p99"
              value={stats.p99 == null ? "—" : `${stats.p99} мс`}
            />
            <Metric
              label="Пороги"
              value={`${stats.thresholds.maxLatencyMs} мс · ${stats.thresholds.maxErrorRate}%`}
            />
          </div>
        </Disclosure>
      </header>

      <div className={styles.work}>
        <EdgeCharts
          spans={spans}
          pickedKey={picked?.key ?? null}
          onPick={(next) => setPicked((current) => (current?.key === next.key ? null : next))}
        />
        <section className={styles.calls} aria-label="Список вызовов">
          <div className={styles.callBar}>
            <h2 className={styles.callTitle}>Вызовы</h2>
            {picked ? (
              <div className={styles.pick}>
                <span>Список по столбцу: {picked.title}</span>
                <button type="button" onClick={() => setPicked(null)}>
                  Сбросить
                </button>
              </div>
            ) : (
              <div className={styles.callSwitch} role="group" aria-label="Фильтр списка">
                <button
                  type="button"
                  className={callFilter === "all" ? styles.callOn : undefined}
                  onClick={() => setCallFilter("all")}
                >
                  Все
                </button>
                <button
                  type="button"
                  className={callFilter === "slow" ? styles.callOn : undefined}
                  onClick={() => setCallFilter("slow")}
                >
                  Медленные
                </button>
                <button
                  type="button"
                  className={callFilter === "errors" ? styles.callOn : undefined}
                  onClick={() => setCallFilter("errors")}
                >
                  С ошибками
                </button>
              </div>
            )}
            <span className={styles.callCount}>{callCountLabel(visible.length)}</span>
          </div>
          {visible.length === 0 ? (
            <p className={styles.emptyTrace}>
              {picked
                ? "В этом столбце нет вызовов."
                : callFilter === "errors"
                  ? "Ошибочных вызовов на этой зависимости нет."
                  : "Нет вызовов за выбранные данные. Откройте другой период на карте."}
            </p>
          ) : (
            <div className={styles.spanScroll}>
              <div className={styles.spanTable}>
              <div className={styles.spanHead}>
                <span>Трасса</span>
                <span>Операция</span>
                <span>Сервис</span>
                <span>Длительность</span>
                <span>Результат</span>
              </div>
              <ul className={styles.spanList}>
                {visible.map((span) => (
                  <CallRow key={span.id} span={span} edgeId={edge.id} />
                ))}
              </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.metric}>
      <span className={styles.metricLabel}>{label}</span>
      <span className={styles.metricValue}>{value}</span>
    </div>
  );
}

function callCountLabel(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 === 1 && mod100 !== 11
      ? "вызов"
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? "вызова"
        : "вызовов";
  return `${count} ${word}`;
}

function CallRow({ span, edgeId }: { span: SpanItem; edgeId: string }) {
  return (
    <li>
      <Link
        className={styles.spanItem}
        href={`/traces/${span.traceId}?edge=${encodeURIComponent(edgeId)}`}
      >
        <span className={styles.traceId}>{span.traceId}</span>
        <span className={styles.spanOp}>{span.operation}</span>
        <span>{span.service}</span>
        <span className={styles.spanNum}>{span.durationMs} мс</span>
        <span className={span.error ? styles.spanBad : styles.spanOk}>
          {span.error ? "ошибка" : "ok"}
        </span>
      </Link>
    </li>
  );
}

function EdgeCharts({
  spans,
  pickedKey,
  onPick,
}: {
  spans: SpanItem[];
  pickedKey: string | null;
  onPick: (pick: ChartPick) => void;
}) {
  const series = useMemo(() => bucketSeries(spans), [spans]);
  const hist = useMemo(() => histogram(spans), [spans]);
  return (
    <div className={styles.charts}>
      <ChartBars
        title="p95 по времени"
        caption="Столбец — p95 группы вызовов. Клик показывает эти вызовы в списке, повторный клик снимает выбор."
        yLabel="p95, мс"
        xLabel="время"
        items={series}
        pickedKey={pickedKey}
        onPick={onPick}
      />
      <ChartBars
        title="Вызовы по длительности"
        caption="Столбец — сколько вызовов попало в диапазон. Клик показывает их в списке."
        yLabel="вызовы"
        xLabel="длительность, мс"
        items={hist}
        pickedKey={pickedKey}
        onPick={onPick}
      />
    </div>
  );
}

type BarItem = ChartPick & { label: string; value: number; detail: string };

function bucketSeries(spans: SpanItem[]): BarItem[] {
  if (!spans.length) return [];
  const sorted = [...spans].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const size = Math.ceil(sorted.length / 6);
  return Array.from({ length: Math.ceil(sorted.length / size) }, (_, index) => {
    const slice = sorted.slice(index * size, index * size + size);
    const durations = slice.map((span) => span.durationMs);
    const p95 = percentile(durations, 95) ?? 0;
    const from = slice[0]?.timestamp.slice(11, 16) || String(index + 1);
    const to = slice[slice.length - 1]?.timestamp.slice(11, 16) || from;
    return {
      key: `t-${index}`,
      label: from,
      value: p95,
      title: from === to ? from : `${from}–${to}`,
      detail: `p95 ${p95} мс · вызовов ${slice.length}`,
      ids: slice.map((span) => span.id),
    };
  });
}

function histogram(spans: SpanItem[]): BarItem[] {
  if (!spans.length) return [];
  const max = Math.max(...spans.map((span) => span.durationMs), 1);
  const bins = 6;
  const width = max / bins;
  return Array.from({ length: bins }, (_, index) => {
    const from = Math.round(index * width);
    const to = Math.round((index + 1) * width);
    const matched = spans.filter(
      (span) =>
        span.durationMs >= from &&
        (index === bins - 1 ? span.durationMs <= to : span.durationMs < to),
    );
    return {
      key: `h-${index}`,
      label: formatMs(from),
      value: matched.length,
      title: `${from}–${to} мс`,
      detail: `вызовов ${matched.length}`,
      ids: matched.map((span) => span.id),
    };
  });
}

function ChartBars({
  title,
  caption,
  yLabel,
  xLabel,
  items,
  pickedKey,
  onPick,
}: {
  title: string;
  caption: string;
  yLabel: string;
  xLabel: string;
  items: BarItem[];
  pickedKey: string | null;
  onPick: (pick: ChartPick) => void;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);
  const ticks = niceTicks(max, 4);
  const top = ticks[ticks.length - 1] || max;
  const w = 640;
  const h = 210;
  const pad = { top: 12, right: 12, bottom: 36, left: 44 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  const slot = items.length ? plotW / items.length : plotW;

  return (
    <section>
      <h2 className={styles.chartTitle}>{title}</h2>
      {items.length === 0 ? (
        <p className={styles.emptyTrace}>Недостаточно вызовов для графика.</p>
      ) : (
        <ChartFrame label={title} caption={caption}>
          {({ showTip, hideTip }) => (
            <svg className={styles.chart} viewBox={`0 0 ${w} ${h}`} role="group">
              {ticks.map((tick) => {
                const y = pad.top + plotH - (tick / top) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={pad.left}
                      x2={pad.left + plotW}
                      y1={y}
                      y2={y}
                      stroke="var(--border)"
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                    />
                    <text x={pad.left - 6} y={y + 3} textAnchor="end" fontSize={13} fill="var(--text-muted)">
                      {tick}
                    </text>
                  </g>
                );
              })}
              <line x1={pad.left} y1={pad.top} x2={pad.left} y2={pad.top + plotH} stroke="var(--text-muted)" />
              <line
                x1={pad.left}
                y1={pad.top + plotH}
                x2={pad.left + plotW}
                y2={pad.top + plotH}
                stroke="var(--text-muted)"
              />
              <text
                x={12}
                y={pad.top + plotH / 2}
                textAnchor="middle"
                fontSize={13}
                fill="var(--text-muted)"
                transform={`rotate(-90 12 ${pad.top + plotH / 2})`}
              >
                {yLabel}
              </text>
              <text
                x={pad.left + plotW / 2}
                y={h - 8}
                textAnchor="middle"
                fontSize={13}
                fill="var(--text-muted)"
              >
                {xLabel}
              </text>
              {items.map((item, index) => {
                const selected = pickedKey === item.key;
                const interactive = item.value > 0;
                const barH = (item.value / top) * plotH;
                const x = pad.left + index * slot;
                const action = !interactive
                  ? undefined
                  : selected
                    ? "Сбросить выбор"
                    : "Показать в списке";
                return (
                  <g
                    key={item.key}
                    role={interactive ? "button" : undefined}
                    tabIndex={0}
                    aria-pressed={interactive ? selected : undefined}
                    aria-label={action ? `${item.title}, ${item.detail}. ${action}` : `${item.title}, ${item.detail}`}
                    className={selected ? chartStyles.hitOn : interactive ? chartStyles.hit : chartStyles.inspect}
                    {...tipHandlers(showTip, hideTip, {
                      title: item.title,
                      detail: item.detail,
                      action,
                    })}
                    onClick={
                      interactive
                        ? () => {
                            hideTip();
                            onPick(item);
                          }
                        : undefined
                    }
                    onKeyDown={
                      interactive
                        ? (event) => {
                            if (event.key !== "Enter" && event.key !== " ") return;
                            event.preventDefault();
                            onPick(item);
                          }
                        : undefined
                    }
                  >
                    <rect x={x} y={pad.top} width={slot} height={plotH} />
                    <rect
                      className={selected ? chartStyles.barOn : chartStyles.bar}
                      x={x + 8}
                      y={pad.top + plotH - barH}
                      width={Math.max(8, slot - 16)}
                      height={Math.max(barH, item.value ? 2 : 0)}
                    />
                    <text
                      x={x + slot / 2}
                      y={pad.top + plotH + 16}
                      textAnchor="middle"
                      fontSize={13}
                      fill="var(--text-muted)"
                    >
                      {item.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </ChartFrame>
      )}
    </section>
  );
}
