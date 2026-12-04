"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getCompare } from "@/lib/api/client";
import {
  comparePinLabel,
  comparePinRef,
  formatStamp,
  parseCompareQuery,
  type CompareBounds,
} from "@/lib/investigation";
import type { CompareRow } from "@/lib/types";
import { AddToInvestigation } from "../investigations/AddToInvestigation";
import { validatePeriodDates, type FieldErrors } from "@/lib/validation";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { DateTimeField } from "../ui/DateTimeField";
import { Field } from "../ui/Field";
import { HelpTip } from "../ui/HelpTip";
import styles from "./Compare.module.css";

const PRESETS: {
  id: string;
  title: string;
  detail: string;
  bounds?: CompareBounds;
}[] = [
  {
    id: "deploy",
    title: "Деплой payment",
    detail: "7 октября, 10:00: два часа до и два часа после.",
    bounds: {
      aStart: "2026-10-07T08:00",
      aEnd: "2026-10-07T10:00",
      bStart: "2026-10-07T10:00",
      bEnd: "2026-10-07T12:00",
    },
  },
  {
    id: "day",
    title: "Соседние дни",
    detail: "База — весь 6 октября, сравнение — весь 7 октября.",
    bounds: {
      aStart: "2026-10-06T00:00",
      aEnd: "2026-10-07T00:00",
      bStart: "2026-10-07T00:00",
      bEnd: "2026-10-08T00:00",
    },
  },
  {
    id: "custom",
    title: "Свои интервалы",
    detail: "Даты ниже не меняются, пока не выбран другой вариант.",
  },
];

function presetFor(bounds: CompareBounds): string {
  return (
    PRESETS.find(
      (item) =>
        item.bounds &&
        item.bounds.aStart === bounds.aStart &&
        item.bounds.aEnd === bounds.aEnd &&
        item.bounds.bStart === bounds.bStart &&
        item.bounds.bEnd === bounds.bEnd,
    )?.id ?? "custom"
  );
}

function rangeText(start: string, end: string): string {
  const left = start.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  const right = end.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!left || !right) return `${formatStamp(start)}–${formatStamp(end)}`;
  const sameDay = left[1] === right[1] && left[2] === right[2] && left[3] === right[3];
  if (sameDay) return `${left[3]}.${left[2]} ${left[4]}:${left[5]}–${right[4]}:${right[5]}`;
  return `${formatStamp(start)}–${formatStamp(end)}`;
}

export function CompareView() {
  const params = useSearchParams();
  const fromQuery = parseCompareQuery(params);
  const [preset, setPreset] = useState(fromQuery ? presetFor(fromQuery) : "deploy");
  const [aStart, setAStart] = useState(fromQuery?.aStart ?? "2026-10-07T08:00");
  const [aEnd, setAEnd] = useState(fromQuery?.aEnd ?? "2026-10-07T10:00");
  const [bStart, setBStart] = useState(fromQuery?.bStart ?? "2026-10-07T10:00");
  const [bEnd, setBEnd] = useState(fromQuery?.bEnd ?? "2026-10-07T12:00");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [show, setShow] = useState(true);
  const [regressPct, setRegressPct] = useState("20");
  const [onlyRegressions, setOnlyRegressions] = useState(false);
  const [rows, setRows] = useState(() =>
    getCompare(
      fromQuery ?? {
        aStart: "2026-10-07T08:00",
        aEnd: "2026-10-07T10:00",
        bStart: "2026-10-07T10:00",
        bEnd: "2026-10-07T12:00",
      },
    ),
  );
  const query = params.toString();

  useEffect(() => {
    const next = parseCompareQuery(new URLSearchParams(query));
    if (!next) return;
    setPreset(presetFor(next));
    setAStart(next.aStart);
    setAEnd(next.aEnd);
    setBStart(next.bStart);
    setBEnd(next.bEnd);
    setErrors({});
    setRows(getCompare(next));
    setShow(true);
  }, [query]);

  function applyPreset(id: string) {
    setPreset(id);
    const bounds = PRESETS.find((item) => item.id === id)?.bounds;
    if (!bounds) return;
    setAStart(bounds.aStart);
    setAEnd(bounds.aEnd);
    setBStart(bounds.bStart);
    setBEnd(bounds.bEnd);
    setErrors({});
  }

  function editBound(setValue: (value: string) => void) {
    return (next: string) => {
      setPreset("custom");
      setValue(next);
    };
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ea = validatePeriodDates(aStart, aEnd, "Начало базы", "Конец базы");
    const eb = validatePeriodDates(bStart, bEnd, "Начало сравнения", "Конец сравнения");
    const next: FieldErrors = {};
    if (ea.start) next.aStart = ea.start;
    if (ea.end) next.aEnd = ea.end;
    if (eb.start) next.bStart = eb.start;
    if (eb.end) next.bEnd = eb.end;
    setErrors(next);
    if (Object.keys(next).length) {
      setShow(false);
      return;
    }
    setRows(getCompare({ aStart, aEnd, bStart, bEnd }));
    setShow(true);
  }

  const threshold = Number(regressPct) || 20;
  const visible = useMemo(
    () =>
      rows.filter((row) => {
        if (!onlyRegressions) return true;
        return isRegression(row, threshold);
      }),
    [rows, onlyRegressions, threshold],
  );

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <h1>
          Сравнение периодов
          <HelpTip text="База — как было, сравнение — как стало. Готовый вариант сам подставляет даты." />
        </h1>
      </div>
      <form className={styles.filters} onSubmit={onSubmit} noValidate>
        <fieldset className={styles.choices}>
          <legend>Откуда взять даты</legend>
          {PRESETS.map((item) => (
            <label key={item.id} className={styles.choice}>
              <input
                type="radio"
                name="preset"
                value={item.id}
                checked={preset === item.id}
                onChange={() => applyPreset(item.id)}
              />
              <span className={styles.choiceMark} aria-hidden />
              <span className={styles.choiceTitle}>
                {item.title}
                <HelpTip text={item.detail} />
              </span>
            </label>
          ))}
        </fieldset>
        <div className={styles.fields}>
          <DateTimeField
            id="a-start"
            label="База, начало"
            value={aStart}
            error={errors.aStart}
            onChange={editBound(setAStart)}
          />
          <DateTimeField
            id="a-end"
            label="База, конец"
            value={aEnd}
            error={errors.aEnd}
            onChange={editBound(setAEnd)}
          />
          <DateTimeField
            id="b-start"
            label="Сравнение, начало"
            value={bStart}
            error={errors.bStart}
            onChange={editBound(setBStart)}
          />
          <DateTimeField
            id="b-end"
            label="Сравнение, конец"
            value={bEnd}
            error={errors.bEnd}
            onChange={editBound(setBEnd)}
          />
        </div>
        <div className={styles.extra}>
          <Field
            id="regress"
            label="Регрессия, %"
            type="number"
            value={regressPct}
            onChange={(e) => setRegressPct(e.target.value)}
          />
          <Checkbox
            id="only-regressions"
            className={styles.check}
            checked={onlyRegressions}
            onChange={setOnlyRegressions}
          >
            Только регрессии
          </Checkbox>
          <div className={styles.actions}>
            <Button type="submit">Сравнить</Button>
            <AddToInvestigation
              kind="compare"
              refId={comparePinRef({ aStart, aEnd, bStart, bEnd })}
              label={comparePinLabel({ aStart, aEnd, bStart, bEnd })}
              service={preset === "deploy" ? "payment" : ""}
            />
          </div>
        </div>
      </form>

      <section className={styles.body}>
        <h2>Результаты</h2>
        <p className={styles.lead}>
          База {rangeText(aStart, aEnd)}. Сравнение {rangeText(bStart, bEnd)}.
        </p>
          {show ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ребро</th>
                    <th>Δ latency</th>
                    <th>Δ error %</th>
                    <th>Δ calls</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => {
                    const dLat = r.latencyB - r.latencyA;
                    const dErr = +(r.errorB - r.errorA).toFixed(1);
                    const dCalls = r.callsB - r.callsA;
                    const worse = isRegression(r, threshold);
                    return (
                      <tr
                        key={r.edgeId}
                        className={worse ? styles.worse : undefined}
                      >
                        <td>
                          <Link href={`/edges/${r.edgeId}`}>{r.label}</Link>
                        </td>
                        <td
                          style={{
                            color: dLat > 0 ? "var(--error)" : "var(--success)",
                          }}
                        >
                          {dLat > 0 ? "+" : ""}
                          {dLat} мс
                        </td>
                        <td
                          style={{
                            color: dErr > 0 ? "var(--error)" : "var(--success)",
                          }}
                        >
                          {dErr > 0 ? "+" : ""}
                          {dErr}
                        </td>
                        <td>
                          {dCalls > 0 ? "+" : ""}
                          {dCalls}
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={4}>Регрессий выше порога нет.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.lead}>Исправьте периоды и нажмите «Сравнить».</p>
          )}
      </section>
    </div>
  );
}

function isRegression(row: CompareRow, percent: number): boolean {
  const latency =
    row.latencyA > 0 ? ((row.latencyB - row.latencyA) / row.latencyA) * 100 : 0;
  const errors =
    row.errorA > 0
      ? ((row.errorB - row.errorA) / row.errorA) * 100
      : row.errorB > row.errorA
        ? 100
        : 0;
  return latency >= percent || errors >= percent;
}
