"use client";

import { useMemo, useState } from "react";
import { displayName } from "@/lib/service-icons";
import type { ServiceNode } from "@/lib/types";
import { Field } from "../ui/Field";
import styles from "./Map.module.css";

export function NodeSearch({
  nodes,
  value,
  onChange,
  onSelect,
}: {
  nodes: ServiceNode[];
  value: string;
  onChange: (query: string) => void;
  onSelect: (nodeId: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q) return [];
    return nodes
      .filter((n) => {
        const label = displayName(n).toLowerCase();
        return (
          label.includes(q) ||
          n.name.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [nodes, value]);

  return (
    <div className={styles.nodeSearch}>
      <Field
        compact
        id="node-search"
        label="Поиск вершины"
        value={value}
        placeholder="Имя, label или id…"
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
        }}
      />
      {open && value.trim() ? (
        <ul className={styles.nodeSearchList} role="listbox">
          {matches.length === 0 ? (
            <li className={styles.nodeSearchEmpty}>Ничего не найдено</li>
          ) : (
            matches.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className={styles.nodeSearchItem}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(displayName(n));
                    onSelect(n.id);
                    setOpen(false);
                  }}
                >
                  <span className={styles.nodeSearchLabel}>
                    {displayName(n)}
                  </span>
                  <span className={styles.nodeSearchId}>{n.name}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
