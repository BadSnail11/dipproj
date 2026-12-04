"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMapGraph, getSlowEdges } from "@/lib/api/client";
import { displayName } from "@/lib/service-icons";
import type { ServiceEdge, ServiceNode } from "@/lib/types";
import { DEFAULT_MAP_FILTERS } from "@/lib/map-query";
import styles from "./Map.module.css";

export function SlowEdgesList({
  mapQuery,
  layoutTick = 0,
  onFocusEdge,
}: {
  mapQuery: string;
  layoutTick?: number;
  onFocusEdge?: (edgeId: string | null) => void;
}) {
  const [items, setItems] = useState<ServiceEdge[]>([]);
  const [nodes, setNodes] = useState<ServiceNode[]>([]);
  const q = mapQuery
    ? mapQuery.startsWith("?")
      ? mapQuery
      : `?${mapQuery}`
    : "";

  useEffect(() => {
    setItems(getSlowEdges(5));
    setNodes(getMapGraph(DEFAULT_MAP_FILTERS).services);
  }, [mapQuery, layoutTick]);

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return (
    <div>
      <h2>Топ медленных</h2>
      <ul className={styles.list}>
        {items.map((e) => (
          <li
            key={e.id}
            onPointerEnter={() => onFocusEdge?.(e.id)}
            onPointerLeave={() => onFocusEdge?.(null)}
          >
            <Link href={`/edges/${e.id}${q}`}>
              {displayName(byId[e.source] ?? { name: e.source })} →{" "}
              {displayName(byId[e.target] ?? { name: e.target })}
            </Link>
            <div className={styles.meta}>
              p95 {e.latencyP95Ms} мс · {e.errorRate}% · {e.calls}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
