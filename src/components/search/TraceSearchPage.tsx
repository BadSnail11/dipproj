"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { CSSProperties } from "react";
import { useMemo, useState } from "react";
import { searchTraces } from "@/lib/api/client";
import { formatMs, niceTicks } from "@/lib/chart-scale";
import { ChartFrame } from "../charts/ChartFrame";
import { Checkbox } from "../ui/Checkbox";
import { Field } from "../ui/Field";
import { HelpTip } from "../ui/HelpTip";
import styles from "./Search.module.css";

const W = 640;
const H = 280;
const PAD = { top: 16, right: 16, bottom: 40, left: 52 };
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;

type SortKey = "durationMs" | "spanCount" | "errorCount" | "traceId";

export function TraceSearchPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [service, setService] = useState(params.get("service") ?? "");
  const [operation, setOperation] = useState(params.get("operation") ?? "");
  const [minMs, setMinMs] = useState(params.get("min") ?? "");
  const [maxMs, setMaxMs] = useState(params.get("max") ?? "");
  const [spanMin, setSpanMin] = useState(params.get("spanMin") ?? "");
  const [spanMax, setSpanMax] = useState(params.get("spanMax") ?? "");
  const [limit, setLimit] = useState("50");
  const [errorsOnly, setErrorsOnly] = useState(params.get("errors") === "1");
  const [sortKey, setSortKey] = useState<SortKey>("durationMs");
  const [sortDir, setSortDir] = useState<-1 | 1>(-1);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const hits = useMemo(() => {
    const found = searchTraces({
      service: service || undefined,
      operation: operation || undefined,
      minDurationMs: minMs ? Number(minMs) : undefined,
      maxDurationMs: maxMs ? Number(maxMs) : undefined,
      spanMinMs: spanMin ? Number(spanMin) : undefined,
      spanMaxMs: spanMax ? Number(spanMax) : undefined,
      errorsOnly,
      limit: limit ? Number(limit) : 50,
    });
    return [...found].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      if (left === right) return 0;
      return left > right ? sortDir : -sortDir;
    });
  }, [service, operation, minMs, maxMs, spanMin, spanMax, errorsOnly, limit, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === 1 ? -1 : 1));
      return;
    }
    setSortKey(key);
    setSortDir(key === "traceId" ? 1 : -1);
  }

  const maxDur = Math.max(...hits.map((h) => h.durationMs), 1);
  const yTicks = niceTicks(maxDur, 5);
  const yMax = yTicks[yTicks.length - 1] || maxDur;

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1>Трассы</h1>
        <p className={styles.headHint}>Доказательство по сервису, операции и длительности</p>
      </div>

      <div className={styles.filters}>
        <Field
          id="search-service"
          label="Сервис"
          value={service}
          placeholder="payment"
          onChange={(e) => setService(e.target.value)}
        />
        <Field
          id="search-operation"
          label="Operation"
          value={operation}
          placeholder="POST /charge"
          onChange={(e) => setOperation(e.target.value)}
        />
        <Field
          id="search-min"
          label="Min, мс"
          type="number"
          value={minMs}
          onChange={(e) => setMinMs(e.target.value)}
        />
        <Field
          id="search-max"
          label="Max, мс"
          type="number"
          value={maxMs}
          onChange={(e) => setMaxMs(e.target.value)}
        />
        <Field
          id="search-limit"
          label="Лимит"
          type="number"
          min={1}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
        <Checkbox
          id="errors-only"
          className={styles.check}
          checked={errorsOnly}
          onChange={setErrorsOnly}
        >
          Только с ошибками
        </Checkbox>
      </div>

      <div className={styles.body}>
        <div className={styles.chartBlock}>
          <h2 className={styles.chartLabel}>
            Длительность найденных трасс
            <HelpTip text="Каждая точка — трасса. Слева направо — порядок таблицы ниже. Клик открывает трассу." />
          </h2>
          {spanMin || spanMax ? (
            <p className={styles.rangeNote}>
              <span>
                Трассы с вызовом {service || "сервиса"} длительностью {spanMin || "0"}–{spanMax || "…"} мс
              </span>
              <button
                type="button"
                onClick={() => {
                  setSpanMin("");
                  setSpanMax("");
                }}
              >
                Сбросить
              </button>
            </p>
          ) : null}
          {hits.length === 0 ? (
            <p className={styles.empty}>В выборке нет трасс, поэтому на диаграмме нет точек.</p>
          ) : (
          <>
          <div className={styles.legend}>
            <span className={styles.legendItem}>
              <span className={styles.swatch} style={{ background: "var(--accent)" }} />
              без ошибок
            </span>
            <span className={styles.legendItem}>
              <span className={styles.swatch} style={{ background: "var(--error)" }} />
              есть ошибки
            </span>
          </div>
          <ChartFrame label="Длительность найденных трасс" caption="">
            {({ showTip, hideTip }) => (
              <svg className={styles.chart} viewBox={`0 0 ${W} ${H}`} role="group">
                {yTicks.map((tick, index) => {
                  const y = PAD.top + plotH - (tick / yMax) * plotH;
                  const label = formatMs(tick);
                  const showLabel =
                    yTicks.findIndex((item) => formatMs(item) === label) === index;
                  return (
                    <g key={`y-${tick}`}>
                      <line
                        x1={PAD.left}
                        x2={PAD.left + plotW}
                        y1={y}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray={tick === 0 ? undefined : "3 3"}
                      />
                      {showLabel ? (
                        <text
                          x={PAD.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize={11}
                          fill="var(--text-muted)"
                        >
                          {label}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
                <line
                  x1={PAD.left}
                  y1={PAD.top}
                  x2={PAD.left}
                  y2={PAD.top + plotH}
                  stroke="var(--text-muted)"
                />
                <line
                  x1={PAD.left}
                  y1={PAD.top + plotH}
                  x2={PAD.left + plotW}
                  y2={PAD.top + plotH}
                  stroke="var(--text-muted)"
                />
                <text
                  x={14}
                  y={PAD.top + plotH / 2}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--text-muted)"
                  transform={`rotate(-90 14 ${PAD.top + plotH / 2})`}
                >
                  длительность
                </text>
                <text
                  x={PAD.left + plotW / 2}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize={11}
                  fill="var(--text-muted)"
                >
                  порядок в таблице
                </text>
                {(hits.length ? [0, Math.floor((hits.length - 1) / 2), hits.length - 1] : [])
                  .filter((value, index, all) => all.indexOf(value) === index)
                  .map((idx) => {
                    const x =
                      hits.length <= 1
                        ? PAD.left + plotW / 2
                        : PAD.left + (idx / Math.max(hits.length - 1, 1)) * plotW;
                    return (
                      <text
                        key={`x-${idx}`}
                        x={x}
                        y={PAD.top + plotH + 16}
                        textAnchor="middle"
                        fontSize={11}
                        fill="var(--text-muted)"
                      >
                        {idx + 1}
                      </text>
                    );
                  })}
                {hits.map((hit, index) => {
                  const x =
                    hits.length <= 1
                      ? PAD.left + plotW / 2
                      : PAD.left + (index / (hits.length - 1)) * plotW;
                  const y = PAD.top + plotH - (hit.durationMs / yMax) * plotH;
                  const href = `/traces/${hit.traceId}`;
                  const title = hit.rootService
                    ? `${hit.rootService}${hit.rootOperation ? ` · ${hit.rootOperation}` : ""}`
                    : hit.traceId;
                  const detail = `${hit.durationMs} мс · спанов ${hit.spanCount} · ошибок ${hit.errorCount}`;
                  const failed = hit.errorCount > 0;
                  const hot = hoverId === hit.traceId;
                  const status = failed ? "var(--state-bad)" : "var(--state-ok)";
                  return (
                    <a
                      key={hit.traceId}
                      href={href}
                      className={`${styles.pointHit} ${hot ? styles.pointHot : ""}`}
                      style={{ "--point": status } as CSSProperties}
                      aria-label={`${title}, ${detail}. Открыть трассу`}
                      onMouseEnter={(event) => {
                        setHoverId(hit.traceId);
                        showTip(event, { title, detail, action: "Открыть трассу" });
                      }}
                      onMouseMove={(event) =>
                        showTip(event, { title, detail, action: "Открыть трассу" })
                      }
                      onMouseLeave={() => {
                        setHoverId(null);
                        hideTip();
                      }}
                      onFocus={(event) => {
                        setHoverId(hit.traceId);
                        showTip({ currentTarget: event.currentTarget }, { title, detail, action: "Открыть трассу" });
                      }}
                      onBlur={() => setHoverId(null)}
                      onClick={(event) => {
                        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        router.push(href);
                      }}
                    >
                      <circle cx={x} cy={y} r={14} />
                      <circle
                        className={failed ? styles.dotBad : styles.dot}
                        cx={x}
                        cy={y}
                        r={hot ? 7 : failed ? 5.5 : 4.5}
                        fill={hot ? status : undefined}
                        stroke={hot ? status : undefined}
                        strokeWidth={hot ? 3 : undefined}
                        pointerEvents="none"
                      />
                    </a>
                  );
                })}
              </svg>
            )}
          </ChartFrame>
          </>
          )}
        </div>

        <table className={styles.table}>
          <thead>
            <tr>
              <SortTh label="Trace" active={sortKey === "traceId"} onClick={() => toggleSort("traceId")} />
              <th>Корень</th>
              <SortTh label="Duration" active={sortKey === "durationMs"} onClick={() => toggleSort("durationMs")} />
              <SortTh label="Spans" active={sortKey === "spanCount"} onClick={() => toggleSort("spanCount")} />
              <SortTh label="Errors" active={sortKey === "errorCount"} onClick={() => toggleSort("errorCount")} />
            </tr>
          </thead>
          <tbody>
            {hits.map((h) => (
              <tr
                key={h.traceId}
                id={`trace-${h.traceId}`}
                className={hoverId === h.traceId ? styles.rowHot : undefined}
                onMouseEnter={() => setHoverId(h.traceId)}
                onMouseLeave={() => setHoverId(null)}
              >
                <td>
                  <Link href={`/traces/${h.traceId}`}>{h.traceId}</Link>
                </td>
                <td>
                  {h.rootService}
                  {h.rootOperation ? ` · ${h.rootOperation}` : ""}
                </td>
                <td>{h.durationMs} мс</td>
                <td>{h.spanCount}</td>
                <td>{h.errorCount}</td>
              </tr>
            ))}
            {!hits.length && (
              <tr>
                <td colSpan={5} className={styles.empty}>
                  Трасс нет. Ослабьте длительность или снимите фильтр ошибок.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortTh({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <th>
      <button type="button" className={styles.sortBtn} onClick={onClick}>
        {label}
        {active ? " ▾" : ""}
      </button>
    </th>
  );
}
