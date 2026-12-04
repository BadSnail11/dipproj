"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getMapGraph } from "@/lib/api/client";
import {
  mapFiltersToSearchParams,
  parseMapFilters,
} from "@/lib/map-query";
import { displayName } from "@/lib/service-icons";
import type { MapFiltersQuery, MapGraphResult } from "@/lib/types";
import { validatePeriodDates } from "@/lib/validation";
import { Checkbox } from "../ui/Checkbox";
import { FilterBar } from "./FilterBar";
import styles from "./Map.module.css";
import { ServiceMap } from "./ServiceMap";
import { SlowEdgesList } from "./SlowEdgesList";
import { ViolationsPanel } from "./ViolationsPanel";

export function MapPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => parseMapFilters(searchParams),
    [searchParams],
  );
  const [errors, setErrors] = useState<{
    customFrom?: string;
    customTo?: string;
  }>({});
  const [graph, setGraph] = useState<MapGraphResult>({
    services: [],
    edges: [],
  });
  const [layoutTick, setLayoutTick] = useState(0);
  const [panelOpen, setPanelOpen] = useState(false);
  const [focusEdgeId, setFocusEdgeId] = useState<string | null>(null);
  const [nodeSearch, setNodeSearch] = useState("");
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);
  const focusLeaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const queryString = searchParams.toString();

  const highlightNodeIds = useMemo(() => {
    const q = nodeSearch.trim().toLowerCase();
    if (!q) return null;
    return graph.services
      .filter((n) => {
        const label = displayName(n).toLowerCase();
        return (
          label.includes(q) ||
          n.name.toLowerCase().includes(q) ||
          n.id.toLowerCase().includes(q)
        );
      })
      .map((n) => n.id);
  }, [nodeSearch, graph.services]);

  const onFocusEdge = useCallback((edgeId: string | null) => {
    if (focusLeaveTimer.current) {
      clearTimeout(focusLeaveTimer.current);
      focusLeaveTimer.current = null;
    }
    if (edgeId) {
      setFocusEdgeId(edgeId);
      return;
    }
    focusLeaveTimer.current = setTimeout(() => {
      setFocusEdgeId(null);
      focusLeaveTimer.current = null;
    }, 40);
  }, []);

  const applyFilters = useCallback(
    (next: MapFiltersQuery) => {
      if (next.period === "custom") {
        const e = validatePeriodDates(
          next.customFrom,
          next.customTo,
          "Начало",
          "Конец",
        );
        setErrors({ customFrom: e.start, customTo: e.end });
        if (e.start || e.end) {
          const params = mapFiltersToSearchParams(next);
          router.replace(`${pathname}?${params.toString()}`);
          return;
        }
      } else {
        setErrors({});
      }
      const params = mapFiltersToSearchParams(next);
      router.replace(`${pathname}?${params.toString()}`);
    },
    [pathname, router],
  );

  useEffect(() => {
    if (filters.period === "custom") {
      const e = validatePeriodDates(
        filters.customFrom,
        filters.customTo,
        "Начало",
        "Конец",
      );
      setErrors({ customFrom: e.start, customTo: e.end });
      if (e.start || e.end) {
        setGraph({ services: [], edges: [], emptyReason: undefined });
        return;
      }
    }
    setGraph(getMapGraph(filters));
  }, [filters]);

  useEffect(() => {
    if (!panelOpen) {
      if (focusLeaveTimer.current) clearTimeout(focusLeaveTimer.current);
      setFocusEdgeId(null);
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPanelOpen(false);
    }
    function onPointerDown(e: PointerEvent) {
      const t = e.target as Element | null;
      if (t?.closest?.("#map-context-panel, [data-map-errors]")) return;
      setPanelOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [panelOpen]);

  const customInvalid =
    filters.period === "custom" &&
    Boolean(errors.customFrom || errors.customTo);

  const summaryMenu = (
    <>
      <div className={styles.errorsSlot} data-map-errors>
        <Checkbox
          id="only-errors"
          className={styles.errorsToggle}
          checked={filters.onlyErrors}
          onChange={(onlyErrors) => applyFilters({ ...filters, onlyErrors })}
        >
          Только с ошибками
        </Checkbox>
      </div>
      <div
      id="map-context-panel"
      className={`${styles.summaryMenu} ${
        panelOpen ? styles.summaryMenuOpen : ""
      }`}
      aria-expanded={panelOpen}
      aria-label="Сводка по карте"
    >
      <div className={styles.summaryHead}>
        <button
          type="button"
          className={styles.summaryToggle}
          aria-expanded={panelOpen}
          aria-controls="map-context-panel"
          onClick={() => {
            if (!panelOpen) setPanelOpen(true);
          }}
          tabIndex={panelOpen ? -1 : 0}
        >
          Сводка
        </button>
        <button
          type="button"
          className={styles.drawerClose}
          onClick={() => setPanelOpen(false)}
          aria-label="Закрыть"
          tabIndex={panelOpen ? 0 : -1}
          aria-hidden={!panelOpen}
        >
          ×
        </button>
      </div>
      <div className={styles.summaryBodyWrap} aria-hidden={!panelOpen}>
        <div className={styles.summaryBody}>
          <section className={styles.drawerSection}>
            <SlowEdgesList
              mapQuery={queryString}
              layoutTick={layoutTick}
              onFocusEdge={onFocusEdge}
            />
          </section>
          <section className={styles.drawerSection}>
            <ViolationsPanel
              mapQuery={queryString}
              layoutTick={layoutTick}
              onFocusEdge={onFocusEdge}
            />
          </section>
        </div>
      </div>
    </div>
    </>
  );

  return (
    <div className={styles.page}>
      <GuideHint />
      <div className={styles.filtersPanel}>
        <FilterBar
          value={filters}
          onChange={applyFilters}
          errors={errors}
          searchNodes={graph.services}
          nodeSearch={nodeSearch}
          onNodeSearchChange={(q) => {
            setNodeSearch(q);
            if (!q.trim()) setFocusNodeId(null);
          }}
          onNodeSelect={(id) => setFocusNodeId(id)}
        />
      </div>

      <div className={styles.workspace}>
        <ServiceMap
          services={graph.services}
          edges={graph.edges}
          mapQuery={queryString}
          focusEdgeId={focusEdgeId}
          highlightNodeIds={highlightNodeIds}
          focusNodeId={focusNodeId}
          emptyNote={
            customInvalid
              ? "Исправьте диапазон дат, чтобы обновить карту."
              : graph.services.length === 0
                ? (graph.emptyReason ??
                  "Запросов за период не было — карта строится по ним.")
                : undefined
          }
          onNodesChange={(services) => {
            setGraph((g) => ({ ...g, services }));
            setLayoutTick((t) => t + 1);
          }}
          onRequestRelayout={() => {
            const next = getMapGraph(filters);
            setGraph(next);
            setLayoutTick((t) => t + 1);
            return next.services;
          }}
          cornerAction={summaryMenu}
        />
      </div>
    </div>
  );
}

function GuideHint() {
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("depmap-guide-hide") === "1") setHidden(true);
  }, []);

  if (hidden) return null;

  return (
    <div className={styles.guide}>
      <button type="button" onClick={() => setOpen((value) => !value)}>
        Гид: найти узкое место
      </button>
      {open ? (
        <ol>
          <li>Задайте период в фильтрах.</li>
          <li>Откройте «Сводку» и смотрите топ медленных зависимостей.</li>
          <li>Откройте ребро — метрики и медленные вызовы.</li>
          <li>Перейдите в трассу и смотрите критический путь.</li>
        </ol>
      ) : (
        <span>Период → медленное ребро → трасса. Без сторонних UI.</span>
      )}
      <button
        type="button"
        onClick={() => {
          sessionStorage.setItem("depmap-guide-hide", "1");
          setHidden(true);
        }}
      >
        Скрыть
      </button>
    </div>
  );
}
