import type { MapFiltersQuery } from "./types";

export const DEFAULT_MAP_FILTERS: MapFiltersQuery = {
  period: "1h",
  service: "",
  onlyErrors: false,
  customFrom: "",
  customTo: "",
};

export function parseMapFilters(
  params: URLSearchParams | { get(name: string): string | null },
): MapFiltersQuery {
  return {
    period: params.get("period") || DEFAULT_MAP_FILTERS.period,
    service: params.get("service") || "",
    onlyErrors: params.get("errors") === "1",
    customFrom: params.get("from") || "",
    customTo: params.get("to") || "",
  };
}

export function mapFiltersToSearchParams(f: MapFiltersQuery): URLSearchParams {
  const p = new URLSearchParams();
  if (f.period && f.period !== "1h") p.set("period", f.period);
  else if (f.period === "1h") p.set("period", "1h");
  if (f.service) p.set("service", f.service);
  if (f.onlyErrors) p.set("errors", "1");
  if (f.period === "custom") {
    if (f.customFrom) p.set("from", f.customFrom);
    if (f.customTo) p.set("to", f.customTo);
  }
  return p;
}

export function mapHref(filters?: MapFiltersQuery, base = "/map"): string {
  const f = filters ?? DEFAULT_MAP_FILTERS;
  const q = mapFiltersToSearchParams(f).toString();
  return q ? `${base}?${q}` : base;
}

export function preserveMapQuery(search: string): string {
  if (!search || search === "?") return "";
  return search.startsWith("?") ? search : `?${search}`;
}
