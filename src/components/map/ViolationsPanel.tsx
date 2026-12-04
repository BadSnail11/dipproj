"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getViolations } from "@/lib/api/client";
import type { ThresholdViolation } from "@/lib/types";
import styles from "./Map.module.css";

export function ViolationsPanel({
  mapQuery,
  layoutTick = 0,
  onFocusEdge,
}: {
  mapQuery: string;
  layoutTick?: number;
  onFocusEdge?: (edgeId: string | null) => void;
}) {
  const [items, setItems] = useState<ThresholdViolation[]>([]);
  const q = mapQuery
    ? mapQuery.startsWith("?")
      ? mapQuery
      : `?${mapQuery}`
    : "";

  useEffect(() => {
    setItems(getViolations());
  }, [mapQuery, layoutTick]);

  return (
    <div>
      <h2>Нарушения</h2>
      {items.length === 0 ? (
        <p className={styles.meta} style={{ color: "var(--success)", margin: 0 }}>
          Нет нарушений
        </p>
      ) : (
        <ul className={styles.list}>
          {items.map((v) => (
            <li
              key={v.edgeId}
              onPointerEnter={() => onFocusEdge?.(v.edgeId)}
              onPointerLeave={() => onFocusEdge?.(null)}
            >
              <Link href={`/edges/${v.edgeId}${q}`}>{v.label}</Link>
              <div className={styles.meta}>{v.reasons.join(" · ")}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
