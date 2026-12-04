"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  getLatencyHistogram,
  getMapGraph,
  getServiceOperations,
  getServiceRed,
} from "@/lib/api/client";
import { formatMs, niceTicks } from "@/lib/chart-scale";
import type { HistogramBin, RedPoint } from "@/lib/types";
import { ChartFrame, tipHandlers } from "../charts/ChartFrame";
import { Field } from "../ui/Field";
import { HelpTip } from "../ui/HelpTip";
import chartStyles from "../charts/ChartFrame.module.css";
import styles from "./Operations.module.css";

const SERVICES = ["gateway", "orders", "payment", "inventory"];

const W = 720;
const H = 280;
const PAD = { top: 16, right: 48, bottom: 36, left: 52 };

function plotBox() {
  return {
    plotW: W - PAD.left - PAD.right,
    plotH: H - PAD.top - PAD.bottom,
  };
}

export function OperationsPage() {
  const [service, setService] = useState("payment");
  const [operation, setOperation] = useState<string | null>(null);
  const summaries = useMemo(() => {
    const graph = getMapGraph({
      period: "1h",
      service: "",
      onlyErrors: false,
      customFrom: "",
      customTo: "",
    });
    return SERVICES.map((name) => {
      const ops = getServiceOperations(name);
      const calls = ops.reduce((sum, row) => sum + row.calls, 0);
      const errors = ops.reduce((sum, row) => sum + row.errorRate * row.calls, 0);
      const node = graph.services.find((item) => item.id === name || item.name === name);
      const deps =
        graph.edges.filter((edge) => edge.source === name || edge.target === name)
          .length;
      return {
        name,
        calls,
        errorRate: calls ? errors / calls : 0,
        p95: Math.max(0, ...ops.map((row) => row.latencyP95Ms)),
        state: node?.state ?? "ok",
        deps,
      };
    });
  }, []);
  const ops = useMemo(() => getServiceOperations(service), [service]);
  const red = useMemo(() => getServiceRed(service), [service]);
  const hist = useMemo(() => getLatencyHistogram(service), [service]);

  const maxLat = Math.max(...red.map((p) => p.latencyP95Ms), 1);
  const maxCalls = Math.max(...red.map((p) => p.calls), 1);
  const maxHist = Math.max(...hist.map((b) => b.count), 1);

  const { plotW, plotH } = plotBox();
  const latTicks = niceTicks(maxLat, 5);
  const latMax = latTicks[latTicks.length - 1] || maxLat;
  const histTicks = niceTicks(maxHist, 4);
  const histMax = histTicks[histTicks.length - 1] || maxHist;

  const barGap = 4;
  const redSlot = red.length ? plotW / red.length : plotW;
  const redBarW = Math.max(8, redSlot - barGap);
  const histSlot = hist.length ? plotW / hist.length : plotW;
  const histBarW = Math.max(10, histSlot - barGap);

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1>
          Сервисы
          <HelpTip text="RED и операции выбранного сервиса" />
        </h1>
      </div>

      <div className={styles.services}>
        <Field
          as="select"
          id="ops-service"
          label="Сервис"
          value={service}
          onChange={(event) => {
            setService(event.target.value);
            setOperation(null);
          }}
        >
          {summaries.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name}
              {" — "}
              {item.state === "bad"
                ? "нарушение"
                : item.state === "warn"
                  ? "предупреждение"
                  : "норма"}
              {" · "}p95 {item.p95} мс · ошибки {(item.errorRate * 100).toFixed(1)}% ·{" "}
              {item.deps} связей
            </option>
          ))}
        </Field>
      </div>

      <div className={styles.body}>
        <div className={styles.charts}>
          <section className={styles.section}>
            <RedChart
              points={red}
              service={service}
              latMax={latMax}
              latTicks={latTicks}
              maxCalls={maxCalls}
              plotW={plotW}
              plotH={plotH}
              slot={redSlot}
              barW={redBarW}
            />
          </section>

          <section className={styles.section}>
            <LatencyChart
              bins={hist}
              service={service}
              histMax={histMax}
              histTicks={histTicks}
              plotW={plotW}
              plotH={plotH}
              slot={histSlot}
              barW={histBarW}
            />
          </section>
        </div>

        <section className={styles.section}>
          <h2>Операции {service}</h2>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Operation</th>
                <th>Calls</th>
                <th>Error rate</th>
                <th>p95</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {ops.map((o) => (
                <tr
                  key={o.operation}
                  className={operation === o.operation ? styles.rowOn : undefined}
                  onClick={() => setOperation(o.operation)}
                >
                  <td>{o.operation}</td>
                  <td>{o.calls}</td>
                  <td>{(o.errorRate * 100).toFixed(1)}%</td>
                  <td>{o.latencyP95Ms} мс</td>
                  <td>
                    <Link
                      href={`/search?service=${encodeURIComponent(service)}&operation=${encodeURIComponent(o.operation)}`}
                    >
                      Трассы
                    </Link>
                  </td>
                </tr>
              ))}
              {!ops.length && (
                <tr>
                  <td colSpan={5} className={styles.empty}>
                    Нет данных
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

function RedChart({
  points,
  service,
  latMax,
  latTicks,
  maxCalls,
  plotW,
  plotH,
  slot,
  barW,
}: {
  points: RedPoint[];
  service: string;
  latMax: number;
  latTicks: number[];
  maxCalls: number;
  plotW: number;
  plotH: number;
  slot: number;
  barW: number;
}) {
  const callTicks = niceTicks(maxCalls, 4);
  const callMax = callTicks[callTicks.length - 1] || maxCalls;
  const sameCalls = points.length > 0 && points.every((point) => point.calls === points[0].calls);
  const line = sameCalls
    ? ""
    : points
    .map((point, index) => {
      const x = PAD.left + index * slot + slot / 2;
      const y = PAD.top + plotH - (point.calls / callMax) * plotH;
      return `${x},${y}`;
    })
    .join(" ");

  const caption = sameCalls
    ? `Столбец — p95. В каждом интервале ${points[0]?.calls ?? 0} ${callsWord(points[0]?.calls ?? 0)}. Это равные доли выборки, не часы. Наведите на столбец, чтобы увидеть долю ошибок.`
    : "Столбец — p95 по левой оси, линия — вызовы по правой. Интервалы — равные доли выборки, не часы. Наведите на столбец, чтобы увидеть долю ошибок.";

  return (
    <>
    <h2>
      Задержка и вызовы
      <HelpTip text={caption} />
    </h2>
    <div className={styles.legend}>
      <span className={styles.legendItem}>
        <span className={styles.swatch} style={{ background: "var(--accent)" }} />
        p95, левая ось
      </span>
      {sameCalls ? null : (
        <span className={styles.legendItem}>
          <span className={styles.swatchLine} />
          вызовы, правая ось
        </span>
      )}
    </div>
    <ChartFrame label={`Задержка и вызовы сервиса ${service}`} caption="">
      {({ showTip, hideTip }) => (
        <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} role="group">
          {latTicks.map((tick) => {
            const y = PAD.top + plotH - (tick / latMax) * plotH;
            return (
              <g key={`lat-${tick}`}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize={13} fill="var(--text-muted)">
                  {formatMs(tick)}
                </text>
              </g>
            );
          })}
          {sameCalls
            ? null
            : callTicks.map((tick) => {
                const y = PAD.top + plotH - (tick / callMax) * plotH;
                return (
                  <text
                    key={`calls-${tick}`}
                    x={PAD.left + plotW + 8}
                    y={y + 4}
                    fontSize={13}
                    fill="var(--text-muted)"
                  >
                    {tick}
                  </text>
                );
              })}
          <AxisFrame plotW={plotW} plotH={plotH} yLabel="p95, мс" xLabel="интервал" right={!sameCalls} />
          {points.map((point, index) => {
            const x = PAD.left + index * slot;
            const height = (point.latencyP95Ms / latMax) * plotH;
            const label = `Интервал ${index + 1} из ${points.length}`;
            const detail = `p95 ${point.latencyP95Ms} мс · вызовов ${point.calls} · ошибки ${(point.errorRate * 100).toFixed(1)}%`;
            return (
              <g
                key={point.t}
                className={chartStyles.inspect}
                tabIndex={0}
                aria-label={`${label}: ${detail}`}
                {...tipHandlers(showTip, hideTip, { title: label, detail })}
              >
                <rect x={x} y={PAD.top} width={slot} height={plotH} />
                <rect
                  className={chartStyles.bar}
                  x={x + (slot - barW * 0.62) / 2}
                  y={PAD.top + plotH - height}
                  width={barW * 0.62}
                  height={height}
                />
                <text
                  x={x + slot / 2}
                  y={PAD.top + plotH + 16}
                  textAnchor="middle"
                  fontSize={13}
                  fill="var(--text-muted)"
                >
                  {index + 1}
                </text>
              </g>
            );
          })}
          {line ? (
            <polyline
              points={line}
              fill="none"
              stroke="var(--text)"
              strokeWidth={2}
              pointerEvents="none"
            />
          ) : null}
          {sameCalls
            ? null
            : points.map((point, index) => {
                const x = PAD.left + index * slot + slot / 2;
                const y = PAD.top + plotH - (point.calls / callMax) * plotH;
                return (
                  <circle
                    key={`dot-${point.t}`}
                    cx={x}
                    cy={y}
                    r={3.5}
                    fill="var(--surface)"
                    stroke="var(--text)"
                    strokeWidth={2}
                    pointerEvents="none"
                  />
                );
              })}
        </svg>
      )}
    </ChartFrame>
    </>
  );
}

function LatencyChart({
  bins,
  service,
  histMax,
  histTicks,
  plotW,
  plotH,
  slot,
  barW,
}: {
  bins: HistogramBin[];
  service: string;
  histMax: number;
  histTicks: number[];
  plotW: number;
  plotH: number;
  slot: number;
  barW: number;
}) {
  const router = useRouter();

  return (
    <>
    <h2>
      Распределение длительности
      <HelpTip text="Столбец — сколько вызовов сервиса попало в диапазон. Клик открывает трассы с таким вызовом. Пустой столбец никуда не ведёт." />
    </h2>
    <ChartFrame label={`Распределение длительности сервиса ${service}`} caption="">
      {({ showTip, hideTip }) => (
        <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} role="group">
          {histTicks.map((tick) => {
            const y = PAD.top + plotH - (tick / histMax) * plotH;
            return (
              <g key={`h-${tick}`}>
                <line
                  x1={PAD.left}
                  x2={PAD.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize={13} fill="var(--text-muted)">
                  {tick}
                </text>
              </g>
            );
          })}
          <AxisFrame plotW={plotW} plotH={plotH} yLabel="вызовы" xLabel="длительность, мс" />
          {bins.map((bin, index) => {
            const x = PAD.left + index * slot;
            const height = (bin.count / histMax) * plotH;
            const href = `/search?service=${encodeURIComponent(service)}&spanMin=${bin.fromMs}&spanMax=${bin.toMs}`;
            const title = `${bin.fromMs}–${bin.toMs} мс`;
            const detail = bin.count ? `${bin.count} ${callsWord(bin.count)}` : "вызовов нет";
            const action = bin.count ? "Открыть трассы" : undefined;
            const body = (
              <>
                <rect x={PAD.left + index * slot} y={PAD.top} width={slot} height={plotH} />
                <rect
                  className={chartStyles.bar}
                  x={x + (slot - barW) / 2}
                  y={PAD.top + plotH - height}
                  width={barW}
                  height={Math.max(height, bin.count ? 2 : 0)}
                />
                <text
                  x={x + slot / 2}
                  y={PAD.top + plotH + 16}
                  textAnchor="middle"
                  fontSize={13}
                  fill="var(--text-muted)"
                >
                  {formatMs(bin.fromMs)}
                </text>
              </>
            );
            const tip = tipHandlers(showTip, hideTip, { title, detail, action });
            if (!bin.count) {
              return (
                <g
                  key={`${bin.fromMs}-${bin.toMs}`}
                  className={chartStyles.inspect}
                  tabIndex={0}
                  aria-label={`${title}, ${detail}`}
                  {...tip}
                >
                  {body}
                </g>
              );
            }
            return (
              <a
                key={`${bin.fromMs}-${bin.toMs}`}
                href={href}
                className={chartStyles.hit}
                aria-label={`${title}, ${detail}. Открыть трассы`}
                {...tip}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  router.push(href);
                }}
              >
                {body}
              </a>
            );
          })}
        </svg>
      )}
    </ChartFrame>
    </>
  );
}

function AxisFrame({
  plotW,
  plotH,
  yLabel,
  xLabel,
  right = false,
}: {
  plotW: number;
  plotH: number;
  yLabel: string;
  xLabel: string;
  right?: boolean;
}) {
  return (
    <>
      <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH} stroke="var(--text-muted)" />
      <line
        x1={PAD.left}
        y1={PAD.top + plotH}
        x2={PAD.left + plotW}
        y2={PAD.top + plotH}
        stroke="var(--text-muted)"
      />
      {right ? (
        <line
          x1={PAD.left + plotW}
          y1={PAD.top}
          x2={PAD.left + plotW}
          y2={PAD.top + plotH}
          stroke="var(--border)"
        />
      ) : null}
      <text
        x={14}
        y={PAD.top + plotH / 2}
        textAnchor="middle"
        fontSize={13}
        fill="var(--text-muted)"
        transform={`rotate(-90 14 ${PAD.top + plotH / 2})`}
      >
        {yLabel}
      </text>
      <text
        x={PAD.left + plotW / 2}
        y={H - 6}
        textAnchor="middle"
        fontSize={13}
        fill="var(--text-muted)"
      >
        {xLabel}
      </text>
    </>
  );
}

function callsWord(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "вызов";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "вызова";
  return "вызовов";
}
