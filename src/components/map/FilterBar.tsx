"use client";

import { fixtureServices } from "@/lib/fixtures/graph";
import { displayName } from "@/lib/service-icons";
import type { MapFiltersQuery, ServiceNode } from "@/lib/types";
import { DateTimeField } from "../ui/DateTimeField";
import { Field } from "../ui/Field";
import styles from "./Map.module.css";
import { NodeSearch } from "./NodeSearch";

export type MapFilters = MapFiltersQuery;

export function FilterBar({
  value,
  onChange,
  errors,
  searchNodes = [],
  nodeSearch = "",
  onNodeSearchChange,
  onNodeSelect,
}: {
  value: MapFiltersQuery;
  onChange: (next: MapFiltersQuery) => void;
  errors?: { customFrom?: string; customTo?: string };
  searchNodes?: ServiceNode[];
  nodeSearch?: string;
  onNodeSearchChange?: (query: string) => void;
  onNodeSelect?: (nodeId: string) => void;
}) {
  return (
    <div className={styles.filterStack}>
      <div className={styles.filters}>
        <Field
          compact
          as="select"
          id="period"
          label="Период"
          value={value.period}
          onChange={(e) => onChange({ ...value, period: e.target.value })}
        >
          <option value="1h">Последний час</option>
          <option value="6h">6 часов</option>
          <option value="24h">24 часа</option>
          <option value="custom">Произвольный диапазон</option>
        </Field>
        <Field
          compact
          as="select"
          id="service"
          label="Сервис"
          value={value.service}
          onChange={(e) => onChange({ ...value, service: e.target.value })}
        >
          <option value="">Все сервисы</option>
          {fixtureServices.map((s) => (
            <option key={s.id} value={s.id}>
              {displayName(s)} ({s.name})
            </option>
          ))}
        </Field>
        {value.period === "custom" ? (
          <>
            <DateTimeField
              compact
              id="from"
              label="Начало"
              value={value.customFrom}
              error={errors?.customFrom}
              onChange={(customFrom) => onChange({ ...value, customFrom })}
            />
            <DateTimeField
              compact
              id="to"
              label="Конец"
              value={value.customTo}
              error={errors?.customTo}
              onChange={(customTo) => onChange({ ...value, customTo })}
            />
          </>
        ) : null}
      </div>
      {onNodeSearchChange && onNodeSelect ? (
        <NodeSearch
          nodes={searchNodes}
          value={nodeSearch}
          onChange={onNodeSearchChange}
          onSelect={onNodeSelect}
        />
      ) : null}
    </div>
  );
}
