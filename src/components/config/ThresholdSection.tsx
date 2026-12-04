"use client";

import { useEffect, useState } from "react";
import {
  canEditThresholds,
  getSession,
  getThresholds,
  resetThresholds,
  saveThresholds,
} from "@/lib/api/client";
import { validatePositiveNumber, type FieldErrors } from "@/lib/validation";
import type { Role } from "@/lib/types";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import styles from "./Config.module.css";

export function ThresholdSection() {
  const [role, setRole] = useState<Role>("viewer");
  const [latency, setLatency] = useState("400");
  const [errorRate, setErrorRate] = useState("5");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);

  function load() {
    const t = getThresholds();
    setLatency(String(t.maxLatencyMs));
    setErrorRate(String(t.maxErrorRate));
  }

  useEffect(() => {
    const s = getSession();
    if (s) setRole(s.role);
    load();
  }, []);

  const editable = canEditThresholds(role);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!editable) return;

    const next: FieldErrors = {};
    const eLat = validatePositiveNumber(latency, "Задержка p95, мс", 50, 10000);
    const eErr = validatePositiveNumber(errorRate, "Доля ошибок, %", 0, 100);
    if (eLat) next.latency = eLat;
    if (eErr) next.errorRate = eErr;
    setErrors(next);
    if (Object.keys(next).length) return;

    saveThresholds({
      maxLatencyMs: Number(latency),
      maxErrorRate: Number(errorRate),
    });
    setSaved(true);
  }

  function onReset() {
    if (!editable) return;
    resetThresholds();
    load();
    setErrors({});
    setSaved(true);
  }

  return (
    <article className={styles.step}>
      <h2>Пороги</h2>
      <form onSubmit={onSubmit} noValidate>
        <div className={styles.fields}>
          <Field
            id="latency"
            label="Задержка p95, мс"
            type="number"
            value={latency}
            error={errors.latency}
            disabled={!editable}
            onChange={(e) => setLatency(e.target.value)}
          />
          <Field
            id="error-rate"
            label="Доля ошибок, %"
            type="number"
            step="0.1"
            value={errorRate}
            error={errors.errorRate}
            disabled={!editable}
            onChange={(e) => setErrorRate(e.target.value)}
          />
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
        {saved ? (
          <p className={styles.ok}>
            Пороги обновлены. Окраска на карте применится при следующем
            открытии.
          </p>
        ) : null}
      </form>
    </article>
  );
}
