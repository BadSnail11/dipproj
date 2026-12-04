"use client";

import { useEffect, useRef, useState } from "react";
import {
  FIXTURE_DATA_WINDOW,
  fixtureEdgesRaw,
  fixtureServices,
} from "@/lib/fixtures/graph";
import {
  canEditThresholds,
  exportTraces,
  getSession,
  getStandSettings,
  importTraces,
  recalcOptions,
  resetImportedTraces,
  resetStandSettings,
  saveStandSettings,
  traceArchiveInfo,
} from "@/lib/api/client";
import type { TraceArchiveInfo } from "@/lib/api/client";
import type { Role } from "@/lib/types";
import { validatePositiveNumber, type FieldErrors } from "@/lib/validation";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import styles from "./Config.module.css";

function tracesWord(count: number) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "трасса";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "трассы";
  return "трасс";
}

function euroDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}.${month}.${year}`;
}

const windowLabel = (() => {
  const start = euroDate(FIXTURE_DATA_WINDOW.start);
  const end = euroDate(FIXTURE_DATA_WINDOW.end);
  return start === end ? start : `${start} — ${end}`;
})();

export function SourceSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [role, setRole] = useState<Role>("viewer");
  const [archive, setArchive] = useState<TraceArchiveInfo | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (session) setRole(session.role);
    setArchive(traceArchiveInfo());
  }, []);

  const editable = canEditThresholds(role);

  function show(text: string, error = false) {
    setArchive(traceArchiveInfo());
    setMessage(text);
    setFailed(error);
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !editable) return;
    try {
      const next = await importTraces(file);
      setArchive(next);
      setFailed(false);
      setMessage(
        `Загружено ${next.traces} ${tracesWord(next.traces)} и ${next.spans} ${next.spans === 1 ? "span" : "spans"}. Поиск и страница трассы возьмут этот набор при следующем открытии.`,
      );
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Файл не подошёл");
    }
  }

  return (
    <article className={styles.step}>
      <h2>Источник трасс</h2>
      <p className={styles.note}>
        Карта собирается из вызовов между сервисами. Набор можно выгрузить в JSON
        и загрузить обратно.
      </p>
      <div className={styles.facts}>
        <div className={styles.fact}>
          <b>{fixtureServices.length}</b>
          <span>сервисов</span>
        </div>
        <div className={styles.fact}>
          <b>{fixtureEdgesRaw.length}</b>
          <span>зависимостей</span>
        </div>
        <div className={styles.fact}>
          <b>{archive ? `${archive.traces} / ${archive.spans}` : "…"}</b>
          <span>
            {archive?.custom ? "трасс / spans из файла" : "трасс / spans"}
          </span>
        </div>
      </div>
      <p className={styles.ingest}>
        Файл — <code>depmap-traces.json</code>, поля <code>spans</code> и{" "}
        <code>traces</code>. Окно демо-данных — {windowLabel}.
      </p>
      <div className={`${styles.row} ${styles.actions}`}>
        <Button type="button" variant="secondary" onClick={() => exportTraces()}>
          Выгрузить
        </Button>
        <Button
          type="button"
          disabled={!editable}
          onClick={() => fileRef.current?.click()}
        >
          Загрузить
        </Button>
        {archive?.custom ? (
          <Button
            type="button"
            variant="ghost"
            disabled={!editable}
            onClick={() => {
              resetImportedTraces();
              show("Снова исходный набор.");
            }}
          >
            Вернуть демо
          </Button>
        ) : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={onFile}
      />
      {message ? <p className={failed ? styles.fail : styles.ok}>{message}</p> : null}
    </article>
  );
}

export function StorageSection() {
  const [role, setRole] = useState<Role>("viewer");
  const [retention, setRetention] = useState("7");
  const [recalc, setRecalc] = useState("60");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);

  function load() {
    const settings = getStandSettings();
    setRetention(String(settings.retentionDays));
    setRecalc(String(settings.recalcSec));
  }

  useEffect(() => {
    const session = getSession();
    if (session) setRole(session.role);
    load();
  }, []);

  const editable = canEditThresholds(role);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!editable) return;

    const next: FieldErrors = {};
    const retentionError = validatePositiveNumber(
      retention,
      "Срок хранения, дни",
      1,
      90,
    );
    if (retentionError) next.retention = retentionError;
    if (!recalcOptions.some((item) => String(item.sec) === recalc)) {
      next.recalc = "Выберите интервал пересчёта";
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    saveStandSettings({
      retentionDays: Number(retention),
      recalcSec: Number(recalc),
    });
    setSaved(true);
  }

  function onReset() {
    if (!editable) return;
    resetStandSettings();
    load();
    setErrors({});
    setSaved(true);
  }

  return (
    <article className={styles.step}>
      <h2>Хранение</h2>
      <p className={styles.note}>
        Сколько хранить трассы и как часто заново считать карту и нарушения.
      </p>
      <form onSubmit={onSubmit} noValidate>
        <div className={styles.fields}>
          <Field
            id="retention"
            label="Срок хранения, дни"
            type="number"
            value={retention}
            error={errors.retention}
            disabled={!editable}
            onChange={(e) => setRetention(e.target.value)}
          />
          <Field
            as="select"
            id="recalc"
            label="Интервал пересчёта"
            value={recalc}
            error={errors.recalc}
            disabled={!editable}
            onChange={(e) => setRecalc(e.target.value)}
          >
            {recalcOptions.map((item) => (
              <option key={item.sec} value={item.sec}>
                {item.label}
              </option>
            ))}
          </Field>
        </div>
        <div className={`${styles.row} ${styles.actions}`}>
          <Button type="submit" disabled={!editable}>
            Сохранить
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!editable}
            onClick={onReset}
          >
            Сбросить
          </Button>
        </div>
        {saved ? <p className={styles.ok}>Сохранено.</p> : null}
      </form>
    </article>
  );
}
