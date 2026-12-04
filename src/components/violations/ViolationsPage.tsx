"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { getViolations } from "@/lib/api/client";
import { AddToInvestigation } from "../investigations/AddToInvestigation";
import { HelpTip } from "../ui/HelpTip";
import styles from "../workbench/Workbench.module.css";

export function ViolationsPage() {
  const [service, setService] = useState("");
  const rows = useMemo(() => getViolations(), []);
  const filtered = rows.filter((row) => {
    const q = service.trim().toLowerCase();
    if (!q) return true;
    return row.label.toLowerCase().includes(q) || row.edgeId.toLowerCase().includes(q);
  });

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <h1>
          Нарушения
          <HelpTip text="Активные сейчас — по действующим порогам" />
        </h1>
        <div className={styles.filters}>
          <label>
            Сервис
            <input
              value={service}
              placeholder="payment"
              onChange={(e) => setService(e.target.value)}
            />
          </label>
        </div>
      </header>
      <div className={styles.body}>
        {filtered.length === 0 ? (
          <p className={styles.empty}>
            Активных нарушений нет. Смените период на карте или пороги в
            конфигурации, если ожидаете деградацию.
          </p>
        ) : (
          <table className={`${styles.table} ${styles.tableViolations}`}>
            <thead>
              <tr>
                <th>Зависимость</th>
                <th>p95</th>
                <th>Ошибки</th>
                <th>Почему</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.edgeId}>
                  <td>
                    <Link href={`/edges/${row.edgeId}`}>{row.label}</Link>
                  </td>
                  <td>{row.latencyP95Ms} мс</td>
                  <td>{row.errorRate}%</td>
                  <td>{row.reasons.join("; ") || "состояние bad"}</td>
                  <td>
                    <AddToInvestigation
                      kind="violation"
                      refId={row.edgeId}
                      label={row.label}
                      service={row.label.split("→")[1]?.trim() ?? ""}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
